import { NextRequest } from 'next/server';
import { DEFAULT_WISHING_WALL_OUTPUT, WishingWallOutput } from '@/lib/types';
import { requireAdminUser, isUuid, jsonError } from '@/lib/admin-auth';
import { noStoreJson } from '@/lib/response';
import { createServiceRoleSupabaseClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

function normalizeOutputInput(body: Record<string, unknown>) {
  const result: Record<string, unknown> = {};
  const numericFields = [
    'width',
    'height',
    'max_visible_wishes',
    'card_min_width',
    'card_max_width',
    'font_size',
    'card_bg_opacity',
    'animation_intensity',
  ];
  const stringFields = ['text_color', 'card_bg_color', 'accent_color', 'font_family'];

  for (const field of numericFields) {
    if (field in body) {
      const value = Number(body[field]);
      if (!Number.isFinite(value)) {
        throw new Error(`${field} tidak valid`);
      }
      result[field] = value;
    }
  }

  for (const field of stringFields) {
    if (typeof body[field] === 'string') {
      result[field] = String(body[field]).trim();
    }
  }

  return result;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminUser();
  if ('response' in auth) {
    return auth.response;
  }

  const { id } = await params;
  if (!isUuid(id)) {
    return jsonError('Event ID tidak valid');
  }

  try {
    const supabase = createServiceRoleSupabaseClient();
    const { data, error } = await supabase
      .from('wishing_wall_outputs')
      .select('*')
      .eq('event_id', id)
      .order('created_at', { ascending: false });

    if (error) {
      return jsonError(error.message, 500);
    }

    return noStoreJson({ outputs: (data || []) as WishingWallOutput[] });
  } catch (error) {
    console.error('Admin wishing wall outputs GET error:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminUser();
  if ('response' in auth) {
    return auth.response;
  }

  const { id } = await params;
  if (!isUuid(id)) {
    return jsonError('Event ID tidak valid');
  }

  try {
    const body = await request.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) {
      return jsonError('Nama output wajib diisi');
    }

    const supabase = createServiceRoleSupabaseClient();
    const { data, error } = await supabase
      .from('wishing_wall_outputs')
      .insert({
        event_id: id,
        name,
        ...DEFAULT_WISHING_WALL_OUTPUT,
        ...normalizeOutputInput(body),
      })
      .select('*')
      .single();

    if (error || !data) {
      return jsonError(error?.message || 'Gagal membuat output', 500);
    }

    return noStoreJson({ output: data as WishingWallOutput });
  } catch (error) {
    console.error('Admin wishing wall output POST error:', error);
    return jsonError(error instanceof Error ? error.message : 'Internal server error', 500);
  }
}
