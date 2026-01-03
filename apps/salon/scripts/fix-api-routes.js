const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const readFile = promisify(fs.readFile);
const writeFile = promisify(fs.writeFile);
const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);

/**
 * Recursively get all .ts files in a directory
 */
async function getFiles(dir, fileList = []) {
  const files = await readdir(dir);
  
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stats = await stat(filePath);
    
    if (stats.isDirectory()) {
      fileList = await getFiles(filePath, fileList);
    } else if (file.endsWith('.ts') && file.includes('route.ts')) {
      fileList.push(filePath);
    }
  }
  
  return fileList;
}

/**
 * Fix API route handler type issues
 */
async function fixApiRoutes() {
  try {
    // Get all API route files
    const apiDir = path.resolve(process.cwd(), 'src', 'app', 'api');
    const files = await getFiles(apiDir);
    
    console.log(`Found ${files.length} API route files to process`);
    
    const imports = {
      apiRoute: /import.*createApiRoute.*from.*['"]@\/lib\/api-route['"];?/,
      apiRouteDefault: /import.*\{.*createApiRoute.*\}.*from.*['"]@\/lib\/api-route['"];?/,
      apiHandler: /import.*ApiHandler.*from.*['"]@\/lib\/api-route['"];?/,
      apiHandlerType: /ApiHandler<.*>/,
      apiResponse: /ApiResponse/,
    };
    
    let fixed = 0;
    
    // Process each file
    for (const file of files) {
      let content = await readFile(file, 'utf8');
      let originalContent = content;
      let modified = false;
      
      // Check if file has API handler issues
      const hasApiRouteImport = imports.apiRoute.test(content);
      const hasApiHandlerImport = imports.apiHandler.test(content);
      const usesApiHandler = imports.apiHandlerType.test(content);
      const usesApiResponse = imports.apiResponse.test(content);
      
      // If file doesn't import ApiHandler but needs it, add it
      if (!hasApiHandlerImport && !usesApiResponse) {
        if (hasApiRouteImport) {
          // Update existing import
          content = content.replace(
            imports.apiRouteDefault,
            (match) => {
              if (match.includes('ApiHandler')) return match; // Already there
              return match.replace(
                /\{(.*)\}/,
                (_, group) => `{${group.includes('ApiHandler') ? group : group + ', ApiHandler'}}` 
              );
            }
          );
        } else {
          // Add new import at the top
          content = `import { createApiRoute, ApiHandler } from "@/lib/api-route";\n${content}`;
        }
        modified = true;
      }
      
      // Find handler functions
      const handlerRegex = /(export\s+(?:async\s+)?function\s+(\w+)\s*\([^)]*\)|const\s+(\w+)\s*=\s*(?:async\s+)?\([^)]*\)\s*=>)\s*\{/g;
      const handlers = Array.from(content.matchAll(handlerRegex));
      
      // Process each handler function
      for (const handler of handlers) {
        const handlerName = handler[2] || handler[3];
        const handlerFunction = handler[0];
        
        if (handlerName && ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'].includes(handlerName)) {
          // It's an HTTP method handler, check if it needs fixing
          if (!content.includes(`${handlerName}: `) &&
              !content.includes(`createApiRoute`) &&
              !content.includes(`create${handlerName[0]}${handlerName.slice(1).toLowerCase()}Route`)) {
            
            // Convert from direct export to ApiHandler
            const handlerFuncRegex = new RegExp(
              `export\\s+(?:async\\s+)?function\\s+${handlerName}\\s*\\(([^)]*)\\)\\s*\\{([\\s\\S]*?)(?=export|$)`,
              'g'
            );
            
            const handlerMatch = handlerFuncRegex.exec(content);
            if (handlerMatch) {
              const params = handlerMatch[1];
              let body = handlerMatch[2];
              
              // Create new handler constant
              const newHandlerName = `${handlerName.toLowerCase()}Handler`;
              
              // See if handler already returns API response format
              const returnsApiResponse = /return\s*\{[^}]*success:/.test(body);
              
              if (!returnsApiResponse) {
                // Add API response structure
                body = body.replace(
                  /return\s+(NextResponse\.json\(([^)]*)\)|[^;]*;)/g,
                  (match, returnStmt, jsonContent) => {
                    if (jsonContent) {
                      return `return { 
  success: true, 
  data: ${jsonContent},
  timestamp: new Date().toISOString()
};`;
                    }
                    return match;
                  }
                );
              }
              
              // Create handler constant with ApiHandler type
              const newHandlerDecl = `const ${newHandlerName}: ApiHandler = async (${params}) ${body}`;
              
              // Replace original handler with the ApiHandler version
              content = content.replace(handlerMatch[0], newHandlerDecl);
              
              // Add the export statement at the end
              content += `\nexport const ${handlerName} = createApiRoute({\n  ${handlerName}: ${newHandlerName}\n});\n`;
              
              modified = true;
            }
          }
        }
      }
      
      // Save changes if modified
      if (modified && content !== originalContent) {
        await writeFile(file, content);
        fixed++;
        console.log(`Fixed: ${file}`);
      }
    }
    
    console.log(`Fixed ${fixed} files out of ${files.length}`);
    
  } catch (error) {
    console.error('Error fixing API routes:', error);
  }
}

// Run the script
fixApiRoutes().then(() => {
  console.log('Done');
}).catch(console.error); 