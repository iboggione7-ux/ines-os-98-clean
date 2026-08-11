import { useState, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { CollectionDetail } from '@/components/windows/CollectionDetail';
import { apiToCollection, type ApiCollection } from '@/data/collections';

const F = "'MS Sans Serif', Tahoma, sans-serif";

function FolderIcon() {
  return (
    <svg width="40" height="34" viewBox="0 0 40 34" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="7" width="39" height="25" rx="1" fill="#FFD966" stroke="#C8A000" strokeWidth="1"/>
      <rect x="0" y="4" width="15" height="5" rx="1" fill="#FFD966" stroke="#C8A000" strokeWidth="1"/>
      <rect x="1" y="8" width="37" height="1" fill="#FFEE99"/>
      <rect x="0" y="30" width="39" height="2" rx="1" fill="#CC9900" opacity="0.4"/>
    </svg>
  );
}

function useCollections() {
  const [collections, setCollections] = useState<ApiCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setLoading(true);
    fetch('/api/collections', { credentials: 'include' })
      .then(r => r.ok ? r.json() : Promise.reject(r.statusText))
      .then((data: ApiCollection[]) => { setCollections(data); setLoading(false); })
      .catch(err => { setError(String(err)); setLoading(false); });
  }, [tick]);

  const refetch = () => setTick(t => t + 1);

  return { collections, loading, error, refetch };
}

export function Collections() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const [selected, setSelected] = useState<string | null>(null);
  const [viewId,   setViewId]   = useState<string | null>(null);
  const { collections, loading, error, refetch } = useCollections();

  const viewApiCollection = collections.find(c => c.id === viewId);

  // ── Inside a collection ───────────────────────────────────────────────────
  if (viewId && viewApiCollection) {
    return (
      <CollectionDetail
        collection={apiToCollection(viewApiCollection)}
        onBack={() => { setViewId(null); setSelected(viewId); }}
        onRefresh={refetch}
      />
    );
  }

  // ── Collection list ───────────────────────────────────────────────────────
  return (
    <div style={{ fontFamily: F, fontSize: 12, color: '#1A1A1A', height: '100%', display: 'flex', flexDirection: 'column' }}>

      {/* ── Address bar ──────────────────────────────────────────────────── */}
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
          {isEs ? 'Colecciones' : 'Collections'}
        </div>
      </div>

      {/* ── Icon grid ────────────────────────────────────────────────────── */}
      <div
        style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexWrap: 'wrap', gap: '24px 32px', alignContent: 'flex-start', background: '#FFFFFF' }}
        onClick={e => { if (e.target === e.currentTarget) setSelected(null); }}
      >
        {loading && (
          <div style={{ fontFamily: F, fontSize: 11, color: '#888', padding: 12 }}>
            {isEs ? 'Cargando...' : 'Loading...'}
          </div>
        )}
        {error && (
          <div style={{ fontFamily: F, fontSize: 11, color: '#CC0000', padding: 12 }}>
            {isEs ? 'Error al cargar colecciones.' : 'Failed to load collections.'}
          </div>
        )}
        {!loading && !error && collections.map(c => {
          const name  = isEs ? c.nameEs : c.nameEn;
          const isSel = selected === c.id;

          return (
            <div
              key={c.id}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 88, cursor: 'default', userSelect: 'none' }}
              onClick={() => setSelected(c.id)}
              onDoubleClick={() => setViewId(c.id)}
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
                {name}
                {c.year ? <><br /><span style={{ fontSize: 10, opacity: 0.65 }}>({c.year})</span></> : null}
              </span>
            </div>
          );
        })}
      </div>

      {/* ── Status bar ───────────────────────────────────────────────────── */}
      <div style={{
        borderTop: '1px solid #ACA899', padding: '2px 8px', fontSize: 11, color: '#444',
        flexShrink: 0, background: '#D4D0C8',
      }}>
        {selected
          ? (() => { const c = collections.find(x => x.id === selected); return c ? (isEs ? c.nameEs : c.nameEn) : ''; })()
          : `${collections.length} ${isEs ? 'objetos' : 'objects'}`
        }
      </div>
    </div>
  );
}
