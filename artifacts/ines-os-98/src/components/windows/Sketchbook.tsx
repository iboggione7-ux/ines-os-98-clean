import { useState, useCallback, useEffect, useRef } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@workspace/replit-auth-web';
import { useUpload } from '@workspace/object-storage-web';

// ── GatefoldViewer ─────────────────────────────────────────────────────────────
// Used for the collection-floor-spread.jpg: a wide pannable view of the full
// illustrated collection fanned across the floor.

const FLOOR_SPREAD_SRC_FRAGMENT = 'collection-floor-spread';
const GATEFOLD_SCALE = 2.2; // how much larger than container height to render

function GatefoldViewer({ src, isEs }: { src: string; isEs: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  // Pan state
  const panX = useRef(0);          // current translateX in px
  const dragging = useRef(false);
  const dragStartX = useRef(0);
  const panAtDragStart = useRef(0);

  const [, forceRender] = useState(0); // used to trigger re-render on pan
  const [zoomed, setZoomed] = useState(false);
  const [imgNaturalWidth, setImgNaturalWidth] = useState(0);
  const [imgNaturalHeight, setImgNaturalHeight] = useState(0);

  // Compute how wide the image is rendered (in px), so we know pan limits
  function getRenderedWidth() {
    const container = containerRef.current;
    if (!container || !imgNaturalWidth || !imgNaturalHeight) return 0;
    const containerH = container.clientHeight;
    const renderedH = containerH * GATEFOLD_SCALE;
    return (imgNaturalWidth / imgNaturalHeight) * renderedH;
  }

  function clampPan(x: number) {
    const container = containerRef.current;
    if (!container) return x;
    const containerW = container.clientWidth;
    const renderedW = getRenderedWidth();
    const maxPan = 0;
    const minPan = Math.min(0, containerW - renderedW);
    return Math.max(minPan, Math.min(maxPan, x));
  }

  function applyPan(x: number) {
    panX.current = clampPan(x);
    if (imgRef.current) {
      imgRef.current.style.transform = `translateX(${panX.current}px)`;
    }
    forceRender(n => n + 1);
  }

  // Mouse events
  function onMouseDown(e: React.MouseEvent) {
    if (e.button !== 0) return;
    dragging.current = true;
    dragStartX.current = e.clientX;
    panAtDragStart.current = panX.current;
    e.preventDefault();
  }

  function onMouseMove(e: React.MouseEvent) {
    if (!dragging.current) return;
    const delta = e.clientX - dragStartX.current;
    applyPan(panAtDragStart.current + delta);
  }

  function onMouseUp() { dragging.current = false; }

  // Touch events
  function onTouchStart(e: React.TouchEvent) {
    dragging.current = true;
    dragStartX.current = e.touches[0].clientX;
    panAtDragStart.current = panX.current;
  }

  function onTouchMove(e: React.TouchEvent) {
    if (!dragging.current) return;
    const delta = e.touches[0].clientX - dragStartX.current;
    applyPan(panAtDragStart.current + delta);
  }

  function onTouchEnd() { dragging.current = false; }

  const PAN_STEP = 120;

  function panLeft() { applyPan(panX.current + PAN_STEP); }
  function panRight() { applyPan(panX.current - PAN_STEP); }

  const atLeftEdge = panX.current >= 0;
  const atRightEdge = (() => {
    const container = containerRef.current;
    if (!container) return false;
    const minPan = Math.min(0, container.clientWidth - getRenderedWidth());
    return panX.current <= minPan + 1;
  })();

  // Center pan when image loads
  function onImgLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const img = e.currentTarget;
    setImgNaturalWidth(img.naturalWidth);
    setImgNaturalHeight(img.naturalHeight);
    // Start panned to show the left portion (panX = 0)
    panX.current = 0;
    if (imgRef.current) imgRef.current.style.transform = 'translateX(0px)';
    forceRender(n => n + 1);
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', background: '#18181C' }}>
      {/* Hint label */}
      <div style={{
        position: 'absolute', top: 10, left: '50%', transform: 'translateX(-50%)',
        fontFamily: F, fontSize: 10, color: 'rgba(255,255,255,0.35)',
        letterSpacing: '0.08em', pointerEvents: 'none', zIndex: 5,
        whiteSpace: 'nowrap',
      }}>
        {isEs ? '← Arrastrá para ver la colección completa →' : '← Drag to explore the full collection →'}
      </div>

      {/* Pannable strip */}
      <div
        ref={containerRef}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{
          width: '100%', height: '100%',
          cursor: dragging.current ? 'grabbing' : 'grab',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <img
          ref={imgRef}
          src={src}
          alt={isEs ? 'Colección completa — vista en el suelo' : 'Full collection — floor spread'}
          onLoad={onImgLoad}
          onClick={() => setZoomed(true)}
          draggable={false}
          style={{
            height: `${GATEFOLD_SCALE * 100}%`,
            width: 'auto',
            position: 'absolute',
            top: '50%',
            left: 0,
            transform: `translateX(${panX.current}px) translateY(-50%)`,
            display: 'block',
            boxShadow: '0 2px 32px rgba(0,0,0,0.7)',
            userSelect: 'none',
            cursor: dragging.current ? 'grabbing' : 'grab',
          }}
        />
      </div>

      {/* Left arrow */}
      <button
        onClick={panLeft}
        aria-label={isEs ? 'Desplazar a la izquierda' : 'Pan left'}
        disabled={atLeftEdge}
        style={{
          position: 'absolute', left: 4, top: '50%', transform: 'translateY(-50%)',
          width: 36, height: 56,
          background: 'rgba(0,0,0,0.45)',
          border: '1px solid rgba(255,255,255,0.15)',
          color: '#fff', fontSize: 22, cursor: atLeftEdge ? 'default' : 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          opacity: atLeftEdge ? 0.15 : 0.7,
          transition: 'opacity 0.15s',
          borderRadius: 3,
          zIndex: 10,
        }}
      >‹</button>

      {/* Right arrow */}
      <button
        onClick={panRight}
        aria-label={isEs ? 'Desplazar a la derecha' : 'Pan right'}
        disabled={atRightEdge}
        style={{
          position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)',
          width: 36, height: 56,
          background: 'rgba(0,0,0,0.45)',
          border: '1px solid rgba(255,255,255,0.15)',
          color: '#fff', fontSize: 22, cursor: atRightEdge ? 'default' : 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          opacity: atRightEdge ? 0.15 : 0.7,
          transition: 'opacity 0.15s',
          borderRadius: 3,
          zIndex: 10,
        }}
      >›</button>

      {/* Zoom lightbox */}
      {zoomed && (
        <div
          onClick={() => setZoomed(false)}
          style={{
            position: 'absolute', inset: 0, zIndex: 100,
            background: 'rgba(10,10,12,0.97)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'zoom-out', overflow: 'auto',
          }}
        >
          <img
            src={src}
            alt={isEs ? 'Colección completa (zoom)' : 'Full collection (zoom)'}
            style={{
              maxWidth: '98%', maxHeight: '98%',
              objectFit: 'contain', display: 'block',
              boxShadow: '0 4px 60px rgba(0,0,0,0.9)',
            }}
          />
        </div>
      )}
    </div>
  );
}

