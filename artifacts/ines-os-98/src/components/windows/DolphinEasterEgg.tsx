import { useEffect, useRef, useState, useCallback } from 'react';
import { useSounds } from '@/context/SoundContext';
import { useLanguage } from '@/context/LanguageContext';

type Phase = 'warning' | 'chaos' | 'final';

interface Props {
  /** IDs matching the data-chaos-id attributes on desktop icons. */
  iconIds: string[];
  onDone: () => void;
}

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";
const CHAOS_MS   = 6000;   // total chaos duration
const SPLASH_PRE = 800;    // ms before end to play splash sound

// ── Shared Win98 dialog styles ─────────────────────────────────────────────
const dialogWrap: React.CSSProperties = {
  position: 'fixed', inset: 0, zIndex: 10001,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'rgba(0,0,0,0.30)',
};
const dialogBox = (width: number): React.CSSProperties => ({
  width,
  borderTop:    '2px solid var(--os-bevel-light)',
  borderLeft:   '2px solid var(--os-bevel-light)',
  borderRight:  '2px solid var(--os-bevel-dark)',
  borderBottom: '2px solid var(--os-bevel-dark)',
  backgroundColor: 'var(--os-popup-bg)',
  boxShadow: '4px 4px 8px rgba(0,0,0,0.3)',
  fontFamily: F,
});
const titleBar: React.CSSProperties = {
  height: '20px',
  background: 'linear-gradient(90deg, var(--os-titlebar-start) 0%, var(--os-titlebar-mid1) 50%, var(--os-titlebar-end) 100%)',
  display: 'flex', alignItems: 'center', padding: '0 8px',
};
const titleText: React.CSSProperties = {
  fontSize: '11px', fontWeight: 'bold', color: 'var(--os-text-title)',
};
const dialogBtn: React.CSSProperties = {
  fontFamily: F, fontSize: '11px', padding: '3px 28px', cursor: 'default',
  borderTop:    '2px solid var(--os-bevel-light)',
  borderLeft:   '2px solid var(--os-bevel-light)',
  borderRight:  '2px solid var(--os-bevel-dark)',
  borderBottom: '2px solid var(--os-bevel-dark)',
  backgroundColor: 'var(--os-ctrl-btn-bg)',
};

// ── Warning triangle icon ──────────────────────────────────────────────────
function WarnIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" style={{ flexShrink: 0 }}>
      <polygon points="16,2 30,29 2,29" fill="#FFD700" stroke="#B8960C" strokeWidth="1.5" />
      <rect x="14.5" y="11" width="3" height="10" fill="#1A1A1A" />
      <rect x="14.5" y="23" width="3" height="3"  fill="#1A1A1A" />
    </svg>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
