import { useState, useMemo } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import {
  useGetFinalProjectPages,
  useGetFinalProjects,
} from '@workspace/api-client-react';

// ── Types ─────────────────────────────────────────────────────────────────────

type ItemKind = 'folder' | 'image' | 'document';

interface Item {
  id:          string;
  kind:        ItemKind;
  labelKey:    string;       // translation key for folder/file name
  src?:        string;       // for image preview
  children?:   Item[];
  customView?: string;       // renders a special page instead of icon grid
  cover?:      string;       // thumbnail image shown on folder icon
}

// ── File-system tree ──────────────────────────────────────────────────────────

// Static roots — final-styling children are dynamically extended from the API
const STATIC_ROOT: Item[] = [
  {
    id: 'final-styling', kind: 'folder', labelKey: 'fpFinalStyling',
    children: [
      {
        id: 'silueta', kind: 'folder', labelKey: 'fpSilueta',
        cover: '/fashion-production/final-projects/folder-icon.png',
        customView: 'silueta',
        children: [],
      },
      {
        id: 'cata', kind: 'folder', labelKey: 'fpCata',
        cover: '/fashion-production/final-projects/folder-icon.png',
        customView: 'cata',
        children: [],
      },
      {
        id: 'visagismo', kind: 'folder', labelKey: 'fpVisagismo',
        cover: '/fashion-production/final-projects/folder-icon.png',
        customView: 'visagismo',
        children: [],
      },
    ],
  },
  {
    id: 'wardrobe-reset', kind: 'folder', labelKey: 'fpWardrobeReset',
    customView: 'wardrobe-reset',
    children: [],
  },
  {
    id: 'certificates', kind: 'folder', labelKey: 'fpCertificates',
    customView: 'fp-certificates',
    children: [],
  },
];

// Known slugs that already have a dedicated static view
const KNOWN_SLUGS = ['silueta', 'cata', 'visagismo'];

// Fallback label if key not in translations yet
const FILE_LABELS: Record<string, { en: string; es: string }> = {
  fpCertFile:      { en: 'Certificado.pdf',             es: 'Certificado.pdf' },
  fpCartaFile:     { en: 'Carta de referencia.pdf',    es: 'Carta de referencia.pdf' },
  fpAnaliticoFile: { en: 'Analítico.pdf',              es: 'Analítico.pdf' },
  fpFinalStyling:  { en: 'Final Projects',             es: 'Proyectos Finales' },
  fpSilueta:       { en: 'Body Silhouette',              es: 'Silueta' },
  fpCata:          { en: 'Final Work Of The Career',   es: 'Trabajo Final de Carrera' },
  fpVisagismo:     { en: 'Visagism',                   es: 'Visagismo' },
  fpWardrobeReset: { en: 'Wardrobe Reset',             es: 'Reset de Guardarropa' },
};

// ── Icons ─────────────────────────────────────────────────────────────────────

function FolderIcon({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={Math.round(size * 0.8)} viewBox="0 0 40 32" style={{ display: 'block' }}>
      <path d="M0 6 Q0 4 2 4 L14 4 L17 1 L38 1 Q40 1 40 3 L40 29 Q40 31 38 31 L2 31 Q0 31 0 29Z" fill="#F4C842"/>
      <path d="M0 9 L40 9 L40 29 Q40 31 38 31 L2 31 Q0 31 0 29Z" fill="#FFD84A"/>
      <path d="M0 8 L40 8" stroke="#C8A010" strokeWidth="1"/>
    </svg>
  );
}

function ImageFileIcon({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={Math.round(size * 0.8)} viewBox="0 0 40 32" style={{ display: 'block' }}>
      <rect x="2"  y="0"  width="36" height="32" fill="white"   stroke="#888" strokeWidth="1"/>
      <rect x="2"  y="0"  width="10" height="10" fill="#E8E8FF"/>
      <rect x="4"  y="14" width="32" height="14" fill="#D8EAF8"/>
      <circle cx="12" cy="19" r="3" fill="#88BBDD"/>
      <polygon points="4,28 14,18 20,24 26,16 36,28" fill="#6699CC"/>
    </svg>
  );
}

