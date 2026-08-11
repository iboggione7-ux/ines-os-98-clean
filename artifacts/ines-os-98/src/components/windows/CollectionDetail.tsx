import { useState, useCallback, useEffect, useRef } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useWindows } from '@/context/WindowContext';
import { useAuth } from '@workspace/replit-auth-web';
import { useUpload } from '@workspace/object-storage-web';
import { Editorial, editorialNavRef } from '@/components/windows/Editorial';
import type { Collection, CollectionSection, SectionType } from '@/data/collections';

const F = "'MS Sans Serif', Tahoma, sans-serif";

// ── Small Win98 folder icon (left panel) ──────────────────────────────────────
function SmallFolder({ active, isShortcut = false }: { active: boolean; isShortcut?: boolean }) {
  const fill = active ? '#FFFFFF' : '#FFD966';
  const stroke = active ? 'rgba(255,255,255,0.5)' : '#C8A000';
  return (
    <svg width="16" height="14" viewBox="0 0 16 14" fill="none" style={{ flexShrink: 0 }}>
      <rect x="0" y="3" width="15" height="10" rx="0.5" fill={fill} stroke={stroke} strokeWidth="0.8"/>
      <rect x="0" y="1.5" width="6" height="2.5" rx="0.5" fill={fill} stroke={stroke} strokeWidth="0.8"/>
      {/* Win98 shortcut arrow overlay */}
      {isShortcut && (
        <polygon points="1,10 1,14 5,14" fill={active ? '#FFF' : '#333'} opacity="0.85"/>
      )}
    </svg>
  );
}

// ── Win98 shortcut panel (shown in right pane when editorial row is clicked) ───
function EditorialShortcutPanel({ isEs, collectionName }: { isEs: boolean; collectionName: string }) {
  return (
    <div style={{
      height: '100%', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 14,
      padding: 32, textAlign: 'center', boxSizing: 'border-box',
    }}>
      {/* Shortcut icon */}
      <div style={{ position: 'relative', display: 'inline-block' }}>
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
          {/* Camera body */}
          <rect x="6" y="16" width="36" height="26" rx="3" fill="#D4D0C8" stroke="#808080" strokeWidth="1.5"/>
          <rect x="10" y="12" width="12" height="6" rx="1" fill="#D4D0C8" stroke="#808080" strokeWidth="1.5"/>
          <circle cx="24" cy="29" r="8" fill="#888" stroke="#555" strokeWidth="1.5"/>
          <circle cx="24" cy="29" r="5" fill="#AAA"/>
          <circle cx="24" cy="29" r="2.5" fill="#666"/>
          {/* Shortcut arrow badge */}
          <rect x="28" y="30" width="14" height="14" rx="2" fill="white" stroke="#808080" strokeWidth="1"/>
          <polygon points="30,40 30,44 34,44" fill="#333"/>
          <polyline points="30,44 36,38 40,38 40,34" stroke="#333" strokeWidth="1.5" fill="none" strokeLinejoin="round"/>
        </svg>
      </div>
      <div>
        <p style={{ margin: '0 0 6px', fontFamily: F, fontSize: 12, fontWeight: 'bold', color: '#1A1A1A' }}>
          {isEs ? 'Editorial' : 'Editorial'}
        </p>
        <p style={{ margin: 0, fontFamily: F, fontSize: 11, color: '#555', lineHeight: 1.6 }}>
          {isEs
            ? `Acceso directo → Editorial de ${collectionName}`
            : `Shortcut → ${collectionName} Editorial`}
        </p>
        <p style={{ margin: '8px 0 0', fontFamily: F, fontSize: 10, color: '#888', fontStyle: 'italic' }}>
          {isEs ? 'La ventana Editorial se abrió automáticamente.' : 'The Editorial window opened automatically.'}
        </p>
      </div>
    </div>
  );
}

// ── Image placeholder shown before real images are added ──────────────────────
function Placeholder({ aspect, label }: { aspect: string; label: string }) {
  return (
    <div style={{
      aspectRatio: aspect,
      background: '#F0EDE6',
      border: '1px solid #D4CFCA',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    }}>
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <rect x="2" y="5" width="28" height="22" rx="1" stroke="#C0BCB6" strokeWidth="1.5"/>
        <circle cx="10" cy="12" r="3" stroke="#C0BCB6" strokeWidth="1.5"/>
        <path d="M2 22 L9 15 L15 21 L21 14 L30 22" stroke="#C0BCB6" strokeWidth="1.5" strokeLinejoin="round"/>
      </svg>
      <span style={{ fontSize: 10, fontFamily: F, color: '#B0ABA4' }}>{label}</span>
    </div>
  );
}

