'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { fetchPublicEvent } from '@/lib/public-api';
import { requestJson } from '@/lib/request';
import { PublicEventData } from '@/lib/types';

function WishForm() {
  const searchParams = useSearchParams();
  const eventId = searchParams.get('eventId');

  const [event, setEvent] = useState<PublicEventData | null>(null);
  const [wish, setWish] = useState('');
  const [senderName, setSenderName] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [toast, setToast] = useState<{ type: string; text: string } | null>(null);
  const [eventLoading, setEventLoading] = useState(true);
  const [eventError, setEventError] = useState('');
  const cooldownRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const maxChars = event?.max_chars || 100;
  const cooldownSeconds = event?.cooldown_seconds || 10;

  const showToast = useCallback((type: string, text: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast({ type, text });
    toastTimeoutRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    if (!eventId) {
      setEventLoading(false);
      setEventError('Event ID tidak ditemukan. Scan QR Wishing Wall untuk mengirim harapan.');
      return;
    }

    let active = true;
    setEventLoading(true);
    setEventError('');

    const loadEvent = async () => {
      try {
        const nextEvent = await fetchPublicEvent(eventId);
        if (!active) return;
        setEvent(nextEvent);
        if (!nextEvent.wishing_wall_enabled) {
          setEventError('Wishing Wall untuk event ini belum diaktifkan admin.');
        }
      } catch (error) {
        if (!active) return;
        const messageText = error instanceof Error ? error.message : 'Gagal memuat event';
        setEvent(null);
        setEventError(messageText);
        showToast('error', messageText);
      } finally {
        if (active) setEventLoading(false);
      }
    };

    void loadEvent();

    return () => {
      active = false;
    };
  }, [eventId, showToast]);

  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearInterval(cooldownRef.current);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  const startCooldown = useCallback(() => {
    setCooldown(cooldownSeconds);
    if (cooldownRef.current) clearInterval(cooldownRef.current);

    cooldownRef.current = setInterval(() => {
      setCooldown((previous) => {
        if (previous <= 1) {
          if (cooldownRef.current) clearInterval(cooldownRef.current);
          return 0;
        }
        return previous - 1;
      });
    }, 1000);
  }, [cooldownSeconds]);

  const handleSubmit = async (submitEvent: React.FormEvent) => {
    submitEvent.preventDefault();
    if (!wish.trim() || loading || cooldown > 0 || !eventId || !event?.wishing_wall_enabled) return;

    setLoading(true);
    try {
      const data = await requestJson<{ message?: string }>('/api/wish', {
        method: 'POST',
        body: JSON.stringify({
          eventId,
          text: wish.trim(),
          senderName: senderName.trim() || null,
        }),
      });

      showToast('success', data.message || 'Wish terkirim dan menunggu moderasi.');
      setWish('');
      startCooldown();
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Gagal mengirim wish');
    } finally {
      setLoading(false);
    }
  };

  const charCount = wish.length;
  const charClass = charCount > maxChars ? 'danger' : charCount > maxChars * 0.8 ? 'warning' : '';
  const disabled = loading || cooldown > 0 || !wish.trim() || !event?.wishing_wall_enabled;

  if (!eventId || eventLoading || !event || eventError) {
    return (
      <div className="chat-page">
        {toast && <div className={`toast toast-${toast.type}`} key={toast.text}>{toast.text}</div>}
        <div className="chat-container">
          {eventLoading ? (
            <div className="chat-form-card">
              <div className="loading-shimmer" style={{ marginBottom: 12 }} />
              <div className="loading-shimmer" style={{ height: 40 }} />
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">💌</div>
              <p>{eventError || 'Event tidak ditemukan atau Wishing Wall belum aktif.'}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="chat-page">
      {toast && <div className={`toast toast-${toast.type}`} key={toast.text}>{toast.text}</div>}

      <div className="chat-container">
        <div className="chat-header">
          <h1>{event.name || 'Wishing Wall'}</h1>
          <p>Kirim doa, ucapan, atau harapan ke Wishing Wall 💌</p>
        </div>

        <form onSubmit={handleSubmit} className="chat-form-card">
          <div style={{ marginBottom: 12 }}>
            <label htmlFor="wish-sender-name" className="input-label">Nama kamu</label>
            <input
              id="wish-sender-name"
              type="text"
              className="input"
              placeholder="Nama kamu (opsional)"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              maxLength={30}
              style={{ fontSize: '0.875rem', padding: '10px 14px' }}
            />
          </div>

          <div className="chat-input-wrapper">
            <label htmlFor="wish-input" className="input-label">Wish</label>
            <textarea
              id="wish-input"
              className="chat-input"
              placeholder="Tulis harapanmu di sini..."
              value={wish}
              onChange={(e) => setWish(e.target.value)}
              rows={3}
              maxLength={maxChars + 20}
            />
            <span className={`char-counter ${charClass}`}>{charCount}/{maxChars}</span>
          </div>

          <button type="submit" className="btn btn-primary chat-submit" disabled={disabled} id="submit-wish-button">
            {loading ? (
              <span className="flex items-center justify-center gap-sm"><span className="spinner" /> Mengirim...</span>
            ) : cooldown > 0 ? (
              `Tunggu ${cooldown} detik...`
            ) : (
              '💌 Kirim Wish'
            )}
          </button>

          <p className="text-xs text-muted" style={{ marginTop: 12, textAlign: 'center' }}>
            Wish akan tampil setelah disetujui moderator.
          </p>
        </form>
      </div>
    </div>
  );
}

export default function WishPage() {
  return (
    <Suspense fallback={<div className="chat-page"><div className="chat-container"><div className="chat-form-card"><div className="loading-shimmer" style={{ height: 40 }} /></div></div></div>}>
      <WishForm />
    </Suspense>
  );
}
