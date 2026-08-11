import { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '@/context/LanguageContext';

const F = "'MS Sans Serif', Tahoma, sans-serif";

// ─── Final Project pages ──────────────────────────────────────────────────────
const FINAL_PROJECT_PAGES = [
  'page-01','page-02','page-03','page-04','page-05','page-06',
  'page-08','page-09','page-10','page-11','page-12','page-13',
  'page-14','page-15','page-16','page-17','page-18','page-19','page-20',
  'page-21','page-22','page-23','page-24','page-25','page-26','page-27',
  'page-28','page-29','page-30','page-31','page-32','page-33','page-34',
  'page-35','page-36','page-37','page-38','page-39','page-40',
].map(p => `/streaming/final-project/${p}.png`);

// ─── Lightbox ─────────────────────────────────────────────────────────────────
function Lightbox({ images, index, onClose, onPrev, onNext, isEs }: {
  images: string[]; index: number; isEs: boolean;
  onClose: () => void; onPrev: () => void; onNext: () => void;
}) {
  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', zIndex: 9999,
    }}>
      <button onClick={e => { e.stopPropagation(); onPrev(); }} style={{
        position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)',
        fontFamily: F, fontSize: 18, background: '#C0C0C0', border: '2px outset #DFDFDF',
        cursor: index === 0 ? 'default' : 'pointer', padding: '4px 10px', zIndex: 10000,
        opacity: index === 0 ? 0.4 : 1,
      }}>◀</button>
      <div onClick={e => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{
          background: 'linear-gradient(to right, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: 11, fontWeight: 'bold',
          padding: '3px 8px', width: '100%', boxSizing: 'border-box',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span>🖼️ {isEs ? 'Visor de imágenes' : 'Image Viewer'}</span>
          <button onClick={onClose} style={{
            background: '#D4D0C8', border: '2px outset #FFF',
            fontFamily: F, fontSize: 10, cursor: 'pointer', padding: '1px 5px', lineHeight: 1,
          }}>✕</button>
        </div>
        <img src={images[index]} alt="" style={{
          maxHeight: '80vh', maxWidth: '80vw', border: '2px solid #808080', display: 'block',
        }} />
        <div style={{
          background: '#D4D0C8', borderTop: '1px solid #808080',
          padding: '4px 10px', width: '100%', boxSizing: 'border-box',
          display: 'flex', justifyContent: 'flex-end',
        }}>
          <span style={{ fontFamily: F, fontSize: 10, color: '#666' }}>
            {index + 1} / {images.length}
          </span>
        </div>
      </div>
      <button onClick={e => { e.stopPropagation(); onNext(); }} style={{
        position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)',
        fontFamily: F, fontSize: 18, background: '#C0C0C0', border: '2px outset #DFDFDF',
        cursor: index === images.length - 1 ? 'default' : 'pointer', padding: '4px 10px', zIndex: 10000,
        opacity: index === images.length - 1 ? 0.4 : 1,
      }}>▶</button>
    </div>
  );
}

// ─── Page gallery (for Final Project) ────────────────────────────────────────
function PageGallery({ pages, isEs }: { pages: string[]; isEs: boolean }) {
  const [lightbox, setLightbox] = useState<number | null>(null);

  const prev = () => setLightbox(i => i !== null ? Math.max(0, i - 1) : null);
  const next = () => setLightbox(i => i !== null ? Math.min(pages.length - 1, i + 1) : null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (lightbox === null) return;
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [lightbox]);

  return (
    <div style={{ padding: '12px', overflowY: 'auto', height: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
        {pages.map((src, i) => (
          <PageThumb key={i} src={src} index={i} onClick={() => setLightbox(i)} />
        ))}
      </div>
      {lightbox !== null && (
        <Lightbox
          images={pages} index={lightbox} isEs={isEs}
          onClose={() => setLightbox(null)} onPrev={prev} onNext={next}
        />
      )}
    </div>
  );
}

function PageThumb({ src, index, onClick }: { src: string; index: number; onClick: () => void }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ cursor: 'pointer' }}
    >
      <div style={{
        border: '2px solid',
        borderColor: hovered ? '#000080 #DFDFDF #DFDFDF #000080' : '#FFFFFF #808080 #808080 #FFFFFF',
        background: '#C0C0C0', padding: '2px',
      }}>
        <img src={src} alt={`Page ${index + 1}`} loading="lazy"
          style={{ width: '100%', display: 'block', border: '1px solid #808080' }} />
      </div>
      <div style={{
        background: hovered ? '#000080' : '#F0EDE8',
        border: '1px solid #C8C0BC', borderTop: 'none',
        padding: '2px 4px 3px', textAlign: 'center',
      }}>
        <span style={{ fontFamily: F, fontSize: '9px', color: hovered ? '#fff' : '#666' }}>
          {index + 1}
        </span>
      </div>
    </div>
  );
}

