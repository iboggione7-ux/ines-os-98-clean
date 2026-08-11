import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import {
  useGetMaterialLabCards,
  useGetMaterialLabGallery,
  type MaterialLabCard,
} from '@workspace/api-client-react';

const F     = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";
const MONO  = "'Courier New', Courier, monospace";

const ANIM = `
@keyframes fadeIn { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:none} }
`;

// ── Ruled notebook line background ───────────────────────────────────────────
const RULED_BG = `repeating-linear-gradient(
  transparent, transparent 22px,
  rgba(80,160,80,0.13) 22px, rgba(80,160,80,0.13) 23px
)`;

const YELLOW_RULED = `repeating-linear-gradient(
  transparent, transparent 22px,
  rgba(200,184,64,0.15) 22px, rgba(200,184,64,0.15) 23px
)`;

// ── Helpers ───────────────────────────────────────────────────────────────────
function SectionHeader({ icon, label }: { icon: string; label: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '8px',
      borderBottom: '2px solid #60A060',
      paddingBottom: '5px', marginBottom: '16px', marginTop: '24px',
    }}>
      <span style={{ fontSize: '15px' }}>{icon}</span>
      <h2 style={{
        fontFamily: SERIF, fontSize: '14px', fontWeight: 'bold',
        color: '#1A4020', margin: 0, letterSpacing: '0.02em',
      }}>{label}</h2>
      <div style={{ flex: 1, borderTop: '1px dashed #90C890', marginTop: '2px' }} />
    </div>
  );
}

function MaterialCard({ name, desc, researchOnly, mediaSrc, mediaType = 'image', objectPosition = 'center' }: {
  name: string;
  desc: string;
  researchOnly?: string;
  mediaSrc?: string;
  mediaType?: 'image' | 'video';
  objectPosition?: string;
}) {
  return (
    <div style={{
      background: '#F4F4F0',
      border: '1px solid #C0C0C0',
      borderRadius: '3px',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      animation: 'fadeIn 0.3s ease',
      padding: '4px',
      gap: '0',
    }}>
      {/* media area — mounted like a sample */}
      <div style={{
        height: '110px',
        background: '#D8D8D4',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        gap: '6px',
        border: '1px solid #A0A09C',
        borderRadius: '2px',
        overflow: 'hidden',
        position: 'relative',
      }}>
        {mediaSrc && mediaType === 'video' ? (
          <video
            src={mediaSrc}
            autoPlay
            loop
            muted
            playsInline
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : mediaSrc && mediaType === 'image' ? (
          <img
            src={mediaSrc}
            alt={name}
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition, display: 'block' }}
          />
        ) : (
          <>
            <span style={{ fontSize: '22px', opacity: 0.4 }}>🧪</span>
            <span style={{
              fontFamily: MONO, fontSize: '8px',
              color: '#2A5A30', opacity: 0.55, textAlign: 'center',
            }}>
              sample photo
            </span>
          </>
        )}
      </div>
      {/* text */}
      <div style={{ padding: '9px 10px 10px' }}>
        <div style={{
          fontFamily: F, fontSize: '10px', fontWeight: 'bold',
          color: '#1A3020', marginBottom: '4px',
        }}>
          {name}
        </div>
        {researchOnly && (
          <div style={{
            fontFamily: MONO, fontSize: '8px',
            color: '#607040', marginBottom: '4px',
            background: '#EEF8D8', border: '1px solid #A0C050',
            padding: '1px 5px', display: 'inline-block',
          }}>
            {researchOnly}
          </div>
        )}
        <div style={{
          fontFamily: SERIF, fontSize: '10px',
          color: '#2A4030', lineHeight: 1.55,
        }}>
          {desc}
        </div>
      </div>
    </div>
  );
}

// ── Static fallback data ──────────────────────────────────────────────────────

/** Keyed by the same slug used in the API */
const STATIC_CARD_MEDIA: Record<string, { mediaSrc: string; mediaType: 'image' | 'video'; objectPosition: string }> = {
  'kombucha':          { mediaSrc: '/materiallab/kombucha2.jpg',  mediaType: 'image', objectPosition: 'center center' },
  'agar-agar':         { mediaSrc: '/materiallab/agaragar2.jpg',  mediaType: 'image', objectPosition: 'center 40%' },
  'biohilos':          { mediaSrc: '/materiallab/biohilos2.jpg',  mediaType: 'image', objectPosition: 'center 30%' },
  'biogemas':          { mediaSrc: '/materiallab/biogemas.jpg',   mediaType: 'image', objectPosition: 'center 55%' },
  'natural-pigments':  { mediaSrc: '/materiallab/pigmentos2.jpg', mediaType: 'image', objectPosition: 'center 45%' },
  'pla':               { mediaSrc: '/materiallab/pla3d.jpg',      mediaType: 'image', objectPosition: 'center 20%' },
};

