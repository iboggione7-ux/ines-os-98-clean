import { Play, Pause, SkipBack, SkipForward } from 'lucide-react';
import { useMusic } from '@/context/MusicContext';
import { Slider } from '@/components/ui/slider';
import { useLanguage } from '@/context/LanguageContext';

export function MediaPlayer() {
  const { isPlaying, currentTrack, tracks, progress, volume, play, pause, next, prev, setTrack, setVolume, seek } = useMusic();
  const { t } = useLanguage();

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div style={{ backgroundColor: '#3D1A2E', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, boxSizing: 'border-box' }}>

      {/* Album art + Track info side by side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div
          style={{
            width: '56px', height: '56px', flexShrink: 0,
            backgroundImage: 'url(https://picsum.photos/seed/album/320/320)',
            backgroundSize: 'cover', backgroundPosition: 'center',
            filter: 'blur(1px) brightness(0.7)',
          }}
        />
        <div style={{ overflow: 'hidden' }}>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: '13px', color: 'white', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {currentTrack?.title || 'No track'}
          </div>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: '11px', color: 'hsl(var(--accent))', marginTop: '2px' }}>
            {currentTrack?.artist || '—'}
          </div>
        </div>
      </div>

      {/* Progress */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <Slider
          value={[progress]}
          max={180}
          step={1}
          onValueChange={(values) => seek(values[0])}
          className="cursor-pointer"
          data-testid="slider-progress"
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'monospace', fontSize: '10px', color: 'rgba(255,255,255,0.6)' }}>
          <span>{formatTime(progress)}</span>
          <span>3:00</span>
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
        <button
          onClick={prev}
          className="bevel-raised hover:brightness-95 active:bevel-pressed"
          style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'hsl(var(--secondary))', cursor: 'default' }}
          data-testid="button-player-prev"
        >
          <SkipBack size={13} fill="currentColor" />
        </button>
        <button
          onClick={isPlaying ? pause : play}
          className="bevel-raised hover:brightness-95 active:bevel-pressed"
          style={{ width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'hsl(var(--primary))', color: 'white', cursor: 'default' }}
          data-testid="button-player-play-pause"
        >
          {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
        </button>
        <button
          onClick={next}
          className="bevel-raised hover:brightness-95 active:bevel-pressed"
          style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'hsl(var(--secondary))', cursor: 'default' }}
          data-testid="button-player-next"
        >
          <SkipForward size={13} fill="currentColor" />
        </button>
      </div>

      {/* Volume (no label to save space) */}
      <Slider
        value={[volume * 100]}
        max={100}
        step={1}
        onValueChange={(values) => setVolume(values[0] / 100)}
        className="cursor-pointer"
        data-testid="slider-volume"
      />

      {/* Playlist — flex:1 so it fills remaining height, covering the window's white background */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '5px', display: 'flex', flexDirection: 'column', gap: '1px', flex: 1 }}>
        <div style={{ fontFamily: 'sans-serif', fontSize: '10px', color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>{t('playlist')}</div>
        {tracks.map((track) => (
          <button
            key={track.id}
            onClick={() => setTrack(track.id)}
            style={{
              width: '100%', padding: '2px 8px', textAlign: 'left', cursor: 'default',
              backgroundColor: currentTrack?.id === track.id ? 'rgba(255,255,255,0.12)' : 'transparent',
              color: currentTrack?.id === track.id ? 'white' : 'rgba(255,255,255,0.7)',
              border: 'none', borderRadius: '2px',
            }}
            data-testid={`playlist-track-${track.id}`}
          >
            <span style={{ fontFamily: 'Georgia, serif', fontSize: '12px' }}>{track.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
