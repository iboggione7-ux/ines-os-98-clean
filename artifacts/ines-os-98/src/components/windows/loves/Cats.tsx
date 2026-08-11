import { useLanguage } from '@/context/LanguageContext';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@workspace/replit-auth-web';
import { useUpload } from '@workspace/object-storage-web';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

const ANIMS = `
@keyframes pawWalk { 0%{opacity:0;transform:translateX(-20px)} 20%{opacity:1} 80%{opacity:1} 100%{opacity:0;transform:translateX(calc(100vw + 40px))} }
@keyframes catBounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-5px)} }
`;

function PawTrail() {
  const paws = ['🐾', '🐾', '🐾', '🐾', '🐾', '🐾'];
  return (
    <div style={{ position: 'relative', height: '28px', overflow: 'hidden', marginBottom: '8px' }}>
      {paws.map((p, i) => (
        <span key={i} style={{
          position: 'absolute',
          left: `${i * 52}px`,
          top: i % 2 === 0 ? '2px' : '12px',
          fontSize: '16px',
          animation: `pawWalk 6s linear ${i * 0.5}s infinite`,
          opacity: 0,
          transform: i % 2 === 1 ? 'scaleX(-1)' : undefined,
        }}>{p}</span>
      ))}
    </div>
  );
}

type CatPhoto = {
  id: number;
  src: string;
  caption: string;
  captionEn?: string | null;
  date?: string | null;
  dateEn?: string | null;
  sortOrder?: number;
};

function useCatSittingPhotos(): { photos: CatPhoto[]; reload: () => void } {
  const [photos, setPhotos] = useState<CatPhoto[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    fetch('/api/cats/gallery', { credentials: 'include' })
      .then(r => r.json())
      .then((data: CatPhoto[]) => setPhotos(data))
      .catch(() => setPhotos([]));
  }, [tick]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { photos, reload };
}

function photoLabel(photo: CatPhoto, isEs: boolean): string {
  const name = (!isEs && photo.captionEn) ? photo.captionEn : photo.caption;
  const date = (!isEs && photo.dateEn) ? photo.dateEn : photo.date;
  if (name && date) return `${name} · ${date}`;
  return name ?? '';
}

