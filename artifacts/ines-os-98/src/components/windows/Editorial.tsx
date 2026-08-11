import { useLanguage } from '@/context/LanguageContext';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@workspace/replit-auth-web';
import { useUpload } from '@workspace/object-storage-web';
import sosteneData from '@/data/sostene-la-mirada.json';
import butterflyData from '@/data/butterfly-top.json';
import heartsData from '@/data/hearts-vest.json';
import reverdeserData from '@/data/reverdeser.json';
import morfologiaData from '@/data/morfologia.json';
import corsetData from '@/data/corset.json';
import trabajoTangoData from '@/data/trabajo-tango.json';
import jhopeData from '@/data/jhope.json';
import kidsPajamaData from '@/data/kids-pajama.json';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

/* ─── Data ─────────────────────────────────────────────────────────────── */

type Credit = {
  labelEs: string;
  labelEn: string;
  value?: string;
  valueEs?: string;
  valueEn?: string;
  /** When true, the displayed value is derived from the project's typeEs/typeEn fields. */
  useProjectType?: boolean;
};

type EditorialData = {
  id: string;
  emoji: string;
  year: number | string;
  yearEn?: string;
  nameEs: string;
  nameEn: string;
  typeEs: string;
  typeEn: string;
  descEs: string;
  descEn: string;
  heroImage: string;
  heroPosition?: string;
  gallery: { src: string; captionEs: string; captionEn: string }[];
  credits: Credit[];
};

type EditorialCaptionOverride = {
  id: number;
  projectId?: string;
  src: string;
  captionEs: string | null;
  captionEn: string | null;
};

// All project data lives in src/data/ — edit the JSON files to update captions, descriptions, and credits.
const EDITORIALS: EditorialData[] = [
  sosteneData as EditorialData,
  butterflyData as EditorialData,
  heartsData as EditorialData,
  reverdeserData as EditorialData,
  morfologiaData as EditorialData,
  corsetData as EditorialData,
  trabajoTangoData as EditorialData,
  jhopeData as EditorialData,
  kidsPajamaData as EditorialData,
];

/* ─── Generic editorial caption overrides hook ──────────────────────────── */

/** Fetches caption overrides for all editorials in parallel. */
function useAllEditorialCaptions(): {
  captions: Record<string, Map<string, EditorialCaptionOverride>>;
  reload: (projectId?: string) => void;
} {
  const [captions, setCaptions] = useState<Record<string, Map<string, EditorialCaptionOverride>>>({});
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ids = EDITORIALS.map(e => e.id);
    Promise.all(
      ids.map(id =>
        fetch(`/api/editorial/${id}/captions`, { credentials: 'include' })
          .then(r => r.ok ? r.json() : [])
          .catch(() => [])
          .then((data: EditorialCaptionOverride[]) => {
            const map = new Map<string, EditorialCaptionOverride>();
            data.forEach(o => map.set(o.src, o));
            return { id, map };
          })
      )
    ).then(results => {
      const record: Record<string, Map<string, EditorialCaptionOverride>> = {};
      results.forEach(({ id, map }) => { record[id] = map; });
      setCaptions(record);
    });
  }, [tick]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { captions, reload };
}

/* ─── Editorial metadata overrides hook ────────────────────────────────── */

type EditorialMetaOverride = {
  nameEs?: string | null;
  nameEn?: string | null;
  typeEs?: string | null;
  typeEn?: string | null;
  year?: string | null;
  descEs?: string | null;
  descEn?: string | null;
};

/** Fetches metadata overrides for all editorials in parallel. */
function useAllEditorialMeta(): {
  metas: Record<string, EditorialMetaOverride>;
  reload: (projectId?: string) => void;
} {
  const [metas, setMetas] = useState<Record<string, EditorialMetaOverride>>({});
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ids = EDITORIALS.map(e => e.id);
    Promise.all(
      ids.map(id =>
        fetch(`/api/editorial/${id}/meta`, { credentials: 'include' })
          .then(r => r.ok ? r.json() : {})
          .catch(() => ({}))
          .then((data: EditorialMetaOverride) => ({ id, data }))
      )
    ).then(results => {
      const map: Record<string, EditorialMetaOverride> = {};
      results.forEach(({ id, data }) => { map[id] = data; });
      setMetas(map);
    });
  }, [tick]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { metas, reload };
}

/* ─── Editorial uploaded gallery hook ───────────────────────────────────── */

type EditorialGalleryEntry = {
  id: number;
  projectId: string;
  src: string;
  captionEs: string | null;
  captionEn: string | null;
  sortOrder: number;
  createdAt: string | null;
};

/** Fetches admin-uploaded photos for a specific editorial project. */
function useEditorialGallery(projectId: string): {
  entries: EditorialGalleryEntry[];
  reload: () => void;
} {
  const [entries, setEntries] = useState<EditorialGalleryEntry[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    fetch(`/api/editorial/${projectId}/gallery`, { credentials: 'include' })
      .then(r => r.ok ? r.json() : [])
      .catch(() => [])
      .then((data: EditorialGalleryEntry[]) => setEntries(data));
  }, [projectId, tick]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { entries, reload };
}

/* ─── Editorial hidden photos hook ─────────────────────────────────────── */

/** Fetches the set of JSON-photo srcs that are hidden per project, for all editorials. */
function useAllEditorialHidden(): {
  hidden: Record<string, Set<string>>;
  reload: (projectId?: string) => void;
} {
  const [hidden, setHidden] = useState<Record<string, Set<string>>>({});
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ids = EDITORIALS.map(e => e.id);
    Promise.all(
      ids.map(id =>
        fetch(`/api/editorial/${id}/gallery/hidden`, { credentials: 'include' })
          .then(r => r.ok ? r.json() : [])
          .catch(() => [])
          .then((srcs: string[]) => ({ id, srcs }))
      )
    ).then(results => {
      const map: Record<string, Set<string>> = {};
      results.forEach(({ id, srcs }) => { map[id] = new Set(srcs); });
      setHidden(map);
    });
  }, [tick]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { hidden, reload };
}

