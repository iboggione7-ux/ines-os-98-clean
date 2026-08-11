import { useLanguage } from '@/context/LanguageContext';
import { useEffect, useState } from 'react';
import { useGetSustainabilityExperiments } from '@workspace/api-client-react';

const F     = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

const ANIMS = `
@keyframes bubble { 0%{transform:translateY(0) scale(1);opacity:0.7} 100%{transform:translateY(-80px) scale(0.5);opacity:0} }
@keyframes fadeIn { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:none} }
@keyframes shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
`;

const SLOT_LABELS_ES = ['Experimento 01', 'Experimento 02', 'Experimento 03', 'Experimento 04'];
const SLOT_LABELS_EN = ['Experiment 01', 'Experiment 02', 'Experiment 03', 'Experiment 04'];

function Bubble({ size, left, delay, duration }: { size: number; left: string; delay: string; duration: string }) {
  return (
    <div style={{
      position: 'absolute', bottom: '0', left,
      width: `${size}px`, height: `${size}px`,
      borderRadius: '50%',
      border: '1.5px solid rgba(80,160,80,0.6)',
      background: 'radial-gradient(circle at 30% 30%, rgba(200,255,200,0.4), rgba(80,160,80,0.1))',
      animation: `bubble ${duration} ${delay} ease-in infinite`,
    }} />
  );
}

// ── Experiment tile ────────────────────────────────────────────────────────────
interface ExpTileProps {
  src: string | null;
  titleEs: string;
  titleEn: string;
  descEs: string | null;
  descEn: string | null;
  isEs: boolean;
}

export function ExpTile({ src, titleEs, titleEn, descEs, descEn, isEs }: ExpTileProps) {
  const [hovered, setHovered] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [imgLoading, setImgLoading] = useState(!!src);
  const title = isEs ? titleEs : titleEn;
  const desc  = isEs ? descEs : descEn;

  // Reset error/loading state whenever the src URL changes (e.g. admin uploads a new photo)
  useEffect(() => {
    setImgError(false);
    setImgLoading(!!src);
  }, [src]);

  const showPlaceholder = !src || imgError;
  const showShimmer = !!src && !imgError && imgLoading;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative',
        border: '2px solid #808080',
        overflow: 'hidden',
        aspectRatio: '3 / 4',
        background: '#C8E8C0',
        cursor: 'default',
        animation: 'fadeIn 0.35s ease',
        boxShadow: '1px 1px 0 #404040',
      }}
    >
      {!showPlaceholder ? (
        <img
          src={src}
          alt={title}
          onError={() => { setImgError(true); setImgLoading(false); }}
          onLoad={() => setImgLoading(false)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block' }}
        />
      ) : (
        /* Soft green placeholder tile — shown when no photo or when the image fails to load */
        <div style={{
          width: '100%', height: '100%',
          background: 'linear-gradient(135deg, #C8E8C0, #A0D090)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: '24px', opacity: 0.4 }}>🔬</span>
        </div>
      )}

      {/* Shimmer overlay — visible while the image is in-flight, fades out once loaded */}
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(90deg, #C8E8C0 25%, #E4F8E0 50%, #C8E8C0 75%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.4s ease-in-out infinite',
        opacity: showShimmer ? 1 : 0,
        transition: 'opacity 0.3s ease',
        pointerEvents: 'none',
      }} />

      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        maxHeight: '40%',
        background: 'rgba(0,20,0,0.72)',
        color: '#D0FFD0',
        padding: '6px 7px',
        fontFamily: F,
        opacity: hovered ? 1 : 0,
        transition: 'opacity 0.18s ease',
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}>
        <div style={{ fontSize: '9px', fontWeight: 'bold', lineHeight: 1.3, flexShrink: 0 }}>{title}</div>
        {desc && (
          <div style={{
            fontSize: '8px', marginTop: '3px', opacity: 0.85, lineHeight: 1.4, fontStyle: 'italic',
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
          }}>{desc}</div>
        )}
      </div>
    </div>
  );
}