function DocumentFileIcon({ size = 40 }: { size?: number }) {
  const h = Math.round(size * 0.8);
  return (
    <svg width={size} height={h} viewBox="0 0 40 32" style={{ display: 'block' }}>
      {/* page body */}
      <rect x="4" y="0" width="26" height="32" fill="#FAFAFA" stroke="#888" strokeWidth="1"/>
      {/* folded corner */}
      <polygon points="30,0 36,6 30,6" fill="#D8D8D8" stroke="#888" strokeWidth="1"/>
      <rect x="30" y="0" width="6" height="6" fill="none" stroke="#888" strokeWidth="1"/>
      {/* red PDF badge */}
      <rect x="22" y="20" width="16" height="9" rx="1" fill="#CC2200"/>
      <text x="24" y="27.5" fontSize="6" fontFamily="Arial" fontWeight="bold" fill="white">PDF</text>
      {/* text lines */}
      <rect x="8" y="6"  width="18" height="1.5" fill="#CCCCCC"/>
      <rect x="8" y="10" width="20" height="1.5" fill="#CCCCCC"/>
      <rect x="8" y="14" width="16" height="1.5" fill="#CCCCCC"/>
    </svg>
  );
}

// ── Gallery thumbnail with Win98 hover border + caption ──────────────────────

function GalleryThumb({ src, caption, onPreview }: { src: string; caption: string; onPreview: (s: string) => void }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onPreview(src)}
      style={{ cursor: 'zoom-in', userSelect: 'none' }}
    >
      <div style={{
        aspectRatio: '3/4',
        overflow: 'hidden',
        background: '#F0F0F0',
        outline: hovered ? '2px solid #0A246A' : '2px solid transparent',
        outlineOffset: '1px',
      }}>
        <img
          src={src}
          alt={caption}
          loading="lazy"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
      <div style={{
        fontFamily: 'Tahoma, "MS Sans Serif", Arial, sans-serif',
        fontSize: 11,
        textAlign: 'center',
        marginTop: 3,
        color: hovered ? '#0A246A' : '#222',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}>
        {caption}
      </div>
    </div>
  );
}

// ── FP Certificates stacked viewer ───────────────────────────────────────────

const FP_CERTS = [
  { src: '/fashion-production/image-consulting/certificado.jpg',    labelEn: 'Certificado',           labelEs: 'Certificado' },
  { src: '/fashion-production/image-consulting/carta-referencia.jpg', labelEn: 'Carta de referencia', labelEs: 'Carta de referencia' },
  { src: '/fashion-production/image-consulting/analitico.jpg',      labelEn: 'Analítico',             labelEs: 'Analítico' },
];

function FPCertCard({ cert, isEs, onClick }: { cert: typeof FP_CERTS[0]; isEs: boolean; onClick: () => void }) {
  const [hovered, setHovered] = useState(false);
  const F = "'MS Sans Serif', Tahoma, sans-serif";
  return (
    <div style={{ width: '100%', maxWidth: 700, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          cursor: 'zoom-in', width: '100%',
          border: '2px solid',
          borderColor: hovered ? '#000080 #DFDFDF #DFDFDF #000080' : '#FFFFFF #808080 #808080 #FFFFFF',
          background: '#C0C0C0', padding: '3px',
          boxShadow: '2px 2px 6px rgba(0,0,0,0.25)',
        }}
      >
        <img src={cert.src} alt="" loading="lazy" style={{ width: '100%', display: 'block', border: '1px solid #808080' }} />
      </div>
      <div style={{ marginTop: 6, fontFamily: F, fontSize: 10, color: '#888', fontStyle: 'italic' }}>
        {isEs ? 'Clic para ampliar' : 'Click to enlarge'}
      </div>
    </div>
  );
}

function FPCertificatesView({ language }: { language: string }) {
  const [lightbox, setLightbox] = useState<number | null>(null);
  const isEs = language === 'es';
  const F = "'MS Sans Serif', Tahoma, sans-serif";

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '16px', boxSizing: 'border-box', background: '#FFF', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
      {FP_CERTS.map((cert, i) => (
        <FPCertCard key={i} cert={cert} isEs={isEs} onClick={() => setLightbox(i)} />
      ))}

      {lightbox !== null && (
        <div onClick={() => setLightbox(null)} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)',
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', zIndex: 9999, cursor: 'zoom-out',
        }}>
          <div style={{
            background: 'linear-gradient(to right,#000080,#1084D0)',
            color: '#FFF', fontFamily: F, fontSize: 11, fontWeight: 'bold',
            padding: '3px 8px', width: '80vw', maxWidth: 900, boxSizing: 'border-box',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }} onClick={e => e.stopPropagation()}>
            <span>🖼️ {isEs ? FP_CERTS[lightbox].labelEs : FP_CERTS[lightbox].labelEn}</span>
            <button onClick={() => setLightbox(null)} style={{
              background: '#D4D0C8', border: '2px outset #FFF',
              fontFamily: F, fontSize: 10, cursor: 'pointer', padding: '1px 5px',
            }}>✕</button>
          </div>
          <img src={FP_CERTS[lightbox].src} alt="" onClick={e => e.stopPropagation()}
            style={{ maxHeight: '85vh', maxWidth: '80vw', display: 'block', border: '2px solid #808080' }} />
        </div>
      )}
    </div>
  );
}

