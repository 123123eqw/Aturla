#!/usr/bin/env node
/**
 * Deploy Edge Functions via Supabase Management API
 * Usage: node scripts/deploy-functions-api.js <SUPABASE_ACCESS_TOKEN>
 * Get token from: https://app.supabase.com/account/tokens
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PROJECT_REF = 'cwuyvdujjyflquoksqww';
const FUNCTIONS_DIR = path.join(__dirname, '..', 'supabase', 'functions');

const token = process.argv[2] || process.env.SUPABASE_ACCESS_TOKEN;

if (!token) {
  console.error('❌ Error: SUPABASE_ACCESS_TOKEN required');
  console.log('\n📋 To get your access token:');
  console.log('   1. Go to https://app.supabase.com/account/tokens');
  console.log('   2. Click "Generate New Token"');
  console.log('   3. Run: node scripts/deploy-functions-api.js <token>');
  process.exit(1);
}

// Get list of functions
function getFunctions() {
  const entries = fs.readdirSync(FUNCTIONS_DIR, { withFileTypes: true });
  return entries
    .filter(entry => entry.isDirectory())
    .map(entry => ({
      name: entry.name,
      path: path.join(FUNCTIONS_DIR, entry.name)
    }));
}

// Create zip file for function
function createZip(functionPath, functionName) {
  const zipPath = path.join(__dirname, `${functionName}.zip`);
  
  // Use PowerShell to create zip
  try {
    execSync(
      `powershell -Command "Compress-Archive -Path '${functionPath}\*' -DestinationPath '${zipPath}' -Force"`,
      { stdio: 'pipe' }
    );
    return zipPath;
  } catch (err) {
    console.error(`Failed to create zip for ${functionName}:`, err.message);
    return null;
  }
}

// Deploy function via API
async function deployFunction(functionName, zipPath) {
  const FormData = require('form-data');
  const fetch = require('node-fetch');
  
  const form = new FormData();
  form.append('file', fs.createReadStream(zipPath));
  
  const url = `https://api.supabase.com/v1/projects/${PROJECT_REF}/functions/${functionName}`;
  
  try {
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
        ...form.getHeaders()
      },
      body: form
    });
    
    if (response.ok) {
      console.log(`✅ ${functionName} deployed`);
      return true;
    } else {
      const text = await response.text();
      console.error(`❌ ${functionName} failed: ${text}`);
      return false;
    }
  } catch (err) {
    console.error(`❌ ${functionName} error:`, err.message);
    return false;
  }
}

async function main() {
  console.log('🚀 Deploying Edge Functions via Management API...\n');
  
  const functions = getFunctions();
  console.log(`Found ${functions.length} functions:`);
  functions.forEach(fn => console.log(`  - ${fn.name}`));
  
  console.log('\n📦 Deploying...\n');
  
  let success = 0;
  let failed = 0;
  
  for (const fn of functions) {
    const zipPath = createZip(fn.path, fn.name);
    if (!zipPath) {
      failed++;
      continue;
    }
    
    // Check if required packages are installed
    if (!fs.existsSync(path.join(__dirname, '..', 'node_modules', 'form-data'))) {
      console.log('📥 Installing required packages...');
      execSync('npm install form-data node-fetch@2', { cwd: path.join(__dirname, '..'), stdio: 'inherit' });
    }
    
    const result = await deployFunction(fn.name, zipPath);
    if (result) success++; else failed++;
    
    // Cleanup
    try { fs.unlinkSync(zipPath); } catch {}
  }
  
  console.log(`\n✅ Deployed: ${success}, ❌ Failed: ${failed}`);
}

main().catch(console.error);
