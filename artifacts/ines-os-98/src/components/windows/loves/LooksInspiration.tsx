import { useState, useRef, useEffect } from 'react';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

interface Look {
  img: string;
  nameEs: string;
  nameEn: string;
  detailEs?: string;
  detailEn?: string;
  objectPosition?: string;
}

/**
 * HOW TO ADD A NEW LOOK
 * ---------------------
 * 1. Drop the image into `public/looks/` using kebab-case:
 *      {person-name}-{event-or-context}.jpg   e.g. zendaya-met-gala-2025.jpg
 * 2. Append one entry to the LOOKS array below (newest last).
 *    img  → '/looks/<filename>'   (path relative to public/)
 *    nameEs / nameEn  → display name in Spanish / English
 *    detailEs / detailEn → optional caption: "Event · Brand · Year"
 * 3. Save — the board hot-reloads. New entries appear at the end of the grid;
 *    drag them into position to reorder.
 * See public/looks/README.md for the full convention.
 */
const LOOKS: Look[] = [
  {
    img: '/looks/kendall-kylie-met-gala-2019.jpg',
    nameEs: 'Kylie Jenner & Kendall Jenner',
    nameEn: 'Kylie Jenner & Kendall Jenner',
    detailEs: 'Met Gala 2019',
    detailEn: 'Met Gala 2019',
  },
  {
    img: '/looks/lana-del-rey-met-gala-2024.jpg',
    nameEs: 'Lana Del Rey',
    nameEn: 'Lana Del Rey',
    detailEs: 'Met Gala 2024 · Alexander McQueen',
    detailEn: 'Met Gala 2024 · Alexander McQueen',
  },
  {
    img: '/looks/olivia-rodrigo-met-gala-2022.jpg',
    nameEs: 'Olivia Rodrigo',
    nameEn: 'Olivia Rodrigo',
    detailEs: 'Met Gala 2022',
    detailEn: 'Met Gala 2022',
  },
  {
    img: '/looks/gigi-hadid-met-gala-2022.jpg',
    nameEs: 'Gigi Hadid',
    nameEn: 'Gigi Hadid',
    detailEs: 'Met Gala 2022 · Versace',
    detailEn: 'Met Gala 2022 · Versace',
  },
  {
    img: '/looks/karlie-kloss-met-gala-2024.jpg',
    nameEs: 'Karlie Kloss',
    nameEn: 'Karlie Kloss',
    detailEs: 'Met Gala 2024',
    detailEn: 'Met Gala 2024',
  },
  {
    img: '/looks/ariana-grande-givenchy-couture.jpg',
    nameEs: 'Ariana Grande',
    nameEn: 'Ariana Grande',
    detailEs: 'Givenchy Couture',
    detailEn: 'Givenchy Couture',
  },
  {
    img: '/looks/ariana-grande-met-gala-performance-2024.jpg',
    nameEs: 'Ariana Grande',
    nameEn: 'Ariana Grande',
    detailEs: 'Met Gala Actuación · Maison Margiela Artisanal by John Galliano · 2024',
    detailEn: 'Met Gala Performance · Maison Margiela Artisanal by John Galliano · 2024',
  },
  {
    img: '/looks/ariana-grande-oscars-2024.jpg',
    nameEs: 'Ariana Grande',
    nameEn: 'Ariana Grande',
    detailEs: 'Oscars 2024',
    detailEn: 'Oscars 2024',
  },
  {
    img: '/looks/kim-kardashian-met-gala-2019.jpg',
    nameEs: 'Kim Kardashian',
    nameEn: 'Kim Kardashian',
    detailEs: 'Met Gala 2019 · Thierry Mugler',
    detailEn: 'Met Gala 2019 · Thierry Mugler',
  },
  {
    img: '/looks/natalie-portman-golden-globes-2025.jpg',
    nameEs: 'Natalie Portman',
    nameEn: 'Natalie Portman',
    detailEs: 'Golden Globes 2025 · Dior',
    detailEn: 'Golden Globes 2025 · Dior',
  },
  {
    img: '/looks/lady-gaga-met-gala-2019.jpg',
    nameEs: 'Lady Gaga',
    nameEn: 'Lady Gaga',
    detailEs: 'Met Gala 2019',
    detailEn: 'Met Gala 2019',
  },
  {
    img: '/looks/harry-styles-grammys.jpg',
    nameEs: 'Harry Styles',
    nameEn: 'Harry Styles',
    detailEs: 'Grammy Awards',
    detailEn: 'Grammy Awards',
  },
  {
    img: '/looks/harry-styles-love-on-tour.jpg',
    nameEs: 'Harry Styles',
    nameEn: 'Harry Styles',
    detailEs: 'Love On Tour',
    detailEn: 'Love On Tour',
  },
  {
    img: '/looks/jhope-lollapalooza-2022.jpg',
    nameEs: 'J-Hope',
    nameEn: 'J-Hope',
    detailEs: 'Lollapalooza 2022',
    detailEn: 'Lollapalooza 2022',
  },
  {
    img: '/looks/jhope-hope-on-the-stage.jpg',
    nameEs: 'J-Hope',
    nameEn: 'J-Hope',
    detailEs: 'Hope On The Stage Final · Goyang',
    detailEn: 'Hope On The Stage Final · Goyang',
  },
  {
    img: '/looks/jhope-chicken-noodle-soup.jpg',
    nameEs: 'J-Hope',
    nameEn: 'J-Hope',
    detailEs: 'Chicken Noodle Soup',
    detailEn: 'Chicken Noodle Soup',
  },
  {
    img: '/looks/jhope-proof-era.jpg',
    nameEs: 'J-Hope',
    nameEn: 'J-Hope',
    detailEs: 'Proof Era',
    detailEn: 'Proof Era',
  },
  {
    img: '/looks/ariana-grande-wicked-atelier-versace.jpg',
    nameEs: 'Ariana Grande',
    nameEn: 'Ariana Grande',
    detailEs: 'Wicked Editorial · Atelier Versace · 2024',
    detailEn: 'Wicked Editorial · Atelier Versace · 2024',
  },
  {
    img: '/looks/sabine-getty-met-gala-2026.jpg',
    nameEs: 'Sabine Getty',
    nameEn: 'Sabine Getty',
    detailEs: 'Met Gala 2026 · Ashi Studio',
    detailEn: 'Met Gala 2026 · Ashi Studio',
  },
  {
    img: '/looks/zendaya-critics-choice-2020.jpg',
    nameEs: 'Zendaya',
    nameEn: 'Zendaya',
    detailEs: `Critics' Choice Awards · Tom Ford · 2020`,
    detailEn: `Critics' Choice Awards · Tom Ford · 2020`,
  },
  {
    img: '/looks/miss-sohee-hc-ss24.jpg',
    nameEs: 'Miss Sohee',
    nameEn: 'Miss Sohee',
    detailEs: 'Haute Couture SS24',
    detailEn: 'Haute Couture SS24',
  },
  {
    img: '/looks/miss-sohee-hc-ss24-2.jpg',
    nameEs: 'Miss Sohee',
    nameEn: 'Miss Sohee',
    detailEs: 'Haute Couture Primavera/Verano 2024',
    detailEn: 'Haute Couture Spring/Summer 2024',
  },
  {
    img: '/looks/miss-sohee-hc-ss24-3.jpg',
    nameEs: 'Miss Sohee',
    nameEn: 'Miss Sohee',
    detailEs: 'Haute Couture Primavera/Verano 2024',
    detailEn: 'Haute Couture Spring/Summer 2024',
  },
  {
    img: '/looks/zara-larsson-vmas-2025.jpg',
    nameEs: 'Zara Larsson',
    nameEn: 'Zara Larsson',
    detailEs: 'MTV VMAs 2025 · Custom Sorcha O\'Raghallaigh',
    detailEn: 'MTV VMAs 2025 · Custom Sorcha O\'Raghallaigh',
  },
  {
    img: '/looks/vivienne-westwood-ss23.jpg',
    nameEs: 'Vivienne Westwood',
    nameEn: 'Vivienne Westwood',
    detailEs: 'Primavera 2023 Ready-to-Wear',
    detailEn: 'Spring 2023 Ready-to-Wear',
  },
  {
    img: '/looks/valentino-fall-2022.jpg',
    nameEs: 'Valentino',
    nameEn: 'Valentino',
    detailEs: 'Otoño 2022 Ready-to-Wear',
    detailEn: 'Fall 2022 Ready-to-Wear',
  },
  {
    img: '/looks/versace-ss23-a.jpg',
    nameEs: 'Versace',
    nameEn: 'Versace',
    detailEs: 'Primavera/Verano 2023 Ready-to-Wear',
    detailEn: 'Spring/Summer 2023 Ready-to-Wear',
  },
  {
    img: '/looks/versace-fw21.jpg',
    nameEs: 'Versace',
    nameEn: 'Versace',
    detailEs: 'Otoño/Invierno 2021 Ready-to-Wear',
    detailEn: 'Fall/Winter 2021 Ready-to-Wear',
  },
  {
    img: '/looks/versace-prefall-2022.jpg',
    nameEs: 'Versace',
    nameEn: 'Versace',
    detailEs: 'Pre-Otoño 2022',
    detailEn: 'Pre-Fall 2022',
  },
  {
    img: '/looks/versace-ss22.jpg',
    nameEs: 'Versace',
    nameEn: 'Versace',
    detailEs: 'Primavera/Verano 2022 Ready-to-Wear',
    detailEn: 'Spring/Summer 2022 Ready-to-Wear',
  },
  {
    img: '/looks/versace-fw22.jpg',
    nameEs: 'Versace',
    nameEn: 'Versace',
    detailEs: 'Otoño/Invierno 2022 Ready-to-Wear',
    detailEn: 'Fall/Winter 2022 Ready-to-Wear',
  },
  {
    img: '/looks/valentino-fall-2023-couture.jpg',
    nameEs: 'Valentino',
    nameEn: 'Valentino',
    detailEs: 'Otoño 2023 Couture',
    detailEn: 'Fall 2023 Couture',
    objectPosition: 'center',
  },
  {
    img: '/looks/loewe-spring-2024-menswear.jpg',
    nameEs: 'Loewe',
    nameEn: 'Loewe',
    detailEs: 'Primavera 2024 Menswear',
    detailEn: 'Spring 2024 Menswear',
  },
];