// ─── Certificate view ─────────────────────────────────────────────────────────
function CertificateView({ isEs }: { isEs: boolean }) {
  const [zoomed, setZoomed] = useState(false);
  return (
    <div style={{
      height: '100%', overflowY: 'auto', display: 'flex',
      flexDirection: 'column', alignItems: 'center',
      justifyContent: 'flex-start', padding: '16px',
      boxSizing: 'border-box', background: '#FFF',
    }}>
      <div
        onClick={() => setZoomed(true)}
        title={isEs ? 'Clic para ampliar' : 'Click to enlarge'}
        style={{
          cursor: 'zoom-in',
          border: '2px solid', borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
          background: '#C0C0C0', padding: '3px',
          boxShadow: '2px 2px 6px rgba(0,0,0,0.25)',
        }}
      >
        <img
          src="/streaming/certificate/certificate-1.png"
          alt={isEs ? 'Certificado' : 'Certificate'}
          style={{ display: 'block', maxWidth: '100%', border: '1px solid #808080' }}
        />
      </div>
      <div style={{ fontFamily: F, fontSize: 10, color: '#888', marginTop: 8, fontStyle: 'italic' }}>
        {isEs ? 'Clic para ampliar' : 'Click to enlarge'}
      </div>

      {zoomed && (
        <div onClick={() => setZoomed(false)} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)',
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', zIndex: 9999, cursor: 'zoom-out',
        }}>
          <div style={{
            background: 'linear-gradient(to right, #000080, #1084D0)',
            color: '#FFF', fontFamily: F, fontSize: 11, fontWeight: 'bold',
            padding: '3px 8px', width: '80vw', maxWidth: 900, boxSizing: 'border-box',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }} onClick={e => e.stopPropagation()}>
            <span>🖼️ {isEs ? 'Certificado' : 'Certificate'}</span>
            <button onClick={() => setZoomed(false)} style={{
              background: '#D4D0C8', border: '2px outset #FFF',
              fontFamily: F, fontSize: 10, cursor: 'pointer', padding: '1px 5px',
            }}>✕</button>
          </div>
          <img
            src="/streaming/certificate/certificate-1.png"
            alt=""
            onClick={e => e.stopPropagation()}
            style={{
              maxHeight: '85vh', maxWidth: '80vw', display: 'block',
              border: '2px solid #808080',
            }}
          />
        </div>
      )}
    </div>
  );
}

// ─── Streaming Participation view ────────────────────────────────────────────
const PARTICIPATION_VIDEOS = [
  '/streaming/participation/participation-01.mp4',
  '/streaming/participation/participation-02.mp4',
  '/streaming/participation/participation-03.mp4',
];

