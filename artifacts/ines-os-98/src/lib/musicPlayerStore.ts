/**
 * Lightweight pub/sub store that bridges the Music window's audio state
 * to any other component (e.g. the CDPlayer desktop widget) without
 * requiring a full React context re-render tree.
 *
 * Music.tsx writes here whenever playback starts, pauses, or ends.
 * CDPlayer.tsx (and anything else) subscribes and reacts.
 */

export interface NowPlayingTrack {
  title: string;
  artist: string;
  art: string;
}

type Listener = (track: NowPlayingTrack | null, isPlaying: boolean) => void;

let _track: NowPlayingTrack | null = null;
let _isPlaying = false;
/** Returns the current elapsed seconds from the real HTMLAudioElement. */
let _getElapsed: (() => number) | null = null;

const _listeners = new Set<Listener>();

function _notify() {
  _listeners.forEach(l => l(_track, _isPlaying));
}

/** Called by Music.tsx whenever playback state changes. */
export function setNowPlaying(
  track: NowPlayingTrack | null,
  isPlaying: boolean,
  getElapsed?: () => number,
): void {
  _track = track;
  _isPlaying = isPlaying;
  _getElapsed = getElapsed ?? null;
  _notify();
}

/** Snapshot read — useful for initialising component state. */
export function getNowPlayingSnapshot(): { track: NowPlayingTrack | null; isPlaying: boolean } {
  return { track: _track, isPlaying: _isPlaying };
}

/** Read live elapsed seconds straight from the audio element. */
export function getElapsedSeconds(): number {
  return _getElapsed ? Math.floor(_getElapsed()) : 0;
}

/** Subscribe to state changes; returns an unsubscribe function. */
export function subscribe(listener: Listener): () => void {
  _listeners.add(listener);
  return () => _listeners.delete(listener);
}
