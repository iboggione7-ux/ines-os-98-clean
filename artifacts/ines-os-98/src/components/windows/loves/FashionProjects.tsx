const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

export type ProjectId =
  | 'butterfly-top'
  | 'sostene-la-mirada'
  | 'hearts-vest'
  | 'biomaterials'
  | 'reverdeser';

type BilingualTerm = { es: string; en: string };

type ProjectData = {
  id: ProjectId;
  emoji: string;
  name: string;       // Spanish (canonical) name
  nameEn?: string;    // English name when different from Spanish
  year: number | string;
  yearEn?: string; // English override when year is a bilingual string
  typeEs: string;
  typeEn: string;
  descEs: string;
  descEn: string;
  techniques: BilingualTerm[];
  materials: BilingualTerm[];
  heroColor: string;
  galleryColors: string[];
  /** Optional real images — add when available */
  heroImage?: string;
  galleryImages?: string[];
  /** CSS objectPosition for hero and gallery crops, e.g. 'center 20%' */
  heroPosition?: string;
  galleryPosition?: string;
};

export const PROJECTS: ProjectData[] = [
  {
    id: 'butterfly-top',
    emoji: '🦋',
    name: 'Butterfly Top',
    year: 2024,
    typeEs: 'Proyecto universitario',
    typeEn: 'University project',
    descEs:
      'Inspirado en la morfología de las mariposas, este proyecto explora la transformación del cuerpo a través de la forma y la textura. El top reproduce la silueta de unas alas mediante módulos construidos manualmente, completamente intervenidos con bordado y aplicación individual de strass.',
    descEn:
      'Inspired by the morphology of butterflies, this project explores the transformation of the body through shape and texture. The top reproduces the silhouette of wings through manually constructed modules, completely intervened with embroidery and individual rhinestone application.',
    techniques: [
      { es: 'Patronaje',                    en: 'Pattern Making' },
      { es: 'Confección a máquina',          en: 'Machine Sewing' },
      { es: 'Bordado a mano',               en: 'Hand Embroidery' },
      { es: 'Bordado Luneville',             en: 'Luneville Embroidery' },
      { es: 'Aplicación manual de strass',   en: 'Manual Rhinestone Application' },
      { es: 'Construcción modular',          en: 'Modular Construction' },
    ],
    materials: [
      { es: 'Tela de algodón negra', en: 'Black Cotton Fabric' },
      { es: 'Entretela',             en: 'Interfacing' },
      { es: 'Canutillos',            en: 'Bugle Beads' },
      { es: 'Strass',                en: 'Rhinestones' },
    ],
    heroColor: '#EDE0FF',
    galleryColors: ['#E8D8F8', '#F8E0F4', '#EEE4FF', '#F0DCF8', '#E8DCF4', '#F4E4FF'],
    heroImage: '/projects/butterfly-top/mannequin.jpg',
    galleryImages: [
      '/projects/butterfly-top/worn.jpg',
      '/projects/butterfly-top/front-hands.jpg',
      '/projects/butterfly-top/side.jpg',
      '/projects/butterfly-top/close-front.jpg',
      '/projects/butterfly-top/detail.jpg',
      '/projects/butterfly-top/back.jpg',
    ],
  },
  {
    id: 'sostene-la-mirada',
    emoji: '👁️',
    name: 'Sostené la Mirada',
    nameEn: 'Hold the Gaze',
    year: 2026,
    typeEs: 'Proyecto universitario',
    typeEn: 'University project',
    descEs:
      'Una intervención sobre una prenda existente que invita a sostener la mirada frente al maltrato animal. El proyecto utiliza materiales, bordados y elementos escultóricos para cuestionar la normalización del uso de animales en la moda. Cada intervención busca transformar la prenda en una pieza de reflexión, donde mirar hacia otro lado deja de ser una opción.',
    descEn:
      'An intervention on an existing garment that invites the viewer to confront animal cruelty instead of looking away. Through embroidery, sculptural details and material interventions, the piece questions the normalization of animal exploitation in fashion. Every element is intended to transform the garment into a statement that encourages reflection rather than avoidance.',
    techniques: [
      { es: 'Drapeado',                      en: 'Draping' },
      { es: 'Adaptación de patronaje',        en: 'Pattern Adaptation' },
      { es: 'Confección a máquina',           en: 'Machine Sewing' },
      { es: 'Bordado a mano',                en: 'Hand Embroidery' },
      { es: 'Manipulación textil',            en: 'Textile Manipulation' },
      { es: 'Intervención sobre prenda',      en: 'Garment Intervention' },
      { es: 'Accesorios impresos en 3D',      en: '3D Printed Accessories' },
      { es: 'Pintura a mano',                en: 'Hand Painting' },
      { es: 'Instalación de ojales',          en: 'Eyelet Installation' },
    ],
    materials: [
      { es: 'Cuero sintético',        en: 'Faux Leather' },
      { es: 'Tela de piel sintética', en: 'Faux Fur Fabric' },
      { es: 'Hilo de algodón',        en: 'Cotton Thread' },
      { es: 'Strass',                 en: 'Rhinestones' },
      { es: 'Pintura',                en: 'Paint' },
      { es: 'Argollas de metal',      en: 'Metal Rings' },
      { es: 'Ojales',                 en: 'Eyelets' },
      { es: 'Globos de plástico',     en: 'Plastic Balloons' },
      { es: 'Arito impreso en 3D',    en: '3D Printed Earring' },
    ],
    heroColor: '#FFF0E4',
    galleryColors: ['#FFF0DC', '#FEF0E4', '#FFF6EC', '#F8EEE4', '#FAEAE0', '#F6E8DE'],
    heroImage: '/projects/sostene-la-mirada/hero.jpg',
    galleryImages: [
      '/projects/sostene-la-mirada/profile.jpg',
      '/projects/sostene-la-mirada/front-text.jpg',
      '/projects/sostene-la-mirada/front-embroidery.jpg',
      '/projects/sostene-la-mirada/side-eyelets.jpg',
      '/projects/sostene-la-mirada/lining.jpg',
      '/projects/sostene-la-mirada/back.jpg',
    ],
  },
  {
    id: 'hearts-vest',
    emoji: '❤️',
    name: 'Chaleco de Corazones',
    nameEn: 'Hearts Vest',
    year: 2023,
    typeEs: 'Proyecto personal',
    typeEn: 'Personal project',
    descEs:
      'Un chaleco de denim intervenido mediante corazones bordados a mano. Cada corazón fue construido individualmente como una pieza textil acolchada, explorando el color, la repetición y el trabajo manual para transformar una prenda cotidiana en una pieza única.',
    descEn:
      'A denim vest intervened through hand-embroidered hearts. Each heart was built individually as a padded textile piece, exploring colour, repetition and handcraft to transform an everyday garment into something uniquely personal.',
    techniques: [
      { es: 'Bordado a mano',           en: 'Hand Embroidery' },
      { es: 'Trabajo sobre denim',       en: 'Denim Work' },
      { es: 'Aplicación de canutillos',  en: 'Bugle Bead Application' },
      { es: 'Confección a máquina',      en: 'Machine Sewing' },
    ],
    materials: [
      { es: 'Denim',              en: 'Denim' },
      { es: 'Hilo de bordado',    en: 'Embroidery Thread' },
      { es: 'Canutillos',         en: 'Bugle Beads' },
      { es: 'Vellón siliconado',  en: 'Silicone Batting' },
      { es: 'Hilo de coser',      en: 'Sewing Thread' },
    ],
    heroColor: '#E8E8FF',
    galleryColors: ['#E4E4F8', '#EEEEFF', '#E8E8F4', '#F0F0FF', '#ECEEFF', '#E6E6FA'],
    heroPosition: 'center 18%',
    galleryPosition: 'center 15%',
    heroImage: '/projects/hearts-vest/hero.jpg',
    galleryImages: [
      '/projects/hearts-vest/front-confident.jpg',
      '/projects/hearts-vest/front-open.jpg',
      '/projects/hearts-vest/front-calm.jpg',
      '/projects/hearts-vest/selfie.jpg',
      '/projects/hearts-vest/front-dynamic.jpg',
      '/projects/hearts-vest/back.jpg',
    ],
  },
  {
    id: 'biomaterials',
    emoji: '🌿',
    name: 'Biomateriales',
    nameEn: 'Biomaterials',
    year: '2024 – presente',
    yearEn: '2024 – present',
    typeEs: 'Proyecto universitario',
    typeEn: 'University project',
    descEs:
      'Investigación y experimentación con biomateriales aplicados al diseño textil. Este proyecto reúne distintas pruebas de bioplásticos, biohilos e impresión 3D, explorando materiales renovables, pigmentos naturales y nuevas posibilidades para el diseño sostenible.',
    descEn:
      'Research and experimentation with biomaterials applied to textile design. This project brings together tests with bioplastics, bio-threads and 3D printing, exploring renewable materials, natural pigments and new possibilities for sustainable design.',
    techniques: [
      { es: 'Cultivo de biomateriales',       en: 'Biomaterial Cultivation' },
      { es: 'Biohilos',                        en: 'Bio-threads' },
      { es: 'Impresión 3D',                    en: '3D Printing' },
      { es: 'Teñido con pigmentos naturales',  en: 'Natural Pigment Dyeing' },
      { es: 'Experimentación textil',          en: 'Textile Experimentation' },
    ],
    materials: [
      { es: 'Agar',                 en: 'Agar' },
      { es: 'Alginato',             en: 'Alginate' },
      { es: 'Cloruro de calcio',    en: 'Calcium Chloride' },
      { es: 'Glicerina',            en: 'Glycerin' },
      { es: 'Pigmentos naturales',  en: 'Natural Pigments' },
    ],
    heroColor: '#E4F8E4',
    galleryColors: ['#DCF0DC', '#E8F8E8', '#E0F4E0', '#ECF8EC', '#E4F0E4', '#DAF0DA'],
    heroPosition: 'center 30%',
    heroImage: '/projects/biomaterials/hero.jpg',
    galleryImages: [
      '/projects/biomaterials/bioplastic-bath.jpg',
      '/projects/biomaterials/threads-dyeing.jpg',
      '/projects/biomaterials/bioplastic-drying.jpg',
      '/projects/biomaterials/alginate-threads.jpg',
      '/projects/biomaterials/pigment-sources.jpg',
      '/projects/biomaterials/printed-samples.jpg',
    ],
  },
  {
    id: 'reverdeser',
    emoji: '🌱',
    name: 'Reverdeser',
    year: 2024,
    typeEs: 'Proyecto personal',
    typeEn: 'Personal project',
    descEs:
      'Reverdeser es una colección colaborativa desarrollada a partir de denim reciclado. La propuesta reflexiona sobre el impacto de la industria cárnica, mostrando cómo el consumo de carne contribuye tanto a la deforestación como a la escasez de agua, dos problemáticas profundamente conectadas. La colección busca traducir esa relación en prendas que invitan a repensar nuestros hábitos de consumo y el vínculo entre moda, medio ambiente y sociedad.',
    descEn:
      'Reverdeser is a collaborative collection developed from recycled denim. The project reflects on the impact of the meat industry, showing how meat consumption contributes to both deforestation and water scarcity — two deeply connected issues. The collection aims to translate that relationship into garments that invite us to rethink our consumption habits and the link between fashion, the environment and society.',
    techniques: [
      { es: 'Upcycling de denim',               en: 'Denim Upcycling' },
      { es: 'Confección a máquina',              en: 'Machine Sewing' },
      { es: 'Trabajo con resina',                en: 'Resin Work' },
      { es: 'Aplicación de descartes textiles',  en: 'Textile Offcut Application' },
      { es: 'Construcción de colección',         en: 'Collection Building' },
    ],
    materials: [
      { es: 'Denim reciclado',      en: 'Recycled Denim' },
      { es: 'Resina',               en: 'Resin' },
      { es: 'Descartes textiles',   en: 'Textile Offcuts' },
      { es: 'Gasa',                 en: 'Gauze' },
    ],
    heroColor: '#FFFBE4',
    galleryColors: ['#FFF8DC', '#FFFBE4', '#F8F0D4', '#FFFAE0', '#F4ECD8', '#EEE8CC'],
    heroPosition: 'center center',
    heroImage: '/projects/reverdeser/hero.jpg',
    galleryImages: [
      '/projects/reverdeser/lineup.jpg',
      '/projects/reverdeser/group-portrait.jpg',
      '/projects/reverdeser/earth-skirt.jpg',
      '/projects/reverdeser/blue-ruffles.jpg',
      '/projects/reverdeser/resin-dress.jpg',
      '/projects/reverdeser/heart-closeup.jpg',
    ],
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function getProject(id: ProjectId) {
  return PROJECTS.find(p => p.id === id)!;
}

// ─── Photo components ─────────────────────────────────────────────────────────

function PhotoPlaceholder({ color, emoji, label, height = '100%' }: {
  color: string; emoji: string; label?: string; height?: string;
}) {
  return (
    <div style={{
      width: '100%', height,
      background: color,
      border: '2px dashed #C0B8B8',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      gap: '4px', boxSizing: 'border-box',
    }}>
      <span style={{ fontSize: '20px', opacity: 0.4 }}>{emoji}</span>
      {label && (
        <span style={{ fontFamily: F, fontSize: '9px', color: '#B0A8A8', textAlign: 'center', padding: '0 6px' }}>
          {label}
        </span>
      )}
    </div>
  );
}

function HeroImage({ p, isEs }: { p: ProjectData; isEs: boolean }) {
  if (p.heroImage) {
    return (
      <img
        src={p.heroImage}
        alt={p.name}
        style={{
          width: '100%', height: '260px',
          objectFit: 'cover', objectPosition: p.heroPosition ?? 'center 40%',
          display: 'block',
        }}
      />
    );
  }
  return (
    <PhotoPlaceholder
      color={p.heroColor}
      emoji={p.emoji}
      label={isEs ? '[ foto principal — reemplazar ]' : '[ hero photo — replace ]'}
      height="260px"
    />
  );
}

function GalleryGrid({ p, isEs }: { p: ProjectData; isEs: boolean }) {
  const images = p.galleryImages ?? [];
  const placeholderCount = Math.max(0, p.galleryColors.length - images.length);
  const placeholderColors = p.galleryColors.slice(images.length);

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(3, 1fr)',
      gap: '5px',
    }}>
      {/* Real photos */}
      {images.map((src, i) => (
        <div key={`img-${i}`} style={{ height: '130px', overflow: 'hidden' }}>
          <img
            src={src}
            alt={`${p.name} ${i + 1}`}
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: p.galleryPosition ?? 'center center', display: 'block' }}
          />
        </div>
      ))}
      {/* Placeholders for the rest */}
      {Array.from({ length: placeholderCount }).map((_, i) => (
        <div key={`ph-${i}`} style={{ height: '130px' }}>
          <PhotoPlaceholder
            color={placeholderColors[i] ?? p.heroColor}
            emoji={p.emoji}
            label={`foto ${images.length + i + 1}`}
            height="130px"
          />
        </div>
      ))}
    </div>
  );
}

