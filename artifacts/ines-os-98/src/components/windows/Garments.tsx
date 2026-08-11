import { useState, useCallback, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';

const F = "'MS Sans Serif', Tahoma, sans-serif";

// ── Looks data ───────────────────────────────────────────────────────────────
// Replace image paths with real ones when available
const LOOKS: { id: string; titleEn: string; titleEs: string; image: string; rot: number }[] = [
  { id: 'l1', titleEn: 'Mushroom Armor',         titleEs: 'Armadura de Hongos',      image: '/garments/look-01.jpg', rot: -2.5 },
  { id: 'l2', titleEn: 'Denim Hearts Jacket',    titleEs: 'Chaqueta Denim Corazones',image: '/garments/look-02.jpg', rot:  1.8 },
  { id: 'l3', titleEn: 'No Inspiration Today',   titleEs: 'No Inspiration Today',    image: '/garments/look-03.jpg', rot: -1.2 },
  { id: 'l4', titleEn: 'Look 04',                titleEs: 'Look 04',                 image: '/garments/look-04.jpg', rot:  2.2 },
  { id: 'l5', titleEn: 'Tango Jacket',           titleEs: 'Chaqueta Tango',          image: '/garments/look-05.jpg', rot: -1.8 },
  { id: 'l6', titleEn: 'Butterfly Top',          titleEs: 'Top Mariposa',            image: '/garments/look-06.jpg', rot:  1.5 },
  { id: 'l7', titleEn: 'Look 07',                titleEs: 'Look 07',                 image: '/garments/look-07.jpg', rot: -2.1 },
  { id: 'l8', titleEn: 'Look 08',                titleEs: 'Look 08',                 image: '/garments/look-08.jpg', rot:  1.3 },
  { id: 'l9', titleEn: 'Look 09',                titleEs: 'Look 09',                 image: '/garments/look-09.jpg', rot: -1.6 },
];

// ── Lightbox ─────────────────────────────────────────────────────────────────
function Lightbox({ look, isEs, onClose }: {
  look: typeof LOOKS[0]; isEs: boolean; onClose: () => void;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.88)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', zIndex: 9999, cursor: 'zoom-out',
    }}>
      {/* Win98 title bar */}
      <div style={{
        background: 'linear-gradient(to right,#000080,#1084D0)',
        color: '#FFF', fontFamily: F, fontSize: 11, fontWeight: 'bold',
        padding: '3px 8px', width: '60vw', maxWidth: 520, boxSizing: 'border-box',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }} onClick={e => e.stopPropagation()}>
        <span>🖼️ {isEs ? look.titleEs : look.titleEn}</span>
        <button onClick={onClose} style={{
          background: '#D4D0C8', border: '2px outset #FFF',
          fontFamily: F, fontSize: 10, cursor: 'pointer', padding: '1px 5px',
        }}>✕</button>
      </div>
      <img
        src={look.image} alt=""
        onClick={e => e.stopPropagation()}
        style={{ maxHeight: '80vh', maxWidth: '60vw', display: 'block', border: '2px solid #808080' }}
      />
    </div>
  );
}

// ── Polaroid card ─────────────────────────────────────────────────────────────
function Polaroid({ look, isEs, onOpen }: {
  look: typeof LOOKS[0]; isEs: boolean; onOpen: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onDoubleClick={onOpen}
      style={{
        cursor: 'pointer',
        transform: `rotate(${look.rot}deg) scale(${hovered ? 1.04 : 1})`,
        transition: 'transform 0.15s ease',
        display: 'inline-block',
        flexShrink: 0,
      }}
    >
      {/* Polaroid frame */}
      <div style={{
        background: '#FEFEFE',
        border: '1px solid #D0C8C0',
        boxShadow: hovered
          ? '4px 4px 12px rgba(0,0,0,0.28)'
          : '3px 3px 8px rgba(0,0,0,0.18)',
        padding: '8px 8px 28px 8px',
        width: 140,
        transition: 'box-shadow 0.15s ease',
      }}>
        {/* Photo */}
        <img
          src={look.image}
          alt=""
          draggable={false}
          style={{
            width: '100%',
            aspectRatio: '2/3',
            objectFit: 'cover',
            display: 'block',
            border: '1px solid #E0D8D0',
          }}
        />
        {/* Title */}
        <div style={{
          marginTop: 6,
          fontFamily: "'Comic Sans MS', 'Segoe Print', cursive, sans-serif",
          fontSize: 10,
          color: '#444',
          textAlign: 'center',
          lineHeight: 1.3,
          userSelect: 'none',
        }}>
          {isEs ? look.titleEs : look.titleEn}
        </div>
      </div>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────
export function Garments() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const [open, setOpen] = useState<string | null>(null);

  const openLook = useCallback((id: string) => setOpen(id), []);

  const activeLook = LOOKS.find(l => l.id === open);

  return (
    <div style={{
      height: '100%', overflowY: 'auto', padding: '24px 20px',
      boxSizing: 'border-box', background: '#F5F0EC',
    }}>
      {/* Hint */}
      <div style={{
        fontFamily: F, fontSize: 10, color: '#999', textAlign: 'center',
        marginBottom: 20, fontStyle: 'italic',
      }}>
        {isEs ? 'Doble clic para ampliar · Double-click to enlarge' : 'Double-click to enlarge'}
      </div>

      {/* Polaroid grid */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '28px 32px',
        justifyContent: 'center',
        alignItems: 'flex-start',
      }}>
        {LOOKS.map(look => (
          <Polaroid key={look.id} look={look} isEs={isEs} onOpen={() => openLook(look.id)} />
        ))}
      </div>

      {/* Lightbox */}
      {activeLook && (
        <Lightbox look={activeLook} isEs={isEs} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
