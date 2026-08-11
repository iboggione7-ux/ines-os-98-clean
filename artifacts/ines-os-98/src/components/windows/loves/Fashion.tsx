import { useLanguage } from '@/context/LanguageContext';
import { useEffect, useState } from 'react';
import { ProjectList, ProjectDetail, PROJECTS } from './FashionProjects';
import type { ProjectId } from './FashionProjects';
import { CollectionsArchive } from './CollectionsArchive';
import { LooksInspiration } from './LooksInspiration';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

const ANIMS = `
@keyframes float1 { 0%,100%{transform:rotate(-4deg) translateY(0)} 50%{transform:rotate(-2deg) translateY(-6px)} }
@keyframes float2 { 0%,100%{transform:rotate(3deg) translateY(0)} 50%{transform:rotate(5deg) translateY(-4px)} }
@keyframes float3 { 0%,100%{transform:rotate(-2deg) translateY(0)} 50%{transform:rotate(0deg) translateY(-8px)} }
@keyframes sparkle { 0%,100%{opacity:0;transform:scale(0.5)} 50%{opacity:1;transform:scale(1.2)} }
@keyframes shimmer { 0%,100%{background-position:0% 50%} 50%{background-position:100% 50%} }
@keyframes washi { 0%,100%{transform:scaleX(1)} 50%{transform:scaleX(1.02)} }
`;

type Section = 'projects' | 'editorials' | 'haute-couture' | null;

function Sparkle({ style }: { style: React.CSSProperties }) {
  return (
    <span style={{
      position: 'absolute', fontSize: '14px',
      animation: 'sparkle 2s ease-in-out infinite',
      pointerEvents: 'none', ...style,
    }}>✨</span>
  );
}

function FolderIcon({ emoji, label, onClick, active }: {
  emoji: string; label: string; onClick: () => void; active: boolean;
}) {
  return (
    <div onClick={onClick} style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px',
      cursor: 'pointer', padding: '8px 10px', minWidth: '80px',
      background: active ? '#000080' : 'transparent',
      border: active ? '1px dotted #FFFFFF' : '1px solid transparent',
      userSelect: 'none',
    }}>
      <span style={{ fontSize: '34px', lineHeight: 1 }}>{emoji}</span>
      <span style={{
        fontFamily: F, fontSize: '11px', textAlign: 'center',
        color: active ? '#FFFFFF' : '#1A1A1A', fontWeight: active ? 'bold' : 'normal',
        maxWidth: '76px', wordBreak: 'break-word', lineHeight: 1.3,
      }}>{label}</span>
    </div>
  );
}

function SubFolderItem({ emoji, label, onClick }: { emoji: string; label: string; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: '8px',
        padding: '6px 10px', cursor: onClick ? 'pointer' : 'default',
        border: '1px solid transparent', fontFamily: F, fontSize: '12px', color: '#1A1A1A',
      }}
      onMouseEnter={e => {
        const el = e.currentTarget as HTMLDivElement;
        el.style.background = '#000080'; el.style.color = '#FFF'; el.style.border = '1px dotted #FFF';
      }}
      onMouseLeave={e => {
        const el = e.currentTarget as HTMLDivElement;
        el.style.background = 'transparent'; el.style.color = '#1A1A1A'; el.style.border = '1px solid transparent';
      }}
    >
      <span style={{ fontSize: '18px' }}>{emoji}</span>
      <span>{label}</span>
    </div>
  );
}

