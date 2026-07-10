// test_upload.mjs
import fs from 'fs';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.log('No keys!');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const dummyContent = 'Hello Word!';
  // Create a blob-like structure or just string
  
  const { data, error } = await supabase.storage
    .from('zuxop-payment')
    .upload('test_anon_upload.txt', dummyContent, {
      contentType: 'text/plain',
      upsert: true
    });
    
  if (error) {
    console.error('SERVER ERROR REASON FULL:', JSON.stringify(error, null, 2));
    console.error('Message:', error.message);
  } else {
    console.log('UPLOAD SUCCESS:', data);
  }
}

run();