// ── Photo placeholder slot ────────────────────────────────────────────────────

function PhotoSlot({ src, number, label, onPreview }: {
  src?: string;
  number: number;
  label: string;
  onPreview: (s: string) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const showPlaceholder = !src || errored;
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => { if (!showPlaceholder && loaded) onPreview(src!); }}
      style={{ cursor: showPlaceholder ? 'default' : 'zoom-in', userSelect: 'none' }}
    >
      <div style={{
        aspectRatio: '3/4',
        overflow: 'hidden',
        background: showPlaceholder ? '#F4F4F4' : '#F0F0F0',
        outline: hovered && !showPlaceholder ? '2px solid #0A246A' : '2px solid #D8D8D8',
        outlineOffset: '1px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
      }}>
        {src && !errored && (
          <img
            src={src}
            alt={label}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
            style={{
              width: '100%', height: '100%', objectFit: 'cover', display: loaded ? 'block' : 'none',
              position: 'absolute', inset: 0,
            }}
          />
        )}
        {showPlaceholder && (
          <>
            <div style={{
              width: 28, height: 28, borderRadius: '50%',
              background: '#E0E0E0',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: 'Tahoma, Arial, sans-serif',
              fontSize: 11, fontWeight: 'bold', color: '#999',
              marginBottom: 4,
            }}>
              {number}
            </div>
            <div style={{
              fontFamily: 'Tahoma, Arial, sans-serif',
              fontSize: 9, color: '#BBBBBB', letterSpacing: '0.04em',
            }}>
              —
            </div>
          </>
        )}
      </div>
      <div style={{
        fontFamily: 'Tahoma, "MS Sans Serif", Arial, sans-serif',
        fontSize: 11,
        textAlign: 'center',
        marginTop: 3,
        color: hovered && !showPlaceholder ? '#0A246A' : '#222',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}>
        {label}
      </div>
    </div>
  );
}

// ── Shared intro page layout ──────────────────────────────────────────────────

function ProjectIntroView({
  titleEn, titleEs,
  descEn, descEs,
  subtitleEn, subtitleEs,
  stepsEn, stepsEs,
  checklistLabelEn, checklistLabelEs,
  galleryTitleEn, galleryTitleEs,
  photos,
  slotCount,
  onPreview,
}: {
  titleEn: string; titleEs: string;
  descEn: string; descEs: string;
  subtitleEn: string; subtitleEs: string;
  stepsEn: string[]; stepsEs: string[];
  checklistLabelEn: string; checklistLabelEs: string;
  galleryTitleEn: string; galleryTitleEs: string;
  photos: string[];
  slotCount: number;
  onPreview: (src: string) => void;
}) {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const photoLabel = isEs ? 'Pág.' : 'Page';
  const hr: React.CSSProperties = { border: 'none', borderTop: '1px solid #C8C8C8', margin: '14px 0 10px' };
  const Ff = 'Tahoma, "MS Sans Serif", Arial, sans-serif';
  const steps = isEs ? stepsEs : stepsEn;
  // Show actual photos if available; fall back to placeholder slots
  const displayCount = photos.length > 0 ? photos.length : slotCount;

  return (
    <div style={{ fontFamily: Ff, fontSize: 12, lineHeight: 1.55, color: '#1A1A1A', padding: '18px 22px', overflowY: 'auto', height: '100%', boxSizing: 'border-box' }}>
      <p style={{ margin: '0 0 1px', fontWeight: 'bold', fontSize: 14 }}>{isEs ? titleEs : titleEn}</p>
      <p style={{ margin: '0 0 12px', fontSize: 11, color: '#666' }}>{isEs ? subtitleEs : subtitleEn}</p>

      <div style={hr} />

      <p style={{ margin: '0 0 10px', lineHeight: 1.6 }}>{isEs ? descEs : descEn}</p>

      <p style={{ margin: '0 0 6px', fontWeight: 'bold', fontSize: 12 }}>{isEs ? checklistLabelEs : checklistLabelEn}</p>
      <div style={{ marginBottom: 6 }}>
        {steps.map((step, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 5 }}>
            <span style={{ color: '#1A6A1A', fontWeight: 'bold', flexShrink: 0, lineHeight: '1.55' }}>✓</span>
            <span>{step}</span>
          </div>
        ))}
      </div>

      <div style={hr} />
      <p style={{ margin: '0 0 10px', fontWeight: 'bold', fontSize: 13 }}>{isEs ? galleryTitleEs : galleryTitleEn}</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
        {Array.from({ length: displayCount }, (_, i) => (
          photos.length > 0 ? (
            <GalleryThumb
              key={i}
              src={photos[i]}
              caption={`${photoLabel} ${i + 1}`}
              onPreview={onPreview}
            />
          ) : (
            <PhotoSlot
              key={i}
              number={i + 1}
              src={undefined}
              label={`${photoLabel} ${i + 1}`}
              onPreview={onPreview}
            />
          )
        ))}
      </div>
    </div>
  );
}