function SectionEditorials({ isEs }: { isEs: boolean }) {
  const [folderOpen, setFolderOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const photos = Array.from({ length: 10 }, (_, i) => ({
    src: `/gallery/behind-the-seams/photo-${String(i + 1).padStart(2, '0')}.jpg`,
    label: isEs
      ? `Foto ${String(i + 1).padStart(2, '0')}`
      : `Photo ${String(i + 1).padStart(2, '0')}`,
  }));

  const folderName  = isEs ? 'Detrás de las Costuras' : 'Behind the Seams';
  const intro       = isEs
    ? 'Momentos que normalmente quedan detrás del resultado final.'
    : 'Moments that usually stay behind the final result.';
  const backLabel   = isEs ? '← Atrás' : '← Back';
  const prevLabel   = isEs ? '◄ Anterior' : '◄ Previous';
  const nextLabel   = isEs ? 'Siguiente ►' : 'Next ►';
  const closeLabel  = isEs ? 'Cerrar' : 'Close';
  const viewerTitle = (idx: number) =>
    isEs ? `Visor de imágenes — Foto ${String(idx + 1).padStart(2, '0')}` : `Image Viewer — Photo ${String(idx + 1).padStart(2, '0')}`;

  /* ── IMAGE VIEWER ── */
  if (viewerIndex !== null) {
    const photo = photos[viewerIndex];
    const hasPrev = viewerIndex > 0;
    const hasNext = viewerIndex < photos.length - 1;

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
      <div style={{ display: 'flex', flexDirection: 'column', userSelect: 'none' }}>
        {/* Viewer title bar */}
        <div style={{
          background: 'linear-gradient(to right, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span>🖼️ {viewerTitle(viewerIndex)}</span>
          <button
            onClick={() => setViewerIndex(null)}
            style={{
              background: '#D4D0C8', border: '2px outset #FFF',
              fontFamily: F, fontSize: '10px', cursor: 'pointer', padding: '1px 5px', lineHeight: 1,
            }}
          >✕</button>
        </div>

        {/* Image area */}
        <div style={{
          background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center',
          minHeight: '220px', maxHeight: '280px', overflow: 'hidden',
        }}>
          <img
            src={photo.src}
            alt={photo.label}
            style={{ maxWidth: '100%', maxHeight: '280px', objectFit: 'contain', display: 'block' }}
          />
        </div>

        {/* Status bar + navigation */}
        <div style={{
          background: '#D4D0C8', borderTop: '2px solid #808080',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '5px 10px', gap: '8px',
        }}>
          <button
            onClick={() => hasPrev && setViewerIndex(viewerIndex - 1)}
            disabled={!hasPrev}
            style={navBtn(!hasPrev)}
          >{prevLabel}</button>

          <span style={{ fontFamily: F, fontSize: '11px', color: '#333', flexShrink: 0 }}>
            {photo.label} &nbsp;·&nbsp; {viewerIndex + 1} / {photos.length}
          </span>

          <button
            onClick={() => hasNext && setViewerIndex(viewerIndex + 1)}
            disabled={!hasNext}
            style={navBtn(!hasNext)}
          >{nextLabel}</button>
        </div>

        {/* Close link */}
        <div style={{ background: '#D4D0C8', padding: '4px 10px', borderTop: '1px solid #A0A0A0' }}>
          <button
            onClick={() => setViewerIndex(null)}
            style={{ fontFamily: F, fontSize: '10px', background: 'none', border: 'none', cursor: 'pointer', color: '#000080', textDecoration: 'underline', padding: 0 }}
          >{closeLabel}</button>
        </div>
      </div>
    );
  }

  /* ── CLOSED FOLDER ── */
  if (!folderOpen) {
    return (
      <div style={{ padding: '16px 14px' }}>
        <div
          onDoubleClick={() => setFolderOpen(true)}
          onClick={() => setFolderOpen(true)}
          title={folderName}
          style={{
            display: 'inline-flex', flexDirection: 'column', alignItems: 'center',
            gap: '5px', cursor: 'pointer', padding: '8px 10px',
            border: '1px solid transparent', userSelect: 'none',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLDivElement).style.background = '#000080';
            (e.currentTarget as HTMLDivElement).style.border = '1px dotted #FFF';
            (e.currentTarget.querySelector('span.lbl') as HTMLElement).style.color = '#FFF';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLDivElement).style.background = 'transparent';
            (e.currentTarget as HTMLDivElement).style.border = '1px solid transparent';
            (e.currentTarget.querySelector('span.lbl') as HTMLElement).style.color = '#1A1A1A';
          }}
        >
          {/* Win98-style folder icon */}
          <svg width="40" height="34" viewBox="0 0 40 34">
            <rect x="0" y="8" width="40" height="26" rx="1" fill="#F0C860" stroke="#C09000" strokeWidth="1.2" />
            <rect x="0" y="5" width="16" height="6" rx="1" fill="#F0C860" stroke="#C09000" strokeWidth="1.2" />
            <rect x="1" y="9" width="38" height="24" rx="1" fill="#FFE080" stroke="#C09000" strokeWidth="0.8" />
            {/* Photos hint */}
            <rect x="8" y="15" width="8" height="11" rx="0.5" fill="#FFF" stroke="#D0B030" strokeWidth="0.7" />
            <rect x="14" y="13" width="8" height="11" rx="0.5" fill="#FFF" stroke="#D0B030" strokeWidth="0.7" />
            <rect x="20" y="15" width="8" height="11" rx="0.5" fill="#FFF" stroke="#D0B030" strokeWidth="0.7" />
          </svg>
          <span className="lbl" style={{
            fontFamily: F, fontSize: '10px', color: '#1A1A1A',
            textAlign: 'center', maxWidth: '90px', lineHeight: 1.3,
          }}>
            {folderName}
          </span>
        </div>
      </div>
    );
  }

  /* ── THUMBNAIL GRID ── */
  return (
    <div style={{ padding: '10px 12px' }}>
      {/* Back button */}
      <button
        onClick={() => setFolderOpen(false)}
        style={{
          fontFamily: F, fontSize: '10px', background: 'none', border: 'none',
          cursor: 'pointer', color: '#000080', textDecoration: 'underline',
          padding: '0 0 8px', display: 'block',
        }}
      >{backLabel}</button>

      {/* Intro */}
      <p style={{
        fontFamily: SERIF, fontSize: '11px', fontStyle: 'italic',
        color: '#505050', margin: '0 0 12px', lineHeight: 1.55,
      }}>
        {intro}
      </p>

      {/* Thumbnails */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gap: '10px',
      }}>
        {photos.map((photo, i) => (
          <div
            key={i}
            onDoubleClick={() => setViewerIndex(i)}
            onClick={() => setViewerIndex(i)}
            title={`${photo.label} — ${isEs ? 'clic para abrir' : 'click to open'}`}
            style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              gap: '4px', cursor: 'pointer', userSelect: 'none', padding: '3px',
              border: '1px solid transparent',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLDivElement).style.background = '#000080';
              (e.currentTarget as HTMLDivElement).style.border = '1px dotted #FFF';
              const span = e.currentTarget.querySelector('span') as HTMLElement;
              if (span) span.style.color = '#FFF';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLDivElement).style.background = 'transparent';
              (e.currentTarget as HTMLDivElement).style.border = '1px solid transparent';
              const span = e.currentTarget.querySelector('span') as HTMLElement;
              if (span) span.style.color = '#1A1A1A';
            }}
          >
            {/* Thumbnail frame */}
            <div style={{
              width: '100%', aspectRatio: '1/1',
              border: '2px solid',
              borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
              overflow: 'hidden',
              background: '#E8D0F0',
              boxSizing: 'border-box',
            }}>
              <img
                src={photo.src}
                alt={photo.label}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
            {/* Filename */}
            <span style={{ fontFamily: F, fontSize: '9px', color: '#1A1A1A', textAlign: 'center' }}>
              {photo.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}




