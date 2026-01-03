// Script to update Next.js route handlers and page components to fix type errors
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

// Function to recursively find files in a directory
function findFiles(dir, pattern) {
  let results = [];
  const files = fs.readdirSync(dir);
  
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory()) {
      // Skip node_modules and .next directories
      if (file !== 'node_modules' && file !== '.next') {
        results = results.concat(findFiles(filePath, pattern));
      }
    } else if (pattern.test(file)) {
      results.push(filePath);
    }
  }
  
  return results;
}

// Function to update API route files
function updateApiRouteFile(filePath) {
  console.log(`Updating API route: ${filePath}`);
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Check if the file contains a route handler
    if (!content.includes('export async function GET') && 
        !content.includes('export async function POST') &&
        !content.includes('export async function PUT') &&
        !content.includes('export async function DELETE') &&
        !content.includes('export async function PATCH')) {
      return;
    }
    
    // Find and update RouteParams interface if it exists
    const routeParamsRegex = /interface\s+RouteParams\s*\{\s*params\s*:\s*\{\s*[^}]*\}\s*;?\s*\}/s;
    if (routeParamsRegex.test(content)) {
      content = content.replace(routeParamsRegex, (match) => {
        // Extract the inner type definition
        const innerType = match.match(/params\s*:\s*(\{\s*[^}]*\})/s)[1];
        return `interface RouteParams {\n  params: Promise<${innerType}> | ${innerType};\n}`;
      });
    }
    
    // Update route handlers to handle both Promise and non-Promise params
    const routeHandlerRegex = /(export\s+async\s+function\s+(?:GET|POST|PUT|DELETE|PATCH).*?\(\s*[^,]*,\s*\{\s*params\s*\}[^)]*\)\s*\{(?:[^}]*const\s+parameters\s*=\s*await\s+params[^}]*)?\s*const\s*\{\s*\w+\s*\}\s*=\s*)parameters/gs;
    content = content.replace(routeHandlerRegex, (match, prefix) => {
      // Check if we already have the params instanceof Promise check
      if (match.includes('params instanceof Promise')) {
        return match;
      }
      
      // Add the check
      return `${prefix}(params instanceof Promise ? await params : params)`;
    });
    
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`✅ Updated ${filePath}`);
  } catch (error) {
    console.error(`❌ Error updating ${filePath}:`, error);
  }
}

// Function to update page component files
function updatePageFile(filePath) {
  console.log(`Updating page component: ${filePath}`);
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Check if file is a page component
    if (!content.includes('export default function') || !content.includes('params')) {
      return;
    }
    
    // Find param interface (could be named differently in each file)
    const paramInterfaceRegex = /interface\s+(\w+Params)\s*\{\s*\w+\s*:\s*string\s*;?\s*\}/;
    const paramInterfaceMatch = content.match(paramInterfaceRegex);
    
    if (paramInterfaceMatch) {
      const interfaceName = paramInterfaceMatch[1];
      
      // Check if we already have PageProps type
      if (!content.includes(`type ${interfaceName}PageProps`)) {
        // Add PageProps type definition after the interface
        content = content.replace(paramInterfaceRegex, (match) => {
          return `${match}\n\n// Define the props type that Next.js expects\ntype ${interfaceName}PageProps = {\n  params: ${interfaceName};\n}`;
        });
      }
      
      // Update the component function
      const componentRegex = new RegExp(`export\\s+default\\s+function\\s+(\\w+)\\(\\{\\s*params\\s*\\}\\s*:\\s*\\{\\s*params\\s*:\\s*${interfaceName}\\s*\\}\\)\\s*\\{[^\\}]*const\\s+\\w+\\s*=\\s*(?:use\\(params(?:\\s+as\\s+any)?\\)(?:\\s+as\\s+${interfaceName})?|params\\.\\w+);`, 's');
      
      content = content.replace(componentRegex, (match, componentName) => {
        return `export default function ${componentName}(props: ${interfaceName}PageProps) {\n  const { params } = props;\n  const ${interfaceName.replace('Params', '').toLowerCase()}Id = params.${interfaceName.replace('Params', '').toLowerCase()}Id`;
      });
    }
    
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`✅ Updated ${filePath}`);
  } catch (error) {
    console.error(`❌ Error updating ${filePath}:`, error);
  }
}

// Main function
async function main() {
  const rootDir = process.cwd();
  const srcDir = path.join(rootDir, 'src');
  
  // Find all API route files
  const apiRouteFiles = findFiles(srcDir, /route\.ts$/);
  for (const file of apiRouteFiles) {
    updateApiRouteFile(file);
  }
  
  // Find all page component files
  const pageFiles = findFiles(srcDir, /page\.tsx$/);
  for (const file of pageFiles) {
    updatePageFile(file);
  }
  
  console.log('Done updating files. You may need to restart your Next.js server.');
}

main().catch(console.error); 