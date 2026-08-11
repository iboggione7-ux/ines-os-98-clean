import { useState, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';

const F    = "'MS Sans Serif', Tahoma, sans-serif";
const HAND = "'Comic Sans MS', 'Segoe Print', cursive, sans-serif";

type Status = 'wip' | 'abandoned' | 'never-finished' | 'prototype';

interface UnfinishedProject {
  id:      string;
  emoji:   string;
  nameEn:  string;
  nameEs:  string;
  status:  Status;
}

const PROJECTS: UnfinishedProject[] = [
  { id: 'butterfly', emoji: '🦋', nameEn: 'Blue Butterfly Top',            nameEs: 'Top Mariposa Azul',              status: 'wip' },
  { id: 'knit',      emoji: '🧶', nameEn: 'Knitted Sweater',               nameEs: 'Sweater de Punto',               status: 'prototype' },
  { id: 'denim',     emoji: '🩳', nameEn: 'Denim Shorts Prototype',        nameEs: 'Prototipo Shorts de Denim',      status: 'prototype' },
  { id: 'jhope',     emoji: '💜', nameEn: 'Extra J-Hope Garment',          nameEs: 'Prenda extra J-Hope',            status: 'never-finished' },
  { id: 'tango',     emoji: '🎸', nameEn: 'Extra Tango Garment',           nameEs: 'Prenda extra Tango',             status: 'abandoned' },
];

const STATUS_LABEL: Record<Status, { en: string; es: string; color: string }> = {
  'wip':            { en: 'Work in Progress', es: 'En progreso',      color: '#4A90D9' },
  'abandoned':      { en: 'Abandoned',         es: 'Abandonado',       color: '#B05050' },
  'never-finished': { en: 'Never Finished',    es: 'Nunca terminado',  color: '#888' },
  'prototype':      { en: 'Prototype',         es: 'Prototipo',        color: '#7A5DA0' },
};

export function RecycleBin() {
  const { lang } = useLanguage();
  const isEs  = lang === 'es';
  const [open, setOpen] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState<string | null>(null);

  useEffect(() => {
    if (!zoomed) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoomed(null); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [zoomed]);

  const note = isEs
    ? 'Las ideas nunca se borran del todo. Solo esperan el momento justo.'
    : 'Ideas are never really deleted. They\'re just waiting for the right moment.';

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '20px 22px', boxSizing: 'border-box', background: '#FFF' }}>

      {/* Top note */}
      <div style={{
        background: '#FFF8F0',
        border: '1px dashed #D4A080',
        borderRadius: 2,
        padding: '8px 14px',
        marginBottom: 20,
        fontFamily: HAND, fontSize: 11, fontStyle: 'italic',
        color: '#8B5C3E', textAlign: 'center', lineHeight: 1.5,
      }}>
        ✦ {note} ✦
      </div>

      {/* Project list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
        {PROJECTS.map((proj, i) => {
          const isOpen  = open === proj.id;
          const label   = STATUS_LABEL[proj.status];
          const name    = isEs ? proj.nameEs : proj.nameEn;
          const statusTx = isEs ? label.es : label.en;

          return (
            <div key={proj.id}>
              {/* File row */}
              <div
                onClick={() => setOpen(isOpen ? null : proj.id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 10px',
                  cursor: 'pointer',
                  background: isOpen ? '#EEE8F8' : i % 2 === 0 ? '#FAFAFA' : '#FFF',
                  borderBottom: '1px solid #E8E0E8',
                  borderLeft: isOpen ? '3px solid #7A5DA0' : '3px solid transparent',
                  transition: 'background 0.1s',
                }}
              >
                {/* Crumpled doc icon */}
                <span style={{ fontSize: 18, flexShrink: 0 }}>
                  {isOpen ? '📂' : '📄'}
                </span>

                {/* Filename */}
                <span style={{
                  fontFamily: "'Courier New', monospace", fontSize: 11,
                  color: '#333', flex: 1, textDecoration: 'line-through',
                  textDecorationColor: '#CCC', textDecorationThickness: 1,
                }}>
                  {proj.emoji} {name.toLowerCase().replace(/ /g, '_')}.psd
                </span>

                {/* Status badge */}
                <span style={{
                  fontFamily: F, fontSize: 9, padding: '2px 6px',
                  background: label.color + '22',
                  color: label.color,
                  border: `1px solid ${label.color}55`,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}>
                  {statusTx}
                </span>
              </div>

              {/* Expanded view */}
              {isOpen && (
                <div style={{ padding: '16px 20px 20px', background: '#F8F4FF', borderBottom: '1px solid #D4C8E8' }}>
                  {proj.id === 'jhope' ? (
                    /* J-Hope: row of 3 design images */
                    <>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                        {[
                          '/unfinished/jhope-garment.jpg',
                          '/unfinished/jhope-garment-2.jpg',
                          '/unfinished/jhope-garment-3.jpg',
                        ].map((src, idx) => (
                          <div key={idx} onClick={() => setZoomed(`jhope-${idx}`)} style={{
                            flex: 1, height: 110, overflow: 'hidden', cursor: 'zoom-in',
                            border: '1px dashed #B090D0', background: '#EDE8F4',
                          }}>
                            <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                          </div>
                        ))}
                      </div>
                      <div style={{ fontFamily: HAND, fontSize: 13, color: '#3A2550', marginBottom: 4 }}>{proj.emoji} {name}</div>
                      <div style={{ display: 'inline-block', fontFamily: F, fontSize: 9, padding: '2px 7px', background: label.color + '22', color: label.color, border: `1px solid ${label.color}55`, marginBottom: 6 }}>{statusTx}</div>
                      <div style={{ fontFamily: HAND, fontSize: 10, color: '#887098', fontStyle: 'italic', lineHeight: 1.5 }}>
                        {isEs ? 'Sin documentar. Guardada en algún cajón de la memoria.' : 'Undocumented. Stored somewhere in the back of a drawer.'}
                      </div>
                    </>
                  ) : (
                    /* All other projects: single thumbnail + text */
                    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                      <div style={{ width: 80, height: 110, flexShrink: 0, background: '#EDE8F4', border: '1px dashed #B090D0', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>
                        {proj.id === 'butterfly' ? (
                          <img src="/unfinished/butterfly-top.jpg" alt="" onClick={() => setZoomed('butterfly')}
                            style={{ width: '100%', height: '100%', display: 'block', cursor: 'zoom-in', objectFit: 'cover', objectPosition: 'center 35%', transform: 'scale(1.5)', transformOrigin: 'center 40%' }} />
                        ) : proj.emoji}
                      </div>
                      <div>
                        <div style={{ fontFamily: HAND, fontSize: 13, color: '#3A2550', marginBottom: 6 }}>{proj.emoji} {name}</div>
                        <div style={{ display: 'inline-block', fontFamily: F, fontSize: 9, padding: '2px 7px', background: label.color + '22', color: label.color, border: `1px solid ${label.color}55`, marginBottom: 8 }}>{statusTx}</div>
                        <div style={{ fontFamily: HAND, fontSize: 10, color: '#887098', fontStyle: 'italic', lineHeight: 1.5 }}>
                          {isEs ? 'Sin documentar. Guardada en algún cajón de la memoria.' : 'Undocumented. Stored somewhere in the back of a drawer.'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom note */}
      <div style={{
        marginTop: 24, textAlign: 'center',
        fontFamily: HAND, fontSize: 10, color: '#C0A0C0', fontStyle: 'italic',
      }}>
        {isEs ? 'Algunas ideas solo necesitan tiempo ✦' : 'Some ideas just need time ✦'}
      </div>

      {/* Lightbox */}
      {zoomed && (() => {
        const isBfly = zoomed === 'butterfly';
        const title = isBfly
          ? (isEs ? '🦋 Top Mariposa Azul' : '🦋 Blue Butterfly Top')
          : (isEs ? '💜 Prenda extra J-Hope' : '💜 Extra J-Hope Garment');
        const src = isBfly ? '/unfinished/butterfly-top.jpg' : '/unfinished/jhope-garment.jpg';
        return (
          <div onClick={() => setZoomed(null)} style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)',
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', zIndex: 9999, cursor: 'zoom-out',
          }}>
            <div style={{
              background: 'linear-gradient(to right,#000080,#1084D0)',
              color: '#FFF', fontFamily: F, fontSize: 11, fontWeight: 'bold',
              padding: '3px 8px', width: '80vw', maxWidth: 700, boxSizing: 'border-box',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }} onClick={e => e.stopPropagation()}>
              <span>{title}</span>
              <button onClick={() => setZoomed(null)} style={{
                background: '#D4D0C8', border: '2px outset #FFF',
                fontFamily: F, fontSize: 10, cursor: 'pointer', padding: '1px 5px',
              }}>✕</button>
            </div>
            <img src={src} alt="" onClick={e => e.stopPropagation()}
              style={{ maxHeight: '85vh', maxWidth: '80vw', display: 'block', border: '2px solid #808080' }} />
          </div>
        );
      })()}
    </div>
  );
}