// ── ORDER PERSISTENCE ─────────────────────────────────────────────────────────
// Order is stored as an array of img paths, not indices.
// This means new items added to LOOKS always appear at the end without
// breaking any previously saved order.

const ORDER_KEY = 'looks-order-v1';

function looksByImg(): Map<string, Look> {
  return new Map(LOOKS.map(l => [l.img, l]));
}

function loadOrderedLooks(): Look[] {
  const byImg = looksByImg();
  try {
    const raw = localStorage.getItem(ORDER_KEY);
    if (raw) {
      const stored: string[] = JSON.parse(raw);
      if (Array.isArray(stored)) {
        // Keep stored items that still exist in LOOKS
        const ordered = stored.flatMap(img => {
          const l = byImg.get(img);
          return l ? [l] : [];
        });
        // Append any new items not yet in stored order
        const storedSet = new Set(stored);
        const newItems = LOOKS.filter(l => !storedSet.has(l.img));
        return [...ordered, ...newItems];
      }
    }
  } catch {
    // ignore parse errors
  }
  return [...LOOKS];
}

function saveOrder(looks: Look[]) {
  try {
    localStorage.setItem(ORDER_KEY, JSON.stringify(looks.map(l => l.img)));
  } catch {
    // ignore storage errors (private mode, quota exceeded)
  }
}

