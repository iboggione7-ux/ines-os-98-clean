import { useState, useEffect, useRef } from 'react';
import playlistsJson from '@/data/music-playlists.json';
import { useLanguage } from '@/context/LanguageContext';
import {
  subscribe,
  getNowPlayingSnapshot,
  getElapsedSeconds,
  type NowPlayingTrack,
} from '@/lib/musicPlayerStore';

// Flatten all tracks across all playlists, keeping only those with art.
// Used as the idle/fallback display when nothing is playing.
const ALL_TRACKS = (Object.values(playlistsJson) as Array<Array<{ title: string; artist: string; art: string }>>)
  .flat()
  .filter(t => t.art);

const F = "'Tahoma', 'MS Sans Serif', Arial, sans-serif";

// Win98-style raised button
function W98Btn({ children, title }: { children: React.ReactNode; title?: string }) {
  const [pressed, setPressed] = useState(false);
  return (
    <button
      title={title}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      style={{
        width: 28, height: 22,
        fontFamily: F, fontSize: 11,
        background: '#D4D0C8',
        border: pressed
          ? '2px solid #808080 #FFFFFF #FFFFFF #808080'
          : '2px solid',
        borderColor: pressed
          ? '#808080 #FFFFFF #FFFFFF #808080'
          : '#FFFFFF #808080 #808080 #FFFFFF',
        cursor: 'default',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 0,
        color: '#000',
        flexShrink: 0,
      }}
    >
      {children}
    </button>
  );
}

interface CDPlayerProps {
  onOpen: () => void;
}

export function CDPlayer({ onOpen }: CDPlayerProps) {
  const { lang } = useLanguage();
  const isEs = lang === 'es';

  // Initialise from the store snapshot so CDPlayer is correct even on first render
  const snapshot = getNowPlayingSnapshot();
  const [nowPlaying, setNowPlaying] = useState<NowPlayingTrack | null>(snapshot.track);
  const [isPlaying, setIsPlaying] = useState(snapshot.isPlaying);
  const [elapsed, setElapsed] = useState(snapshot.isPlaying ? getElapsedSeconds() : 0);

  // Subscribe to Music window's playback state
  useEffect(() => {
    return subscribe((track, playing) => {
      setNowPlaying(track);
      setIsPlaying(playing);
      if (!playing) setElapsed(0);
    });
  }, []);

  // Tick the elapsed counter every second while something is playing
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (tickRef.current) { clearInterval(tickRef.current); tickRef.current = null; }
    if (!isPlaying) return;
    tickRef.current = setInterval(() => {
      setElapsed(getElapsedSeconds());
    }, 1000);
    return () => { if (tickRef.current) clearInterval(tickRef.current); };
  }, [isPlaying]);

  // Idle track: first item in the flat list (visible when nothing is playing)
  const idleTrack = ALL_TRACKS[0];
  const displayTrack = nowPlaying ?? idleTrack;

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  const lcd: React.CSSProperties = {
    fontFamily: "'Courier New', Courier, monospace",
    fontSize: 10,
    color: '#00C800',
    background: '#1A2A1A',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  };

  return (
    <div
      style={{
        width: '100%', height: '100%',
        background: '#D4D0C8',
        fontFamily: F,
        display: 'flex', flexDirection: 'column',
        userSelect: 'none',
        cursor: 'default',
      }}
    >
      {/* ── Main body ─────────────────────────────────────────────────────── */}
      <div
        onClick={onOpen}
        style={{
          flex: 1,
          display: 'flex',
          gap: 8,
          padding: '8px 8px 4px',
          cursor: 'pointer',
        }}
        title={isEs ? 'Abrir reproductor de música' : 'Open Music Player'}
      >
        {/* Album art */}
        <div style={{
          width: 72, height: 72, flexShrink: 0,
          border: '2px solid',
          borderColor: '#808080 #FFFFFF #FFFFFF #808080',
          background: '#000',
          overflow: 'hidden',
        }}>
          {displayTrack?.art ? (
            <img
              key={displayTrack.art}
              src={displayTrack.art}
              alt={displayTrack.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              onError={e => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }}
            />
          ) : null}
        </div>

        {/* LCD display */}
        <div style={{
          flex: 1,
          border: '2px solid',
          borderColor: '#808080 #FFFFFF #FFFFFF #808080',
          background: '#1A2A1A',
          padding: '5px 6px',
          display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          overflow: 'hidden',
        }}>
          <div style={{ ...lcd, fontSize: 13, fontWeight: 'bold', letterSpacing: '-0.01em' }}>
            {displayTrack?.title ?? (isEs ? 'Sin reproducción' : 'Nothing playing')}
          </div>
          <div style={{ ...lcd, fontSize: 10, opacity: 0.8 }}>
            {displayTrack?.artist ?? ''}
          </div>
          <div style={{ ...lcd, fontSize: 9, opacity: 0.6, display: 'flex', justifyContent: 'space-between' }}>
            <span>{isPlaying ? '▶' : (nowPlaying ? '⏸' : '—')}</span>
            <span>{isPlaying ? `${mm}:${ss}` : '--:--'}</span>
          </div>
        </div>
      </div>

      {/* ── Transport buttons ──────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 3,
        padding: '4px 8px 7px',
        borderTop: '1px solid #ACA899',
      }}>
        <W98Btn title={isEs ? 'Anterior' : 'Previous'}>⏮</W98Btn>
        <W98Btn title={isEs ? 'Rebobinar' : 'Rewind'}>⏪</W98Btn>
        <W98Btn title={isEs ? 'Parar' : 'Stop'}>⏹</W98Btn>
        <button
          title={isPlaying ? (isEs ? 'Reproduciendo' : 'Playing') : (isEs ? 'En pausa' : 'Paused')}
          style={{
            width: 34, height: 22,
            fontFamily: F, fontSize: 12,
            background: isPlaying ? '#D4D0C8' : '#E8E8E8',
            border: '2px solid',
            borderColor: '#FFFFFF #808080 #808080 #FFFFFF',
            cursor: 'default',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 0, color: '#000', flexShrink: 0,
          }}
        >
          {isPlaying ? '⏸' : '▶'}
        </button>
        <W98Btn title={isEs ? 'Avance rápido' : 'Fast forward'}>⏩</W98Btn>
        <W98Btn title={isEs ? 'Siguiente' : 'Next'}>⏭</W98Btn>
        <div style={{ flex: 1 }}/>
        <W98Btn title={isEs ? 'Expulsar' : 'Eject'}>⏏</W98Btn>
      </div>
    </div>
  );
}