// ── Static fallback pages ──────────────────────────────────────────────────────
// Shown only when the DB has no entries yet.

const P = (n: string) => `/sketchbook/pages/${n}`;
const S = (n: string) => `/sketchbook/${n}`;

const STATIC_PAGES = [
  P('page-01.jpg'),
  P('page-02.jpg'),
  P('page-03.jpg'),
  P('page-04.jpg'),
  P('page-05.jpg'),
  S('sketch-jeremy-scott.jpg'),
  S('sketch-coat.jpg'),
  S('sketch-three-pieces.jpg'),
  S('sketch-jersey-cancan.jpg'),
  S('sketch-mini-faldas.jpg'),
  S('sketch-jardineros.jpg'),
  S('sketch-pantalones-sastre.jpg'),
  S('sketch-color-swatches.jpg'),
  S('sketch-embroidery-detail.jpg'),
  S('sketch-shirt-variants.jpg'),
  S('sketch-full-figure-purple.jpg'),
  S('sketch-final-orange-purple.jpg'),
  S('collection-digital-lineup.png'),
  S('design-corset-flatlay.png'),
  S('collection-floor-spread.jpg'),
];

// ── Types ──────────────────────────────────────────────────────────────────────

type SketchbookPage = {
  id: number;
  src: string;
  chapter: string | null;
  captionEs: string | null;
  captionEn: string | null;
  annotationEs: string | null;
  annotationEn: string | null;
  sortOrder: number;
  createdAt: string;
};