// ── Lightbox (with prev / next navigation) ───────────────────────────────────
function Lightbox({ images, index, onClose }: { images: string[]; index: number; onClose: () => void }) {
  const [idx, setIdx] = useState(index);
  const src     = images[idx];
  const canPrev = idx > 0;
  const canNext = idx < images.length - 1;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape')     { onClose(); }
      if (e.key === 'ArrowLeft')  { e.preventDefault(); if (canPrev) setIdx(i => i - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); if (canNext) setIdx(i => i + 1); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [canPrev, canNext, onClose]);

  const NAV: React.CSSProperties = {
    position: 'fixed', top: '50%', transform: 'translateY(-50%)',
    background: 'rgba(0,0,0,0.45)', color: '#FFF',
    border: '2px solid', borderColor: '#FFF #808080 #808080 #FFF',
    fontFamily: F, fontSize: 20, width: 36, height: 54,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    cursor: 'default', userSelect: 'none',
  };

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(0,0,0,0.88)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'zoom-out',
      }}
      onClick={onClose}
    >
      {canPrev && (
        <button style={{ ...NAV, left: 12 }} onClick={e => { e.stopPropagation(); setIdx(i => i - 1); }}>
          ‹
        </button>
      )}

      <img
        src={src} alt=""
        style={{ maxWidth: '88vw', maxHeight: '90vh', objectFit: 'contain', boxShadow: '0 4px 40px rgba(0,0,0,0.9)' }}
        onClick={e => e.stopPropagation()}
      />

      {canNext && (
        <button style={{ ...NAV, right: 12 }} onClick={e => { e.stopPropagation(); setIdx(i => i + 1); }}>
          ›
        </button>
      )}

      {/* Close */}
      <button
        onClick={onClose}
        style={{
          position: 'fixed', top: 12, right: 16,
          fontFamily: F, fontSize: 11,
          background: '#D4D0C8', color: '#000',
          border: '2px solid', borderColor: '#FFF #808080 #808080 #FFF',
          padding: '2px 10px', cursor: 'default',
        }}
      >
        ✕
      </button>

      {/* Counter */}
      {images.length > 1 && (
        <span style={{
          position: 'fixed', bottom: 14, left: '50%', transform: 'translateX(-50%)',
          fontFamily: F, fontSize: 11, color: '#DDD',
          background: 'rgba(0,0,0,0.5)', padding: '2px 10px',
        }}>
          {idx + 1} / {images.length}
        </span>
      )}
    </div>
  );
}

// ── Bitácora (design-process) PDF upload — admin only ─────────────────────────
function BitacoraPdfUpload({
  collectionId,
  sectionType,
  isEs,
  onSuccess,
}: {
  collectionId: string;
  sectionType: SectionType;
  isEs: boolean;
  onSuccess: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'converting' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const { uploadFile } = useUpload({
    onError: (err: Error) => {
      setErrorMsg(err.message);
      setStatus('error');
    },
  });

  async function handleFile(file: File) {
    if (!file.type.includes('pdf')) {
      setErrorMsg(isEs ? 'Solo se aceptan archivos PDF.' : 'Only PDF files are accepted.');
      setStatus('error');
      return;
    }

    setStatus('uploading');
    setErrorMsg('');

    try {
      const uploadResult = await uploadFile(file);
      if (!uploadResult) {
        setStatus('error');
        setErrorMsg(isEs ? 'Falló la subida — intentá de nuevo.' : 'Upload failed — please try again.');
        return;
      }

      setStatus('converting');
      const res = await fetch(
        `/api/collections/${encodeURIComponent(collectionId)}/sections/${sectionType}/pdf-upload`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ objectPath: uploadResult.objectPath }),
        },
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }

      setStatus('done');
      onSuccess();
      setTimeout(() => setStatus('idle'), 2000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  }

  const busy = status === 'uploading' || status === 'converting';

  const label =
    status === 'uploading'  ? (isEs ? 'Subiendo PDF…' : 'Uploading PDF…') :
    status === 'converting' ? (isEs ? 'Convirtiendo páginas…' : 'Converting pages…') :
    status === 'done'       ? (isEs ? '✓ Listo' : '✓ Done') :
                              (isEs ? '📄 Subir Bitácora (PDF)' : '📄 Upload Bitácora (PDF)');

  return (
    <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px dashed #C0BCBA' }}>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        style={{ display: 'none' }}
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }}
      />
      <button
        disabled={busy}
        onClick={() => !busy && fileInputRef.current?.click()}
        style={{
          fontFamily: F, fontSize: 11,
          background: status === 'done' ? '#C8E6C9' : '#D4D0C8',
          border: '2px solid',
          borderColor: busy ? '#D4D0C8' : '#FFF #808080 #808080 #FFF',
          padding: '3px 10px',
          cursor: busy ? 'default' : 'pointer',
          color: busy ? '#888' : '#000',
          display: 'block',
        }}
      >
        {label}
      </button>
      {status === 'error' && (
        <p style={{ margin: '6px 0 0', fontFamily: F, fontSize: 10, color: '#CC0000' }}>
          {errorMsg || (isEs ? 'Error al procesar el PDF.' : 'Error processing PDF.')}
        </p>
      )}
      <p style={{ margin: '5px 0 0', fontFamily: F, fontSize: 10, color: '#999', fontStyle: 'italic' }}>
        {isEs
          ? 'Subir un PDF reemplaza todas las páginas existentes de esta sección.'
          : 'Uploading a PDF replaces all existing pages in this section.'}
      </p>
    </div>
  );
}

