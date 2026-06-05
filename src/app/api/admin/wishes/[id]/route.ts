import { NextRequest } from 'next/server';
import { requireAdminUser, isUuid, jsonError } from '@/lib/admin-auth';
import { noStoreJson } from '@/lib/response';
import { createServiceRoleSupabaseClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

function sanitizeSenderName(name: unknown) {
  if (typeof name !== 'string') return null;
  const cleaned = name
    .replace(/<[^>]*>/g, '')
    .replace(/[<>"'&]/g, '')
    .trim()
    .slice(0, 50);
  return cleaned || null;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminUser();
  if ('response' in auth) {
    return auth.response;
  }

  const { id } = await params;
  if (!isUuid(id)) {
    return jsonError('Wish ID tidak valid');
  }

  try {
    const body = await request.json();
    const updates: Record<string, unknown> = {};

    if ('text' in body) {
      const text = typeof body.text === 'string' ? body.text.replace(/<[^>]*>/g, '').replace(/[<>]/g, '').trim() : '';
      if (text.length < 2 || text.length > 500) {
        return jsonError('Harapan harus diisi dan maksimal 500 karakter');
      }
      updates.text = text;
    }

    if ('sender_name' in body) {
      updates.sender_name = sanitizeSenderName(body.sender_name);
    }

    if (Object.keys(updates).length === 0) {
      return jsonError('Tidak ada perubahan yang dikirim');
    }

    const supabase = createServiceRoleSupabaseClient();
    const { error } = await supabase
      .from('wishes')
      .update(updates)
      .eq('id', id);

    if (error) {
      return jsonError(error.message, 500);
    }

    return noStoreJson({
      success: true,
      message: 'Harapan diperbarui',
    });
  } catch (error) {
    console.error('Admin wish PATCH error:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminUser();
  if ('response' in auth) {
    return auth.response;
  }

  const { id } = await params;
  if (!isUuid(id)) {
    return jsonError('Wish ID tidak valid');
  }

  try {
    const supabase = createServiceRoleSupabaseClient();
    const { error } = await supabase.from('wishes').delete().eq('id', id);

    if (error) {
      return jsonError(error.message, 500);
    }

    return noStoreJson({
      success: true,
      message: 'Harapan dihapus',
    });
  } catch (error) {
    console.error('Admin wish DELETE error:', error);
    return jsonError('Internal server error', 500);
  }
}
