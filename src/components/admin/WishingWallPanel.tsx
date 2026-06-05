'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  approveWish,
  bulkWishAction,
  clearWishWall,
  createOutput,
  deleteOutput,
  deleteWish,
  editWish,
  fetchAdminOutputs,
  fetchAdminWishes,
  rejectWish,
  updateAdminEvent,
  updateOutput,
} from '@/lib/admin-api';
import { ApiRequestError } from '@/lib/request';
import { DEFAULT_WISHING_WALL_OUTPUT, EventData, Wish, WishingWallOutput } from '@/lib/types';

function getErrorMessage(error: unknown, fallback = 'Terjadi kesalahan') {
  if (error instanceof ApiRequestError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

interface WishingWallPanelProps {
  selectedEvent: EventData | null;
  shareBaseUrl: string;
  onEventUpdated: (event: EventData) => void;
  onToast: (type: string, text: string) => void;
}

type WishTab = 'pending' | 'approved' | 'rejected';

type OutputDraft = Omit<WishingWallOutput, 'id' | 'event_id' | 'created_at' | 'updated_at'>;

function makeOutputDraft(name = 'Main Wishing Wall'): OutputDraft {
  return {
    name,
    ...DEFAULT_WISHING_WALL_OUTPUT,
  };
}

export function WishingWallPanel({ selectedEvent, shareBaseUrl, onEventUpdated, onToast }: WishingWallPanelProps) {
  const eventId = selectedEvent?.id || '';
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [outputs, setOutputs] = useState<WishingWallOutput[]>([]);
  const [activeTab, setActiveTab] = useState<WishTab>('pending');
  const [loadingWishes, setLoadingWishes] = useState(false);
  const [loadingOutputs, setLoadingOutputs] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [editingWishId, setEditingWishId] = useState<string | null>(null);
  const [editWishText, setEditWishText] = useState('');
  const [editWishSender, setEditWishSender] = useState('');
  const [outputDraft, setOutputDraft] = useState<OutputDraft>(() => makeOutputDraft());
  const [editingOutputId, setEditingOutputId] = useState<string | null>(null);
  const [wishQrDataUrl, setWishQrDataUrl] = useState('');
  const [outputQrDataUrls, setOutputQrDataUrls] = useState<Record<string, string>>({});

  const wishUrl = useMemo(() => {
    if (!eventId || !shareBaseUrl) return '';
    return `${shareBaseUrl}/wish?eventId=${eventId}`;
  }, [eventId, shareBaseUrl]);

  const outputUrl = useCallback((outputId: string) => {
    if (!shareBaseUrl) return '';
    return `${shareBaseUrl}/wish-overlay?outputId=${outputId}&obs=1`;
  }, [shareBaseUrl]);

  const filteredWishes = wishes.filter((wish) => wish.status === activeTab);
  const pendingCount = wishes.filter((wish) => wish.status === 'pending').length;
  const approvedCount = wishes.filter((wish) => wish.status === 'approved').length;
  const rejectedCount = wishes.filter((wish) => wish.status === 'rejected').length;
  const hasPendingAction = Boolean(pendingAction);

  const loadWishes = useCallback(async () => {
    if (!eventId) {
      setWishes([]);
      return;
    }

    setLoadingWishes(true);
    try {
      setWishes(await fetchAdminWishes(eventId));
    } catch (error) {
      onToast('error', getErrorMessage(error, 'Gagal memuat wish'));
    } finally {
      setLoadingWishes(false);
    }
  }, [eventId, onToast]);

  const loadOutputs = useCallback(async () => {
    if (!eventId) {
      setOutputs([]);
      return;
    }

    setLoadingOutputs(true);
    try {
      setOutputs(await fetchAdminOutputs(eventId));
    } catch (error) {
      onToast('error', getErrorMessage(error, 'Gagal memuat output Wishing Wall'));
    } finally {
      setLoadingOutputs(false);
    }
  }, [eventId, onToast]);

  useEffect(() => {
    void loadWishes();
    void loadOutputs();
  }, [loadOutputs, loadWishes]);

  useEffect(() => {
    if (!wishUrl) {
      setWishQrDataUrl('');
      return;
    }

    QRCode.toDataURL(wishUrl, { width: 220, margin: 2 })
      .then(setWishQrDataUrl)
      .catch(() => setWishQrDataUrl(''));
  }, [wishUrl]);

  useEffect(() => {
    let active = true;
    const generate = async () => {
      const entries = await Promise.all(outputs.map(async (output) => {
        const url = outputUrl(output.id);
        if (!url) return [output.id, ''] as const;
        try {
          return [output.id, await QRCode.toDataURL(url, { width: 180, margin: 2 })] as const;
        } catch {
          return [output.id, ''] as const;
        }
      }));
      if (active) setOutputQrDataUrls(Object.fromEntries(entries));
    };
    void generate();
    return () => {
      active = false;
    };
  }, [outputUrl, outputs]);

  const runAction = useCallback(async (key: string, task: () => Promise<void>) => {
    if (pendingAction) return;
    setPendingAction(key);
    try {
      await task();
    } finally {
      setPendingAction((current) => (current === key ? null : current));
    }
  }, [pendingAction]);

  const copyToClipboard = async (value: string, successMessage: string) => {
    if (!value) {
      onToast('error', 'Link belum tersedia');
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      onToast('success', successMessage);
    } catch {
      onToast('error', 'Gagal menyalin link');
    }
  };

  const handleToggleEnabled = async (enabled: boolean) => {
    if (!eventId) return;
    await runAction('toggle-wishing-wall', async () => {
      try {
        const updatedEvent = await updateAdminEvent(eventId, { wishing_wall_enabled: enabled });
        onEventUpdated(updatedEvent);
        onToast('success', enabled ? 'Wishing Wall aktif' : 'Wishing Wall nonaktif');
      } catch (error) {
        onToast('error', getErrorMessage(error, 'Gagal mengubah status Wishing Wall'));
      }
    });
  };

  const handleApprove = async (id: string) => runAction(`wish-approve:${id}`, async () => {
    try {
      await approveWish(id);
      onToast('success', 'Wish disetujui');
      await loadWishes();
    } catch (error) {
      onToast('error', getErrorMessage(error, 'Gagal menyetujui wish'));
    }
  });

  const handleReject = async (id: string) => runAction(`wish-reject:${id}`, async () => {
    try {
      await rejectWish(id);
      onToast('info', 'Wish ditolak');
      await loadWishes();
    } catch (error) {
      onToast('error', getErrorMessage(error, 'Gagal menolak wish'));
    }
  });

  const handleDelete = async (id: string) => {
    if (typeof window !== 'undefined' && !window.confirm('Hapus wish ini?')) return;
    await runAction(`wish-delete:${id}`, async () => {
      try {
        await deleteWish(id);
        setWishes((previous) => previous.filter((wish) => wish.id !== id));
        onToast('info', 'Wish dihapus');
      } catch (error) {
        onToast('error', getErrorMessage(error, 'Gagal menghapus wish'));
      }
    });
  };

  const handleSaveWishEdit = async (id: string) => runAction(`wish-edit:${id}`, async () => {
    if (!editWishText.trim()) {
      onToast('error', 'Wish tidak boleh kosong');
      return;
    }

    try {
      await editWish(id, { text: editWishText.trim(), sender_name: editWishSender.trim() || null });
      setEditingWishId(null);
      setEditWishText('');
      setEditWishSender('');
      onToast('success', 'Wish diperbarui');
      await loadWishes();
    } catch (error) {
      onToast('error', getErrorMessage(error, 'Gagal memperbarui wish'));
    }
  });

  const handleBulkAction = async (action: 'approve' | 'reject' | 'delete') => {
    const ids = filteredWishes.map((wish) => wish.id);
    if (ids.length === 0) return;
    if (action !== 'approve' && typeof window !== 'undefined' && !window.confirm(`${action === 'delete' ? 'Hapus' : 'Tolak'} ${ids.length} wish?`)) return;

    await runAction(`wish-bulk:${action}`, async () => {
      try {
        const response = await bulkWishAction(eventId, { action, ids });
        onToast(action === 'approve' ? 'success' : 'info', response.message || 'Bulk action selesai');
        await loadWishes();
      } catch (error) {
        onToast('error', getErrorMessage(error, 'Gagal menjalankan bulk action'));
      }
    });
  };

  const handleClearWall = async () => {
    if (typeof window !== 'undefined' && !window.confirm('Bersihkan semua wish yang sedang tampil di wall?')) return;
    await runAction('wish-clear-wall', async () => {
      try {
        const response = await clearWishWall(eventId);
        onToast('info', response.message || 'Wishing Wall dibersihkan');
      } catch (error) {
        onToast('error', getErrorMessage(error, 'Gagal membersihkan Wishing Wall'));
      }
    });
  };

  const startEditOutput = (output: WishingWallOutput) => {
    setEditingOutputId(output.id);
    setOutputDraft({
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
    });
  };

  const handleSaveOutput = async () => runAction(editingOutputId ? `output-update:${editingOutputId}` : 'output-create', async () => {
    try {
      if (editingOutputId) {
        await updateOutput(editingOutputId, outputDraft);
        onToast('success', 'Output diperbarui');
      } else {
        await createOutput(eventId, outputDraft);
        onToast('success', 'Output dibuat');
      }
      setEditingOutputId(null);
      setOutputDraft(makeOutputDraft(outputs.length ? `Wishing Wall ${outputs.length + 1}` : 'Main Wishing Wall'));
      await loadOutputs();
    } catch (error) {
      onToast('error', getErrorMessage(error, 'Gagal menyimpan output'));
    }
  });

  const handleDeleteOutput = async (id: string) => {
    if (typeof window !== 'undefined' && !window.confirm('Hapus output Wishing Wall ini?')) return;
    await runAction(`output-delete:${id}`, async () => {
      try {
        await deleteOutput(id);
        onToast('info', 'Output dihapus');
        await loadOutputs();
      } catch (error) {
        onToast('error', getErrorMessage(error, 'Gagal menghapus output'));
      }
    });
  };

  if (!selectedEvent) {
    return <div className="admin-main"><div className="empty-state"><div className="empty-state-icon">💌</div><p>Pilih event untuk mengelola Wishing Wall.</p></div></div>;
  }

  return (
    <div className="admin-main">
      <div className="glass-card" style={{ marginBottom: 16 }}>
        <div className="flex items-center justify-between" style={{ gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>Wishing Wall</h2>
            <p className="text-sm text-muted">Wish selalu masuk pending. Moderator approve dulu sebelum tampil.</p>
          </div>
          <label className="flex items-center gap-sm" style={{ fontWeight: 700 }}>
            <input
              type="checkbox"
              checked={selectedEvent.wishing_wall_enabled}
              onChange={(event) => { void handleToggleEnabled(event.target.checked); }}
              disabled={hasPendingAction}
            />
            Aktifkan Wishing Wall
          </label>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-value">{pendingCount}</div><div className="stat-label">Wish Menunggu</div></div>
        <div className="stat-card"><div className="stat-value">{approvedCount}</div><div className="stat-label">Wish Tampil</div></div>
        <div className="stat-card"><div className="stat-value">{outputs.length}</div><div className="stat-label">Output Overlay</div></div>
      </div>

      <div className="tabs">
        {(['pending', 'approved', 'rejected'] as WishTab[]).map((tab) => (
          <button key={tab} className={`tab ${activeTab === tab ? 'active' : ''}`} onClick={() => setActiveTab(tab)} disabled={hasPendingAction}>
            {tab === 'pending' ? 'Menunggu' : tab === 'approved' ? 'Disetujui' : 'Ditolak'} ({tab === 'pending' ? pendingCount : tab === 'approved' ? approvedCount : rejectedCount})
          </button>
        ))}
      </div>

      <div className="message-list">
        {loadingWishes && wishes.length === 0 ? (
          <div className="empty-state"><div className="empty-state-icon">⏳</div><p>Memuat wish...</p></div>
        ) : filteredWishes.length === 0 ? (
          <div className="empty-state"><div className="empty-state-icon">💌</div><p>Tidak ada wish pada tab ini.</p></div>
        ) : filteredWishes.map((wish) => (
          <div className="message-card" key={wish.id}>
            <div className="message-card-header">
              <div className="flex items-center gap-sm">
                <span className={`badge badge-${wish.status}`}>{wish.status === 'pending' ? '⏳ Menunggu' : wish.status === 'approved' ? '✅ Disetujui' : '❌ Ditolak'}</span>
                {wish.sender_name && <span className="text-sm text-secondary">{wish.sender_name}</span>}
              </div>
              <span className="message-meta">{new Date(wish.created_at).toLocaleTimeString('id-ID')}</span>
            </div>
            {editingWishId === wish.id ? (
              <div className="flex flex-col gap-sm">
                <input className="input" value={editWishSender} placeholder="Nama" onChange={(event) => setEditWishSender(event.target.value)} disabled={hasPendingAction} />
                <textarea className="edit-textarea" value={editWishText} onChange={(event) => setEditWishText(event.target.value)} disabled={hasPendingAction} />
                <div className="flex gap-sm">
                  <button className="btn btn-success btn-sm" onClick={() => { void handleSaveWishEdit(wish.id); }} disabled={hasPendingAction}>Simpan</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEditingWishId(null)} disabled={hasPendingAction}>Batal</button>
                </div>
              </div>
            ) : <div className="message-text">{wish.text}</div>}
            <div className="message-actions">
              {wish.status === 'pending' && <>
                <button className="btn btn-success btn-sm" onClick={() => { void handleApprove(wish.id); }} disabled={hasPendingAction}>✅ Setujui</button>
                <button className="btn btn-danger btn-sm" onClick={() => { void handleReject(wish.id); }} disabled={hasPendingAction}>❌ Tolak</button>
              </>}
              <button className="btn btn-ghost btn-sm" onClick={() => { setEditingWishId(wish.id); setEditWishText(wish.text); setEditWishSender(wish.sender_name || ''); }} disabled={hasPendingAction}>✏️</button>
              <button className="btn btn-ghost btn-sm" onClick={() => { void handleDelete(wish.id); }} style={{ color: 'var(--accent-danger)' }} disabled={hasPendingAction}>🗑️</button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-sm" style={{ flexWrap: 'wrap', marginBottom: 18 }}>
        {activeTab === 'pending' && pendingCount > 0 && <>
          <button className="btn btn-success btn-sm" onClick={() => { void handleBulkAction('approve'); }} disabled={hasPendingAction}>✅ Setujui Semua</button>
          <button className="btn btn-danger btn-sm" onClick={() => { void handleBulkAction('reject'); }} disabled={hasPendingAction}>❌ Tolak Semua</button>
        </>}
        {filteredWishes.length > 0 && <button className="btn btn-danger btn-sm" onClick={() => { void handleBulkAction('delete'); }} disabled={hasPendingAction}>🗑️ Hapus Tab Ini</button>}
        <button className="btn btn-ghost btn-sm" onClick={() => { void loadWishes(); }} disabled={hasPendingAction}>🔄 Refresh Wish</button>
        <button className="btn btn-danger btn-sm" onClick={() => { void handleClearWall(); }} disabled={hasPendingAction}>🧹 Clear Wall</button>
      </div>

      <div className="glass-card" style={{ marginBottom: 16 }}>
        <div className="panel-title">QR Submission</div>
        <div className="flex gap-md" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
          {wishQrDataUrl && (
            // QR data URLs are generated client-side and should not go through next/image.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={wishQrDataUrl} alt="QR Wish" width={140} height={140} />
          )}
          <div style={{ minWidth: 240, flex: 1 }}>
            <div className="text-xs text-muted" style={{ wordBreak: 'break-all', marginBottom: 8 }}>{wishUrl || 'URL wish belum tersedia'}</div>
            <button className="btn btn-ghost btn-sm" onClick={() => { void copyToClipboard(wishUrl, 'Wish link disalin'); }} disabled={!wishUrl}>📋 Copy Wish Link</button>
          </div>
        </div>
      </div>

      <div className="glass-card">
        <div className="flex items-center justify-between" style={{ gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
          <div className="panel-title" style={{ margin: 0 }}>Output Wishing Wall</div>
          <button className="btn btn-ghost btn-sm" onClick={() => { setEditingOutputId(null); setOutputDraft(makeOutputDraft(outputs.length ? `Wishing Wall ${outputs.length + 1}` : 'Main Wishing Wall')); }}>+ Output</button>
        </div>

        <div className="config-section" style={{ borderTop: 'none', paddingTop: 0, marginTop: 0 }}>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 10 }}>
            <label className="style-control">Nama<input className="input" value={outputDraft.name} onChange={(event) => setOutputDraft((draft) => ({ ...draft, name: event.target.value }))} /></label>
            <label className="style-control">Width<input className="input" type="number" value={outputDraft.width} onChange={(event) => setOutputDraft((draft) => ({ ...draft, width: Number(event.target.value) }))} /></label>
            <label className="style-control">Height<input className="input" type="number" value={outputDraft.height} onChange={(event) => setOutputDraft((draft) => ({ ...draft, height: Number(event.target.value) }))} /></label>
            <label className="style-control">Max Wish<input className="input" type="number" value={outputDraft.max_visible_wishes} onChange={(event) => setOutputDraft((draft) => ({ ...draft, max_visible_wishes: Number(event.target.value) }))} /></label>
            <label className="style-control">Font<input className="input" value={outputDraft.font_family} onChange={(event) => setOutputDraft((draft) => ({ ...draft, font_family: event.target.value }))} /></label>
            <label className="style-control">Font Size<input className="input" type="number" value={outputDraft.font_size} onChange={(event) => setOutputDraft((draft) => ({ ...draft, font_size: Number(event.target.value) }))} /></label>
            <label className="style-control">Text<input className="input" type="color" value={outputDraft.text_color} onChange={(event) => setOutputDraft((draft) => ({ ...draft, text_color: event.target.value }))} /></label>
            <label className="style-control">Card BG<input className="input" type="color" value={outputDraft.card_bg_color} onChange={(event) => setOutputDraft((draft) => ({ ...draft, card_bg_color: event.target.value }))} /></label>
            <label className="style-control">Accent<input className="input" type="color" value={outputDraft.accent_color} onChange={(event) => setOutputDraft((draft) => ({ ...draft, accent_color: event.target.value }))} /></label>
            <label className="style-control">Opacity<input className="input" type="number" min="0" max="1" step="0.05" value={outputDraft.card_bg_opacity} onChange={(event) => setOutputDraft((draft) => ({ ...draft, card_bg_opacity: Number(event.target.value) }))} /></label>
            <label className="style-control">Animasi<input className="input" type="number" min="0" max="1" step="0.05" value={outputDraft.animation_intensity} onChange={(event) => setOutputDraft((draft) => ({ ...draft, animation_intensity: Number(event.target.value) }))} /></label>
          </div>
          <div className="flex gap-sm" style={{ marginTop: 12 }}>
            <button className="btn btn-primary btn-sm" onClick={() => { void handleSaveOutput(); }} disabled={hasPendingAction}>{editingOutputId ? 'Simpan Output' : 'Buat Output'}</button>
            {editingOutputId && <button className="btn btn-ghost btn-sm" onClick={() => setEditingOutputId(null)} disabled={hasPendingAction}>Batal Edit</button>}
          </div>
        </div>

        <div className="message-list" style={{ marginTop: 16 }}>
          {loadingOutputs && outputs.length === 0 ? <div className="empty-state"><div className="empty-state-icon">⏳</div><p>Memuat output...</p></div> : outputs.map((output) => {
            const url = outputUrl(output.id);
            return (
              <div className="message-card" key={output.id}>
                <div className="message-card-header"><strong>{output.name}</strong><span className="message-meta">{output.width}×{output.height}</span></div>
                <div className="flex gap-md" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  {outputQrDataUrls[output.id] && (
                    // QR data URLs are generated client-side and should not go through next/image.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={outputQrDataUrls[output.id]} alt={`QR ${output.name}`} width={110} height={110} />
                  )}
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div className="text-xs text-muted" style={{ wordBreak: 'break-all', marginBottom: 8 }}>{url}</div>
                    <div className="flex gap-sm" style={{ flexWrap: 'wrap' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => { void copyToClipboard(url, 'Overlay Wishing Wall link disalin'); }} disabled={!url}>📋 Copy Overlay</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => startEditOutput(output)} disabled={hasPendingAction}>✏️ Edit</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => { void handleDeleteOutput(output.id); }} style={{ color: 'var(--accent-danger)' }} disabled={hasPendingAction}>🗑️</button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
