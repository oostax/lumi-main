"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { IconPlus, IconServer, IconCloud, IconEdit, IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";

export default function AccountsPage() {
  const [vercelAccounts, setVercelAccounts] = useState([
    { id: "1", token: "vercel_***", teamId: "team_12345", isActive: true },
  ]);

  const [supabaseAccounts, setSupabaseAccounts] = useState([
    { id: "1", projectUrl: "https://xxxxx.supabase.co", apiKey: "eyJ***", isActive: true },
  ]);

  const [showVercelDialog, setShowVercelDialog] = useState(false);
  const [showSupabaseDialog, setShowSupabaseDialog] = useState(false);
  const [editingVercel, setEditingVercel] = useState(null);
  const [editingSupabase, setEditingSupabase] = useState(null);
  const [vercelForm, setVercelForm] = useState({ token: "", teamId: "" });
  const [supabaseForm, setSupabaseForm] = useState({ projectUrl: "", apiKey: "" });

  const handleVercelSave = () => {
    if (!vercelForm.token) {
      toast.error("Введите Vercel token");
      return;
    }
    if (editingVercel) {
      setVercelAccounts(vercelAccounts.map((acc) =>
        acc.id === editingVercel.id
          ? { ...acc, token: vercelForm.token, teamId: vercelForm.teamId }
          : acc
      ));
      toast.success("Аккаунт обновлён");
    } else {
      setVercelAccounts([...vercelAccounts, { id: Date.now().toString(), token: vercelForm.token, teamId: vercelForm.teamId, isActive: true }]);
      toast.success("Аккаунт добавлен");
    }
    setVercelForm({ token: "", teamId: "" });
    setEditingVercel(null);
    setShowVercelDialog(false);
  };

  const handleSupabaseSave = () => {
    if (!supabaseForm.projectUrl || !supabaseForm.apiKey) {
      toast.error("Введите URL и API Key");
      return;
    }
    if (editingSupabase) {
      setSupabaseAccounts(supabaseAccounts.map((acc) =>
        acc.id === editingSupabase.id
          ? { ...acc, projectUrl: supabaseForm.projectUrl, apiKey: supabaseForm.apiKey }
          : acc
      ));
      toast.success("Проект обновлён");
    } else {
      setSupabaseAccounts([...supabaseAccounts, { id: Date.now().toString(), projectUrl: supabaseForm.projectUrl, apiKey: supabaseForm.apiKey, isActive: true }]);
      toast.success("Проект добавлен");
    }
    setSupabaseForm({ projectUrl: "", apiKey: "" });
    setEditingSupabase(null);
    setShowSupabaseDialog(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Аккаунты</h1>
        <p className="text-sm text-muted-foreground mt-1">Управление Vercel и Supabase</p>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <IconCloud className="w-5 h-5 text-blue-600" />
          Vercel
        </h2>
        <div className="space-y-3">
          {vercelAccounts.map((account) => (
            <Card key={account.id} className="p-6">
              <div className="flex justify-between mb-4">
                <h3 className="font-semibold">Аккаунт</h3>
                <span className="text-xs bg-green-100 px-2 py-1 rounded">Активен</span>
              </div>
              <div className="space-y-2 mb-4">
                <div><p className="text-xs text-muted-foreground">Token</p><p className="text-sm bg-muted p-2 rounded font-mono truncate">{account.token}</p></div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => { setEditingVercel(account); setVercelForm(account); setShowVercelDialog(true); }}>Изменить</Button>
                <Button variant="destructive" size="sm" onClick={() => setVercelAccounts(vercelAccounts.filter(a => a.id !== account.id))}>Удалить</Button>
              </div>
            </Card>
          ))}
          <Dialog open={showVercelDialog} onOpenChange={setShowVercelDialog}>
            <DialogTrigger asChild><Button className="w-full" variant="outline"><IconPlus className="w-4 h-4 mr-2" />Добавить</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Vercel Аккаунт</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>Token</Label><Input placeholder="vercel_..." value={vercelForm.token} onChange={(e) => setVercelForm({...vercelForm, token: e.target.value})} className="mt-2" /></div>
                <div><Button onClick={handleVercelSave} className="w-full">Сохранить</Button></div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <IconServer className="w-5 h-5 text-emerald-600" />
          Supabase
        </h2>
        <div className="space-y-3">
          {supabaseAccounts.map((account) => (
            <Card key={account.id} className="p-6">
              <div className="flex justify-between mb-4">
                <h3 className="font-semibold">Проект</h3>
                <span className="text-xs bg-green-100 px-2 py-1 rounded">Активен</span>
              </div>
              <div className="space-y-2 mb-4">
                <div><p className="text-xs text-muted-foreground">URL</p><p className="text-sm bg-muted p-2 rounded font-mono truncate">{account.projectUrl}</p></div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => { setEditingSupabase(account); setSupabaseForm(account); setShowSupabaseDialog(true); }}>Изменить</Button>
                <Button variant="destructive" size="sm" onClick={() => setSupabaseAccounts(supabaseAccounts.filter(a => a.id !== account.id))}>Удалить</Button>
              </div>
            </Card>
          ))}
          <Dialog open={showSupabaseDialog} onOpenChange={setShowSupabaseDialog}>
            <DialogTrigger asChild><Button className="w-full" variant="outline"><IconPlus className="w-4 h-4 mr-2" />Добавить</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Supabase Проект</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>URL</Label><Input placeholder="https://xxx.supabase.co" value={supabaseForm.projectUrl} onChange={(e) => setSupabaseForm({...supabaseForm, projectUrl: e.target.value})} className="mt-2" /></div>
                <div><Label>API Key</Label><Input placeholder="eyJ..." value={supabaseForm.apiKey} onChange={(e) => setSupabaseForm({...supabaseForm, apiKey: e.target.value})} className="mt-2" /></div>
                <div><Button onClick={handleSupabaseSave} className="w-full">Сохранить</Button></div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}
