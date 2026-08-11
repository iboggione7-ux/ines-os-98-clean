import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface LoadingScreenProps {
  onComplete: () => void;
}

// Windows 98-style waving pixel-art flag, remixed in pastel pink/lavender
// Four quadrants: lavender, peach, mint, gold — no Microsoft branding
function InesOS98Flag() {
  // Scatter pixels radiating upper-left from the flag body
  // Each entry: [x, y, size, color]
  const scatter: [number, number, number, string][] = [
    // Row 1 — furthest upper-left
    [0,  0,  4, '#B090D8'],
    [6,  2,  4, '#E8A070'],
    // Row 2
    [2,  8,  5, '#70C890'],
    [10, 6,  5, '#B090D8'],
    [18, 4,  4, '#D8C060'],
    // Row 3
    [4, 14,  5, '#E8A070'],
    [14,12,  5, '#70C890'],
    [24,10,  5, '#B090D8'],
    [32, 8,  4, '#D8C060'],
    // Row 4
    [6, 20,  6, '#B090D8'],
    [16,18,  6, '#E8A070'],
    [28,16,  5, '#70C890'],
    [40,13,  5, '#D8C060'],
    [50,10,  4, '#B090D8'],
    // Row 5
    [10,28,  6, '#D8C060'],
    [22,26,  6, '#B090D8'],
    [34,23,  6, '#E8A070'],
    [46,20,  5, '#70C890'],
    [58,16,  5, '#D8C060'],
    // Row 6 — closest to flag
    [18,36,  5, '#70C890'],
    [30,34,  5, '#D8C060'],
    [44,30,  6, '#B090D8'],
    [56,27,  5, '#E8A070'],
    [68,22,  4, '#70C890'],
    // Extra sparse pixels
    [4, 34,  4, '#E8A070'],
    [12,40,  4, '#B090D8'],
    [26,42,  5, '#D8C060'],
  ];

  // Flag body — waving parallelogram effect achieved by slight per-column y offsets
  // Each quadrant: 4 columns × 4 rows of 9×9 blocks, with 2px dividers, 3px frame
  // Flag offset: x=72, y=4
  const FX = 72, FY = 4;
  const BLOCK = 9;
  const GAP = 2;   // divider between quadrants
  const FRAME = 3; // outer frame

  // Wave offsets per column (0..7): simulate flag wave
  const waveY = [6, 4, 2, 0, -1, -2, -2, -1];

  const quadrants = [
    { col: 0, row: 0, fill: '#C8A0E4', shade: '#9060B8' }, // top-left: lavender
    { col: 1, row: 0, fill: '#F4B890', shade: '#D87840' }, // top-right: peach
    { col: 0, row: 1, fill: '#80D4A8', shade: '#40A868' }, // bottom-left: mint
    { col: 1, row: 1, fill: '#ECD870', shade: '#C0A838' }, // bottom-right: gold
  ];

  const blocks: JSX.Element[] = [];
  let key = 0;

  quadrants.forEach(({ col, row, fill, shade }) => {
    const qx = FX + FRAME + col * (4 * BLOCK + GAP);
    const qy = FY + FRAME + row * (4 * BLOCK + GAP);
    for (let bx = 0; bx < 4; bx++) {
      const wave = waveY[col * 4 + bx] ?? 0;
      for (let by = 0; by < 4; by++) {
        const x = qx + bx * BLOCK;
        const y = qy + by * BLOCK + wave;
        // Slight shade on bottom-right
        const isShade = bx === 3 || by === 3;
        blocks.push(
          <rect key={key++} x={x} y={y} width={BLOCK} height={BLOCK} fill={isShade ? shade : fill} />
        );
      }
    }
  });

  // Outer frame of flag body
  const totalW = FRAME * 2 + 2 * 4 * BLOCK + GAP;
  const totalH = FRAME * 2 + 2 * 4 * BLOCK + GAP;
  // Vertical divider (between left/right quadrants)
  const divX = FX + FRAME + 4 * BLOCK;
  // Horizontal divider
  const divY = FY + FRAME + 4 * BLOCK;

  return (
    <svg
      width="180"
      height="116"
      viewBox="0 0 180 116"
      style={{ imageRendering: 'pixelated', display: 'block' }}
    >
      {/* Scatter pixels */}
      {scatter.map(([x, y, size, color], i) => (
        <rect key={`s${i}`} x={x} y={y} width={size} height={size} fill={color} />
      ))}

      {/* Flag body background (dark frame) */}
      <rect x={FX} y={FY} width={totalW} height={totalH} fill="#1A1020" />

      {/* Quadrant pixel blocks */}
      {blocks}

      {/* Dividers */}
      <rect x={divX} y={FY} width={GAP} height={totalH} fill="#1A1020" />
      <rect x={FX} y={divY} width={totalW} height={GAP} fill="#1A1020" />

      {/* Top-left corner highlight */}
      <rect x={FX} y={FY} width={totalW} height={FRAME} fill="#1A1020" />
      <rect x={FX} y={FY} width={FRAME} height={totalH} fill="#1A1020" />
      {/* Bottom-right shadow */}
      <rect x={FX} y={FY + totalH - FRAME} width={totalW} height={FRAME} fill="#0A0818" />
      <rect x={FX + totalW - FRAME} y={FY} width={FRAME} height={totalH} fill="#0A0818" />
    </svg>
  );
}