function SectionHauteCouture({ isEs, onBack }: { isEs: boolean; onBack?: () => void }) {
  return <LooksInspiration isEs={isEs} onBack={onBack ?? (() => {})} />;
}

const MOODBOARD_DATA = [
  {
    emoji: '🌸',
    nameEs: 'Romántico',
    nameEn: 'Romantic',
    descEs: 'Delicadeza, amor y feminidad en cada pieza.',
    descEn: 'Delicacy, love and femininity in every piece.',
    photos: [
      '/projects/hearts-vest/hero.jpg',
      '/projects/hearts-vest/front-calm.jpg',
      '/projects/hearts-vest/front-confident.jpg',
      '/projects/hearts-vest/selfie.jpg',
      '/projects/sostene-la-mirada/hero.jpg',
      '/projects/sostene-la-mirada/front-embroidery.jpg',
    ],
  },
  {
    emoji: '⚗️',
    nameEs: 'Experimental',
    nameEn: 'Experimental',
    descEs: 'Materiales poco convencionales y procesos de exploración.',
    descEn: 'Unconventional materials and exploratory processes.',
    photos: [
      '/projects/reverdeser/hero.jpg',
      '/projects/reverdeser/resin-dress.jpg',
      '/projects/reverdeser/blue-ruffles.jpg',
      '/projects/biomaterials/bioplastic-bath.jpg',
      '/projects/biomaterials/bioplastic-drying.jpg',
      '/gallery/gallery-1.jpg',
      '/gallery/gallery-2.jpg',
    ],
  },
  {
    emoji: '🌿',
    nameEs: 'Biomateriales',
    nameEn: 'Biomaterials',
    descEs: 'Materiales vivos, procesos orgánicos y diseño sostenible.',
    descEn: 'Living materials, organic processes and sustainable design.',
    photos: [
      '/projects/biomaterials/hero.jpg',
      '/projects/biomaterials/alginate-threads.jpg',
      '/projects/biomaterials/bioplastic-bath.jpg',
      '/projects/biomaterials/bioplastic-drying.jpg',
      '/projects/biomaterials/pigment-sources.jpg',
      '/projects/biomaterials/printed-samples.jpg',
      '/projects/biomaterials/threads-dyeing.jpg',
    ],
  },
  {
    emoji: '👑',
    nameEs: 'Detalles Couture',
    nameEn: 'Couture Details',
    descEs: 'El alma de una prenda está en sus detalles.',
    descEn: 'The soul of a garment lives in its details.',
    photos: [
      '/projects/butterfly-top/detail.jpg',
      '/projects/butterfly-top/close-front.jpg',
      '/projects/sostene-la-mirada/front-embroidery.jpg',
      '/projects/sostene-la-mirada/front-text.jpg',
      '/projects/sostene-la-mirada/lining.jpg',
      '/projects/sostene-la-mirada/side-eyelets.jpg',
      '/projects/hearts-vest/hero.jpg',
    ],
  },
  {
    emoji: '🌺',
    nameEs: 'Flores',
    nameEn: 'Flowers',
    descEs: 'Inspiración floral: naturaleza que se viste.',
    descEn: 'Floral inspiration: nature that gets dressed.',
    photos: [
      '/projects/reverdeser/heart-closeup.jpg',
      '/projects/reverdeser/earth-skirt.jpg',
      '/projects/reverdeser/group-portrait.jpg',
      '/projects/reverdeser/lineup.jpg',
      '/projects/hearts-vest/front-calm.jpg',
      '/gallery/gallery-3.jpg',
      '/gallery/gallery-4.jpg',
    ],
  },
  {
    emoji: '🧵',
    nameEs: 'Texturas Textiles',
    nameEn: 'Textile Textures',
    descEs: 'Superficies que invitan a tocar.',
    descEn: 'Surfaces that invite you to touch.',
    photos: [
      '/projects/biomaterials/threads-dyeing.jpg',
      '/projects/biomaterials/alginate-threads.jpg',
      '/projects/biomaterials/printed-samples.jpg',
      '/projects/biomaterials/pigment-sources.jpg',
      '/projects/butterfly-top/detail.jpg',
      '/projects/sostene-la-mirada/lining.jpg',
      '/gallery/gallery-5.jpg',
    ],
  },
  {
    emoji: '🗿',
    nameEs: 'Siluetas Escultóricas',
    nameEn: 'Sculptural Silhouettes',
    descEs: 'La ropa como arquitectura del cuerpo.',
    descEn: 'Clothing as architecture of the body.',
    photos: [
      '/projects/butterfly-top/mannequin.jpg',
      '/projects/butterfly-top/side.jpg',
      '/projects/butterfly-top/back.jpg',
      '/projects/butterfly-top/worn.jpg',
      '/projects/sostene-la-mirada/back.jpg',
      '/projects/sostene-la-mirada/profile.jpg',
      '/gallery/gallery-6.jpg',
    ],
  },
];

