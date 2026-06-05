import { DEFAULT_OVERLAY_CONFIG } from './types.ts';
import type {
  EventData,
  Message,
  OverlayConfig,
  PublicApprovedMessage,
  PublicEventData,
  PublicWish,
  PublicWishingWallOutput,
  Wish,
  WishingWallOutput,
} from './types.ts';

export function normalizeOverlayConfig(config: Partial<OverlayConfig> | null | undefined): OverlayConfig {
  return {
    ...DEFAULT_OVERLAY_CONFIG,
    ...(config || {}),
  };
}

export function toPublicEvent(
  event: Pick<EventData, 'id' | 'name' | 'max_chars' | 'cooldown_seconds' | 'overlay_config' | 'is_active'> & {
    overlay_cleared_at?: string | null;
    wishing_wall_enabled?: boolean;
    wishing_wall_cleared_at?: string | null;
  },
): PublicEventData {
  return {
    id: event.id,
    name: event.name,
    max_chars: event.max_chars,
    cooldown_seconds: event.cooldown_seconds,
    overlay_config: normalizeOverlayConfig(event.overlay_config),
    is_active: event.is_active,
    overlay_cleared_at: event.overlay_cleared_at ?? null,
    wishing_wall_enabled: event.wishing_wall_enabled ?? false,
    wishing_wall_cleared_at: event.wishing_wall_cleared_at ?? null,
  };
}

export function toPublicApprovedMessage(message: Pick<Message, 'id' | 'text' | 'sender_name' | 'approved_at'>): PublicApprovedMessage {
  return {
    id: message.id,
    text: message.text,
    sender_name: message.sender_name,
    approved_at: message.approved_at,
  };
}

export function toPublicApprovedWish(wish: Pick<Wish, 'id' | 'text' | 'sender_name' | 'approved_at'>): PublicWish {
  return {
    id: wish.id,
    text: wish.text,
    sender_name: wish.sender_name,
    approved_at: wish.approved_at,
  };
}

export function toPublicWishingWallOutput(output: WishingWallOutput): PublicWishingWallOutput {
  return {
    id: output.id,
    event_id: output.event_id,
    name: output.name,
    width: output.width,
    height: output.height,
    max_visible_wishes: output.max_visible_wishes,
    card_min_width: output.card_min_width,
    card_max_width: output.card_max_width,
    font_size: output.font_size,
    text_color: output.text_color,
    card_bg_color: output.card_bg_color,
    card_bg_opacity: output.card_bg_opacity,
    accent_color: output.accent_color,
    animation_intensity: output.animation_intensity,
    font_family: output.font_family,
  };
}