function ParticipationView({ isEs }: { isEs: boolean }) {
  return (
    <div style={{
      height: '100%', overflowY: 'auto', padding: '16px',
      boxSizing: 'border-box', background: '#FFF',
    }}>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '10px',
      }}>
        {PARTICIPATION_VIDEOS.map((src, i) => (
          <div key={i}>
            <div style={{
              border: '2px solid', borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
              background: '#C0C0C0', padding: '2px',
            }}>
              <video
                src={src}
                controls
                style={{ display: 'block', width: '100%', border: '1px solid #808080', background: '#000' }}
              />
            </div>
            <div style={{ fontFamily: F, fontSize: 9, color: '#888', marginTop: 3, textAlign: 'center', fontStyle: 'italic' }}>
              Clip {i + 1}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Fashion Show Backstage view ──────────────────────────────────────────────
const BACKSTAGE_IMAGES = Array.from({ length: 11 }, (_, i) =>
  `/streaming/backstage/img-${String(i + 1).padStart(2, '0')}.jpg`
);
const BACKSTAGE_VIDEOS = Array.from({ length: 6 }, (_, i) =>
  `/streaming/backstage/vid-${String(i + 1).padStart(2, '0')}.mp4`
);

// Interleave images and videos: roughly one video every two images
const BACKSTAGE_MIXED: { type: 'image' | 'video'; src: string }[] = (() => {
  const imgs = BACKSTAGE_IMAGES.map(src => ({ type: 'image' as const, src }));
  const vids = BACKSTAGE_VIDEOS.map(src => ({ type: 'video' as const, src }));
  const result: { type: 'image' | 'video'; src: string }[] = [];
  let vi = 0;
  for (let ii = 0; ii < imgs.length; ii++) {
    result.push(imgs[ii]);
    if ((ii + 1) % 2 === 0 && vi < vids.length) result.push(vids[vi++]);
  }
  while (vi < vids.length) result.push(vids[vi++]);
  return result;
})();

function BackstageView({ isEs }: { isEs: boolean }) {
  const imgSrcs = BACKSTAGE_IMAGES;
  const [lightbox, setLightbox] = useState<number | null>(null);
  const prev = () => setLightbox(i => i !== null ? Math.max(0, i - 1) : null);
  const next = () => setLightbox(i => i !== null ? Math.min(imgSrcs.length - 1, i + 1) : null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (lightbox === null) return;
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [lightbox]);

  // track image index for lightbox
  let imgIdx = 0;

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '12px', boxSizing: 'border-box', background: '#FFF' }}>
      <div style={{ columnCount: 3, columnGap: '8px' }}>
        {BACKSTAGE_MIXED.map((item, i) => {
          if (item.type === 'image') {
            const idx = imgIdx++;
            return <BackstageThumb key={i} src={item.src} onClick={() => setLightbox(idx)} />;
          }
          return (
            <div key={i} style={{ breakInside: 'avoid', marginBottom: '8px' }}>
              <div style={{
                border: '2px solid', borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                background: '#C0C0C0', padding: '2px',
              }}>
                <video src={item.src} controls
                  style={{ display: 'block', width: '100%', border: '1px solid #808080', background: '#000' }} />
              </div>
            </div>
          );
        })}
      </div>

      {lightbox !== null && (
        <Lightbox
          images={imgSrcs} index={lightbox} isEs={isEs}
          onClose={() => setLightbox(null)} onPrev={prev} onNext={next}
        />
      )}
    </div>
  );
}

function BackstageThumb({ src, onClick }: { src: string; onClick: () => void }) {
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
        background: '#C0C0C0', padding: '2px', transition: 'border-color 0.1s',
      }}>
        <img src={src} alt="" loading="lazy"
          style={{ width: '100%', display: 'block', border: '1px solid #808080' }} />
      </div>
    </div>
  );
}

// ─── Folder definitions ───────────────────────────────────────────────────────
interface Folder {
  id:      string;
  emoji:   string;
  labelEn: string;
  labelEs: string;
  descEn:  string;
  descEs:  string;
}