function MoodboardViewer({
  board,
  isEs,
  onBack,
}: {
  board: typeof MOODBOARD_DATA[number];
  isEs: boolean;
  onBack: () => void;
}) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const photos = board.photos.map((src, i) => ({
    src,
    label: isEs ? `Imagen ${String(i + 1).padStart(2, '0')}` : `Photo ${String(i + 1).padStart(2, '0')}`,
  }));

  const backLabel  = isEs ? '← Atrás' : '← Back';
  const prevLabel  = isEs ? '◄ Anterior' : '◄ Previous';
  const nextLabel  = isEs ? 'Siguiente ►' : 'Next ►';
  const closeLabel = isEs ? 'Cerrar' : 'Close';
  const boardName  = isEs ? board.nameEs : board.nameEn;
  const boardDesc  = isEs ? board.descEs : board.descEn;

  const viewerTitle = (idx: number) =>
    isEs
      ? `Visor — ${boardName} — Imagen ${String(idx + 1).padStart(2, '0')}`
      : `Viewer — ${boardName} — Photo ${String(idx + 1).padStart(2, '0')}`;

  const navBtn = (disabled: boolean): React.CSSProperties => ({
    fontFamily: F, fontSize: '11px', padding: '3px 10px',
    background: disabled ? '#E0D8D8' : '#D4D0C8',
    border: '2px solid',
    borderColor: disabled
      ? '#B0A8A8 #F0E8E8 #F0E8E8 #B0A8A8'
      : '#FFFFFF #808080 #808080 #FFFFFF',
    cursor: disabled ? 'default' : 'pointer',
    color: disabled ? '#A09898' : '#000',
  });

  /* ── IMAGE VIEWER ── */
  if (viewerIndex !== null) {
    const photo  = photos[viewerIndex];
    const hasPrev = viewerIndex > 0;
    const hasNext = viewerIndex < photos.length - 1;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', userSelect: 'none' }}>
        <div style={{
          background: 'linear-gradient(to right, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span>🖼️ {viewerTitle(viewerIndex)}</span>
          <button
            onClick={() => setViewerIndex(null)}
            style={{
              background: '#D4D0C8', border: '2px outset #FFF',
              fontFamily: F, fontSize: '10px', cursor: 'pointer', padding: '1px 5px', lineHeight: 1,
            }}
          >✕</button>
        </div>

        <div style={{
          background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center',
          minHeight: '220px', maxHeight: '280px', overflow: 'hidden',
        }}>
          <img
            src={photo.src} alt={photo.label}
            style={{ maxWidth: '100%', maxHeight: '280px', objectFit: 'contain', display: 'block' }}
          />
        </div>

        <div style={{
          background: '#D4D0C8', borderTop: '2px solid #808080',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '5px 10px', gap: '8px',
        }}>
          <button onClick={() => hasPrev && setViewerIndex(viewerIndex - 1)} disabled={!hasPrev} style={navBtn(!hasPrev)}>{prevLabel}</button>
          <span style={{ fontFamily: F, fontSize: '11px', color: '#333', flexShrink: 0 }}>
            {photo.label} &nbsp;·&nbsp; {viewerIndex + 1} / {photos.length}
          </span>
          <button onClick={() => hasNext && setViewerIndex(viewerIndex + 1)} disabled={!hasNext} style={navBtn(!hasNext)}>{nextLabel}</button>
        </div>

        <div style={{ background: '#D4D0C8', padding: '4px 10px', borderTop: '1px solid #A0A0A0' }}>
          <button
            onClick={() => setViewerIndex(null)}
            style={{ fontFamily: F, fontSize: '10px', background: 'none', border: 'none', cursor: 'pointer', color: '#000080', textDecoration: 'underline', padding: 0 }}
          >{closeLabel}</button>
        </div>
      </div>
    );
  }

  /* ── THUMBNAIL GRID ── */
  return (
    <div style={{ padding: '10px 12px' }}>
      <button
        onClick={onBack}
        style={{
          fontFamily: F, fontSize: '10px', background: 'none', border: 'none',
          cursor: 'pointer', color: '#000080', textDecoration: 'underline',
          padding: '0 0 8px', display: 'block',
        }}
      >{backLabel}</button>

      <p style={{
        fontFamily: SERIF, fontSize: '11px', fontStyle: 'italic',
        color: '#505050', margin: '0 0 12px', lineHeight: 1.55,
      }}>
        {board.emoji} {boardName} — {boardDesc}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
        {photos.map((photo, i) => (
          <div
            key={i}
            onClick={() => setViewerIndex(i)}
            title={`${photo.label} — ${isEs ? 'clic para abrir' : 'click to open'}`}
            style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              gap: '4px', cursor: 'pointer', userSelect: 'none', padding: '3px',
              border: '1px solid transparent',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLDivElement).style.background = '#000080';
              (e.currentTarget as HTMLDivElement).style.border = '1px dotted #FFF';
              const span = e.currentTarget.querySelector('span') as HTMLElement;
              if (span) span.style.color = '#FFF';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLDivElement).style.background = 'transparent';
              (e.currentTarget as HTMLDivElement).style.border = '1px solid transparent';
              const span = e.currentTarget.querySelector('span') as HTMLElement;
              if (span) span.style.color = '#1A1A1A';
            }}
          >
            <div style={{
              width: '100%', aspectRatio: '1/1',
              border: '2px solid',
              borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
              overflow: 'hidden',
              background: '#E8D0F0',
              boxSizing: 'border-box',
            }}>
              <img
                src={photo.src} alt={photo.label}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
            <span style={{ fontFamily: F, fontSize: '9px', color: '#1A1A1A', textAlign: 'center' }}>
              {photo.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SectionMoodboards({ isEs }: { isEs: boolean }) {
  const [activeBoardIdx, setActiveBoardIdx] = useState<number | null>(null);

  if (activeBoardIdx !== null) {
    return (
      <MoodboardViewer
        board={MOODBOARD_DATA[activeBoardIdx]}
        isEs={isEs}
        onBack={() => setActiveBoardIdx(null)}
      />
    );
  }

  return (
    <div style={{ padding: '12px 14px' }}>
      <p style={{ fontFamily: F, fontSize: '11px', color: '#555', margin: '0 0 12px', fontStyle: 'italic' }}>
        — {isEs ? 'Moodboards visuales, mucho más imagen que texto' : 'Visual moodboards, mostly images, very little text'} —
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {MOODBOARD_DATA.map((b, i) => (
          <SubFolderItem
            key={i}
            emoji={b.emoji}
            label={isEs ? b.nameEs : b.nameEn}
            onClick={() => setActiveBoardIdx(i)}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

export function FashionPage() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const [activeSection, setActiveSection] = useState<Section>(null);
  const [activeProject, setActiveProject] = useState<ProjectId | null>(null);

  useEffect(() => {
    if (!document.getElementById('love-fashion-anims')) {
      const s = document.createElement('style');
      s.id = 'love-fashion-anims';
      s.textContent = ANIMS;
      document.head.appendChild(s);
    }
  }, []);

  // Reset project when closing section
  const handleFolder = (id: Section) => {
    setActiveSection(prev => prev === id ? null : id);
    setActiveProject(null);
  };

  const handleClosePanel = () => {
    setActiveSection(null);
    setActiveProject(null);
  };

  const designLanguage = isEs
    ? ['Alta Costura', 'Biomateriales', 'Innovación Textil', 'Experimental', 'Romántico', 'Hecho a mano', 'Emoción']
    : ['Haute Couture', 'Biomaterials', 'Textile Innovation', 'Experimental', 'Romantic', 'Handmade', 'Emotion'];

  const inspo = [
    'Christian Dior', 'Stella McCartney', 'Alexander McQueen', 'Vivienne Westwood',
    'Lirika Matoshi', 'Gaurav Gupta', 'Adrian Appiolaza', 'Daniel Roseberry',
    'Robert Wun', 'Sophia Sinot', 'Maxine Wylde', 'Ines Silva',
    'Jung Hoseok (J-Hope)', 'Harry Styles', 'Kylie Jenner', 'Cazzu',
    'Lucas Matta', 'Lara Cros', 'Lali', 'Belen Negri', 'Nicki Nicole',
    'Michelangelo', 'Mujin Choi', 'Kim Youngjin',
  ];

  const folders = [
    { id: 'projects' as Section,      emoji: '📁', labelEs: 'Proyectos',    labelEn: 'Projects' },
    { id: 'editorials' as Section,    emoji: '📸', labelEs: 'Editoriales',  labelEn: 'Editorials' },
    { id: 'haute-couture' as Section, emoji: '✨', labelEs: 'Inspiración',  labelEn: 'Inspiration' },
  ];

  const TAG_COLORS = [
    { bg: '#FFF0F8', border: '#F4A0C0', text: '#600040' },
    { bg: '#F8F0FF', border: '#C0A0E0', text: '#300060' },
    { bg: '#FFF8E8', border: '#E8C860', text: '#604000' },
    { bg: '#F0F8FF', border: '#90B8E0', text: '#003060' },
    { bg: '#F0FFF0', border: '#90C890', text: '#004020' },
    { bg: '#FFF0E0', border: '#E8A060', text: '#603000' },
    { bg: '#FFF5F0', border: '#E89080', text: '#602020' },
  ];

  // Derive title bar label for the open panel
  const panelTitle = (() => {
    if (activeSection === 'projects') {
      if (activeProject) {
        const p = PROJECTS.find(x => x.id === activeProject);
        return `📁 ${p?.emoji} ${p?.name}`;
      }
      return `📁 ${isEs ? 'Proyectos' : 'Projects'}`;
    }
    if (activeSection === 'editorials')    return `📸 ${isEs ? 'Editoriales' : 'Editorials'}`;
    if (activeSection === 'haute-couture') return `✨ ${isEs ? 'Inspiración' : 'Inspiration'}`;
    return '';
  })();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#D4D0C8', overflow: 'hidden' }}>
      {/* IE toolbar strip */}
      <div style={{ background: '#D4D0C8', borderBottom: '2px solid #808080', padding: '3px 6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
        <span style={{ fontFamily: F, fontSize: '11px' }}>📍</span>
        <div style={{ background: '#FFF', border: '2px inset #808080', padding: '1px 6px', flex: 1, fontFamily: F, fontSize: '11px', color: '#555' }}>
          http://www.inesboggione.com.ar/loves/fashion.html
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', background: '#FFF9FC' }}>
        {/* Hero banner */}
        <div style={{
          background: 'linear-gradient(90deg, #F4A0C8, #C880D8, #F4A0C8)',
          backgroundSize: '200% 200%',
          animation: 'shimmer 4s ease infinite',
          color: '#FFF',
          textAlign: 'center',
          padding: '10px 12px 8px',
          fontFamily: SERIF,
          fontSize: '14px',
          fontWeight: 'bold',
          letterSpacing: '2px',
          borderBottom: '2px solid #A04080',
          position: 'relative',
        }}>
          👗 {isEs ? 'Moda & Creatividad' : 'Fashion & Creativity'} 👗
          <Sparkle style={{ top: '4px', left: '20px', animationDelay: '0s' }} />
          <Sparkle style={{ top: '4px', right: '20px', animationDelay: '0.7s' }} />
        </div>

        <div style={{ padding: '14px 16px 24px' }}>

          {/* Four folder icons */}
          <div style={{
            display: 'flex', justifyContent: 'space-around', flexWrap: 'wrap',
            background: '#EEE8E4', border: '2px inset #808080',
            padding: '10px 4px', marginBottom: '14px', gap: '4px',
          }}>
            {folders.map(f => (
              <FolderIcon
                key={f.id}
                emoji={f.emoji}
                label={isEs ? f.labelEs : f.labelEn}
                onClick={() => handleFolder(f.id)}
                active={activeSection === f.id}
              />
            ))}
          </div>

          {/* Inline sub-view panel */}
          {activeSection && (
            <div style={{
              border: '2px inset #808080', background: '#FFFFFF',
              marginBottom: '14px',
            }}>
              {/* Win98 title bar */}
              <div style={{
                background: 'linear-gradient(to right, #000080, #1084D0)',
                color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
                padding: '3px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                flexShrink: 0,
              }}>
                <span>{panelTitle}</span>
                <button onClick={handleClosePanel} style={{
                  background: '#D4D0C8', border: '2px outset #FFF', fontFamily: F,
                  fontSize: '10px', cursor: 'pointer', padding: '1px 5px', lineHeight: 1,
                }}>✕</button>
              </div>

              {/* Projects: list or detail */}
              {activeSection === 'projects' && (
                activeProject
                  ? <ProjectDetail
                      projectId={activeProject}
                      isEs={isEs}
                      onBack={() => setActiveProject(null)}
                    />
                  : <ProjectList
                      isEs={isEs}
                      onSelect={id => setActiveProject(id)}
                    />
              )}

              {activeSection === 'editorials'    && <SectionEditorials isEs={isEs} />}
              {activeSection === 'haute-couture' && <SectionHauteCouture isEs={isEs} onBack={() => setActiveSection(null)} />}
            </div>
          )}

          {/* ¿Por qué me inspira la moda? */}
          <div style={{ border: '2px solid #E890C0', background: '#FEF0F8', padding: '10px 14px', marginBottom: '14px' }}>
            <h2 style={{ fontFamily: SERIF, fontSize: '15px', color: '#800040', margin: '0 0 8px', fontWeight: 'bold' }}>
              ✦ {isEs ? '¿Por qué me inspira la moda?' : 'Why Fashion Inspires Me'}
            </h2>
            <p style={{ fontFamily: SERIF, fontSize: '12px', lineHeight: 1.7, color: '#1A1A1A', margin: 0 }}>
              {isEs
                ? 'La moda es mi lenguaje. A través de la ropa comunico ideas, cuento historias y construyo identidad. Me apasiona el diseño como forma de arte aplicado: desde el boceto hasta la prenda terminada, cada decisión tiene significado.'
                : 'Fashion is my language. Through clothing I communicate ideas, tell stories and build identity. I am passionate about design as applied art: from sketch to finished garment, every decision carries meaning.'}
            </p>
          </div>

          {/* Lenguaje de diseño */}
          <div style={{ marginBottom: '14px' }}>
            <h3 style={{ fontFamily: SERIF, fontSize: '13px', color: '#800040', margin: '0 0 8px', borderBottom: '1px dashed #C890B8', paddingBottom: '4px' }}>
              ✦ {isEs ? 'Lenguaje de diseño' : 'Design Language'}
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {designLanguage.map((kw, i) => {
                const c = TAG_COLORS[i % TAG_COLORS.length];
                return (
                  <span key={i} style={{
                    background: c.bg, border: `1px solid ${c.border}`,
                    fontFamily: F, fontSize: '11px', padding: '3px 9px',
                    color: c.text,
                    transform: `rotate(${[-2, 1, -1, 2, -1.5, 0.5, -0.5][i % 7]}deg)`,
                    display: 'inline-block',
                    boxShadow: '1px 1px 2px rgba(0,0,0,0.12)',
                  }}>{kw}</span>
                );
              })}
            </div>
          </div>

          {/* Artistas que me inspiran */}
          <div style={{ marginBottom: '14px' }}>
            <h3 style={{ fontFamily: SERIF, fontSize: '13px', color: '#800040', margin: '0 0 8px', borderBottom: '1px dashed #C890B8', paddingBottom: '4px' }}>
              🖌️ {isEs ? 'Artistas que me inspiran' : 'Artists who inspire me'}
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {inspo.map((name, i) => (
                <span key={i} style={{
                  background: ['#FFF8E0', '#F0E8FF', '#FFE8F0', '#E8FFE8', '#E8F0FF', '#FFF0E8'][i % 6],
                  border: `1px solid ${['#C8A800', '#A080C0', '#E070A0', '#60A060', '#6080C0', '#C07030'][i % 6]}`,
                  fontFamily: SERIF, fontSize: '11px', padding: '3px 10px', color: '#1A1A1A',
                }}>
                  {name}
                </span>
              ))}
            </div>
          </div>

          {/* Washi tape quote */}
          <div style={{
            background: 'repeating-linear-gradient(45deg, #F4C0DC, #F4C0DC 10px, #FAE0F0 10px, #FAE0F0 20px)',
            padding: '8px 14px',
            fontFamily: SERIF, fontSize: '12px', color: '#600040',
            animation: 'washi 3s ease-in-out infinite',
            marginBottom: '14px',
            borderLeft: '4px solid #E870B0',
          }}>
            ★ {isEs
              ? '"La moda es arquitectura: es cuestión de proporciones." — Coco Chanel'
              : '"Fashion is architecture: it is a matter of proportions." — Coco Chanel'}
          </div>

          {/* Footer */}
          <div style={{ textAlign: 'center', marginTop: '8px' }}>
            <span style={{ fontFamily: F, fontSize: '9px', color: '#AAAAAA', border: '1px solid #DDD', padding: '2px 8px', display: 'inline-block' }}>
              {isEs ? '✨ hecho con amor y una máquina de coser ✨' : '✨ made with love & a sewing machine ✨'}
            </span>
          </div>

        </div>
      </div>
    </div>
  );
}
