import { useLanguage } from '@/context/LanguageContext';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@workspace/replit-auth-web';
import { useUpload } from '@workspace/object-storage-web';
import { setNowPlaying } from '@/lib/musicPlayerStore';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

const ANIMS = `
@keyframes cdSpin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
@keyframes eqBar1 { 0%,100%{height:6px} 50%{height:22px} }
@keyframes eqBar2 { 0%,100%{height:14px} 50%{height:8px} }
@keyframes eqBar3 { 0%,100%{height:18px} 25%{height:6px} 75%{height:24px} }
@keyframes eqBar4 { 0%,100%{height:10px} 40%{height:20px} }
@keyframes eqBar5 { 0%,100%{height:20px} 60%{height:5px} }
@keyframes eqBar6 { 0%,100%{height:8px} 30%{height:18px} }
@keyframes eqBar7 { 0%,100%{height:16px} 55%{height:6px} }
@keyframes eqBar8 { 0%,100%{height:12px} 45%{height:22px} }
@keyframes miniEq1 { 0%,100%{height:4px} 50%{height:12px} }
@keyframes miniEq2 { 0%,100%{height:8px} 50%{height:3px} }
@keyframes miniEq3 { 0%,100%{height:6px} 33%{height:12px} 66%{height:2px} }
@keyframes nowPlayingPulse {
  0%,100%{box-shadow:0 0 8px var(--np-glow), 0 0 16px var(--np-glow)}
  50%{box-shadow:0 0 14px var(--np-glow), 0 0 28px var(--np-glow), 0 0 4px #FFF4}
}
`;

// ── Fallback data (shown if API is unavailable) — sourced from music-playlists.json ──
import playlistsJson from '@/data/music-playlists.json';

const FALLBACK: Record<string, Array<{ title: string; artist: string; art: string }>> = playlistsJson;

/** Piano Echoes — "Into the Sun" piano cover — fallback when a track has no preview URL */
const FALLBACK_PREVIEW_URL =
  'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/60/3f/7f/603f7fe7-52e2-b37f-2aca-0f09fb2e941c/mzaf_9242883428316033856.plus.aac.p.m4a';

let audioEl: HTMLAudioElement | null = null;

/**
 * Stores the preview track's URL and playlist context together so the
 * 'now playing' badge always points to the right playlist — even after
 * the Music window is closed and reopened mid-track.
 */
let nowPlayingMeta: {
  url: string;
  playlistKey: string;
  title: string;
  artist: string;
  art: string;
  id?: number;
} | null = null;

function playPreview(
  meta: { url: string; playlistKey: string; title: string; artist: string; art: string; id?: number },
  onEnd: () => void,
  vol: number,
) {
  if (audioEl) { audioEl.pause(); audioEl = null; }
  nowPlayingMeta = meta;
  const a = new Audio(meta.url);
  a.volume = vol;
  audioEl = a;
  a.play().catch(() => {});
  setNowPlaying(
    { title: meta.title, artist: meta.artist, art: meta.art },
    true,
    () => audioEl?.currentTime ?? 0,
  );
  a.onended = () => {
    audioEl = null;
    nowPlayingMeta = null;
    setNowPlaying({ title: meta.title, artist: meta.artist, art: meta.art }, false);
    onEnd();
  };
}

function stopPreview() {
  if (audioEl) {
    const meta = nowPlayingMeta;
    audioEl.pause();
    audioEl = null;
    if (meta) {
      setNowPlaying({ title: meta.title, artist: meta.artist, art: meta.art }, false);
    }
  }
}

// ── Types ──────────────────────────────────────────────────────────────

type Track = { id?: number; title: string; artist: string; art: string; previewUrl?: string };
type TracksMap = Record<string, Track[]>;

// ── Data hook ─────────────────────────────────────────────────────────

const MUSIC_POLL_INTERVAL_MS = 30_000;

