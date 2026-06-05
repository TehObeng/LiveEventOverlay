import { test, expect, devices } from '@playwright/test';
import {
  DEFAULT_E2E_ADMIN_EMAIL,
  DEFAULT_E2E_ADMIN_PASSWORD,
  MOCK_SESSION_COOKIE,
} from '@/lib/e2e-config';
import { DEFAULT_WISHING_WALL_OUTPUT } from '@/lib/types';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || DEFAULT_E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || DEFAULT_E2E_ADMIN_PASSWORD;

function withAppPath(route: string) {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  if (!basePath || basePath === '/') return route;
  if (route === '/') return basePath;
  return `${basePath}${route.startsWith('/') ? route : `/${route}`}`;
}

async function resetMockSession(page: import('@playwright/test').Page) {
  const response = await page.request.post(withAppPath('/api/admin/session'), {
    data: {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      resetStore: true,
    },
  });
  expect(response.ok()).toBeTruthy();

  const setCookie = response.headers()['set-cookie'];
  expect(setCookie).toContain(MOCK_SESSION_COOKIE);
  const cookiePair = setCookie
    ?.split(',')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${MOCK_SESSION_COOKIE}=`));
  const cookieValue = cookiePair?.split(';')[0]?.split('=')[1];
  expect(cookieValue).toBeTruthy();

  const cookieOrigin = new URL(response.url() || process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000');
  await page.context().addCookies([{ name: MOCK_SESSION_COOKIE, value: cookieValue || '', url: cookieOrigin.origin, sameSite: 'Lax' }]);
  const cookie = `${MOCK_SESSION_COOKIE}=${cookieValue || ''}`;

  const eventsResponse = await page.request.get(withAppPath('/api/admin/events'), { headers: { cookie } });
  expect(eventsResponse.ok()).toBeTruthy();
  const eventsPayload = await eventsResponse.json();
  const event = eventsPayload.events?.[0];
  expect(event?.id).toBeTruthy();

  return { eventId: event.id as string, eventName: event.name as string, cookie };
}

test('@wishing-wall public submission, moderation, overlay live card, and config update', async ({ browser }) => {
  test.slow();
  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const adminPage = await adminContext.newPage();
  const publicContext = await browser.newContext({ viewport: devices['iPhone 13'].viewport });
  const publicPage = await publicContext.newPage();
  const overlayContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const overlayPage = await overlayContext.newPage();

  const { eventId, eventName, cookie } = await resetMockSession(adminPage);

  const enabledResponse = await adminPage.request.patch(withAppPath(`/api/admin/events/${eventId}`), {
    headers: { cookie },
    data: { wishing_wall_enabled: true },
  });
  expect(enabledResponse.ok()).toBeTruthy();

  const createOutputResponse = await adminPage.request.post(withAppPath(`/api/admin/events/${eventId}/wishing-wall-outputs`), {
    headers: { cookie },
    data: {
      name: 'Playwright Wall',
      ...DEFAULT_WISHING_WALL_OUTPUT,
      max_visible_wishes: 10,
      font_size: 24,
      accent_color: '#f472b6',
    },
  });
  expect(createOutputResponse.ok()).toBeTruthy();
  const created = await createOutputResponse.json();
  const outputId = created.output.id as string;

  await overlayPage.goto(withAppPath(`/wish-overlay?outputId=${outputId}&obs=1`), { waitUntil: 'domcontentloaded' });
  await expect(overlayPage.locator('.wish-overlay')).toBeVisible();
  await publicPage.goto(withAppPath(`/wish?eventId=${eventId}`), { waitUntil: 'networkidle' });
  await expect(publicPage.getByRole('heading', { name: eventName })).toBeVisible();
  await publicPage.getByLabel('Nama kamu').fill('Wish E2E');
  await publicPage.locator('#wish-input').fill('Semoga wall live update dari Playwright');
  await publicPage.locator('#submit-wish-button').click();
  await expect(publicPage.locator('#submit-wish-button')).toContainText(/Tunggu/i);

  let pendingWish: { id: string; text: string; status: string } | null = null;
  for (let attempt = 0; attempt < 20 && !pendingWish; attempt += 1) {
    const response = await adminPage.request.get(withAppPath(`/api/admin/events/${eventId}/wishes`), { headers: { cookie } });
    expect(response.ok()).toBeTruthy();
    const payload = await response.json() as { wishes?: Array<{ id: string; text: string; status: string }> };
    pendingWish = payload.wishes?.find((wish) => wish.text.includes('Semoga wall live update')) || null;
    if (!pendingWish) await adminPage.waitForTimeout(300);
  }
  expect(pendingWish).toBeTruthy();
  expect(pendingWish?.status).toBe('pending');

  const approveResponse = await adminPage.request.post(withAppPath(`/api/admin/wishes/${pendingWish?.id}/approve`), {
    headers: { cookie },
  });
  expect(approveResponse.ok()).toBeTruthy();

  await expect
    .poll(async () => overlayPage.locator('body').textContent(), { timeout: 8000 })
    .toContain('Semoga wall live update dari Playwright');

  const updateResponse = await adminPage.request.patch(withAppPath(`/api/admin/wishing-wall-outputs/${outputId}`), {
    headers: { cookie },
    data: { accent_color: '#00cec9', font_size: 31 },
  });
  expect(updateResponse.ok()).toBeTruthy();

  await expect
    .poll(async () => overlayPage.locator('.wish-card').filter({ hasText: 'Semoga wall live update dari Playwright' }).first().evaluate((node) => getComputedStyle(node as HTMLElement).fontSize), { timeout: 8000 })
    .toBe('31px');

  const clearResponse = await adminPage.request.post(withAppPath(`/api/admin/events/${eventId}/clear-wall`), {
    headers: { cookie },
  });
  expect(clearResponse.ok()).toBeTruthy();
  await expect
    .poll(async () => overlayPage.locator('body').textContent(), { timeout: 8000 })
    .not.toContain('Semoga wall live update dari Playwright');

  await adminContext.close();
  await publicContext.close();
  await overlayContext.close();
});