const STATIC_GALLERY: { src: string; pos: string }[] = [
  // row 1
  { src: '/materiallab/gallery/g12.jpg', pos: 'center 40%' },
  { src: '/materiallab/gallery/g1.jpg',  pos: 'center 35%' },
  { src: '/materiallab/gallery/g15.jpg', pos: 'center 50%' },
  { src: '/materiallab/gallery/g4.jpg',  pos: 'center 45%' },
  { src: '/materiallab/gallery/g16.jpg', pos: 'center 40%' },
  { src: '/materiallab/gallery/g21.jpg', pos: 'center 50%' },
  // row 2
  { src: '/materiallab/gallery/g2.jpg',  pos: 'center 50%' },
  { src: '/materiallab/gallery/g14.jpg', pos: 'center 50%' },
  { src: '/materiallab/gallery/g5.jpg',  pos: 'center 35%' },
  { src: '/materiallab/gallery/g17.jpg', pos: 'center 40%' },
  { src: '/materiallab/gallery/g22.jpg', pos: 'center 45%' },
  { src: '/materiallab/gallery/g3.jpg',  pos: 'center 40%' },
  // row 3
  { src: '/materiallab/gallery/g7.jpg',  pos: 'center 40%' },
  { src: '/materiallab/gallery/g19.jpg', pos: 'center 40%' },
  { src: '/materiallab/gallery/g11.jpg', pos: 'center 50%' },
  { src: '/materiallab/gallery/g23.jpg', pos: 'center 40%' },
  { src: '/materiallab/gallery/g6.jpg',  pos: 'center 50%' },
  { src: '/materiallab/gallery/g13.jpg', pos: 'center 40%' },
  // row 4
  { src: '/materiallab/gallery/g18.jpg', pos: 'center 50%' },
  { src: '/materiallab/gallery/g24.jpg', pos: 'center 40%' },
  { src: '/materiallab/gallery/g9.jpg',  pos: 'center 50%' },
  { src: '/materiallab/gallery/g20.jpg', pos: 'center 45%' },
  { src: '/materiallab/gallery/g25.jpg', pos: 'center 40%' },
  { src: '/materiallab/gallery/g10.jpg', pos: 'center 40%' },
  // row 5
  { src: '/materiallab/gallery/g26.jpg', pos: 'center 50%' },
  { src: '/materiallab/gallery/g8.jpg',  pos: 'center 40%' },
  { src: '/materiallab/gallery/g27.jpg', pos: 'center 45%' },
  { src: '/materiallab/gallery/g28.jpg', pos: 'center 50%' },
  { src: '/materiallab/gallery/g29.jpg', pos: 'center 50%' },
  { src: '/materiallab/gallery/g30.jpg', pos: 'center 50%' },
];

