import { useState, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';

const F = "'MS Sans Serif', Tahoma, sans-serif";

const CERTS = [
  {
    src: '/certifications/cert-medicare-1.png',
    labelEn: 'Combating Medicare Parts C & D Fraud, Waste & Abuse',
    labelEs: 'Combatiendo el Fraude, Despilfarro y Abuso en Medicare Partes C y D',
  },
  {
    src: '/certifications/cert-medical-1.png',
    labelEn: 'Medical Terminology',
    labelEs: 'Terminología Médica',
  },
  {
    src: '/certifications/cert-remote-1.png',
    labelEn: 'Remote Healthcare Certified',
    labelEs: 'Certificación en Atención Médica Remota',
  },
];

function Lightbox({ cert, onClose }: { cert: typeof CERTS[0]; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', zIndex: 9999, cursor: 'zoom-out',
    }}>
      <div style={{
        background: 'linear-gradient(to right, #000080, #1084D0)',
        color: '#FFF', fontFamily: F, fontSize: 11, fontWeight: 'bold',
        padding: '3px 8px', width: '80vw', maxWidth: 900, boxSizing: 'border-box',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }} onClick={e => e.stopPropagation()}>
        <span>🖼️ {cert.labelEn}</span>
        <button onClick={onClose} style={{
          background: '#D4D0C8', border: '2px outset #FFF',
          fontFamily: F, fontSize: 10, cursor: 'pointer', padding: '1px 5px',
        }}>✕</button>
      </div>
      <img
        src={cert.src} alt=""
        onClick={e => e.stopPropagation()}
        style={{ maxHeight: '85vh', maxWidth: '80vw', display: 'block', border: '2px solid #808080' }}
      />
    </div>
  );
}

export function TranslationHub() {
  const { lang } = useLanguage();
  const isEs = lang === 'es';
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '20px', boxSizing: 'border-box', background: '#FFF', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px' }}>
      {CERTS.map((cert, i) => (
        <CertCard key={i} cert={cert} isEs={isEs} onClick={() => setOpen(i)} />
      ))}
      {open !== null && (
        <Lightbox cert={CERTS[open]} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}

function CertCard({ cert, isEs, onClick }: { cert: typeof CERTS[0]; isEs: boolean; onClick: () => void }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div style={{ width: '100%', maxWidth: 700, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        title={isEs ? 'Clic para ampliar' : 'Click to enlarge'}
        style={{
          cursor: 'zoom-in', width: '100%',
          border: '2px solid',
          borderColor: hovered ? '#000080 #DFDFDF #DFDFDF #000080' : '#FFFFFF #808080 #808080 #FFFFFF',
          background: '#C0C0C0', padding: '3px',
          boxShadow: '2px 2px 6px rgba(0,0,0,0.25)',
        }}
      >
        <img
          src={cert.src} alt=""
          loading="lazy"
          style={{ width: '100%', display: 'block', border: '1px solid #808080' }}
        />
      </div>
      <div style={{ marginTop: 6, fontFamily: F, fontSize: 10, color: '#888', fontStyle: 'italic' }}>
        {isEs ? 'Clic para ampliar' : 'Click to enlarge'}
      </div>
    </div>
  );
}
