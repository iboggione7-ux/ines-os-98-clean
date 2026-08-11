import { useEffect, useRef, useState, useCallback } from 'react';
import { useLanguage } from '@/context/LanguageContext';

export type ScreensaverType = 'bubbles' | 'dolphins' | 'off';

interface ScreensaverProps {
  type: ScreensaverType;
  onDismiss: () => void;
}

const PASTEL = [
  '#F4A0C4', '#D4B8F0', '#A8C8E8', '#F8D0E0',
  '#C8A0E0', '#FAE0B0', '#A0D8C0', '#F0C8E0',
  '#B8D8F0', '#F0D0F8', '#E0F0A8', '#F8C0B8',
];

// ── Bubbles screensaver ───────────────────────────────────────
interface Bubble {
  x: number; y: number; r: number;
  vx: number; vy: number; color: string; opacity: number;
}

function BubblesCanvas({ onDismiss }: { onDismiss: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bubblesRef = useRef<Bubble[]>([]);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const W = canvas.width = window.innerWidth;
    const H = canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d')!;

    // Init bubbles
    bubblesRef.current = Array.from({ length: 28 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 8 + Math.random() * 28,
      vx: (Math.random() - 0.5) * 1.2,
      vy: (Math.random() - 0.5) * 1.2,
      color: PASTEL[Math.floor(Math.random() * PASTEL.length)],
      opacity: 0.55 + Math.random() * 0.3,
    }));

    // Small pixel hearts/stars that drift
    const extras: { x: number; y: number; vx: number; vy: number; kind: 'heart' | 'star' }[] = Array.from({ length: 12 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.8,
      vy: -0.3 - Math.random() * 0.5,
      kind: Math.random() > 0.5 ? 'heart' : 'star',
    }));

    function drawPixelHeart(ctx: CanvasRenderingContext2D, x: number, y: number) {
      ctx.fillStyle = '#F4A0C4';
      // 5x4 pixel heart
      [[1,0],[2,0],[4,0],[5,0],[0,1],[1,1],[2,1],[3,1],[4,1],[5,1],[6,1],
       [0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2],[1,3],[2,3],[3,3],[4,3],[5,3],[2,4],[3,4],[4,4],[3,5]].forEach(([px,py]) => {
        ctx.fillRect(x + px * 2, y + py * 2, 2, 2);
      });
    }

    function drawPixelStar(ctx: CanvasRenderingContext2D, x: number, y: number) {
      ctx.fillStyle = '#FFE8A0';
      [[2,0],[3,0],[2,1],[3,1],[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[2,3],[3,3],[2,4],[3,4]].forEach(([px,py]) => {
        ctx.fillRect(x + px * 2, y + py * 2, 2, 2);
      });
    }

    function draw() {
      // Clear to fully transparent each frame — desktop shows through
      ctx.clearRect(0, 0, W, H);

      // Bubbles
      bubblesRef.current.forEach(b => {
        b.x += b.vx; b.y += b.vy;
        if (b.x - b.r < 0 || b.x + b.r > W) b.vx *= -1;
        if (b.y - b.r < 0 || b.y + b.r > H) b.vy *= -1;

        const pr = Math.round(b.r);
        const step = 2;
        const bx = Math.round(b.x);
        const by = Math.round(b.y);

        // Inner fill — circular pixel mask (not a rectangle)
        ctx.globalAlpha = b.opacity * 0.3;
        ctx.fillStyle = b.color;
        for (let px = -pr; px <= pr; px += step) {
          for (let py = -pr; py <= pr; py += step) {
            if (Math.sqrt(px * px + py * py) < pr - 3) {
              ctx.fillRect(bx + px, by + py, step, step);
            }
          }
        }

        // Outline ring
        ctx.globalAlpha = b.opacity;
        for (let px = -pr; px <= pr; px += step) {
          for (let py = -pr; py <= pr; py += step) {
            const d = Math.sqrt(px * px + py * py);
            if (d >= pr - 3 && d <= pr) {
              ctx.fillStyle = b.color;
              ctx.fillRect(bx + px, by + py, step, step);
            }
          }
        }

        // Highlight dot
        ctx.globalAlpha = b.opacity * 0.7;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(bx - Math.round(pr * 0.4), by - Math.round(pr * 0.4), Math.round(pr * 0.25) + 2, Math.round(pr * 0.25) + 2);
        ctx.globalAlpha = 1;
      });

      // Extras
      extras.forEach(e => {
        e.x += e.vx; e.y += e.vy;
        if (e.x < -20) e.x = W + 20;
        if (e.x > W + 20) e.x = -20;
        if (e.y < -20) e.y = H + 20;
        if (e.kind === 'heart') drawPixelHeart(ctx, Math.round(e.x), Math.round(e.y));
        else drawPixelStar(ctx, Math.round(e.x), Math.round(e.y));
      });

      rafRef.current = requestAnimationFrame(draw);
    }

    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ position: 'fixed', inset: 0, cursor: 'none', imageRendering: 'pixelated' }}
      onClick={onDismiss}
      onMouseMove={onDismiss}
      onKeyDown={onDismiss}
      tabIndex={0}
    />
  );
}

