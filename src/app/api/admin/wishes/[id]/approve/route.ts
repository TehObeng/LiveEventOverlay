import { NextRequest } from 'next/server';
import { requireAdminUser, isUuid, jsonError } from '@/lib/admin-auth';
import { noStoreJson } from '@/lib/response';
import { createServiceRoleSupabaseClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function POST(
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
    const { error } = await supabase
      .from('wishes')
      .update({
        status: 'approved',
        approved_at: new Date().toISOString(),
        approved_by: auth.user.email || 'admin',
      })
      .eq('id', id);

    if (error) {
      return jsonError(error.message, 500);
    }

    return noStoreJson({
      success: true,
      message: 'Harapan disetujui',
    });
  } catch (error) {
    console.error('Admin approve wish error:', error);
    return jsonError('Internal server error', 500);
  }
}
