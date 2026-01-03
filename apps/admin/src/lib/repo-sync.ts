import { spawn } from 'child_process';
import fs from 'fs';
import fsp from 'fs/promises';
import os from 'os';
import path from 'path';

export interface SyncResult {
  changed: boolean;
  branch: string;
  commit?: string;
  logs: string[];
}

function run(cmd: string, args: string[], opts: { cwd?: string; env?: NodeJS.ProcessEnv }, logs: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd: opts.cwd, env: opts.env });
    p.stdout.on('data', (d) => logs.push(d.toString().trim()));
    p.stderr.on('data', (d) => logs.push(`[ERR] ${d.toString().trim()}`));
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} ${args.join(' ')} -> ${code}`))));
  });
}

async function rimraf(target: string) {
  await fsp.rm(target, { recursive: true, force: true });
}

async function copyDir(src: string, dest: string) {
  await fsp.mkdir(dest, { recursive: true });
  const entries = await fsp.readdir(src, { withFileTypes: true });
  for (const e of entries) {
    if (e.name === '.next' || e.name === 'node_modules') continue;
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) await copyDir(s, d);
    else await fsp.copyFile(s, d);
  }
}

export async function syncSalonRepo(params: {
  repoSlug: string; // owner/repo
  branch: string;
  localPath: string; // path to local salon app directory
  token: string; // GitHub token with repo write access
  gitUserName?: string;
  gitUserEmail?: string;
}): Promise<SyncResult> {
  const logs: string[] = [];
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), 'lumi-sync-'));
  const repoUrl = `https://${params.token ? `${params.token}@` : ''}github.com/${params.repoSlug}.git`;

  try {
    await run('git', ['clone', '--depth=1', '--branch', params.branch, repoUrl, tmp], { cwd: undefined, env: process.env }, logs);
  } catch {
    // branch may not exist – clone default and create branch
    await run('git', ['clone', repoUrl, tmp], { cwd: undefined, env: process.env }, logs);
    await run('git', ['checkout', '-B', params.branch], { cwd: tmp, env: process.env }, logs);
  }

  // Clean working tree except .git
  const items = await fsp.readdir(tmp);
  for (const it of items) {
    if (it === '.git') continue;
    await rimraf(path.join(tmp, it));
  }

  // Copy current salon sources
  await copyDir(path.resolve(params.localPath), tmp);

  // git identity
  if (params.gitUserName) await run('git', ['config', 'user.name', params.gitUserName], { cwd: tmp, env: process.env }, logs);
  if (params.gitUserEmail) await run('git', ['config', 'user.email', params.gitUserEmail], { cwd: tmp, env: process.env }, logs);

  // Diff and commit
  try {
    await run('git', ['add', '-A'], { cwd: tmp, env: process.env }, logs);
    await run('git', ['diff-index', '--quiet', 'HEAD', '--'], { cwd: tmp, env: process.env }, logs);
    // no changes
    return { changed: false, branch: params.branch, logs };
  } catch {
    // has changes
  }

  await run('git', ['commit', '-m', `sync: update from admin ${new Date().toISOString()}`], { cwd: tmp, env: process.env }, logs);
  await run('git', ['push', 'origin', params.branch], { cwd: tmp, env: process.env }, logs);

  // get commit hash
  const head = await fsp.readFile(path.join(tmp, '.git', 'HEAD'), 'utf8').catch(() => '');
  return { changed: true, branch: params.branch, commit: head.trim(), logs };
}