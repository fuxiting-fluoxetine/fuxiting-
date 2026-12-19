import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Volume2, VolumeX, Link as LinkIcon, Play, Trash2, X, Music } from 'lucide-react';
import { playPop, playSuccess, playError } from '../utils/audio';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const STORAGE_KEY = 'pink_bear_yt_music_url';

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Raw 11-character YouTube video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const normalized = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
        return vParam;
      }

      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
        const id = parts[1];
        return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch {
    // Fallback regex
    const match = trimmed.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([a-zA-Z0-9_-]{11})/);
    if (match && match[1]) return match[1];
  }

  return null;
}

let ytApiLoadingPromise: Promise<void> | null = null;

function loadYouTubeIframeAPI(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiLoadingPromise) return ytApiLoadingPromise;

  ytApiLoadingPromise = new Promise((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevCallback) prevCallback();
      resolve();
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });

  return ytApiLoadingPromise;
}

export default function YouTubeMusicBox() {
  const [savedUrl, setSavedUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [inputUrl, setInputUrl] = useState<string>(savedUrl);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const playerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeVideoId = extractYouTubeVideoId(savedUrl);

  const destroyPlayer = () => {
    if (playerRef.current && typeof playerRef.current.destroy === 'function') {
      try {
        playerRef.current.destroy();
      } catch {
        // ignore cleanup error
      }
      playerRef.current = null;
    }
  };

  const initAndPlayVideo = async (videoId: string, autoPlay: boolean) => {
    await loadYouTubeIframeAPI();
    if (!containerRef.current || !window.YT?.Player) return;

    if (playerRef.current && typeof playerRef.current.loadVideoById === 'function') {
      if (autoPlay) {
        playerRef.current.loadVideoById({ videoId });
        setIsPlaying(true);
      } else {
        playerRef.current.cueVideoById({ videoId });
        setIsPlaying(false);
      }
      return;
    }

    destroyPlayer();

    // Create a fresh target div inside containerRef because YT.Player replaces the target element with an iframe
    const target = document.createElement('div');
    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(target);

    playerRef.current = new window.YT.Player(target, {
      height: '1',
      width: '1',
      videoId,
      playerVars: {
        autoplay: autoPlay ? 1 : 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        loop: 1,
        playlist: videoId,
        playsinline: 1,
        modestbranding: 1,
        rel: 0,
      },
      events: {
        onReady: (event: any) => {
          event.target.setVolume(70);
          if (autoPlay) {
            event.target.playVideo();
          }
        },
        onStateChange: (event: any) => {
          const state = event.data;
          if (state === window.YT?.PlayerState?.PLAYING) {
            setIsPlaying(true);
          } else if (
            state === window.YT?.PlayerState?.PAUSED ||
            state === window.YT?.PlayerState?.ENDED
          ) {
            setIsPlaying(false);
          }
        },
        onError: () => {
          setIsPlaying(false);
          setErrorMsg('Không phát được âm thanh từ link YouTube này (có thể video bị chặn nhúng).');
        },
      },
    });
  };

  useEffect(() => {
    if (activeVideoId) {
      initAndPlayVideo(activeVideoId, false);
    }
    return () => {
      destroyPlayer();
    };
  }, []);

  const handleTogglePlay = async () => {
    playPop();
    if (!activeVideoId) {
      setErrorMsg(null);
      setIsOpen(true);
      return;
    }

    if (!playerRef.current) {
      await initAndPlayVideo(activeVideoId, true);
      return;
    }

    try {
      if (isPlaying) {
        playerRef.current.pauseVideo();
        setIsPlaying(false);
      } else {
        playerRef.current.playVideo();
        setIsPlaying(true);
      }
    } catch {
      await initAndPlayVideo(activeVideoId, true);
    }
  };

  const handleSubmitUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const videoId = extractYouTubeVideoId(inputUrl);
    if (!videoId) {
      playError();
      setErrorMsg('Link YouTube chưa hợp lệ! Hãy dán link dạng youtube.com/watch?v=... hoặc youtu.be/...');
      return;
    }

    playSuccess();
    const cleanedUrl = inputUrl.trim();
    setSavedUrl(cleanedUrl);
    try {
      localStorage.setItem(STORAGE_KEY, cleanedUrl);
    } catch {
      // ignore storage quota errors
    }

    await initAndPlayVideo(videoId, true);
    setIsOpen(false);
  };

  const handleClearUrl = () => {
    playPop();
    destroyPlayer();
    setSavedUrl('');
    setInputUrl('');
    setIsPlaying(false);
    setErrorMsg(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative flex items-center gap-1.5">
      {/* Hidden 1x1 audio-only YouTube player (no video visible) */}
      <div
        ref={containerRef}
        className="fixed -left-[9999px] -top-[9999px] w-px h-px opacity-0 pointer-events-none overflow-hidden"
        aria-hidden="true"
      />

      {/* Main Play/Pause Pill */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        type="button"
        onClick={handleTogglePlay}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full border-2 text-xs font-bold transition-all cursor-pointer shadow-xs ${
          isPlaying
            ? 'bg-pink-accent border-pink-dark text-white'
            : 'bg-white border-pink-light text-pink-accent hover:border-pink-medium'
        }`}
        title={activeVideoId ? (isPlaying ? 'Tạm dừng nhạc YouTube' : 'Phát âm thanh YouTube') : 'Dán link nhạc YouTube'}
      >
        {isPlaying ? (
          <>
            <Volume2 size={14} className="animate-bounce" />
            <span>Hộp Nhạc: Bật</span>
            <span className="flex gap-0.5 ml-0.5">
              <span className="w-1 h-2 bg-white animate-pulse"></span>
              <span className="w-1 h-3 bg-white animate-pulse delay-75"></span>
              <span className="w-1 h-1.5 bg-white animate-pulse delay-150"></span>
            </span>
          </>
        ) : (
          <>
            <VolumeX size={14} />
            <span>{activeVideoId ? 'Hộp Nhạc: Tắt' : 'Hộp Nhạc YT'}</span>
          </>
        )}
      </motion.button>

      {/* Button to paste/change YouTube link */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        type="button"
        onClick={() => {
          playPop();
          setErrorMsg(null);
          setInputUrl(savedUrl);
          setIsOpen((prev) => !prev);
        }}
        className={`p-1.5 rounded-full border-2 text-xs font-bold transition-all cursor-pointer shadow-xs ${
          isOpen || activeVideoId
            ? 'bg-pink-light border-pink-medium text-pink-dark'
            : 'bg-white border-pink-light text-pink-accent hover:border-pink-medium'
        }`}
        title="Dẫn link nhạc YouTube (chỉ lấy âm thanh)"
      >
        <LinkIcon size={13} />
      </motion.button>

      {/* Popover for pasting YouTube link */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            className="absolute top-full left-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl border-2 border-pink-medium p-3.5 shadow-xl z-50"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-pink-dark flex items-center gap-1.5">
                <Music size={13} className="text-pink-accent" />
                Nhạc YouTube (chỉ âm thanh)
              </span>
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setIsOpen(false);
                }}
                className="text-stone-400 hover:text-pink-dark cursor-pointer p-0.5"
              >
                <X size={14} />
              </button>
            </div>

            <form onSubmit={handleSubmitUrl} className="space-y-2">
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="Dán link YouTube (youtube.com / youtu.be)..."
                className="w-full px-3 py-2 border-2 border-pink-light rounded-xl text-xs font-medium text-stone-700 bg-pink-light/10 outline-none focus:border-pink-medium"
                autoFocus
              />

              {errorMsg && (
                <p className="text-[10px] text-red-500 font-semibold leading-snug">
                  {errorMsg}
                </p>
              )}

              <div className="flex gap-1.5">
                <button
                  type="submit"
                  className="flex-1 py-1.5 px-3 bg-pink-dark hover:bg-pink-deep text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <Play size={12} />
                  <span>Phát âm thanh</span>
                </button>
                {savedUrl && (
                  <button
                    type="button"
                    onClick={handleClearUrl}
                    className="py-1.5 px-2.5 bg-stone-100 hover:bg-red-50 text-stone-500 hover:text-red-500 text-xs font-bold rounded-xl flex items-center justify-center cursor-pointer transition-colors"
                    title="Xóa link nhạc"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
