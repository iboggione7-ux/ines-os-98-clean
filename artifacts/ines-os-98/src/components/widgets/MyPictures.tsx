import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const images = [
  'https://picsum.photos/seed/mypic1/560/400',
  'https://picsum.photos/seed/mypic2/560/400',
  'https://picsum.photos/seed/mypic3/560/400',
  'https://picsum.photos/seed/mypic4/560/400',
];

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

// Pure content component — title bar / chrome provided by the Window wrapper
export function MyPictures() {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentIndex(prev => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const prev = () => setCurrentIndex(i => (i === 0 ? images.length - 1 : i - 1));
  const next = () => setCurrentIndex(i => (i + 1) % images.length);

  const navBtn: React.CSSProperties = {
    position: 'absolute', top: '50%', transform: 'translateY(-50%)',
    width: '22px', height: '22px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#E8D0F8', cursor: 'default',
    borderTop: '2px solid #FFFFFF', borderLeft: '2px solid #FFFFFF',
    borderRight: '2px solid #7A5A9A', borderBottom: '2px solid #7A5A9A',
    fontFamily: F, fontSize: '12px', fontWeight: 'bold', color: '#5040A0',
  };

  return (
    <div style={{ padding: '10px', backgroundColor: '#EDD8F8', height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {/* Image area */}
      <div style={{ position: 'relative', flex: 1, overflow: 'hidden', minHeight: '140px' }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            style={{
              position: 'absolute', inset: 0,
              backgroundImage: `url(${images[currentIndex]})`,
              backgroundSize: 'cover', backgroundPosition: 'center',
            }}
          />
        </AnimatePresence>
        <button onClick={prev} style={{ ...navBtn, left: '6px' }} data-testid="button-mypictures-prev">‹</button>
        <button onClick={next} style={{ ...navBtn, right: '6px' }} data-testid="button-mypictures-next">›</button>
      </div>

      {/* Dot indicators */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', flexShrink: 0 }}>
        {images.map((_, idx) => (
          <button
            key={idx}
            onClick={() => setCurrentIndex(idx)}
            data-testid={`mypictures-dot-${idx}`}
            style={{
              width: '8px', height: '8px', borderRadius: '50%', border: 'none',
              cursor: 'default', padding: 0,
              backgroundColor: idx === currentIndex ? '#9060B8' : '#C8A8DC',
            }}
          />
        ))}
      </div>
    </div>
  );
}