// ── Section content (right panel) ─────────────────────────────────────────────
const COLS: Record<SectionType, number>   = { concept: 2, 'design-process': 2, process: 2, garments: 2, editorial: 2 };
const ASPECT: Record<SectionType, string> = { concept: '3/4', 'design-process': '3/4', process: '4/3', garments: '2/3', editorial: '3/2' };
const PLACEHOLDER_COUNT: Record<SectionType, number> = { concept: 4, 'design-process': 6, process: 4, garments: 4, editorial: 4 };

function ImageGrid({ images, cols, aspect, title, offset, onOpen }: {
  images: string[]; cols: number; aspect: string; title: string; offset: number;
  onOpen: (globalIdx: number) => void;
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 10 }}>
      {images.map((src, i) => (
        <div
          key={i}
          style={{ position: 'relative', overflow: 'hidden', border: '2px solid', borderColor: '#808080 #FFF #FFF #808080', cursor: 'zoom-in' }}
          onClick={() => onOpen(offset + i)}
        >
          <img
            src={src}
            alt={`${title} ${offset + i + 1}`}
            loading="lazy"
            style={{ width: '100%', aspectRatio: aspect, objectFit: 'cover', display: 'block' }}
          />
          <span style={{
            position: 'absolute', bottom: 4, right: 5,
            fontFamily: F, fontSize: 10, fontWeight: 'bold',
            color: '#FFF', background: 'rgba(0,0,0,0.55)',
            padding: '1px 5px', pointerEvents: 'none', letterSpacing: '0.02em',
          }}>
            {String(i + 1).padStart(2, '0')}
          </span>
        </div>
      ))}
    </div>
  );
}