type PageSource =
  | { kind: 'static'; srcs: string[] }
  | { kind: 'db'; pages: SketchbookPage[] };

// ── Fonts / style constants ────────────────────────────────────────────────────
const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

// ── Admin upload modal ─────────────────────────────────────────────────────────

function AdminUploadModal({
  isEs,
  onClose,
  onSuccess,
}: {
  isEs: boolean;
  onClose: () => void;
  onSuccess: (page: SketchbookPage) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [chapter, setChapter] = useState('');
  const [captionEs, setCaptionEs] = useState('');
  const [captionEn, setCaptionEn] = useState('');
  const [annotationEs, setAnnotationEs] = useState('');
  const [annotationEn, setAnnotationEn] = useState('');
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
    setStatus('idle');
    setErrorMsg('');
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFileSelect(f);
  }

  async function handleSubmit() {
    if (!file) return;
    setStatus('uploading');
    setErrorMsg('');

    try {
      const uploadResult = await uploadFile(file);
      if (!uploadResult) {
        setStatus('error');
        setErrorMsg(isEs ? 'Falló la subida — intentá de nuevo.' : 'Upload failed — please try again.');
        return;
      }

      setStatus('saving');
      const res = await fetch('/api/sketchbook/pages', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          src: uploadResult.objectPath,
          chapter: chapter.trim() || undefined,
          captionEs: captionEs.trim() || undefined,
          captionEn: captionEn.trim() || undefined,
          annotationEs: annotationEs.trim() || undefined,
          annotationEn: annotationEn.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const saved = await res.json() as SketchbookPage;
      setStatus('done');
      onSuccess(saved);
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
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.6)',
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
          width: '380px',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        {/* Title bar */}
        <div style={{
          background: 'linear-gradient(90deg, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span>{isEs ? 'Agregar página' : 'Add page'}</span>
          <button onClick={onClose} style={{
            background: '#C0C0C0', border: '1px outset #FFF',
            color: '#000', fontFamily: F, fontSize: '10px', cursor: 'pointer',
            padding: '0 4px', lineHeight: '14px',
          }}>✕</button>
        </div>

        <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {/* Drop zone */}
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: `2px dashed ${dragOver ? '#000080' : '#808080'}`,
              background: dragOver ? '#E0E8FF' : '#F0F0F0',
              padding: '16px', textAlign: 'center',
              cursor: 'pointer', fontFamily: F, fontSize: '11px',
              color: '#444',
            }}
          >
            {file
              ? `📄 ${file.name}`
              : (isEs ? 'Arrastrá una imagen aquí o hacé clic para elegir' : 'Drag an image here or click to choose')}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={e => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); }}
            />
          </div>

          {/* Chapter */}
          <label style={{ fontFamily: F, fontSize: '11px', color: '#333' }}>
            {isEs ? 'Capítulo (opcional)' : 'Chapter (optional)'}
            <input
              type="text"
              value={chapter}
              onChange={e => setChapter(e.target.value)}
              disabled={busy}
              style={{
                display: 'block', width: '100%', boxSizing: 'border-box',
                marginTop: '2px', fontFamily: F, fontSize: '11px',
                border: '2px inset #808080', padding: '2px 4px', background: '#FFF',
              }}
            />
          </label>

          {/* Caption ES / EN */}
          <label style={{ fontFamily: F, fontSize: '11px', color: '#333' }}>
            {isEs ? 'Leyenda (español)' : 'Caption (Spanish)'}
            <input
              type="text"
              value={captionEs}
              onChange={e => setCaptionEs(e.target.value)}
              disabled={busy}
              style={{
                display: 'block', width: '100%', boxSizing: 'border-box',
                marginTop: '2px', fontFamily: F, fontSize: '11px',
                border: '2px inset #808080', padding: '2px 4px', background: '#FFF',
              }}
            />
          </label>
          <label style={{ fontFamily: F, fontSize: '11px', color: '#333' }}>
            {isEs ? 'Leyenda (inglés)' : 'Caption (English)'}
            <input
              type="text"
              value={captionEn}
              onChange={e => setCaptionEn(e.target.value)}
              disabled={busy}
              style={{
                display: 'block', width: '100%', boxSizing: 'border-box',
                marginTop: '2px', fontFamily: F, fontSize: '11px',
                border: '2px inset #808080', padding: '2px 4px', background: '#FFF',
              }}
            />
          </label>

          {/* Annotation ES / EN */}
          <label style={{ fontFamily: F, fontSize: '11px', color: '#333' }}>
            {isEs ? 'Anotación (español)' : 'Annotation (Spanish)'}
            <textarea
              value={annotationEs}
              onChange={e => setAnnotationEs(e.target.value)}
              disabled={busy}
              rows={2}
              style={{
                display: 'block', width: '100%', boxSizing: 'border-box',
                marginTop: '2px', fontFamily: F, fontSize: '11px',
                border: '2px inset #808080', padding: '2px 4px', background: '#FFF',
                resize: 'vertical',
              }}
            />
          </label>
          <label style={{ fontFamily: F, fontSize: '11px', color: '#333' }}>
            {isEs ? 'Anotación (inglés)' : 'Annotation (English)'}
            <textarea
              value={annotationEn}
              onChange={e => setAnnotationEn(e.target.value)}
              disabled={busy}
              rows={2}
              style={{
                display: 'block', width: '100%', boxSizing: 'border-box',
                marginTop: '2px', fontFamily: F, fontSize: '11px',
                border: '2px inset #808080', padding: '2px 4px', background: '#FFF',
                resize: 'vertical',
              }}
            />
          </label>

          {errorMsg && (
            <div style={{ fontFamily: F, fontSize: '10px', color: '#900', background: '#FFE0E0', padding: '4px 6px', border: '1px solid #F00' }}>
              {errorMsg}
            </div>
          )}

          {status === 'done' && (
            <div style={{ fontFamily: F, fontSize: '10px', color: '#060', background: '#E0FFE0', padding: '4px 6px', border: '1px solid #0A0' }}>
              {isEs ? '✓ Guardado' : '✓ Saved'}
            </div>
          )}

          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', marginTop: '4px' }}>
            <button
              onClick={onClose}
              disabled={busy}
              style={{
                fontFamily: F, fontSize: '11px', padding: '3px 12px',
                border: '2px outset #DFDFDF', background: '#C0C0C0', cursor: 'pointer',
              }}
            >
              {isEs ? 'Cancelar' : 'Cancel'}
            </button>
            <button
              onClick={handleSubmit}
              disabled={!file || busy}
              style={{
                fontFamily: F, fontSize: '11px', padding: '3px 12px',
                border: '2px outset #DFDFDF',
                background: !file || busy ? '#A0A0A0' : '#C0C0C0',
                cursor: !file || busy ? 'default' : 'pointer',
              }}
            >
              {status === 'uploading' ? (isEs ? 'Subiendo…' : 'Uploading…')
                : status === 'saving' ? (isEs ? 'Guardando…' : 'Saving…')
                : (isEs ? 'Agregar' : 'Add')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Admin edit sidebar ─────────────────────────────────────────────────────────

function AdminEditPanel({
  isEs,
  pages,
  currentIdx,
  onDelete,
  onPatch,
  onReorder,
}: {
  isEs: boolean;
  pages: SketchbookPage[];
  currentIdx: number;
  onDelete: (id: number) => void;
  onPatch: (id: number, fields: Partial<Pick<SketchbookPage, 'chapter' | 'captionEs' | 'captionEn' | 'annotationEs' | 'annotationEn'>>) => void;
  onReorder: (order: { id: number; sortOrder: number }[], previousPages: SketchbookPage[]) => void;
}) {
  const page = pages[currentIdx];
  const [editChapter, setEditChapter] = useState(page?.chapter ?? '');
  const [editCaptionEs, setEditCaptionEs] = useState(page?.captionEs ?? '');
  const [editCaptionEn, setEditCaptionEn] = useState(page?.captionEn ?? '');
  const [editAnnotationEs, setEditAnnotationEs] = useState(page?.annotationEs ?? '');
  const [editAnnotationEn, setEditAnnotationEn] = useState(page?.annotationEn ?? '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  useEffect(() => {
    setEditChapter(page?.chapter ?? '');
    setEditCaptionEs(page?.captionEs ?? '');
    setEditCaptionEn(page?.captionEn ?? '');
    setEditAnnotationEs(page?.annotationEs ?? '');
    setEditAnnotationEn(page?.annotationEn ?? '');
    setSaveError('');
    setDeleteError('');
  }, [page?.id]);

  async function handleSave() {
    if (!page) return;
    setSaving(true);
    setSaveError('');
    try {
      const res = await fetch(`/api/sketchbook/pages/${page.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapter: editChapter.trim() || null,
          captionEs: editCaptionEs.trim() || null,
          captionEn: editCaptionEn.trim() || null,
          annotationEs: editAnnotationEs.trim() || null,
          annotationEn: editAnnotationEn.trim() || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        setSaveError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      onPatch(page.id, {
        chapter: editChapter.trim() || null,
        captionEs: editCaptionEs.trim() || null,
        captionEn: editCaptionEn.trim() || null,
        annotationEs: editAnnotationEs.trim() || null,
        annotationEn: editAnnotationEn.trim() || null,
      });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!page) return;
    if (!window.confirm(isEs ? '¿Eliminar esta página?' : 'Delete this page?')) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/sketchbook/pages/${page.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        setDeleteError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      onDelete(page.id);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setDeleting(false);
    }
  }

  // Drag-to-reorder in the list
  function handleDragStart(idx: number) { setDragIdx(idx); }
  function handleDragOver(e: React.DragEvent, idx: number) { e.preventDefault(); setOverIdx(idx); }
  function handleDrop(e: React.DragEvent, idx: number) {
    e.preventDefault();
    if (dragIdx === null || dragIdx === idx) { setDragIdx(null); setOverIdx(null); return; }
    const previous = [...pages];
    const reordered = [...pages];
    const [moved] = reordered.splice(dragIdx, 1);
    reordered.splice(idx, 0, moved);
    const order = reordered.map((p, i) => ({ id: p.id, sortOrder: i + 1 }));
    onReorder(order, previous);
    setDragIdx(null);
    setOverIdx(null);
  }

  return (
    <div style={{
      width: '200px', flexShrink: 0,
      background: '#C0C0C0',
      borderLeft: '2px inset #808080',
      display: 'flex', flexDirection: 'column',
      fontFamily: F, fontSize: '10px',
      overflowY: 'auto',
    }}>
      {/* Page list */}
      <div style={{ padding: '6px', borderBottom: '1px solid #808080' }}>
        <div style={{ fontWeight: 'bold', marginBottom: '4px', fontSize: '10px' }}>
          {isEs ? 'Orden de páginas' : 'Page order'}
        </div>
        {pages.map((p, i) => (
          <div
            key={p.id}
            draggable
            onDragStart={() => handleDragStart(i)}
            onDragOver={e => handleDragOver(e, i)}
            onDrop={e => handleDrop(e, i)}
            style={{
              display: 'flex', alignItems: 'center', gap: '4px',
              padding: '3px 4px',
              background: i === currentIdx ? '#000080' : overIdx === i ? '#D0D0F8' : 'transparent',
              color: i === currentIdx ? '#FFF' : '#000',
              cursor: 'grab',
              border: overIdx === i && dragIdx !== i ? '1px dashed #000080' : '1px solid transparent',
            }}
          >
            <span style={{ opacity: 0.5, fontSize: '9px' }}>⠿</span>
            <img
              src={p.src}
              alt=""
              style={{ width: 28, height: 28, objectFit: 'cover', border: '1px solid #808080', flexShrink: 0 }}
            />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, fontSize: '9px' }}>
              {i + 1}{p.chapter ? ` · ${p.chapter}` : ''}
            </span>
          </div>
        ))}
      </div>

      {/* Edit current page metadata */}
      {page && (
        <div style={{ padding: '6px', display: 'flex', flexDirection: 'column', gap: '5px', flex: 1 }}>
          <div style={{ fontWeight: 'bold', fontSize: '10px', marginBottom: '2px' }}>
            {isEs ? `Página ${currentIdx + 1}` : `Page ${currentIdx + 1}`}
          </div>

          {[
            { label: isEs ? 'Capítulo' : 'Chapter', value: editChapter, set: setEditChapter },
            { label: isEs ? 'Leyenda ES' : 'Caption ES', value: editCaptionEs, set: setEditCaptionEs },
            { label: isEs ? 'Leyenda EN' : 'Caption EN', value: editCaptionEn, set: setEditCaptionEn },
            { label: isEs ? 'Anotación ES' : 'Annotation ES', value: editAnnotationEs, set: setEditAnnotationEs },
            { label: isEs ? 'Anotación EN' : 'Annotation EN', value: editAnnotationEn, set: setEditAnnotationEn },
          ].map(({ label, value, set }) => (
            <label key={label} style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
              <span style={{ opacity: 0.7 }}>{label}</span>
              <input
                type="text"
                value={value}
                onChange={e => set(e.target.value)}
                style={{
                  fontFamily: F, fontSize: '10px',
                  border: '2px inset #808080', padding: '1px 3px',
                  background: '#FFF', width: '100%', boxSizing: 'border-box',
                }}
              />
            </label>
          ))}

          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              fontFamily: F, fontSize: '10px', padding: '2px 8px',
              border: '2px outset #DFDFDF', background: '#C0C0C0',
              cursor: saving ? 'default' : 'pointer',
            }}
          >
            {saving ? (isEs ? 'Guardando…' : 'Saving…') : (isEs ? 'Guardar' : 'Save')}
          </button>

          {saveError && (
            <div style={{
              fontFamily: F, fontSize: '9px', color: '#900',
              background: '#FFE0E0', padding: '2px 4px',
              border: '1px solid #F00', wordBreak: 'break-word',
            }}>{saveError}</div>
          )}

          <button
            onClick={handleDelete}
            disabled={deleting}
            style={{
              fontFamily: F, fontSize: '10px', padding: '2px 8px',
              border: '2px outset #DFDFDF', background: '#C0C0C0',
              cursor: deleting ? 'default' : 'pointer',
              color: '#800000',
            }}
          >
            {deleting ? (isEs ? 'Eliminando…' : 'Deleting…') : (isEs ? 'Eliminar página' : 'Delete page')}
          </button>

          {deleteError && (
            <div style={{
              fontFamily: F, fontSize: '9px', color: '#900',
              background: '#FFE0E0', padding: '2px 4px',
              border: '1px solid #F00', wordBreak: 'break-word',
            }}>{deleteError}</div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function Sketchbook() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const { user } = useAuth();
  const isAdmin = !!user;

  const [source, setSource] = useState<PageSource>({ kind: 'static', srcs: STATIC_PAGES });
  const [idx, setIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [leftHover, setLeftHover] = useState(false);
  const [rightHover, setRightHover] = useState(false);

  // ── Fetch from API ──────────────────────────────────────────────────────
  const loadPages = useCallback(async () => {
    try {
      const res = await fetch('/api/sketchbook/pages', { credentials: 'include' });
      if (!res.ok) return;
      const pages = await res.json() as SketchbookPage[];
      if (pages.length > 0) {
        setSource({ kind: 'db', pages });
        setIdx(i => Math.min(i, pages.length - 1));
      }
      // If DB is empty, stay with static pages
    } catch {
      // Network error — stay with static
    }
  }, []);

  useEffect(() => { loadPages(); }, [loadPages]);

  // ── Derived values ──────────────────────────────────────────────────────
  const total = source.kind === 'db' ? source.pages.length : source.srcs.length;
  const src   = source.kind === 'db' ? source.pages[idx]?.src : source.srcs[idx];
  const currentPage = source.kind === 'db' ? source.pages[idx] : null;

  const caption = currentPage
    ? ((!isEs && currentPage.captionEn) ? currentPage.captionEn : currentPage.captionEs) ?? null
    : null;
  const annotation = currentPage
    ? ((!isEs && currentPage.annotationEn) ? currentPage.annotationEn : currentPage.annotationEs) ?? null
    : null;
  const chapter = currentPage?.chapter ?? null;

  const prev = useCallback(() => setIdx(i => (i > 0 ? i - 1 : i)), []);
  const next = useCallback(() => setIdx(i => (i < total - 1 ? i + 1 : i)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setZoomed(false); return; }
      if (e.key === 'ArrowLeft') { prev(); return; }
      if (e.key === 'ArrowRight') { next(); return; }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next]);

  // ── Admin mutations ─────────────────────────────────────────────────────
  function handlePageAdded(page: SketchbookPage) {
    setSource(prev => {
      const pages = prev.kind === 'db' ? [...prev.pages, page] : [page];
      // Navigate to newly added page (last)
      setIdx(pages.length - 1);
      return { kind: 'db', pages };
    });
  }

  function handleDelete(id: number) {
    if (source.kind !== 'db') return;
    const pages = source.pages.filter(p => p.id !== id);
    setSource(pages.length > 0 ? { kind: 'db', pages } : { kind: 'static', srcs: STATIC_PAGES });
    setIdx(i => Math.max(0, Math.min(i, (pages.length || STATIC_PAGES.length) - 1)));
  }

  function handlePatch(id: number, fields: Partial<SketchbookPage>) {
    if (source.kind !== 'db') return;
    setSource({
      kind: 'db',
      pages: source.pages.map(p => p.id === id ? { ...p, ...fields } : p),
    });
  }

  async function handleReorder(order: { id: number; sortOrder: number }[], previousPages: SketchbookPage[]) {
    if (source.kind !== 'db') return;
    // Optimistic: apply the new order immediately
    const idToOrder = new Map(order.map(o => [o.id, o.sortOrder]));
    const reordered = [...source.pages].sort((a, b) => (idToOrder.get(a.id) ?? a.sortOrder) - (idToOrder.get(b.id) ?? b.sortOrder));
    setSource({ kind: 'db', pages: reordered });
    // Persist — roll back on failure
    try {
      const res = await fetch('/api/sketchbook/pages/reorder', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order }),
      });
      if (!res.ok) {
        // Roll back to the order before the drag
        setSource({ kind: 'db', pages: previousPages });
      }
    } catch {
      setSource({ kind: 'db', pages: previousPages });
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <div style={{
      width: '100%', height: '100%',
      background: '#18181C',
      display: 'flex',
      userSelect: 'none',
      position: 'relative',
      overflow: 'hidden',
    }}>

      {/* ── Admin toolbar ─────────────────────────────────────────────────── */}
      {isAdmin && (
        <div style={{
          position: 'absolute', top: 6, right: 6,
          zIndex: 20,
          display: 'flex', gap: '4px',
        }}>
          <button
            onClick={() => setShowUpload(true)}
            style={{
              fontFamily: F, fontSize: '10px',
              padding: '2px 8px',
              border: '2px outset #DFDFDF',
              background: '#C0C0C0',
              cursor: 'pointer',
            }}
          >
            {isEs ? '+ Agregar página' : '+ Add page'}
          </button>
          {source.kind === 'db' && source.pages.length > 0 && (
            <button
              onClick={() => setEditMode(m => !m)}
              style={{
                fontFamily: F, fontSize: '10px',
                padding: '2px 8px',
                border: `2px ${editMode ? 'inset' : 'outset'} #DFDFDF`,
                background: editMode ? '#A0A0FF' : '#C0C0C0',
                cursor: 'pointer',
              }}
            >
              {editMode ? (isEs ? 'Cerrar editor' : 'Close editor') : (isEs ? 'Editar' : 'Edit')}
            </button>
          )}
        </div>
      )}

      {/* ── Main viewer area ───────────────────────────────────────────────── */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        minWidth: 0,
      }}>

        {/* Page image — gatefold for the floor spread, regular for others */}
        {src && src.includes(FLOOR_SPREAD_SRC_FRAGMENT) ? (
          <div key={src} style={{
            position: 'absolute', inset: 0,
            // leave room for the caption bar at the bottom if needed
            bottom: caption || annotation || chapter ? 60 : 0,
          }}>
            <GatefoldViewer src={src} isEs={isEs} />
          </div>
        ) : src && (
          <img
            key={src}
            src={src}
            alt={isEs ? `Página ${idx + 1}` : `Page ${idx + 1}`}
            loading="eager"
            onClick={() => setZoomed(true)}
            style={{
              maxWidth: 'calc(100% - 80px)',
              maxHeight: caption || annotation || chapter ? 'calc(100% - 80px)' : 'calc(100% - 36px)',
              objectFit: 'contain',
              display: 'block',
              cursor: 'zoom-in',
              boxShadow: '0 2px 24px rgba(0,0,0,0.6)',
            }}
          />
        )}

        {/* Chapter / caption / annotation */}
        {(chapter || caption || annotation) && (
          <div style={{
            position: 'absolute', bottom: 24, left: 48, right: editMode ? 216 : 48,
            textAlign: 'center',
            pointerEvents: 'none',
          }}>
            {chapter && (
              <div style={{
                fontFamily: "'Times New Roman', Georgia, serif",
                fontSize: '9px', letterSpacing: '0.12em',
                color: 'rgba(255,255,255,0.35)',
                textTransform: 'uppercase', marginBottom: '2px',
              }}>{chapter}</div>
            )}
            {caption && (
              <div style={{
                fontFamily: "'Times New Roman', Georgia, serif",
                fontSize: '11px', color: 'rgba(255,255,255,0.55)',
                fontStyle: 'italic',
              }}>{caption}</div>
            )}
            {annotation && (
              <div style={{
                fontFamily: F,
                fontSize: '9px', color: 'rgba(255,255,255,0.35)',
                marginTop: '3px',
              }}>{annotation}</div>
            )}
          </div>
        )}

        {/* Prev arrow */}
        {idx > 0 && (
          <button
            onMouseEnter={() => setLeftHover(true)}
            onMouseLeave={() => setLeftHover(false)}
            onClick={prev}
            aria-label={isEs ? 'Página anterior' : 'Previous page'}
            style={{
              position: 'absolute', left: 0, top: 0,
              width: 40, height: '100%',
              background: 'none', border: 'none', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: leftHover ? 0.7 : 0.2,
              transition: 'opacity 0.15s',
              color: '#fff', fontSize: 20,
            }}
          >‹</button>
        )}

        {/* Next arrow */}
        {idx < total - 1 && (
          <button
            onMouseEnter={() => setRightHover(true)}
            onMouseLeave={() => setRightHover(false)}
            onClick={next}
            aria-label={isEs ? 'Página siguiente' : 'Next page'}
            style={{
              position: 'absolute', right: editMode ? 208 : 0, top: 0,
              width: 40, height: '100%',
              background: 'none', border: 'none', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: rightHover ? 0.7 : 0.2,
              transition: 'opacity 0.15s',
              color: '#fff', fontSize: 20,
            }}
          >›</button>
        )}

        {/* Page counter */}
        <div style={{
          position: 'absolute', bottom: 8, left: 0, right: 0,
          textAlign: 'center',
          fontFamily: 'Arial, sans-serif',
          fontSize: 10,
          color: 'rgba(255,255,255,0.28)',
          letterSpacing: '0.08em',
          pointerEvents: 'none',
        }}>
          {idx + 1} / {total}
          {source.kind === 'static' && isAdmin && (
            <span style={{ marginLeft: 8, opacity: 0.5 }}>
              {isEs ? '(páginas estáticas)' : '(static pages)'}
            </span>
          )}
        </div>

        {/* Zoom overlay */}
        {zoomed && (
          <div
            onClick={() => setZoomed(false)}
            style={{
              position: 'absolute', inset: 0, zIndex: 100,
              background: 'rgba(10,10,12,0.95)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'zoom-out', overflow: 'auto',
            }}
          >
            <img
              src={src}
              alt={isEs ? `Página ${idx + 1} — zoom` : `Page ${idx + 1} — zoom`}
              style={{
                maxWidth: '96%', maxHeight: '96%',
                objectFit: 'contain', display: 'block',
                boxShadow: '0 4px 40px rgba(0,0,0,0.8)',
              }}
            />
          </div>
        )}
      </div>

      {/* ── Admin edit panel ───────────────────────────────────────────────── */}
      {isAdmin && editMode && source.kind === 'db' && source.pages.length > 0 && (
        <AdminEditPanel
          isEs={isEs}
          pages={source.pages}
          currentIdx={idx}
          onDelete={handleDelete}
          onPatch={handlePatch}
          onReorder={handleReorder}
        />
      )}

      {/* ── Upload modal ───────────────────────────────────────────────────── */}
      {showUpload && (
        <AdminUploadModal
          isEs={isEs}
          onClose={() => setShowUpload(false)}
          onSuccess={handlePageAdded}
        />
      )}
    </div>
  );
}