export function DolphinEasterEgg({ iconIds, onDone }: Props) {
  const [phase, setPhase] = useState<Phase>('warning');
  const { playSound } = useSounds();
  const { t } = useLanguage();
  const canvasRef     = useRef<HTMLCanvasElement>(null);
  const rafRef        = useRef<number>(0);
  const timersRef     = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Cleanup on unmount — cancel animation and clear all icon transforms
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      timersRef.current.forEach(clearTimeout);
      clearIconTransforms();
    };
  }, []);

  // Play warning sound when the dialog first appears
  useEffect(() => { playSound('warning'); }, []);

  function clearIconTransforms() {
    document.querySelectorAll<HTMLElement>('[data-chaos-id]').forEach(el => {
      el.style.transform = '';
    });
  }

  // ── Start chaos when either dialog button is pressed ────────────────────
  const startChaos = useCallback(() => {
    setPhase('chaos');
    playSound('error');          // immediate panic sound
    playSound('dolphinChaos');   // chaotic water sounds

    // Near the end: play splash, freeze icons, then show final dialog
    const t1 = setTimeout(() => {
      playSound('dolphinSplash');
    }, CHAOS_MS - SPLASH_PRE);

    const t2 = setTimeout(() => {
      cancelAnimationFrame(rafRef.current);
      clearIconTransforms();
      setPhase('final');
    }, CHAOS_MS);

    timersRef.current = [t1, t2];
  }, [playSound]);

  // ── Canvas + icon animation during chaos ─────────────────────────────────
  useEffect(() => {
    if (phase !== 'chaos') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const W = canvas.width  = window.innerWidth;
    const H = canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;   // keep the pixelated look

    // Load the actual dolphin PNG
    const img = new Image();
    img.src = '/icons/dolphin-icon.png';

    // ── Dolphin particles ──────────────────────────────────────────────
    interface D { x: number; y: number; vx: number; vy: number; size: number; }
    const COUNT = 55;
    const dolphins: D[] = Array.from({ length: COUNT }, () => {
      const size = 28 + Math.random() * 56;
      const angle = Math.random() * Math.PI * 2;
      const speed = 5 + Math.random() * 9;
      return {
        x:    Math.random() * W,
        y:    Math.random() * H,
        vx:   Math.cos(angle) * speed,
        vy:   Math.sin(angle) * speed,
        size,
      };
    });

    // ── Icon chaos velocities — keyed by chaos id ──────────────────────
    interface IV { vx: number; vy: number; ox: number; oy: number; }
    const iconVels: Record<string, IV> = {};
    iconIds.forEach(id => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 8;
      iconVels[id] = { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, ox: 0, oy: 0 };
    });

    function animate() {
      ctx.clearRect(0, 0, W, H);

      // Draw each dolphin, flipped based on direction
      if (img.complete && img.naturalWidth > 0) {
        dolphins.forEach(d => {
          d.x += d.vx;
          d.y += d.vy;

          const m = d.size;
          if (d.x >  W + m) d.x = -m;
          if (d.x < -m)     d.x =  W + m;
          if (d.y >  H + m) d.y = -m;
          if (d.y < -m)     d.y =  H + m;

          ctx.save();
          ctx.translate(d.x, d.y);
          if (d.vx < 0) ctx.scale(-1, 1);   // flip left-movers
          ctx.drawImage(img, -d.size / 2, -d.size / 2, d.size, d.size);
          ctx.restore();
        });
      }

      // Move icons via direct DOM transform (zero React re-renders)
      iconIds.forEach(id => {
        const v = iconVels[id];
        v.ox += v.vx;
        v.oy += v.vy;

        // Random jitter
        v.vx += (Math.random() - 0.5) * 2.5;
        v.vy += (Math.random() - 0.5) * 2.5;

        // Speed cap
        const MAX = 18;
        if (Math.abs(v.vx) > MAX) v.vx = Math.sign(v.vx) * MAX;
        if (Math.abs(v.vy) > MAX) v.vy = Math.sign(v.vy) * MAX;

        // Occasional random direction kick
        if (Math.random() < 0.018) v.vx *= -1;
        if (Math.random() < 0.018) v.vy *= -1;

        const el = document.querySelector<HTMLElement>(`[data-chaos-id="${id}"]`);
        if (el) el.style.transform = `translate(${v.ox}px,${v.oy}px)`;
      });

      rafRef.current = requestAnimationFrame(animate);
    }

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, iconIds]);

  // ── OK: clear everything and restore desktop ──────────────────────────
  const handleOk = useCallback(() => {
    clearIconTransforms();
    onDone();
  }, [onDone]);

  // ── Render ────────────────────────────────────────────────────────────
  if (phase === 'warning') {
    return (
      <div style={dialogWrap}>
        <div style={dialogBox(330)}>
          <div style={titleBar}>
            <span style={titleText}>⚠ {t('dolphinWarnTitle')}</span>
          </div>
          <div style={{ padding: '20px 20px 16px', fontSize: '12px', color: '#000' }}>
            <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start', marginBottom: '20px' }}>
              <WarnIcon />
              <div>
                <p style={{ margin: '0 0 6px', fontWeight: 'bold' }}>
                  {t('dolphinWarnLine1')}
                </p>
                <p style={{ margin: 0 }}>{t('dolphinWarnLine2')}</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button style={dialogBtn} onClick={startChaos}>{t('dolphinWarnYes')}</button>
              <button style={dialogBtn} onClick={startChaos}>{t('dolphinWarnNo')}</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'chaos') {
    return (
      // pointerEvents:'all' blocks all desktop interaction during the 6 s chaos
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed', inset: 0,
          zIndex: 10000,
          pointerEvents: 'all',
          imageRendering: 'pixelated',
          cursor: 'default',
        }}
      />
    );
  }

  // 'final'
  return (
    <div style={dialogWrap}>
      <div style={dialogBox(280)}>
        <div style={titleBar}>
          <span style={titleText}>{t('dolphinFinalTitle')}</span>
        </div>
        <div style={{ padding: '24px 20px 18px', textAlign: 'center', fontSize: '12px', color: '#000' }}>
          <img
            src="/icons/dolphin-icon.png"
            width="56" height="56"
            style={{ imageRendering: 'pixelated', display: 'block', margin: '0 auto 14px' }}
          />
          <p style={{ margin: '0 0 20px', fontWeight: 'bold', fontSize: '13px' }}>{t('dolphinFinalMsg')}</p>
          <button style={{ ...dialogBtn, padding: '3px 36px' }} onClick={handleOk}>
            {t('ok')}
          </button>
        </div>
      </div>
    </div>
  );
}