function SectionContent({ section, isEs, collectionId, isAdmin, onRefresh }: {
  section: CollectionSection; isEs: boolean;
  collectionId: string; isAdmin: boolean; onRefresh: () => void;
}) {
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);

  const title   = isEs ? section.titleEs : section.titleEn;
  const desc    = isEs ? (section.descEs ?? section.descEn) : section.descEn;
  const images  = section.images ?? [];
  const groups  = section.groups;
  const cols    = COLS[section.type];
  const aspect  = ASPECT[section.type];
  const phCount = PLACEHOLDER_COUNT[section.type];
  const phLabel = isEs ? 'Próximamente' : 'Coming soon';

  // Flat list of all images in this section (used by Lightbox for cross-group nav)
  const allImages = groups ? groups.flatMap(g => g.images) : images;

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '22px 26px', boxSizing: 'border-box' }}>

      <p style={{ margin: '0 0 3px', fontWeight: 'bold', fontSize: 13, fontFamily: F }}>{title}</p>
      <div style={{ borderTop: '1px solid #D4D0CA', margin: '8px 0 16px' }} />

      {desc && (
        <p style={{ margin: '0 0 18px', fontSize: 11, lineHeight: 1.6, fontFamily: F, color: '#666', fontStyle: 'italic' }}>
          {desc}
        </p>
      )}

      {groups ? (
        /* ── Grouped layout: each group separated by a dashed divider ── */
        (() => {
          let offset = 0;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {groups.map((group, gi) => {
                const groupOffset = offset;
                offset += group.images.length;
                return (
                  <div key={gi}>
                    {gi > 0 && (
                      <div style={{ margin: '24px 0', borderTop: '2px dashed #C0BCBA', position: 'relative' }}>
                        <span style={{
                          position: 'absolute', top: -9, left: '50%', transform: 'translateX(-50%)',
                          background: '#ECE9D8', padding: '0 10px',
                          fontFamily: F, fontSize: 10, color: '#999', whiteSpace: 'nowrap',
                        }}>
                          {group.label ?? (isEs ? `Parte ${gi + 1}` : `Part ${gi + 1}`)}
                        </span>
                      </div>
                    )}
                    {gi === 0 && group.label && (
                      <p style={{ margin: '0 0 10px', fontFamily: F, fontSize: 11, fontWeight: 'bold', color: '#555' }}>
                        {group.label}
                      </p>
                    )}
                    <ImageGrid
                      images={group.images}
                      cols={cols} aspect={aspect} title={title}
                      offset={groupOffset}
                      onOpen={(idx) => setLightbox({ images: allImages, index: idx })}
                    />
                  </div>
                );
              })}
            </div>
          );
        })()
      ) : images.length === 1 ? (
        /* ── Single-image layout: fill available width, preserve aspect ratio ── */
        <div
          style={{ cursor: 'zoom-in', border: '2px solid', borderColor: '#808080 #FFF #FFF #808080', display: 'inline-block', maxWidth: '100%' }}
          onClick={() => setLightbox({ images, index: 0 })}
        >
          <img
            src={images[0]}
            alt={`${title} 1`}
            style={{ display: 'block', width: '100%', height: 'auto', maxHeight: 'calc(100vh - 200px)', objectFit: 'contain' }}
          />
        </div>
      ) : images.length > 1 ? (
        /* ── Grid layout for multiple images ── */
        <ImageGrid
          images={images} cols={cols} aspect={aspect} title={title} offset={0}
          onOpen={(idx) => setLightbox({ images, index: idx })}
        />
      ) : (
        /* ── Placeholder slots ── */
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 10 }}>
          {Array.from({ length: phCount }).map((_, i) => (
            <Placeholder key={i} aspect={aspect} label={phLabel} />
          ))}
        </div>
      )}

      {/* Admin: PDF upload for design-process (Bitácora) sections */}
      {isAdmin && section.type === 'design-process' && (
        <BitacoraPdfUpload
          collectionId={collectionId}
          sectionType={section.type}
          isEs={isEs}
          onSuccess={onRefresh}
        />
      )}

      {lightbox && <Lightbox images={lightbox.images} index={lightbox.index} onClose={() => setLightbox(null)} />}
    </div>
  );
}

// ── Overview panel shown when no section is selected ─────────────────────────
function Overview({ collection, isEs }: { collection: Collection; isEs: boolean }) {
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
  const name = isEs ? collection.nameEs : collection.nameEn;
  const desc = isEs ? (collection.descEs ?? collection.descEn) : collection.descEn;

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '22px 26px', boxSizing: 'border-box' }}>

      <p style={{ margin: '0 0 3px', fontWeight: 'bold', fontSize: 14, fontFamily: F }}>{name}</p>
      {collection.year && (
        <span style={{ fontSize: 11, color: '#777', fontFamily: F }}>{collection.year}</span>
      )}
      <div style={{ borderTop: '1px solid #D4D0CA', margin: '10px 0 20px' }} />

      <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 22, alignItems: 'start' }}>

        {/* Cover */}
        <div
          style={{ border: '2px solid', borderColor: '#808080 #FFF #FFF #808080', overflow: 'hidden', cursor: collection.cover ? 'zoom-in' : 'default' }}
          onClick={() => collection.cover && setLightbox({ images: [collection.cover], index: 0 })}
        >
          {collection.cover
            ? <img src={collection.cover} alt={name} style={{ width: '100%', aspectRatio: '2/3', objectFit: 'cover', display: 'block' }} />
            : <Placeholder aspect="2/3" label={isEs ? 'Portada' : 'Cover'} />
          }
        </div>

        {/* Description */}
        <div>
          {desc
            ? <p style={{ margin: '0 0 14px', fontSize: 12, lineHeight: 1.75, fontFamily: F, color: '#333', whiteSpace: 'pre-line' }}>{desc}</p>
            : <p style={{ margin: '0 0 14px', fontSize: 12, lineHeight: 1.75, fontFamily: F, color: '#AAA', fontStyle: 'italic' }}>
                {isEs ? 'Descripción del proyecto próximamente.' : 'Project description coming soon.'}
              </p>
          }
          <div style={{ background: '#F4F1EB', border: '1px solid #D8D4CE', padding: '8px 12px' }}>
            <p style={{ margin: 0, fontSize: 11, fontFamily: F, color: '#666' }}>
              {isEs
                ? `${collection.sections.length} carpetas en este proyecto`
                : `${collection.sections.length} folders in this project`}
            </p>
            <p style={{ margin: '4px 0 0', fontSize: 11, fontFamily: F, color: '#999' }}>
              {isEs ? 'Doble clic en una carpeta para abrirla.' : 'Click a folder on the left to open it.'}
            </p>
          </div>
        </div>
      </div>

      {lightbox && <Lightbox images={lightbox.images} index={lightbox.index} onClose={() => setLightbox(null)} />}
    </div>
  );
}

