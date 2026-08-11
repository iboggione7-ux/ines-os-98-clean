import { useState, useEffect, useRef } from 'react';

const COLORS = ['#FF9EC8', '#E8B4FF', '#FFB6E8', '#FFFFFF', '#FFD6F0', '#DDA0DD', '#FFC0D9'];
const SIZES  = [3, 4, 5, 6];

interface Sparkle {
  id:    number;
  x:     number;
  y:     number;
  color: string;
  size:  number;
}

export function CatEasterEgg({ show }: { show: boolean }) {
  const [active,   setActive]   = useState(false);
  const [gone,     setGone]     = useState(false);
  const [sparkles, setSparkles] = useState<Sparkle[]>([]);

  const startRef = useRef(0);
  const idRef    = useRef(0);
  const rafRef   = useRef(0);

  // Wait 1 s after desktop appears, then start
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setActive(true), 1000);
    return () => clearTimeout(t);
  }, [show]);

  // RAF loop: spawn sparkles + detect end
  useEffect(() => {
    if (!active || gone) return;

    const W = window.innerWidth;
    const H = window.innerHeight;
    // Total displacement the CSS animation will cover
    const dx = W  + 240;   // rightward
    const dy = H  + 240;   // upward   (negative y)
    const DURATION = 7000; // ms

    startRef.current = performance.now();

    const tick = (now: number) => {
      const p = Math.min((now - startRef.current) / DURATION, 1);

      // Sine arc for slight curve — matches the CSS arc offsets
      const arcY = Math.sin(p * Math.PI) * 55;

      // Current cat position on screen
      const catX = -120 + dx * p;
      const catY = (H + 120) - dy * p + arcY;

      // Spawn a sparkle ~60 % of the time each frame
      if (p < 0.95 && Math.random() < 0.6) {
        const sparkle: Sparkle = {
          id:    ++idRef.current,
          x:     catX - 5  - Math.random() * 35,
          y:     catY + 30 + (Math.random() - 0.5) * 28,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          size:  SIZES[Math.floor(Math.random() * SIZES.length)],
        };
        setSparkles(prev => [...prev, sparkle]);
        const sid = sparkle.id;
        setTimeout(() => setSparkles(prev => prev.filter(s => s.id !== sid)), 550);
      }

      if (p >= 1) { setGone(true); return; }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [active, gone]);

  if (!show || gone) return null;

  const W = typeof window !== 'undefined' ? window.innerWidth  : 1280;
  const H = typeof window !== 'undefined' ? window.innerHeight : 800;
  const dx = W + 240;
  const dy = H + 240;

  return (
    <div style={{
      position:      'fixed',
      inset:         0,
      pointerEvents: 'none',
      zIndex:        99998,
      overflow:      'hidden',
    }}>

      {/* ── Nyan cat ── */}
      {active && (
        <div style={{
          position:  'absolute',
          left:      -120,
          top:       H + 120,
          width:     56,
          height:    56,
          animation: 'nyanFly 7s linear forwards',
        }}>
          <img
            src="/nyan-cat.png"
            alt=""
            style={{
              width:           '100%',
              height:          '100%',
              imageRendering:  'pixelated',
              display:         'block',
            }}
          />
        </div>
      )}

      {/* ── Sparkle trail ── */}
      {sparkles.map(s => (
        <div
          key={s.id}
          style={{
            position:        'fixed',
            left:            s.x,
            top:             s.y,
            width:           s.size,
            height:          s.size,
            background:      s.color,
            imageRendering:  'pixelated',
            animation:       'sparkleOut 0.55s ease-out forwards',
          }}
        />
      ))}

      {/* ── Keyframes ── */}
      <style>{`
        @keyframes nyanFly {
          0%   { transform: translate(0,                   0);                    }
          20%  { transform: translate(${dx * 0.20}px,  ${-(dy * 0.20) + 35}px); }
          40%  { transform: translate(${dx * 0.40}px,  ${-(dy * 0.40) + 55}px); }
          60%  { transform: translate(${dx * 0.60}px,  ${-(dy * 0.60) + 40}px); }
          80%  { transform: translate(${dx * 0.80}px,  ${-(dy * 0.80) + 15}px); }
          100% { transform: translate(${dx}px,          ${-dy}px);               }
        }
        @keyframes sparkleOut {
          0%   { opacity: 1;   transform: scale(1);   }
          60%  { opacity: 0.7; transform: scale(0.7); }
          100% { opacity: 0;   transform: scale(0.2); }
        }
      `}</style>
    </div>
  );
}