/* ─── Editorial credits overrides hook ──────────────────────────────────── */

/** Maps labelEn → override value string (null = cleared). */
type CreditsOverride = Record<string, string | null>;

/** Fetches credits overrides for all editorials in parallel. */
function useAllEditorialCredits(): {
  credits: Record<string, CreditsOverride>;
  reload: (projectId?: string) => void;
} {
  const [credits, setCredits] = useState<Record<string, CreditsOverride>>({});
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ids = EDITORIALS.map(e => e.id);
    Promise.all(
      ids.map(id =>
        fetch(`/api/editorial/${id}/credits`, { credentials: 'include' })
          .then(r => r.ok ? r.json() : {})
          .catch(() => ({}))
          .then((data: CreditsOverride) => ({ id, data }))
      )
    ).then(results => {
      const map: Record<string, CreditsOverride> = {};
      results.forEach(({ id, data }) => { map[id] = data; });
      setCredits(map);
    });
  }, [tick]);

  const reload = useCallback(() => setTick(t => t + 1), []);
  return { credits, reload };
}

/* ─── Editorial Gallery Upload Modal ────────────────────────────────────── */

function EditorialAddPhotoModal({
  isEs,
  projectId,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  projectId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [captionEs, setCaptionEs] = useState('');
  const [captionEn, setCaptionEn] = useState('');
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

  async function handleSubmit() {
    if (!file) return;
    setStatus('uploading');
    setErrorMsg('');

    try {
      const uploadResult = await uploadFile(file);
      if (!uploadResult) {
        setStatus('error');
        setErrorMsg(isEs ? 'La subida falló. Intentá de nuevo.' : 'Upload failed — please try again.');
        return;
      }

      setStatus('saving');
      const res = await fetch(`/api/editorial/${projectId}/gallery`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          src: uploadResult.objectPath,
          captionEs: captionEs.trim() || undefined,
          captionEn: captionEn.trim() || undefined,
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
          width: '340px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', flexShrink: 0,
        }}>
          <span>📷 {isEs ? 'Agregar foto a la galería' : 'Add photo to gallery'}</span>
          <button
            onClick={onClose}
            style={{
              background: '#C0C0C0', border: '2px outset #DFDFDF',
              fontFamily: F, fontSize: '10px', padding: '0 4px',
              cursor: 'pointer', lineHeight: '14px',
            }}
          >✕</button>
        </div>

        <div style={{ padding: '10px 12px', overflowY: 'auto' }}>
          {/* Drop zone */}
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => !busy && fileInputRef.current?.click()}
            style={{
              border: dragOver ? '2px dashed #000080' : '2px dashed #808080',
              background: dragOver ? '#E0E8F8' : (preview ? '#000' : '#E8E4DE'),
              minHeight: '120px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: busy ? 'default' : 'pointer',
              marginBottom: '10px',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {preview ? (
              <img
                src={preview}
                alt=""
                style={{ maxWidth: '100%', maxHeight: '160px', objectFit: 'contain', display: 'block' }}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: '10px' }}>
                <div style={{ fontSize: '24px', marginBottom: '6px' }}>📁</div>
                <div style={{ fontFamily: F, fontSize: '10px', color: '#555' }}>
                  {isEs ? 'Hacé clic o arrastrá una imagen' : 'Click or drag an image here'}
                </div>
              </div>
            )}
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
          </div>

          {/* Captions */}
          <div style={{ marginBottom: '8px' }}>
            <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
              {isEs ? 'Leyenda en español (opcional)' : 'Spanish caption (optional)'}
            </label>
            <input
              value={captionEs}
              onChange={e => setCaptionEs(e.target.value)}
              disabled={busy}
              style={{
                width: '100%', boxSizing: 'border-box',
                border: '2px inset #808080', background: busy ? '#E8E8E8' : '#FFF',
                fontFamily: F, fontSize: '11px', padding: '2px 4px',
              }}
            />
          </div>
          <div style={{ marginBottom: '10px' }}>
            <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
              {isEs ? 'Leyenda en inglés (opcional)' : 'English caption (optional)'}
            </label>
            <input
              value={captionEn}
              onChange={e => setCaptionEn(e.target.value)}
              disabled={busy}
              style={{
                width: '100%', boxSizing: 'border-box',
                border: '2px inset #808080', background: busy ? '#E8E8E8' : '#FFF',
                fontFamily: F, fontSize: '11px', padding: '2px 4px',
              }}
            />
          </div>

          {/* Status messages */}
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
          {(status === 'uploading' || status === 'saving') && (
            <div style={{
              background: '#E0E8FF', border: '1px solid #4060C0',
              fontFamily: F, fontSize: '10px', color: '#2040A0',
              padding: '4px 6px', marginBottom: '8px',
            }}>
              ⏳ {status === 'uploading'
                ? (isEs ? 'Subiendo imagen…' : 'Uploading image…')
                : (isEs ? 'Guardando…' : 'Saving…')}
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
              {busy ? '⏳' : (isEs ? '✓ Agregar' : '✓ Add')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Sub-components ────────────────────────────────────────────────────── */

function Win98TitleBar({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div style={{
      background: 'linear-gradient(to right, #000080, #1084D0)',
      color: '#FFF',
      fontFamily: F,
      fontSize: '11px',
      fontWeight: 'bold',
      padding: '3px 8px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      userSelect: 'none',
    }}>
      <span>{title}</span>
      <button
        onClick={onClose}
        style={{
          background: '#D4D0C8',
          border: '2px solid',
          borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
          fontFamily: F,
          fontSize: '10px',
          cursor: 'pointer',
          padding: '1px 5px',
          lineHeight: 1,
          color: '#000',
        }}
      >✕</button>
    </div>
  );
}

/* ─── Editorial Caption Edit Modal ──────────────────────────────────────── */

function EditorialCaptionEditModal({
  isEs,
  projectId,
  src,
  defaultCaptionEs,
  defaultCaptionEn,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  projectId: string;
  src: string;
  defaultCaptionEs: string;
  defaultCaptionEn: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [captionEs, setCaptionEs] = useState(defaultCaptionEs);
  const [captionEn, setCaptionEn] = useState(defaultCaptionEn);
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSave() {
    setStatus('saving');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/editorial/${projectId}/captions`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          src,
          captionEs: captionEs.trim() || null,
          captionEn: captionEn.trim() || null,
        }),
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
          <span>✏️ {isEs ? 'Editar leyenda' : 'Edit caption'}</span>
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
          {/* Spanish caption */}
          <div style={{ marginBottom: '8px' }}>
            <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
              {isEs ? 'Leyenda en español' : 'Spanish caption'}
            </label>
            <input
              value={captionEs}
              onChange={e => setCaptionEs(e.target.value)}
              disabled={busy}
              style={{
                width: '100%', boxSizing: 'border-box',
                border: '2px inset #808080', background: busy ? '#E8E8E8' : '#FFF',
                fontFamily: F, fontSize: '11px', padding: '2px 4px',
              }}
            />
          </div>

          {/* English caption */}
          <div style={{ marginBottom: '10px' }}>
            <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
              {isEs ? 'Leyenda en inglés' : 'English caption'}
            </label>
            <input
              value={captionEn}
              onChange={e => setCaptionEn(e.target.value)}
              disabled={busy}
              style={{
                width: '100%', boxSizing: 'border-box',
                border: '2px inset #808080', background: busy ? '#E8E8E8' : '#FFF',
                fontFamily: F, fontSize: '11px', padding: '2px 4px',
              }}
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
              {busy ? (isEs ? 'Guardando…' : 'Saving…') : (isEs ? '✓ Guardar' : '✓ Save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Editorial Meta Edit Modal ──────────────────────────────────────── */

function EditorialMetaEditModal({
  isEs,
  projectId,
  defaults,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  projectId: string;
  defaults: {
    nameEs: string; nameEn: string;
    typeEs: string; typeEn: string;
    year: string;
    descEs: string; descEn: string;
  };
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [nameEs, setNameEs] = useState(defaults.nameEs);
  const [nameEn, setNameEn] = useState(defaults.nameEn);
  const [typeEs, setTypeEs] = useState(defaults.typeEs);
  const [typeEn, setTypeEn] = useState(defaults.typeEn);
  const [year, setYear] = useState(defaults.year);
  const [descEs, setDescEs] = useState(defaults.descEs);
  const [descEn, setDescEn] = useState(defaults.descEn);
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSave() {
    setStatus('saving');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/editorial/${projectId}/meta`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nameEs: nameEs.trim() || null,
          nameEn: nameEn.trim() || null,
          typeEs: typeEs.trim() || null,
          typeEn: typeEn.trim() || null,
          year: year.trim() || null,
          descEs: descEs.trim() || null,
          descEn: descEn.trim() || null,
        }),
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

  const field = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    multiline = false,
  ) => (
    <div style={{ marginBottom: '8px' }}>
      <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
        {label}
      </label>
      {multiline ? (
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          disabled={busy}
          rows={3}
          style={{
            width: '100%', boxSizing: 'border-box',
            border: '2px inset #808080', background: busy ? '#E8E8E8' : '#FFF',
            fontFamily: F, fontSize: '11px', padding: '2px 4px',
            resize: 'vertical',
          }}
        />
      ) : (
        <input
          value={value}
          onChange={e => onChange(e.target.value)}
          disabled={busy}
          style={{
            width: '100%', boxSizing: 'border-box',
            border: '2px inset #808080', background: busy ? '#E8E8E8' : '#FFF',
            fontFamily: F, fontSize: '11px', padding: '2px 4px',
          }}
        />
      )}
    </div>
  );

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 10000, overflowY: 'auto',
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
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', flexShrink: 0,
        }}>
          <span>✏️ {isEs ? 'Editar detalles del proyecto' : 'Edit project details'}</span>
          <button
            onClick={onClose}
            style={{
              background: '#C0C0C0', border: '2px outset #DFDFDF',
              fontFamily: F, fontSize: '10px', padding: '0 4px',
              cursor: 'pointer', lineHeight: '14px',
            }}
          >✕</button>
        </div>

        <div style={{ padding: '10px 12px', overflowY: 'auto' }}>
          {/* Section: Names */}
          <div style={{
            fontFamily: F, fontSize: '9px', color: '#555',
            textTransform: 'uppercase', letterSpacing: '0.08em',
            marginBottom: '6px', borderBottom: '1px solid #A0A0A0', paddingBottom: '2px',
          }}>
            {isEs ? 'Nombre del proyecto' : 'Project name'}
          </div>
          {field(isEs ? 'Nombre (español)' : 'Name (Spanish)', nameEs, setNameEs)}
          {field(isEs ? 'Nombre (inglés)' : 'Name (English)', nameEn, setNameEn)}

          {/* Section: Type */}
          <div style={{
            fontFamily: F, fontSize: '9px', color: '#555',
            textTransform: 'uppercase', letterSpacing: '0.08em',
            margin: '8px 0 6px', borderBottom: '1px solid #A0A0A0', paddingBottom: '2px',
          }}>
            {isEs ? 'Tipo de proyecto' : 'Project type'}
          </div>
          {field(isEs ? 'Tipo (español)' : 'Type (Spanish)', typeEs, setTypeEs)}
          {field(isEs ? 'Tipo (inglés)' : 'Type (English)', typeEn, setTypeEn)}

          {/* Section: Year */}
          <div style={{
            fontFamily: F, fontSize: '9px', color: '#555',
            textTransform: 'uppercase', letterSpacing: '0.08em',
            margin: '8px 0 6px', borderBottom: '1px solid #A0A0A0', paddingBottom: '2px',
          }}>
            {isEs ? 'Período / Año' : 'Period / Year'}
          </div>
          {field(isEs ? 'Año o período' : 'Year or period', year, setYear)}

          {/* Section: Description */}
          <div style={{
            fontFamily: F, fontSize: '9px', color: '#555',
            textTransform: 'uppercase', letterSpacing: '0.08em',
            margin: '8px 0 6px', borderBottom: '1px solid #A0A0A0', paddingBottom: '2px',
          }}>
            {isEs ? 'Descripción' : 'Description'}
          </div>
          {field(isEs ? 'Descripción (español)' : 'Description (Spanish)', descEs, setDescEs, true)}
          {field(isEs ? 'Descripción (inglés)' : 'Description (English)', descEn, setDescEn, true)}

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
              {busy ? (isEs ? 'Guardando…' : 'Saving…') : (isEs ? '✓ Guardar' : '✓ Save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Credits Edit Modal ─────────────────────────────────────────────── */

function BtsCreditsEditModal({
  isEs,
  projectId,
  credits,
  creditsOverride,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  projectId: string;
  credits: Credit[];
  creditsOverride: CreditsOverride;
  onClose: () => void;
  onSuccess: () => void;
}) {
  // Initialise values from override (if set) or fall back to credit.value
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const c of credits) {
      if (c.useProjectType) continue; // not editable here
      const key = c.labelEn;
      const override = creditsOverride[key];
      init[key] = override !== null && override !== undefined
        ? override
        : (c.value ?? c.valueEn ?? c.valueEs ?? '');
    }
    return init;
  });

  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSave() {
    setStatus('saving');
    setErrorMsg('');
    try {
      const overrides: Record<string, string | null> = {};
      for (const [k, v] of Object.entries(values)) {
        overrides[k] = v.trim() || null;
      }
      const res = await fetch(`/api/editorial/${projectId}/credits`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ overrides }),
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
  const editableCredits = credits.filter(c => !c.useProjectType);

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 10000, overflowY: 'auto',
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
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', flexShrink: 0,
        }}>
          <span>✏️ {isEs ? 'Editar créditos' : 'Edit credits'}</span>
          <button
            onClick={onClose}
            style={{
              background: '#C0C0C0', border: '2px outset #DFDFDF',
              fontFamily: F, fontSize: '10px', padding: '0 4px',
              cursor: 'pointer', lineHeight: '14px',
            }}
          >✕</button>
        </div>

        <div style={{ padding: '10px 12px', overflowY: 'auto' }}>
          {editableCredits.map(c => (
            <div key={c.labelEn} style={{ marginBottom: '8px' }}>
              <label style={{ fontFamily: F, fontSize: '10px', display: 'block', marginBottom: '2px' }}>
                {isEs ? c.labelEs : c.labelEn}
              </label>
              <input
                value={values[c.labelEn] ?? ''}
                onChange={e => setValues(v => ({ ...v, [c.labelEn]: e.target.value }))}
                disabled={busy}
                style={{
                  width: '100%', boxSizing: 'border-box',
                  border: '2px inset #808080', background: busy ? '#E8E8E8' : '#FFF',
                  fontFamily: F, fontSize: '11px', padding: '2px 4px',
                }}
              />
            </div>
          ))}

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
              {busy ? (isEs ? 'Guardando…' : 'Saving…') : (isEs ? '✓ Guardar' : '✓ Save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── PhotoViewer ────────────────────────────────────────────────────── */

function PhotoViewer({
  photos,
  startIndex,
  onClose,
  isEs,
  isAdmin,
  onEditCaption,
}: {
  photos: { src: string; captionEs: string; captionEn: string }[];
  startIndex: number;
  onClose: () => void;
  isEs: boolean;
  isAdmin?: boolean;
  onEditCaption?: (photo: { src: string; captionEs: string; captionEn: string }) => void;
}) {
  const [idx, setIdx] = useState(startIndex);
  const photo = photos[idx];
  const hasPrev = idx > 0;
  const hasNext = idx < photos.length - 1;

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft') {
        setIdx(i => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        setIdx(i => Math.min(photos.length - 1, i + 1));
      } else if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [photos.length, onClose]);

  const navBtn = (disabled: boolean): React.CSSProperties => ({
    fontFamily: F,
    fontSize: '11px',
    padding: '3px 10px',
    background: disabled ? '#E0D8D8' : '#D4D0C8',
    border: '2px solid',
    borderColor: disabled
      ? '#B0A8A8 #F0E8E8 #F0E8E8 #B0A8A8'
      : '#FFFFFF #808080 #808080 #FFFFFF',
    cursor: disabled ? 'default' : 'pointer',
    color: disabled ? '#A09898' : '#000',
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', background: '#D4D0C8', userSelect: 'none' }}>
      <Win98TitleBar
        title={`🖼️ ${isEs ? 'Visor de imágenes' : 'Image Viewer'} — ${isEs ? `Foto ${idx + 1}` : `Photo ${idx + 1}`} / ${photos.length}`}
        onClose={onClose}
      />

      {/* Image area */}
      <div style={{
        background: '#000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '240px',
        maxHeight: '320px',
        overflow: 'hidden',
      }}>
        <img
          src={photo.src}
          alt={isEs ? photo.captionEs : photo.captionEn}
          style={{ maxWidth: '100%', maxHeight: '320px', objectFit: 'contain', display: 'block' }}
        />
      </div>

      {/* Caption row */}
      <div style={{
        background: '#1A1A1A',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 10px',
      }}>
        <span style={{
          flex: 1,
          color: '#E0E0E0',
          fontFamily: SERIF,
          fontSize: '11px',
          fontStyle: 'italic',
          textAlign: 'center',
        }}>
          {(isEs ? photo.captionEs : photo.captionEn) || (isEs ? `Foto ${idx + 1}` : `Photo ${idx + 1}`)}
        </span>
        {isAdmin && onEditCaption && (
          <button
            onClick={() => onEditCaption(photo)}
            title={isEs ? 'Editar leyenda' : 'Edit caption'}
            style={{
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.3)',
              color: '#B0B0B0',
              fontFamily: F,
              fontSize: '9px',
              cursor: 'pointer',
              padding: '1px 4px',
              flexShrink: 0,
              borderRadius: '2px',
            }}
          >✏️</button>
        )}
      </div>

      {/* Navigation bar */}
      <div style={{
        background: '#D4D0C8',
        borderTop: '2px solid #808080',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '5px 10px',
        gap: '8px',
      }}>
        <button
          onClick={() => hasPrev && setIdx(idx - 1)}
          disabled={!hasPrev}
          style={navBtn(!hasPrev)}
        >{isEs ? '◄ Anterior' : '◄ Previous'}</button>

        <span style={{ fontFamily: F, fontSize: '11px', color: '#333', flexShrink: 0 }}>
          {idx + 1} / {photos.length}
        </span>

        <button
          onClick={() => hasNext && setIdx(idx + 1)}
          disabled={!hasNext}
          style={navBtn(!hasNext)}
        >{isEs ? 'Siguiente ►' : 'Next ►'}</button>
      </div>

      <div style={{ background: '#D4D0C8', padding: '4px 10px', borderTop: '1px solid #A0A0A0' }}>
        <button
          onClick={onClose}
          style={{
            fontFamily: F,
            fontSize: '10px',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#000080',
            textDecoration: 'underline',
            padding: 0,
          }}
        >{isEs ? 'Cerrar visor' : 'Close viewer'}</button>
      </div>
    </div>
  );
}

/* ─── EditorialDetail ─────────────────────────────────────────────────── */

function EditorialDetail({
  ed,
  isEs,
  onBack,
  hideBack,
  isAdmin,
  captionOverrides,
  onCaptionSaved,
  metaOverride,
  onMetaSaved,
  creditsOverride,
  onCreditsSaved,
  hiddenJsonPhotos,
  onHiddenChanged,
}: {
  ed: EditorialData;
  isEs: boolean;
  onBack: () => void;
  hideBack?: boolean;
  isAdmin: boolean;
  captionOverrides: Map<string, EditorialCaptionOverride>;
  onCaptionSaved: () => void;
  metaOverride: EditorialMetaOverride;
  onMetaSaved: () => void;
  creditsOverride: CreditsOverride;
  onCreditsSaved: () => void;
  hiddenJsonPhotos: Set<string>;
  onHiddenChanged: () => void;
}) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [editingPhoto, setEditingPhoto] = useState<{ src: string; captionEs: string; captionEn: string } | null>(null);
  const [editingMeta, setEditingMeta] = useState(false);
  const [editingCredits, setEditingCredits] = useState(false);
  const [addingPhoto, setAddingPhoto] = useState(false);
  const [deletingUploadedId, setDeletingUploadedId] = useState<number | null>(null);
  const [hidingJsonSrc, setHidingJsonSrc] = useState<string | null>(null);

  // Uploaded gallery photos from the DB
  const { entries: uploadedEntries, reload: reloadGallery } = useEditorialGallery(ed.id);

  // Merge metadata overrides with JSON defaults (works for any editorial)
  const nameEs = metaOverride.nameEs || ed.nameEs;
  const nameEn = metaOverride.nameEn || ed.nameEn;
  const typeEs = metaOverride.typeEs || ed.typeEs;
  const typeEn = metaOverride.typeEn || ed.typeEn;
  const year   = metaOverride.year   || String(ed.year);
  const descEs = metaOverride.descEs || ed.descEs;
  const descEn = metaOverride.descEn || ed.descEn;

  // Merge caption overrides into JSON gallery photos, filtering out hidden ones
  const jsonGallery = ed.gallery
    .filter(photo => !hiddenJsonPhotos.has(photo.src))
    .map(photo => {
      const override = captionOverrides.get(photo.src);
      return {
        src: photo.src,
        captionEs: override?.captionEs ?? photo.captionEs,
        captionEn: override?.captionEn ?? photo.captionEn,
        isUploaded: false,
        uploadedId: undefined as number | undefined,
      };
    });

  // Convert uploaded DB entries to the same shape (appended after JSON photos)
  const uploadedGallery = uploadedEntries.map(e => ({
    src: e.src,
    captionEs: e.captionEs ?? '',
    captionEn: e.captionEn ?? '',
    isUploaded: true,
    uploadedId: e.id,
  }));

  // Full merged gallery: JSON photos first, uploaded photos at the end
  const mergedGallery = [...jsonGallery, ...uploadedGallery];
  const totalCount = mergedGallery.length;

  async function handleDeleteUploaded(id: number) {
    if (deletingUploadedId !== null) return;
    setDeletingUploadedId(id);
    try {
      await fetch(`/api/editorial/${ed.id}/gallery/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      reloadGallery();
    } finally {
      setDeletingUploadedId(null);
    }
  }

  async function handleHideJsonPhoto(src: string) {
    if (hidingJsonSrc !== null) return;
    setHidingJsonSrc(src);
    try {
      await fetch(`/api/editorial/${ed.id}/gallery/hide`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ src }),
      });
      onHiddenChanged();
    } finally {
      setHidingJsonSrc(null);
    }
  }

  function handleEditCaption(photo: { src: string; captionEs: string; captionEn: string }) {
    setEditingPhoto(photo);
  }

  if (viewerIndex !== null) {
    return (
      <>
        <PhotoViewer
          photos={mergedGallery}
          startIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          isEs={isEs}
          isAdmin={isAdmin}
          onEditCaption={isAdmin ? handleEditCaption : undefined}
        />
        {editingPhoto && (
          <EditorialCaptionEditModal
            isEs={isEs}
            projectId={ed.id}
            src={editingPhoto.src}
            defaultCaptionEs={editingPhoto.captionEs}
            defaultCaptionEn={editingPhoto.captionEn}
            onClose={() => setEditingPhoto(null)}
            onSuccess={onCaptionSaved}
          />
        )}
      </>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', userSelect: 'none' }}>
      {/* Title bar */}
      <Win98TitleBar
        title={`${ed.emoji} ${isEs ? nameEs : nameEn} — ${isEs ? typeEs.split(' · ')[0] : typeEn.split(' · ')[0]}`}
        onClose={hideBack ? () => {} : onBack}
      />

      {/* Back button row — hidden in focusedMode (opened directly from a collection) */}
      <div style={{
        background: '#D4D0C8',
        borderBottom: '1px solid #A0A0A0',
        padding: '4px 8px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
      }}>
        {!hideBack && (
          <button
            onClick={onBack}
            style={{
              fontFamily: F,
              fontSize: '11px',
              background: '#D4D0C8',
              border: '2px solid',
              borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
              cursor: 'pointer',
              padding: '2px 8px',
              color: '#000',
            }}
          >← {isEs ? 'Volver' : 'Back'}</button>
        )}
        <span style={{ fontFamily: F, fontSize: '11px', color: '#555', flex: 1 }}>
          {isEs ? typeEs : typeEn}
        </span>
        {isAdmin && (
          <button
            onClick={() => setEditingMeta(true)}
            title={isEs ? 'Editar detalles del proyecto' : 'Edit project details'}
            style={{
              fontFamily: F, fontSize: '9px', background: '#D4D0C8',
              border: '1px solid #808080', cursor: 'pointer',
              padding: '1px 6px', color: '#000080',
            }}
          >
            ✏️ {isEs ? 'editar detalles' : 'edit details'}
          </button>
        )}
      </div>

      {/* Project title + year */}
      <div style={{ padding: '10px 14px 8px', background: '#ECEAE6', borderBottom: '1px solid #C8C0B8', display: 'flex', alignItems: 'baseline', gap: '12px' }}>
        <div style={{ fontFamily: SERIF, fontSize: '17px', color: '#1A1A1A', flex: 1 }}>
          {isEs ? nameEs : nameEn}
        </div>
        <div style={{ fontFamily: F, fontSize: '10px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.08em', flexShrink: 0 }}>
          {(!isEs && ed.yearEn && !metaOverride.year) ? ed.yearEn : year}
        </div>
        {isAdmin && (
          <button
            onClick={() => setEditingMeta(true)}
            title={isEs ? 'Editar detalles del proyecto' : 'Edit project details'}
            style={{ fontFamily: F, fontSize: '9px', background: 'transparent', border: '1px solid #B0A8A0', cursor: 'pointer', padding: '1px 6px', color: '#666' }}
          >
            ✏️ {isEs ? 'editar…' : 'edit…'}
          </button>
        )}
      </div>

      {/* Gallery grid */}
      <div style={{ padding: '10px 12px', background: '#E8E4DE' }}>
        <div style={{
          fontFamily: F,
          fontSize: '10px',
          color: '#555',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          marginBottom: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
        }}>
          <span>📂 {isEs ? 'Galería' : 'Gallery'} ({totalCount} {isEs ? 'fotos' : 'photos'})</span>
          {isAdmin && (
            <>
              <span style={{
                fontFamily: F,
                fontSize: '9px',
                color: '#000080',
                background: '#D4D0C8',
                border: '1px solid #808080',
                padding: '1px 5px',
                cursor: 'default',
              }}>
                ✏️ {isEs ? 'modo edición' : 'edit mode'}
              </span>
              <button
                onClick={() => setAddingPhoto(true)}
                style={{
                  fontFamily: F,
                  fontSize: '9px',
                  background: '#80C080',
                  border: '1px solid #408040',
                  cursor: 'pointer',
                  padding: '1px 7px',
                  color: '#000',
                  fontWeight: 'bold',
                }}
              >
                + {isEs ? 'Agregar fotos' : 'Add photos'}
              </button>
            </>
          )}
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '6px',
        }}>
          {mergedGallery.map((photo, i) => (
            <div key={photo.isUploaded ? `u-${photo.uploadedId}` : i} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <div
                onClick={() => setViewerIndex(i)}
                title={isEs ? photo.captionEs : photo.captionEn}
                style={{
                  cursor: 'pointer',
                  aspectRatio: '3/4',
                  backgroundImage: `url(${photo.src})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  border: '2px solid',
                  borderColor: photo.isUploaded ? '#408040 #204020 #204020 #408040' : '#FFFFFF #808080 #808080 #FFFFFF',
                  position: 'relative',
                  overflow: 'hidden',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLDivElement).style.borderColor = '#000080 #000040 #000040 #000080';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLDivElement).style.borderColor = photo.isUploaded
                    ? '#408040 #204020 #204020 #408040'
                    : '#FFFFFF #808080 #808080 #FFFFFF';
                }}
              />
              <span style={{
                fontFamily: F,
                fontSize: '9px',
                color: '#444',
                textAlign: 'center',
                display: 'block',
              }}>
                {photo.isUploaded
                  ? (isEs ? '📷 subida' : '📷 uploaded')
                  : (isEs ? `Foto ${i + 1}` : `Photo ${i + 1}`)
                }
              </span>

              {/* Inline edit button (admin only) — only for JSON photos */}
              {isAdmin && !photo.isUploaded && (
                <button
                  onClick={() => setEditingPhoto(photo)}
                  title={isEs ? 'Editar leyenda' : 'Edit caption'}
                  style={{
                    fontFamily: F,
                    fontSize: '9px',
                    background: '#D4D0C8',
                    border: '1px solid #808080',
                    cursor: 'pointer',
                    padding: '1px 0',
                    color: '#000080',
                    width: '100%',
                    textAlign: 'center',
                  }}
                >
                  ✏️ {isEs ? 'editar' : 'edit'}
                </button>
              )}

              {/* Delete button — JSON photos (admin only) */}
              {isAdmin && !photo.isUploaded && (
                <button
                  onClick={() => handleHideJsonPhoto(photo.src)}
                  disabled={hidingJsonSrc === photo.src}
                  title={isEs ? 'Eliminar foto de la galería' : 'Remove photo from gallery'}
                  style={{
                    fontFamily: F,
                    fontSize: '9px',
                    background: '#E08080',
                    border: '1px solid #A04040',
                    cursor: hidingJsonSrc === photo.src ? 'default' : 'pointer',
                    padding: '1px 0',
                    color: '#500',
                    width: '100%',
                    textAlign: 'center',
                  }}
                >
                  {hidingJsonSrc === photo.src ? '…' : (isEs ? '🗑 eliminar' : '🗑 delete')}
                </button>
              )}

              {/* Delete button for uploaded photos (admin only) */}
              {isAdmin && photo.isUploaded && photo.uploadedId !== undefined && (
                <button
                  onClick={() => handleDeleteUploaded(photo.uploadedId!)}
                  disabled={deletingUploadedId === photo.uploadedId}
                  title={isEs ? 'Eliminar foto subida' : 'Delete uploaded photo'}
                  style={{
                    fontFamily: F,
                    fontSize: '9px',
                    background: '#E08080',
                    border: '1px solid #A04040',
                    cursor: deletingUploadedId === photo.uploadedId ? 'default' : 'pointer',
                    padding: '1px 0',
                    color: '#500',
                    width: '100%',
                    textAlign: 'center',
                  }}
                >
                  {deletingUploadedId === photo.uploadedId ? '…' : (isEs ? '🗑 eliminar' : '🗑 delete')}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Credits */}
      <div style={{
        background: '#D4D0C8',
        borderTop: '2px solid #808080',
        padding: '10px 14px',
      }}>
        <div style={{
          fontFamily: F,
          fontSize: '10px',
          color: '#555',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          marginBottom: '6px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}>
          <span>{isEs ? 'Créditos' : 'Credits'}</span>
          {isAdmin && (
            <button
              onClick={() => setEditingCredits(true)}
              title={isEs ? 'Editar créditos' : 'Edit credits'}
              style={{
                fontFamily: F, fontSize: '9px', background: '#D4D0C8',
                border: '1px solid #808080', cursor: 'pointer',
                padding: '1px 6px', color: '#000080',
              }}
            >
              ✏️ {isEs ? 'editar' : 'edit'}
            </button>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {ed.credits.map((c, i) => {
            let displayValue: string | undefined;
            if (c.useProjectType) {
              displayValue = isEs ? typeEs : typeEn;
            } else if (creditsOverride[c.labelEn] !== undefined) {
              displayValue = creditsOverride[c.labelEn] ?? '';
            } else {
              displayValue = isEs ? (c.valueEs ?? c.value) : (c.valueEn ?? c.value);
            }
            return (
              <div key={i} style={{ display: 'flex', gap: '8px', alignItems: 'baseline' }}>
                <span style={{
                  fontFamily: F,
                  fontSize: '10px',
                  color: '#666',
                  minWidth: '120px',
                  flexShrink: 0,
                }}>
                  {isEs ? c.labelEs : c.labelEn}:
                </span>
                <span style={{
                  fontFamily: SERIF,
                  fontSize: '12px',
                  color: '#1A1A1A',
                }}>
                  {displayValue}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Caption edit modal */}
      {editingPhoto && (
        <EditorialCaptionEditModal
          isEs={isEs}
          projectId={ed.id}
          src={editingPhoto.src}
          defaultCaptionEs={editingPhoto.captionEs}
          defaultCaptionEn={editingPhoto.captionEn}
          onClose={() => setEditingPhoto(null)}
          onSuccess={onCaptionSaved}
        />
      )}

      {/* Meta edit modal */}
      {editingMeta && (
        <EditorialMetaEditModal
          isEs={isEs}
          projectId={ed.id}
          defaults={{ nameEs, nameEn, typeEs, typeEn, year, descEs, descEn }}
          onClose={() => setEditingMeta(false)}
          onSuccess={onMetaSaved}
        />
      )}

      {/* Credits edit modal */}
      {editingCredits && (
        <BtsCreditsEditModal
          isEs={isEs}
          projectId={ed.id}
          credits={ed.credits}
          creditsOverride={creditsOverride}
          onClose={() => setEditingCredits(false)}
          onSuccess={onCreditsSaved}
        />
      )}

      {/* Add photo modal */}
      {addingPhoto && (
        <EditorialAddPhotoModal
          isEs={isEs}
          projectId={ed.id}
          onClose={() => setAddingPhoto(false)}
          onSuccess={reloadGallery}
        />
      )}
    </div>
  );
}

/* ─── Main component ────────────────────────────────────────────────────── */

/**
 * Module-level ref that lets other components (e.g. CollectionDetail shortcut)
 * navigate an already-open Editorial window without remounting it.
 * Set to `setOpenId` on mount, cleared on unmount.
 */
export const editorialNavRef: { current: ((id: string | null) => void) | null } = { current: null };

export function Editorial({ initialProjectId, focusedMode }: { initialProjectId?: string; focusedMode?: boolean } = {}) {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const [openId, setOpenId] = useState<string | null>(initialProjectId ?? null);

  // Keep the nav ref in sync so CollectionDetail shortcuts can drive us
  // (only when NOT in focusedMode — focused windows are standalone)
  useEffect(() => {
    if (focusedMode) return;
    editorialNavRef.current = setOpenId;
    return () => { if (editorialNavRef.current === setOpenId) editorialNavRef.current = null; };
  }, [setOpenId, focusedMode]);
  const { user } = useAuth();
  const { captions: allEditorialCaptions, reload: reloadAllCaptions } = useAllEditorialCaptions();
  const { metas: editorialMetas, reload: reloadAllMetas } = useAllEditorialMeta();
  const { credits: allEditorialCredits, reload: reloadAllCredits } = useAllEditorialCredits();
  const { hidden: allHiddenPhotos, reload: reloadAllHidden } = useAllEditorialHidden();

  const isAdmin = !!user;

  const openEd = EDITORIALS.find(e => e.id === openId);

  if (openEd) {
    const metaOverride = editorialMetas[openEd.id] ?? {};
    return (
      <EditorialDetail
        ed={openEd}
        isEs={isEs}
        onBack={() => setOpenId(null)}
        hideBack={focusedMode}
        isAdmin={isAdmin}
        captionOverrides={allEditorialCaptions[openEd.id] ?? new Map()}
        onCaptionSaved={reloadAllCaptions}
        metaOverride={metaOverride}
        onMetaSaved={reloadAllMetas}
        creditsOverride={allEditorialCredits[openEd.id] ?? {}}
        onCreditsSaved={reloadAllCredits}
        hiddenJsonPhotos={allHiddenPhotos[openEd.id] ?? new Set()}
        onHiddenChanged={reloadAllHidden}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', userSelect: 'none', height: '100%' }}>
      {/* Header / address bar */}
      <div style={{
        background: 'linear-gradient(to right, #000080, #1084D0)',
        color: '#FFF',
        fontFamily: F,
        fontSize: '11px',
        fontWeight: 'bold',
        padding: '4px 10px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
      }}>
        <span>📷</span>
        <span>{isEs ? 'Editorial — Archivo fotográfico' : 'Editorial — Photo Archive'}</span>
      </div>

      {/* Address bar */}
      <div style={{
        background: '#D4D0C8',
        borderBottom: '2px solid #808080',
        padding: '3px 8px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
      }}>
        <span style={{ fontFamily: F, fontSize: '10px', color: '#555' }}>
          {isEs ? 'Ubicación:' : 'Location:'}
        </span>
        <div style={{
          fontFamily: F,
          fontSize: '11px',
          background: '#FFF',
          border: '1px solid #808080',
          padding: '1px 6px',
          flex: 1,
          color: '#000080',
        }}>
          C:\Inés\Editorial\
        </div>
      </div>

      {/* Intro strip */}
      <div style={{
        background: '#F8F4EE',
        borderBottom: '1px solid #D4CCC0',
        padding: '10px 14px',
      }}>
        <p style={{
          fontFamily: SERIF,
          fontSize: '12px',
          fontStyle: 'italic',
          color: '#3A3A3A',
          margin: 0,
          lineHeight: 1.55,
        }}>
          {isEs
            ? 'Registro fotográfico de proyectos, procesos y colaboraciones. Hacé doble clic en una carpeta para abrirla.'
            : 'Photographic record of projects, processes, and collaborations. Double-click a folder to open it.'}
        </p>
      </div>

      {/* Folder grid */}
      <div style={{
        flex: 1,
        background: '#FFF',
        padding: '12px',
        display: 'flex',
        flexWrap: 'wrap',
        alignContent: 'flex-start',
        gap: '4px',
        overflowY: 'auto',
      }}>
        {EDITORIALS.map(ed => {
          // Merge any stored meta overrides into the folder entry so the icon
          // name stays in sync after Inés edits the project name from the app.
          const meta = editorialMetas[ed.id];
          const folderEd = meta && (meta.nameEs || meta.nameEn)
            ? {
                ...ed,
                nameEs: meta.nameEs ?? ed.nameEs,
                nameEn: meta.nameEn ?? ed.nameEn,
              }
            : ed;
          return (
            <EditorialFolder
              key={ed.id}
              ed={folderEd}
              isEs={isEs}
              onOpen={() => setOpenId(ed.id)}
            />
          );
        })}
      </div>

      {/* Status bar */}
      <div style={{
        background: '#D4D0C8',
        borderTop: '2px solid #808080',
        padding: '3px 10px',
        display: 'flex',
        gap: '12px',
      }}>
        <span style={{
          fontFamily: F,
          fontSize: '10px',
          color: '#444',
          borderRight: '1px solid #A0A0A0',
          paddingRight: '10px',
        }}>
          {EDITORIALS.length} {isEs ? 'objetos' : 'objects'}
        </span>
        <span style={{ fontFamily: F, fontSize: '10px', color: '#444' }}>
          {isEs ? 'Diseño: Inés Ortiz Sánchez' : 'Design: Inés Ortiz Sánchez'}
        </span>
      </div>
    </div>
  );
}

/* ─── Folder icon ───────────────────────────────────────────────────────── */

function EditorialFolder({
  ed,
  isEs,
  onOpen,
}: {
  ed: EditorialData;
  isEs: boolean;
  onOpen: () => void;
}) {
  const [active, setActive] = useState(false);

  return (
    <div
      onClick={() => { setActive(true); onOpen(); }}
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => setActive(false)}
      title={isEs ? `${ed.nameEs} — ${ed.typeEs}` : `${ed.nameEn} — ${ed.typeEn}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '5px',
        cursor: 'pointer',
        padding: '8px 10px',
        minWidth: '90px',
        maxWidth: '110px',
        background: active ? '#000080' : 'transparent',
        border: active ? '1px dotted #FFFFFF' : '1px solid transparent',
        userSelect: 'none',
      }}
    >
      {/* Folder icon */}
      <img
        src="/icons/editorial-icon.png"
        alt=""
        style={{ width: '56px', height: '56px', imageRendering: 'pixelated', objectFit: 'contain' }}
      />

      {/* Label */}
      <div style={{
        fontFamily: F,
        fontSize: '10px',
        textAlign: 'center',
        color: active ? '#FFFFFF' : '#1A1A1A',
        maxWidth: '90px',
        wordBreak: 'break-word',
        lineHeight: 1.3,
      }}>
        {isEs ? ed.nameEs : ed.nameEn}
      </div>

      {/* Year sub-label */}
      <div style={{
        fontFamily: F,
        fontSize: '9px',
        color: active ? 'rgba(255,255,255,0.75)' : '#888',
        textAlign: 'center',
      }}>
        {!isEs && ed.yearEn ? ed.yearEn : ed.year}
      </div>
    </div>
  );
}
