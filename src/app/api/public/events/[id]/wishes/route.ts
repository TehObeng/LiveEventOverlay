import { NextRequest } from 'next/server';
import { Wish } from '@/lib/types';
import { isUuid, jsonError } from '@/lib/admin-auth';
import {
  encodePublicMessageCursor,
  isMessageAfterCursor,
  parsePublicMessageCursor,
  sortApprovedMessagesByCursor,
} from '@/lib/public-message-cursor';
import { toPublicApprovedWish } from '@/lib/public';
import { getSchemaSyncMessage, isMissingColumnError } from '@/lib/supabase-errors';
import { noStoreJson } from '@/lib/response';
import { createServiceRoleSupabaseClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

function isValidIsoString(value: string) {
  return !Number.isNaN(new Date(value).getTime());
}

function isNoRowsFoundError(error: { message?: string } | null | undefined) {
  return error?.message === 'No rows found';
}

const PAGE_SIZE = 50;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!isUuid(id)) {
    return jsonError('Event ID tidak valid');
  }

  const since = request.nextUrl.searchParams.get('since');
  const cursor = parsePublicMessageCursor(since);
  if (since && !cursor && !isValidIsoString(since)) {
    return jsonError('Parameter since tidak valid');
  }

  try {
    const supabase = createServiceRoleSupabaseClient();

    const eventPromise = supabase
      .from('events')
      .select('*')
      .eq('id', id)
      .eq('is_active', true)
      .single();

    const createApprovedWishQuery = () => {
      const query = supabase
        .from('wishes')
        .select('id, text, sender_name, approved_at')
        .eq('event_id', id)
        .eq('status', 'approved');

      return query;
    };

    const wishPromise = cursor
      ? Promise.all([
          createApprovedWishQuery()
            .eq('approved_at', cursor.approvedAt)
            .order('id', { ascending: true }),
          createApprovedWishQuery()
            .gt('approved_at', cursor.approvedAt)
            .order('approved_at', { ascending: true })
            .limit(PAGE_SIZE),
        ])
      : createApprovedWishQuery()
          .order('approved_at', { ascending: true })
          .limit(PAGE_SIZE);

    const [eventResult, rawWishResult] = await Promise.all([
      eventPromise,
      wishPromise,
    ]);

    if (eventResult.error) {
      if (isMissingColumnError(eventResult.error, 'events.wishing_wall_cleared_at')) {
        return jsonError(getSchemaSyncMessage('events.wishing_wall_cleared_at'), 500);
      }

      if (isNoRowsFoundError(eventResult.error)) {
        return jsonError('Event tidak ditemukan atau sudah berakhir', 404);
      }

      return jsonError(eventResult.error.message, 500);
    }

    if (!eventResult.data) {
      return jsonError('Event tidak ditemukan atau sudah berakhir', 404);
    }

    const eventData = eventResult.data as { wishing_wall_cleared_at?: string | null };
    const clearedAt = eventData.wishing_wall_cleared_at ?? null;

    const collectedRows: Pick<Wish, 'id' | 'text' | 'sender_name' | 'approved_at'>[] = [];

    if (Array.isArray(rawWishResult)) {
      const [sameTimestampResult, newerWishesResult] = rawWishResult;

      if (sameTimestampResult.error) {
        return jsonError(sameTimestampResult.error.message, 500);
      }

      if (newerWishesResult.error) {
        return jsonError(newerWishesResult.error.message, 500);
      }

      collectedRows.push(...((sameTimestampResult.data || []) as Pick<Wish, 'id' | 'text' | 'sender_name' | 'approved_at'>[]));
      collectedRows.push(...((newerWishesResult.data || []) as Pick<Wish, 'id' | 'text' | 'sender_name' | 'approved_at'>[]));
    } else {
      if (rawWishResult.error) {
        return jsonError(rawWishResult.error.message, 500);
      }

      collectedRows.push(...((rawWishResult.data || []) as Pick<Wish, 'id' | 'text' | 'sender_name' | 'approved_at'>[]));
    }

    const sortedWishes = sortApprovedMessagesByCursor(collectedRows);
    const pageRows = (cursor
      ? sortedWishes.filter((wish) => isMessageAfterCursor(wish, cursor))
      : sortedWishes
    )
      .filter((wish) => !clearedAt || (wish.approved_at ?? '') > clearedAt)
      .slice(0, PAGE_SIZE);

    const wishes = pageRows.map(toPublicApprovedWish);
    const nextSince = encodePublicMessageCursor(pageRows[pageRows.length - 1]) || since;

    return noStoreJson({
      wishes,
      nextSince: nextSince || null,
      clearedAt,
    });
  } catch (error) {
    console.error('Public wishes GET error:', error);
    return jsonError('Internal server error', 500);
  }
}
