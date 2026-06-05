import { NextRequest } from 'next/server';
import { WishingWallOutput } from '@/lib/types';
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
  const stringFields = ['name', 'text_color', 'card_bg_color', 'accent_color', 'font_family'];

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
    if (field in body) {
      const value = typeof body[field] === 'string' ? String(body[field]).trim() : '';
      if (field === 'name' && !value) {
        throw new Error('Nama output wajib diisi');
      }
      if (value) {
        result[field] = value;
      }
    }
  }

  return result;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ outputId: string }> },
) {
  const auth = await requireAdminUser();
  if ('response' in auth) {
    return auth.response;
  }

  const { outputId } = await params;
  if (!isUuid(outputId)) {
    return jsonError('Output ID tidak valid');
  }

  try {
    const supabase = createServiceRoleSupabaseClient();
    const { data, error } = await supabase
      .from('wishing_wall_outputs')
      .select('*')
      .eq('id', outputId)
      .maybeSingle();

    if (error) {
      return jsonError(error.message, 500);
    }

    if (!data) {
      return jsonError('Output tidak ditemukan', 404);
    }

    return noStoreJson({ output: data as WishingWallOutput });
  } catch (error) {
    console.error('Admin wishing wall output GET error:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ outputId: string }> },
) {
  const auth = await requireAdminUser();
  if ('response' in auth) {
    return auth.response;
  }

  const { outputId } = await params;
  if (!isUuid(outputId)) {
    return jsonError('Output ID tidak valid');
  }

  try {
    const body = await request.json();
    const updates = normalizeOutputInput(body as Record<string, unknown>);
    if (Object.keys(updates).length === 0) {
      return jsonError('Tidak ada perubahan yang dikirim');
    }

    const supabase = createServiceRoleSupabaseClient();
    const { data, error } = await supabase
      .from('wishing_wall_outputs')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', outputId)
      .select('*')
      .single();

    if (error || !data) {
      return jsonError(error?.message || 'Gagal memperbarui output', 500);
    }

    return noStoreJson({ output: data as WishingWallOutput });
  } catch (error) {
    console.error('Admin wishing wall output PATCH error:', error);
    return jsonError(error instanceof Error ? error.message : 'Internal server error', 500);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ outputId: string }> },
) {
  const auth = await requireAdminUser();
  if ('response' in auth) {
    return auth.response;
  }

  const { outputId } = await params;
  if (!isUuid(outputId)) {
    return jsonError('Output ID tidak valid');
  }

  try {
    const supabase = createServiceRoleSupabaseClient();
    const { error } = await supabase
      .from('wishing_wall_outputs')
      .delete()
      .eq('id', outputId);

    if (error) {
      return jsonError(error.message, 500);
    }

    return noStoreJson({ success: true, message: 'Output dihapus' });
  } catch (error) {
    console.error('Admin wishing wall output DELETE error:', error);
    return jsonError('Internal server error', 500);
  }
}
