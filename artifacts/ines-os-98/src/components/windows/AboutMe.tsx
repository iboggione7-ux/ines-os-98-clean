import { useState, useEffect, useRef, useCallback } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useWindows } from '@/context/WindowContext';
import { useGetAboutBio } from '@workspace/api-client-react';
import { useAuth } from '@workspace/replit-auth-web';
import { useUpload } from '@workspace/object-storage-web';
import {
  FashionPage,
  CatsPage,
  TravelPage,
  SustainabilityPage,
} from './loves';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";
const CURSIVE = "'Segoe Script', 'Brush Script MT', cursive";

/* ── Keyframe animations injected once ─────────────────────────── */
const SCRAPBOOK_STYLES = `
  @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  @keyframes scrap-pulse {
    0%, 100% { transform: scale(1) rotate(-5deg); }
    50%       { transform: scale(1.18) rotate(-5deg); }
  }
  @keyframes scrap-float {
    0%, 100% { transform: translateY(0px) rotate(8deg); }
    50%       { transform: translateY(-4px) rotate(8deg); }
  }
  @keyframes scrap-spin-slow {
    0%   { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  .scrap-sticker {
    cursor: default;
    transition: transform 0.25s ease, filter 0.25s ease;
    display: inline-block;
    user-select: none;
  }
  .scrap-sticker:hover {
    transform: scale(1.22) rotate(6deg) !important;
    filter: drop-shadow(0 2px 4px rgba(0,0,0,0.25));
  }
  .scrap-sticker-heart:hover {
    transform: scale(1.3) rotate(-8deg) !important;
    filter: drop-shadow(0 2px 6px rgba(200,80,120,0.4));
  }
  .scrap-sticker-flower:hover {
    transform: scale(1.2) rotate(12deg) !important;
    filter: drop-shadow(0 2px 4px rgba(180,80,200,0.3));
  }
`;

/* ── SVG sticker primitives ─────────────────────────────────────── */
function StarSticker({ size = 28, color = '#FFD700', outline = '#C09000', style = {}, className = '' }: {
  size?: number; color?: string; outline?: string; style?: React.CSSProperties; className?: string;
}) {
  const pts = Array.from({ length: 5 }, (_, i) => {
    const a = (Math.PI / 2) + (i * 2 * Math.PI) / 5;
    const ia = a + Math.PI / 5;
    const r = size / 2, ri = r * 0.42;
    const cx = size / 2, cy = size / 2;
    return `${cx + r * Math.cos(a)},${cy - r * Math.sin(a)} ${cx + ri * Math.cos(ia)},${cy - ri * Math.sin(ia)}`;
  }).join(' ');
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={style} className={`scrap-sticker ${className}`}>
      <polygon points={pts} fill={color} stroke={outline} strokeWidth="1.2" />
    </svg>
  );
}

function HeartSticker({ size = 26, color = '#E84080', style = {}, className = '' }: {
  size?: number; color?: string; style?: React.CSSProperties; className?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={style} className={`scrap-sticker scrap-sticker-heart ${className}`}>
      <path d="M16,28 C16,28 4,20 4,11 C4,7 7,4 11,4 C13.5,4 15.5,5.5 16,7 C16.5,5.5 18.5,4 21,4 C25,4 28,7 28,11 C28,20 16,28 16,28Z"
        fill={color} stroke="#A02050" strokeWidth="1.2" />
    </svg>
  );
}

function FlowerSticker({ size = 28, petals = '#D070E0', center = '#FFE040', style = {}, className = '' }: {
  size?: number; petals?: string; center?: string; style?: React.CSSProperties; className?: string;
}) {
  const cx = size / 2, cy = size / 2, r = size * 0.18, cr = size * 0.14;
  const petalPts = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3;
    return { x: cx + (r * 1.5) * Math.cos(a), y: cy + (r * 1.5) * Math.sin(a) };
  });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={style} className={`scrap-sticker scrap-sticker-flower ${className}`}>
      {petalPts.map((p, i) => (
        <ellipse key={i} cx={p.x} cy={p.y} rx={r} ry={r * 0.65}
          transform={`rotate(${(i * 60)}, ${p.x}, ${p.y})`}
          fill={petals} stroke="#A040B0" strokeWidth="0.8" opacity="0.9" />
      ))}
      <circle cx={cx} cy={cy} r={cr} fill={center} stroke="#C0A000" strokeWidth="0.8" />
    </svg>
  );
}

function SparkleSticker({ size = 22, color = '#FFB0D0', style = {} }: {
  size?: number; color?: string; style?: React.CSSProperties;
}) {
  const c = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={style}>
      <path d={`M${c},2 L${c + 2},${c - 2} L${c + c - 2},${c} L${c + 2},${c + 2} L${c},${c + c - 2} L${c - 2},${c + 2} L2,${c} L${c - 2},${c - 2} Z`}
        fill={color} stroke="#C07090" strokeWidth="0.8" />
    </svg>
  );
}

/* ── Washi tape strip ───────────────────────────────────────────── */
function WashiTape({ color = '#F8A0C8', pattern = 'dots', rotate = 0, width = '100%', height = 18, style = {} }: {
  color?: string; pattern?: 'dots' | 'stripes' | 'stars'; rotate?: number;
  width?: string | number; height?: number; style?: React.CSSProperties;
}) {
  const patId = `washi-${color.replace('#', '')}-${pattern}`;
  const patternEl = pattern === 'dots'
    ? <circle cx="6" cy="6" r="2" fill="rgba(255,255,255,0.35)" />
    : pattern === 'stripes'
    ? <line x1="0" y1="0" x2="12" y2="12" stroke="rgba(255,255,255,0.3)" strokeWidth="2" />
    : <polygon points="6,1 7.2,4.4 11,4.4 8,6.6 9.2,10 6,8 2.8,10 4,6.6 1,4.4 4.8,4.4"
        fill="rgba(255,255,255,0.35)" />;

  return (
    <div style={{ transform: `rotate(${rotate}deg)`, transformOrigin: 'left center', position: 'relative', ...style }}>
      <svg width={width} height={height} style={{ display: 'block' }}>
        <defs>
          <pattern id={patId} x="0" y="0" width="12" height="12" patternUnits="userSpaceOnUse">
            {patternEl}
          </pattern>
        </defs>
        <rect width="100%" height={height} fill={color} opacity="0.82" />
        <rect width="100%" height={height} fill={`url(#${patId})`} />
      </svg>
    </div>
  );
}

