'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  connectPublicWishStream,
  fetchPublicWishes,
  fetchPublicWishingWallOutput,
} from '@/lib/public-api';
import { PublicWish, PublicWishRealtimeEvent, PublicWishingWallOutput } from '@/lib/types';

interface FloatingWish extends PublicWish {
  x: number;
  y: number;
  delay: number;
  duration: number;
  rotate: number;
}

type WishOverlayClientProps = {
  outputId: string | null;
  obsMode: boolean;
};

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function toFloatingWish(wish: PublicWish, output: PublicWishingWallOutput): FloatingWish {
  const cardWidth = randomBetween(output.card_min_width, output.card_max_width);
  const maxX = Math.max(0, output.width - cardWidth - 48);
  const maxY = Math.max(0, output.height - 180);

  return {
    ...wish,
    x: randomBetween(24, Math.max(24, maxX)),
    y: randomBetween(24, Math.max(24, maxY)),
    delay: randomBetween(0, 1.2),
    duration: randomBetween(5, 10),
    rotate: randomBetween(-4, 4),
  };
}

export default function WishOverlayClient({ outputId, obsMode }: WishOverlayClientProps) {
  const [output, setOutput] = useState<PublicWishingWallOutput | null>(null);
  const [wishes, setWishes] = useState<FloatingWish[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  const outputRef = useRef<PublicWishingWallOutput | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const sinceRef = useRef('');
  const clearedAtRef = useRef<string | null>(null);
  const destroyedRef = useRef(false);

  const applyOutput = useCallback((nextOutput: PublicWishingWallOutput) => {
    outputRef.current = nextOutput;
    setOutput(nextOutput);
    setWishes((previous) => previous.slice(-nextOutput.max_visible_wishes).map((wish) => toFloatingWish(wish, nextOutput)));
  }, []);

  const clearWall = useCallback((clearedAt: string | null) => {
    clearedAtRef.current = clearedAt;
    sinceRef.current = clearedAt || '';
    seenRef.current.clear();
    setWishes([]);
  }, []);

  const addWishes = useCallback((nextWishes: PublicWish[]) => {
    const currentOutput = outputRef.current;
    if (!currentOutput) return;

    const accepted = nextWishes.filter((wish) => {
      if (!wish.approved_at) return false;
      if (clearedAtRef.current && wish.approved_at <= clearedAtRef.current) return false;
      if (seenRef.current.has(wish.id)) return false;
      seenRef.current.add(wish.id);
      return true;
    });

    if (accepted.length === 0) return;

    setWishes((previous) => {
      const merged = [...previous, ...accepted.map((wish) => toFloatingWish(wish, currentOutput))];
      return merged.slice(-currentOutput.max_visible_wishes);
    });
  }, []);

  const loadApprovedWishes = useCallback(async (eventId: string) => {
    try {
      const response = await fetchPublicWishes(eventId, sinceRef.current || undefined);
      if (destroyedRef.current) return;

      if (response.clearedAt && response.clearedAt !== clearedAtRef.current) {
        clearWall(response.clearedAt);
      }

      addWishes(response.wishes);
      if (response.nextSince) sinceRef.current = response.nextSince;
    } catch {
      // Polling fallback recovers later.
    }
  }, [addWishes, clearWall]);

  const applyRealtimeEvent = useCallback((event: PublicWishRealtimeEvent) => {
    const currentOutput = outputRef.current;
    if (!currentOutput) return;

    if (event.type === 'approved-wish') {
      addWishes([event.wish]);
      if (event.wish.approved_at) sinceRef.current = `${event.wish.approved_at}|${event.wish.id}`;
      return;
    }

    if (event.type === 'rejected-wish') {
      setWishes((previous) => previous.filter((wish) => wish.id !== event.wishId));
      seenRef.current.delete(event.wishId);
      return;
    }

    if (event.type === 'wall-cleared') {
      clearWall(event.clearedAt);
      return;
    }

    if (event.type === 'output-config-updated' && event.outputId === currentOutput.id) {
      applyOutput(event.output);
    }
  }, [addWishes, applyOutput, clearWall]);

  useEffect(() => {
    document.documentElement.classList.add('overlay-mode');
    return () => document.documentElement.classList.remove('overlay-mode');
  }, []);

  useEffect(() => {
    if (!outputId) {
      setLoading(false);
      setLoadError('Tambahkan outputId pada URL Wishing Wall overlay.');
      return;
    }

    destroyedRef.current = false;
    setLoading(true);
    setLoadError('');
    setWishes([]);
    seenRef.current.clear();
    sinceRef.current = '';
    clearedAtRef.current = null;

    let wishInterval: ReturnType<typeof setInterval> | undefined;
    let stream: EventSource | undefined;

    const start = async () => {
      try {
        const response = await fetchPublicWishingWallOutput(outputId);
        if (destroyedRef.current) return;
        applyOutput(response.output);
        await loadApprovedWishes(response.output.event_id);

        if (typeof EventSource !== 'undefined') {
          stream = connectPublicWishStream(response.output.event_id, {
            onEvent(event) {
              if (!destroyedRef.current) applyRealtimeEvent(event);
            },
          });
        }

        wishInterval = setInterval(() => {
          void loadApprovedWishes(response.output.event_id);
        }, 10000);
      } catch (error) {
        if (!destroyedRef.current) {
          setLoadError(error instanceof Error ? error.message : 'Gagal memuat Wishing Wall');
        }
      } finally {
        if (!destroyedRef.current) setLoading(false);
      }
    };

    void start();

    return () => {
      destroyedRef.current = true;
      stream?.close();
      if (wishInterval) clearInterval(wishInterval);
    };
  }, [applyOutput, applyRealtimeEvent, loadApprovedWishes, outputId]);

  const styles = useMemo(() => {
    const current = output;
    return {
      width: current?.width || 1920,
      height: current?.height || 1080,
      fontSize: current?.font_size || 22,
      fontFamily: current?.font_family || 'Arial',
      textColor: current?.text_color || '#fff',
      bg: current ? `${current.card_bg_color}${Math.round(current.card_bg_opacity * 255).toString(16).padStart(2, '0')}` : 'rgba(31,41,55,.85)',
      accent: current?.accent_color || '#f472b6',
      intensity: current?.animation_intensity ?? 0.5,
    };
  }, [output]);

  if (!outputId || loading || loadError || !output) {
    if (obsMode && !loadError) return <div style={{ position: 'fixed', inset: 0, background: 'transparent' }} />;
    return (
      <div style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', background: obsMode ? 'transparent' : 'linear-gradient(135deg,#111827,#1f2937)', color: '#fff', fontFamily: 'Arial,sans-serif', textAlign: 'center', padding: 40 }}>
        <div>
          <div style={{ fontSize: 48, marginBottom: 16 }}>💌</div>
          <div style={{ fontSize: 22 }}>{loading ? 'Memuat Wishing Wall...' : loadError || 'Output tidak ditemukan'}</div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="wish-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        background: 'transparent',
        fontFamily: `${styles.fontFamily}, Arial, sans-serif`,
      }}
    >
      <style jsx>{`
        @keyframes wishFloat {
          0% { opacity: 0; transform: translateY(28px) scale(.94) rotate(var(--rotate)); }
          12% { opacity: 1; }
          50% { transform: translateY(calc(-18px * var(--intensity))) scale(1.02) rotate(calc(var(--rotate) * -0.6)); }
          100% { opacity: .92; transform: translateY(0) scale(1) rotate(var(--rotate)); }
        }
      `}</style>
      {wishes.map((wish, index) => (
        <div
          className="wish-card"
          key={wish.id}
          style={{
            position: 'absolute',
            left: `${(wish.x / styles.width) * 100}%`,
            top: `${(wish.y / styles.height) * 100}%`,
            width: Math.min(output.card_max_width, Math.max(output.card_min_width, output.card_min_width + (wish.text.length % 120))),
            padding: '18px 20px',
            borderRadius: 22,
            background: styles.bg,
            color: styles.textColor,
            border: `2px solid ${styles.accent}`,
            boxShadow: `0 18px 45px rgba(0,0,0,.28), 0 0 28px ${styles.accent}55`,
            backdropFilter: 'blur(10px)',
            fontSize: styles.fontSize,
            lineHeight: 1.35,
            wordBreak: 'break-word',
            animation: `wishFloat ${wish.duration}s ease-in-out ${wish.delay}s both`,
            ['--rotate' as string]: `${wish.rotate}deg`,
            ['--intensity' as string]: styles.intensity,
            zIndex: index + 1,
          }}
        >
          <div style={{ fontWeight: 700 }}>{wish.text}</div>
          {wish.sender_name && <div style={{ marginTop: 10, color: styles.accent, fontSize: Math.max(14, styles.fontSize * 0.72), fontWeight: 800 }}>— {wish.sender_name}</div>}
        </div>
      ))}
    </div>
  );
}
