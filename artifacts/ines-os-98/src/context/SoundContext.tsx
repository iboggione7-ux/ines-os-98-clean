import { createContext, useContext, useState, useCallback, useRef, ReactNode } from 'react';

// Added: notification, error, recyclebin compared to the old set
export type SoundType =
  | 'startup' | 'shutdown'
  | 'open'    | 'close'   | 'minimize' | 'maximize'
  | 'click'   | 'notification' | 'warning' | 'error' | 'recyclebin'
  | 'dolphinChaos' | 'dolphinSplash';

interface SoundContextType {
  isMuted: boolean;
  toggleMute: () => void;
  playSound: (sound: SoundType) => void;
}

const SoundContext = createContext<SoundContextType | null>(null);

export function SoundProvider({ children }: { children: ReactNode }) {
  const [isMuted, setIsMuted] = useState(false);
  const isMutedRef   = useRef(false);
  const audioCtxRef  = useRef<AudioContext | null>(null);

  const toggleMute = useCallback(() => {
    setIsMuted(m => { isMutedRef.current = !m; return !m; });
  }, []);

  const getCtx = useCallback((): AudioContext | null => {
    try {
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioContext();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    } catch { return null; }
  }, []);

  // ── Primitive: single oscillator with bell-like envelope ──────────────────
  // attack is very short (8 ms) then exponential decay — like a piano/bell
  const tone = useCallback((
    freq:    number,   // Hz
    start:   number,   // seconds from now
    dur:     number,   // total duration (s)
    vol:     number,   // peak gain (keep ≤ 0.14)
    type:    OscillatorType = 'sine',
    detune = 0,        // cents
  ) => {
    if (isMutedRef.current) return;
    const ctx = getCtx(); if (!ctx) return;
    try {
      const t0  = ctx.currentTime + start;
      const atk = Math.min(0.012, dur * 0.08);
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (detune) osc.detune.setValueAtTime(detune, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + atk);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* ignore audio errors */ }
  }, [getCtx]);

  // ── Primitive: warm chorus — two oscillators detuned ±cents ──────────────
  // This is the defining characteristic of 90s soundcard warmth:
  // two slightly detuned sines beating against each other.
  const chorus = useCallback((
    freq:  number,
    start: number,
    dur:   number,
    vol:   number,
    type:  OscillatorType = 'sine',
    cents  = 6,        // total spread (each gets ±half)
  ) => {
    const half = cents / 2;
    tone(freq, start, dur, vol * 0.56, type, -half);
    tone(freq, start, dur, vol * 0.56, type, +half);
  }, [tone]);

  // ── Primitive: shaped noise burst (paper, whoosh, crackle) ───────────────
  const noise = useCallback((
    start:      number,
    dur:        number,
    vol:        number,
    centerFreq  = 600,
    q           = 0.8,
  ) => {
    if (isMutedRef.current) return;
    const ctx = getCtx(); if (!ctx) return;
    try {
      const t0     = ctx.currentTime + start;
      const sr     = ctx.sampleRate;
      const len    = Math.ceil(sr * dur);
      const buf    = ctx.createBuffer(1, len, sr);
      const data   = buf.getChannelData(0);
      // Noise amplitude decays exponentially inside the buffer
      const tau    = sr * dur * 0.35;
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / tau);
      }
      const src  = ctx.createBufferSource();
      src.buffer = buf;
      const bpf  = ctx.createBiquadFilter();
      bpf.type   = 'bandpass';
      bpf.frequency.value = centerFreq;
      bpf.Q.value = q;
      const g    = ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(bpf); bpf.connect(g); g.connect(ctx.destination);
      src.start(t0);
    } catch { /* ignore */ }
  }, [getCtx]);

  // ── All sounds ─────────────────────────────────────────────────────────────
  const playSound = useCallback((sound: SoundType) => {
    if (isMutedRef.current) return;

    switch (sound) {

      // STARTUP — warm ascending C-major layers, ~2.8 s
      // Inspired by the layered, orchestral quality of the Win95 startup:
      // notes enter from bass up, each with a chorus pair for roundness.
      case 'startup': {
        chorus(65,   0.00, 2.60, 0.08, 'sine', 4);  // C2  bass drone
        chorus(130,  0.12, 2.45, 0.07, 'sine', 3);  // C3
        chorus(196,  0.35, 2.20, 0.07, 'sine', 4);  // G3
        chorus(261,  0.55, 2.00, 0.09, 'sine', 5);  // C4  mid
        chorus(330,  0.80, 1.75, 0.08, 'sine', 4);  // E4
        chorus(392,  1.05, 1.50, 0.08, 'sine', 4);  // G4
        chorus(523,  1.30, 1.25, 0.09, 'sine', 5);  // C5  peak
        tone(659,    1.55, 1.00, 0.06, 'sine');      // E5  shimmer
        tone(784,    1.78, 0.75, 0.05, 'sine');      // G5
        tone(1047,   2.00, 0.55, 0.03, 'sine');      // C6  sparkle
        break;
      }

      // SHUTDOWN — descending mirror of startup, final and warm, ~2.2 s
      case 'shutdown': {
        tone(523,    0.00, 1.80, 0.09, 'sine');
        chorus(392,  0.28, 1.60, 0.08, 'sine', 4);
        chorus(330,  0.58, 1.35, 0.08, 'sine', 4);
        chorus(261,  0.88, 1.10, 0.08, 'sine', 5);
        chorus(196,  1.18, 0.85, 0.07, 'sine', 4);
        chorus(130,  1.45, 0.65, 0.07, 'sine', 3);
        chorus(65,   1.65, 0.55, 0.06, 'sine', 3);
        break;
      }

      // OPEN — short bright ascending 2-note chime, ~0.22 s
      case 'open': {
        tone(784,  0.000, 0.100, 0.09, 'sine');
        tone(1047, 0.085, 0.135, 0.09, 'sine');
        break;
      }

      // CLOSE — soft descending 2-note, ~0.20 s
      case 'close': {
        tone(1047, 0.000, 0.090, 0.08, 'sine');
        tone(784,  0.070, 0.130, 0.07, 'sine');
        break;
      }

      // MINIMIZE — quick flutter downward, ~0.14 s
      case 'minimize': {
        tone(784, 0.000, 0.075, 0.07, 'sine');
        tone(659, 0.055, 0.085, 0.07, 'sine');
        break;
      }

      // MAXIMIZE — quick flutter upward, ~0.14 s
      case 'maximize': {
        tone(659, 0.000, 0.075, 0.07, 'sine');
        tone(784, 0.055, 0.085, 0.07, 'sine');
        break;
      }

      // CLICK — very brief, very quiet triangle blip, ~0.04 s
      case 'click': {
        tone(900, 0.000, 0.032, 0.04, 'triangle');
        break;
      }

      // NOTIFICATION — Win95 "Chord" sound: bright C-E-G bell chord, ~0.85 s
      // Notes stagger in slightly so they sparkle rather than clunk.
      case 'notification': {
        tone(523,  0.000, 0.750, 0.09, 'sine');  // C5
        tone(659,  0.012, 0.710, 0.08, 'sine');  // E5
        tone(784,  0.024, 0.670, 0.07, 'sine');  // G5
        tone(1047, 0.045, 0.560, 0.05, 'sine');  // C6  shimmer
        break;
      }

      // WARNING — two descending notes with a gap, ~0.70 s
      // D5 → Bb4 creates a mild dissonance signaling attention needed.
      case 'warning': {
        tone(587, 0.000, 0.270, 0.10, 'sine');   // D5
        tone(466, 0.300, 0.350, 0.10, 'sine');   // Bb4
        break;
      }

      // ERROR — three quick descending triangle-wave tones, ~0.55 s
      // Triangle is slightly harsher than sine but not buzzy.
      case 'error': {
        tone(880, 0.000, 0.140, 0.10, 'triangle');  // A5
        tone(698, 0.155, 0.130, 0.10, 'triangle');  // F5
        tone(587, 0.300, 0.180, 0.10, 'triangle');  // D5
        break;
      }

      // RECYCLEBIN — low thud + bandpass-filtered paper-crumple noise, ~0.40 s
      case 'recyclebin': {
        tone(110, 0.000, 0.200, 0.10, 'sine');   // A2 thud
        tone(80,  0.010, 0.160, 0.08, 'sine');   // sub bass punch
        noise(0.000, 0.320, 0.06, 350, 0.7);     // paper crumple
        break;
      }

      // DOLPHIN CHAOS — frantic triangle tones + water noise bursts, ~0.55 s
      // Plays at the start of the dolphin easter egg chaos sequence.
      case 'dolphinChaos': {
        tone(1047, 0.000, 0.065, 0.09, 'triangle');
        tone(698,  0.060, 0.065, 0.09, 'triangle');
        tone(1175, 0.120, 0.065, 0.09, 'triangle');
        tone(523,  0.180, 0.065, 0.09, 'triangle');
        tone(880,  0.240, 0.065, 0.08, 'triangle');
        tone(440,  0.300, 0.090, 0.09, 'triangle');
        tone(1047, 0.390, 0.080, 0.07, 'triangle');
        noise(0.000, 0.200, 0.07, 600, 1.0);   // water splash
        noise(0.130, 0.170, 0.06, 400, 1.2);
        noise(0.290, 0.150, 0.06, 900, 0.9);
        break;
      }

      // DOLPHIN SPLASH — descending glissando + water burst, ~0.55 s
      // Plays near the end of the chaos so it feels like a final dive.
      case 'dolphinSplash': {
        chorus(880, 0.000, 0.120, 0.09, 'sine', 5);
        chorus(587, 0.110, 0.130, 0.09, 'sine', 5);
        chorus(330, 0.230, 0.150, 0.08, 'sine', 4);
        chorus(196, 0.365, 0.180, 0.07, 'sine', 4);
        noise(0.000, 0.280, 0.09, 500, 0.9);
        noise(0.055, 0.210, 0.07, 820, 1.1);
        break;
      }
    }
  }, [tone, chorus, noise]);

  return (
    <SoundContext.Provider value={{ isMuted, toggleMute, playSound }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSounds() {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSounds must be within SoundProvider');
  return ctx;
}
