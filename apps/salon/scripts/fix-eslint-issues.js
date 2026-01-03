#!/usr/bin/env node

/**
 * This script fixes common ESLint issues in the codebase
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Directories to process
const directories = [
  'src/hooks',
  'src/lib',
  'src/components',
  'src/app'
];

// Apply automatic fixes
console.log('Applying automatic ESLint fixes...');
try {
  execSync('npx eslint src --ext .ts,.tsx --fix', { stdio: 'inherit' });
} catch (error) {
  console.log('Some issues could not be fixed automatically');
}

// Function to process TypeScript files
function processTypeScriptFiles(directory) {
  const files = fs.readdirSync(directory, { withFileTypes: true });
  
  for (const file of files) {
    const fullPath = path.join(directory, file.name);
    
    if (file.isDirectory()) {
      processTypeScriptFiles(fullPath);
      continue;
    }
    
    if (!file.name.endsWith('.ts') && !file.name.endsWith('.tsx')) {
      continue;
    }
    
    // Skip generated files
    if (fullPath.includes('generated') || file.name.includes('.generated.')) {
      continue;
    }
    
    console.log(`Processing ${fullPath}`);
    
    let content = fs.readFileSync(fullPath, 'utf8');
    let modified = false;
    
    // Replace any with unknown for function parameters
    const anyParamRegex = /\(([^)]*): any([^)]*)\)/g;
    content = content.replace(anyParamRegex, (match, before, after) => {
      modified = true;
      return `(${before}: unknown${after})`;
    });
    
    // Replace any with unknown in generic types
    const anyGenericRegex = /<([^<>]*?)any([^<>]*?)>/g;
    content = content.replace(anyGenericRegex, (match, before, after) => {
      modified = true;
      return `<${before}unknown${after}>`;
    });
    
    // Replace Record<string, any> with Record<string, unknown>
    const recordAnyRegex = /Record<string, any>/g;
    content = content.replace(recordAnyRegex, () => {
      modified = true;
      return 'Record<string, unknown>';
    });
    
    // Fix common React dependency array issues
    const useEffectMissingDepsRegex = /useEffect\(\(\) => \{([^}]*)\}, \[\]\);/g;
    content = content.replace(useEffectMissingDepsRegex, (match, body) => {
      if (body.includes('form.') || body.includes('props.')) {
        modified = true;
        return match.replace('[]', body.includes('form.') ? '[form]' : '[props]');
      }
      return match;
    });
    
    if (modified) {
      fs.writeFileSync(fullPath, content);
      console.log(`Updated ${fullPath}`);
    }
  }
}

// Run the processor on each directory
for (const dir of directories) {
  console.log(`Processing directory: ${dir}`);
  processTypeScriptFiles(dir);
}

console.log('Processing complete. Run eslint again to check for remaining issues.'); 