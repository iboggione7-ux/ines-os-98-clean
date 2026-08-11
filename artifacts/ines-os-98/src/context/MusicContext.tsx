import { createContext, useContext, useState, useCallback, ReactNode, useRef, useEffect } from 'react';

interface Track {
  id: string;
  title: string;
  artist: string;
}

interface MusicContextType {
  isPlaying: boolean;
  currentTrack: Track | null;
  tracks: Track[];
  progress: number;
  volume: number;
  play: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  setTrack: (trackId: string) => void;
  setVolume: (volume: number) => void;
  seek: (progress: number) => void;
}

const MusicContext = createContext<MusicContextType | undefined>(undefined);

const TRACKS: Track[] = [
  { id: 'song-01', title: 'Atelier Morning', artist: 'Inés Playlist' },
  { id: 'song-02', title: 'Silk & Thread', artist: 'Inés Playlist' },
  { id: 'song-03', title: 'Buenos Aires Dusk', artist: 'Inés Playlist' },
];

export function MusicProvider({ children }: { children: ReactNode }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(TRACKS[0]);
  const [progress, setProgress] = useState(0);
  const [volume, setVolumeState] = useState(0.3);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const progressIntervalRef = useRef<number | null>(null);

  // Initialize Web Audio API
  useEffect(() => {
    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    return () => {
      if (oscillatorRef.current) {
        oscillatorRef.current.stop();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  const play = useCallback(() => {
    if (!audioContextRef.current) return;

    // Create a simple ambient tone
    const ctx = audioContextRef.current;
    
    if (oscillatorRef.current) {
      oscillatorRef.current.stop();
    }

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(220, ctx.currentTime); // A3 note
    gainNode.gain.setValueAtTime(volume * 0.05, ctx.currentTime); // Very quiet
    
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    oscillator.start();
    
    oscillatorRef.current = oscillator;
    gainNodeRef.current = gainNode;
    
    setIsPlaying(true);

    // Simulate progress (each track is "3 minutes")
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    
    progressIntervalRef.current = window.setInterval(() => {
      setProgress(prev => {
        if (prev >= 180) { // 3 minutes
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
  }, [volume]);

  const pause = useCallback(() => {
    if (oscillatorRef.current) {
      oscillatorRef.current.stop();
      oscillatorRef.current = null;
    }
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const next = useCallback(() => {
    const currentIndex = TRACKS.findIndex(t => t.id === currentTrack?.id);
    const nextIndex = (currentIndex + 1) % TRACKS.length;
    setCurrentTrack(TRACKS[nextIndex]);
    setProgress(0);
    if (isPlaying) {
      pause();
      setTimeout(play, 100);
    }
  }, [currentTrack, isPlaying, pause, play]);

  const prev = useCallback(() => {
    const currentIndex = TRACKS.findIndex(t => t.id === currentTrack?.id);
    const prevIndex = currentIndex === 0 ? TRACKS.length - 1 : currentIndex - 1;
    setCurrentTrack(TRACKS[prevIndex]);
    setProgress(0);
    if (isPlaying) {
      pause();
      setTimeout(play, 100);
    }
  }, [currentTrack, isPlaying, pause, play]);

  const setTrack = useCallback((trackId: string) => {
    const track = TRACKS.find(t => t.id === trackId);
    if (track) {
      setCurrentTrack(track);
      setProgress(0);
      if (isPlaying) {
        pause();
        setTimeout(play, 100);
      }
    }
  }, [isPlaying, pause, play]);

  const setVolume = useCallback((newVolume: number) => {
    setVolumeState(newVolume);
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.setValueAtTime(newVolume * 0.05, audioContextRef.current?.currentTime || 0);
    }
  }, []);

  const seek = useCallback((newProgress: number) => {
    setProgress(newProgress);
  }, []);

  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, []);

  return (
    <MusicContext.Provider value={{
      isPlaying,
      currentTrack,
      tracks: TRACKS,
      progress,
      volume,
      play,
      pause,
      next,
      prev,
      setTrack,
      setVolume,
      seek,
    }}>
      {children}
    </MusicContext.Provider>
  );
}

export function useMusic() {
  const context = useContext(MusicContext);
  if (!context) {
    throw new Error('useMusic must be used within MusicProvider');
  }
  return context;
}
