import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link as LinkIcon, SkipBack, SkipForward, X } from 'lucide-react';
import { playPop, playSuccess, playError } from '../utils/audio';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const STORAGE_KEY = 'pink_bear_yt_music_url';

export interface YouTubeSource {
  videoId: string | null;
  playlistId: string | null;
  startIndex: number;
}

export function extractYouTubeSource(input: string): YouTubeSource | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Raw 11-character YouTube video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return { videoId: trimmed, playlistId: null, startIndex: 0 };
  }

  // Raw YouTube playlist ID (PL..., OLAK5uy_..., UU..., FL..., RD...)
  if (/^(PL|OLAK5uy_|UU|FL|RD)[a-zA-Z0-9_-]{8,}$/.test(trimmed)) {
    return { videoId: null, playlistId: trimmed, startIndex: 0 };
  }

  let videoId: string | null = null;
  let playlistId: string | null = null;
  let startIndex = 0;

  try {
    const normalized = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '');

    const listParam = url.searchParams.get('list');
    if (listParam && /^[a-zA-Z0-9_-]{10,}$/.test(listParam)) {
      playlistId = listParam;
    }

    const indexParam = Number(url.searchParams.get('index'));
    if (!Number.isNaN(indexParam) && indexParam > 0) {
      startIndex = Math.floor(indexParam - 1);
    }

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) {
        videoId = id;
      }
    } else if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
        videoId = vParam;
      } else {
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
          const id = parts[1];
          if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) {
            videoId = id;
          }
        }
      }
    }
  } catch {
    const videoMatch = trimmed.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([a-zA-Z0-9_-]{11})/);
    if (videoMatch && videoMatch[1]) videoId = videoMatch[1];

    const listMatch = trimmed.match(/[?&]list=([a-zA-Z0-9_-]{10,})/);
    if (listMatch && listMatch[1]) playlistId = listMatch[1];
  }

  if (!videoId && !playlistId) return null;
  return { videoId, playlistId, startIndex };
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

interface YouTubeMusicBoxProps {
  isAuthenticated: boolean;
  onRequireAuth: () => void;
}

