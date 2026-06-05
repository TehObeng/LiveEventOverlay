import assert from 'node:assert/strict';
import test from 'node:test';

import type { Wish } from '../src/lib/types.ts';

process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost:54321';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-for-local-tests-with-length';
process.env.MOCK_BACKEND_STORE_NAMESPACE = 'unit';
delete process.env.LIVE_DATA_BACKEND;
delete process.env.NEXT_PUBLIC_LIVE_DATA_BACKEND;
delete process.env.E2E_USE_MOCK_BACKEND;
delete process.env.NEXT_PUBLIC_E2E_MOCK_BACKEND;

const EVENT_ID = '11111111-1111-4111-8111-111111111111';

async function postWish(body: unknown, ip = '203.0.113.10') {
  const { POST } = await import('../src/app/api/wish/route.ts');
  return POST(new Request('http://localhost/api/wish', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
  }) as never);
}

async function setupEnabledEvent() {
  const { resetMockDatabase } = await import('../src/lib/mock-backend.ts');
  const { createServiceRoleSupabaseClient } = await import('../src/lib/supabase-server.ts');
  await resetMockDatabase();
  const supabase = createServiceRoleSupabaseClient();
  await supabase
    .from('events')
    .update({ wishing_wall_enabled: true, cooldown_seconds: 3 })
    .eq('id', EVENT_ID);
  return supabase;
}

test('POST /api/wish rejects invalid event ids', async () => {
  const response = await postWish({ eventId: 'bad-id', text: 'Wish text' }, '203.0.113.11');
  assert.equal(response.status, 400);
});

test('POST /api/wish rejects disabled wishing wall', async () => {
  const { resetMockDatabase } = await import('../src/lib/mock-backend.ts');
  await resetMockDatabase();

  const response = await postWish({ eventId: EVENT_ID, text: 'Wish text' }, '203.0.113.12');
  assert.equal(response.status, 403);
});

test('POST /api/wish inserts pending wishes and never auto-approves', async () => {
  const supabase = await setupEnabledEvent();

  const response = await postWish({ eventId: EVENT_ID, text: 'Semoga acaranya lancar', senderName: 'Danel' }, '203.0.113.13');
  assert.equal(response.status, 200);

  const { data } = await supabase
    .from('wishes')
    .select('*')
    .eq('event_id', EVENT_ID)
    .eq('text', 'Semoga acaranya lancar') as { data: Wish[] | null };
  assert.equal(data?.length, 1);
  assert.equal(data?.[0]?.status, 'pending');
  assert.equal(data?.[0]?.approved_at, null);
});

test('POST /api/wish rate-limits independently by IP', async () => {
  await setupEnabledEvent();

  const first = await postWish({ eventId: EVENT_ID, text: 'Wish pertama' }, '203.0.113.14');
  const second = await postWish({ eventId: EVENT_ID, text: 'Wish kedua' }, '203.0.113.14');

  assert.equal(first.status, 200);
  assert.equal(second.status, 429);
});

test('POST /api/wish rejects banned IP hashes', async () => {
  const crypto = await import('node:crypto');
  const supabase = await setupEnabledEvent();
  const ip = '203.0.113.15';
  const ipHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
  await supabase.from('wishes').insert({
    event_id: EVENT_ID,
    text: 'banned marker',
    status: 'rejected',
    ip_hash: ipHash,
    is_banned: true,
  });

  const response = await postWish({ eventId: EVENT_ID, text: 'Wish from banned user' }, ip);
  assert.equal(response.status, 403);
});

test('local wish moderation emits approved and rejected realtime events', async () => {
  const { subscribeToMockRealtimeEvents } = await import('../src/lib/mock-backend.ts');
  const supabase = await setupEnabledEvent();
  const events: string[] = [];
  const unsubscribe = subscribeToMockRealtimeEvents(EVENT_ID, (event) => {
    events.push(event.type);
  });

  await supabase.from('wishes').insert({
    id: '33333333-3333-4333-8333-333333333331',
    event_id: EVENT_ID,
    text: 'Approve me',
    status: 'pending',
  });
  await supabase
    .from('wishes')
    .update({ status: 'approved', approved_at: new Date().toISOString(), approved_by: 'admin' })
    .eq('id', '33333333-3333-4333-8333-333333333331');
  await supabase.from('wishes').insert({
    id: '33333333-3333-4333-8333-333333333332',
    event_id: EVENT_ID,
    text: 'Reject me',
    status: 'pending',
  });
  await supabase
    .from('wishes')
    .update({ status: 'rejected' })
    .eq('id', '33333333-3333-4333-8333-333333333332');

  unsubscribe();
  assert.deepEqual(events, ['approved-wish', 'rejected-wish']);
});