function GalleryFrame({ src, pos, onClick }: { src: string; pos: string; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      style={{
        border: '1px solid #C0C0C0',
        borderRadius: '2px',
        aspectRatio: '1',
        overflow: 'hidden',
        position: 'relative',
        background: '#D8D8D4',
        boxShadow: '1px 1px 0 #808080',
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      <img
        src={src}
        style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, display: 'block' }}
      />
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function MaterialLab() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';

  // Fetch card photo overrides from the API
  const { data: apiCards = [] } = useGetMaterialLabCards();
  // Fetch gallery photos from the API
  const { data: apiGallery = [] } = useGetMaterialLabGallery();

  // Build lookup: cardKey → API photo src
  const apiCardSrc = new Map<string, string>(
    (apiCards as MaterialLabCard[])
      .filter((c) => !!c.src)
      .map((c) => [c.cardKey, c.src as string])
  );

  // Lightbox state
  const [lightbox, setLightbox] = useState<number | null>(null);
  const lightboxRef = useRef(lightbox);
  lightboxRef.current = lightbox;
  const galleryLenRef = useRef(0);

  useEffect(() => {
    if (!document.getElementById('matlab-anim')) {
      const s = document.createElement('style');
      s.id = 'matlab-anim';
      s.textContent = ANIM;
      document.head.appendChild(s);
    }
  }, []);

  // Keyboard navigation for lightbox
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (lightboxRef.current === null) return;
      const len = galleryLenRef.current;
      if (e.key === 'ArrowLeft') {
        setLightbox(i => i !== null ? (i - 1 + len) % len : null);
      } else if (e.key === 'ArrowRight') {
        setLightbox(i => i !== null ? (i + 1) % len : null);
      } else if (e.key === 'Escape') {
        setLightbox(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // ── Translations ──────────────────────────────────────────────────────
  const url = 'http://www.inesboggione.com.ar/materiallab/index.html';

  const heroTitle = isEs ? 'Laboratorio de Materiales' : 'Material Lab';
  const heroSub   = isEs
    ? 'Cuaderno de investigación & archivo experimental'
    : 'Research notebook & experimental archive';

  // § Philosophy
  const s1Label = isEs ? 'Filosofía de diseño' : 'Design Philosophy';
  const s1Text  = isEs
    ? 'Creo que la moda debería preguntarse de dónde vienen los materiales, cómo se fabrican y qué sucede cuando llegan al final de su vida. Mi práctica explora materiales de origen vegetal, procesos de bajo impacto y alternativas a los plásticos derivados del petróleo y al cuero animal. No busco la perfección — busco la dirección correcta.'
    : 'I believe fashion should question where materials come from, how they are made and what happens when they reach the end of their life. My practice explores plant-based materials, low-impact processes and alternatives to petroleum-based plastics and animal leather. I am not looking for perfection — I am looking for the right direction.';
  const s1Quote = isEs
    ? '"El material es el primer mensaje que una prenda envía al mundo."'
    : '"The material is the first message a garment sends to the world."';

  // § Materials — merge static config with API overrides
  const s2Label = isEs ? 'Materiales explorados' : 'Materials Explored';

  interface MaterialDef {
    key: string;
    name: string;
    desc: string;
    researchOnly?: string;
    objectPosition: string;
  }

  const materialDefs: MaterialDef[] = isEs
    ? [
        { key: 'kombucha',         name: 'Cuero de Kombucha',       desc: 'Obtenido de la fermentación de la SCOBY (colonia simbiótica de bacterias y levaduras). Produce láminas orgánicas flexibles, similares al cuero vegetal.',                                                      objectPosition: 'center center' },
        { key: 'agar-agar',        name: 'Bioplástico de Agar Agar', desc: 'Bioplástico a base de algas marinas. Translúcido, moldeable y biodegradable. Permite crear films, láminas y formas rígidas con pigmentos naturales.',                                                           objectPosition: 'center 40%' },
        { key: 'biohilos',         name: 'Biohilos (Alginato)',       desc: 'Hilos continuos obtenidos por extrusión de alginato de sodio en solución de calcio. Con apariencia perlada y 100% de origen vegetal.',                                                                          objectPosition: 'center 30%' },
        { key: 'biogemas',         name: 'Biogemas',                  desc: 'Gemas y formas tridimensionales elaboradas con bioplástico. Actualmente en investigación.',                                                                                                                      objectPosition: 'center 55%' },
        { key: 'natural-pigments', name: 'Pigmentos Naturales',       desc: 'Exploración de índigo natural, cúrcuma, remolacha y clorofila como fuente de color para biomateriales. Requieren mordiente para fijarse.',                                                                      objectPosition: 'center 45%' },
        { key: 'pla',              name: 'PLA / Impresión 3D',        desc: 'Filamento biodegradable de almidón de maíz o caña de azúcar. Lo uso para moldes de biosequins, botones y estructuras de soporte.',                                                                             objectPosition: 'center 20%' },
      ]
    : [
        { key: 'kombucha',         name: 'Kombucha Leather',          desc: 'Grown from a SCOBY (symbiotic colony of bacteria and yeast). Produces flexible organic sheets similar to plant-based leather.',                                                                                 objectPosition: 'center center' },
        { key: 'agar-agar',        name: 'Agar Agar Bioplastic',      desc: 'Seaweed-based bioplastic. Translucent, mouldable and biodegradable. Can be cast into films, sheets and rigid forms with natural pigments.',                                                                     objectPosition: 'center 40%' },
        { key: 'biohilos',         name: 'Biohilos (Alginate Filaments)', desc: 'Continuous threads made by extruding sodium alginate into a calcium solution. Pearlescent appearance, 100% plant-based.',                                                                                   objectPosition: 'center 30%' },
        { key: 'biogemas',         name: 'Biogems',                   desc: 'Three-dimensional gem shapes made from bioplastic. Currently under research.',                                                                                                                                  objectPosition: 'center 55%' },
        { key: 'natural-pigments', name: 'Natural Pigments',           desc: 'Natural indigo, turmeric, beetroot and chlorophyll as colour sources for biomaterials. Each behaves differently depending on humidity and substrate.',                                                          objectPosition: 'center 45%' },
        { key: 'pla',              name: 'PLA / 3D Printing',          desc: 'Biodegradable filament from corn starch or sugarcane. Used for biosequin moulds, buttons and support structures for other experiments.',                                                                       objectPosition: 'center 20%' },
      ];

  const materials = materialDefs.map((def) => {
    const apiSrc = apiCardSrc.get(def.key);
    const staticFallback = STATIC_CARD_MEDIA[def.key];
    return {
      ...def,
      mediaSrc: apiSrc ?? staticFallback?.mediaSrc,
      mediaType: (staticFallback?.mediaType ?? 'image') as 'image' | 'video',
      objectPosition: def.objectPosition,
    };
  });

  // § Recipe
  const recipeLabel = isEs ? 'Mi Receta Favorita' : 'My Favourite Recipe';
  const recipeTitle = isEs ? 'Biohilos de Alginato' : 'Alginate Biofilaments';
  const recipeDate  = isEs ? 'Última preparación: verano 2024' : 'Last prepared: summer 2024';
  const ingredients = isEs
    ? ['Alginato de sodio (2%)', 'Agua destilada', 'Glicerina (plasticizante)', 'Cloruro de calcio (2%)', 'Pigmento natural (opcional)']
    : ['Sodium alginate (2%)', 'Distilled water', 'Glycerin (plasticiser)', 'Calcium chloride (2%)', 'Natural pigment (optional)'];
  const steps = isEs
    ? ['Disolver alginato en agua destilada — mezclar bien y dejar reposar.', 'Añadir glicerina y pigmento natural si se desea.', 'Extruir con jeringa sobre solución de CaCl₂ — el hilo gelifica al instante.', 'Enjuagar con agua destilada.', 'Secar sobre bastidor o rejilla.']
    : ['Dissolve alginate in distilled water — mix well and rest.', 'Add glycerin and natural pigment if desired.', 'Extrude with a syringe into CaCl₂ solution — the thread gels instantly.', 'Rinse with distilled water.', 'Dry on a frame or rack.'];
  const recipeNote = isEs
    ? 'El hilo tiene una apariencia perlada y una textura similar al látex — pero completamente vegetal.'
    : 'The thread has a pearlescent appearance and a latex-like texture — but completely plant-based.';

  // § Lab notes
  const notesLabel = isEs ? 'Notas de laboratorio' : 'Laboratory Notes';
  const notes = isEs
    ? [
        'Los pigmentos se comportan de manera diferente según la humedad.',
        'Cada material enseña algo, incluso cuando falla.',
        'La textura suele ser más interesante que la perfección.',
        'La documentación es parte del proceso de diseño.',
      ]
    : [
        'Pigments behave differently depending on humidity.',
        'Every material teaches something, even when it fails.',
        'Texture is often more interesting than perfection.',
        'Documentation is part of the design process.',
      ];

  // § Gallery — use API photos when available, fall back to static array
  const galleryLabel = isEs ? 'Galería' : 'Gallery';
  const galleryNote  = isEs
    ? 'Fotos de muestras — archivo en construcción'
    : 'Material samples — archive in progress';

  // If API gallery has photos, show them; otherwise fall back to static
  const galleryFrames: { src: string; pos: string }[] =
    apiGallery.length > 0
      ? apiGallery.map((g) => ({ src: g.src, pos: 'center 50%' }))
      : STATIC_GALLERY;

  // Keep ref in sync for keyboard handler
  galleryLenRef.current = galleryFrames.length;

  // Close or clamp lightbox if the gallery source changes (API load replacing static)
  useEffect(() => {
    setLightbox(i => {
      if (i === null) return null;
      if (galleryFrames.length === 0) return null;
      return i >= galleryFrames.length ? galleryFrames.length - 1 : i;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [galleryFrames.length]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#D4D0C8', overflow: 'hidden' }}>

      {/* IE-style address bar */}
      <div style={{
        background: '#D4D0C8', borderBottom: '2px solid #808080',
        padding: '3px 6px', display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0,
      }}>
        <span style={{ fontFamily: F, fontSize: '11px' }}>📍</span>
        <div style={{
          background: '#FFF', border: '2px inset #808080',
          padding: '1px 6px', flex: 1, fontFamily: F, fontSize: '11px', color: '#555',
        }}>
          {url}
        </div>
      </div>

      {/* Scrollable content */}
      <div style={{ flex: 1, overflowY: 'auto', background: '#F4FFF4' }}>

        {/* ── Hero ── */}
        <div style={{
          background: 'linear-gradient(90deg, #1A4020, #2A6030, #1A4020)',
          color: '#E0FFE0', padding: '14px 20px 12px',
          borderBottom: '3px solid #103010',
        }}>
          <div style={{ fontFamily: SERIF, fontSize: '20px', fontWeight: 'bold', letterSpacing: '1px', marginBottom: '3px' }}>
            🔬 {heroTitle}
          </div>
          <div style={{ fontFamily: SERIF, fontSize: '11px', fontStyle: 'italic', opacity: 0.8 }}>
            {heroSub}
          </div>
        </div>

        {/* ── Two-column layout ── */}
        <div style={{ padding: '16px 20px 36px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px', gap: '22px', alignItems: 'start' }}>

            {/* ══ LEFT COLUMN ══ */}
            <div>

              {/* § 1 — Philosophy */}
              <SectionHeader icon="🌱" label={s1Label} />
              <div style={{
                background: '#FAFFF8',
                border: '1px solid #80B880',
                padding: '12px 14px',
                fontFamily: SERIF, fontSize: '12px', lineHeight: 1.75, color: '#1A2A1A',
                backgroundImage: RULED_BG,
                backgroundSize: '100% 23px',
                boxShadow: 'inset 3px 0 0 #60A060',
                marginBottom: '12px',
              }}>
                {s1Text}
              </div>
              <div style={{
                fontFamily: SERIF, fontSize: '12px', fontStyle: 'italic',
                color: '#1A4020', borderLeft: '3px solid #60A060',
                paddingLeft: '10px', margin: '0 0 4px',
              }}>
                {s1Quote}
              </div>

              {/* § 2 — Materials */}
              <SectionHeader icon="🧬" label={s2Label} />
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '8px',
                marginBottom: '6px',
              }}>
                {materials.map((m, i) => (
                  <MaterialCard
                    key={i}
                    name={m.name}
                    desc={m.desc}
                    researchOnly={m.researchOnly}
                    mediaSrc={m.mediaSrc}
                    mediaType={m.mediaType}
                    objectPosition={m.objectPosition}
                  />
                ))}
              </div>

            </div>{/* end left col */}

            {/* ══ RIGHT SIDEBAR ══ */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

              {/* Recipe card */}
              <div style={{
                background: '#F0FBF0',
                border: '2px solid #60A060',
                padding: '12px 14px',
              }}>
                <div style={{
                  fontFamily: F, fontSize: '9px', textTransform: 'uppercase',
                  letterSpacing: '0.1em', color: '#205020', marginBottom: '10px',
                  borderBottom: '1px dashed #80C080', paddingBottom: '4px',
                }}>
                  🧪 {recipeLabel}
                </div>

                <div style={{
                  fontFamily: SERIF, fontSize: '12px', fontWeight: 'bold',
                  color: '#1A4020', marginBottom: '2px',
                }}>
                  {recipeTitle}
                </div>
                <div style={{
                  fontFamily: MONO, fontSize: '8px', color: '#608060',
                  marginBottom: '10px',
                }}>
                  {recipeDate}
                </div>

                <div style={{
                  fontFamily: F, fontSize: '9px', textTransform: 'uppercase',
                  letterSpacing: '0.08em', color: '#407040', marginBottom: '5px',
                }}>
                  {isEs ? 'Ingredientes' : 'Ingredients'}
                </div>
                <div style={{ marginBottom: '10px' }}>
                  {ingredients.map((ing, i) => (
                    <div key={i} style={{
                      fontFamily: SERIF, fontSize: '10px', color: '#1A3020',
                      lineHeight: 1.5, paddingLeft: '8px',
                      borderLeft: '2px solid #80C080',
                      marginBottom: '2px',
                    }}>
                      + {ing}
                    </div>
                  ))}
                </div>

                <div style={{
                  fontFamily: F, fontSize: '9px', textTransform: 'uppercase',
                  letterSpacing: '0.08em', color: '#407040', marginBottom: '5px',
                }}>
                  {isEs ? 'Proceso' : 'Process'}
                </div>
                <ol style={{ margin: '0 0 10px', paddingLeft: '16px' }}>
                  {steps.map((s, i) => (
                    <li key={i} style={{
                      fontFamily: SERIF, fontSize: '10px', color: '#1A3020',
                      lineHeight: 1.55, marginBottom: '3px',
                    }}>
                      {s}
                    </li>
                  ))}
                </ol>

                <div style={{
                  background: '#E8F8E0', border: '1px solid #80C060',
                  padding: '7px 9px',
                  fontFamily: SERIF, fontSize: '10px', fontStyle: 'italic',
                  color: '#1A3020', lineHeight: 1.5,
                }}>
                  {recipeNote}
                </div>
              </div>

              {/* Lab notes */}
              <div style={{
                background: '#FFFDE8',
                border: '2px solid #C8B840',
                padding: '12px 14px',
                backgroundImage: YELLOW_RULED,
                backgroundSize: '100% 23px',
              }}>
                <div style={{
                  fontFamily: F, fontSize: '9px', textTransform: 'uppercase',
                  letterSpacing: '0.1em', color: '#605010', marginBottom: '10px',
                  borderBottom: '1px dashed #C8B840', paddingBottom: '4px',
                }}>
                  📌 {notesLabel}
                </div>
                {notes.map((note, i) => (
                  <div key={i} style={{
                    fontFamily: SERIF, fontSize: '11px', color: '#3A3010',
                    lineHeight: 1.6, marginBottom: '10px',
                    paddingLeft: '10px', borderLeft: '2px solid #D4C040',
                  }}>
                    {note}
                  </div>
                ))}
              </div>

            </div>{/* end sidebar */}
          </div>{/* end two-col grid */}

          {/* ══ GALLERY — full width ══ */}
          <div style={{ marginTop: '18px' }}>
            <SectionHeader icon="📷" label={galleryLabel} />
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(6, 1fr)',
              gap: '6px',
              marginBottom: '6px',
            }}>
              {galleryFrames.map((g, i) => (
                <GalleryFrame key={i} src={g.src} pos={g.pos} onClick={() => setLightbox(i)} />
              ))}
            </div>
            <p style={{
              fontFamily: F, fontSize: '9px', color: '#607060',
              fontStyle: 'italic', margin: '4px 0 0',
            }}>
              {galleryNote}
            </p>
          </div>
        </div>
      </div>

      {/* ── Lightbox overlay ── */}
      {lightbox !== null && (() => {
        const frame = galleryFrames[lightbox];
        if (!frame) return null;
        const total = galleryFrames.length;
        return (
          <div
            onClick={() => setLightbox(null)}
            style={{
              position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.88)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              zIndex: 9999,
            }}
          >
            {/* Prev */}
            <button
              onClick={e => { e.stopPropagation(); setLightbox(i => i !== null ? (i - 1 + total) % total : null); }}
              style={{
                position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)',
                fontFamily: F, fontSize: '18px', background: '#C0C0C0', border: '2px outset #DFDFDF',
                cursor: 'pointer', padding: '4px 10px', zIndex: 10000,
              }}
            >◀</button>

            <img
              src={frame.src}
              alt={`Gallery photo ${lightbox + 1}`}
              onClick={e => e.stopPropagation()}
              style={{
                maxHeight: '85vh', maxWidth: '80vw',
                border: '3px solid #C0C0C0', boxShadow: '4px 4px 0 #000',
                display: 'block',
              }}
            />

            {/* Next */}
            <button
              onClick={e => { e.stopPropagation(); setLightbox(i => i !== null ? (i + 1) % total : null); }}
              style={{
                position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)',
                fontFamily: F, fontSize: '18px', background: '#C0C0C0', border: '2px outset #DFDFDF',
                cursor: 'pointer', padding: '4px 10px', zIndex: 10000,
              }}
            >▶</button>

            {/* Close */}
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

            {/* Counter */}
            <span style={{
              position: 'absolute', bottom: '16px', left: '50%', transform: 'translateX(-50%)',
              fontFamily: F, fontSize: '11px', color: '#CCC',
            }}>
              {lightbox + 1} / {total}
            </span>
          </div>
        );
      })()}
    </div>
  );
}
