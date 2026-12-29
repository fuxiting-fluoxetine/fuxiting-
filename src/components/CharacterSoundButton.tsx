import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { extractYouTubeSource, YouTubeSource } from './YouTubeMusicBox';
import { playPop } from '../utils/audio';

export const MAX_SOUND_DATA_URL_LENGTH = 500_000;
export const MAX_SOUND_FILE_BYTES = 350 * 1024; // ~350KB keeps base64 safely under 500KB & Firestore 1MB limit

let sharedYtPromise: Promise<void> | null = null;

function ensureYouTubeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (sharedYtPromise) return sharedYtPromise;

  sharedYtPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev();
      resolve();
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return sharedYtPromise;
}

export function resolveCharacterSoundType(
  soundUrl?: string,
  explicitType?: 'youtube' | 'audio'
): 'youtube' | 'audio' | null {
  const trimmed = (soundUrl || '').trim();
  if (!trimmed) return null;
  if (extractYouTubeSource(trimmed)) return 'youtube';
  if (explicitType === 'youtube') return null;
  return 'audio';
}

interface CharacterSoundButtonProps {
  soundUrl?: string;
  soundType?: 'youtube' | 'audio';
  soundName?: string;
  resetKey?: string;
  compact?: boolean;
  onError?: (msg: string) => void;
}

export default function CharacterSoundButton({
  soundUrl,
  soundType,
  soundName,
  resetKey,
  compact = false,
  onError,
}: CharacterSoundButtonProps) {
  const trimmedUrl = (soundUrl || '').trim();
  const resolvedType = resolveCharacterSoundType(trimmedUrl, soundType);

  // Always OFF/muted by default
  const [isPlaying, setIsPlaying] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<any>(null);

  const stopPlayback = () => {
    setIsPlaying(false);
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (ytPlayerRef.current && typeof ytPlayerRef.current.destroy === 'function') {
      try {
        ytPlayerRef.current.destroy();
      } catch {
        // ignore
      }
      ytPlayerRef.current = null;
    }
    if (ytContainerRef.current) {
      ytContainerRef.current.innerHTML = '';
    }
  };

  // Stop and reset to OFF whenever character changes or unmounts
  useEffect(() => {
    setErrorText(null);
    stopPlayback();
    return () => {
      stopPlayback();
    };
  }, [trimmedUrl, resolvedType, resetKey]);

  if (!trimmedUrl || !resolvedType) return null;

  const initYouTube = async (source: YouTubeSource) => {
    await ensureYouTubeApi();
    if (!ytContainerRef.current || !window.YT?.Player) {
      throw new Error('Không tải được trình phát YouTube!');
    }

    if (ytPlayerRef.current && typeof ytPlayerRef.current.destroy === 'function') {
      try {
        ytPlayerRef.current.destroy();
      } catch {
        // ignore
      }
      ytPlayerRef.current = null;
    }

    const target = document.createElement('div');
    ytContainerRef.current.innerHTML = '';
    ytContainerRef.current.appendChild(target);

    const playerVars: Record<string, any> = {
      autoplay: 1,
      controls: 0,
      disablekb: 1,
      fs: 0,
      loop: 1,
      playsinline: 1,
      modestbranding: 1,
      rel: 0,
    };

    const config: Record<string, any> = {
      height: '1',
      width: '1',
      playerVars,
      events: {
        onReady: (event: any) => {
          event.target.setVolume(75);
          event.target.playVideo();
        },
        onStateChange: (event: any) => {
          const state = event.data;
          if (state === window.YT?.PlayerState?.PLAYING) {
            setIsPlaying(true);
            setErrorText(null);
          } else if (state === window.YT?.PlayerState?.PAUSED) {
            setIsPlaying(false);
          }
        },
        onError: () => {
          const msg = 'Không phát được nhạc từ link YouTube này (có thể video bị chặn nhúng).';
          setErrorText(msg);
          setIsPlaying(false);
          onError?.(msg);
        },
      },
    };

    if (source.playlistId) {
      playerVars.listType = 'playlist';
      playerVars.list = source.playlistId;
      if (source.startIndex > 0) playerVars.index = source.startIndex;
      if (source.playlistId.startsWith('RD') && source.videoId) {
        config.videoId = source.videoId;
      }
    } else if (source.videoId) {
      config.videoId = source.videoId;
      playerVars.playlist = source.videoId;
    }

    ytPlayerRef.current = new window.YT.Player(target, config);
  };

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    playPop();
    setErrorText(null);

    if (isPlaying) {
      stopPlayback();
      return;
    }

    if (resolvedType === 'youtube') {
      const source = extractYouTubeSource(trimmedUrl);
      if (!source) {
        const msg = 'Link YouTube không hợp lệ!';
        setErrorText(msg);
        onError?.(msg);
        return;
      }
      setIsPlaying(true);
      try {
        await initYouTube(source);
      } catch (err: any) {
        const msg = err?.message || 'Không phát được âm thanh YouTube!';
        setErrorText(msg);
        setIsPlaying(false);
        onError?.(msg);
      }
      return;
    }

    // HTML5 Audio file / direct URL
    try {
      if (!audioRef.current) {
        const audio = new Audio(trimmedUrl);
        audio.loop = true;
        audio.volume = 0.85;
        audio.addEventListener('error', () => {
          const msg = 'Không phát được file âm thanh này!';
          setErrorText(msg);
          setIsPlaying(false);
          onError?.(msg);
        });
        audioRef.current = audio;
      } else if (audioRef.current.src !== trimmedUrl) {
        audioRef.current.src = trimmedUrl;
      }
      await audioRef.current.play();
      setIsPlaying(true);
    } catch {
      const msg = 'Trình duyệt chặn phát hoặc file âm thanh bị lỗi!';
      setErrorText(msg);
      setIsPlaying(false);
      onError?.(msg);
    }
  };

  const labelTitle = soundName
    ? `${isPlaying ? 'Tắt' : 'Bật'} âm thanh: ${soundName}`
    : isPlaying
    ? 'Tắt nhạc nhân vật'
    : 'Bật nhạc / âm thanh nhân vật';

  return (
    <div className="relative inline-flex items-center">
      {/* Hidden 1x1 YouTube audio iframe (only mounted while playing) */}
      <div
        ref={ytContainerRef}
        className="fixed -left-[9999px] -top-[9999px] w-px h-px opacity-0 pointer-events-none overflow-hidden"
        aria-hidden="true"
      />

      <button
        type="button"
        onClick={handleToggle}
        className={`inline-flex items-center gap-1 rounded-full border transition-all cursor-pointer shrink-0 ${
          compact ? 'p-1.5' : 'px-2.5 py-1 text-[10px] font-bold'
        } ${
          isPlaying
            ? 'bg-pink-accent border-pink-dark text-white shadow-xs'
            : 'bg-white hover:bg-pink-light/60 border-pink-light hover:border-pink-medium text-stone-500 hover:text-pink-dark'
        }`}
        title={errorText || labelTitle}
        aria-label={labelTitle}
        aria-pressed={isPlaying}
      >
        {isPlaying ? (
          <Volume2 size={compact ? 14 : 13} className="shrink-0 animate-pulse" />
        ) : (
          <VolumeX size={compact ? 14 : 13} className="shrink-0" />
        )}
        {!compact && <span className="hidden sm:inline">{isPlaying ? 'Đang phát' : 'Tắt tiếng'}</span>}
      </button>
    </div>
  );
}
