const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.log('No keys found in .env.local!');
  // Read from src/lib/supabase.ts
  const fs = require('fs');
  const code = fs.readFileSync('src/lib/supabase.ts', 'utf8');
  console.log('Found supabase.ts');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkBuckets() {
  const { data, error } = await supabase.storage.listBuckets();
  if (error) {
    console.error('Error fetching buckets:', JSON.stringify(error, null, 2));
  } else {
    console.log('Buckets:');
    data.forEach(b => console.log(`- ID: "${b.id}" / Name: "${b.name}"`));
  }
}

checkBuckets();
