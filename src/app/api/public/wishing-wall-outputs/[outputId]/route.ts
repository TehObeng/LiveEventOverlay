import { NextRequest } from 'next/server';
import { isUuid, jsonError } from '@/lib/admin-auth';
import { toPublicWishingWallOutput } from '@/lib/public';
import { noStoreJson } from '@/lib/response';
import { createServiceRoleSupabaseClient } from '@/lib/supabase-server';
import { WishingWallOutput } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ outputId: string }> },
) {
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

    return noStoreJson({
      output: toPublicWishingWallOutput(data as WishingWallOutput),
    });
  } catch (error) {
    console.error('Public wishing wall output GET error:', error);
    return jsonError('Internal server error', 500);
  }
}