// Classic Win98-style pink loading bar with block segments
function LoadingBar({ progress }: { progress: number }) {
  const filled = Math.floor((progress / 100) * 14);
  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      background: '#1A0A18',
      border: '2px solid #7A3060',
      padding: '3px 4px',
      width: '300px',
      gap: 0,
    }}>
      {Array.from({ length: 14 }).map((_, i) => (
        <div
          key={i}
          style={{
            width: '18px',
            height: '14px',
            background: i < filled
              ? `hsl(${310 + i * 4}, 60%, ${58 - i}%)`
              : 'transparent',
            border: i < filled ? '1px solid #C060A0' : '1px solid transparent',
            marginRight: '2px',
            flexShrink: 0,
            imageRendering: 'pixelated',
          }}
        />
      ))}
    </div>
  );
}

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'success'>('loading');

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setPhase('success');
          setTimeout(onComplete, 1200);
          return 100;
        }
        return prev + 1.8;
      });
    }, 45);
    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '20px',
        background: 'var(--os-titlebar-mid1)',
      }}
    >
      {/* Windows 98-style waving flag logo */}
      <InesOS98Flag />

      {/* Title — classic Win98 font style */}
      <div style={{ textAlign: 'center', lineHeight: 1.2 }}>
        <div style={{
          fontFamily: "'Tahoma', 'MS Sans Serif', Arial, sans-serif",
          fontSize: '28px',
          fontWeight: 'bold',
          color: '#FFFFFF',
          letterSpacing: '0.04em',
          textShadow: '2px 2px 0 #6A2050',
        }}>
          INÉS OS 98
        </div>
      </div>

      {/* Status line */}
      <AnimatePresence mode="wait">
        {phase === 'loading' ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              fontFamily: "'Tahoma', 'MS Sans Serif', Arial, sans-serif",
              fontSize: '13px',
              color: '#FFE8F8',
              letterSpacing: '0.02em',
            }}
          >
            Loading Creativity…
          </motion.div>
        ) : (
          <motion.div
            key="success"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              fontFamily: "'Tahoma', 'MS Sans Serif', Arial, sans-serif",
              fontSize: '13px',
              color: '#FFE8F8',
              letterSpacing: '0.02em',
              fontWeight: 'bold',
            }}
          >
            ✓ Creativity loaded successfully.
          </motion.div>
        )}
      </AnimatePresence>

      {phase === 'loading' && <LoadingBar progress={progress} />}
    </motion.div>
  );
}
