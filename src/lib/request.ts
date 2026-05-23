import { resolveBasePath, withBasePath } from './url';

export class ApiRequestError extends Error {
  status: number;
  payload: unknown;

  constructor(status: number, message: string, payload: unknown) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.payload = payload;
  }
}

function withResolvedBasePath(input: RequestInfo | URL) {
  if (typeof input !== 'string' || !input.startsWith('/')) {
    return input;
  }

  return withBasePath(input, resolveBasePath(process.env.NEXT_PUBLIC_BASE_PATH));
}

export async function requestJson<T>(input: RequestInfo | URL, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);

  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(withResolvedBasePath(input), {
    ...init,
    cache: init.cache ?? 'no-store',
    credentials: 'same-origin',
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  let payload: unknown = null;

  if (contentType.includes('application/json')) {
    payload = await response.json();
  } else {
    const text = await response.text();
    payload = text ? { error: text } : null;
  }

  if (!response.ok) {
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : 'Permintaan gagal diproses';

    throw new ApiRequestError(response.status, message, payload);
  }

  return payload as T;
}
