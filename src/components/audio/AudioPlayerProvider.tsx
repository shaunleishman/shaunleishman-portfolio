"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

export const PLAYBACK_RATES = [1, 1.25, 1.5, 2] as const;

export type AudioTrack = {
  slug: string;
  src: string;
  title: string;
  narrator: string;
  /** Link back to the article this audio belongs to. */
  href: string;
  /** Article thumbnail shown in the floating player. */
  thumbnail?: string;
  /** Normalised waveform peaks (0-100). */
  peaks: number[];
  /** Total duration in seconds (from the generated peaks file). */
  duration: number;
};

type AudioPlayerContextValue = {
  track: AudioTrack | null;
  /** True once playback has been started at least once (drives the floating bar). */
  activated: boolean;
  isPlaying: boolean;
  /** Media length in seconds. The playhead is `useAudioCurrentTime`. */
  duration: number;
  playbackRate: number;
  isActive: (slug: string) => boolean;
  play: (track: AudioTrack, startRatio?: number) => void;
  toggle: (track: AudioTrack) => void;
  seekToRatio: (ratio: number) => void;
  rewind: (seconds?: number) => void;
  cycleRate: () => void;
  close: () => void;
};

/**
 * Playhead time stays outside provider state. `timeupdate` fires several
 * times a second, and a state update here re-renders the site layout for
 * the whole narration. The article player and the floating bar subscribe.
 * Rewind, seek, and loaded metadata publish as well: a paused element does
 * not fire `timeupdate`, so the bars would otherwise stay put.
 */
let audioCurrentTime = 0;
const audioCurrentTimeListeners = new Set<() => void>();

export function publishAudioCurrentTime(time: number) {
  if (!Number.isFinite(time) || time < 0) return;
  if (audioCurrentTime === time) return;
  audioCurrentTime = time;
  audioCurrentTimeListeners.forEach((listener) => listener());
}

function subscribeAudioCurrentTime(listener: () => void) {
  audioCurrentTimeListeners.add(listener);
  return () => {
    audioCurrentTimeListeners.delete(listener);
  };
}

export function useAudioCurrentTime() {
  return useSyncExternalStore(
    subscribeAudioCurrentTime,
    () => audioCurrentTime,
    () => 0,
  );
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function useAudioPlayer() {
  const value = useContext(AudioPlayerContext);
  if (!value) {
    throw new Error("useAudioPlayer must be used within an AudioPlayerProvider");
  }
  return value;
}

function clampRatio(ratio: number) {
  return Math.min(1, Math.max(0, ratio));
}

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const loadedSrcRef = useRef<string | null>(null);
  const pendingSeekRef = useRef<number | null>(null);

  const [track, setTrack] = useState<AudioTrack | null>(null);
  const [activated, setActivated] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [rateIndex, setRateIndex] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.playbackRate = PLAYBACK_RATES[rateIndex];
  }, [rateIndex]);

  const play = useCallback(
    (next: AudioTrack, startRatio?: number) => {
      const audio = audioRef.current;
      if (!audio) return;

      if (loadedSrcRef.current !== next.src) {
        const ratio = startRatio == null ? null : clampRatio(startRatio);
        // A cached file fires loadedmetadata inside the src assignment.
        // The ratio has to be stored first, or that click starts at 0:00.
        pendingSeekRef.current = ratio;
        audio.src = next.src;
        loadedSrcRef.current = next.src;
        setTrack(next);
        setDuration(next.duration || 0);
        if (pendingSeekRef.current != null && next.duration) {
          publishAudioCurrentTime(pendingSeekRef.current * next.duration);
        } else if (ratio == null) {
          publishAudioCurrentTime(0);
        }
      } else if (startRatio != null) {
        const ratio = clampRatio(startRatio);
        if (audio.duration) {
          audio.currentTime = ratio * audio.duration;
          pendingSeekRef.current = null;
          publishAudioCurrentTime(audio.currentTime);
        } else {
          pendingSeekRef.current = ratio;
          if (next.duration) publishAudioCurrentTime(ratio * next.duration);
        }
      }

      audio.playbackRate = PLAYBACK_RATES[rateIndex];
      // An interrupted play() rejects. Leaving that promise unhandled
      // surfaces in the console; pause and play events still own isPlaying.
      void audio.play().catch(() => undefined);
      setActivated(true);
    },
    [rateIndex],
  );

  const toggle = useCallback(
    (next: AudioTrack) => {
      const audio = audioRef.current;
      if (!audio) return;
      if (loadedSrcRef.current === next.src && !audio.paused) {
        audio.pause();
      } else {
        play(next);
      }
    },
    [play],
  );

  const seekToRatio = useCallback((ratio: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const total = audio.duration || 0;
    if (!total) return;
    const clamped = clampRatio(ratio);
    audio.currentTime = clamped * total;
    publishAudioCurrentTime(audio.currentTime);
  }, []);

  const rewind = useCallback((seconds = 15) => {
    const audio = audioRef.current;
    if (!audio) return;
    const now = audio.currentTime;
    if (!Number.isFinite(now)) return;
    audio.currentTime = Math.max(0, now - seconds);
    publishAudioCurrentTime(audio.currentTime);
  }, []);

  const cycleRate = useCallback(() => {
    setRateIndex((index) => (index + 1) % PLAYBACK_RATES.length);
  }, []);

  const close = useCallback(() => {
    const audio = audioRef.current;
    if (audio) audio.pause();
    setActivated(false);
    setIsPlaying(false);
  }, []);

  const isActive = useCallback((slug: string) => track?.slug === slug, [track]);

  const value = useMemo<AudioPlayerContextValue>(
    () => ({
      track,
      activated,
      isPlaying,
      duration,
      playbackRate: PLAYBACK_RATES[rateIndex],
      isActive,
      play,
      toggle,
      seekToRatio,
      rewind,
      cycleRate,
      close,
    }),
    [
      track,
      activated,
      isPlaying,
      duration,
      rateIndex,
      isActive,
      play,
      toggle,
      seekToRatio,
      rewind,
      cycleRate,
      close,
    ],
  );

  return (
    <AudioPlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="metadata"
        onLoadedMetadata={(event) => {
          const audio = event.currentTarget;
          setDuration(audio.duration);
          const ratio = pendingSeekRef.current;
          if (ratio != null && audio.duration) {
            audio.currentTime = clampRatio(ratio) * audio.duration;
            pendingSeekRef.current = null;
          }
          publishAudioCurrentTime(audio.currentTime);
        }}
        onTimeUpdate={(event) => publishAudioCurrentTime(event.currentTarget.currentTime)}
        onPlay={() => setIsPlaying(true)}
        onPause={(event) => {
          publishAudioCurrentTime(event.currentTarget.currentTime);
          setIsPlaying(false);
        }}
        onEnded={(event) => {
          publishAudioCurrentTime(event.currentTarget.currentTime);
          setIsPlaying(false);
        }}
      />
    </AudioPlayerContext.Provider>
  );
}