// ── Dolphins screensaver ──────────────────────────────────────
interface Dolphin {
  x: number; y: number; baseY: number;
  speed: number; phase: number; color: string; scale: number; flip: boolean;
}

function DolphinsCanvas({ onDismiss }: { onDismiss: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const dolphinsRef = useRef<Dolphin[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const W = canvas.width = window.innerWidth;
    const H = canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d')!;

    const DOLPHIN_COLORS = ['#A8C8E8', '#D4B8F0', '#F4A0C4', '#B8E8D0'];

    dolphinsRef.current = Array.from({ length: 4 }, (_, i) => ({
      x: -80 - i * 200,
      y: 0,
      baseY: 80 + (i * (H - 160)) / 3 + Math.random() * 40,
      speed: 1.8 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2,
      color: DOLPHIN_COLORS[i % DOLPHIN_COLORS.length],
      scale: 0.8 + Math.random() * 0.6,
      flip: false,
    }));

    function drawPixelDolphin(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, scale: number) {
      const s = Math.round(scale * 4); // pixel size
      const c = color;
      const d = '#6090B8'; // darker outline

      // Dolphin body pixels (relative coords in "blocks")
      const body: [number, number][] = [
        [3,2],[4,2],[5,2],[6,2],[7,2],
        [2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[8,3],[9,3],
        [1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],
        [2,5],[3,5],[4,5],[5,5],[6,5],[7,5],[8,5],[9,5],
        [3,6],[4,6],[5,6],[6,6],[7,6],
      ];
      // Tail fin
      const tail: [number, number][] = [
        [10,3],[11,2],[12,1],[11,4],[12,5],[10,5],
      ];
      // Dorsal fin
      const dorsal: [number, number][] = [
        [5,1],[6,1],[6,0],[7,1],
      ];
      // Eye
      const eye: [number, number][] = [[3,4]];
      // Snout highlight
      const snout: [number, number][] = [[1,4],[2,4]];

      [...body, ...tail].forEach(([bx, by]) => {
        ctx.fillStyle = c;
        ctx.fillRect(x + bx * s, y + by * s, s, s);
      });
      dorsal.forEach(([bx, by]) => {
        ctx.fillStyle = c;
        ctx.fillRect(x + bx * s, y + by * s, s, s);
      });
      eye.forEach(([bx, by]) => {
        ctx.fillStyle = '#1A1A3A';
        ctx.fillRect(x + bx * s, y + by * s, s, s);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x + bx * s, y + by * s, Math.max(1, s >> 1), Math.max(1, s >> 1));
      });
      snout.forEach(([bx, by]) => {
        ctx.fillStyle = '#C8E8F8';
        ctx.fillRect(x + bx * s, y + by * s, s, s);
      });
      // Wave beneath
      ctx.fillStyle = d;
      ctx.globalAlpha = 0.18;
      for (let wx = 0; wx < 16; wx++) {
        const wy = Math.sin(wx * 0.6) * 1.5;
        ctx.fillRect(x + wx * s, y + 8 * s + Math.round(wy) * s, s, s);
      }
      ctx.globalAlpha = 1;
    }

    let t = 0;
    function draw() {
      t++;
      // Dark ocean background
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0A1A3A');
      grad.addColorStop(1, '#1A2A5A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Pixel stars in sky (top third)
      if (t % 3 === 0) {
        ctx.fillStyle = '#FFFFFF';
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(Math.floor(Math.random() * W), Math.floor(Math.random() * (H / 3)), 2, 2);
        }
      }

      // Dolphins
      dolphinsRef.current.forEach(d => {
        d.x += d.speed;
        if (d.x > W + 160) {
          d.x = -160;
          d.baseY = 60 + Math.random() * (H - 150);
        }
        const wave = Math.sin(t * 0.05 + d.phase) * 18;
        const yPos = d.baseY + wave;
        drawPixelDolphin(ctx, Math.round(d.x), Math.round(yPos), d.color, d.scale);
      });

      // Moon
      ctx.fillStyle = '#FFE8C0';
      ctx.globalAlpha = 0.9;
      ctx.fillRect(W - 80, 30, 32, 32);
      ctx.fillStyle = '#0A1A3A';
      ctx.fillRect(W - 72, 30, 32, 32);
      ctx.globalAlpha = 1;

      rafRef.current = requestAnimationFrame(draw);
    }

    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ position: 'fixed', inset: 0, cursor: 'none', imageRendering: 'pixelated' }}
      onClick={onDismiss}
      onMouseMove={onDismiss}
      tabIndex={0}
    />
  );
}