// ── Win98 field component ──────────────────────────────────────────────
function Win98Input({
  label, value, onChange, placeholder, required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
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

// ── Admin edit modal (edit dates / captions of existing entries) ────────
function AdminEditModal({
  isEs,
  photo,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  photo: CatPhoto;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [caption, setCaption] = useState(photo.caption ?? '');
  const [captionEn, setCaptionEn] = useState(photo.captionEn ?? '');
  const [date, setDate] = useState(photo.date ?? '');
  const [dateEn, setDateEn] = useState(photo.dateEn ?? '');
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSave() {
    if (!caption.trim()) return;
    setStatus('saving');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/cats/gallery/${photo.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caption: caption.trim(),
          captionEn: captionEn.trim() || null,
          date: date.trim() || null,
          dateEn: dateEn.trim() || null,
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

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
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
          <span>✏️ {isEs ? 'Editar entrada' : 'Edit entry'}</span>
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
          <Win98Input
            label={isEs ? 'Nombre (español)' : 'Name (Spanish)'}
            value={caption}
            onChange={setCaption}
            required
          />
          <Win98Input
            label={isEs ? 'Nombre (inglés, opcional)' : 'Name (English, optional)'}
            value={captionEn}
            onChange={setCaptionEn}
            placeholder={isEs ? 'opcional' : 'optional'}
          />
          <Win98Input
            label={isEs ? 'Fecha (español, opcional)' : 'Date (Spanish, optional)'}
            value={date}
            onChange={setDate}
            placeholder="Marzo 2026"
          />
          <Win98Input
            label={isEs ? 'Fecha (inglés, opcional)' : 'Date (English, optional)'}
            value={dateEn}
            onChange={setDateEn}
            placeholder="March 2026"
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
              disabled={busy || !caption.trim()}
              style={{
                fontFamily: F, fontSize: '11px',
                background: busy || !caption.trim() ? '#A0A0A0' : '#80C080',
                border: '2px outset #DFDFDF',
                cursor: busy || !caption.trim() ? 'default' : 'pointer',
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

// ── Admin delete confirmation dialog ──────────────────────────────────
function AdminDeleteConfirmDialog({
  isEs,
  photo,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  photo: CatPhoto;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [status, setStatus] = useState<'idle' | 'deleting' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleDelete() {
    setStatus('deleting');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/cats/gallery/${photo.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok && res.status !== 204) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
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
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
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
                ? <>¿Eliminar <strong>{photo.caption}</strong>? Esta acción no se puede deshacer.</>
                : <>Delete <strong>{photo.caption}</strong>? This action cannot be undone.</>}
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

// ── Admin upload modal ─────────────────────────────────────────────────
function AdminUploadModal({
  isEs,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [caption, setCaption] = useState('');
  const [captionEn, setCaptionEn] = useState('');
  const [date, setDate] = useState('');
  const [dateEn, setDateEn] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { uploadFile, isUploading } = useUpload({
    onError: (err: Error) => {
      setErrorMsg(err.message);
      setStatus('error');
    },
  });

  function handleFileSelect(f: File) {
    setFile(f);
    const url = URL.createObjectURL(f);
    setPreview(url);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f && f.type.startsWith('image/')) handleFileSelect(f);
  }

  async function handleSubmit() {
    if (!file || !caption.trim()) return;
    setStatus('uploading');
    setErrorMsg('');

    try {
      // First check if admin is configured (503 = not set up yet)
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
      // Store the raw object path; gallery API will proxy it publicly via /api/cats/gallery/photo/:id
      const src = uploadResult.objectPath;

      const res = await fetch('/api/cats/gallery', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          src,
          caption: caption.trim(),
          captionEn: captionEn.trim() || undefined,
          date: date.trim() || undefined,
          dateEn: dateEn.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `HTTP ${res.status}`);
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
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 10000,
      }}
    >
      {/* Win98 dialog */}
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
          <span>📷 {isEs ? 'Agregar Foto' : 'Add Photo'}</span>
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
                <span style={{ fontSize: '24px' }}>🐾</span>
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
            label={isEs ? 'Nombre (español)' : 'Name (Spanish)'}
            value={caption}
            onChange={setCaption}
            placeholder="Luna"
            required
          />
          <Win98Input
            label={isEs ? 'Nombre (inglés, opcional)' : 'Name (English, optional)'}
            value={captionEn}
            onChange={setCaptionEn}
            placeholder="Luna"
          />
          <Win98Input
            label={isEs ? 'Fecha (español, opcional)' : 'Date (Spanish, optional)'}
            value={date}
            onChange={setDate}
            placeholder="Marzo 2026"
          />
          <Win98Input
            label={isEs ? 'Fecha (inglés, opcional)' : 'Date (English, optional)'}
            value={dateEn}
            onChange={setDateEn}
            placeholder="March 2026"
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

          {/* Buttons */}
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
              disabled={busy || !file || !caption.trim()}
              style={{
                fontFamily: F, fontSize: '11px',
                background: busy || !file || !caption.trim() ? '#A0A0A0' : '#80C080',
                border: '2px outset #DFDFDF',
                cursor: busy || !file || !caption.trim() ? 'default' : 'pointer',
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

// ── Gallery view ───────────────────────────────────────────────────────
function CatSittingGallery({
  isEs,
  onBack,
  isAdmin,
}: {
  isEs: boolean;
  onBack: () => void;
  isAdmin: boolean;
}) {
  const { photos: fetchedPhotos, reload } = useCatSittingPhotos();
  // Local ordered copy for optimistic drag-and-drop
  const [photos, setPhotos] = useState<CatPhoto[]>([]);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [editPhoto, setEditPhoto] = useState<CatPhoto | null>(null);
  const [deletePhoto, setDeletePhoto] = useState<CatPhoto | null>(null);
  const [isTouch, setIsTouch] = useState(false);

  // Drag state
  const draggedIdxRef = useRef<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [reorderError, setReorderError] = useState('');

  useEffect(() => {
    setIsTouch(window.matchMedia('(hover: none)').matches);
  }, []);

  // Sync local photos when server data changes
  useEffect(() => {
    setPhotos(fetchedPhotos);
  }, [fetchedPhotos]);

  const prev = () => setLightbox(i => i !== null ? (i - 1 + photos.length) % photos.length : null);
  const next = () => setLightbox(i => i !== null ? (i + 1) % photos.length : null);

  // ── Drag handlers ─────────────────────────────────────────────────────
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
    const reordered = [...photos];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(dropIdx, 0, moved);
    setPhotos(reordered);

    // Persist to server
    const order = reordered.map((p, i) => ({ id: p.id, sortOrder: i }));
    try {
      setReorderError('');
      const res = await fetch('/api/cats/gallery/reorder', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
      }
    } catch (err) {
      // Roll back on failure
      setPhotos(fetchedPhotos);
      setReorderError(err instanceof Error ? err.message : 'Reorder failed');
    }
  }

  function handleDragEnd() {
    draggedIdxRef.current = null;
    setDragOverIdx(null);
  }

  return (
    <div style={{ padding: '10px 14px 18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
        <button onClick={onBack} style={{
          fontFamily: F, fontSize: '10px', background: 'none', border: 'none',
          cursor: 'pointer', color: '#000080', textDecoration: 'underline',
          padding: 0,
        }}>← {isEs ? 'Volver' : 'Back'}</button>

        {isAdmin && (
          <button
            onClick={() => setShowAdmin(true)}
            style={{
              fontFamily: F, fontSize: '10px',
              background: '#80C080', border: '2px outset #A0E0A0',
              cursor: 'pointer', padding: '2px 8px', color: '#102010',
            }}
          >
            📷 {isEs ? 'Agregar foto' : 'Add photo'}
          </button>
        )}
      </div>

      {isAdmin && (
        <div style={{
          fontFamily: F, fontSize: '9px', color: '#666',
          textAlign: 'center', marginBottom: '6px',
          fontStyle: 'italic',
        }}>
          {isEs ? '⠿ Arrastrá las fotos para reordenar' : '⠿ Drag photos to reorder'}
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

      <p style={{
        fontFamily: SERIF, fontSize: '11px', fontStyle: 'italic',
        color: '#888', margin: '0 0 12px', textAlign: 'center',
      }}>
        — {isEs ? 'los gatos que cuidé 🐾' : 'cats I\'ve cared for 🐾'} —
      </p>

      {photos.length === 0 ? (
        <div style={{
          border: '2px inset #808080', background: '#F8F8F8',
          padding: '24px', textAlign: 'center',
        }}>
          <span style={{ fontSize: '32px', display: 'block', marginBottom: '8px' }}>📷</span>
          <p style={{ fontFamily: F, fontSize: '11px', color: '#888', margin: 0 }}>
            {isEs ? 'Próximamente — fotos de mis visitas.' : 'Coming soon — photos from my visits.'}
          </p>
        </div>
      ) : (
        <>
          {/* Admin: grid layout for predictable drag targets; non-admin: masonry columns */}
          {isAdmin ? (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '6px',
            }}>
              {photos.map((photo, i) => {
                const label = photoLabel(photo, isEs);
                const isDragOver = dragOverIdx === i;
                return (
                  <div
                    key={photo.id}
                    draggable
                    onDragStart={() => handleDragStart(i)}
                    onDragOver={e => handleDragOver(e, i)}
                    onDragLeave={handleDragLeave}
                    onDrop={e => handleDrop(e, i)}
                    onDragEnd={handleDragEnd}
                    style={{
                      cursor: 'grab',
                      position: 'relative',
                      outline: isDragOver ? '2px dashed #000080' : undefined,
                      opacity: draggedIdxRef.current === i ? 0.5 : 1,
                      background: isDragOver ? '#E0E8FF' : undefined,
                    }}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    {/* Drag handle */}
                    <div style={{
                      position: 'absolute', top: '3px', left: '3px',
                      zIndex: 2, background: 'rgba(192,192,192,0.9)',
                      border: '1px outset #DFDFDF',
                      padding: '1px 4px',
                      fontSize: '10px', lineHeight: '12px',
                      cursor: 'grab', userSelect: 'none',
                      fontFamily: F,
                      color: '#333',
                    }}>⠿</div>

                    <div style={{ position: 'relative' }}>
                      <img
                        src={photo.src}
                        alt={label}
                        style={{
                          width: '100%', display: 'block',
                          border: '2px solid #808080', boxSizing: 'border-box',
                        }}
                        // Prevent image drag interfering with tile drag
                        draggable={false}
                        onClick={() => setLightbox(i)}
                      />
                      {/* Hover overlay */}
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
                      {hoveredIdx === i && (
                        <div style={{ position: 'absolute', top: '3px', right: '3px', display: 'flex', gap: '2px', zIndex: 1 }}>
                          <button
                            onClick={e => { e.stopPropagation(); setEditPhoto(photo); }}
                            title={isEs ? 'Editar' : 'Edit'}
                            style={{
                              fontFamily: F, fontSize: '9px',
                              background: '#C0C0C0', border: '2px outset #DFDFDF',
                              cursor: 'pointer', padding: '1px 5px',
                              lineHeight: '14px',
                            }}
                          >✏️</button>
                          <button
                            onClick={e => { e.stopPropagation(); setDeletePhoto(photo); }}
                            title={isEs ? 'Eliminar' : 'Delete'}
                            style={{
                              fontFamily: F, fontSize: '9px',
                              background: '#E08080', border: '2px outset #DFDFDF',
                              cursor: 'pointer', padding: '1px 5px',
                              lineHeight: '14px',
                            }}
                          >🗑️</button>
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
              })}
            </div>
          ) : (
            <div style={{ columnCount: 3, columnGap: '6px' }}>
              {photos.map((photo, i) => {
                const label = photoLabel(photo, isEs);
                return (
                  <div key={photo.id}
                    style={{ breakInside: 'avoid', marginBottom: '6px', cursor: 'pointer', position: 'relative' }}
                    onClick={() => setLightbox(i)}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    <div style={{ position: 'relative' }}>
                      <img src={photo.src} alt={label} style={{
                        width: '100%', display: 'block',
                        border: '2px solid #808080', boxSizing: 'border-box',
                      }} />
                      {/* Hover overlay — pointer devices only */}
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
              })}
            </div>
          )}
          <p style={{
            fontFamily: SERIF, fontSize: '11px', fontStyle: 'italic',
            color: '#888', textAlign: 'center', margin: '10px 0 0',
          }}>{isEs ? 'y más…' : 'and more…'}</p>
        </>
      )}

      {/* Lightbox */}
      {lightbox !== null && (
        <div onClick={() => setLightbox(null)} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999,
        }}>
          <button onClick={e => { e.stopPropagation(); prev(); }} style={{
            position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)',
            fontFamily: F, fontSize: '18px', background: '#C0C0C0', border: '2px outset #DFDFDF',
            cursor: 'pointer', padding: '4px 10px', zIndex: 10000,
          }}>◀</button>
          <img src={photos[lightbox].src} alt="" onClick={e => e.stopPropagation()} style={{
            maxHeight: '85vh', maxWidth: '80vw', border: '3px solid #C0C0C0',
            boxShadow: '4px 4px 0 #000',
          }} />
          <button onClick={e => { e.stopPropagation(); next(); }} style={{
            position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)',
            fontFamily: F, fontSize: '18px', background: '#C0C0C0', border: '2px outset #DFDFDF',
            cursor: 'pointer', padding: '4px 10px', zIndex: 10000,
          }}>▶</button>
          <button onClick={() => setLightbox(null)} style={{
            position: 'absolute', top: '16px', right: '16px',
            fontFamily: F, fontSize: '11px', background: '#C0C0C0', border: '2px outset #DFDFDF',
            cursor: 'pointer', padding: '2px 8px', zIndex: 10000,
          }}>✕ {isEs ? 'cerrar' : 'close'}</button>
          {photoLabel(photos[lightbox], isEs) && (
            <span style={{
              position: 'absolute', bottom: '16px', left: '50%', transform: 'translateX(-50%)',
              fontFamily: SERIF, fontSize: '12px', fontStyle: 'italic', color: '#DDD',
              whiteSpace: 'nowrap',
            }}>{photoLabel(photos[lightbox], isEs)}</span>
          )}
        </div>
      )}

      {/* Admin upload modal */}
      {showAdmin && (
        <AdminUploadModal
          isEs={isEs}
          onClose={() => setShowAdmin(false)}
          onSuccess={() => { reload(); setShowAdmin(false); }}
        />
      )}

      {/* Admin edit modal */}
      {editPhoto && (
        <AdminEditModal
          isEs={isEs}
          photo={editPhoto}
          onClose={() => setEditPhoto(null)}
          onSuccess={() => { reload(); setEditPhoto(null); }}
        />
      )}

      {/* Admin delete confirmation dialog */}
      {deletePhoto && (
        <AdminDeleteConfirmDialog
          isEs={isEs}
          photo={deletePhoto}
          onClose={() => setDeletePhoto(null)}
          onSuccess={() => { reload(); setDeletePhoto(null); }}
        />
      )}
    </div>
  );
}

/**
 * MY CATS
 * Replace photo paths below when ready. Leave as '' to show the emoji placeholder.
 */
const MY_CATS = [
  { name: 'Yuyita', photo: '/cats/yuyita.jpg', bg: '#FFE4EE', border: '#E8A0BC', shadow: '#D080A0' },
  { name: 'Yogi',   photo: '/cats/yogi.jpg',   bg: '#DFF0FF', border: '#90C4EE', shadow: '#70A8D8' },
  { name: 'Morgan', photo: '/cats/morgan.jpg', bg: '#FFE8E4', border: '#EEA098', shadow: '#D87870' },
];

export function CatsPage() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const [showGallery, setShowGallery] = useState(false);
  const [catPhoto, setCatPhoto] = useState<{ name: string; photo: string; bg: string } | null>(null);
  const { isAuthenticated, login } = useAuth();

  useEffect(() => {
    if (!document.getElementById('love-cats-anims')) {
      const s = document.createElement('style');
      s.id = 'love-cats-anims';
      s.textContent = ANIMS;
      document.head.appendChild(s);
    }
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#D4D0C8', overflow: 'hidden' }}>
      <div style={{ background: '#D4D0C8', borderBottom: '2px solid #808080', padding: '3px 6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
        <span style={{ fontFamily: F, fontSize: '11px' }}>📍</span>
        <div style={{ background: '#FFF', border: '2px inset #808080', padding: '1px 6px', flex: 1, fontFamily: F, fontSize: '11px', color: '#555' }}>
          http://www.inesboggione.com.ar/loves/cats.html
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', background: '#FAFFF8' }}>
        <div style={{
          background: 'linear-gradient(90deg, #80C080, #60A860, #80C080)',
          color: '#FFF', textAlign: 'center', padding: '10px 12px 8px',
          fontFamily: SERIF, fontSize: '14px', fontWeight: 'bold', letterSpacing: '2px',
          borderBottom: '2px solid #408040',
        }}>
          🐱 {isEs ? 'Mundo Felino' : 'Cat World'} 🐾
        </div>

        <div style={{ padding: '12px 18px 24px' }}>
          <PawTrail />

          {/* ── My Little Family ── */}
          <h2 style={{ fontFamily: SERIF, fontSize: '15px', color: '#204020', margin: '0 0 4px' }}>
            {isEs ? 'Mi Pequeña Familia ❤️' : 'My Little Family ❤️'}
          </h2>
          <p style={{ fontFamily: F, fontSize: '10px', color: '#607060', margin: '0 0 10px', fontStyle: 'italic' }}>
            {isEs ? 'Hacé clic para conocerlos.' : 'Click the button to meet them.'}
          </p>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
            {MY_CATS.map((cat) => (
              <button
                key={cat.name}
                onClick={() => setCatPhoto(cat)}
                title={cat.name}
                style={{
                  flex: 1,
                  background: cat.bg,
                  border: `2px outset ${cat.border}`,
                  boxShadow: `2px 2px 0 ${cat.shadow}`,
                  fontFamily: F,
                  fontSize: '11px',
                  fontWeight: 'bold',
                  color: '#3A2030',
                  padding: '4px 0',
                  cursor: 'pointer',
                  animation: 'catBounce 3s ease-in-out infinite',
                  letterSpacing: '0.02em',
                }}
                onMouseEnter={e => (e.currentTarget.style.border = `2px inset ${cat.border}`)}
                onMouseLeave={e => (e.currentTarget.style.border = `2px outset ${cat.border}`)}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* ── Patrulla Felina ── */}
          <div style={{
            border: '3px double #60A060',
            background: '#F0FFF0',
            padding: '10px 14px',
            marginBottom: '14px',
          }}>
            <h3 style={{ fontFamily: SERIF, fontSize: '14px', color: '#204020', margin: '0 0 6px', fontWeight: 'bold' }}>
              🛡️ {isEs ? 'Patrulla Felina' : 'Cat Patrol'}
            </h3>
            <p style={{ fontFamily: SERIF, fontSize: '12px', lineHeight: 1.7, color: '#1A1A1A', margin: 0 }}>
              {isEs
                ? 'Soy parte de Patrulla Felina Córdoba, una red comunitaria de rescate y cuidado de gatos. Rescatamos, damos tránsito, castramos, vacunamos y ayudamos a encontrar hogares amorosos para gatitos y gatos adultos.'
                : "I'm part of Patrulla Felina Córdoba, a community cat rescue and care network. We rescue, foster, neuter, vaccinate and help find loving homes for kittens and adult cats."}
            </p>
          </div>

          {/* ── Cat Sitting ── */}
          {showGallery ? (
            <CatSittingGallery
              isEs={isEs}
              onBack={() => setShowGallery(false)}
              isAdmin={isAuthenticated}
            />
          ) : (
            <div style={{
              border: '2px solid #A0C8A0',
              background: '#F4FFF4',
              padding: '10px 14px',
              marginBottom: '14px',
            }}>
              <h3 style={{ fontFamily: SERIF, fontSize: '14px', color: '#204020', margin: '0 0 6px', fontWeight: 'bold' }}>
                🏡 Cat Sitting
              </h3>
              <p style={{ fontFamily: SERIF, fontSize: '12px', lineHeight: 1.7, color: '#1A1A1A', margin: '0 0 10px' }}>
                {isEs
                  ? 'Ofrezco visitas de cat sitting para que tu gato pueda quedarse seguro, tranquilo y feliz en casa mientras vos no estás. Actualizaciones diarias, fotos y mucho amor incluidos.'
                  : "I offer cat sitting visits so your cat can stay safe, relaxed and happy at home while you're away. Daily updates, photos and lots of love included."}
              </p>
              <button
                onClick={() => setShowGallery(true)}
                style={{
                  background: '#80C080', border: '2px outset #A0E0A0',
                  fontFamily: F, fontSize: '11px', padding: '3px 10px', cursor: 'pointer',
                  color: '#102010',
                }}
              >
                📷 {isEs ? 'Gatos que Cuidé' : 'Cats I\'ve Cared For'}
              </button>
            </div>
          )}

          {/* ── Admin login (subtle, bottom of page) ── */}
          <div style={{ textAlign: 'right', marginTop: '8px' }}>
            {!isAuthenticated ? (
              <button
                onClick={login}
                style={{
                  fontFamily: F, fontSize: '9px', color: '#AAA',
                  background: 'none', border: 'none', cursor: 'pointer',
                  textDecoration: 'none', padding: 0,
                }}
                title={isEs ? 'Acceso admin' : 'Admin access'}
              >
                🔑
              </button>
            ) : (
              <span style={{ fontFamily: F, fontSize: '9px', color: '#888' }}>
                ✓ admin
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Cat photo lightbox ── */}
      {catPhoto && (
        <div
          onClick={() => setCatPhoto(null)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <button onClick={() => setCatPhoto(null)} style={{
            position: 'absolute', top: '16px', right: '16px',
            fontFamily: F, fontSize: '11px', background: '#C0C0C0', border: '2px outset #DFDFDF',
            cursor: 'pointer', padding: '2px 8px', zIndex: 10000,
          }}>✕ {isEs ? 'cerrar' : 'close'}</button>

          {catPhoto.photo ? (
            <img
              src={catPhoto.photo}
              alt={catPhoto.name}
              onClick={e => e.stopPropagation()}
              style={{
                maxHeight: '80vh', maxWidth: '80vw',
                border: '3px solid #C0C0C0', boxShadow: '4px 4px 0 #000',
              }}
            />
          ) : (
            <div onClick={e => e.stopPropagation()} style={{
              background: '#F4FFF4', border: '3px solid #C0C0C0',
              padding: '40px 60px', textAlign: 'center', boxShadow: '4px 4px 0 #000',
            }}>
              <div style={{ fontSize: '40px', marginBottom: '12px' }}>🐱</div>
              <div style={{ fontFamily: SERIF, fontSize: '16px', color: '#204020', fontWeight: 'bold' }}>{catPhoto.name}</div>
              <div style={{ fontFamily: F, fontSize: '10px', color: '#888', marginTop: '8px' }}>
                {isEs ? 'foto próximamente' : 'photo coming soon'}
              </div>
            </div>
          )}

          <div style={{ fontFamily: SERIF, fontSize: '13px', color: '#DDD', marginTop: '12px' }}>
            {catPhoto.name}
          </div>
        </div>
      )}
    </div>
  );
}