// ── Designer card ──────────────────────────────────────────────────────────────
function DesignerCard({ name, origin, text }: { name: string; origin?: string; text: string }) {
  return (
    <div style={{
      background: '#FAFFF8',
      border: '1px solid #80B880',
      padding: '11px 13px',
      animation: 'fadeIn 0.35s ease',
      backgroundImage: 'repeating-linear-gradient(transparent,transparent 22px,rgba(80,160,80,0.1) 22px,rgba(80,160,80,0.1) 23px)',
      backgroundSize: '100% 23px',
      boxShadow: 'inset 3px 0 0 #60A060',
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '5px' }}>
        <span style={{ fontFamily: SERIF, fontSize: '12px', fontWeight: 'bold', color: '#1A3020' }}>
          {name}
        </span>
        {origin && (
          <span style={{ fontFamily: F, fontSize: '9px', color: '#607050' }}>
            {origin}
          </span>
        )}
      </div>
      <p style={{ fontFamily: SERIF, fontSize: '11px', lineHeight: 1.65, color: '#2A3A20', margin: 0 }}>
        {text}
      </p>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export function SustainabilityPage() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';

  const { data: experiments } = useGetSustainabilityExperiments();

  useEffect(() => {
    if (!document.getElementById('love-sustain-anims')) {
      const s = document.createElement('style');
      s.id = 'love-sustain-anims';
      s.textContent = ANIMS;
      document.head.appendChild(s);
    }
  }, []);

  const designers = isEs
    ? [
        {
          name: 'Stella McCartney',
          text: 'Una de las primeras casas de moda de lujo en invertir seriamente en biomateriales y alternativas al cuero animal. Sus colaboraciones con empresas de innovación de materiales ayudaron a que los biomateriales llegaran a la moda mainstream.',
        },
        {
          name: 'Milagros Pereda',
          origin: '(Argentina)',
          text: 'Diseñadora argentina que investiga textiles experimentales y materiales innovadores, combinando artesanía con moda contemporánea.',
        },
        {
          name: 'Iris van Herpen',
          text: 'Conocida por fusionar la alta costura con la ciencia, la fabricación digital, la biología y la experimentación con materiales — llevando la moda más allá de los textiles tradicionales.',
        },
      ]
    : [
        {
          name: 'Stella McCartney',
          text: 'One of the first luxury fashion houses investing heavily in biomaterials and alternatives to animal leather. Her collaborations with material innovation companies helped bring biomaterials into mainstream fashion.',
        },
        {
          name: 'Milagros Pereda',
          origin: '(Argentina)',
          text: 'Argentine designer researching experimental textiles and innovative materials while combining craftsmanship with contemporary fashion.',
        },
        {
          name: 'Iris van Herpen',
          text: 'Known for merging haute couture with science, digital fabrication, biology and material experimentation, pushing fashion beyond traditional textiles.',
        },
      ];

  const designersClose = isEs
    ? 'Estos son solo algunos ejemplos. En todo el mundo, diseñadores, científicos y laboratorios están redefiniendo lo que los materiales de moda pueden llegar a ser.'
    : 'These are only a few examples. Around the world, designers, scientists and laboratories are redefining what fashion materials can become.';

  // Build slot data from API, sorted by sortOrder (server returns them sorted, but sort defensively)
  const rawSlots = (experiments ?? []).slice().sort((a, b) => (a.sortOrder ?? a.slotIndex) - (b.sortOrder ?? b.slotIndex));
  // Fill any missing slots so we always display 4
  const slotMap = new Map(rawSlots.map((e) => [e.slotIndex, e]));
  const slots = Array.from({ length: 4 }, (_, i) => {
    const exp = slotMap.get(i);
    return {
      src: exp?.src ?? null,
      titleEs: exp?.titleEs ?? SLOT_LABELS_ES[i],
      titleEn: exp?.titleEn ?? SLOT_LABELS_EN[i],
      descEs: exp?.descEs ?? null,
      descEn: exp?.descEn ?? null,
    };
  });
  // Re-sort the display array by the order returned from API
  const orderedSlots = rawSlots.length === 4
    ? rawSlots.map((exp) => ({
        src: exp?.src ?? null,
        titleEs: exp?.titleEs ?? SLOT_LABELS_ES[exp.slotIndex],
        titleEn: exp?.titleEn ?? SLOT_LABELS_EN[exp.slotIndex],
        descEs: exp?.descEs ?? null,
        descEn: exp?.descEn ?? null,
      }))
    : slots;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#D4D0C8', overflow: 'hidden' }}>

      {/* Address bar */}
      <div style={{ background: '#D4D0C8', borderBottom: '2px solid #808080', padding: '3px 6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
        <span style={{ fontFamily: F, fontSize: '11px' }}>📍</span>
        <div style={{ background: '#FFF', border: '2px inset #808080', padding: '1px 6px', flex: 1, fontFamily: F, fontSize: '11px', color: '#555' }}>
          http://www.inesboggione.com.ar/loves/sustainability.html
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', background: '#F4FFF4' }}>

        {/* Hero */}
        <div style={{
          background: 'linear-gradient(90deg, #205020, #408040, #205020)',
          color: '#E0FFE0', textAlign: 'center', padding: '10px 12px 8px',
          fontFamily: SERIF, fontSize: '14px', fontWeight: 'bold', letterSpacing: '2px',
          borderBottom: '2px solid #103010',
        }}>
          🌿 {isEs ? 'Sustentabilidad' : 'Sustainability'} 🌍
        </div>

        {/* Bubble strip */}
        <div style={{
          position: 'relative', height: '56px',
          background: 'linear-gradient(180deg, #E0FFE0, #C8FFC8)',
          overflow: 'hidden', borderBottom: '1px dashed #80C080',
        }}>
          <Bubble size={18} left="8%"  delay="0s"   duration="4s" />
          <Bubble size={12} left="22%" delay="0.7s" duration="3.5s" />
          <Bubble size={22} left="40%" delay="1.2s" duration="5s" />
          <Bubble size={10} left="60%" delay="0.3s" duration="3s" />
          <Bubble size={16} left="75%" delay="1.8s" duration="4.5s" />
          <Bubble size={14} left="90%" delay="0.9s" duration="3.8s" />
          <div style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
            fontFamily: SERIF, fontSize: '12px', color: '#206020', fontStyle: 'italic',
            whiteSpace: 'nowrap',
          }}>
            🌱 {isEs ? 'Diseño con conciencia' : 'Design with conscience'} 🌱
          </div>
        </div>

        <div style={{ padding: '14px 18px 28px' }}>

          {/* Intro */}
          <div style={{
            background: '#FAFFF8',
            border: '2px solid #60A060',
            padding: '12px 14px 14px',
            marginBottom: '18px',
            position: 'relative',
            backgroundImage: 'repeating-linear-gradient(transparent,transparent 22px,rgba(80,160,80,0.13) 22px,rgba(80,160,80,0.13) 23px)',
            backgroundSize: '100% 23px',
          }}>
            <div style={{
              position: 'absolute', top: '-10px', left: '14px',
              background: '#FAFFF8', padding: '0 4px',
              fontFamily: SERIF, fontSize: '11px', color: '#205020', fontWeight: 'bold',
            }}>
              📓 {isEs ? 'Cuaderno de laboratorio' : 'Lab notebook'}
            </div>
            <p style={{ fontFamily: SERIF, fontSize: '12px', lineHeight: 1.75, color: '#1A1A1A', margin: '8px 0 0' }}>
              {isEs
                ? 'Investigo y experimento con biomateriales aplicados a la moda. A través de exploraciones a pequeña escala, investigo cómo la biología y el diseño pueden unirse para crear bioplásticos, biocuero, tintes naturales, biohilos y otros materiales de origen vegetal. Mi objetivo es desarrollar alternativas creativas que puedan reemplazar materiales más contaminantes utilizados en la moda.'
                : 'I research and experiment with biomaterials applied to fashion. Through small-scale explorations, I investigate how biology and design can come together to create bioplastics, bioleather, natural dyes, bio threads and other plant-based materials. My goal is to develop creative alternatives that can replace more polluting materials used in fashion.'}
            </p>
          </div>

          {/* My Experiments */}
          <h2 style={{
            fontFamily: SERIF, fontSize: '14px', color: '#205020',
            margin: '0 0 10px', borderBottom: '2px solid #60A060', paddingBottom: '4px',
            display: 'flex', alignItems: 'center', gap: '6px',
          }}>
            🔬 {isEs ? 'Mis experimentos' : 'My experiments'}
          </h2>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '6px',
            marginBottom: '22px',
          }}>
            {orderedSlots.map((slot, i) => (
              <ExpTile
                key={i}
                src={slot.src}
                titleEs={slot.titleEs!}
                titleEn={slot.titleEn!}
                descEs={slot.descEs ?? null}
                descEn={slot.descEn ?? null}
                isEs={isEs}
              />
            ))}
          </div>

          {/* Designers section */}
          <h2 style={{
            fontFamily: SERIF, fontSize: '14px', color: '#205020',
            margin: '0 0 10px', borderBottom: '2px solid #60A060', paddingBottom: '4px',
            display: 'flex', alignItems: 'center', gap: '6px',
          }}>
            ✨ {isEs ? 'Diseñadores e innovación de materiales' : 'Designers & Material Innovation'}
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
            {designers.map((d, i) => (
              <DesignerCard key={i} name={d.name} origin={d.origin} text={d.text} />
            ))}
          </div>

          <p style={{
            fontFamily: SERIF, fontSize: '11px', fontStyle: 'italic',
            color: '#407040', lineHeight: 1.6, margin: 0,
            borderLeft: '3px solid #80B860', paddingLeft: '10px',
          }}>
            {designersClose}
          </p>

        </div>
      </div>
    </div>
  );
}
