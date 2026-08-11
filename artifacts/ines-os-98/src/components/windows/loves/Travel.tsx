import { useAuth } from '@workspace/replit-auth-web';
import { useUpload } from '@workspace/object-storage-web';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import travelPhotosData from '@/data/travel-photos.json';

const F     = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

// ── Placeholder photos ────────────────────────────────────────────────
// src: '' means show a coloured placeholder div instead of an <img>.
// Replace src with a real image path when photos are ready.
type TravelPhoto = {
  id:         number;
  src:        string;
  color:      string;   // placeholder bg colour (used when src is empty)
  aspect:     string;   // CSS aspect-ratio for the placeholder div
  locationEs: string;
  locationEn: string;
  dateEs:     string;
  dateEn:     string;
  isUploaded?: boolean; // true for DB-sourced photos (deletable by admin)
};

// Build a lookup of color/aspect for static photos so placeholders look right
// while the real images are loading (keyed by the photo's public src path).
const STATIC_PHOTO_DISPLAY: Record<string, { color: string; aspect: string }> =
  Object.fromEntries(
    (travelPhotosData as { src: string; color: string; aspect: string }[])
      .map(p => [p.src, { color: p.color, aspect: p.aspect }])
  );

// ── Caption override (from DB) ─────────────────────────────────────────
type TravelCaptionOverride = {
  photoId:    number;
  locationEs: string | null;
  locationEn: string | null;
  dateEs:     string | null;
  dateEn:     string | null;
};

function useTravelCaptions(): {
  overrides: Map<number, TravelCaptionOverride>;
  reload: () => void;
} {
  const [overrides, setOverrides] = useState<Map<number, TravelCaptionOverride>>(new Map());
  const [tick, setTick] = useState(0);

  useEffect(() => {
    fetch('/api/travel/captions', { credentials: 'include' })
      .then(r => r.ok ? r.json() : [])
      .then((data: TravelCaptionOverride[]) => {
        const map = new Map<number, TravelCaptionOverride>();
        data.forEach(o => map.set(o.photoId, o));
        setOverrides(map);
      })
      .catch(() => {});
  }, [tick]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { overrides, reload };
}

// ── DB-sourced travel photos (static + uploaded) ───────────────────────
type TravelGalleryEntry = {
  id:         number;
  src:        string;
  locationEs: string | null;
  locationEn: string | null;
  dateEs:     string | null;
  dateEn:     string | null;
  sortOrder:  number;
  isStatic:   boolean;  // true = seeded from JSON (not deletable); false = admin-uploaded
};

const POLL_INTERVAL_MS = 30_000; // poll every 30 s

function useTravelGallery(): {
  entries: TravelGalleryEntry[];
  reload: () => void;
} {
  const [entries, setEntries] = useState<TravelGalleryEntry[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    fetch('/api/travel/gallery', { credentials: 'include' })
      .then(r => r.ok ? r.json() : [])
      .then((data: TravelGalleryEntry[]) => setEntries(data))
      .catch(() => {});
  }, [tick]);

  // Poll every 30 s so other tabs / devices stay in sync after a reorder
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { entries, reload };
}

// ── Convert a DB entry into a TravelPhoto ─────────────────────────────
// The API's GET /travel/gallery already resolves uploaded photo src paths to
// their proxied URLs, so entry.src is always the correct display URL.
function entryToPhoto(entry: TravelGalleryEntry): TravelPhoto {
  const display = STATIC_PHOTO_DISPLAY[entry.src] ?? { color: '#8A7A6A', aspect: '3/4' };
  return {
    id:         entry.id,
    src:        entry.src,
    color:      display.color,
    aspect:     display.aspect,
    locationEs: entry.locationEs ?? '',
    locationEn: entry.locationEn ?? '',
    dateEs:     entry.dateEs     ?? '',
    dateEn:     entry.dateEn     ?? '',
    isUploaded: !entry.isStatic, // only non-static (admin-uploaded) photos can be deleted
  };
}

// ── Merge DB overrides with PHOTOS array ─────────────────────────────
function resolvedPhoto(
  photo: TravelPhoto,
  overrides: Map<number, TravelCaptionOverride>,
): TravelPhoto {
  if (photo.isUploaded) return photo; // DB photos have no caption-override row
  const ov = overrides.get(photo.id);
  if (!ov) return photo;
  return {
    ...photo,
    locationEs: ov.locationEs ?? photo.locationEs,
    locationEn: ov.locationEn ?? photo.locationEn,
    dateEs:     ov.dateEs     ?? photo.dateEs,
    dateEn:     ov.dateEn     ?? photo.dateEn,
  };
}

function photoLabel(photo: TravelPhoto, isEs: boolean): string {
  const loc  = isEs ? photo.locationEs : photo.locationEn;
  const date = isEs ? photo.dateEs     : photo.dateEn;
  if (loc && date) return `${loc} · ${date}`;
  return loc ?? '';
}

