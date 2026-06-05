import {
  AdminBulkMessageAction,
  AdminEventResponse,
  AdminEventsResponse,
  AdminMessagesResponse,
  AdminSessionResponse,
  AdminWishesResponse,
  AdminWishingWallOutputResponse,
  AdminWishingWallOutputsResponse,
  Message,
  OverlayConfig,
  SuccessResponse,
  SiteContent,
  SiteContentResponse,
  Wish,
  WishingWallOutput,
} from './types';
import { requestJson } from './request';

function eventPath(eventId: string) {
  return `/api/admin/events/${encodeURIComponent(eventId)}`;
}

function messagePath(messageId: string) {
  return `/api/admin/messages/${encodeURIComponent(messageId)}`;
}

function wishPath(wishId: string) {
  return `/api/admin/wishes/${encodeURIComponent(wishId)}`;
}

function outputPath(outputId: string) {
  return `/api/admin/wishing-wall-outputs/${encodeURIComponent(outputId)}`;
}

export function fetchAdminSession() {
  return requestJson<AdminSessionResponse>('/api/admin/session');
}

export async function fetchAdminEvents() {
  const data = await requestJson<AdminEventsResponse>('/api/admin/events');
  return data.events;
}

export async function createAdminEvent(input: {
  name: string;
  date: string | null;
}) {
  const data = await requestJson<AdminEventResponse>('/api/admin/events', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.event;
}

export async function updateAdminEvent(eventId: string, input: {
  name?: string;
  date?: string | null;
  overlay_config?: OverlayConfig;
  auto_approve?: boolean;
  wishing_wall_enabled?: boolean;
}) {
  const data = await requestJson<AdminEventResponse>(eventPath(eventId), {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.event;
}

export function deleteAdminEvent(eventId: string) {
  return requestJson<SuccessResponse>(eventPath(eventId), {
    method: 'DELETE',
  });
}

export async function fetchAdminMessages(eventId: string) {
  const data = await requestJson<AdminMessagesResponse>(`${eventPath(eventId)}/messages`);
  return data.messages;
}

export function approveAdminMessage(messageId: string) {
  return requestJson<SuccessResponse>(`${messagePath(messageId)}/approve`, {
    method: 'POST',
  });
}

export function rejectAdminMessage(messageId: string) {
  return requestJson<SuccessResponse>(`${messagePath(messageId)}/reject`, {
    method: 'POST',
  });
}

export function updateAdminMessage(messageId: string, input: Partial<Pick<Message, 'text'>>) {
  return requestJson<SuccessResponse>(messagePath(messageId), {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function deleteAdminMessage(messageId: string) {
  return requestJson<SuccessResponse>(messagePath(messageId), {
    method: 'DELETE',
  });
}

export function banEventSender(eventId: string, ipHash: string) {
  return requestJson<SuccessResponse>(`${eventPath(eventId)}/ban`, {
    method: 'POST',
    body: JSON.stringify({ ipHash }),
  });
}

export function runBulkMessageAction(eventId: string, input: {
  action: AdminBulkMessageAction;
  ids: string[];
}) {
  return requestJson<SuccessResponse>(`${eventPath(eventId)}/messages/bulk`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function sendAdminTestMessage(eventId: string) {
  return requestJson<SuccessResponse>(`${eventPath(eventId)}/messages/test`, {
    method: 'POST',
  });
}

export function clearAdminOverlay(eventId: string) {
  return requestJson<SuccessResponse>(`${eventPath(eventId)}/clear`, {
    method: 'POST',
  });
}


export async function fetchAdminWishes(eventId: string) {
  const data = await requestJson<AdminWishesResponse>(`${eventPath(eventId)}/wishes`);
  return data.wishes;
}

export function approveWish(wishId: string) {
  return requestJson<SuccessResponse>(`${wishPath(wishId)}/approve`, {
    method: 'POST',
  });
}

export function rejectWish(wishId: string) {
  return requestJson<SuccessResponse>(`${wishPath(wishId)}/reject`, {
    method: 'POST',
  });
}

export function editWish(wishId: string, input: Partial<Pick<Wish, 'text' | 'sender_name'>>) {
  return requestJson<SuccessResponse>(wishPath(wishId), {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function deleteWish(wishId: string) {
  return requestJson<SuccessResponse>(wishPath(wishId), {
    method: 'DELETE',
  });
}

export function bulkWishAction(eventId: string, input: {
  action: AdminBulkMessageAction;
  ids: string[];
}) {
  return requestJson<SuccessResponse>(`${eventPath(eventId)}/wishes/bulk`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchAdminOutputs(eventId: string) {
  const data = await requestJson<AdminWishingWallOutputsResponse>(`${eventPath(eventId)}/wishing-wall-outputs`);
  return data.outputs;
}

export async function createOutput(eventId: string, input: Omit<WishingWallOutput, 'id' | 'event_id' | 'created_at' | 'updated_at'>) {
  const data = await requestJson<AdminWishingWallOutputResponse>(`${eventPath(eventId)}/wishing-wall-outputs`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.output;
}

export async function fetchOutput(outputId: string) {
  const data = await requestJson<AdminWishingWallOutputResponse>(outputPath(outputId));
  return data.output;
}

export async function updateOutput(outputId: string, input: Partial<Omit<WishingWallOutput, 'id' | 'event_id' | 'created_at' | 'updated_at'>>) {
  const data = await requestJson<AdminWishingWallOutputResponse>(outputPath(outputId), {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.output;
}

export function deleteOutput(outputId: string) {
  return requestJson<SuccessResponse>(outputPath(outputId), {
    method: 'DELETE',
  });
}

export function clearWishWall(eventId: string) {
  return requestJson<SuccessResponse>(`${eventPath(eventId)}/clear-wall`, {
    method: 'POST',
  });
}


export async function fetchAdminSiteContent() {
  const data = await requestJson<SiteContentResponse>('/api/admin/site-content');
  return data.content;
}

export async function updateAdminSiteContent(content: SiteContent) {
  const data = await requestJson<SiteContentResponse>('/api/admin/site-content', {
    method: 'PUT',
    body: JSON.stringify(content),
  });

  return data.content;
}