const FOLDERS: Folder[] = [
  {
    id:      'final-project',
    emoji:   '📁',
    labelEn: 'Final Project',
    labelEs: 'Proyecto Final',
    descEn:  'Final project for the Streaming & Social Media Production programme.',
    descEs:  'Proyecto final del programa de Producción en Streaming y Redes Sociales.',
  },
  {
    id:      'certificate',
    emoji:   '📁',
    labelEn: 'Certificate',
    labelEs: 'Certificado',
    descEn:  'Official certificate of completion.',
    descEs:  'Certificado oficial de finalización.',
  },
  {
    id:      'streaming-participation',
    emoji:   '📁',
    labelEn: 'Streaming Participation',
    labelEs: 'Participación en Streaming',
    descEn:  'Photos and recordings from live streaming participations.',
    descEs:  'Fotos y grabaciones de participaciones en streaming en vivo.',
  },
  {
    id:      'fashion-show-backstage',
    emoji:   '📁',
    labelEn: 'Fashion Show Backstage',
    labelEs: 'Backstage del Desfile',
    descEn:  'Behind-the-scenes photos and videos from the fashion show.',
    descEs:  'Fotos y videos del backstage del desfile de moda.',
  },
];

// ─── Folder SVG icon ──────────────────────────────────────────────────────────
function FolderIcon() {
  return (
    <svg width="40" height="34" viewBox="0 0 40 34" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="7" width="39" height="25" rx="1" fill="#FFD966" stroke="#C8A000" strokeWidth="1"/>
      <rect x="0" y="4" width="15" height="5"  rx="1" fill="#FFD966" stroke="#C8A000" strokeWidth="1"/>
      <rect x="1" y="8" width="37" height="1"  fill="#FFEE99"/>
      <rect x="0" y="30" width="39" height="2" rx="1" fill="#CC9900" opacity="0.4"/>
    </svg>
  );
}