// ── HELPERS ───────────────────────────────────────────────────────────────────

function navBtnStyle(disabled: boolean): React.CSSProperties {
  return {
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
  };
}

// ── COMPONENT ─────────────────────────────────────────────────────────────────

export function LooksInspiration({ isEs, onBack }: { isEs: boolean; onBack?: () => void }) {
  // Ordered list of looks — drives both the grid and the viewer
  const [orderedLooks, setOrderedLooks] = useState<Look[]>(() => loadOrderedLooks());

  // Viewer: index into orderedLooks (null = grid view)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // Drag state
  const dragSrcPos = useRef<number | null>(null);
  const [dragOverPos, setDragOverPos] = useState<number | null>(null);

  // Hover state for caption overlay
  const [hoveredPos, setHoveredPos] = useState<number | null>(null);

  // Touch detection (same pattern as Travel / Cats)
  const [isTouch, setIsTouch] = useState(false);
  useEffect(() => {
    setIsTouch(window.matchMedia('(hover: none)').matches);
  }, []);

  // Track whether we actually moved during a drag to suppress the click
  const didDragRef = useRef(false);

  /* ── DRAG HANDLERS ── */
  function handleDragStart(pos: number, e: React.DragEvent) {
    dragSrcPos.current = pos;
    didDragRef.current = false;
    e.dataTransfer.effectAllowed = 'move';
    // Transparent drag image so the grid item itself acts as the ghost
    e.dataTransfer.setDragImage(e.currentTarget as HTMLElement, 0, 0);
  }

  function handleDragOver(pos: number, e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (pos !== dragSrcPos.current) {
      didDragRef.current = true;
      setDragOverPos(pos);
    }
  }

  function handleDrop(pos: number, e: React.DragEvent) {
    e.preventDefault();
    const src = dragSrcPos.current;
    if (src === null || src === pos) return;

    setOrderedLooks(prev => {
      const next = [...prev];
      const [moved] = next.splice(src, 1);
      next.splice(pos, 0, moved);
      saveOrder(next);
      return next;
    });

    // If viewer is open, keep it pointing at the same look after reorder
    if (viewerIndex !== null) {
      setViewerIndex(vi => {
        if (vi === null) return null;
        // Compute new position of the look that was at vi before the move
        if (vi === src) return pos;
        if (src < pos) {
          if (vi > src && vi <= pos) return vi - 1;
        } else {
          if (vi >= pos && vi < src) return vi + 1;
        }
        return vi;
      });
    }
  }

  function handleDragEnd() {
    dragSrcPos.current = null;
    setDragOverPos(null);
    // Reset didDrag after a tick so the click handler sees it
    setTimeout(() => { didDragRef.current = false; }, 0);
  }

  function handleCardClick(pos: number) {
    if (didDragRef.current) return;
    setViewerIndex(pos);
  }

  /* ── IMAGE VIEWER ── */
  if (viewerIndex !== null) {
    const look = orderedLooks[viewerIndex];
    const hasPrev = viewerIndex > 0;
    const hasNext = viewerIndex < orderedLooks.length - 1;
    const name = isEs ? look.nameEs : look.nameEn;
    const detail = isEs ? look.detailEs : look.detailEn;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', userSelect: 'none', height: '100%' }}>
        {/* Viewer title bar */}
        <div style={{
          background: 'linear-gradient(to right, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          flexShrink: 0,
        }}>
          <span>🖼️ {name}{detail ? ` — ${detail}` : ''}</span>
          <button
            onClick={() => setViewerIndex(null)}
            style={{
              background: '#D4D0C8', border: '2px outset #FFF',
              fontFamily: F, fontSize: '10px', cursor: 'pointer', padding: '1px 5px', lineHeight: 1,
            }}
          >✕</button>
        </div>

        {/* Image */}
        <div style={{
          background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center',
          flex: 1, minHeight: '260px', maxHeight: '340px', overflow: 'hidden',
        }}>
          <img
            src={look.img}
            alt={name}
            style={{ maxWidth: '100%', maxHeight: '340px', objectFit: 'contain', display: 'block' }}
          />
        </div>

        {/* Caption + nav */}
        <div style={{
          background: '#D4D0C8', borderTop: '2px solid #808080', flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '5px 10px', gap: '8px',
        }}>
          <button onClick={() => hasPrev && setViewerIndex(viewerIndex - 1)} disabled={!hasPrev} style={navBtnStyle(!hasPrev)}>
            {isEs ? '◄ Anterior' : '◄ Previous'}
          </button>
          <div style={{ textAlign: 'center', flex: 1 }}>
            <div style={{ fontFamily: F, fontSize: '11px', fontWeight: 'bold', color: '#000' }}>{name}</div>
            {detail && <div style={{ fontFamily: F, fontSize: '10px', color: '#555' }}>{detail}</div>}
            <div style={{ fontFamily: F, fontSize: '10px', color: '#888', marginTop: '1px' }}>
              {viewerIndex + 1} / {orderedLooks.length}
            </div>
          </div>
          <button onClick={() => hasNext && setViewerIndex(viewerIndex + 1)} disabled={!hasNext} style={navBtnStyle(!hasNext)}>
            {isEs ? 'Siguiente ►' : 'Next ►'}
          </button>
        </div>

        <div style={{ background: '#D4D0C8', padding: '3px 10px', borderTop: '1px solid #A0A0A0', flexShrink: 0 }}>
          <button
            onClick={() => setViewerIndex(null)}
            style={{ fontFamily: F, fontSize: '10px', background: 'none', border: 'none', cursor: 'pointer', color: '#000080', textDecoration: 'underline', padding: 0 }}
          >{isEs ? 'Cerrar' : 'Close'}</button>
        </div>
      </div>
    );
  }

  /* ── INSPIRATION BOARD ── */
  return (
    <div style={{ padding: '10px 14px 18px' }}>
      {onBack && (
        <button onClick={onBack} style={{
          fontFamily: F, fontSize: '10px', background: 'none', border: 'none',
          cursor: 'pointer', color: '#000080', textDecoration: 'underline',
          padding: '0 0 10px', display: 'block',
        }}>{isEs ? '← Volver' : '← Back'}</button>
      )}
      {/* Minimal intro */}
      <p style={{
        fontFamily: SERIF, fontSize: '11px', fontStyle: 'italic',
        color: '#888', margin: '0 0 14px', textAlign: 'center', letterSpacing: '0.03em',
      }}>
        — {isEs
          ? 'referencias que dan forma a mi lenguaje visual'
          : 'references that shape my visual language'} —
      </p>

      {/* Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '12px',
      }}>
        {orderedLooks.map((look, pos) => {
          const name = isEs ? look.nameEs : look.nameEn;
          const detail = isEs ? look.detailEs : look.detailEn;
          const isDragSrc = dragSrcPos.current === pos;
          const isDropTarget = dragOverPos === pos && dragSrcPos.current !== pos;

          return (
            <div
              key={look.img}
              draggable
              onDragStart={e => handleDragStart(pos, e)}
              onDragOver={e => handleDragOver(pos, e)}
              onDrop={e => handleDrop(pos, e)}
              onDragEnd={handleDragEnd}
              onClick={() => handleCardClick(pos)}
              title={`${name}${detail ? ` — ${detail}` : ''}`}
              style={{
                cursor: isDragSrc ? 'grabbing' : 'grab',
                userSelect: 'none',
                opacity: isDragSrc ? 0.45 : 1,
                transform: isDropTarget ? 'scale(1.03)' : 'none',
                transition: 'opacity 0.1s, transform 0.1s',
                outline: isDropTarget ? '2px dashed #000080' : 'none',
                outlineOffset: '2px',
              }}
            >
              {/* Image frame */}
              <div style={{
                aspectRatio: '3/4',
                border: '2px solid',
                borderColor: isDropTarget
                  ? '#000080 #C0C0C0 #C0C0C0 #000080'
                  : '#FFFFFF #808080 #808080 #FFFFFF',
                overflow: 'hidden',
                background: '#1A1A1A',
                position: 'relative',
              }}
                onMouseEnter={e => {
                  if (dragSrcPos.current !== null) return;
                  setHoveredPos(pos);
                  (e.currentTarget as HTMLDivElement).style.borderColor = '#000080 #C0C0C0 #C0C0C0 #000080';
                  (e.currentTarget as HTMLDivElement).style.outline = '1px solid #000080';
                }}
                onMouseLeave={e => {
                  setHoveredPos(null);
                  (e.currentTarget as HTMLDivElement).style.borderColor = isDropTarget
                    ? '#000080 #C0C0C0 #C0C0C0 #000080'
                    : '#FFFFFF #808080 #808080 #FFFFFF';
                  (e.currentTarget as HTMLDivElement).style.outline = 'none';
                }}
              >
                <img
                  src={look.img}
                  alt={name}
                  draggable={false}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: look.objectPosition ?? 'top center',
                    display: 'block',
                    transition: 'opacity 0.15s',
                    pointerEvents: 'none',
                  }}
                  onError={e => {
                    (e.currentTarget as HTMLImageElement).style.opacity = '0.3';
                  }}
                />

                {/* Hover caption overlay — pointer devices only */}
                {!isTouch && hoveredPos === pos && (name || detail) && (
                  <div style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0,
                    background: 'rgba(0,0,0,0.6)',
                    fontFamily: F, fontSize: '10px', color: '#FFF',
                    textAlign: 'center', padding: '4px 5px',
                    pointerEvents: 'none',
                    textShadow: '0 1px 2px rgba(0,0,0,1), 0 0 6px rgba(0,0,0,0.8)',
                  }}>
                    <div style={{ fontWeight: 'bold', lineHeight: 1.3 }}>{name}</div>
                    {detail && <div style={{ fontSize: '9px', lineHeight: 1.3, opacity: 0.9 }}>{detail}</div>}
                  </div>
                )}
              </div>

              {/* Persistent caption bar — touch devices */}
              {isTouch && (name || detail) && (
                <div style={{
                  background: 'rgba(0,0,0,0.6)',
                  fontFamily: F, fontSize: '10px', color: '#FFF',
                  textAlign: 'center', padding: '3px 4px',
                  textShadow: '0 1px 2px rgba(0,0,0,1), 0 0 6px rgba(0,0,0,0.8)',
                }}>
                  <div style={{ fontWeight: 'bold', lineHeight: 1.3 }}>{name}</div>
                  {detail && <div style={{ fontSize: '9px', lineHeight: 1.3, opacity: 0.9 }}>{detail}</div>}
                </div>
              )}

              {/* Caption — pointer devices only */}
              {!isTouch && (
                <div style={{ paddingTop: '5px', paddingLeft: '1px' }}>
                  <div style={{
                    fontFamily: F, fontSize: '10px', fontWeight: 'bold',
                    color: '#1A1A1A', lineHeight: 1.3,
                  }}>{name}</div>
                  {detail && (
                    <div style={{
                      fontFamily: F, fontSize: '9px',
                      color: '#666', lineHeight: 1.3, marginTop: '1px',
                    }}>{detail}</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Reset hint — only visible when a custom order is saved */}
      {localStorage.getItem(ORDER_KEY) && (
        <div style={{ textAlign: 'center', marginTop: '18px' }}>
          <button
            onClick={() => {
              localStorage.removeItem(ORDER_KEY);
              setOrderedLooks([...LOOKS]);
            }}
            style={{
              fontFamily: F, fontSize: '9px', background: 'none', border: 'none',
              cursor: 'pointer', color: '#AAAAAA', textDecoration: 'underline', padding: 0,
            }}
          >
            {isEs ? 'restablecer orden original' : 'reset to original order'}
          </button>
        </div>
      )}
    </div>
  );
}
