import { NextRequest } from 'next/server';
import { isUuid } from '@/lib/admin-auth';
import { getLiveDataBackend } from '@/lib/data-backend';
import { subscribeToMockRealtimeEvents } from '@/lib/mock-backend';
import { PublicWishRealtimeEvent } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const WISH_EVENTS = new Set<PublicWishRealtimeEvent['type']>([
  'approved-wish',
  'rejected-wish',
  'wall-cleared',
  'output-config-updated',
]);

function encodeSseChunk(event: string, data: unknown, id?: number) {
  return `${id ? `id: ${id}\n` : ''}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!isUuid(id)) {
    return new Response('Invalid event id', { status: 400 });
  }

  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  const isLocalBackend = getLiveDataBackend() === 'local';

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      const send = (chunk: string) => controller.enqueue(encoder.encode(chunk));

      send(': connected\n\n');

      heartbeat = setInterval(() => {
        send(': keepalive\n\n');
      }, 15000);

      if (isLocalBackend) {
        unsubscribe = subscribeToMockRealtimeEvents(id, (event) => {
          if (WISH_EVENTS.has(event.type as PublicWishRealtimeEvent['type'])) {
            send(encodeSseChunk(event.type, event, event.seq));
          }
        });
      }
    },
    cancel() {
      if (heartbeat) {
        clearInterval(heartbeat);
      }

      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
