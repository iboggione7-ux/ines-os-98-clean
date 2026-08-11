import { useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useGetCvPages, type CvPage } from '@workspace/api-client-react';

// ── Static fallback pages per language ────────────────────────────────────────
// Used when no pages have been uploaded via the admin interface yet.
const FALLBACK_PAGES: Record<'es' | 'en', string[]> = {
  es: ['/cv-pages/es/page-1.jpg'],
  en: ['/cv-pages/en/page-1.jpg'],
};

export function CV() {
  const { lang } = useLanguage();
  const { data: allPages } = useGetCvPages();
  const [errorCount, setErrorCount] = useState(0);
  const [settledCount, setSettledCount] = useState(0);

  // Filter to pages for the current language, sorted by pageIndex
  const uploadedPages = (allPages ?? [])
    .filter((p: CvPage) => p.lang === lang)
    .sort((a: CvPage, b: CvPage) => a.pageIndex - b.pageIndex)
    .map((p: CvPage) => p.src);

  const pages =
    uploadedPages.length > 0
      ? uploadedPages
      : (FALLBACK_PAGES[lang as 'es' | 'en'] ?? FALLBACK_PAGES.es);

  // If every image in the resolved list has failed to load, show an empty state
  // instead of broken images. This covers the case where static fallback files
  // have been removed and no upload exists yet.
  const allBroken = pages.length > 0 && settledCount === pages.length && errorCount === pages.length;
  const isEmpty = pages.length === 0 || allBroken;

  const handleLoad = () => setSettledCount(n => n + 1);
  const handleError = () => {
    setErrorCount(n => n + 1);
    setSettledCount(n => n + 1);
  };

  return (
    <div style={{
      height: '100%',
      overflowY: 'auto',
      background: '#808080',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '20px 16px',
      gap: '20px',
      boxSizing: 'border-box',
    }}>
      {isEmpty ? (
        <div style={{
          marginTop: '40px',
          background: '#fff',
          border: '1px solid #505050',
          boxShadow: '0 4px 18px rgba(0,0,0,0.55)',
          padding: '40px 32px',
          maxWidth: '480px',
          width: '100%',
          textAlign: 'center',
          fontFamily: 'serif',
          color: '#444',
          lineHeight: 1.7,
        }}>
          <p style={{ marginBottom: '1em' }}>
            El currículum aún no está disponible.
          </p>
          <p>
            The CV is not available yet.
          </p>
        </div>
      ) : (
        pages.map((src, i) => (
          <img
            key={`${lang}-${i}`}
            src={src}
            alt={lang === 'es' ? `Currículum — página ${i + 1}` : `CV — page ${i + 1}`}
            onLoad={handleLoad}
            onError={handleError}
            style={{
              display: 'block',
              width: '100%',
              maxWidth: '680px',
              height: 'auto',
              background: '#fff',
              boxShadow: '0 4px 18px rgba(0,0,0,0.55)',
              border: '1px solid #505050',
            }}
          />
        ))
      )}
    </div>
  );
}