/* ── Paper clip SVG ─────────────────────────────────────────────── */
function PaperClip({ color = '#8090C0', size = 36, rotate = -15, style = {} }: {
  color?: string; size?: number; rotate?: number; style?: React.CSSProperties;
}) {
  return (
    <svg width={size} height={size * 2.2} viewBox="0 0 24 52"
      style={{ transform: `rotate(${rotate}deg)`, display: 'inline-block', ...style }}>
      <path d="M12,4 C7,4 4,7 4,12 L4,40 C4,45 7,48 12,48 C17,48 20,45 20,40 L20,14 C20,10 18,8 15,8 C12,8 10,10 10,14 L10,38 C10,40 11,41 12,41 C13,41 14,40 14,38 L14,16"
        fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/* ── Sticky handwritten note ───────────────────────────────────── */
function StickyNote({ text, rotate = -3, color = '#FFFAAA', style = {} }: {
  text: string; rotate?: number; color?: string; style?: React.CSSProperties;
}) {
  return (
    <div style={{
      background: color,
      border: '1px solid rgba(0,0,0,0.15)',
      boxShadow: '2px 3px 8px rgba(0,0,0,0.18), inset 0 -1px 0 rgba(0,0,0,0.05)',
      padding: '8px 12px 10px',
      transform: `rotate(${rotate}deg)`,
      fontFamily: CURSIVE,
      fontSize: '13px',
      color: '#3A2A1A',
      lineHeight: 1.5,
      display: 'inline-block',
      maxWidth: '170px',
      position: 'relative',
      ...style,
    }}>
      {/* tape strip at top */}
      <div style={{
        position: 'absolute',
        top: '-8px',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '36px',
        height: '14px',
        background: 'rgba(200,160,220,0.65)',
        borderRadius: '1px',
      }} />
      {text}
    </div>
  );
}

/* ── Fake IE navigation bar ─────────────────────────────────────── */
interface IENavBarProps {
  lang: string; url: string; canBack: boolean; canForward: boolean; refreshing: boolean;
  onBack: () => void; onForward: () => void; onRefresh: () => void;
  onHome: () => void; onFavorites: () => void;
}

function IENavBar({ lang, url, canBack, canForward, refreshing, onBack, onForward, onRefresh, onHome, onFavorites }: IENavBarProps) {
  const isEs = lang === 'es';
  const [pressed, setPressed] = useState<string | null>(null);

  function btn(id: string, enabled: boolean, handler: () => void) {
    const isP = pressed === id;
    const style: React.CSSProperties = {
      height: '22px', padding: '0 6px', fontFamily: F, fontSize: '11px', cursor: 'default',
      display: 'flex', alignItems: 'center', gap: '3px', background: '#D4D0C8',
      border: '1px solid', flexShrink: 0, userSelect: 'none', whiteSpace: 'nowrap',
      color: enabled ? '#1A1A1A' : '#AAAAAA',
      borderColor: isP ? '#808080 #FFFFFF #FFFFFF #808080'
        : enabled ? '#FFFFFF #808080 #808080 #FFFFFF'
        : '#C0C0C0 #707070 #707070 #C0C0C0',
      transform: isP ? 'translate(1px,1px)' : 'none',
    };
    return {
      style,
      onMouseDown: enabled ? () => setPressed(id) : undefined,
      onMouseUp: enabled ? () => { setPressed(null); handler(); } : undefined,
      onMouseLeave: () => { if (pressed === id) setPressed(null); },
    };
  }
  const ic = (on: boolean) => on ? '#808080' : '#C0C0C0';

  return (
    <div style={{ background: '#D4D0C8', borderBottom: '2px solid #808080', padding: '2px 4px 4px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '2px', marginBottom: '3px' }}>
        <button {...btn('back', canBack, onBack)} title={isEs ? 'Atrás' : 'Back'}>
          <svg width="14" height="14" viewBox="0 0 14 14"><polygon points="7,1 1,7 7,13" fill={ic(canBack)}/><rect x="7" y="4" width="5" height="6" fill={ic(canBack)}/></svg>
          {isEs ? 'Atrás' : 'Back'}
        </button>
        <button {...btn('fwd', canForward, onForward)} title={isEs ? 'Adelante' : 'Forward'}>
          <svg width="14" height="14" viewBox="0 0 14 14"><polygon points="7,1 13,7 7,13" fill={ic(canForward)}/><rect x="2" y="4" width="5" height="6" fill={ic(canForward)}/></svg>
          {isEs ? 'Adelante' : 'Forward'}
        </button>
        <button {...btn('stop', false, () => {})} title={isEs ? 'Detener' : 'Stop'}>
          <svg width="14" height="14" viewBox="0 0 14 14"><line x1="2" y1="2" x2="12" y2="12" stroke="#AAAAAA" strokeWidth="2.5"/><line x1="12" y1="2" x2="2" y2="12" stroke="#AAAAAA" strokeWidth="2.5"/></svg>
          {isEs ? 'Detener' : 'Stop'}
        </button>
        <button {...btn('ref', !refreshing, onRefresh)} title={isEs ? 'Actualizar' : 'Refresh'}>
          <svg width="14" height="14" viewBox="0 0 14 14"
            style={refreshing ? { animation: 'spin 0.6s linear infinite', transformOrigin: '7px 7px' } : {}}>
            <path d="M12,7 A5,5 0 1,1 7,2" stroke={refreshing ? '#8080C0' : '#404080'} strokeWidth="2" fill="none"/>
            <polygon points="7,0 11,3 7,5" fill={refreshing ? '#8080C0' : '#404080'}/>
          </svg>
          {isEs ? 'Actualizar' : 'Refresh'}
        </button>
        <button {...btn('home', true, onHome)} title={isEs ? 'Inicio' : 'Home'}>
          <svg width="14" height="14" viewBox="0 0 14 14"><polygon points="7,1 1,7 3,7 3,13 11,13 11,7 13,7" fill="#806000" stroke="#604000" strokeWidth="0.5"/><rect x="5" y="9" width="4" height="4" fill="#FFFFFF"/></svg>
          {isEs ? 'Inicio' : 'Home'}
        </button>
        <div style={{ width: '1px', height: '20px', background: '#808080', margin: '0 2px' }} />
        <button {...btn('fav', true, onFavorites)} title={isEs ? 'Favoritos' : 'Favorites'}>
          <svg width="14" height="14" viewBox="0 0 14 14"><polygon points="7,1 8.5,5.5 13,5.5 9.5,8.5 11,13 7,10 3,13 4.5,8.5 1,5.5 5.5,5.5" fill="#C0A000"/></svg>
          {isEs ? 'Favoritos' : 'Favorites'}
        </button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
        <span style={{ fontFamily: F, fontSize: '11px', whiteSpace: 'nowrap', color: '#1A1A1A' }}>
          {isEs ? 'Dirección:' : 'Address:'}
        </span>
        <div style={{
          flex: 1, background: '#FFFFFF', border: '2px solid',
          borderColor: '#808080 #FFFFFF #FFFFFF #808080',
          padding: '1px 4px', fontFamily: F, fontSize: '11px', color: '#1A1A1A',
          display: 'flex', alignItems: 'center', gap: '4px', overflow: 'hidden',
        }}>
          <svg width="14" height="14" viewBox="0 0 14 14" style={{ flexShrink: 0 }}>
            <circle cx="7" cy="7" r="5" fill="#3060C0" stroke="#204080" strokeWidth="0.5"/>
            <ellipse cx="7" cy="7" rx="2" ry="5" fill="none" stroke="#6090E0" strokeWidth="0.8"/>
            <line x1="2" y1="7" x2="12" y2="7" stroke="#6090E0" strokeWidth="0.8"/>
            <line x1="2" y1="4.5" x2="12" y2="4.5" stroke="#4070C0" strokeWidth="0.5"/>
            <line x1="2" y1="9.5" x2="12" y2="9.5" stroke="#4070C0" strokeWidth="0.5"/>
          </svg>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{url}</span>
        </div>
        <button style={{ height: '22px', padding: '0 8px', fontFamily: F, fontSize: '11px', cursor: 'default', display: 'flex', alignItems: 'center', background: '#D4D0C8', border: '1px solid', borderColor: '#FFFFFF #808080 #808080 #FFFFFF', flexShrink: 0, color: '#1A1A1A' }}>
          {isEs ? 'Ir' : 'Go'}
        </button>
      </div>
    </div>
  );
}

/* ── IE Homepage ─────────────────────────────────────────────────── */
function IEHomePage({ isEs, onOpenWindow }: { isEs: boolean; onOpenWindow: (id: string) => void }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ label: string; id: string }[] | null>(null);

  const links = isEs
    ? [
        { label: 'Sobre mí',                  id: 'about'          },
        { label: 'Colecciones',               id: 'collections'    },
        { label: 'Editorial',                 id: 'editorial'      },
        { label: 'Laboratorio de Materiales', id: 'materiallab'    },
        { label: 'Contacto',                  id: 'contact'        },
        { label: 'Cuaderno de bocetos',       id: 'sketchbook'     },
        { label: 'Reproductor multimedia',    id: 'music'          },
        { label: 'Centro de traducción',      id: 'translationhub' },
      ]
    : [
        { label: 'About Me',           id: 'about'          },
        { label: 'Collections',        id: 'collections'    },
        { label: 'Editorial',          id: 'editorial'      },
        { label: 'Material Lab',       id: 'materiallab'    },
        { label: 'Contact',            id: 'contact'        },
        { label: 'Sketchbook',         id: 'sketchbook'     },
        { label: 'Media Player',       id: 'music'          },
        { label: 'Translation Center', id: 'translationhub' },
      ];

  /* Love sub-windows shown as a separate quick-link section */
  const loveLinks = isEs
    ? [
        { label: '👗 Moda',             id: 'love-fashion',        keywords: ['moda', 'fashion', 'ropa', 'vestimenta', 'style', 'estilo'] },
        { label: '🐱 Gatos',            id: 'love-cats',           keywords: ['gatos', 'cats', 'felinos', 'mascotas'] },
        { label: '✈️ Viajar',           id: 'love-travel',         keywords: ['viajar', 'travel', 'viaje', 'turismo', 'trips'] },
        { label: '🌿 Sustentabilidad',  id: 'love-sustainability', keywords: ['sustentabilidad', 'sustainability', 'ecologia', 'ecología', 'verde', 'green', 'eco'] },
      ]
    : [
        { label: '👗 Fashion',       id: 'love-fashion',        keywords: ['fashion', 'moda', 'clothing', 'style', 'ropa', 'estilo'] },
        { label: '🐱 Cats',          id: 'love-cats',           keywords: ['cats', 'gatos', 'felines', 'pets', 'mascotas'] },
        { label: '✈️ Travel',        id: 'love-travel',         keywords: ['travel', 'viajar', 'trips', 'tourism', 'turismo'] },
        { label: '🌿 Sustainability', id: 'love-sustainability', keywords: ['sustainability', 'sustentabilidad', 'ecology', 'ecologia', 'green', 'eco', 'verde'] },
      ];

  /* Full searchable catalogue = main links + love links */
  const allSearchable = [
    ...links.map(l => ({ ...l, keywords: [l.label.toLowerCase(), l.id] })),
    ...loveLinks,
  ];

  function doSearch() {
    const q = searchQuery.trim().toLowerCase();
    if (!q) { setSearchResults(null); return; }
    const hits = allSearchable.filter(entry =>
      entry.keywords.some(kw => kw.includes(q)) || entry.label.toLowerCase().includes(q) || entry.id.includes(q)
    );
    setSearchResults(hits);
  }

  function handleSearchKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') doSearch();
    if (e.key === 'Escape') { setSearchQuery(''); setSearchResults(null); }
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', background: '#FFFFFF' }}>
      {/* IE-style page banner */}
      <div style={{
        background: 'linear-gradient(180deg, #E8E8E8 0%, #D0D0D0 100%)',
        borderBottom: '1px solid #A0A0A0',
        padding: '5px 10px 4px',
        display: 'flex', alignItems: 'center', gap: '6px',
      }}>
        <span style={{ fontSize: '13px' }}>🌐</span>
        <span style={{ fontFamily: F, fontSize: '11px', color: '#404040' }}>
          {isEs ? 'Bienvenida al portfolio de Inés' : 'Welcome to the portfolio of Inés'}
        </span>
      </div>

      <div style={{ padding: '20px 22px 22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* Functional search bar */}
        <div>
          <div style={{ fontFamily: F, fontSize: '10px', color: '#404040', marginBottom: '5px' }}>
            {isEs ? 'Buscar en mi portfolio:' : 'Search my portfolio:'}
          </div>
          <div style={{ display: 'flex', gap: '4px' }}>
            <input
              type="text"
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); if (!e.target.value.trim()) setSearchResults(null); }}
              onKeyDown={handleSearchKey}
              placeholder={isEs ? 'Buscar en mi portfolio…' : 'Search my portfolio…'}
              style={{
                flex: 1, height: '22px',
                border: '2px solid', borderColor: '#808080 #DFDFDF #DFDFDF #808080',
                background: '#FFFFFF',
                paddingLeft: '6px',
                fontFamily: F, fontSize: '11px', color: '#1A1A1A',
                outline: 'none', boxSizing: 'border-box',
              }}
            />
            <button
              onClick={doSearch}
              style={{
                height: '22px', padding: '0 10px',
                background: '#D4D0C8',
                border: '2px solid', borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                display: 'flex', alignItems: 'center',
                fontFamily: F, fontSize: '11px', color: '#000000',
                cursor: 'default',
              }}
            >
              {isEs ? 'Buscar' : 'Search'}
            </button>
          </div>

          {/* Search results */}
          {searchResults !== null && (
            <div style={{
              marginTop: '6px',
              border: '1px solid #C0C0C0',
              background: '#F8F8F8',
              padding: '6px 8px',
            }}>
              {searchResults.length === 0 ? (
                <span style={{ fontFamily: F, fontSize: '11px', color: '#808080', fontStyle: 'italic' }}>
                  {isEs ? 'Sin resultados.' : 'No results.'}
                </span>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ fontFamily: F, fontSize: '9px', color: '#606060', marginBottom: '2px' }}>
                    {isEs ? `${searchResults.length} resultado(s):` : `${searchResults.length} result(s):`}
                  </div>
                  {searchResults.map(r => (
                    <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <span style={{ fontSize: '10px', flexShrink: 0 }}>🔍</span>
                      <button
                        onClick={() => { onOpenWindow(r.id); setSearchQuery(''); setSearchResults(null); }}
                        style={{
                          background: 'none', border: 'none', padding: 0, margin: 0,
                          fontFamily: F, fontSize: '12px', cursor: 'pointer',
                          color: '#0000CC', textDecoration: 'underline', textAlign: 'left',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.color = '#CC0000'; }}
                        onMouseLeave={e => { e.currentTarget.style.color = '#0000CC'; }}
                      >
                        {r.label}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ borderTop: '1px solid #C0C0C0' }} />

        {/* Recent searches — main sections */}
        <div>
          <div style={{
            fontFamily: F, fontSize: '10px', fontWeight: 'bold',
            color: '#202020', marginBottom: '10px',
          }}>
            {isEs ? 'Búsquedas recientes:' : 'Recent searches:'}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {links.map(link => (
              <div key={link.id} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ fontSize: '10px', lineHeight: 1, flexShrink: 0 }}>🔗</span>
                <button
                  onClick={() => onOpenWindow(link.id)}
                  style={{
                    background: 'none', border: 'none', padding: 0, margin: 0,
                    fontFamily: F, fontSize: '12px', cursor: 'pointer',
                    color: '#0000CC', textDecoration: 'underline', textAlign: 'left',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.color = '#CC0000'; }}
                  onMouseLeave={e => { e.currentTarget.style.color = '#0000CC'; }}
                >
                  {link.label}
                </button>
              </div>
            ))}
          </div>

          {/* Things I Love quick links */}
          <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px dashed #D0D0D0' }}>
            <div style={{
              fontFamily: F, fontSize: '9px', color: '#606060',
              fontStyle: 'italic', marginBottom: '6px',
            }}>
              {isEs ? 'Cosas que me gustan:' : 'Things I Love:'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {loveLinks.map(link => (
                <div key={link.id} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ fontSize: '10px', lineHeight: 1, flexShrink: 0 }}>🔗</span>
                  <button
                    onClick={() => onOpenWindow(link.id)}
                    style={{
                      background: 'none', border: 'none', padding: 0, margin: 0,
                      fontFamily: F, fontSize: '12px', cursor: 'pointer',
                      color: '#0000CC', textDecoration: 'underline', textAlign: 'left',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.color = '#CC0000'; }}
                    onMouseLeave={e => { e.currentTarget.style.color = '#0000CC'; }}
                  >
                    {link.label}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Retro tip */}
        <div style={{
          background: '#FFFFE0', border: '1px solid #C8C800',
          padding: '5px 9px',
          fontFamily: F, fontSize: '10px', color: '#404000',
          display: 'flex', gap: '5px', alignItems: 'flex-start',
        }}>
          <span style={{ flexShrink: 0 }}>💡</span>
          <span>
            {isEs
              ? 'Tip: También podés explorar usando los íconos del escritorio.'
              : 'Tip: You can also explore using the desktop icons.'}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── Favorites board — section config ───────────────────────────────── */
const BOARD_SECTIONS = [
  { key: 'garments',    labelEs: 'Prendas Favoritas',     labelEn: 'Favorite Looks' },
  { key: 'collections', labelEs: 'Colecciones Favoritas', labelEn: 'Favorite Collections' },
  { key: 'details',     labelEs: 'Detalles Favoritos',    labelEn: 'Favorite Details' },
  { key: 'palettes',    labelEs: 'Paletas de Color',      labelEn: 'Favorite Color Palettes' },
  { key: 'designers',   labelEs: 'Diseñadores que Amo',   labelEn: 'Designers I Love' },
] as const;

/* ── Upload slot ─────────────────────────────────────────────────────── */
function UploadSlot({
  section,
  slotIndex,
  src,
  isAdmin,
  onUploaded,
  onDeleted,
  onView,
}: {
  section: string;
  slotIndex: number;
  src: string | null;
  isAdmin: boolean;
  onUploaded: (section: string, slotIndex: number, src: string) => void;
  onDeleted: (section: string, slotIndex: number) => void;
  onView?: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [hover, setHover] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const { uploadFile } = useUpload({
    onError: (err: Error) => {
      setError(err.message);
      setUploading(false);
    },
  });

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const uploadResult = await uploadFile(file);
      if (!uploadResult) {
        setError('Upload failed');
        setUploading(false);
        return;
      }
      const res = await fetch(`/api/favorites/board/${section}/${slotIndex}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objectPath: uploadResult.objectPath }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as { src: string };
      onUploaded(section, slotIndex, data.src);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [section, slotIndex, uploadFile, onUploaded]);

  const handleDelete = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`/api/favorites/board/${section}/${slotIndex}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      onDeleted(section, slotIndex);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    }
  }, [section, slotIndex, onDeleted]);

  const showPointer = (isAdmin && !src) || (!isAdmin && !!src);

  return (
    <div
      style={{ position: 'relative', aspectRatio: '3/4', cursor: showPointer ? 'pointer' : 'default' }}
      onMouseEnter={() => isAdmin && setHover(true)}
      onMouseLeave={() => { isAdmin && setHover(false); }}
      onClick={() => {
        if (isAdmin && !src && !uploading) { fileInputRef.current?.click(); return; }
        if (!isAdmin && src) { onView?.(); }
      }}
    >
      {/* Photo or placeholder */}
      <div style={{
        width: '100%', height: '100%',
        border: src
          ? '1px solid #B0B0B0'
          : `1px dashed ${isAdmin ? '#8090C0' : '#D0D0D0'}`,
        overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: src ? undefined : (isAdmin ? '#F0F0F8' : '#F8F8F8'),
      }}>
        {src ? (
          <img
            src={src}
            alt=""
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <span style={{ fontSize: '16px', opacity: isAdmin ? 0.35 : 0.12 }}>
            {isAdmin ? '📷' : '🖼'}
          </span>
        )}
      </div>

      {/* Admin hover overlay */}
      {isAdmin && hover && !uploading && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'rgba(0,0,32,0.52)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: '4px',
        }}>
          <button
            onClick={e => { e.stopPropagation(); fileInputRef.current?.click(); }}
            style={{
              padding: '2px 7px', fontFamily: F, fontSize: '9px',
              background: '#D4D0C8',
              border: '1px solid', borderColor: '#FFF #808080 #808080 #FFF',
              cursor: 'default', color: '#000', whiteSpace: 'nowrap',
            }}
          >
            📷 {src ? 'Replace' : 'Upload'}
          </button>
          {src && (
            <button
              onClick={handleDelete}
              style={{
                padding: '2px 7px', fontFamily: F, fontSize: '9px',
                background: '#D4D0C8',
                border: '1px solid', borderColor: '#FFF #808080 #808080 #FFF',
                cursor: 'default', color: '#800000', whiteSpace: 'nowrap',
              }}
            >
              ✕ Remove
            </button>
          )}
        </div>
      )}

      {/* Uploading indicator */}
      {uploading && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'rgba(255,255,255,0.78)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="16" height="16" viewBox="0 0 16 16"
            style={{ animation: 'spin 0.8s linear infinite', transformOrigin: '8px 8px' }}>
            <path d="M14,8 A6,6 0 1,1 8,2" stroke="#404080" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
          </svg>
        </div>
      )}

      {/* Error badge */}
      {error && (
        <div
          style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            background: 'rgba(160,0,0,0.9)', padding: '2px 3px',
            fontFamily: F, fontSize: '8px', color: '#FFF',
            textAlign: 'center', cursor: 'pointer',
          }}
          onClick={() => setError('')}
        >
          {error}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
    </div>
  );
}