// ── Win98 toolbar nav button ──────────────────────────────────────────────────
function NavBtn({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  const [pressed, setPressed] = useState(false);
  const base: React.CSSProperties = {
    fontFamily: "'MS Sans Serif', Tahoma, sans-serif", fontSize: 13,
    minWidth: 26, height: 22, padding: '0 4px',
    cursor: disabled ? 'default' : 'default',
    background: '#D4D0C8',
    border: '2px solid',
    borderColor: disabled
      ? '#D4D0C8 #D4D0C8 #D4D0C8 #D4D0C8'
      : pressed
        ? '#808080 #FFF #FFF #808080'
        : '#FFF #808080 #808080 #FFF',
    color: disabled ? '#A0A0A0' : '#000',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    userSelect: 'none', flexShrink: 0,
  };
  return (
    <button
      style={base}
      disabled={disabled}
      onMouseDown={() => !disabled && setPressed(true)}
      onMouseUp={() => { setPressed(false); if (!disabled) onClick(); }}
      onMouseLeave={() => setPressed(false)}
    >
      {label}
    </button>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function CollectionDetail({ collection, onBack, onRefresh }: {
  collection: Collection; onBack?: () => void; onRefresh?: () => void;
}) {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const { openWindow, focusWindow } = useWindows();
  const { user } = useAuth();
  const isAdmin = !!user;

  // ── History stack (null = Overview) ──────────────────────────────────────
  const [history, setHistory] = useState<Array<SectionType | null>>([null]);
  const [histIdx, setHistIdx] = useState(0);
  const active = history[histIdx];

  const navigate = useCallback((target: SectionType | null) => {
    setHistory(prev => {
      const next = prev.slice(0, histIdx + 1);
      // Don't push duplicate entry
      if (next[next.length - 1] === target) return prev;
      return [...next, target];
    });
    setHistIdx(i => i + 1);
  }, [histIdx]);

  // Back is available inside the history stack OR at the root when caller provides onBack
  const atRoot     = histIdx === 0 && active === null;
  const canBack    = histIdx > 0 || (atRoot && !!onBack);
  const canForward = histIdx < history.length - 1;
  const goBack     = useCallback(() => {
    if (histIdx > 0) setHistIdx(i => i - 1);
    else if (atRoot && onBack) onBack();
  }, [histIdx, atRoot, onBack]);
  const goForward  = useCallback(() => { if (canForward) setHistIdx(i => i + 1); }, [canForward]);

  // Alt+Left / Alt+Right keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.altKey && e.key === 'ArrowLeft')  { e.preventDefault(); goBack(); }
      if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); goForward(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [goBack, goForward]);

  const name = isEs ? collection.nameEs : collection.nameEn;
  const activeSection = active ? collection.sections.find(s => s.type === active) ?? null : null;
  const activeSectionTitle = activeSection ? (isEs ? activeSection.titleEs : activeSection.titleEn) : null;

  // Open the specific editorial project directly — no archive root, no back button to archive
  const openEditorialShortcut = () => {
    const targetId = collection.editorialId ?? null;
    const winId = `editorial-project-${targetId ?? 'unknown'}`;
    openWindow({
      id: winId,
      title: isEs ? `Editorial — ${name}` : `Editorial — ${name}`,
      component: <Editorial initialProjectId={targetId ?? undefined} focusedMode />,
      defaultWidth: 900,
      defaultHeight: 650,
    });
    navigate('editorial');
    setTimeout(() => focusWindow(winId), 0);
  };

  const imgCount = activeSection
    ? (activeSection.groups?.reduce((a, g) => a + g.images.length, 0) ?? activeSection.images?.length ?? 0)
    : 0;

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', fontFamily: F }}>

      {/* ── Toolbar + Address bar ─────────────────────────────────────────── */}
      <div style={{
        padding: '3px 6px', borderBottom: '1px solid #ACA899',
        display: 'flex', alignItems: 'center', gap: 4,
        background: '#D4D0C8', flexShrink: 0,
      }}>
        {/* Back / Forward */}
        <NavBtn label="←" disabled={!canBack}    onClick={goBack} />
        <NavBtn label="→" disabled={!canForward} onClick={goForward} />

        {/* Divider */}
        <div style={{ width: 1, height: 18, background: '#ACA899', margin: '0 4px', flexShrink: 0 }} />

        {/* Address label + field */}
        <span style={{ fontSize: 11, color: '#555', whiteSpace: 'nowrap' }}>
          {isEs ? 'Dirección:' : 'Address:'}
        </span>
        <div style={{
          flex: 1, background: '#FFF',
          border: '2px solid', borderColor: '#808080 #DFDFDF #DFDFDF #808080',
          padding: '1px 5px', fontSize: 11, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
        }}>
          {isEs ? 'Colecciones' : 'Collections'} › {name}{activeSectionTitle ? ` › ${activeSectionTitle}` : ''}
        </div>
      </div>

      {/* ── Split pane ───────────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* Left: section list */}
        <div style={{
          width: 190, flexShrink: 0,
          borderRight: '2px solid', borderColor: '#808080 #FFF #FFF #808080',
          overflowY: 'auto', background: '#F0EDE6',
        }}>

          {/* Overview row */}
          <NavRow
            label={isEs ? 'Vista general' : 'Overview'}
            active={active === null}
            empty={false}
            isEs={isEs}
            onClick={() => navigate(null)}
            isOverview
          />

          {/* Section rows */}
          {collection.sections.filter(s => s.type !== 'editorial' || !!collection.editorialId).map(s => (
            <NavRow
              key={s.type}
              label={isEs ? s.titleEs : s.titleEn}
              active={active === s.type}
              empty={!s.images?.length && !s.descEn && !s.descEs}
              isEs={isEs}
              isShortcut={s.type === 'editorial'}
              onClick={s.type === 'editorial' ? openEditorialShortcut : () => navigate(s.type)}
            />
          ))}
        </div>

        {/* Right: content */}
        <div style={{ flex: 1, overflow: 'hidden', background: '#FFFFFF' }}>
          {active === null
            ? <Overview collection={collection} isEs={isEs} />
            : active === 'editorial'
              ? <EditorialShortcutPanel isEs={isEs} collectionName={name} />
              : activeSection
                ? <SectionContent
                    section={activeSection}
                    isEs={isEs}
                    collectionId={collection.id}
                    isAdmin={isAdmin}
                    onRefresh={onRefresh ?? (() => {})}
                  />
                : null
          }
        </div>
      </div>

      {/* ── Status bar ───────────────────────────────────────────────────── */}
      <div style={{
        borderTop: '1px solid #ACA899', padding: '2px 8px',
        fontSize: 11, color: '#444', flexShrink: 0, background: '#D4D0C8',
      }}>
        {active === null
          ? (isEs ? 'Vista general de la colección' : 'Collection overview')
          : imgCount > 0
            ? `${imgCount} ${isEs ? 'imágenes' : 'images'}`
            : (isEs ? 'Sin imágenes aún' : 'No images yet')
        }
      </div>
    </div>
  );
}

// ── Nav row (left panel item) ─────────────────────────────────────────────────
function NavRow({
  label, active, empty, onClick, isOverview, isShortcut = false,
}: {
  label: string; active: boolean; empty: boolean; isEs: boolean;
  onClick: () => void; isOverview?: boolean; isShortcut?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        padding: '5px 10px',
        cursor: 'default',
        background: active ? '#000080' : 'transparent',
        color: active ? '#FFF' : empty && !isOverview && !isShortcut ? '#AAA' : '#1A1A1A',
        borderBottom: '1px solid #E0DDD6',
        fontSize: 11,
        display: 'flex', alignItems: 'center', gap: 7,
        userSelect: 'none',
      }}
    >
      <SmallFolder active={active} isShortcut={isShortcut} />
      <span style={{ lineHeight: 1.35, fontWeight: 'bold' }}>{label}</span>
      {isShortcut && (
        <span style={{ marginLeft: 'auto', fontSize: 9, opacity: 0.6, fontStyle: 'italic' }}>
          .lnk
        </span>
      )}
    </div>
  );
}
