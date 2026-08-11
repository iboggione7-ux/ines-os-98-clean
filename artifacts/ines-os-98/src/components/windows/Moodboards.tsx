import { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '@/context/LanguageContext';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

// ─── Inspiration Boards (external references, visual research) ────────────────
const INSPIRATION_IMAGES: { src: string; label: string; labelEs: string }[] = [
  { src: '/inspiration/insp-01.jpg', label: 'romantic details',        labelEs: 'detalles románticos' },
  { src: '/inspiration/insp-19.jpg', label: 'colour palette',          labelEs: 'paleta de color' },
  { src: '/inspiration/insp-06.jpg', label: 'couture embroidery',      labelEs: 'bordado couture' },
  { src: '/inspiration/insp-20.jpg', label: 'soft textures',           labelEs: 'texturas suaves' },
  { src: '/inspiration/insp-12.jpg', label: 'editorial mood',          labelEs: 'mood editorial' },
  { src: '/inspiration/insp-21.jpg', label: 'floral references',       labelEs: 'referencias florales' },
  { src: '/inspiration/insp-02.jpg', label: 'silhouette study',        labelEs: 'estudio de silueta' },
  { src: '/inspiration/insp-22.jpg', label: 'vintage inspiration',     labelEs: 'inspiración vintage' },
  { src: '/inspiration/insp-07.jpg', label: 'fabric drape',            labelEs: 'caída del tejido' },
  { src: '/inspiration/insp-23.jpg', label: 'couture construction',    labelEs: 'construcción couture' },
  { src: '/inspiration/insp-13.jpg', label: 'colour story: rose',      labelEs: 'historia de color: rosa' },
  { src: '/inspiration/insp-24.jpg', label: 'haute couture gown',      labelEs: 'vestido alta costura' },
  { src: '/inspiration/insp-03.jpg', label: 'textile detail',          labelEs: 'detalle textil' },
  { src: '/inspiration/insp-25.jpg', label: 'fashion photography',     labelEs: 'fotografía de moda' },
  { src: '/inspiration/insp-08.jpg', label: 'sculptural form',         labelEs: 'forma escultórica' },
  { src: '/inspiration/insp-26.jpg', label: 'lace & delicacy',         labelEs: 'encaje y delicadeza' },
  { src: '/inspiration/insp-14.jpg', label: 'colour story: cream',     labelEs: 'historia de color: crema' },
  { src: '/inspiration/insp-27.jpg', label: 'movement & flow',         labelEs: 'movimiento y flujo' },
  { src: '/inspiration/insp-04.jpg', label: 'runway reference',        labelEs: 'referencia de pasarela' },
  { src: '/inspiration/insp-28.jpg', label: 'surface ornamentation',   labelEs: 'ornamentación superficial' },
  { src: '/inspiration/insp-09.jpg', label: 'moodboard: femininity',   labelEs: 'moodboard: feminidad' },
  { src: '/inspiration/insp-29.jpg', label: 'nature & organic',        labelEs: 'naturaleza y orgánico' },
  { src: '/inspiration/insp-15.jpg', label: 'colour story: blush',     labelEs: 'historia de color: empolvado' },
  { src: '/inspiration/insp-30.jpg', label: 'craftsmanship detail',    labelEs: 'detalle artesanal' },
  { src: '/inspiration/insp-05.jpg', label: 'layering & volume',       labelEs: 'capas y volumen' },
  { src: '/inspiration/insp-31.jpg', label: 'dreamy editorial',        labelEs: 'editorial de ensueño' },
  { src: '/inspiration/insp-10.jpg', label: 'moodboard: poetry',       labelEs: 'moodboard: poesía' },
  { src: '/inspiration/insp-32.jpg', label: 'pinterest find',          labelEs: 'hallazgo de pinterest' },
  { src: '/inspiration/insp-16.jpg', label: 'colour story: lilac',     labelEs: 'historia de color: lila' },
  { src: '/inspiration/insp-11.jpg', label: 'embellishment closeup',   labelEs: 'detalle de adorno' },
  { src: '/inspiration/insp-17.jpg', label: 'material exploration',    labelEs: 'exploración de materiales' },
  { src: '/inspiration/insp-18.jpg', label: 'moodboard: tenderness',   labelEs: 'moodboard: ternura' },
];

// ─── My Moodboards (created during design process) ────────────────────────────
const MY_MOODBOARDS: { src: string; label: string; labelEs: string }[] = [
  { src: '/moodboards/mood-01.png', label: 'moodboard 01', labelEs: 'moodboard 01' },
  { src: '/moodboards/mood-05.png', label: 'moodboard 05', labelEs: 'moodboard 05' },
  { src: '/moodboards/mood-02.png', label: 'moodboard 02', labelEs: 'moodboard 02' },
  { src: '/moodboards/mood-06.png', label: 'moodboard 06', labelEs: 'moodboard 06' },
  { src: '/moodboards/mood-03.png', label: 'moodboard 03', labelEs: 'moodboard 03' },
  { src: '/moodboards/mood-07.png', label: 'moodboard 07', labelEs: 'moodboard 07' },
  { src: '/moodboards/mood-04.png', label: 'moodboard 04', labelEs: 'moodboard 04' },
  { src: '/moodboards/mood-08.png', label: 'moodboard 08', labelEs: 'moodboard 08' },
  { src: '/moodboards/mood-09.png', label: 'moodboard 09', labelEs: 'moodboard 09' },
  { src: '/moodboards/mood-10.png', label: 'moodboard 10', labelEs: 'moodboard 10' },
  { src: '/moodboards/mood-11.png', label: 'moodboard 11', labelEs: 'moodboard 11' },
  { src: '/moodboards/mood-12.png', label: 'moodboard 12', labelEs: 'moodboard 12' },
];

// ─── Shared lightbox ──────────────────────────────────────────────────────────
function Lightbox({
  images,
  index,
  isEs,
  titleLabel,
  onClose,
  onPrev,
  onNext,
}: {
  images:     { src: string; label: string; labelEs: string }[];
  index:      number;
  isEs:       boolean;
  titleLabel: string;
  onClose:    () => void;
  onPrev:     () => void;
  onNext:     () => void;
}) {
  const item = images[index];
  const caption = isEs ? item.labelEs : item.label;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.88)',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', zIndex: 9999,
      }}
    >
      {/* Prev */}
      <button
        onClick={e => { e.stopPropagation(); onPrev(); }}
        style={{
          position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)',
          fontFamily: F, fontSize: '18px', background: '#C0C0C0',
          border: '2px outset #DFDFDF', cursor: index === 0 ? 'default' : 'pointer',
          padding: '4px 10px', zIndex: 10000, opacity: index === 0 ? 0.4 : 1,
        }}
      >◀</button>

      {/* Viewer */}
      <div onClick={e => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {/* Win98 title bar */}
        <div style={{
          background: 'linear-gradient(to right, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 8px', width: '100%', boxSizing: 'border-box',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span>🖼️ {titleLabel}</span>
          <button
            onClick={onClose}
            style={{
              background: '#D4D0C8', border: '2px outset #FFF',
              fontFamily: F, fontSize: '10px', cursor: 'pointer', padding: '1px 5px', lineHeight: 1,
            }}
          >✕</button>
        </div>

        <img
          src={item.src}
          alt={caption}
          style={{ maxHeight: '72vh', maxWidth: '78vw', border: '2px solid #808080', display: 'block' }}
        />

        {/* Caption bar */}
        <div style={{
          background: '#D4D0C8', borderTop: '1px solid #808080',
          padding: '4px 10px', width: '100%', boxSizing: 'border-box',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span style={{ fontFamily: F, fontSize: '10px', color: '#333', fontStyle: 'italic' }}>
            {caption}
          </span>
          <span style={{ fontFamily: F, fontSize: '10px', color: '#666' }}>
            {index + 1} / {images.length}
          </span>
        </div>
      </div>

      {/* Next */}
      <button
        onClick={e => { e.stopPropagation(); onNext(); }}
        style={{
          position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)',
          fontFamily: F, fontSize: '18px', background: '#C0C0C0',
          border: '2px outset #DFDFDF', cursor: index === images.length - 1 ? 'default' : 'pointer',
          padding: '4px 10px', zIndex: 10000, opacity: index === images.length - 1 ? 0.4 : 1,
        }}
      >▶</button>
    </div>
  );
}

// ─── Thumbnail ────────────────────────────────────────────────────────────────
function Thumb({
  src, onClick,
}: { src: string; onClick: () => void }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ cursor: 'pointer', breakInside: 'avoid', marginBottom: '8px' }}
    >
      <div style={{
        border: '2px solid',
        borderColor: hovered ? '#000080 #DFDFDF #DFDFDF #000080' : '#FFFFFF #808080 #808080 #FFFFFF',
        background: '#C0C0C0',
        padding: '2px',
        transition: 'border-color 0.1s',
      }}>
        <img
          src={src}
          alt=""
          loading="lazy"
          style={{ width: '100%', display: 'block', border: '1px solid #808080' }}
        />
      </div>
    </div>
  );
}