// ── Main Screensaver shell ────────────────────────────────────
export function Screensaver({ type, onDismiss }: ScreensaverProps) {
  if (type === 'off') return null;
  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 99998 }}
      onKeyDown={onDismiss}
      onTouchStart={onDismiss}
      tabIndex={0}
    >
      {type === 'bubbles' && <BubblesCanvas onDismiss={onDismiss} />}
      {type === 'dolphins' && <DolphinsCanvas onDismiss={onDismiss} />}
    </div>
  );
}

// ── Settings dialog ───────────────────────────────────────────
interface ScreensaverSettingsProps {
  current: ScreensaverType;
  onChange: (t: ScreensaverType) => void;
  onClose: () => void;
}

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

export function ScreensaverSettings({ current, onChange, onClose }: ScreensaverSettingsProps) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<ScreensaverType>(current);

  const opts: { value: ScreensaverType; label: string }[] = [
    { value: 'bubbles',  label: t('screensaverBubbles') },
    { value: 'dolphins', label: t('screensaverDolphins') },
    { value: 'off',      label: t('screensaverOff') },
  ];

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.25)',
        zIndex: 99995, display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
      onMouseDown={onClose}
    >
      <div
        style={{
          minWidth: '280px',
          borderTop: '2px solid #FFF', borderLeft: '2px solid #FFF',
          borderRight: '2px solid #7A5A9A', borderBottom: '2px solid #7A5A9A',
          backgroundColor: '#F0E0FF', boxShadow: '3px 3px 8px rgba(0,0,0,0.25)',
        }}
        onMouseDown={e => e.stopPropagation()}
      >
        <div style={{
          height: '20px',
          background: 'linear-gradient(90deg, #9060B8 0%, #C090D8 50%, #B070C8 100%)',
          display: 'flex', alignItems: 'center', padding: '0 8px',
        }}>
          <span style={{ fontFamily: F, fontSize: '11px', fontWeight: 'bold', color: '#FFF' }}>
            {t('screensaverSettings')}
          </span>
        </div>
        <div style={{ padding: '16px 20px' }}>
          <div style={{ fontFamily: F, fontSize: '11px', color: '#1A1A1A', marginBottom: '10px' }}>
            {t('screensaverSelect')}
          </div>
          {opts.map(o => (
            <label key={o.value} style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              fontFamily: F, fontSize: '11px', color: '#1A1A1A',
              cursor: 'default', marginBottom: '6px',
            }}>
              <input
                type="radio"
                name="screensaver"
                checked={selected === o.value}
                onChange={() => setSelected(o.value)}
                style={{ cursor: 'default', accentColor: '#9060B8' }}
              />
              {o.label}
            </label>
          ))}
          <div style={{ fontFamily: F, fontSize: '10px', color: '#7A5A9A', marginTop: '8px' }}>
            {t('screensaverDelay')}
          </div>
        </div>
        <div style={{ padding: '0 20px 14px', display: 'flex', justifyContent: 'center', gap: '8px' }}>
          <button
            onClick={() => { onChange(selected); onClose(); }}
            style={{
              fontFamily: F, fontSize: '11px', padding: '3px 20px',
              borderTop: '2px solid #FFF', borderLeft: '2px solid #FFF',
              borderRight: '2px solid #7A5A9A', borderBottom: '2px solid #7A5A9A',
              backgroundColor: '#E8D0F8', cursor: 'default',
            }}
          >
            {t('ok')}
          </button>
          <button
            onClick={onClose}
            style={{
              fontFamily: F, fontSize: '11px', padding: '3px 16px',
              borderTop: '2px solid #FFF', borderLeft: '2px solid #FFF',
              borderRight: '2px solid #7A5A9A', borderBottom: '2px solid #7A5A9A',
              backgroundColor: '#E8D0F8', cursor: 'default',
            }}
          >
            {t('cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