// ── Silueta content view ──────────────────────────────────────────────────────

const SILUETA_STEPS_EN = [
  'Analysis of the client\'s body shape and proportions.',
  'Identification of the silhouette type (A, H, V, X, O).',
  'Personalised styling recommendations to balance proportions.',
  'Guidelines on cuts, necklines, and garment lengths.',
  'Outfit suggestions that enhance the client\'s natural features.',
];

const SILUETA_STEPS_ES = [
  'Análisis de la forma corporal y las proporciones de la clienta.',
  'Identificación del tipo de silueta (A, H, V, X, O).',
  'Recomendaciones de styling personalizadas para equilibrar proporciones.',
  'Guías sobre cortes, escotes y largos de prendas.',
  'Sugerencias de outfits que realcen los rasgos naturales de la clienta.',
];

function SiluetaView({ photos, onPreview }: { photos: string[]; onPreview: (src: string) => void }) {
  return (
    <ProjectIntroView
      titleEn="Body Silhouette Project"
      titleEs="Proyecto Silueta Corporal"
      subtitleEn="Image Consulting · Boggione"
      subtitleEs="Consultoría de Imagen · Boggione"
      descEn="An image consulting project focused on identifying and working with different body silhouettes. Through detailed analysis, each silhouette type is studied to guide personalised styling recommendations that enhance natural proportions and the client's unique features."
      descEs="Un proyecto de consultoría de imagen centrado en identificar y trabajar con diferentes siluetas corporales. A través de un análisis detallado, se estudia cada tipo de silueta para orientar recomendaciones de styling personalizadas que realcen las proporciones naturales y los rasgos únicos de cada clienta."
      checklistLabelEn="What the project covers:"
      checklistLabelEs="Qué abarca el proyecto:"
      stepsEn={SILUETA_STEPS_EN}
      stepsEs={SILUETA_STEPS_ES}
      galleryTitleEn="Project Gallery"
      galleryTitleEs="Galería del Proyecto"
      photos={photos}
      slotCount={12}
      onPreview={onPreview}
    />
  );
}

// ── Cata (Final Work Of the Career) content view ─────────────────────────────

const CATA_STEPS_EN = [
  'Comprehensive body silhouette analysis and styling recommendations.',
  'Visagism analysis: facial geometry, hair, and make-up guidance.',
  'Colour analysis and definition of the client\'s seasonal palette.',
  'Wardrobe organisation and functional closet planning.',
  'Personalised outfit suggestions based on lifestyle and style profile.',
  'Final presentation of a complete personal image project.',
];

const CATA_STEPS_ES = [
  'Análisis integral de silueta corporal y recomendaciones de styling.',
  'Análisis de visagismo: geometría facial, orientación de cabello y maquillaje.',
  'Análisis de color y definición de la paleta estacional de la clienta.',
  'Organización del guardarropa y planificación de un armario funcional.',
  'Sugerencias de outfits personalizadas según estilo de vida y perfil de estilo.',
  'Presentación final de un proyecto de imagen personal completo.',
];

function CataView({ photos, onPreview }: { photos: string[]; onPreview: (src: string) => void }) {
  return (
    <ProjectIntroView
      titleEn="Final Work Of The Career"
      titleEs="Trabajo Final de Carrera"
      subtitleEn="Image Consulting · Boggione"
      subtitleEs="Consultoría de Imagen · Boggione"
      descEn="The culminating project of the image consulting programme, integrating all areas of study — body silhouette, visagism, colour analysis, wardrobe organisation, and personal styling — into a comprehensive client case study."
      descEs="El proyecto integrador del programa de consultoría de imagen, que articula todas las áreas de estudio — silueta corporal, visagismo, análisis de color, organización de guardarropa y styling personal — en un caso de cliente completo."
      checklistLabelEn="What the project integrates:"
      checklistLabelEs="Qué integra el proyecto:"
      stepsEn={CATA_STEPS_EN}
      stepsEs={CATA_STEPS_ES}
      galleryTitleEn="Project Gallery"
      galleryTitleEs="Galería del Proyecto"
      photos={photos}
      slotCount={12}
      onPreview={onPreview}
    />
  );
}

// ── Visagismo content view ────────────────────────────────────────────────────

const VISAGISMO_STEPS_EN = [
  'Analysis of the client\'s facial shape and features.',
  'Identification of facial geometry (oval, round, square, heart, diamond, etc.).',
  'Recommendations for haircuts that complement the face shape.',
  'Guidance on accessories, earrings, and necklines.',
  'Make-up suggestions tailored to the client\'s facial structure.',
];

