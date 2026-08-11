import { useState } from 'react';
import { ARCHIVE_COLLECTIONS, type ArchiveCollection } from '@/data/archiveCollections';

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const SERIF = "'Times New Roman', Georgia, serif";

type View = 'list' | 'archive' | 'gallery';

/* ── Win98 nav button style ── */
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

/* ── Folder icon (Win98 yellow) ── */
function CollectionFolder({ collection, isEs, onClick }: {
  collection: ArchiveCollection;
  isEs: boolean;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: '8px',
        padding: '5px 8px', cursor: 'pointer',
        border: '1px solid transparent', userSelect: 'none',
      }}
      onMouseEnter={e => {
        const el = e.currentTarget as HTMLDivElement;
        el.style.background = '#000080';
        el.style.border = '1px dotted #FFF';
        el.querySelectorAll('span.lbl').forEach(s => ((s as HTMLElement).style.color = '#FFF'));
      }}
      onMouseLeave={e => {
        const el = e.currentTarget as HTMLDivElement;
        el.style.background = 'transparent';
        el.style.border = '1px solid transparent';
        el.querySelectorAll('span.lbl').forEach(s => ((s as HTMLElement).style.color = '#1A1A1A'));
      }}
    >
      {/* Win98 folder SVG */}
      <svg width="24" height="20" viewBox="0 0 40 34" style={{ flexShrink: 0 }}>
        <rect x="0" y="8" width="40" height="26" rx="1" fill="#F0C860" stroke="#C09000" strokeWidth="1.2" />
        <rect x="0" y="5" width="16" height="6" rx="1" fill="#F0C860" stroke="#C09000" strokeWidth="1.2" />
        <rect x="1" y="9" width="38" height="24" rx="1" fill="#FFE080" stroke="#C09000" strokeWidth="0.8" />
      </svg>
      <span className="lbl" style={{ fontFamily: F, fontSize: '11px', color: '#1A1A1A', flex: 1 }}>
        {collection.collectionName}
      </span>
      <span className="lbl" style={{ fontFamily: F, fontSize: '10px', color: '#777777' }}>
        {isEs ? collection.seasonEs : collection.seasonEn}
      </span>
    </div>
  );
}

/* ── Archive info page (Win98 Properties dialog style) ── */
function ArchivePage({
  collection,
  isEs,
  onBack,
  onOpenGallery,
}: {
  collection: ArchiveCollection;
  isEs: boolean;
  onBack: () => void;
  onOpenGallery: () => void;
}) {
  const rows: { labelEs: string; labelEn: string; value: string }[] = [
    { labelEs: 'Colección', labelEn: 'Collection', value: collection.collectionName },
    { labelEs: 'Diseñador', labelEn: 'Designer', value: collection.designer },
    { labelEs: 'Categoría', labelEn: 'Category', value: isEs ? collection.categoryEs : collection.categoryEn },
    { labelEs: 'Temporada', labelEn: 'Season', value: `${isEs ? collection.seasonEs : collection.seasonEn}` },
  ];

  return (
    <div style={{ padding: '12px 14px', userSelect: 'none' }}>
      {/* Back link */}
      <button
        onClick={onBack}
        style={{
          fontFamily: F, fontSize: '10px', background: 'none', border: 'none',
          cursor: 'pointer', color: '#000080', textDecoration: 'underline', padding: '0 0 10px', display: 'block',
        }}
      >
        {isEs ? '← Volver al archivo' : '← Back to archive'}
      </button>

      {/* Properties card */}
      <div style={{
        border: '2px inset #808080', background: '#F8F4EE',
        marginBottom: '12px', overflow: 'hidden',
      }}>
        {/* Card title bar */}
        <div style={{
          background: 'linear-gradient(to right, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 8px', display: 'flex', alignItems: 'center', gap: '6px',
        }}>
          <span>📋</span>
          <span>{isEs ? 'Ficha de Colección' : 'Collection Archive'}</span>
        </div>

        {/* Field rows */}
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} style={{ borderBottom: '1px solid #DDD8CC' }}>
                <td style={{
                  fontFamily: F, fontSize: '11px', fontWeight: 'bold',
                  color: '#333', padding: '7px 10px', width: '32%',
                  background: i % 2 === 0 ? '#F0EBE4' : '#F8F4EE',
                  verticalAlign: 'top', whiteSpace: 'nowrap',
                }}>
                  {isEs ? row.labelEs : row.labelEn}
                </td>
                <td style={{
                  fontFamily: SERIF, fontSize: '12px', color: '#1A1A1A',
                  padding: '7px 10px',
                  background: i % 2 === 0 ? '#F8F4EE' : '#FFFFFF',
                  verticalAlign: 'top',
                }}>
                  {row.value}
                </td>
              </tr>
            ))}

            {/* Why I love it — full-width */}
            <tr>
              <td style={{
                fontFamily: F, fontSize: '11px', fontWeight: 'bold',
                color: '#333', padding: '7px 10px',
                background: '#F0EBE4', verticalAlign: 'top', whiteSpace: 'nowrap',
              }}>
                {isEs ? 'Por qué la amo' : 'Why I love it'}
              </td>
              <td style={{
                fontFamily: SERIF, fontSize: '12px', color: '#1A1A1A',
                padding: '8px 10px', lineHeight: 1.65,
                background: '#FFFDF8',
              }}>
                {isEs ? collection.whyILoveItEs : collection.whyILoveItEn}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Open Gallery button */}
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4px' }}>
        <button
          onClick={onOpenGallery}
          style={{
            fontFamily: F, fontSize: '12px', fontWeight: 'bold',
            padding: '6px 22px',
            background: '#D4D0C8',
            border: '2px solid',
            borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
            cursor: 'pointer', color: '#000',
            display: 'flex', alignItems: 'center', gap: '6px',
          }}
          onMouseDown={e => {
            (e.currentTarget as HTMLButtonElement).style.borderColor = '#808080 #FFFFFF #FFFFFF #808080';
          }}
          onMouseUp={e => {
            (e.currentTarget as HTMLButtonElement).style.borderColor = '#FFFFFF #808080 #808080 #FFFFFF';
          }}
        >
          📂 {isEs ? 'Abrir Galería' : 'Open Gallery'}
        </button>
      </div>
    </div>
  );
}

