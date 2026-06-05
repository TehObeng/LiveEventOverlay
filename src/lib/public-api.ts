import {
  PublicEventResponse,
  PublicMessagesResponse,
  PublicRealtimeEvent,
  PublicWishesResponse,
  PublicWishingWallOutputResponse,
  PublicWishRealtimeEvent,
  SiteContentResponse,
} from './types';
import { requestJson } from './request';
import { resolveBasePath, withBasePath } from './url';

export async function fetchPublicEvent(eventId: string, init?: RequestInit) {
  const data = await requestJson<PublicEventResponse>(`/api/public/events/${encodeURIComponent(eventId)}`, init);
  return data.event;
}

export function fetchPublicMessages(eventId: string, since?: string, init?: RequestInit) {
  const params = new URLSearchParams();
  if (since) {
    params.set('since', since);
  }
  params.set('_ts', Date.now().toString());

  const query = params.toString();
  return requestJson<PublicMessagesResponse>(
    `/api/public/events/${encodeURIComponent(eventId)}/messages${query ? `?${query}` : ''}`,
    init,
  );
}

export function connectPublicMessageStream(
  eventId: string,
  handlers: {
    onEvent: (event: PublicRealtimeEvent) => void;
    onError?: () => void;
  },
) {
  const path = withBasePath(
    `/api/public/events/${encodeURIComponent(eventId)}/stream`,
    resolveBasePath(process.env.NEXT_PUBLIC_BASE_PATH),
  );
  const source = new EventSource(path);

  source.addEventListener('approved-message', (event) => {
    try {
      handlers.onEvent(JSON.parse((event as MessageEvent<string>).data) as PublicRealtimeEvent);
    } catch {
      handlers.onError?.();
    }
  });

  source.addEventListener('overlay-cleared', (event) => {
    try {
      handlers.onEvent(JSON.parse((event as MessageEvent<string>).data) as PublicRealtimeEvent);
    } catch {
      handlers.onError?.();
    }
  });

  source.onerror = () => {
    handlers.onError?.();
  };

  return source;
}


export function fetchPublicWishes(eventId: string, since?: string, init?: RequestInit) {
  const params = new URLSearchParams();
  if (since) {
    params.set('since', since);
  }
  params.set('_ts', Date.now().toString());

  const query = params.toString();
  return requestJson<PublicWishesResponse>(
    `/api/public/events/${encodeURIComponent(eventId)}/wishes${query ? `?${query}` : ''}`,
    init,
  );
}

export function fetchPublicWishingWallOutput(outputId: string, init?: RequestInit) {
  return requestJson<PublicWishingWallOutputResponse>(
    `/api/public/wishing-wall-outputs/${encodeURIComponent(outputId)}`,
    init,
  );
}

export function connectPublicWishStream(
  eventId: string,
  handlers: {
    onEvent: (event: PublicWishRealtimeEvent) => void;
    onError?: () => void;
  },
) {
  const path = withBasePath(
    `/api/public/events/${encodeURIComponent(eventId)}/wishes/stream`,
    resolveBasePath(process.env.NEXT_PUBLIC_BASE_PATH),
  );
  const source = new EventSource(path);

  source.addEventListener('approved-wish', (event) => {
    try {
      handlers.onEvent(JSON.parse((event as MessageEvent<string>).data) as PublicWishRealtimeEvent);
    } catch {
      handlers.onError?.();
    }
  });

  source.addEventListener('rejected-wish', (event) => {
    try {
      handlers.onEvent(JSON.parse((event as MessageEvent<string>).data) as PublicWishRealtimeEvent);
    } catch {
      handlers.onError?.();
    }
  });

  source.addEventListener('wall-cleared', (event) => {
    try {
      handlers.onEvent(JSON.parse((event as MessageEvent<string>).data) as PublicWishRealtimeEvent);
    } catch {
      handlers.onError?.();
    }
  });

  source.addEventListener('output-config-updated', (event) => {
    try {
      handlers.onEvent(JSON.parse((event as MessageEvent<string>).data) as PublicWishRealtimeEvent);
    } catch {
      handlers.onError?.();
    }
  });

  source.onerror = () => {
    handlers.onError?.();
  };

  return source;
}

export async function fetchPublicSiteContent() {
  const data = await requestJson<SiteContentResponse>('/api/public/site-content');
  return data.content;
}