const VISAGISMO_STEPS_ES = [
  'Análisis de la forma facial y los rasgos de la clienta.',
  'Identificación de la geometría facial (ovalado, redondo, cuadrado, corazón, diamante, etc.).',
  'Recomendaciones de cortes de cabello que complementen la forma del rostro.',
  'Orientación sobre accesorios, aros y escotes.',
  'Sugerencias de maquillaje adaptadas a la estructura facial de la clienta.',
];

function VisagismoView({ photos, onPreview }: { photos: string[]; onPreview: (src: string) => void }) {
  return (
    <ProjectIntroView
      titleEn="Visagism Project"
      titleEs="Proyecto Visagismo"
      subtitleEn="Image Consulting · Boggione"
      subtitleEs="Consultoría de Imagen · Boggione"
      descEn="A project exploring the principles of visagism — the art of analysing facial features to recommend haircuts, accessories, make-up, and styling choices that harmonise with each person's unique facial structure and personal style."
      descEs="Un proyecto que explora los principios del visagismo: el arte de analizar los rasgos del rostro para recomendar cortes de cabello, accesorios, maquillaje y elecciones de styling que armonicen con la estructura facial única y el estilo personal de cada persona."
      checklistLabelEn="What the project covers:"
      checklistLabelEs="Qué abarca el proyecto:"
      stepsEn={VISAGISMO_STEPS_EN}
      stepsEs={VISAGISMO_STEPS_ES}
      galleryTitleEn="Project Gallery"
      galleryTitleEs="Galería del Proyecto"
      photos={photos}
      slotCount={12}
      onPreview={onPreview}
    />
  );
}

// ── Generic Project Page Gallery (for dynamically uploaded projects) ──────────