export default function YouTubeMusicBox({ isAuthenticated, onRequireAuth }: YouTubeMusicBoxProps) {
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
  const activeSource = extractYouTubeSource(savedUrl);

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

  const initAndPlaySource = async (source: YouTubeSource, autoPlay: boolean) => {
    await loadYouTubeIframeAPI();
    if (!containerRef.current || !window.YT?.Player) return;

    destroyPlayer();

    const target = document.createElement('div');
    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(target);

    const playerVars: Record<string, any> = {
      autoplay: autoPlay ? 1 : 0,
      controls: 0,
      disablekb: 1,
      fs: 0,
      loop: 1,
      playsinline: 1,
      modestbranding: 1,
      rel: 0,
    };

    const playerConfig: Record<string, any> = {
      height: '1',
      width: '1',
      playerVars,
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
          setErrorMsg('Không phát được âm thanh từ link YouTube này (có thể video/playlist bị chặn nhúng).');
        },
      },
    };

    if (source.playlistId) {
      playerVars.listType = 'playlist';
      playerVars.list = source.playlistId;
      if (source.startIndex > 0) {
        playerVars.index = source.startIndex;
      }
      if (source.playlistId.startsWith('RD') && source.videoId) {
        playerConfig.videoId = source.videoId;
      }
    } else if (source.videoId) {
      playerConfig.videoId = source.videoId;
      playerVars.playlist = source.videoId;
    }

    playerRef.current = new window.YT.Player(target, playerConfig);
  };

  useEffect(() => {
    if (activeSource) {
      initAndPlaySource(activeSource, false);
    }
    return () => {
      destroyPlayer();
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setIsOpen(false);
      setIsPlaying(false);
      if (playerRef.current && typeof playerRef.current.pauseVideo === 'function') {
        try {
          playerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
    }
  }, [isAuthenticated]);

  const handleTogglePlay = async () => {
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!activeSource) {
      setErrorMsg(null);
      setInputUrl(savedUrl);
      setIsOpen(true);
      return;
    }

    if (isPlaying) {
      try {
        playerRef.current?.pauseVideo?.();
      } catch {
        // ignore
      }
      setIsPlaying(false);
      setIsOpen(false);
      return;
    }

    // Resume existing track AND show link input popover with X close button
    setErrorMsg(null);
    setInputUrl(savedUrl);
    setIsOpen(true);

    if (!playerRef.current) {
      await initAndPlaySource(activeSource, true);
      return;
    }

    try {
      playerRef.current.playVideo();
      setIsPlaying(true);
    } catch {
      await initAndPlaySource(activeSource, true);
    }
  };

  const handleSubmitUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    const parsedSource = extractYouTubeSource(inputUrl);
    if (!parsedSource) {
      playError();
      setErrorMsg(
        'Link YouTube chưa hợp lệ! Hãy dán link video (youtube.com/watch?v=..., youtu.be/...) hoặc playlist (youtube.com/playlist?list=...).'
      );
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

    await initAndPlaySource(parsedSource, true);
    setIsOpen(false);
  };

  const handleClearUrl = () => {
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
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

  const handleTrackStep = (direction: 'prev' | 'next') => {
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!playerRef.current) return;
    try {
      if (direction === 'prev' && typeof playerRef.current.previousVideo === 'function') {
        playerRef.current.previousVideo();
      } else if (direction === 'next' && typeof playerRef.current.nextVideo === 'function') {
        playerRef.current.nextVideo();
      }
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

      {/* Integrated Music Box + Link Icon Button */}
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
        title={
          activeSource
            ? isPlaying
              ? 'Tạm dừng nhạc YouTube'
              : 'Phát tiếp nhạc & mở khung dẫn link YouTube'
            : 'Dán link nhạc hoặc playlist YouTube'
        }
      >
        <LinkIcon size={13} className="shrink-0" />
        <span>{isPlaying ? 'Hộp Nhạc: Bật' : 'Hộp Nhạc: Tắt'}</span>
      </motion.button>

      {/* Playlist track controls */}
      {activeSource?.playlistId && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleTrackStep('prev')}
            className="p-1.5 rounded-full bg-white border-2 border-pink-light text-pink-dark hover:border-pink-medium hover:bg-pink-light/30 transition-all cursor-pointer shadow-xs"
            title="Bài trước trong playlist"
            aria-label="Bài trước trong playlist"
          >
            <SkipBack size={12} />
          </button>
          <button
            type="button"
            onClick={() => handleTrackStep('next')}
            className="p-1.5 rounded-full bg-white border-2 border-pink-light text-pink-dark hover:border-pink-medium hover:bg-pink-light/30 transition-all cursor-pointer shadow-xs"
            title="Bài tiếp theo trong playlist"
            aria-label="Bài tiếp theo trong playlist"
          >
            <SkipForward size={12} />
          </button>
        </div>
      )}

      {/* Popover for pasting YouTube link with X close button */}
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
                <LinkIcon size={13} />
                <span>Nhạc &amp; Playlist YouTube</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setIsOpen(false);
                }}
                className="p-1 rounded-full bg-pink-light/40 hover:bg-pink-light text-stone-500 hover:text-pink-dark cursor-pointer transition-colors"
                title="Đóng khung link"
                aria-label="Đóng khung link"
              >
                <X size={14} />
              </button>
            </div>

            <form onSubmit={handleSubmitUrl} className="space-y-2">
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="Dán link video hoặc playlist YouTube..."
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
                  <span>Phát âm thanh</span>
                </button>
                {savedUrl && (
                  <button
                    type="button"
                    onClick={handleClearUrl}
                    className="py-1.5 px-2.5 bg-stone-100 hover:bg-red-50 text-stone-500 hover:text-red-500 text-xs font-bold rounded-xl flex items-center justify-center cursor-pointer transition-colors"
                    title="Xóa link nhạc"
                  >
                    Xóa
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