function useMusicTracks(): { tracks: TracksMap; reload: () => void } {
  const [tracks, setTracks] = useState<TracksMap>(() => FALLBACK);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    fetch('/api/music/tracks', { credentials: 'include' })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then((data: Array<{ id: number; playlistKey: string; title: string; artist: string; art: string; previewUrl?: string | null }>) => {
        if (!data.length) { setTracks(FALLBACK); return; }
        const map: TracksMap = {};
        for (const t of data) {
          if (!map[t.playlistKey]) map[t.playlistKey] = [];
          map[t.playlistKey].push({ id: t.id, title: t.title, artist: t.artist, art: t.art, previewUrl: t.previewUrl ?? undefined });
        }
        setTracks(map);
      })
      .catch(() => setTracks(FALLBACK));
  }, [tick]);

  // Poll every 30 s so the desktop stays in sync with phone changes
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), MUSIC_POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  // Refetch immediately when the tab becomes visible again
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === 'visible') setTick(t => t + 1);
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { tracks, reload };
}
function AdminArtworkModal({
  isEs,
  track,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  track: Track;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [tab, setTab] = useState<'url' | 'upload'>('url');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { uploadFile } = useUpload({
    onError: (err: Error) => {
      setErrorMsg(err.message);
      setStatus('error');
    },
  });

  function handleFileSelect(f: File) {
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f && f.type.startsWith('image/')) handleFileSelect(f);
  }

  async function saveArt(art: string) {
    if (!track.id) return;
    setStatus('saving');
    const res = await fetch(`/api/music/tracks/${track.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ art }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({})) as { error?: string };
      throw new Error(data.error || `HTTP ${res.status}`);
    }
  }

  async function handleSaveUrl() {
    if (!url.trim()) return;
    setStatus('saving');
    setErrorMsg('');
    try {
      await saveArt(url.trim());
      setStatus('done');
      onSuccess();
      setTimeout(onClose, 600);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  }

  async function handleUpload() {
    if (!file) return;
    setStatus('uploading');
    setErrorMsg('');
    try {
      const result = await uploadFile(file);
      if (!result) {
        setStatus('error');
        setErrorMsg(isEs ? 'La subida falló, intentá de nuevo.' : 'Upload failed — please try again.');
        return;
      }
      await saveArt(result.objectPath);
      setStatus('done');
      onSuccess();
      setTimeout(onClose, 600);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  }

  const busy = status === 'uploading' || status === 'saving';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 10000,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#C0C0C0',
          border: '2px outset #DFDFDF',
          boxShadow: '4px 4px 0 #000',
          width: '340px',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span>🎨 {isEs ? 'Cambiar portada' : 'Change artwork'}</span>
          <button
            onClick={onClose}
            style={{
              background: '#C0C0C0', border: '2px outset #DFDFDF',
              fontFamily: F, fontSize: '10px', padding: '0 4px',
              cursor: 'pointer', lineHeight: '14px',
            }}
          >✕</button>
        </div>

        <div style={{ padding: '10px 12px' }}>
          {/* Track info */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            marginBottom: '10px', padding: '6px',
            background: '#E8E8E8', border: '1px inset #808080',
          }}>
            {track.art && (
              <img src={track.art} alt="" style={{ width: '40px', height: '40px', objectFit: 'cover', flexShrink: 0, border: '1px solid #808080' }} />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: F, fontSize: '11px', fontWeight: 'bold', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{track.title}</div>
              <div style={{ fontFamily: F, fontSize: '10px', color: '#555', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{track.artist}</div>
            </div>
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', marginBottom: '8px', gap: '2px' }}>
            {(['url', 'upload'] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                style={{
                  fontFamily: F, fontSize: '10px',
                  padding: '2px 10px',
                  background: tab === t ? '#FFFFFF' : '#C0C0C0',
                  border: tab === t ? '2px inset #808080' : '2px outset #DFDFDF',
                  cursor: 'pointer',
                  fontWeight: tab === t ? 'bold' : 'normal',
                }}
              >
                {t === 'url'
                  ? (isEs ? '🔗 Pegar URL' : '🔗 Paste URL')
                  : (isEs ? '📁 Subir imagen' : '📁 Upload image')}
              </button>
            ))}
          </div>

          {tab === 'url' && (
            <div>
              <div style={{ marginBottom: '6px' }}>
                <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
                  {isEs ? 'URL de la imagen (iTunes, etc.)' : 'Image URL (iTunes, etc.)'}
                </label>
                <input
                  value={url}
                  onChange={e => setUrl(e.target.value)}
                  placeholder="https://is1-ssl.mzstatic.com/…"
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    border: '2px inset #808080', background: '#FFF',
                    fontFamily: F, fontSize: '10px', padding: '2px 4px',
                  }}
                />
              </div>
              {url && (
                <div style={{ marginBottom: '8px', textAlign: 'center' }}>
                  <img
                    src={url}
                    alt="preview"
                    style={{ maxHeight: '80px', maxWidth: '100%', border: '1px solid #808080' }}
                    onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                </div>
              )}
              {errorMsg && <ErrorBox msg={errorMsg} />}
              {status === 'done' && <SuccessBox isEs={isEs} />}
              <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', marginTop: '4px' }}>
                <CancelBtn onClick={onClose} busy={busy} isEs={isEs} />
                <button
                  onClick={handleSaveUrl}
                  disabled={busy || !url.trim()}
                  style={{
                    fontFamily: F, fontSize: '11px',
                    background: busy || !url.trim() ? '#A0A0A0' : '#80C080',
                    border: '2px outset #DFDFDF',
                    cursor: busy || !url.trim() ? 'default' : 'pointer',
                    padding: '3px 12px', color: '#000',
                  }}
                >
                  {busy ? (isEs ? 'Guardando…' : 'Saving…') : (isEs ? '✓ Guardar' : '✓ Save')}
                </button>
              </div>
            </div>
          )}

          {tab === 'upload' && (
            <div>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                style={{
                  border: `2px ${dragOver ? 'inset' : 'dashed'} #808080`,
                  background: dragOver ? '#E0E8FF' : '#F0F0F0',
                  padding: '10px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  marginBottom: '8px',
                  minHeight: '80px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexDirection: 'column', gap: '4px',
                }}
              >
                {preview ? (
                  <img src={preview} alt="preview" style={{ maxHeight: '120px', maxWidth: '100%', border: '2px solid #808080' }} />
                ) : (
                  <>
                    <span style={{ fontSize: '24px' }}>🎵</span>
                    <span style={{ fontFamily: F, fontSize: '10px', color: '#555' }}>
                      {isEs ? 'Arrastrá una imagen o hacé clic aquí' : 'Drag an image here or click to browse'}
                    </span>
                  </>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); }}
              />
              {errorMsg && <ErrorBox msg={errorMsg} />}
              {status === 'done' && <SuccessBox isEs={isEs} />}
              <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                <CancelBtn onClick={onClose} busy={busy} isEs={isEs} />
                <button
                  onClick={handleUpload}
                  disabled={busy || !file}
                  style={{
                    fontFamily: F, fontSize: '11px',
                    background: busy || !file ? '#A0A0A0' : '#80C080',
                    border: '2px outset #DFDFDF',
                    cursor: busy || !file ? 'default' : 'pointer',
                    padding: '3px 12px', color: '#000',
                  }}
                >
                  {status === 'uploading'
                    ? (isEs ? 'Subiendo…' : 'Uploading…')
                    : status === 'saving'
                    ? (isEs ? 'Guardando…' : 'Saving…')
                    : (isEs ? '✓ Subir' : '✓ Upload')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AdminAddTrackModal({
  isEs,
  playlistKey,
  playlistName,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  playlistKey: string;
  playlistName: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [art, setArt] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSave() {
    if (!title.trim() || !artist.trim()) return;
    setStatus('saving');
    setErrorMsg('');
    try {
      const res = await fetch('/api/music/tracks', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playlistKey,
          title: title.trim(),
          artist: artist.trim(),
          art: art.trim(),
          previewUrl: previewUrl.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setStatus('done');
      onSuccess();
      setTimeout(onClose, 600);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  }

  const busy = status === 'saving';
  const canSave = title.trim().length > 0 && artist.trim().length > 0;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 10000,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#C0C0C0',
          border: '2px outset #DFDFDF',
          boxShadow: '4px 4px 0 #000',
          width: '320px',
        }}
      >
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span>➕ {isEs ? 'Agregar tema' : 'Add track'} · {playlistName}</span>
          <button
            onClick={onClose}
            style={{
              background: '#C0C0C0', border: '2px outset #DFDFDF',
              fontFamily: F, fontSize: '10px', padding: '0 4px',
              cursor: 'pointer', lineHeight: '14px',
            }}
          >✕</button>
        </div>

        <div style={{ padding: '10px 12px' }}>
          {/* Title */}
          <div style={{ marginBottom: '8px' }}>
            <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
              {isEs ? 'Título' : 'Title'}<span style={{ color: '#CC0000' }}> *</span>
            </label>
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder={isEs ? 'Nombre del tema' : 'Track name'}
              autoFocus
              style={{
                width: '100%', boxSizing: 'border-box',
                border: '2px inset #808080', background: '#FFF',
                fontFamily: F, fontSize: '11px', padding: '2px 4px',
              }}
            />
          </div>

          {/* Artist */}
          <div style={{ marginBottom: '8px' }}>
            <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
              {isEs ? 'Artista' : 'Artist'}<span style={{ color: '#CC0000' }}> *</span>
            </label>
            <input
              value={artist}
              onChange={e => setArtist(e.target.value)}
              placeholder={isEs ? 'Nombre del artista' : 'Artist name'}
              style={{
                width: '100%', boxSizing: 'border-box',
                border: '2px inset #808080', background: '#FFF',
                fontFamily: F, fontSize: '11px', padding: '2px 4px',
              }}
            />
          </div>

          {/* Art URL */}
          <div style={{ marginBottom: '8px' }}>
            <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
              {isEs ? 'URL de la portada (opcional)' : 'Album art URL (optional)'}
            </label>
            <input
              value={art}
              onChange={e => setArt(e.target.value)}
              placeholder="https://is1-ssl.mzstatic.com/…"
              style={{
                width: '100%', boxSizing: 'border-box',
                border: '2px inset #808080', background: '#FFF',
                fontFamily: F, fontSize: '10px', padding: '2px 4px',
              }}
            />
            {art && (
              <div style={{ marginTop: '4px' }}>
                <img
                  src={art}
                  alt="preview"
                  style={{ height: '40px', width: '40px', objectFit: 'cover', border: '1px solid #808080' }}
                  onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              </div>
            )}
          </div>

          {/* Preview URL */}
          <div style={{ marginBottom: '8px' }}>
            <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
              {isEs ? 'URL de previsualización (opcional)' : 'Preview clip URL (optional)'}
            </label>
            <input
              value={previewUrl}
              onChange={e => setPreviewUrl(e.target.value)}
              placeholder="https://audio-ssl.itunes.apple.com/…"
              style={{
                width: '100%', boxSizing: 'border-box',
                border: '2px inset #808080', background: '#FFF',
                fontFamily: F, fontSize: '10px', padding: '2px 4px',
              }}
            />
          </div>

          {errorMsg && <ErrorBox msg={errorMsg} />}
          {status === 'done' && <SuccessBox isEs={isEs} />}

          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
            <CancelBtn onClick={onClose} busy={busy} isEs={isEs} />
            <button
              onClick={handleSave}
              disabled={busy || !canSave}
              style={{
                fontFamily: F, fontSize: '11px',
                background: busy || !canSave ? '#A0A0A0' : '#80C080',
                border: '2px outset #DFDFDF',
                cursor: busy || !canSave ? 'default' : 'pointer',
                padding: '3px 12px', color: '#000',
              }}
            >
              {busy ? (isEs ? 'Guardando…' : 'Saving…') : (isEs ? '✓ Agregar' : '✓ Add')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
function AdminEditTextModal({
  isEs,
  track,
  field,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  track: Track;
  field: 'title' | 'artist' | 'previewUrl';
  onClose: () => void;
  onSuccess: () => void;
}) {
  const initialValue = field === 'previewUrl'
    ? (track.previewUrl ?? '')
    : field === 'title' ? track.title : track.artist;
  const [value, setValue] = useState(initialValue);
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Focus + select all on open
    inputRef.current?.select();
  }, []);

  async function handleSave() {
    const trimmed = value.trim();
    // title and artist must be non-empty; previewUrl may be cleared
    if (!track.id) return;
    if (field !== 'previewUrl' && !trimmed) return;
    setStatus('saving');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/music/tracks/${track.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: trimmed }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setStatus('done');
      onSuccess();
      setTimeout(onClose, 600);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  }

  const busy = status === 'saving';
  const isPreviewUrl = field === 'previewUrl';
  const label = isPreviewUrl
    ? (isEs ? 'URL de previsualización' : 'Preview clip URL')
    : field === 'title'
    ? (isEs ? 'Título' : 'Title')
    : (isEs ? 'Artista' : 'Artist');
  const emoji = isPreviewUrl ? '🔗' : field === 'title' ? '🎵' : '🎤';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 10000,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#C0C0C0',
          border: '2px outset #DFDFDF',
          boxShadow: '4px 4px 0 #000',
          width: '300px',
        }}
      >
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span>{emoji} {isEs ? `Editar ${label.toLowerCase()}` : `Edit ${label.toLowerCase()}`}</span>
          <button
            onClick={onClose}
            style={{
              background: '#C0C0C0', border: '2px outset #DFDFDF',
              fontFamily: F, fontSize: '10px', padding: '0 4px',
              cursor: 'pointer', lineHeight: '14px',
            }}
          >✕</button>
        </div>

        <div style={{ padding: '10px 12px' }}>
          {/* Track context */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            marginBottom: '10px', padding: '6px',
            background: '#E8E8E8', border: '1px inset #808080',
          }}>
            {track.art && (
              <img src={track.art} alt="" style={{ width: '36px', height: '36px', objectFit: 'cover', flexShrink: 0, border: '1px solid #808080' }} />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: F, fontSize: '11px', fontWeight: 'bold', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{track.title}</div>
              <div style={{ fontFamily: F, fontSize: '10px', color: '#555', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{track.artist}</div>
            </div>
          </div>

          {/* Edit field */}
          <div style={{ marginBottom: '8px' }}>
            <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
              {label}{!isPreviewUrl && <span style={{ color: '#CC0000' }}> *</span>}
            </label>
            <input
              ref={inputRef}
              value={value}
              onChange={e => setValue(e.target.value)}
              placeholder={isPreviewUrl ? 'https://audio-ssl.itunes.apple.com/…' : undefined}
              onKeyDown={e => {
                if (e.key === 'Enter') handleSave();
                if (e.key === 'Escape') onClose();
              }}
              style={{
                width: '100%', boxSizing: 'border-box',
                border: '2px inset #808080', background: '#FFF',
                fontFamily: F, fontSize: '11px', padding: '3px 4px',
              }}
            />
            {isPreviewUrl && (
              <div style={{ fontFamily: F, fontSize: '9px', color: '#808080', marginTop: '2px' }}>
                {isEs ? 'Dejá vacío para usar el clip genérico.' : 'Leave empty to use the default fallback clip.'}
              </div>
            )}
          </div>

          {errorMsg && <ErrorBox msg={errorMsg} />}
          {status === 'done' && <SuccessBox isEs={isEs} />}

          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
            <CancelBtn onClick={onClose} busy={busy} isEs={isEs} />
            <button
              onClick={handleSave}
              disabled={busy || (!isPreviewUrl && !value.trim())}
              style={{
                fontFamily: F, fontSize: '11px',
                background: busy || (!isPreviewUrl && !value.trim()) ? '#A0A0A0' : '#80C080',
                border: '2px outset #DFDFDF',
                cursor: busy || (!isPreviewUrl && !value.trim()) ? 'default' : 'pointer',
                padding: '3px 12px', color: '#000',
              }}
            >
              {busy ? (isEs ? 'Guardando…' : 'Saving…') : (isEs ? '✓ Guardar' : '✓ Save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ErrorBox({ msg }: { msg: string }) {
  return (
    <div style={{
      background: '#FFE0E0', border: '1px solid #CC0000',
      fontFamily: F, fontSize: '10px', color: '#CC0000',
      padding: '4px 6px', marginBottom: '8px',
    }}>
      ⚠ {msg}
    </div>
  );
}

function SuccessBox({ isEs }: { isEs: boolean }) {
  return (
    <div style={{
      background: '#E0FFE0', border: '1px solid #008000',
      fontFamily: F, fontSize: '10px', color: '#006000',
      padding: '4px 6px', marginBottom: '8px',
    }}>
      ✓ {isEs ? '¡Guardado!' : 'Saved!'}
    </div>
  );
}

function CancelBtn({ onClick, busy, isEs }: { onClick: () => void; busy: boolean; isEs: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      style={{
        fontFamily: F, fontSize: '11px', background: '#C0C0C0',
        border: '2px outset #DFDFDF', cursor: busy ? 'default' : 'pointer',
        padding: '3px 12px',
      }}
    >
      {isEs ? 'Cancelar' : 'Cancel'}
    </button>
  );
}
function TrackList({
  tracks,
  border,
  isAdmin,
  isEs,
  nowPlayingId,
  onPlay,
  onEditArt,
  onEditText,
  onDelete,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  dragOverIdx,
}: {
  tracks: Track[];
  border: string;
  isAdmin: boolean;
  isEs: boolean;
  nowPlayingId?: number | null;
  onPlay?: (track: Track) => void;
  onEditArt: (track: Track) => void;
  onEditText?: (track: Track, field: 'title' | 'artist' | 'previewUrl') => void;
  onDelete?: (track: Track) => void;
  onDragStart?: (idx: number) => void;
  onDragOver?: (e: React.DragEvent, idx: number) => void;
  onDrop?: (e: React.DragEvent, idx: number) => void;
  onDragEnd?: () => void;
  dragOverIdx?: number | null;
}) {
  return (
    <div style={{ background: '#1A0828', border: `2px solid ${border}`, borderTop: 'none', padding: '6px 0' }}>
      {tracks.map((track, t) => {
        const isDragOver = isAdmin && dragOverIdx === t;
        const isThisTrackPlaying = nowPlayingId != null && track.id === nowPlayingId;
        return (
          <div
            key={track.id ?? t}
            draggable={isAdmin && !!track.id}
            onClick={() => onPlay?.(track)}
            onDragStart={isAdmin ? () => onDragStart?.(t) : undefined}
            onDragOver={isAdmin ? e => onDragOver?.(e, t) : undefined}
            onDrop={isAdmin ? e => onDrop?.(e, t) : undefined}
            onDragEnd={isAdmin ? onDragEnd : undefined}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '4px 10px',
              borderBottom: t < tracks.length - 1 ? '1px solid #2A1040' : 'none',
              borderTop: isDragOver ? `2px solid ${border}` : '2px solid transparent',
              cursor: isAdmin && track.id ? 'grab' : 'pointer',
              background: isThisTrackPlaying ? '#2A1040' : isDragOver ? '#2A1040' : 'transparent',
              transition: 'background 0.1s',
            }}
          >
            {/* Drag handle (admin only) */}
            {isAdmin && track.id && (
              <span
                title={isEs ? 'Arrastrá para reordenar' : 'Drag to reorder'}
                style={{
                  fontFamily: F, fontSize: '12px', color: '#604080',
                  flexShrink: 0, cursor: 'grab', userSelect: 'none',
                  lineHeight: 1,
                }}
              >
                ⠿
              </span>
            )}

            {/* Art with admin overlay */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              {track.art
                ? <img src={track.art} alt={track.title}
                    style={{ width: '36px', height: '36px', objectFit: 'cover', border: '1px solid #604080', display: 'block' }} />
                : <div style={{ width: '36px', height: '36px', background: '#2A1040', border: '1px solid #604080', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px' }}>🎵</div>
              }
              {isAdmin && track.id && (
                <button
                  onClick={e => { e.stopPropagation(); onEditArt(track); }}
                  title={isEs ? 'Cambiar portada' : 'Change artwork'}
                  style={{
                    position: 'absolute', inset: 0,
                    background: 'rgba(0,0,0,0)',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '14px',
                    opacity: 0,
                    transition: 'background 0.15s, opacity 0.15s',
                  }}
                  onMouseEnter={e => {
                    const el = e.currentTarget;
                    el.style.background = 'rgba(0,0,0,0.55)';
                    el.style.opacity = '1';
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget;
                    el.style.background = 'rgba(0,0,0,0)';
                    el.style.opacity = '0';
                  }}
                >
                  ✏️
                </button>
              )}
            </div>

            {/* Title / Artist */}
            <div style={{ minWidth: 0, flex: 1 }}>
              {isAdmin && track.id ? (
                <>
                  <div
                    onClick={e => { e.stopPropagation(); onEditText?.(track, 'title'); }}
                    title={isEs ? 'Clic para editar título' : 'Click to edit title'}
                    style={{
                      fontFamily: F, fontSize: '11px', fontWeight: 'bold', color: '#F0D0FF',
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      cursor: 'text',
                      borderBottom: '1px dashed transparent',
                      transition: 'border-color 0.15s',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderBottomColor = '#C060FF'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderBottomColor = 'transparent'; }}
                  >
                    {track.title}
                  </div>
                  <div
                    onClick={e => { e.stopPropagation(); onEditText?.(track, 'artist'); }}
                    title={isEs ? 'Clic para editar artista' : 'Click to edit artist'}
                    style={{
                      fontFamily: F, fontSize: '10px', color: '#9060B0', marginTop: '1px',
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      cursor: 'text',
                      borderBottom: '1px dashed transparent',
                      transition: 'border-color 0.15s',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderBottomColor = '#9060B0'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderBottomColor = 'transparent'; }}
                  >
                    {track.artist}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontFamily: F, fontSize: '11px', fontWeight: 'bold', color: '#F0D0FF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.title}</div>
                  <div style={{ fontFamily: F, fontSize: '10px', color: '#9060B0', marginTop: '1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.artist}</div>
                </>
              )}
            </div>

            {/* Preview URL edit button (admin only) */}
            {isAdmin && track.id && (
              <button
                onClick={e => { e.stopPropagation(); onEditText?.(track, 'previewUrl'); }}
                title={isEs
                  ? `Editar clip de previsualización${track.previewUrl ? '' : ' (sin URL)'}`
                  : `Edit preview clip URL${track.previewUrl ? '' : ' (none set)'}`}
                style={{
                  background: 'transparent', border: 'none',
                  cursor: 'pointer',
                  color: track.previewUrl ? '#6080C0' : '#404060',
                  fontFamily: F, fontSize: '13px',
                  padding: '0 2px', flexShrink: 0,
                  opacity: track.previewUrl ? 0.7 : 0.4,
                  transition: 'opacity 0.15s, color 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = '#80B0FF'; }}
                onMouseLeave={e => {
                  e.currentTarget.style.opacity = track.previewUrl ? '0.7' : '0.4';
                  e.currentTarget.style.color = track.previewUrl ? '#6080C0' : '#404060';
                }}
              >
                🔗
              </button>
            )}

            {/* Delete button (admin only) */}
            {isAdmin && track.id && (
              <button
                onClick={e => { e.stopPropagation(); onDelete?.(track); }}
                title={isEs ? 'Eliminar tema' : 'Remove track'}
                style={{
                  background: 'transparent', border: 'none',
                  cursor: 'pointer', color: '#804060',
                  fontFamily: F, fontSize: '14px',
                  padding: '0 2px', flexShrink: 0,
                  opacity: 0.6,
                  transition: 'opacity 0.15s, color 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = '#FF4060'; }}
                onMouseLeave={e => { e.currentTarget.style.opacity = '0.6'; e.currentTarget.style.color = '#804060'; }}
              >
                ✕
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function CDDisc({ color, spinning }: { color: string; spinning: boolean }) {
  return (
    <div style={{
      width: '60px', height: '60px', borderRadius: '50%',
      background: `conic-gradient(${color}, #C0C0D8, ${color}, #D8D0C0, ${color})`,
      boxShadow: '0 0 8px rgba(0,0,0,0.3)',
      animation: spinning ? 'cdSpin 2s linear infinite' : 'none',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#E0E0E0', border: '1px solid #A0A0A0' }} />
    </div>
  );
}

function Equalizer({ playing }: { playing: boolean }) {
  const bars = [
    { anim: 'eqBar1', color: '#FF4080' }, { anim: 'eqBar2', color: '#FF6040' },
    { anim: 'eqBar3', color: '#FFA000' }, { anim: 'eqBar4', color: '#80C000' },
    { anim: 'eqBar5', color: '#00A0C0' }, { anim: 'eqBar6', color: '#4060FF' },
    { anim: 'eqBar7', color: '#8000FF' }, { anim: 'eqBar8', color: '#FF0080' },
  ];
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '28px', padding: '0 4px' }}>
      {bars.map((b, i) => (
        <div key={i} style={{
          width: '8px', background: b.color, alignSelf: 'flex-end', transition: 'height 0.1s',
          animation: playing ? `${b.anim} ${0.6 + i * 0.07}s ease-in-out infinite` : 'none',
          height: playing ? undefined : '4px',
        }} />
      ))}
    </div>
  );
}

/** Compact 3-bar EQ badge shown on the now-playing playlist header */
function MiniEqualizer({ color }: { color: string }) {
  const bars = [
    { anim: 'miniEq1', delay: '0s' },
    { anim: 'miniEq2', delay: '0.12s' },
    { anim: 'miniEq3', delay: '0.06s' },
  ];
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'flex-end', gap: '2px',
      height: '14px', verticalAlign: 'middle', marginLeft: '6px',
    }}>
      {bars.map((b, i) => (
        <div key={i} style={{
          width: '4px',
          background: color,
          alignSelf: 'flex-end',
          animation: `${b.anim} 0.55s ${b.delay} ease-in-out infinite`,
          borderRadius: '1px',
        }} />
      ))}
    </div>
  );
}

export function MusicPage() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const { isAuthenticated } = useAuth();

  // Restore state from the module-level audio element so playback survives window close/reopen
  const [playing, setPlaying]     = useState(() => !!(audioEl && !audioEl.paused));
  const [volume, setVolume]       = useState(() => audioEl?.volume ?? 0.10);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [editingText, setEditingText] = useState<{ track: Track; field: 'title' | 'artist' | 'previewUrl' } | null>(null);
  const [addingToPlaylist, setAddingToPlaylist] = useState<{ key: string; name: string } | null>(null);
  const playingRef = useRef(playing);
  playingRef.current = playing;

  // Track which song is "now playing" so the LCD and badge stay accurate.
  // Initialised from the module-level nowPlayingMeta so the info survives
  // window close/reopen (the badge stays correct even mid-track).
  const [nowPlayingTrack, setNowPlayingTrack] = useState<{
    id?: number; title: string; artist: string; playlistKey: string;
  } | null>(() => nowPlayingMeta);

  const { tracks, reload } = useMusicTracks();

  // Local tracks state for optimistic drag-reorder
  const [localTracks, setLocalTracks] = useState<TracksMap>(tracks);
  useEffect(() => { setLocalTracks(tracks); }, [tracks]);

  // Per-playlist drag state
  const dragFromIdx = useRef<number | null>(null);
  const dragPlaylistKey = useRef<string | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [reorderError, setReorderError] = useState('');

  function handleVolume(delta: number) {
    const next = Math.min(1, Math.max(0, parseFloat((volume + delta).toFixed(1))));
    setVolume(next);
    if (audioEl) audioEl.volume = next;
  }

  useEffect(() => {
    if (!document.getElementById('love-music-anims')) {
      const s = document.createElement('style');
      s.id = 'love-music-anims';
      s.textContent = ANIMS;
      document.head.appendChild(s);
    }
    // If audio was already playing when the window was closed, re-attach the
    // ended handler so `playing` stays in sync when the preview finishes.
    if (audioEl && !audioEl.paused) {
      audioEl.onended = () => { audioEl = null; setPlaying(false); };
    }
  }, []);

  function handlePlay() {
    // Nothing selected yet — ignore ▶ so the LCD/playback don't get out of sync
    if (!nowPlayingMeta && !playing) return;
    const next = !playing;
    setPlaying(next);
    if (next && nowPlayingMeta) {
      playPreview(nowPlayingMeta, () => setPlaying(false), volume);
    } else {
      stopPreview();
    }
  }

  /** Called when the user clicks any track row */
  function handleTrackPlay(track: Track, playlistKey: string) {
    const meta = {
      url: track.previewUrl ?? FALLBACK_PREVIEW_URL,
      playlistKey,
      title: track.title,
      artist: track.artist,
      art: track.art,
      id: track.id,
    };
    setNowPlayingTrack(meta);
    setPlaying(true);
    playPreview(meta, () => setPlaying(false), volume);
  }

  // ── Admin: delete a track ──────────────────────────────────────────────
  async function handleDelete(track: Track) {
    if (!track.id) return;
    if (!window.confirm(isEs
      ? `¿Eliminar "${track.title}" de la playlist?`
      : `Remove "${track.title}" from the playlist?`)) return;

    try {
      const res = await fetch(`/api/music/tracks/${track.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      reload();
    } catch {
      alert(isEs ? 'No se pudo eliminar el tema.' : 'Could not remove the track.');
    }
  }

  // ── Admin: drag-to-reorder ─────────────────────────────────────────────
  function handleDragStart(playlistKey: string, idx: number) {
    dragFromIdx.current = idx;
    dragPlaylistKey.current = playlistKey;
  }

  function handleDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault();
    setDragOverIdx(idx);
  }

  async function handleDrop(e: React.DragEvent, playlistKey: string, dropIdx: number) {
    e.preventDefault();
    setDragOverIdx(null);

    const fromIdx = dragFromIdx.current;
    if (fromIdx === null || dragPlaylistKey.current !== playlistKey || fromIdx === dropIdx) return;

    const playlistTracks = localTracks[playlistKey] ?? [];
    const reordered = [...playlistTracks];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(dropIdx, 0, moved);

    // Optimistic update
    setLocalTracks(prev => ({ ...prev, [playlistKey]: reordered }));

    // Persist
    const order = reordered.map((t, i) => ({ id: t.id!, sortOrder: i })).filter(x => x.id);
    try {
      setReorderError('');
      const res = await fetch('/api/music/tracks/reorder', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      setReorderError(isEs ? 'Error al guardar el orden.' : 'Failed to save new order.');
      reload(); // revert
    }
  }

  function handleDragEnd() {
    dragFromIdx.current = null;
    dragPlaylistKey.current = null;
    setDragOverIdx(null);
  }

  const playlists = isEs
    ? [
        { key: 'on_repeat',  emoji: '🎵', name: 'En repeat ahora',      color: '#2A1040', border: '#C060FF', text: '#E0A0FF', desc: 'Los temas que no puedo dejar de escuchar.' },
        { key: 'designing',  emoji: '✏️', name: 'Para diseñar',         color: '#1A1A30', border: '#6080FF', text: '#A0B8FF', desc: 'El soundtrack de mi proceso creativo.' },
        { key: 'sewing',     emoji: '🪡', name: 'Para coser',            color: '#301030', border: '#FF80C0', text: '#FFB0D8', desc: 'Las playlists que me hacen compañía mientras coso.' },
        { key: 'late_night', emoji: '🌙', name: 'Hiperfoco nocturno',   color: '#0A1828', border: '#40A0E0', text: '#90C8F0', desc: 'Cuando las ideas no me dejan dormir.' },
        { key: 'albums',     emoji: '💿', name: 'Álbumes favoritos',     color: '#201828', border: '#E0A060', text: '#F0C890', desc: 'Los álbumes a los que siempre vuelvo.' },
      ]
    : [
        { key: 'on_repeat',  emoji: '🎵', name: 'Currently on Repeat',  color: '#2A1040', border: '#C060FF', text: '#E0A0FF', desc: "The songs I can't stop listening to." },
        { key: 'designing',  emoji: '✏️', name: 'Music for Designing',  color: '#1A1A30', border: '#6080FF', text: '#A0B8FF', desc: 'The soundtrack behind my creative process.' },
        { key: 'sewing',     emoji: '🪡', name: 'Music for Sewing',      color: '#301030', border: '#FF80C0', text: '#FFB0D8', desc: 'The playlists that keep me company while I sew.' },
        { key: 'late_night', emoji: '🌙', name: 'Late Night Hyperfocus', color: '#0A1828', border: '#40A0E0', text: '#90C8F0', desc: "When ideas won't let me sleep." },
        { key: 'albums',     emoji: '💿', name: 'Favorite Albums',       color: '#201828', border: '#E0A060', text: '#F0C890', desc: 'The albums I always come back to.' },
      ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#D4D0C8', overflow: 'hidden' }}>
      <div style={{ background: '#D4D0C8', borderBottom: '2px solid #808080', padding: '3px 6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
        <span style={{ fontFamily: F, fontSize: '11px' }}>📍</span>
        <div style={{ background: '#FFF', border: '2px inset #808080', padding: '1px 6px', flex: 1, fontFamily: F, fontSize: '11px', color: '#555' }}>
          http://www.inesboggione.com.ar/loves/music.html
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', background: '#0A0A18' }}>
        {/* Header */}
        <div style={{
          background: 'linear-gradient(90deg, #200040, #400080, #200040)',
          color: '#FF80C0', textAlign: 'center', padding: '10px 12px 8px',
          fontFamily: SERIF, fontSize: '14px', fontWeight: 'bold', letterSpacing: '2px',
          borderBottom: '2px solid #800080',
        }}>
          🎵 {isEs ? 'Mi Mundo Musical' : 'My Music World'} 🎶
        </div>

        {/* Admin hint */}
        {isAuthenticated && (
          <div style={{
            background: '#1A1030', borderBottom: '1px solid #604080',
            padding: '4px 16px',
            fontFamily: F, fontSize: '10px', color: '#9060B0',
            textAlign: 'center',
          }}>
            ✏️ {isEs
              ? 'Modo admin: clic en título/artista para editar · 🔗 para editar clip · hover en portada para cambiarla · arrastrá para reordenar · ✕ eliminar · ➕ agregar'
              : "Admin mode: click title/artist to edit · 🔗 to edit preview clip · hover artwork to change · drag to reorder · ✕ remove · ➕ add"}
          </div>
        )}

        {/* Reorder error */}
        {reorderError && (
          <div style={{
            background: '#3A0000', border: '1px solid #FF4040',
            fontFamily: F, fontSize: '10px', color: '#FF8080',
            padding: '4px 16px', textAlign: 'center',
          }}>
            ⚠ {reorderError}
          </div>
        )}

        {/* Media player */}
        <div style={{ background: '#1A1030', border: '2px solid #604080', margin: '12px 16px 0', padding: '10px' }}>
          {/* LCD */}
          <div style={{
            background: '#000808', border: '2px inset #406040',
            padding: '6px 10px', fontFamily: 'Courier New, monospace', fontSize: '11px',
            color: '#00FF80', marginBottom: '8px', letterSpacing: '1px',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {nowPlayingTrack
              ? (playing
                  ? `♪ ${isEs ? 'REPRODUCIENDO...' : 'PLAYING...'} ♫ ${nowPlayingTrack.artist} — ${nowPlayingTrack.title}`
                  : `♪ ${isEs ? 'EN PAUSA ■  — ' : 'PAUSED ■  — '} ${nowPlayingTrack.artist} — ${nowPlayingTrack.title}`)
              : `♪ ${isEs ? 'SELECCIONÁ UN TEMA ▸' : 'CLICK A TRACK TO PLAY ▸'}`}
          </div>

          {/* CDs + EQ */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            <CDDisc color="#C080D0" spinning={playing} />
            <CDDisc color="#80C0E0" spinning={playing} />
            <div style={{ flex: 1 }}><Equalizer playing={playing} /></div>
          </div>

          {/* Controls */}
          <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', marginBottom: '8px' }}>
            {(['⏮', '⏪', playing ? '⏸' : '▶', '⏩', '⏭'] as const).map((btn, i) => (
              <button key={i} onClick={i === 2 ? handlePlay : undefined} style={{
                background: '#302050', border: '1px outset #806090',
                color: '#FF80C0', fontFamily: F, fontSize: '14px',
                padding: '2px 8px', cursor: i === 2 ? 'pointer' : 'default', minWidth: '28px',
              }}>{btn}</button>
            ))}
          </div>

          {/* Volume */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
            <button onClick={() => handleVolume(-0.1)} style={{
              background: '#302050', border: '1px outset #806090',
              color: '#FF80C0', fontFamily: F, fontSize: '12px',
              padding: '1px 8px', cursor: 'pointer', minWidth: '28px',
            }}>🔉</button>
            <div style={{
              background: '#000808', border: '1px inset #406040',
              padding: '2px 10px', fontFamily: 'Courier New, monospace',
              fontSize: '10px', color: '#00FF80', letterSpacing: '1px', minWidth: '80px', textAlign: 'center',
            }}>VOL {Math.round(volume * 100)}%</div>
            <button onClick={() => handleVolume(0.1)} style={{
              background: '#302050', border: '1px outset #806090',
              color: '#FF80C0', fontFamily: F, fontSize: '12px',
              padding: '1px 8px', cursor: 'pointer', minWidth: '28px',
            }}>🔊</button>
          </div>
        </div>

        {/* Playlists */}
        <div style={{ padding: '14px 16px 20px' }}>
          <h2 style={{ fontFamily: SERIF, fontSize: '14px', color: '#C080FF', margin: '0 0 10px' }}>
            📼 {isEs ? 'Mis playlists' : 'My playlists'}
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {playlists.map((pl, i) => {
              const isOpen = openIndex === i;
              const playlistTracks = localTracks[pl.key] ?? [];
              const isNowPlaying = playing && nowPlayingTrack?.playlistKey === pl.key;
              const isDraggingInThisPlaylist = dragPlaylistKey.current === pl.key;
              return (
                <div key={i}>
                  {/* Clickable header — accordion trigger */}
                  <div
                    onClick={() => setOpenIndex(isOpen ? null : i)}
                    style={{
                      background: pl.color,
                      border: `2px solid ${pl.border}`,
                      padding: '8px 12px',
                      display: 'flex', alignItems: 'center', gap: '10px',
                      cursor: 'pointer',
                      userSelect: 'none',
                      // Now-playing glow via CSS custom property + animation
                      ...(isNowPlaying
                        ? {
                            ['--np-glow' as string]: pl.border,
                            animation: 'nowPlayingPulse 1.8s ease-in-out infinite',
                          }
                        : { boxShadow: `0 0 8px ${pl.border}44` }),
                    }}
                  >
                    {/* Win98 folder arrow */}
                    <span style={{
                      fontFamily: F, fontSize: '10px', color: pl.text,
                      flexShrink: 0, width: '12px', display: 'inline-block',
                      transition: 'transform 0.15s',
                      transform: isOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                    }}>▼</span>
                    <span style={{ fontSize: '20px', flexShrink: 0 }}>{pl.emoji}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: SERIF, fontSize: '12px', fontWeight: 'bold', color: pl.text, display: 'flex', alignItems: 'center' }}>
                        {pl.name}
                        {isNowPlaying && <MiniEqualizer color={pl.text} />}
                      </div>
                      <div style={{ fontFamily: F, fontSize: '10px', color: '#A090C0', marginTop: '1px' }}>{pl.desc}</div>
                    </div>
                    <span style={{ fontFamily: F, fontSize: '9px', color: pl.border, flexShrink: 0 }}>
                      {playlistTracks.length} {isEs ? 'temas' : 'tracks'}
                    </span>
                    {/* Add track button (admin only) */}
                    {isAuthenticated && (
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          setAddingToPlaylist({ key: pl.key, name: pl.name });
                        }}
                        title={isEs ? 'Agregar tema' : 'Add track'}
                        style={{
                          background: 'transparent', border: `1px solid ${pl.border}`,
                          color: pl.text, fontFamily: F, fontSize: '13px',
                          padding: '0 5px', cursor: 'pointer',
                          lineHeight: '18px', flexShrink: 0,
                          borderRadius: '2px',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = pl.border; e.currentTarget.style.color = '#000'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = pl.text; }}
                      >
                        ➕
                      </button>
                    )}
                  </div>

                  {/* Collapsible track list */}
                  <div style={{
                    overflow: 'hidden',
                    maxHeight: isOpen ? `${Math.max(playlistTracks.length * 56, 60)}px` : '0px',
                    transition: 'max-height 0.25s ease',
                  }}>
                    {isAuthenticated && isOpen && playlistTracks.length > 1 && (
                      <div style={{
                        background: '#120820', borderLeft: `2px solid ${pl.border}`, borderRight: `2px solid ${pl.border}`,
                        padding: '3px 10px',
                        fontFamily: F, fontSize: '9px', color: '#604080',
                      }}>
                        ⠿ {isEs ? 'Arrastrá los temas para reordenar' : 'Drag tracks to reorder'}
                      </div>
                    )}
                    <TrackList
                      tracks={playlistTracks}
                      border={pl.border}
                      isAdmin={isAuthenticated}
                      isEs={isEs}
                      nowPlayingId={playing && nowPlayingTrack?.playlistKey === pl.key ? nowPlayingTrack?.id : null}
                      onPlay={track => handleTrackPlay(track, pl.key)}
                      onEditArt={setEditingTrack}
                      onEditText={(track, field) => setEditingText({ track, field })}
                      onDelete={handleDelete}
                      onDragStart={idx => handleDragStart(pl.key, idx)}
                      onDragOver={(e, idx) => { if (isDraggingInThisPlaylist || dragFromIdx.current !== null) handleDragOver(e, idx); }}
                      onDrop={(e, idx) => handleDrop(e, pl.key, idx)}
                      onDragEnd={handleDragEnd}
                      dragOverIdx={dragPlaylistKey.current === pl.key ? dragOverIdx : null}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Admin artwork edit modal */}
      {editingTrack && (
        <AdminArtworkModal
          isEs={isEs}
          track={editingTrack}
          onClose={() => setEditingTrack(null)}
          onSuccess={() => { reload(); setEditingTrack(null); }}
        />
      )}

      {/* Admin title / artist edit modal */}
      {editingText && (
        <AdminEditTextModal
          isEs={isEs}
          track={editingText.track}
          field={editingText.field}
          onClose={() => setEditingText(null)}
          onSuccess={() => { reload(); setEditingText(null); }}
        />
      )}

      {/* Admin add track modal */}
      {addingToPlaylist && (
        <AdminAddTrackModal
          isEs={isEs}
          playlistKey={addingToPlaylist.key}
          playlistName={addingToPlaylist.name}
          onClose={() => setAddingToPlaylist(null)}
          onSuccess={() => { reload(); setAddingToPlaylist(null); }}
        />
      )}
    </div>
  );
}