// ─── Empty folder placeholder ─────────────────────────────────────────────────
function EmptyFolder({ folder, isEs }: { folder: Folder; isEs: boolean }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', height: '100%', gap: 10,
      color: '#808080', padding: 24,
    }}>
      <svg width="64" height="54" viewBox="0 0 40 34" fill="none">
        <rect x="0" y="7" width="39" height="25" rx="1" fill="#FFD966" stroke="#C8A000" strokeWidth="1" opacity="0.5"/>
        <rect x="0" y="4" width="15" height="5"  rx="1" fill="#FFD966" stroke="#C8A000" strokeWidth="1" opacity="0.5"/>
        <rect x="1" y="8" width="37" height="1"  fill="#FFEE99" opacity="0.5"/>
      </svg>
      <div style={{ fontFamily: F, fontSize: 12, color: '#444', textAlign: 'center' }}>
        {isEs ? 'Esta carpeta está vacía.' : 'This folder is empty.'}
      </div>
      <div style={{ fontFamily: F, fontSize: 10, color: '#999', textAlign: 'center', fontStyle: 'italic' }}>
        {isEs ? folder.descEs : folder.descEn}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export function StreamingProduction() {
  const { lang }  = useLanguage();
  const isEs      = lang === 'es';

  const [selected, setSelected] = useState<string | null>(null);
  const [openId,   setOpenId]   = useState<string | null>(null);

  const openFolder = FOLDERS.find(f => f.id === openId);

  const addressLabel = isEs
    ? `Mi PC\\Streaming y Redes${openFolder ? `\\${openFolder.labelEs}` : ''}`
    : `My Computer\\Streaming & Social Media${openFolder ? `\\${openFolder.labelEn}` : ''}`;

  // ── Inside a folder ─────────────────────────────────────────────────────────
  if (openId && openFolder) {
    return (
      <div style={{ fontFamily: F, fontSize: 12, color: '#1A1A1A', height: '100%', display: 'flex', flexDirection: 'column' }}>

        {/* Address bar */}
        <div style={{
          padding: '3px 8px',
          borderBottom: '1px solid #ACA899',
          display: 'flex', alignItems: 'center', gap: 6,
          background: '#D4D0C8', flexShrink: 0,
        }}>
          <button
            onClick={() => { setOpenId(null); setSelected(openId); }}
            style={{
              fontFamily: F, fontSize: 11, background: '#D4D0C8',
              border: '2px solid', borderColor: '#FFF #808080 #808080 #FFF',
              padding: '1px 6px', cursor: 'pointer', flexShrink: 0,
            }}
          >
            ← {isEs ? 'Atrás' : 'Back'}
          </button>
          <span style={{ fontSize: 11, color: '#555', whiteSpace: 'nowrap' }}>
            {isEs ? 'Dirección:' : 'Address:'}
          </span>
          <div style={{
            flex: 1, background: '#FFF',
            border: '2px solid', borderColor: '#808080 #DFDFDF #DFDFDF #808080',
            padding: '1px 5px', fontSize: 11,
          }}>
            {addressLabel}
          </div>
        </div>

        {/* Folder contents */}
        <div style={{ flex: 1, background: '#FFF', overflow: 'hidden' }}>
          {openId === 'final-project'
            ? <PageGallery pages={FINAL_PROJECT_PAGES} isEs={isEs} />
            : openId === 'certificate'
            ? <CertificateView isEs={isEs} />
            : openId === 'streaming-participation'
            ? <ParticipationView isEs={isEs} />
            : openId === 'fashion-show-backstage'
            ? <BackstageView isEs={isEs} />
            : <EmptyFolder folder={openFolder} isEs={isEs} />
          }
        </div>

        {/* Status bar */}
        <div style={{
          borderTop: '1px solid #ACA899', padding: '2px 8px', fontSize: 11, color: '#444',
          flexShrink: 0, background: '#D4D0C8',
        }}>
          {isEs ? '0 objetos' : '0 objects'}
        </div>
      </div>
    );
  }

  // ── Root folder list ────────────────────────────────────────────────────────
  return (
    <div style={{ fontFamily: F, fontSize: 12, color: '#1A1A1A', height: '100%', display: 'flex', flexDirection: 'column' }}>

      {/* Address bar */}
      <div style={{
        padding: '3px 8px',
        borderBottom: '1px solid #ACA899',
        display: 'flex', alignItems: 'center', gap: 6,
        background: '#D4D0C8', flexShrink: 0,
      }}>
        <span style={{ fontSize: 11, color: '#555', whiteSpace: 'nowrap' }}>
          {isEs ? 'Dirección:' : 'Address:'}
        </span>
        <div style={{
          flex: 1, background: '#FFF',
          border: '2px solid', borderColor: '#808080 #DFDFDF #DFDFDF #808080',
          padding: '1px 5px', fontSize: 11,
        }}>
          {isEs ? 'Mi PC\\Streaming y Redes' : 'My Computer\\Streaming & Social Media'}
        </div>
      </div>

      {/* Icon grid */}
      <div
        style={{
          flex: 1, overflowY: 'auto', padding: '20px 24px',
          display: 'flex', flexWrap: 'wrap', gap: '24px 32px',
          alignContent: 'flex-start', background: '#FFFFFF',
        }}
        onClick={e => { if (e.target === e.currentTarget) setSelected(null); }}
      >
        {FOLDERS.map(f => {
          const label = isEs ? f.labelEs : f.labelEn;
          const isSel = selected === f.id;

          return (
            <div
              key={f.id}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                width: 88, cursor: 'default', userSelect: 'none',
              }}
              onClick={() => setSelected(f.id)}
              onDoubleClick={() => setOpenId(f.id)}
            >
              <div style={{
                padding: '2px 3px',
                background: isSel ? 'rgba(0,0,128,0.1)' : 'transparent',
                border: isSel ? '1px dotted #000080' : '1px solid transparent',
              }}>
                <FolderIcon />
              </div>
              <span style={{
                marginTop: 4, fontSize: 11, fontFamily: F,
                textAlign: 'center', lineHeight: 1.35,
                padding: '1px 4px',
                background: isSel ? '#000080' : 'transparent',
                color: isSel ? '#FFF' : '#1A1A1A',
                maxWidth: 88,
                wordBreak: 'break-word',
              }}>
                {label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Status bar */}
      <div style={{
        borderTop: '1px solid #ACA899', padding: '2px 8px', fontSize: 11, color: '#444',
        flexShrink: 0, background: '#D4D0C8',
      }}>
        {selected
          ? (() => { const f = FOLDERS.find(x => x.id === selected); return f ? (isEs ? f.labelEs : f.labelEn) : ''; })()
          : `${FOLDERS.length} ${isEs ? 'objetos' : 'objects'}`
        }
      </div>
    </div>
  );
}