// ─── Section title (same style for both sections) ─────────────────────────────
function SectionTitle({ label, first }: { label: string; first?: boolean }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '10px',
      margin: first ? '0 0 12px' : '20px 0 12px',
    }}>
      <div style={{ flex: 1, borderTop: '2px dashed #C0B8B8' }} />
      <span style={{
        fontFamily: F, fontSize: '12px', fontWeight: 'bold',
        color: '#444', whiteSpace: 'nowrap', padding: '0 4px',
      }}>
        {label}
      </span>
      <div style={{ flex: 1, borderTop: '2px dashed #C0B8B8' }} />
    </div>
  );
}


// ─── Main export ──────────────────────────────────────────────────────────────
export function Moodboards() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';

  const [inspLightbox, setInspLightbox] = useState<number | null>(null);
  const [myLightbox,   setMyLightbox]   = useState<number | null>(null);

  // Keyboard navigation
  const handleKey = useCallback((e: KeyboardEvent) => {
    if (inspLightbox !== null) {
      if (e.key === 'Escape')     setInspLightbox(null);
      if (e.key === 'ArrowLeft')  setInspLightbox(i => i !== null ? Math.max(0, i - 1) : null);
      if (e.key === 'ArrowRight') setInspLightbox(i => i !== null ? Math.min(INSPIRATION_IMAGES.length - 1, i + 1) : null);
    }
    if (myLightbox !== null) {
      if (e.key === 'Escape')     setMyLightbox(null);
      if (e.key === 'ArrowLeft')  setMyLightbox(i => i !== null ? Math.max(0, i - 1) : null);
      if (e.key === 'ArrowRight') setMyLightbox(i => i !== null ? Math.min(MY_MOODBOARDS.length - 1, i + 1) : null);
    }
  }, [inspLightbox, myLightbox]);

  useEffect(() => {
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleKey]);

  const inspTitle = isEs ? 'Tableros de inspiración' : 'Inspiration Boards';
  const myTitle   = isEs ? 'Mis tableros'             : 'My Moodboards';

  return (
    <div style={{ padding: '12px 14px', overflowY: 'auto', height: '100%', boxSizing: 'border-box' }}>

      {/* ── Inspiration Boards ── */}
      <SectionTitle label={inspTitle} first />

      <div style={{ columnCount: 3, columnGap: '8px' }}>
        {INSPIRATION_IMAGES.map((item, i) => (
          <Thumb
            key={i}
            src={item.src}
            onClick={() => setInspLightbox(i)}
          />
        ))}
      </div>

      {/* ── My Moodboards ── */}
      <SectionTitle label={myTitle} />

      <div style={{ columnCount: 3, columnGap: '8px' }}>
        {MY_MOODBOARDS.map((item, i) => (
          <Thumb
            key={i}
            src={item.src}
            onClick={() => setMyLightbox(i)}
          />
        ))}
      </div>

      {/* ── Lightboxes ── */}
      {inspLightbox !== null && (
        <Lightbox
          images={INSPIRATION_IMAGES}
          index={inspLightbox}
          isEs={isEs}
          titleLabel={inspTitle}
          onClose={() => setInspLightbox(null)}
          onPrev={() => setInspLightbox(i => i !== null ? Math.max(0, i - 1) : null)}
          onNext={() => setInspLightbox(i => i !== null ? Math.min(INSPIRATION_IMAGES.length - 1, i + 1) : null)}
        />
      )}
      {myLightbox !== null && (
        <Lightbox
          images={MY_MOODBOARDS}
          index={myLightbox}
          isEs={isEs}
          titleLabel={myTitle}
          onClose={() => setMyLightbox(null)}
          onPrev={() => setMyLightbox(i => i !== null ? Math.max(0, i - 1) : null)}
          onNext={() => setMyLightbox(i => i !== null ? Math.min(MY_MOODBOARDS.length - 1, i + 1) : null)}
        />
      )}
    </div>
  );
}
