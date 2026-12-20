// Supabase client used by the /api/saved routes

const { createClient } = require('@supabase/supabase-js');

// null when SUPABASE_URL or SUPABASE_KEY is missing from .env
const supabase =
  process.env.SUPABASE_URL && process.env.SUPABASE_KEY
    ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY)
    : null;

module.exports = supabase;