// ── Travel Caption Edit Modal ────────────────────────────────────────
function TravelCaptionEditModal({
  isEs,
  photo,
  onClose,
  onSuccess,
  uploadedId,
}: {
  isEs:        boolean;
  photo:       TravelPhoto;
  onClose:     () => void;
  onSuccess:   () => void;
  uploadedId?: number;
}) {
  const [locationEs, setLocationEs] = useState(photo.locationEs);
  const [locationEn, setLocationEn] = useState(photo.locationEn);
  const [dateEs,     setDateEs]     = useState(photo.dateEs);
  const [dateEn,     setDateEn]     = useState(photo.dateEn);
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSave() {
    setStatus('saving');
    setErrorMsg('');
    try {
      const url = uploadedId !== undefined
        ? `/api/travel/gallery/${uploadedId}`
        : '/api/travel/captions';
      const body = uploadedId !== undefined
        ? JSON.stringify({
            locationEs: locationEs.trim() || null,
            locationEn: locationEn.trim() || null,
            dateEs:     dateEs.trim()     || null,
            dateEn:     dateEn.trim()     || null,
          })
        : JSON.stringify({
            photoId:    photo.id,
            locationEs: locationEs.trim() || null,
            locationEn: locationEn.trim() || null,
            dateEs:     dateEs.trim()     || null,
            dateEn:     dateEn.trim()     || null,
          });
      const res = await fetch(url, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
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

  const inputStyle = (disabled: boolean): React.CSSProperties => ({
    width: '100%', boxSizing: 'border-box',
    border: '2px inset #808080', background: disabled ? '#E8E8E8' : '#FFF',
    fontFamily: F, fontSize: '11px', padding: '2px 4px',
  });

  const labelStyle: React.CSSProperties = {
    fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px',
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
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
        }}
      >
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span>✏️ {isEs ? 'Editar ubicación y fecha' : 'Edit location & date'}</span>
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
          {/* Photo thumbnail */}
          {photo.src ? (
            <div style={{ textAlign: 'center', marginBottom: '10px' }}>
              <img
                src={photo.isUploaded ? `/api/travel/gallery/photo/${photo.id}` : photo.src}
                alt=""
                style={{
                  maxWidth: '120px', maxHeight: '100px',
                  objectFit: 'cover',
                  border: '2px inset #808080',
                  display: 'block', margin: '0 auto',
                }}
              />
            </div>
          ) : (
            <div style={{
              width: '80px', height: '60px', margin: '0 auto 10px',
              background: photo.color || '#8A7A6A',
              border: '2px inset #808080',
            }} />
          )}

          {/* Photo ID hint */}
          <div style={{
            fontFamily: F, fontSize: '9px', color: '#888',
            marginBottom: '8px',
          }}>
            {isEs ? `Foto #${photo.id}` : `Photo #${photo.id}`}
          </div>

          {/* Location ES */}
          <div style={{ marginBottom: '6px' }}>
            <label style={labelStyle}>
              {isEs ? 'Ubicación (español)' : 'Location (Spanish)'}
            </label>
            <input
              value={locationEs}
              onChange={e => setLocationEs(e.target.value)}
              disabled={busy}
              style={inputStyle(busy)}
            />
          </div>

          {/* Location EN */}
          <div style={{ marginBottom: '6px' }}>
            <label style={labelStyle}>
              {isEs ? 'Ubicación (inglés)' : 'Location (English)'}
            </label>
            <input
              value={locationEn}
              onChange={e => setLocationEn(e.target.value)}
              disabled={busy}
              style={inputStyle(busy)}
            />
          </div>

          {/* Date ES */}
          <div style={{ marginBottom: '6px' }}>
            <label style={labelStyle}>
              {isEs ? 'Fecha (español)' : 'Date (Spanish)'}
            </label>
            <input
              value={dateEs}
              onChange={e => setDateEs(e.target.value)}
              disabled={busy}
              placeholder={isEs ? 'Ej: Junio 2026' : 'e.g. Junio 2026'}
              style={inputStyle(busy)}
            />
          </div>

          {/* Date EN */}
          <div style={{ marginBottom: '10px' }}>
            <label style={labelStyle}>
              {isEs ? 'Fecha (inglés)' : 'Date (English)'}
            </label>
            <input
              value={dateEn}
              onChange={e => setDateEn(e.target.value)}
              disabled={busy}
              placeholder={isEs ? 'Ej: June 2026' : 'e.g. June 2026'}
              style={inputStyle(busy)}
            />
          </div>

          {errorMsg && (
            <div style={{
              background: '#FFE0E0', border: '1px solid #CC0000',
              fontFamily: F, fontSize: '10px', color: '#CC0000',
              padding: '4px 6px', marginBottom: '8px',
            }}>
              ⚠ {errorMsg}
            </div>
          )}

          {status === 'done' && (
            <div style={{
              background: '#E0FFE0', border: '1px solid #008000',
              fontFamily: F, fontSize: '10px', color: '#006000',
              padding: '4px 6px', marginBottom: '8px',
            }}>
              ✓ {isEs ? '¡Guardado!' : 'Saved!'}
            </div>
          )}

          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
            <button
              onClick={onClose}
              disabled={busy}
              style={{
                fontFamily: F, fontSize: '11px', background: '#C0C0C0',
                border: '2px outset #DFDFDF', cursor: busy ? 'default' : 'pointer',
                padding: '3px 12px',
              }}
            >
              {isEs ? 'Cancelar' : 'Cancel'}
            </button>
            <button
              onClick={handleSave}
              disabled={busy}
              style={{
                fontFamily: F, fontSize: '11px',
                background: busy ? '#A0A0A0' : '#80C080',
                border: '2px outset #DFDFDF',
                cursor: busy ? 'default' : 'pointer',
                padding: '3px 12px', color: '#000',
              }}
            >
              {busy
                ? (isEs ? 'Guardando…' : 'Saving…')
                : (isEs ? '✓ Guardar' : '✓ Save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Win98 field helper ────────────────────────────────────────────────
function Win98Input({
  label, value, onChange, placeholder, required,
}: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; required?: boolean;
}) {
  return (
    <div style={{ marginBottom: '8px' }}>
      <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
        {label}{required && <span style={{ color: '#CC0000' }}> *</span>}
      </label>
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: '100%', boxSizing: 'border-box',
          border: '2px inset #808080', background: '#FFF',
          fontFamily: F, fontSize: '11px', padding: '2px 4px',
        }}
      />
    </div>
  );
}

// ── Travel Upload Modal ───────────────────────────────────────────────
function TravelUploadModal({
  isEs,
  onClose,
  onSuccess,
}: {
  isEs:      boolean;
  onClose:   () => void;
  onSuccess: () => void;
}) {
  const [locationEs, setLocationEs] = useState('');
  const [locationEn, setLocationEn] = useState('');
  const [dateEs,     setDateEs]     = useState('');
  const [dateEn,     setDateEn]     = useState('');
  const [file,       setFile]       = useState<File | null>(null);
  const [preview,    setPreview]    = useState<string | null>(null);
  const [dragOver,   setDragOver]   = useState(false);
  const [status,     setStatus]     = useState<'idle' | 'uploading' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg,   setErrorMsg]   = useState('');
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

  async function handleSubmit() {
    if (!file) return;
    setStatus('uploading');
    setErrorMsg('');

    try {
      // Pre-flight: check admin is configured
      const checkRes = await fetch('/api/storage/uploads/request-url', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '_check', size: 1, contentType: 'text/plain' }),
      });
      if (checkRes.status === 503) {
        const data = await checkRes.json().catch(() => ({})) as { error?: string };
        setErrorMsg(data.error ?? 'Admin not configured — set ADMIN_USER_ID or ADMIN_EMAIL in Replit Secrets.');
        setStatus('error');
        return;
      }

      const uploadResult = await uploadFile(file);
      if (!uploadResult) {
        setStatus('error');
        setErrorMsg('Upload failed — please try again.');
        return;
      }

      setStatus('saving');
      const res = await fetch('/api/travel/gallery', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          src:        uploadResult.objectPath,
          locationEs: locationEs.trim() || undefined,
          locationEn: locationEn.trim() || undefined,
          dateEs:     dateEs.trim()     || undefined,
          dateEn:     dateEn.trim()     || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }

      setStatus('done');
      onSuccess();
      setTimeout(onClose, 800);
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
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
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
          width: '340px', maxHeight: '90vh', overflowY: 'auto',
        }}
      >
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span>✈️ {isEs ? 'Agregar foto de viaje' : 'Add travel photo'}</span>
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
          {/* Drop zone */}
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
              marginBottom: '10px',
              minHeight: '80px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column', gap: '4px',
            }}
          >
            {preview ? (
              <img
                src={preview}
                alt="preview"
                style={{ maxHeight: '120px', maxWidth: '100%', border: '2px solid #808080' }}
              />
            ) : (
              <>
                <span style={{ fontSize: '24px' }}>📷</span>
                <span style={{ fontFamily: F, fontSize: '10px', color: '#555' }}>
                  {isEs
                    ? 'Arrastrá una foto o hacé clic aquí'
                    : 'Drag a photo here or click to browse'}
                </span>
              </>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={e => {
              const f = e.target.files?.[0];
              if (f) handleFileSelect(f);
            }}
          />

          <Win98Input
            label={isEs ? 'Ubicación (español, opcional)' : 'Location (Spanish, optional)'}
            value={locationEs}
            onChange={setLocationEs}
            placeholder={isEs ? 'Ej: Capilla · Roma' : 'e.g. Chapel · Rome'}
          />
          <Win98Input
            label={isEs ? 'Ubicación (inglés, opcional)' : 'Location (English, optional)'}
            value={locationEn}
            onChange={setLocationEn}
            placeholder={isEs ? 'Ej: Chapel · Rome' : 'e.g. Chapel · Rome'}
          />
          <Win98Input
            label={isEs ? 'Fecha (español, opcional)' : 'Date (Spanish, optional)'}
            value={dateEs}
            onChange={setDateEs}
            placeholder="Junio 2026"
          />
          <Win98Input
            label={isEs ? 'Fecha (inglés, opcional)' : 'Date (English, optional)'}
            value={dateEn}
            onChange={setDateEn}
            placeholder="June 2026"
          />

          {errorMsg && (
            <div style={{
              background: '#FFE0E0', border: '1px solid #CC0000',
              fontFamily: F, fontSize: '10px', color: '#CC0000',
              padding: '4px 6px', marginBottom: '8px',
            }}>
              ⚠ {errorMsg}
            </div>
          )}

          {status === 'done' && (
            <div style={{
              background: '#E0FFE0', border: '1px solid #008000',
              fontFamily: F, fontSize: '10px', color: '#006000',
              padding: '4px 6px', marginBottom: '8px',
            }}>
              ✓ {isEs ? '¡Foto agregada!' : 'Photo added!'}
            </div>
          )}

          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
            <button
              onClick={onClose}
              disabled={busy}
              style={{
                fontFamily: F, fontSize: '11px', background: '#C0C0C0',
                border: '2px outset #DFDFDF', cursor: busy ? 'default' : 'pointer',
                padding: '3px 12px',
              }}
            >
              {isEs ? 'Cancelar' : 'Cancel'}
            </button>
            <button
              onClick={handleSubmit}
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
                : (isEs ? '✓ Guardar' : '✓ Save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Delete confirmation dialog (for uploaded photos only) ─────────────
function TravelDeleteDialog({
  isEs,
  photo,
  onClose,
  onSuccess,
}: {
  isEs:      boolean;
  photo:     TravelPhoto;
  onClose:   () => void;
  onSuccess: () => void;
}) {
  const [status,   setStatus]   = useState<'idle' | 'deleting' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleDelete() {
    setStatus('deleting');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/travel/gallery/${photo.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok && res.status !== 204) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      onSuccess();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  }

  const busy = status === 'deleting';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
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
        <div style={{
          background: 'linear-gradient(90deg, #800000, #C03030)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <span>🗑️ {isEs ? 'Confirmar eliminación' : 'Confirm deletion'}</span>
          <button
            onClick={onClose}
            style={{
              background: '#C0C0C0', border: '2px outset #DFDFDF',
              fontFamily: F, fontSize: '10px', padding: '0 4px',
              cursor: 'pointer', lineHeight: '14px',
            }}
          >✕</button>
        </div>

        <div style={{ padding: '14px 12px 10px' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', marginBottom: '12px' }}>
            <span style={{ fontSize: '24px', flexShrink: 0 }}>⚠️</span>
            <p style={{ fontFamily: F, fontSize: '11px', margin: 0, lineHeight: 1.5 }}>
              {isEs
                ? 'Esta foto se eliminará del archivo de viajes. Esta acción no se puede deshacer.'
                : 'This photo will be removed from the travel archive. This action cannot be undone.'}
            </p>
          </div>

          {errorMsg && (
            <div style={{
              background: '#FFE0E0', border: '1px solid #CC0000',
              fontFamily: F, fontSize: '10px', color: '#CC0000',
              padding: '4px 6px', marginBottom: '8px',
            }}>
              ⚠ {errorMsg}
            </div>
          )}

          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
            <button
              onClick={onClose}
              disabled={busy}
              style={{
                fontFamily: F, fontSize: '11px', background: '#C0C0C0',
                border: '2px outset #DFDFDF', cursor: busy ? 'default' : 'pointer',
                padding: '3px 12px',
              }}
            >
              {isEs ? 'Cancelar' : 'Cancel'}
            </button>
            <button
              onClick={handleDelete}
              disabled={busy}
              style={{
                fontFamily: F, fontSize: '11px',
                background: busy ? '#A0A0A0' : '#E08080',
                border: '2px outset #DFDFDF',
                cursor: busy ? 'default' : 'pointer',
                padding: '3px 12px', color: '#000',
              }}
            >
              {busy ? (isEs ? 'Eliminando…' : 'Deleting…') : (isEs ? '🗑️ Eliminar' : '🗑️ Delete')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Photo tile (masonry cell) ─────────────────────────────────────────
function PhotoTile({
  photo, label, isHovered, isTouch, isAdmin, isEs,
  onClick, onEnter, onLeave, onEdit, onDelete,
}: {
  photo:     TravelPhoto;
  label:     string;
  isHovered: boolean;
  isTouch:   boolean;
  isAdmin:   boolean;
  isEs:      boolean;
  onClick:   () => void;
  onEnter:   () => void;
  onLeave:   () => void;
  onEdit:    () => void;
  onDelete:  () => void;
}) {
  const hasImg = !!photo.src;

  return (
    <div
      style={{ breakInside: 'avoid', marginBottom: '6px', cursor: 'pointer', position: 'relative' }}
      onClick={onClick}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      <div style={{ position: 'relative' }}>
        {hasImg ? (
          <img
            src={photo.src}
            alt={label}
            style={{ width: '100%', display: 'block', border: '2px solid #808080', boxSizing: 'border-box' }}
          />
        ) : (
          /* Coloured placeholder shown until a real photo replaces it */
          <div style={{
            width: '100%',
            aspectRatio: photo.aspect,
            background: photo.color,
            border: '2px solid #808080',
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <span style={{
              fontFamily: F, fontSize: '9px', color: 'rgba(255,255,255,0.5)',
              letterSpacing: '0.5px', textTransform: 'uppercase',
            }}>
              📷
            </span>
          </div>
        )}

        {/* Hover overlay — pointer devices */}
        {!isTouch && label && isHovered && (
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            background: 'rgba(0,0,0,0.6)',
            fontFamily: F, fontSize: '10px', color: '#FFF',
            textAlign: 'center', padding: '3px 4px',
            pointerEvents: 'none',
            textShadow: '0 1px 2px rgba(0,0,0,1), 0 0 6px rgba(0,0,0,0.8)',
          }}>
            {label}
          </div>
        )}

        {/* Admin controls — shown on hover (or always on touch in admin mode) */}
        {isAdmin && (isHovered || isTouch) && (
          <div style={{
            position: 'absolute', top: '4px', right: '4px',
            display: 'flex', gap: '2px', zIndex: 2,
          }}>
            {/* Edit caption button — all photos */}
            <button
              onClick={e => { e.stopPropagation(); onEdit(); }}
              title={isEs ? 'Editar ubicación y fecha' : 'Edit location & date'}
              style={{
                background: '#000080', color: '#FFF',
                border: '2px outset #4040C0',
                fontFamily: F, fontSize: '9px',
                padding: '2px 5px',
                cursor: 'pointer',
                lineHeight: 1,
              }}
            >
              ✏️
            </button>
            {/* Delete button — only for uploaded photos */}
            {photo.isUploaded && (
              <button
                onClick={e => { e.stopPropagation(); onDelete(); }}
                title={isEs ? 'Eliminar foto' : 'Delete photo'}
                style={{
                  background: '#800000', color: '#FFF',
                  border: '2px outset #C04040',
                  fontFamily: F, fontSize: '9px',
                  padding: '2px 5px',
                  cursor: 'pointer',
                  lineHeight: 1,
                }}
              >
                🗑️
              </button>
            )}
          </div>
        )}
      </div>

      {/* Persistent caption — touch devices only */}
      {isTouch && label && (
        <div style={{
          background: 'rgba(0,0,0,0.6)',
          fontFamily: F, fontSize: '10px', color: '#FFF',
          textAlign: 'center', padding: '3px 4px',
          textShadow: '0 1px 2px rgba(0,0,0,1), 0 0 6px rgba(0,0,0,0.8)',
        }}>
          {label}
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────
export function TravelPage() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const { user } = useAuth();
  const isAdmin = !!user;

  // All photos (static hardcoded + uploaded) come from the DB, ordered by sortOrder.
  const { entries, reload: reloadGallery } = useTravelGallery();

  // Local ordered copy for optimistic drag-and-drop (all photos, not just uploaded)
  const [allOrder, setAllOrder] = useState<TravelGalleryEntry[]>([]);

  // Drag state
  const draggedIdxRef = useRef<number | null>(null);
  const [dragOverIdx,    setDragOverIdx]    = useState<number | null>(null);
  const [reorderError,   setReorderError]   = useState('');

  const [hoveredIdx,  setHoveredIdx]  = useState<number | null>(null);
  const [lightbox,    setLightbox]    = useState<number | null>(null);
  const [isTouch,     setIsTouch]     = useState(false);
  const [editingIdx,  setEditingIdx]  = useState<number | null>(null);
  const [deletingIdx, setDeletingIdx] = useState<number | null>(null);
  const [showUpload,  setShowUpload]  = useState(false);

  useEffect(() => {
    setIsTouch(window.matchMedia('(hover: none)').matches);
  }, []);

  // Sync local order from server data, but skip while a drag is in progress
  // so a background poll doesn't clobber the optimistic reorder state.
  useEffect(() => {
    if (draggedIdxRef.current === null) {
      setAllOrder(entries);
    }
  }, [entries]);

  // ── Drag handlers (all photos) ───────────────────────────────────────
  function handleDragStart(idx: number) {
    draggedIdxRef.current = idx;
  }

  function handleDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault();
    if (draggedIdxRef.current !== null && draggedIdxRef.current !== idx) {
      setDragOverIdx(idx);
    }
  }

  function handleDragLeave() {
    setDragOverIdx(null);
  }

  async function handleDrop(e: React.DragEvent, dropIdx: number) {
    e.preventDefault();
    setDragOverIdx(null);
    const fromIdx = draggedIdxRef.current;
    draggedIdxRef.current = null;
    if (fromIdx === null || fromIdx === dropIdx) return;

    // Optimistic reorder
    const reordered = [...allOrder];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(dropIdx, 0, moved);
    setAllOrder(reordered);

    // Persist all entries' new positions to server
    const order = reordered.map((entry, i) => ({ id: entry.id, sortOrder: i }));
    try {
      setReorderError('');
      const res = await fetch('/api/travel/gallery/reorder', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
    } catch (err) {
      // Roll back on failure
      setAllOrder(entries);
      setReorderError(err instanceof Error ? err.message : 'Reorder failed');
    }
  }

  function handleDragEnd() {
    draggedIdxRef.current = null;
    setDragOverIdx(null);
  }

  // ── Touch reorder: move one position up or down ──────────────────────
  async function handleTouchReorder(idx: number, direction: -1 | 1) {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= allOrder.length) return;

    // Optimistic update
    const reordered = [...allOrder];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    setAllOrder(reordered);

    // Persist to server
    const order = reordered.map((entry, i) => ({ id: entry.id, sortOrder: i }));
    try {
      setReorderError('');
      const res = await fetch('/api/travel/gallery/reorder', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
    } catch (err) {
      // Roll back on failure
      setAllOrder(entries);
      setReorderError(err instanceof Error ? err.message : 'Reorder failed');
    }
  }

  // All photos from DB, in current local order (all = static + uploaded)
  const allPhotos = allOrder.map(entryToPhoto);

  // Lightbox keyboard nav
  const lightboxRef = useRef(lightbox);
  lightboxRef.current = lightbox;
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (lightboxRef.current === null) return;
      if (e.key === 'ArrowLeft')  setLightbox(i => i !== null ? (i - 1 + allPhotos.length) % allPhotos.length : null);
      if (e.key === 'ArrowRight') setLightbox(i => i !== null ? (i + 1) % allPhotos.length : null);
      if (e.key === 'Escape')     setLightbox(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [allPhotos.length]);

  const heading    = isEs
    ? 'Lugares que inspiran mi forma de crear.'
    : 'Places that inspire the way I create.';
  const subheading = isEs
    ? 'Arquitectura, colores, texturas, museos y paisajes que siguen influyendo en mi trabajo.'
    : 'Architecture, colours, textures, museums and landscapes that continue to influence my work.';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

      {/* Address bar */}
      <div style={{
        background: '#D4D0C8',
        borderBottom: '2px solid #808080',
        padding: '3px 6px',
        display: 'flex', alignItems: 'center', gap: '4px',
        flexShrink: 0,
      }}>
        <span style={{ fontFamily: F, fontSize: '11px' }}>✨</span>
        <div style={{
          background: '#FFF', border: '2px inset #808080',
          padding: '1px 6px', flex: 1,
          fontFamily: F, fontSize: '11px', color: '#555',
        }}>
          {isEs
            ? 'http://www.inesboggione.com.ar/loves/inspiracion.html'
            : 'http://www.inesboggione.com.ar/loves/inspiration.html'}
        </div>

        {/* Add photo button (admin only) */}
        {isAdmin && (
          <button
            onClick={() => setShowUpload(true)}
            style={{
              background: '#80C080', border: '2px outset #A0E0A0',
              fontFamily: F, fontSize: '10px',
              cursor: 'pointer', padding: '1px 8px',
              color: '#102010', whiteSpace: 'nowrap',
            }}
          >
            ✈️ {isEs ? 'Agregar foto' : 'Add photo'}
          </button>
        )}

        {/* Admin mode badge */}
        {isAdmin && (
          <div style={{
            background: '#000080', color: '#FFF',
            fontFamily: F, fontSize: '9px',
            padding: '1px 6px',
            border: '1px solid #4040C0',
            whiteSpace: 'nowrap',
          }}>
            ✏️ {isEs ? 'modo edición' : 'edit mode'}
          </div>
        )}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', background: '#FAF7F2' }}>

        {/* Hero header */}
        <div style={{
          background: '#1A1410',
          color: '#F5ECD8',
          padding: '16px 18px 14px',
          borderBottom: '3px solid #8B6A40',
        }}>
          <div style={{
            fontFamily: SERIF, fontSize: '15px', fontWeight: 'bold',
            marginBottom: '7px', letterSpacing: '0.3px', lineHeight: 1.3,
          }}>
            {heading}
          </div>
          <div style={{ fontFamily: F, fontSize: '10px', color: '#C8A870', lineHeight: 1.6 }}>
            {subheading}
          </div>
        </div>

        {/* Masonry gallery */}
        <div style={{ padding: '10px 14px 18px' }}>
          <p style={{
            fontFamily: SERIF, fontSize: '11px', fontStyle: 'italic',
            color: '#888', margin: '0 0 12px', textAlign: 'center',
          }}>
            — {isEs ? 'un archivo visual de lugares que me inspiraron ✈️' : 'a visual archive of places that inspired me ✈️'} —
          </p>

          {/* Admin: reorder-hint and error banner */}
          {isAdmin && allPhotos.length > 0 && (
            <div style={{
              fontFamily: F, fontSize: '9px', color: '#666',
              textAlign: 'center', marginBottom: '6px',
              fontStyle: 'italic',
            }}>
              {isTouch
                ? (isEs ? '▲▼ Usá los botones para reordenar las fotos' : '▲▼ Use the buttons to reorder photos')
                : (isEs ? '⠿ Arrastrá las fotos para reordenar' : '⠿ Drag photos to reorder')}
            </div>
          )}

          {reorderError && (
            <div style={{
              background: '#FFE0E0', border: '1px solid #CC0000',
              fontFamily: F, fontSize: '10px', color: '#CC0000',
              padding: '4px 6px', marginBottom: '8px',
            }}>
              ⚠ {reorderError}
            </div>
          )}

          {/* Admin mode: single unified draggable grid (static + uploaded photos together) */}
          {isAdmin && allPhotos.length > 0 && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '6px',
              marginBottom: '6px',
            }}>
              {allPhotos.map((photo, i) => {
                const label = photoLabel(photo, isEs);
                const isDragOver = dragOverIdx === i;
                const isFirst = i === 0;
                const isLast  = i === allPhotos.length - 1;
                return (
                  <div
                    key={`all-${photo.id}`}
                    draggable={!isTouch}
                    onDragStart={!isTouch ? () => handleDragStart(i) : undefined}
                    onDragOver={!isTouch ? e => handleDragOver(e, i) : undefined}
                    onDragLeave={!isTouch ? handleDragLeave : undefined}
                    onDrop={!isTouch ? e => handleDrop(e, i) : undefined}
                    onDragEnd={!isTouch ? handleDragEnd : undefined}
                    style={{
                      cursor: isTouch ? 'default' : 'grab',
                      position: 'relative',
                      outline: isDragOver ? '2px dashed #000080' : undefined,
                      opacity: draggedIdxRef.current === i ? 0.5 : 1,
                      background: isDragOver ? '#E0E8FF' : undefined,
                    }}
                    onMouseEnter={!isTouch ? () => setHoveredIdx(i) : undefined}
                    onMouseLeave={!isTouch ? () => setHoveredIdx(null) : undefined}
                  >
                    {/* Drag handle (pointer devices) or Up/Down buttons (touch) */}
                    {isTouch ? (
                      <div style={{
                        position: 'absolute', top: '3px', left: '3px',
                        zIndex: 3, display: 'flex', flexDirection: 'column', gap: '2px',
                      }}>
                        <button
                          disabled={isFirst}
                          onClick={e => { e.stopPropagation(); handleTouchReorder(i, -1); }}
                          title={isEs ? 'Mover arriba' : 'Move up'}
                          style={{
                            background: isFirst ? 'rgba(160,160,160,0.85)' : 'rgba(0,0,128,0.9)',
                            color: '#FFF',
                            border: '2px outset #4040C0',
                            fontFamily: F, fontSize: '11px',
                            padding: '2px 6px', cursor: isFirst ? 'default' : 'pointer',
                            lineHeight: 1, display: 'block',
                          }}
                        >▲</button>
                        <button
                          disabled={isLast}
                          onClick={e => { e.stopPropagation(); handleTouchReorder(i, 1); }}
                          title={isEs ? 'Mover abajo' : 'Move down'}
                          style={{
                            background: isLast ? 'rgba(160,160,160,0.85)' : 'rgba(0,0,128,0.9)',
                            color: '#FFF',
                            border: '2px outset #4040C0',
                            fontFamily: F, fontSize: '11px',
                            padding: '2px 6px', cursor: isLast ? 'default' : 'pointer',
                            lineHeight: 1, display: 'block',
                          }}
                        >▼</button>
                      </div>
                    ) : (
                      <div style={{
                        position: 'absolute', top: '3px', left: '3px',
                        zIndex: 2, background: 'rgba(192,192,192,0.9)',
                        border: '1px outset #DFDFDF',
                        padding: '1px 4px',
                        fontSize: '10px', lineHeight: '12px',
                        cursor: 'grab', userSelect: 'none',
                        fontFamily: F, color: '#333',
                      }}>⠿</div>
                    )}

                    <div style={{ position: 'relative' }}>
                      {photo.src ? (
                        <img
                          src={photo.src}
                          alt={label}
                          draggable={false}
                          onClick={() => setLightbox(i)}
                          style={{
                            width: '100%', display: 'block',
                            border: '2px solid #808080', boxSizing: 'border-box',
                          }}
                        />
                      ) : (
                        <div
                          onClick={() => setLightbox(i)}
                          style={{
                            width: '100%', aspectRatio: photo.aspect,
                            background: photo.color,
                            border: '2px solid #808080', boxSizing: 'border-box',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                          }}
                        >
                          <span style={{ fontFamily: F, fontSize: '9px', color: 'rgba(255,255,255,0.5)' }}>📷</span>
                        </div>
                      )}

                      {/* Hover caption overlay (pointer only) */}
                      {!isTouch && label && hoveredIdx === i && (
                        <div style={{
                          position: 'absolute', bottom: 0, left: 0, right: 0,
                          background: 'rgba(0,0,0,0.6)',
                          fontFamily: F, fontSize: '10px', color: '#FFF',
                          textAlign: 'center', padding: '3px 4px',
                          pointerEvents: 'none',
                          textShadow: '0 1px 2px rgba(0,0,0,1), 0 0 6px rgba(0,0,0,0.8)',
                        }}>
                          {label}
                        </div>
                      )}

                      {/* Admin controls — hover on pointer, always on touch */}
                      {(isTouch || hoveredIdx === i) && (
                        <div style={{
                          position: 'absolute', top: '3px', right: '3px',
                          display: 'flex', gap: '2px', zIndex: 2,
                        }}>
                          <button
                            onClick={e => { e.stopPropagation(); setEditingIdx(i); }}
                            title={isEs ? 'Editar ubicación y fecha' : 'Edit location & date'}
                            style={{
                              background: '#000080', color: '#FFF',
                              border: '2px outset #4040C0',
                              fontFamily: F, fontSize: '9px',
                              padding: '2px 5px', cursor: 'pointer', lineHeight: 1,
                            }}
                          >✏️</button>
                          {/* Delete button only for uploaded (non-static) photos */}
                          {photo.isUploaded && (
                            <button
                              onClick={e => { e.stopPropagation(); setDeletingIdx(i); }}
                              title={isEs ? 'Eliminar foto' : 'Delete photo'}
                              style={{
                                background: '#800000', color: '#FFF',
                                border: '2px outset #C04040',
                                fontFamily: F, fontSize: '9px',
                                padding: '2px 5px', cursor: 'pointer', lineHeight: 1,
                              }}
                            >🗑️</button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Persistent caption — touch devices */}
                    {isTouch && label && (
                      <div style={{
                        background: 'rgba(0,0,0,0.6)',
                        fontFamily: F, fontSize: '10px', color: '#FFF',
                        textAlign: 'center', padding: '3px 4px',
                        textShadow: '0 1px 2px rgba(0,0,0,1), 0 0 6px rgba(0,0,0,0.8)',
                      }}>
                        {label}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Non-admin mode: masonry with all photos from DB */}
          {!isAdmin && (
            <div style={{ columnCount: 3, columnGap: '6px' }}>
              {allPhotos.map((photo, idx) => (
                <PhotoTile
                  key={`p-${photo.id}`}
                  photo={photo}
                  label={photoLabel(photo, isEs)}
                  isHovered={hoveredIdx === idx}
                  isTouch={isTouch}
                  isAdmin={false}
                  isEs={isEs}
                  onClick={() => setLightbox(idx)}
                  onEnter={() => setHoveredIdx(idx)}
                  onLeave={() => setHoveredIdx(null)}
                  onEdit={() => {}}
                  onDelete={() => {}}
                />
              ))}
            </div>
          )}

        </div>

      </div>

      {/* Lightbox */}
      {lightbox !== null && (() => {
        const photo = allPhotos[lightbox];
        const label = photoLabel(photo, isEs);
        const hasImg = !!photo.src;
        return (
          <div
            onClick={() => setLightbox(null)}
            style={{
              position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              zIndex: 9999,
            }}
          >
            <button
              onClick={e => { e.stopPropagation(); setLightbox(i => i !== null ? (i - 1 + allPhotos.length) % allPhotos.length : null); }}
              style={{
                position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)',
                fontFamily: F, fontSize: '18px', background: '#C0C0C0', border: '2px outset #DFDFDF',
                cursor: 'pointer', padding: '4px 10px', zIndex: 10000,
              }}
            >◀</button>

            {hasImg ? (
              <img
                src={photo.src}
                alt={label}
                onClick={e => e.stopPropagation()}
                style={{
                  maxHeight: '85vh', maxWidth: '80vw',
                  border: '3px solid #C0C0C0', boxShadow: '4px 4px 0 #000',
                }}
              />
            ) : (
              <div
                onClick={e => e.stopPropagation()}
                style={{
                  width: '340px', height: '260px',
                  background: photo.color,
                  border: '3px solid #C0C0C0', boxShadow: '4px 4px 0 #000',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <span style={{ fontFamily: F, fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>
                  {isEs ? '📷 foto próxima' : '📷 photo coming'}
                </span>
              </div>
            )}

            <button
              onClick={e => { e.stopPropagation(); setLightbox(i => i !== null ? (i + 1) % allPhotos.length : null); }}
              style={{
                position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)',
                fontFamily: F, fontSize: '18px', background: '#C0C0C0', border: '2px outset #DFDFDF',
                cursor: 'pointer', padding: '4px 10px', zIndex: 10000,
              }}
            >▶</button>

            <button
              onClick={() => setLightbox(null)}
              style={{
                position: 'absolute', top: '16px', right: '16px',
                fontFamily: F, fontSize: '11px', background: '#C0C0C0', border: '2px outset #DFDFDF',
                cursor: 'pointer', padding: '2px 8px', zIndex: 10000,
              }}
            >
              ✕ {isEs ? 'cerrar' : 'close'}
            </button>

            {label && (
              <span style={{
                position: 'absolute', bottom: '16px', left: '50%', transform: 'translateX(-50%)',
                fontFamily: SERIF, fontSize: '12px', fontStyle: 'italic', color: '#DDD',
                whiteSpace: 'nowrap',
              }}>
                {label}
              </span>
            )}
          </div>
        );
      })()}

      {/* Caption edit modal (all photos — all are now DB rows so always use uploadedId) */}
      {editingIdx !== null && allPhotos[editingIdx] && (
        <TravelCaptionEditModal
          isEs={isEs}
          photo={allPhotos[editingIdx]}
          onClose={() => setEditingIdx(null)}
          onSuccess={reloadGallery}
          uploadedId={allPhotos[editingIdx].id}
        />
      )}

      {/* Delete confirmation (uploaded photos only) */}
      {deletingIdx !== null && allPhotos[deletingIdx]?.isUploaded && (
        <TravelDeleteDialog
          isEs={isEs}
          photo={allPhotos[deletingIdx]}
          onClose={() => setDeletingIdx(null)}
          onSuccess={reloadGallery}
        />
      )}

      {/* Upload modal */}
      {showUpload && (
        <TravelUploadModal
          isEs={isEs}
          onClose={() => setShowUpload(false)}
          onSuccess={reloadGallery}
        />
      )}

    </div>
  );
}
