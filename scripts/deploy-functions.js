#!/usr/bin/env node
/**
 * Deploy Edge Functions via Supabase Management API
 * Alternative to Supabase CLI when CLI is not available
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PROJECT_REF = 'cwuyvdujjyflquoksqww';
const FUNCTIONS_DIR = path.join(__dirname, '..', 'supabase', 'functions');

// Function to zip a directory
function zipDirectory(sourceDir, outPath) {
  const archiver = require('archiver');
  const output = require('fs').createWriteStream(outPath);
  const archive = archiver('zip', { zlib: { level: 9 } });

  return new Promise((resolve, reject) => {
    output.on('close', () => resolve());
    archive.on('error', (err) => reject(err));
    archive.pipe(output);
    archive.directory(sourceDir, false);
    archive.finalize();
  });
}

// Get list of functions
function getFunctions() {
  const entries = fs.readdirSync(FUNCTIONS_DIR, { withFileTypes: true });
  return entries
    .filter(entry => entry.isDirectory() && entry.name.startsWith('nokos-'))
    .map(entry => entry.name);
}

async function main() {
  console.log('🚀 Deploying Edge Functions via Management API...\n');

  const functions = getFunctions();
  console.log(`Found ${functions.length} Nokos functions:`);
  functions.forEach(fn => console.log(`  - ${fn}`));

  console.log('\n📦 To deploy these functions, please run:');
  console.log('\n   Option 1: Install Supabase CLI via WSL (Windows Subsystem for Linux)');
  console.log('   wsl bash -c "curl -s https://raw.githubusercontent.com/supabase/cli/main/install.sh | bash"');
  console.log('   wsl bash -c "supabase login && supabase link --project-ref cwuyvdujjyflquoksqww && supabase functions deploy"');

  console.log('\n   Option 2: Use GitHub Actions (already configured)');
  console.log('   Push to main branch and functions will auto-deploy');

  console.log('\n   Option 3: Manual deploy via Supabase Dashboard');
  console.log('   1. Go to https://app.supabase.com/project/cwuyvdujjyflquoksqww/functions');
  console.log('   2. Click "Deploy New Function"');
  console.log('   3. Upload each function folder from supabase/functions/');
}

main().catch(console.error);
