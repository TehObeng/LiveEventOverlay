import { readFileSync } from 'node:fs';
import nextEnv from '@next/env';
import { createClient } from '@supabase/supabase-js';

const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd());

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const checks = [
  {
    table: 'events',
    label: 'events.overlay_cleared_at',
    select: 'overlay_cleared_at',
  },
  {
    table: 'events',
    label: 'events.auto_approve',
    select: 'auto_approve',
  },
  {
    table: 'events',
    label: 'events.is_active',
    select: 'is_active',
  },
  {
    table: 'events',
    label: 'events.wishing_wall_enabled',
    select: 'wishing_wall_enabled',
  },
  {
    table: 'events',
    label: 'events.wishing_wall_cleared_at',
    select: 'wishing_wall_cleared_at',
  },
  {
    table: 'messages',
    label: 'messages.risk_level',
    select: 'risk_level',
  },
  {
    table: 'messages',
    label: 'messages.ip_hash',
    select: 'ip_hash',
  },
  {
    table: 'messages',
    label: 'messages.is_banned',
    select: 'is_banned',
  },
  {
    table: 'messages',
    label: 'messages.approved_by',
    select: 'approved_by',
  },
  {
    table: 'admin_users',
    label: 'admin_users.is_active',
    select: 'is_active',
  },
  {
    table: 'site_content',
    label: 'site_content.content',
    select: 'content',
  },
  {
    table: 'wishes',
    label: 'wishes required columns',
    select: 'id,event_id,text,sender_name,status,ip_hash,is_banned,created_at,approved_at,approved_by',
  },
  {
    table: 'wishing_wall_outputs',
    label: 'wishing_wall_outputs required columns',
    select: 'id,event_id,name,width,height,max_visible_wishes,card_min_width,card_max_width,font_size,text_color,card_bg_color,card_bg_opacity,accent_color,animation_intensity,font_family,created_at,updated_at',
  },
];

const staticFiles = ['supabase/schema.sql', 'supabase/schema-wishing-wall.sql'];
const staticNeedles = [
  'wishing_wall_enabled',
  'wishing_wall_cleared_at',
  'CREATE TABLE IF NOT EXISTS wishes',
  'CREATE TABLE IF NOT EXISTS wishing_wall_outputs',
  'max_visible_wishes',
  'card_min_width',
  'card_max_width',
  'animation_intensity',
];

function isPlaceholderSupabaseConfig() {
  return (
    !supabaseUrl ||
    !serviceRoleKey ||
    supabaseUrl.includes('your-project-ref') ||
    serviceRoleKey.includes('your-service-role') ||
    serviceRoleKey.includes('your-service-role-key')
  );
}

function runStaticCheck(reason) {
  const contents = staticFiles.map((file) => {
    try {
      return readFileSync(file, 'utf8');
    } catch {
      return '';
    }
  });
  const combined = contents.join('\n');
  const failures = staticNeedles.filter((needle) => !combined.includes(needle));

  console.log(`[INFO] Live Supabase schema check skipped: ${reason}.`);
  console.log('[INFO] Running static SQL schema coverage check instead.');

  for (const needle of staticNeedles) {
    const ok = !failures.includes(needle);
    console.log(`[${ok ? 'OK' : 'MISSING'}] SQL contains ${needle}`);
  }

  if (failures.length > 0) {
    console.error('\nStatic schema check failed. Update supabase/schema.sql and supabase/schema-wishing-wall.sql.');
    process.exitCode = 1;
    return;
  }

  console.log('\nStatic schema check passed. SQL files cover required Wishing Wall schema.');
}

if (isPlaceholderSupabaseConfig()) {
  runStaticCheck('missing or placeholder NEXT_PUBLIC_SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY');
} else {
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  async function runCheck(check) {
    const result = await supabase.from(check.table).select(check.select).limit(1);

    if (result.error) {
      const missing = result.error.code === '42703' || result.error.code === '42P01';
      return {
        ...check,
        ok: false,
        missing,
        message: result.error.message,
      };
    }

    return {
      ...check,
      ok: true,
      missing: false,
      message: 'OK',
    };
  }

  const results = await Promise.all(checks.map(runCheck));
  const failures = results.filter((result) => !result.ok);

  for (const result of results) {
    const status = result.ok ? 'OK' : result.missing ? 'MISSING' : 'ERROR';
    console.log(`[${status}] ${result.label} -> ${result.message}`);
  }

  if (failures.length > 0) {
    console.error('\nSchema check failed. Run supabase/schema-repair.sql and supabase/schema-wishing-wall.sql in the Supabase SQL Editor, then rerun this command.');
    process.exitCode = 1;
  } else {
    console.log('\nSchema check passed. Supabase looks compatible with this app.');
  }
}
