import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { isUuid } from '@/lib/admin-auth';
import { isE2EMockModeEnabled } from '@/lib/e2e-config';
import { noStoreJson } from '@/lib/response';
import { createServiceRoleSupabaseClient } from '@/lib/supabase-server';
import { EventData } from '@/lib/types';

const wishRateLimitMap = new Map<string, number>();

let cleanupInterval: ReturnType<typeof setInterval> | null = null;
if (!cleanupInterval) {
  const interval = setInterval(() => {
    const cutoff = Date.now() - 120000;
    for (const [key, time] of wishRateLimitMap.entries()) {
      if (time < cutoff) {
        wishRateLimitMap.delete(key);
      }
    }
  }, 60000);
  interval.unref?.();
  cleanupInterval = interval;
}

function sanitizeSenderName(name: string | null | undefined) {
  if (!name || typeof name !== 'string') return null;

  const cleaned = name
    .replace(/<[^>]*>/g, '')
    .replace(/[<>"'&]/g, '')
    .trim()
    .slice(0, 50);

  return cleaned || null;
}

function sanitizeWishText(text: string) {
  return text.replace(/<[^>]*>/g, '').replace(/[<>]/g, '').trim();
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const eventId = typeof body.eventId === 'string' ? body.eventId : '';
    const rawText = typeof body.text === 'string' ? body.text : '';
    const text = sanitizeWishText(rawText);
    const senderName = sanitizeSenderName(body.senderName);

    if (!eventId || !text) {
      return noStoreJson({ error: 'eventId dan text wajib diisi' }, { status: 400 });
    }

    if (!isUuid(eventId)) {
      return noStoreJson({ error: 'Format eventId tidak valid' }, { status: 400 });
    }

    const supabase = createServiceRoleSupabaseClient();
    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('id, max_chars, cooldown_seconds, is_active, wishing_wall_enabled')
      .eq('id', eventId)
      .single();
    const eventData = event as Pick<
      EventData,
      'id' | 'max_chars' | 'cooldown_seconds' | 'is_active' | 'wishing_wall_enabled'
    > | null;

    if (eventError || !eventData || !eventData.is_active) {
      return noStoreJson(
        { error: 'Event tidak ditemukan atau sudah berakhir' },
        { status: 404 },
      );
    }

    if (!eventData.wishing_wall_enabled) {
      return noStoreJson({ error: 'Wishing Wall belum dibuka untuk event ini' }, { status: 403 });
    }

    const maxChars = eventData.max_chars || 100;
    if (text.length < 2 || text.length > maxChars) {
      return noStoreJson(
        { error: `Panjang harapan harus 2-${maxChars} karakter` },
        { status: 400 },
      );
    }

    const forwarded = request.headers.get('x-forwarded-for');
    const ip =
      forwarded?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'unknown';
    const ipHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);

    if (!isE2EMockModeEnabled()) {
      const cooldownMs = (eventData.cooldown_seconds || 10) * 1000;
      const lastSent = wishRateLimitMap.get(ipHash) || 0;
      const timeSince = Date.now() - lastSent;

      if (timeSince < cooldownMs) {
        const waitSeconds = Math.ceil((cooldownMs - timeSince) / 1000);
        return noStoreJson(
          { error: `Terlalu cepat. Tunggu ${waitSeconds} detik lagi.` },
          { status: 429 },
        );
      }
    }

    const { data: bannedWishes, error: bannedError } = await supabase
      .from('wishes')
      .select('id')
      .eq('event_id', eventId)
      .eq('ip_hash', ipHash)
      .eq('is_banned', true)
      .limit(1);

    if (bannedError) {
      console.error('Wish ban check error:', bannedError);
      return noStoreJson({ error: 'Gagal memverifikasi status akun' }, { status: 500 });
    }

    const bannedRows = bannedWishes as { id: string }[] | null;
    if (bannedRows && bannedRows.length > 0) {
      return noStoreJson({ error: 'Akun anda telah di-ban dari event ini' }, { status: 403 });
    }

    const { error: insertError } = await supabase.from('wishes').insert({
      event_id: eventId,
      text,
      sender_name: senderName,
      status: 'pending',
      ip_hash: ipHash,
      approved_at: null,
      approved_by: null,
    });

    if (insertError) {
      console.error('Wish insert error:', insertError);
      return noStoreJson({ error: 'Gagal menyimpan harapan' }, { status: 500 });
    }

    wishRateLimitMap.set(ipHash, Date.now());

    return noStoreJson({
      success: true,
      message: 'Harapan terkirim! Menunggu persetujuan moderator.',
      autoApproved: false,
    });
  } catch (error) {
    console.error('Wish API error:', error);
    return noStoreJson({ error: 'Internal server error' }, { status: 500 });
  }
}