/* ── Gallery (thumbnail grid + image viewer) ── */
function GalleryView({
  collection,
  isEs,
  onBack,
}: {
  collection: ArchiveCollection;
  isEs: boolean;
  onBack: () => void;
}) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const photos = collection.images;

  const backToGrid = isEs ? '← Volver a la galería' : '← Back to gallery';
  const prevLabel  = isEs ? '◄ Anterior' : '◄ Previous';
  const nextLabel  = isEs ? 'Siguiente ►' : 'Next ►';
  const closeLabel = isEs ? 'Cerrar' : 'Close';

  /* IMAGE VIEWER */
  if (viewerIndex !== null) {
    const src = photos[viewerIndex];
    const hasPrev = viewerIndex > 0;
    const hasNext = viewerIndex < photos.length - 1;
    const viewerTitle = isEs
      ? `Visor — ${collection.collectionName} (${viewerIndex + 1}/${photos.length})`
      : `Viewer — ${collection.collectionName} (${viewerIndex + 1}/${photos.length})`;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', userSelect: 'none' }}>
        {/* Viewer title bar */}
        <div style={{
          background: 'linear-gradient(to right, #000080, #1084D0)',
          color: '#FFF', fontFamily: F, fontSize: '11px', fontWeight: 'bold',
          padding: '3px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span>🖼️ {viewerTitle}</span>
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
          minHeight: '220px', maxHeight: '300px', overflow: 'hidden',
        }}>
          <img
            src={src}
            alt={`${collection.collectionName} look ${viewerIndex + 1}`}
            style={{ maxWidth: '100%', maxHeight: '300px', objectFit: 'contain', display: 'block' }}
          />
        </div>

        {/* Navigation */}
        <div style={{
          background: '#D4D0C8', borderTop: '2px solid #808080',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '5px 10px', gap: '8px',
        }}>
          <button
            onClick={() => hasPrev && setViewerIndex(viewerIndex - 1)}
            disabled={!hasPrev}
            style={navBtnStyle(!hasPrev)}
          >{prevLabel}</button>

          <span style={{ fontFamily: F, fontSize: '11px', color: '#333', flexShrink: 0 }}>
            {viewerIndex + 1} / {photos.length}
          </span>

          <button
            onClick={() => hasNext && setViewerIndex(viewerIndex + 1)}
            disabled={!hasNext}
            style={navBtnStyle(!hasNext)}
          >{nextLabel}</button>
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

  /* THUMBNAIL GRID */
  return (
    <div style={{ padding: '10px 12px' }}>
      <button
        onClick={onBack}
        style={{
          fontFamily: F, fontSize: '10px', background: 'none', border: 'none',
          cursor: 'pointer', color: '#000080', textDecoration: 'underline',
          padding: '0 0 8px', display: 'block',
        }}
      >{backToGrid}</button>

      <p style={{
        fontFamily: SERIF, fontSize: '11px', fontStyle: 'italic',
        color: '#505050', margin: '0 0 12px', lineHeight: 1.55,
      }}>
        {collection.collectionName}
        {' — '}
        {isEs ? collection.seasonEs : collection.seasonEn}
      </p>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gap: '10px',
      }}>
        {photos.map((src, i) => (
          <div
            key={i}
            onClick={() => setViewerIndex(i)}
            title={`Look ${i + 1} — ${isEs ? 'clic para abrir' : 'click to open'}`}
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
              width: '100%', aspectRatio: '3/4',
              border: '2px solid',
              borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
              overflow: 'hidden',
              background: '#E8D0F0',
              boxSizing: 'border-box',
            }}>
              <img
                src={src}
                alt={`Look ${i + 1}`}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
            <span style={{ fontFamily: F, fontSize: '9px', color: '#1A1A1A', textAlign: 'center' }}>
              Look {String(i + 1).padStart(2, '0')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Main export ── */
export function CollectionsArchive({ isEs, onBack }: { isEs: boolean; onBack: () => void }) {
  const [view, setView] = useState<View>('list');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const collection = ARCHIVE_COLLECTIONS.find(c => c.id === selectedId) ?? null;

  /* LIST */
  if (view === 'list') {
    return (
      <div style={{ padding: '10px 12px' }}>
        <button
          onClick={onBack}
          style={{
            fontFamily: F, fontSize: '10px', background: 'none', border: 'none',
            cursor: 'pointer', color: '#000080', textDecoration: 'underline',
            padding: '0 0 8px', display: 'block',
          }}
        >
          {isEs ? '← Volver' : '← Back'}
        </button>

        <p style={{
          fontFamily: SERIF, fontSize: '11px', fontStyle: 'italic',
          color: '#555', margin: '0 0 10px', lineHeight: 1.55,
        }}>
          — {isEs
            ? 'Colecciones a las que siempre vuelvo. Mi archivo de referencia creativa.'
            : 'Collections I always come back to. My creative reference archive.'} —
        </p>

        {/* Address bar */}
        <div style={{
          background: '#EEE8E4', border: '2px inset #808080',
          padding: '2px 6px', marginBottom: '8px',
          display: 'flex', alignItems: 'center', gap: '6px',
        }}>
          <span style={{ fontFamily: F, fontSize: '10px', color: '#555' }}>📁</span>
          <span style={{ fontFamily: F, fontSize: '10px', color: '#555' }}>
            {isEs ? 'Colecciones a las que siempre vuelvo' : 'Collections I Always Come Back To'}
          </span>
        </div>

        {/* Column headers */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr auto',
          background: '#D4D0C8', border: '1px solid #808080',
          borderBottom: 'none',
          padding: '2px 8px',
        }}>
          <span style={{ fontFamily: F, fontSize: '10px', fontWeight: 'bold', color: '#333' }}>
            {isEs ? 'Nombre' : 'Name'}
          </span>
          <span style={{ fontFamily: F, fontSize: '10px', fontWeight: 'bold', color: '#333', whiteSpace: 'nowrap' }}>
            {isEs ? 'Temporada' : 'Season'}
          </span>
        </div>

        {/* Collection rows */}
        <div style={{ border: '2px inset #808080' }}>
          {ARCHIVE_COLLECTIONS.map((col, i) => (
            <div key={col.id} style={{ borderBottom: i < ARCHIVE_COLLECTIONS.length - 1 ? '1px solid #E8E4DC' : 'none' }}>
              <CollectionFolder
                collection={col}
                isEs={isEs}
                onClick={() => {
                  setSelectedId(col.id);
                  setView('archive');
                }}
              />
            </div>
          ))}
        </div>

        <div style={{ marginTop: '8px', textAlign: 'right' }}>
          <span style={{ fontFamily: F, fontSize: '9px', color: '#999' }}>
            {ARCHIVE_COLLECTIONS.length} {isEs ? 'colecciones' : 'collections'}
          </span>
        </div>
      </div>
    );
  }

  if (!collection) return null;

  /* ARCHIVE PAGE */
  if (view === 'archive') {
    return (
      <ArchivePage
        collection={collection}
        isEs={isEs}
        onBack={() => setView('list')}
        onOpenGallery={() => setView('gallery')}
      />
    );
  }

  /* GALLERY */
  return (
    <GalleryView
      collection={collection}
      isEs={isEs}
      onBack={() => setView('archive')}
    />
  );
}