// ─── Project list ─────────────────────────────────────────────────────────────

export function ProjectList({ isEs, onSelect }: {
  isEs: boolean; onSelect: (id: ProjectId) => void;
}) {
  return (
    <div style={{ padding: '10px 12px' }}>
      <p style={{ fontFamily: F, fontSize: '10px', color: '#777', margin: '0 0 10px', fontStyle: 'italic' }}>
        — {isEs ? 'Mis proyectos de moda y textil' : 'My fashion & textile projects'} —
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        {PROJECTS.map(p => (
          <div
            key={p.id}
            onClick={() => onSelect(p.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              padding: '5px 8px', cursor: 'pointer',
              border: '1px solid transparent', fontFamily: F,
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
            <span style={{ fontSize: '18px', flexShrink: 0 }}>{p.emoji}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '12px', fontWeight: 'bold' }}>{isEs ? p.name : (p.nameEn ?? p.name)}</div>
              <div style={{ fontSize: '10px', opacity: 0.7 }}>
                {isEs ? p.year : (p.yearEn ?? p.year)} · {isEs ? p.typeEs : p.typeEn}
              </div>
            </div>
            <span style={{ fontSize: '10px', opacity: 0.5 }}>▶</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Project detail ───────────────────────────────────────────────────────────

export function ProjectDetail({ projectId, isEs, onBack }: {
  projectId: ProjectId; isEs: boolean; onBack: () => void;
}) {
  const p = getProject(projectId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>

      {/* Back button bar */}
      <div style={{
        background: '#D4D0C8', borderBottom: '1px solid #808080',
        padding: '3px 8px', display: 'flex', alignItems: 'center', gap: '8px',
      }}>
        <button
          onClick={onBack}
          style={{
            background: '#D4D0C8', border: '2px outset #FFF',
            fontFamily: F, fontSize: '10px', cursor: 'pointer',
            padding: '2px 8px', display: 'flex', alignItems: 'center', gap: '4px',
          }}
        >
          ← {isEs ? 'Proyectos' : 'Projects'}
        </button>
        <span style={{ fontFamily: F, fontSize: '10px', color: '#444' }}>
          {p.emoji} {isEs ? p.name : (p.nameEn ?? p.name)}
        </span>
      </div>

      {/* Scrollable body */}
      <div style={{ overflowY: 'auto', maxHeight: '540px' }}>

        {/* Hero */}
        <HeroImage p={p} isEs={isEs} />

        <div style={{ padding: '14px 16px' }}>

          {/* Title + badges */}
          <div style={{ marginBottom: '12px', borderBottom: '1px dashed #D0C0C8', paddingBottom: '10px' }}>
            <h1 style={{
              fontFamily: SERIF, fontSize: '18px', color: '#600040',
              margin: '0 0 6px', fontWeight: 'bold', lineHeight: 1.2,
            }}>
              {p.emoji} {isEs ? p.name : (p.nameEn ?? p.name)}
            </h1>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{
                fontFamily: F, fontSize: '10px', background: '#F0E8FF',
                border: '1px solid #C0A0E0', padding: '2px 8px', color: '#400060',
              }}>
                📅 {isEs ? p.year : (p.yearEn ?? p.year)}
              </span>
              <span style={{
                fontFamily: F, fontSize: '10px', background: '#FFF0F8',
                border: '1px solid #E8A0C0', padding: '2px 8px', color: '#600040',
              }}>
                🎓 {isEs ? p.typeEs : p.typeEn}
              </span>
            </div>
          </div>

          {/* Description */}
          <p style={{
            fontFamily: SERIF, fontSize: '12px', lineHeight: 1.8,
            color: '#1A1A1A', margin: '0 0 16px',
          }}>
            {isEs ? p.descEs : p.descEn}
          </p>

          {/* Técnicas + Materiales */}
          <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>

            {/* Técnicas */}
            <div style={{
              flex: 1, minWidth: '140px',
              border: '1px solid #E0C8D8', background: '#FEF6FB', padding: '8px 10px',
            }}>
              <div style={{
                fontFamily: F, fontSize: '10px', fontWeight: 'bold',
                color: '#800040', marginBottom: '7px',
                textTransform: 'uppercase', letterSpacing: '0.8px',
              }}>
                🧵 {isEs ? 'Técnicas' : 'Techniques'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {p.techniques.map((t, i) => (
                  <span key={i} style={{ fontFamily: F, fontSize: '11px', color: '#3A1A2A' }}>
                    · {isEs ? t.es : t.en}
                  </span>
                ))}
              </div>
            </div>

            {/* Materiales */}
            <div style={{
              flex: 1, minWidth: '140px',
              border: '1px solid #C8D8E0', background: '#F6FBFE', padding: '8px 10px',
            }}>
              <div style={{
                fontFamily: F, fontSize: '10px', fontWeight: 'bold',
                color: '#004060', marginBottom: '7px',
                textTransform: 'uppercase', letterSpacing: '0.8px',
              }}>
                🧶 {isEs ? 'Materiales' : 'Materials'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {p.materials.map((m, i) => (
                  <span key={i} style={{ fontFamily: F, fontSize: '11px', color: '#1A2A3A' }}>
                    · {isEs ? m.es : m.en}
                  </span>
                ))}
              </div>
            </div>

          </div>

          {/* Gallery */}
          <div style={{ marginBottom: '14px' }}>
            <div style={{
              fontFamily: F, fontSize: '11px', fontWeight: 'bold', color: '#800040',
              marginBottom: '8px', borderBottom: '1px dashed #D0B8C8', paddingBottom: '4px',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }}>
              <span>📷 {isEs ? 'Galería' : 'Gallery'}</span>
              {(!p.galleryImages || p.galleryImages.length < p.galleryColors.length) && (
                <span style={{ fontFamily: F, fontSize: '9px', color: '#B0A0A8', fontWeight: 'normal', fontStyle: 'italic' }}>
                  {isEs ? '— imágenes por agregar —' : '— images to be added —'}
                </span>
              )}
            </div>
            <GalleryGrid p={p} isEs={isEs} />
          </div>

        </div>
      </div>
    </div>
  );
}