/* ── IE Favorites page ───────────────────────────────────────────── */
function IEFavoritesPage({ isEs }: { isEs: boolean }) {
  const { isAuthenticated } = useAuth();
  const [slots, setSlots] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/favorites/board')
      .then(r => r.json())
      .then((data: Array<{ section: string; slotIndex: number; src: string }>) => {
        const map = new Map<string, string>();
        for (const item of data) {
          map.set(`${item.section}:${item.slotIndex}`, item.src);
        }
        setSlots(map);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleUploaded = useCallback((section: string, slotIndex: number, src: string) => {
    setSlots(prev => new Map(prev).set(`${section}:${slotIndex}`, src));
  }, []);

  const handleDeleted = useCallback((section: string, slotIndex: number) => {
    setSlots(prev => {
      const next = new Map(prev);
      next.delete(`${section}:${slotIndex}`);
      return next;
    });
  }, []);

  /* Build an ordered flat list of all filled cards for lightbox navigation */
  const allFilledCards = BOARD_SECTIONS.flatMap(sec =>
    ([0, 1, 2, 3] as const)
      .map(idx => {
        const src = slots.get(`${sec.key}:${idx}`) ?? null;
        return src ? { src, sectionLabel: isEs ? sec.labelEs : sec.labelEn, slotKey: `${sec.key}:${idx}` } : null;
      })
      .filter((x): x is { src: string; sectionLabel: string; slotKey: string } => x !== null)
  );

  /* Map from slot key → index in allFilledCards for O(1) lookup */
  const filledKeyToIndex = new Map<string, number>(allFilledCards.map((c, i) => [c.slotKey, i]));

  const closeLightbox = useCallback(() => setLightboxIndex(null), []);
  const goNext = useCallback(() => setLightboxIndex(i => i !== null ? (i + 1) % allFilledCards.length : null), [allFilledCards.length]);
  const goPrev = useCallback(() => setLightboxIndex(i => i !== null ? (i - 1 + allFilledCards.length) % allFilledCards.length : null), [allFilledCards.length]);

  return (
    <div style={{ flex: 1, overflowY: 'auto', background: '#FFFFFF', position: 'relative' }}>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(180deg, #E8E8E8 0%, #D0D0D0 100%)',
        borderBottom: '1px solid #A0A0A0',
        padding: '5px 10px 4px',
        display: 'flex', alignItems: 'center', gap: '6px',
      }}>
        <span style={{ fontSize: '13px' }}>⭐</span>
        <span style={{ fontFamily: F, fontSize: '11px', fontWeight: 'bold', color: '#202020' }}>
          {isEs ? 'Referencias Favoritas' : 'Favorite References'}
        </span>
        {loading && (
          <span style={{ fontFamily: F, fontSize: '9px', color: '#909090', marginLeft: 'auto' }}>
            {isEs ? 'Cargando…' : 'Loading…'}
          </span>
        )}
      </div>

      {/* Subtitle */}
      <div style={{ padding: '8px 14px 4px' }}>
        <p style={{ fontFamily: F, fontSize: '10px', color: '#606060', fontStyle: 'italic', margin: 0 }}>
          {isEs ? 'Mi tablero personal de inspiración.' : 'My personal inspiration board.'}
        </p>
      </div>

      <div style={{ borderTop: '1px solid #E0E0E0', margin: '4px 14px 0' }} />

      {/* 5 sections */}
      <div style={{ padding: '10px 14px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {BOARD_SECTIONS.map(sec => (
          <div key={sec.key}>
            {/* Section label */}
            <div style={{
              fontFamily: F, fontSize: '10px', fontWeight: 'bold',
              color: '#000080', textDecoration: 'underline',
              marginBottom: '5px',
              display: 'flex', alignItems: 'center', gap: '3px',
            }}>
              <span>📁</span>
              <span>{isEs ? sec.labelEs : sec.labelEn}</span>
            </div>

            {/* 4-slot row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
              {([0, 1, 2, 3] as const).map(idx => {
                const slotKey = `${sec.key}:${idx}`;
                return (
                  <UploadSlot
                    key={idx}
                    section={sec.key}
                    slotIndex={idx}
                    src={slots.get(slotKey) ?? null}
                    isAdmin={isAuthenticated}
                    onUploaded={handleUploaded}
                    onDeleted={handleDeleted}
                    onView={() => {
                      const fi = filledKeyToIndex.get(slotKey);
                      if (fi !== undefined) setLightboxIndex(fi);
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}

        {/* Admin hint */}
        {isAuthenticated && (
          <div style={{
            fontFamily: F, fontSize: '9px', color: '#404000', fontStyle: 'italic',
            padding: '5px 8px',
            background: '#FFFFF0', border: '1px solid #C8C800',
            display: 'flex', gap: '4px', alignItems: 'flex-start',
          }}>
            <span>💡</span>
            <span>
              {isEs
                ? 'Pasá el cursor sobre un slot para subir o reemplazar una foto.'
                : 'Hover a slot to upload or replace a photo. Click an empty slot to upload directly.'}
            </span>
          </div>
        )}
      </div>

      {/* ── Lightbox dialog ─────────────────────────────────────── */}
      {lightboxIndex !== null && allFilledCards.length > 0 && (() => {
        const card = allFilledCards[lightboxIndex];
        const total = allFilledCards.length;
        const isFirst = lightboxIndex === 0;
        const isLast = lightboxIndex === total - 1;

        function navBtn(label: string, disabled: boolean, onClick: () => void) {
          return (
            <button
              onClick={onClick}
              disabled={disabled}
              style={{
                height: '26px', minWidth: '34px', padding: '0 8px',
                fontFamily: F, fontSize: '14px',
                background: '#D4D0C8',
                border: '2px solid',
                borderColor: disabled
                  ? '#C0C0C0 #707070 #707070 #C0C0C0'
                  : '#FFFFFF #808080 #808080 #FFFFFF',
                color: disabled ? '#AAAAAA' : '#000000',
                cursor: disabled ? 'default' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                userSelect: 'none', flexShrink: 0,
              }}
            >
              {label}
            </button>
          );
        }

        return (
          /* Backdrop */
          <div
            style={{
              position: 'absolute', inset: 0, zIndex: 9000,
              background: 'rgba(0,0,0,0.55)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
            onClick={closeLightbox}
          >
            {/* Win98 dialog box */}
            <div
              style={{
                background: '#D4D0C8',
                border: '2px solid',
                borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                boxShadow: '4px 4px 0 rgba(0,0,0,0.5)',
                display: 'flex', flexDirection: 'column',
                maxWidth: '88%', maxHeight: '88%',
                minWidth: '260px',
              }}
              onClick={e => e.stopPropagation()}
            >
              {/* Title bar */}
              <div style={{
                background: 'linear-gradient(90deg, #000080, #1084D0)',
                padding: '3px 4px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px',
              }}>
                <span style={{ fontFamily: F, fontSize: '11px', color: '#FFFFFF', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {card.sectionLabel}
                </span>
                <button
                  onClick={closeLightbox}
                  style={{
                    width: '16px', height: '14px', flexShrink: 0,
                    background: '#D4D0C8',
                    border: '1px solid', borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                    fontFamily: F, fontSize: '10px', lineHeight: 1,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'default', padding: 0, fontWeight: 'bold',
                    color: '#000000',
                  }}
                  title={isEs ? 'Cerrar' : 'Close'}
                >
                  ✕
                </button>
              </div>

              {/* Image area */}
              <div style={{ padding: '8px', flex: 1, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#000000' }}>
                <img
                  src={card.src}
                  alt=""
                  style={{ maxWidth: '100%', maxHeight: '60vh', objectFit: 'contain', display: 'block' }}
                />
              </div>

              {/* Navigation bar */}
              <div style={{
                padding: '6px 8px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px',
                borderTop: '1px solid #808080',
              }}>
                {navBtn('◀', isFirst, goPrev)}
                <span style={{ fontFamily: F, fontSize: '10px', color: '#404040', userSelect: 'none' }}>
                  {lightboxIndex + 1} / {total}
                </span>
                {navBtn('▶', isLast, goNext)}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

/* ── Hardcoded fallback bio text ────────────────────────────────── */
const FALLBACK_BIO_ES =
  'Nací en Argentina y crecí rodeada de arte, moda y creatividad. Soy una persona curiosa, apasionada por aprender nuevas técnicas y explorar materiales. Me interesa el diseño como forma de comunicar ideas, contar historias y construir identidad.';
const FALLBACK_BIO_EN =
  'I was born and raised in Argentina surrounded by art, fashion and creativity. I am a curious person, passionate about learning new techniques and exploring materials. I see design as a way of communicating ideas, telling stories and building identity.';

/* ── Main component ─────────────────────────────────────────────── */
export function AboutMe({ onOpenWindow }: { onOpenWindow?: (id: string) => void } = {}) {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const { openWindow } = useWindows();

  /* ── Bio from API ─────────────────────────────────────────────── */
  const { data: bioData } = useGetAboutBio();

  /* ── IE browser navigation state ─────────────────────────────── */
  type IEView = 'main' | 'home' | 'favorites';
  const [ieView, setIEView] = useState<IEView>('main');
  const [ieHistory, setIEHistory] = useState<IEView[]>(['main']);
  const [ieHistoryIdx, setIEHistoryIdx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const ieUrls: Record<IEView, string> = {
    main:      'http://www.inesboggione.com.ar/about.html',
    home:      'http://www.inesboggione.com.ar/inicio.html',
    favorites: 'http://www.inesboggione.com.ar/favoritos.html',
  };

  function navigateTo(view: IEView) {
    const newHistory = [...ieHistory.slice(0, ieHistoryIdx + 1), view];
    setIEHistory(newHistory);
    setIEHistoryIdx(newHistory.length - 1);
    setIEView(view);
  }
  function handleBack() {
    if (ieHistoryIdx > 0) { const i = ieHistoryIdx - 1; setIEHistoryIdx(i); setIEView(ieHistory[i]); }
  }
  function handleForward() {
    if (ieHistoryIdx < ieHistory.length - 1) { const i = ieHistoryIdx + 1; setIEHistoryIdx(i); setIEView(ieHistory[i]); }
  }
  function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    document.body.style.cursor = 'wait';
    setTimeout(() => { setRefreshKey(k => k + 1); setRefreshing(false); document.body.style.cursor = ''; }, 650);
  }
  function handleWindowOpen(id: string) {
    if (id === 'about') { navigateTo('main'); return; }
    /* Route love sub-windows through handleLoveClick so they open correctly */
    const loveIdx = loveWindows.findIndex(lw => lw.id === id);
    if (loveIdx !== -1) { handleLoveClick(loveIdx); return; }
    if (onOpenWindow) onOpenWindow(id);
  }

  /* Map each love category → rich page component */
  const loveWindows = [
    { id: 'love-fashion',        titleEs: '👗 Moda',             titleEn: '👗 Fashion',        component: <FashionPage />,        w: 560, h: 500 },
    { id: 'love-cats',           titleEs: '🐱 Gatos',            titleEn: '🐱 Cats',            component: <CatsPage />,           w: 540, h: 500 },
    { id: 'love-travel',         titleEs: '✈️ Viajar',           titleEn: '✈️ Travel',           component: <TravelPage />,         w: 560, h: 520 },
    { id: 'love-sustainability',  titleEs: '🌿 Sustentabilidad', titleEn: '🌿 Sustainability',   component: <SustainabilityPage />, w: 560, h: 540 },
  ];

  function handleLoveClick(idx: number) {
    const lw = loveWindows[idx];
    openWindow({
      id: lw.id,
      title: isEs ? lw.titleEs : lw.titleEn,
      component: lw.component,
      defaultWidth: lw.w,
      defaultHeight: lw.h,
    });
  }

  /* All copy in one place, keyed by language -------------------- */
  const c = {
    pageTitle:      isEs ? 'Página personal de Inés' : "Inés's Homepage",
    mainHeading:    isEs ? '✨ Bienvenidos a mi mundo ✨' : '✨ Welcome to my world ✨',
    intro:          isEs
      ? '¡Hola! Soy Inés María Boggione, tengo 27 años y soy diseñadora de indumentaria y asesora de imagen. Vivo en Córdoba, Argentina, y actualmente estoy cursando la Licenciatura en Diseño. Desarrollo proyectos que combinan moda, creatividad, trabajo artesanal, comunicación, tecnología y sustentabilidad.'
      : "Hi! I'm Inés María Boggione, a 27-year-old fashion designer and image consultant based in Córdoba, Argentina. I am currently completing a Bachelor's Degree in Design and developing projects that combine fashion, creativity, craftsmanship, communication, technology and sustainability.",

    aboutTitle:     isEs ? '★  Sobre mí' : '★  About Me',
    aboutText:      isEs
      ? (bioData?.bioEs ?? FALLBACK_BIO_ES)
      : (bioData?.bioEn ?? FALLBACK_BIO_EN),

    whatIDoTitle:   isEs ? '★  Lo que hago' : '★  What I Do',
    whatIDo: isEs
      ? ['Diseño de Indumentaria', 'Asesoramiento de Imagen', 'Comunicación Creativa', 'Diseño Sustentable', 'Experimentación textil, biomateriales y herramientas digitales', 'Traducción (inglés ↔ español)', 'Cat Sitting']
      : ['Fashion Design', 'Image Consulting', 'Creative Communication', 'Sustainable Design', 'Textile Experimentation, Biomaterials & Digital Tools', 'Translation (English ↔ Spanish)', 'Cat Sitting'],

    currentlyTitle: isEs ? '★  Actualmente' : '★  Currently',
    currently: isEs
      ? ['Cursando la Licenciatura en Diseño', 'Desarrollando este portfolio interactivo', 'Explorando materiales sustentables y nuevas tecnologías creativas']
      : ["Completing my Bachelor's Degree in Design", 'Building this interactive portfolio', 'Exploring sustainable materials and new creative technologies'],

    loveTitle:      isEs ? '★  Cosas que me gustan' : '★  Things I Love',
    love: isEs
      ? ['👗 Moda', '🐱 Gatos', '✈️ Viajar', '🌿 Sustentabilidad']
      : ['👗 Fashion', '🐱 Cats', '✈️ Travel', '🌿 Sustainability'],

    photosTitle:    isEs ? '★  Fotos' : '★  Photos',
    photosNote:     '',

    contactTitle:   isEs ? '★  Contacto y redes' : '★  Contact & Social',
    lastUpdated:    isEs ? 'Última actualización: 2026' : 'Last updated: 2026',
    visitors:       isEs ? 'Visitas:' : 'Visitors:',
    portraitCaption: isEs ? 'Inés María Boggione — Córdoba, Argentina' : 'Inés María Boggione — Córdoba, Argentina',

    stickyNote:     isEs ? '¡mi lugar\nfavorito\nen el mundo! 🌟' : 'my favourite\nplace in\nthe world! 🌟',
    stickyNote2:    isEs ? 'diseño +\ncorazón ♡' : 'design +\nheart ♡',
  };

  /* Shared section-header style */
  const sectionHeader: React.CSSProperties = {
    fontFamily: SERIF,
    fontSize: '17px',
    fontWeight: 'bold',
    color: '#800040',
    marginBottom: '6px',
    marginTop: '0',
  };

  const hr: React.CSSProperties = {
    border: 'none',
    borderTop: '2px solid #C890B8',
    margin: '12px 0',
  };

  const bodyText: React.CSSProperties = {
    fontFamily: SERIF,
    fontSize: '13px',
    lineHeight: 1.7,
    color: '#1A1A1A',
  };

  /* ── Washi tape divider replacing standard hr ───────────────── */
  function WashiDivider({ tape = '#F8A0C8', pattern = 'dots' as 'dots' | 'stripes' | 'stars' }) {
    return (
      <div style={{ margin: '14px 0', position: 'relative' }}>
        <WashiTape color={tape} pattern={pattern} height={14} />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#D4D0C8', overflow: 'hidden' }}>
      {/* Inject scrapbook keyframe animations */}
      <style>{SCRAPBOOK_STYLES}</style>

      {/* Fake IE browser toolbar */}
      <IENavBar
        lang={lang}
        url={ieUrls[ieView]}
        canBack={ieHistoryIdx > 0}
        canForward={ieHistoryIdx < ieHistory.length - 1}
        refreshing={refreshing}
        onBack={handleBack}
        onForward={handleForward}
        onRefresh={handleRefresh}
        onHome={() => navigateTo('home')}
        onFavorites={() => navigateTo('favorites')}
      />

      {ieView === 'home' && <IEHomePage isEs={isEs} onOpenWindow={handleWindowOpen} />}
      {ieView === 'favorites' && <IEFavoritesPage isEs={isEs} />}
      {ieView === 'main' && (
      <div key={refreshKey} style={{ flex: 1, overflowY: 'auto', background: '#FFFFFF', padding: '0' }}>

        {/* Page heading strip */}
        <div style={{
          background: 'linear-gradient(90deg, #C860A0 0%, #9060C0 50%, #C860A0 100%)',
          color: '#FFFFFF',
          textAlign: 'center',
          padding: '8px 12px 6px',
          fontFamily: SERIF,
          fontSize: '13px',
          fontWeight: 'bold',
          letterSpacing: '1px',
          borderBottom: '2px solid #A04080',
          position: 'relative',
        }}>
          {c.pageTitle}
          {/* Small sparkle stickers in the heading strip */}
          <SparkleSticker size={16} color="#FFE0F0"
            style={{ position: 'absolute', left: '14px', top: '6px', opacity: 0.8 }} />
          <SparkleSticker size={14} color="#FFE0F0"
            style={{ position: 'absolute', right: '20px', top: '8px', opacity: 0.8 }} />
        </div>

        <div style={{ padding: '16px 24px 24px', position: 'relative' }}>

          {/* Main heading with floating pulsing star */}
          <div style={{ position: 'relative', textAlign: 'center', marginBottom: '16px' }}>
            <h1 style={{
              fontFamily: SERIF,
              fontSize: '22px',
              fontWeight: 'bold',
              color: '#800040',
              textAlign: 'center',
              margin: '0',
              textShadow: '1px 1px 0 #F4C0DC',
              display: 'inline-block',
            }}>
              {c.mainHeading}
            </h1>
            {/* Pulsing star — the slow-animation hero element */}
            <StarSticker
              size={30}
              color="#FFD700"
              outline="#C09000"
              style={{
                position: 'absolute',
                top: '-14px',
                right: 'calc(50% - 140px)',
                animation: 'scrap-pulse 2.8s ease-in-out infinite',
                filter: 'drop-shadow(0 1px 3px rgba(200,150,0,0.4))',
              }}
            />
            {/* Floating sparkle */}
            <SparkleSticker
              size={18}
              color="#E080C8"
              style={{
                position: 'absolute',
                bottom: '-4px',
                left: 'calc(50% - 150px)',
                animation: 'scrap-float 3.4s ease-in-out infinite',
                opacity: 0.85,
              }}
            />
          </div>

          {/* ── Portrait photo with washi tape corners ───────── */}
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '14px' }}>
            <div style={{ textAlign: 'center', position: 'relative', display: 'inline-block' }}>

              {/* Washi tape top-left corner */}
              <div style={{
                position: 'absolute',
                top: '-7px',
                left: '-10px',
                width: '58px',
                height: '14px',
                background: 'rgba(200,130,220,0.72)',
                transform: 'rotate(-38deg)',
                borderRadius: '1px',
                zIndex: 2,
              }} />
              {/* Washi tape top-right corner */}
              <div style={{
                position: 'absolute',
                top: '-7px',
                right: '-10px',
                width: '58px',
                height: '14px',
                background: 'rgba(240,160,100,0.72)',
                transform: 'rotate(38deg)',
                borderRadius: '1px',
                zIndex: 2,
              }} />

              <div style={{
                width: '160px',
                height: '160px',
                border: '4px solid #C860A0',
                boxShadow: '3px 3px 0 #808080, 4px 4px 0 #404040',
                overflow: 'hidden',
                margin: '0 auto 6px',
                background: '#F4E0EC',
                position: 'relative',
              }}>
                <img
                  src="/ines-portrait.jpg"
                  alt="Inés"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: '50% 32%',
                    display: 'block',
                  }}
                />
              </div>
              <span style={{ fontFamily: SERIF, fontSize: '11px', color: '#606060', fontStyle: 'italic' }}>
                {c.portraitCaption}
              </span>

              {/* Heart sticker near photo */}
              <HeartSticker
                size={24}
                color="#E84080"
                style={{
                  position: 'absolute',
                  bottom: '24px',
                  right: '-20px',
                  transform: 'rotate(12deg)',
                }}
                
              />
              {/* Small star near photo bottom-left */}
              <StarSticker
                size={20}
                color="#C080E0"
                outline="#8040A0"
                style={{
                  position: 'absolute',
                  bottom: '28px',
                  left: '-18px',
                  transform: 'rotate(-15deg)',
                }}
                
              />
            </div>
          </div>

          {/* Washi tape divider (pink dots) */}
          <WashiDivider tape="#F4A0C4" pattern="dots" />

          {/* Intro with a small sticky note to the side */}
          <div style={{ position: 'relative' }}>
            <p style={{ ...bodyText, margin: '0 0 0', textAlign: 'center', fontStyle: 'italic' }}>
              {c.intro}
            </p>
            {/* Sticky note floating at top-right of intro */}
            <div style={{ position: 'absolute', top: '-8px', right: '-12px' }}>
              <StickyNote
                text={c.stickyNote}
                rotate={4}
                color="#FFF8BB"
                style={{ fontSize: '11px', whiteSpace: 'pre-line', padding: '8px 10px 8px', maxWidth: '110px' }}
              />
            </div>
          </div>

          {/* Washi tape divider (purple stripes) */}
          <div style={{ margin: '14px 0' }}>
            <WashiTape color="#C898E8" pattern="stripes" height={14} />
          </div>

          {/* ── About me ───────────────────────────────────── */}
          <div style={{ position: 'relative' }}>
            <h2 style={sectionHeader}>{c.aboutTitle}</h2>
            {/* Flower sticker next to header */}
            <FlowerSticker
              size={26}
              petals="#E080C0"
              center="#FFE040"
              style={{ position: 'absolute', top: '-2px', left: '105px', transform: 'rotate(-10deg)' }}
              
            />
            <p style={{ ...bodyText, margin: '0 0 0' }}>{c.aboutText}</p>
          </div>

          {/* Washi tape divider (peach dots) */}
          <div style={{ margin: '14px 0' }}>
            <WashiTape color="#F8C090" pattern="dots" height={14} />
          </div>

          {/* ── What I do with paper clip separator ──────────── */}
          <div style={{ position: 'relative' }}>
            {/* Paper clip on the left margin */}
            <div style={{ position: 'absolute', top: '-18px', left: '-4px', zIndex: 2 }}>
              <PaperClip color="#8090C8" size={28} rotate={-5} />
            </div>
            <h2 style={{ ...sectionHeader, paddingLeft: '20px' }}>{c.whatIDoTitle}</h2>
            <ul style={{ ...bodyText, margin: '0 0 0', paddingLeft: '40px' }}>
              {c.whatIDo.map((item, i) => (
                <li key={i} style={{ marginBottom: '3px' }}>
                  <span style={{ color: '#9040B0', marginRight: '4px' }}>◆</span>{item}
                </li>
              ))}
            </ul>
          </div>

          {/* Washi tape divider (mint stars) */}
          <div style={{ margin: '14px 0' }}>
            <WashiTape color="#90DDB8" pattern="stars" height={14} />
          </div>

          {/* ── Currently ──────────────────────────────────── */}
          <div style={{ position: 'relative' }}>
            <h2 style={sectionHeader}>{c.currentlyTitle}</h2>
            {/* Small flower and star cluster near this header */}
            <FlowerSticker
              size={20}
              petals="#80C8E0"
              center="#FFE080"
              style={{ position: 'absolute', top: '0px', right: '8px', transform: 'rotate(15deg)' }}
              
            />
            <StarSticker
              size={16}
              color="#FFB0D8"
              outline="#C06090"
              style={{ position: 'absolute', top: '-4px', right: '30px', transform: 'rotate(20deg)' }}
              
            />
            <ul style={{ ...bodyText, margin: '0 0 0', paddingLeft: '20px' }}>
              {c.currently.map((item, i) => (
                <li key={i} style={{ marginBottom: '3px' }}>
                  <span style={{ color: '#C06020', marginRight: '4px' }}>►</span>{item}
                </li>
              ))}
            </ul>
          </div>

          {/* Washi tape divider (lavender dots) */}
          <div style={{ margin: '14px 0' }}>
            <WashiTape color="#C0A0E8" pattern="dots" height={14} />
          </div>

          {/* ── Things I love ──────────────────────────────── */}
          <div style={{ position: 'relative' }}>
            <h2 style={sectionHeader}>{c.loveTitle}</h2>
            {/* Sticky note with "design + heart" floats near this section */}
            <div style={{ position: 'absolute', top: '-10px', right: '0px' }}>
              <StickyNote
                text={c.stickyNote2}
                rotate={-5}
                color="#FFD8EC"
                style={{ fontSize: '12px', whiteSpace: 'pre-line', padding: '7px 10px 8px', maxWidth: '100px' }}
              />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '4px' }}>
              {c.love.map((item, i) => (
                <button
                  key={i}
                  onClick={() => handleLoveClick(i)}
                  title={isEs ? 'Clic para explorar' : 'Click to explore'}
                  style={{
                    fontFamily: SERIF,
                    fontSize: '12px',
                    background: '#F8E8F4',
                    border: '2px solid',
                    borderColor: '#FFFFFF #A06090 #A06090 #FFFFFF',
                    padding: '2px 8px',
                    color: '#600040',
                    cursor: 'default',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#F0D0E8')}
                  onMouseLeave={e => (e.currentTarget.style.background = '#F8E8F4')}
                >
                  {item}
                </button>
              ))}
            </div>
            {/* Row of small decorative stickers under the love buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', margin: '6px 0 4px' }}>
              <HeartSticker size={18} color="#FF80B0" 
                style={{ transform: 'rotate(-8deg)' }} />
              <StarSticker size={16} color="#FFD700" outline="#B09000" 
                style={{ transform: 'rotate(5deg)' }} />
              <FlowerSticker size={18} petals="#D878E8" center="#FFE060" 
                style={{ transform: 'rotate(-12deg)' }} />
              <HeartSticker size={16} color="#C080E0" 
                style={{ transform: 'rotate(10deg)' }} />
              <StarSticker size={20} color="#FF9EC8" outline="#C05090" 
                style={{ transform: 'rotate(-20deg)' }} />
              <FlowerSticker size={16} petals="#80C8F0" center="#FFF080" 
                style={{ transform: 'rotate(8deg)' }} />
            </div>
            <p style={{ fontFamily: F, fontSize: '10px', color: '#A060A0', margin: '0 0 0', fontStyle: 'italic' }}>
              {isEs ? '↑ ¡Hacé clic en cada categoría para explorarla!' : '↑ Click each category to explore it!'}
            </p>
          </div>

          {/* Washi tape divider (coral stripes) */}
          <div style={{ margin: '14px 0' }}>
            <WashiTape color="#F09080" pattern="stripes" height={14} />
          </div>

          {/* ── Photo gallery ──────────────────────────────── */}
          <div style={{ position: 'relative' }}>
            <h2 style={sectionHeader}>{c.photosTitle}</h2>
            {/* Paper clip on top-right of gallery heading */}
            <div style={{ position: 'absolute', top: '-14px', right: '4px', zIndex: 2 }}>
              <PaperClip color="#C09080" size={24} rotate={10} />
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '8px',
              marginBottom: '8px',
            }}>
              {[1,2,3,4,5,6].map((n) => (
                <div key={n} style={{
                  border: '2px solid',
                  borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
                  boxShadow: 'inset 1px 1px 0 #D4D0C8',
                  overflow: 'hidden',
                  aspectRatio: '4/3',
                  background: '#E8D8F0',
                  position: 'relative',
                }}>
                  {/* Washi tape corner on every other photo */}
                  {n % 2 === 1 && (
                    <div style={{
                      position: 'absolute',
                      top: '-4px',
                      left: '-8px',
                      width: '34px',
                      height: '10px',
                      background: n === 1
                        ? 'rgba(200,130,220,0.7)'
                        : n === 3
                        ? 'rgba(240,160,100,0.7)'
                        : 'rgba(130,200,180,0.7)',
                      transform: 'rotate(-40deg)',
                      zIndex: 2,
                    }} />
                  )}
                  <img
                    src={`/gallery/gallery-${n}.jpg`}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                </div>
              ))}
            </div>
            <p style={{ fontFamily: F, fontSize: '10px', color: '#808080', textAlign: 'center', margin: '0 0 0', fontStyle: 'italic' }}>
              {c.photosNote}
            </p>
          </div>

          {/* Washi tape divider (rose dots) */}
          <div style={{ margin: '14px 0' }}>
            <WashiTape color="#E890C0" pattern="dots" height={14} />
          </div>

          {/* ── Contact ────────────────────────────────────── */}
          <div style={{ position: 'relative' }}>
            <h2 style={sectionHeader}>{c.contactTitle}</h2>
            {/* Cluster of tiny stickers near contact */}
            <div style={{ position: 'absolute', top: '-4px', right: '0', display: 'flex', gap: '4px', alignItems: 'center' }}>
              <FlowerSticker size={20} petals="#FFB8D8" center="#FFE0A0"
                
                style={{ transform: 'rotate(-6deg)' }} />
              <HeartSticker size={18} color="#D06090"
                
                style={{ transform: 'rotate(8deg)' }} />
            </div>
            <table style={{ fontFamily: SERIF, fontSize: '13px', borderSpacing: '0 4px' }}>
              <tbody>
                {[
                  { label: '📸 Instagram', href: 'https://instagram.com/inesboggione', display: '@inesboggione' },
                  { label: '💼 LinkedIn',  href: 'https://linkedin.com/in/inesboggione', display: 'Inés María Boggione' },
                  { label: '✉️ Email',     href: 'mailto:iboggione7@gmail.com', display: 'iboggione7@gmail.com' },
                  { label: '📱 Phone',     href: 'tel:+5493885097886', display: '+54 9 3885 097886' },
                  { label: '🌐 Portfolio', href: '#', display: 'www.inesboggione.com.ar' },
                ].map(({ label, href, display }) => (
                  <tr key={label}>
                    <td style={{ paddingRight: '12px', color: '#600040', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{label}</td>
                    <td>
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: '#0000CC', textDecoration: 'underline', fontFamily: SERIF, fontSize: '13px' }}
                      >
                        {display}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ── Footer ─────────────────────────────────────── */}
          <div style={{ margin: '20px 0 0' }}>
            <WashiTape color="#C898E8" pattern="stars" height={14} />
          </div>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            marginTop: '8px',
          }}>
            <span style={{ fontFamily: F, fontSize: '10px', color: '#808080' }}>
              👁 {c.visitors} <span style={{ fontFamily: 'Courier New, monospace', color: '#9040B0', fontWeight: 'bold' }}>001&thinsp;337</span>
            </span>
            <span style={{ fontFamily: F, fontSize: '10px', color: '#808080', fontStyle: 'italic' }}>
              {c.lastUpdated}
            </span>
          </div>

          {/* Best viewed banner */}
          <div style={{ textAlign: 'center', marginTop: '12px' }}>
            <span style={{
              fontFamily: F,
              fontSize: '9px',
              color: '#AAAAAA',
              border: '1px solid #D0D0D0',
              padding: '2px 6px',
              display: 'inline-block',
              letterSpacing: '0.5px',
            }}>
              Best viewed in Internet Explorer 4.0 · 800×600 resolution
            </span>
          </div>

        </div>
      </div>
      )}
    </div>
  );
}