function ProjectPageGalleryView({ slug, photos, onPreview }: {
  slug: string;
  photos: string[];
  onPreview: (src: string) => void;
}) {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const Ff = 'Tahoma, "MS Sans Serif", Arial, sans-serif';
  const photoLabel = isEs ? 'Pág.' : 'Page';
  const galleryTitle = isEs ? 'Galería del Proyecto' : 'Project Gallery';
  const emptyMsg = isEs ? 'Sin páginas. Sube un PDF desde la app móvil.' : 'No pages yet. Upload a PDF from the mobile app.';

  return (
    <div style={{ fontFamily: Ff, fontSize: 12, lineHeight: 1.55, color: '#1A1A1A', padding: '18px 22px', overflowY: 'auto', height: '100%', boxSizing: 'border-box' }}>
      <p style={{ margin: '0 0 1px', fontWeight: 'bold', fontSize: 14 }}>{slug}</p>
      <p style={{ margin: '0 0 12px', fontSize: 11, color: '#666' }}>Image Consulting · Boggione</p>

      <div style={{ border: 'none', borderTop: '1px solid #C8C8C8', margin: '14px 0 10px' }} />
      <p style={{ margin: '0 0 10px', fontWeight: 'bold', fontSize: 13 }}>{galleryTitle}</p>

      {photos.length === 0 ? (
        <p style={{ fontSize: 11, color: '#888', fontStyle: 'italic' }}>{emptyMsg}</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
          {photos.map((src, i) => (
            <GalleryThumb
              key={i}
              src={src}
              caption={`${photoLabel} ${i + 1}`}
              onPreview={onPreview}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Wardrobe Reset content view ───────────────────────────────────────────────

// Photo order: applied sequentially — swap 1↔2, swap 3↔5,
// rotate 9→7, 7→8, 8→9, then swap pos-9↔pos-12
const WR_PHOTOS = [
  '/fashion-production/wardrobe-reset/wr-02.jpg',
  '/fashion-production/wardrobe-reset/wr-01.jpg',
  '/fashion-production/wardrobe-reset/wr-05.jpg',
  '/fashion-production/wardrobe-reset/wr-04.jpg',
  '/fashion-production/wardrobe-reset/wr-03.jpg',
  '/fashion-production/wardrobe-reset/wr-06.jpg',
  '/fashion-production/wardrobe-reset/wr-09.jpg',
  '/fashion-production/wardrobe-reset/wr-07.jpg',
  '/fashion-production/wardrobe-reset/wr-12.jpg',
  '/fashion-production/wardrobe-reset/wr-08.jpg',
  '/fashion-production/wardrobe-reset/wr-10.jpg',
  '/fashion-production/wardrobe-reset/wr-11.jpg',
  '/fashion-production/wardrobe-reset/wr-13.jpg',
  '/fashion-production/wardrobe-reset/wr-14.jpg',
  '/fashion-production/wardrobe-reset/wr-17.jpg',
  '/fashion-production/wardrobe-reset/wr-15.jpg',
  '/fashion-production/wardrobe-reset/wr-16.jpg',
];

const WR_STEPS_EN = [
  'Review the wardrobe together.',
  'Empty and clean the closet.',
  'Organize every garment.',
  'Steam, iron or fold pieces when needed.',
  'Reorganize the wardrobe.',
  'Build a digital wardrobe.',
  'Create personalized outfits.',
  'If requested, help with resale, donation or upcycling.',
];

const WR_STEPS_ES = [
  'Revisar el guardarropa juntas.',
  'Vaciar y limpiar el armario.',
  'Organizar cada prenda.',
  'Vaporizar, planchar o doblar cuando sea necesario.',
  'Reorganizar el armario.',
  'Crear un guardarropa digital.',
  'Crear outfits personalizados.',
  'Si se solicita: ayudar con reventa, donación o upcycling.',
];

const F = 'Tahoma, "MS Sans Serif", Arial, sans-serif';

function WardrobeResetView({ onPreview }: { onPreview: (src: string) => void }) {
  const { lang: language } = useLanguage();
  const isEs       = language === 'es';
  const steps      = isEs ? WR_STEPS_ES : WR_STEPS_EN;
  const photoLabel = isEs ? 'Foto' : 'Photo';
  const galleryTitle = isEs ? 'Galería del Proyecto' : 'Project Gallery';
  const howLabel   = isEs ? 'Cómo trabajo' : 'How I work';

  const hr: React.CSSProperties = { border: 'none', borderTop: '1px solid #C8C8C8', margin: '14px 0 10px' };

  return (
    <div style={{ fontFamily: F, fontSize: 12, lineHeight: 1.55, color: '#1A1A1A', padding: '18px 22px', overflowY: 'auto', height: '100%', boxSizing: 'border-box' }}>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <p style={{ margin: '0 0 1px', fontWeight: 'bold', fontSize: 14 }}>{isEs ? 'Reset de Guardarropa' : 'Wardrobe Reset'}</p>
      <p style={{ margin: '0 0 12px', fontSize: 11, color: '#666' }}>{howLabel}</p>

      {/* ── Checklist ──────────────────────────────────────────────────────── */}
      <div style={{ marginBottom: 6 }}>
        {steps.map((step, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 5 }}>
            <span style={{ color: '#1A6A1A', fontWeight: 'bold', flexShrink: 0, lineHeight: '1.55' }}>✓</span>
            <span>{step}</span>
          </div>
        ))}
      </div>

      {/* ── Gallery ────────────────────────────────────────────────────────── */}
      <div style={hr} />
      <p style={{ margin: '0 0 10px', fontWeight: 'bold', fontSize: 13 }}>{galleryTitle}</p>

      {/* Photos 1–15 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 12 }}>
        {WR_PHOTOS.slice(0, 15).map((src, i) => (
          <GalleryThumb
            key={i}
            src={src}
            caption={`${photoLabel} ${i + 1}`}
            onPreview={onPreview}
          />
        ))}
      </div>

      {/* Before & After separator */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '10px 0 10px' }}>
        <div style={{ flex: 1, borderTop: '1px dashed #AAAAAA' }} />
        <span style={{ fontSize: 11, color: '#555', fontWeight: 'bold', whiteSpace: 'nowrap', letterSpacing: '0.03em' }}>
          {isEs ? 'Antes y Después' : 'Before & After'}
        </span>
        <div style={{ flex: 1, borderTop: '1px dashed #AAAAAA' }} />
      </div>

      {/* Photos 16–17 as Before / After pair */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 20 }}>
        {WR_PHOTOS.slice(15).map((src, i) => (
          <GalleryThumb
            key={i}
            src={src}
            caption={i === 0 ? (isEs ? 'Antes' : 'Before') : (isEs ? 'Después' : 'After')}
            onPreview={onPreview}
          />
        ))}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function FashionProduction() {
  const { t, lang: language } = useLanguage();

  // ── API data ───────────────────────────────────────────────────────────────
  const { data: allPages = [] } = useGetFinalProjectPages();
  const { data: allProjects = [] } = useGetFinalProjects();

  // Group page srcs by slug
  const pagesBySlugs = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const page of allPages.sort((a, b) => a.pageIndex - b.pageIndex)) {
      if (!map.has(page.projectSlug)) map.set(page.projectSlug, []);
      map.get(page.projectSlug)!.push(page.src);
    }
    return map;
  }, [allPages]);

  // Get cover src by slug for folder icons
  const coverBySlugs = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of allProjects) {
      if (p.coverSrc) map.set(p.slug, p.coverSrc);
    }
    return map;
  }, [allProjects]);

  // Build dynamic root: inject extra API-only project folders into final-styling
  const ROOT = useMemo(() => {
    const extraSlugs = allProjects
      .map((p) => p.slug)
      .filter((s) => !KNOWN_SLUGS.includes(s));

    return STATIC_ROOT.map((item) => {
      if (item.id !== 'final-styling') return item;

      // Update covers on known folders too
      const updatedKnown = (item.children ?? []).map((child) => {
        const cover = coverBySlugs.get(child.id);
        return cover ? { ...child, cover } : child;
      });

      const extraChildren: Item[] = extraSlugs.map((slug) => ({
        id: `fp-${slug}`,
        kind: 'folder' as ItemKind,
        labelKey: `fp-${slug}`,
        cover: coverBySlugs.get(slug),
        customView: `api-project-${slug}`,
        children: [],
      }));

      return { ...item, children: [...updatedKnown, ...extraChildren] };
    });
  }, [allProjects, coverBySlugs]);

  const [stack,    setStack]    = useState<{ labelKey: string; items: Item[]; customView?: string }[]>([]);
  const [preview,  setPreview]  = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const current     = stack.length === 0 ? { labelKey: 'fashionProduction', items: ROOT, customView: undefined } : stack[stack.length - 1];
  const currentItems = current.items;
  const pathLabels   = [t('fashionProduction'), ...stack.map(s => {
    const fb = FILE_LABELS[s.labelKey];
    if (fb) return language === 'es' ? fb.es : fb.en;
    return t(s.labelKey) || s.labelKey;
  })];
  const path         = pathLabels.join(' > ');

  function getLabel(item: Item) {
    const fb = FILE_LABELS[item.labelKey];
    if (fb) return language === 'es' ? fb.es : fb.en;
    return t(item.labelKey) || item.labelKey;
  }

  function handleOpen(item: Item) {
    if (item.kind === 'folder') {
      setStack(s => [...s, { labelKey: item.labelKey, items: item.children ?? [], customView: item.customView }]);
      setSelected(null);
    } else if (item.src) {
      setPreview(item.src);
    }
  }

  function goBack() {
    setStack(s => s.slice(0, -1));
    setSelected(null);
  }

  // Status bar label for custom views
  function customViewLabel(): string {
    const cv = current.customView;
    if (!cv) {
      const count = currentItems.length;
      const sel = currentItems.find(i => i.id === selected);
      return `${count} ${language === 'es' ? (count !== 1 ? 'objetos' : 'objeto') : (count !== 1 ? 'objects' : 'object')}${sel ? ` · ${getLabel(sel)}` : ''}`;
    }
    if (cv === 'wardrobe-reset') return t('fpWardrobeReset');
    if (cv === 'silueta') return language === 'es' ? 'Proyecto Silueta Corporal' : 'Body Silhouette Project';
    if (cv === 'cata') return language === 'es' ? 'Trabajo Final de Carrera' : 'Final Work Of The Career';
    if (cv === 'visagismo') return language === 'es' ? 'Proyecto Visagismo' : 'Visagism Project';
    if (cv.startsWith('api-project-')) {
      const slug = cv.slice('api-project-'.length);
      return slug;
    }
    return '';
  }

  // Resolve dynamic project slug from customView key
  const apiProjectSlug = current.customView?.startsWith('api-project-')
    ? current.customView.slice('api-project-'.length)
    : null;

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#ECE9D8', overflow: 'hidden' }}>

      {/* ── Toolbar ────────────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 4,
        padding: '2px 4px',
        borderBottom: '1px solid #ACA899',
        background: '#ECE9D8',
        flexShrink: 0,
      }}>
        <button
          disabled={stack.length === 0}
          onClick={goBack}
          title={language === 'es' ? 'Atrás' : 'Back'}
          style={{
            width: 24, height: 22,
            fontFamily: 'Tahoma, Arial, sans-serif', fontSize: 14,
            background: '#ECE9D8',
            border: '2px solid',
            borderColor: stack.length > 0 ? '#FFFFFF #808080 #808080 #FFFFFF' : '#D4D0C8 #D4D0C8 #D4D0C8 #D4D0C8',
            cursor: stack.length > 0 ? 'pointer' : 'default',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: stack.length > 0 ? '#000' : '#999',
            padding: 0,
          }}
        >
          ‹
        </button>

        <div style={{
          flex: 1, height: 20,
          background: 'white',
          border: '2px solid', borderColor: '#808080 #FFFFFF #FFFFFF #808080',
          fontFamily: 'Tahoma, Arial, sans-serif', fontSize: 11,
          padding: '0 4px',
          display: 'flex', alignItems: 'center',
          overflow: 'hidden', whiteSpace: 'nowrap',
        }}>
          {path}
        </div>
      </div>

      {/* ── Content area ───────────────────────────────────────────────────── */}
      <div
        style={{
          flex: 1,
          background: 'white',
          border: '2px solid', borderColor: '#808080 #FFFFFF #FFFFFF #808080',
          margin: 4,
          overflow: 'hidden',
          position: 'relative',
        }}
        onClick={() => setSelected(null)}
      >
        {/* Custom views */}
        {current.customView === 'wardrobe-reset'   && <WardrobeResetView onPreview={setPreview} />}
        {current.customView === 'fp-certificates' && <FPCertificatesView language={language} />}
        {current.customView === 'silueta'   && <SiluetaView   photos={pagesBySlugs.get('silueta')   ?? []} onPreview={setPreview} />}
        {current.customView === 'cata'      && <CataView      photos={pagesBySlugs.get('cata')      ?? []} onPreview={setPreview} />}
        {current.customView === 'visagismo' && <VisagismoView photos={pagesBySlugs.get('visagismo') ?? []} onPreview={setPreview} />}
        {apiProjectSlug && (
          <ProjectPageGalleryView
            slug={apiProjectSlug}
            photos={pagesBySlugs.get(apiProjectSlug) ?? []}
            onPreview={setPreview}
          />
        )}

        {/* Standard icon grid */}
        {!current.customView && (
          <div style={{
            width: '100%', height: '100%',
            overflow: 'auto',
            padding: 8,
            display: 'flex',
            flexWrap: 'wrap',
            alignContent: 'flex-start',
            gap: 4,
            boxSizing: 'border-box',
          }}>
            {currentItems.length === 0 && (
              <div style={{
                width: '100%', padding: '32px 0', textAlign: 'center',
                fontFamily: 'Tahoma, Arial, sans-serif', fontSize: 12, color: '#666',
              }}>
                {language === 'es' ? 'Esta carpeta está vacía.' : 'This folder is empty.'}
              </div>
            )}
            {currentItems.map(item => (
              <ExplorerItem
                key={item.id}
                label={getLabel(item)}
                kind={item.kind}
                selected={selected === item.id}
                onSelect={e => { e.stopPropagation(); setSelected(item.id); }}
                onOpen={() => handleOpen(item)}
                cover={item.cover}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Status bar ─────────────────────────────────────────────────────── */}
      <div style={{
        borderTop: '1px solid #ACA899',
        padding: '2px 6px',
        fontFamily: 'Tahoma, Arial, sans-serif', fontSize: 11, color: '#444',
        flexShrink: 0,
      }}>
        {customViewLabel()}
      </div>

      {/* ── Image preview overlay ───────────────────────────────────────────── */}
      {preview && (
        <div
          onClick={() => setPreview(null)}
          style={{
            position: 'absolute', inset: 0, zIndex: 50,
            background: 'rgba(0,0,0,0.82)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'zoom-out',
          }}
        >
          <img
            src={preview}
            alt={language === 'es' ? 'Vista previa' : 'Preview'}
            style={{ maxWidth: '96%', maxHeight: '96%', objectFit: 'contain', boxShadow: '0 4px 32px rgba(0,0,0,0.8)' }}
          />
        </div>
      )}
    </div>
  );
}

// ── ExplorerItem ──────────────────────────────────────────────────────────────

interface ExplorerItemProps {
  label:    string;
  kind:     ItemKind;
  selected: boolean;
  onSelect: (e: React.MouseEvent) => void;
  onOpen:   () => void;
  cover?:   string;
}

function ExplorerItem({ label, kind, selected, onSelect, onOpen, cover }: ExplorerItemProps) {
  return (
    <div
      onClick={onSelect}
      onDoubleClick={onOpen}
      style={{
        width: 80, padding: '6px 4px 4px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
        cursor: 'default',
        background: selected ? '#0A246A' : 'transparent',
        userSelect: 'none',
      }}
    >
      <div style={{ pointerEvents: 'none' }}>
        {kind === 'folder' && cover ? (
          <img
            src={cover}
            alt=""
            style={{ width: 40, height: 32, objectFit: 'contain', imageRendering: 'pixelated', display: 'block' }}
          />
        ) : kind === 'folder' ? (
          <FolderIcon size={40} />
        ) : kind === 'document' ? (
          <DocumentFileIcon size={40} />
        ) : (
          <ImageFileIcon size={40} />
        )}
      </div>
      <div style={{
        fontFamily: 'Tahoma, Arial, sans-serif', fontSize: 11,
        textAlign: 'center', lineHeight: 1.2,
        color: selected ? 'white' : '#000',
        wordBreak: 'break-word', maxWidth: 72,
        padding: selected ? '1px 2px' : 0,
        background: selected ? '#0A246A' : 'transparent',
      }}>
        {label}
      </div>
    </div>
  );
}
