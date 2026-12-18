const { createClient } = require('@supabase/supabase-js');
const { supabase } = require('./supabase');

const rawPlatformUrl = process.env.PLATFORM_SUPABASE_URL || process.env.SUPABASE_URL;
const rawPlatformKey = process.env.PLATFORM_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

const hasExternalPlatformDb = Boolean(
  rawPlatformUrl &&
  rawPlatformKey &&
  rawPlatformUrl.startsWith('http') &&
  !rawPlatformUrl.includes('your_') &&
  !rawPlatformUrl.includes('placeholder') &&
  !rawPlatformKey.includes('your_') &&
  !rawPlatformKey.includes('placeholder')
);

const platformSupabase = hasExternalPlatformDb
  ? createClient(rawPlatformUrl, rawPlatformKey)
  : supabase;

const isPlatformConfigured = Boolean(platformSupabase);

module.exports = { platformSupabase, isPlatformConfigured };
