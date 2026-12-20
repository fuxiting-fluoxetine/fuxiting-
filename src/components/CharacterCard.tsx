import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Share2, Copy, Check, MessageCircle, Volume2, VolumeX, Loader2 } from 'lucide-react';
import { Character } from '../types';
import { playPop, playUnlock, playError } from '../utils/audio';
import { buildCharacterWebUrl } from '../utils/characterLink';
import { PLOT_VOICE_EVENT, splitPlotIntoChunks, playVerbatimVietnameseTtsChunk } from '../utils/plotVoice';

interface CharacterCardProps {
  key?: string | number;
  character: Character;
  isOwner: boolean;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onDelete: (id: string) => void;
  onEdit: (character: Character) => void;
  onNominate: (id: string) => void;
  onTagClick?: (tag: string) => void;
  onCopyLink?: (characterName: string) => void;
  onOpenComments?: (character: Character) => void;
}

export default function CharacterCard({ character, isOwner, isAuthenticated, onRequireAuth, onDelete, onEdit, onNominate, onTagClick, onCopyLink, onOpenComments }: CharacterCardProps) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [shakeError, setShakeError] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const storyRef = useRef<HTMLDivElement>(null);
  const [showToast, setShowToast] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [showShareBox, setShowShareBox] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<'closed' | 'loading' | 'playing'>('closed');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isVoiceActiveRef = useRef(false);

  const shareWebUrl = buildCharacterWebUrl(character);

  const stopVoicePlayback = useCallback(() => {
    isVoiceActiveRef.current = false;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      ctx.close().catch(() => undefined);
    }
    setVoiceStatus('closed');
  }, []);

  const copyShareUrlToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(shareWebUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareWebUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedShareLink(true);
    setTimeout(() => setCopiedShareLink(false), 2000);
    onCopyLink?.(character.name);
  };

  useEffect(() => {
    if (!isAuthenticated) {
      setIsUnlocked(false);
      setShowPasswordForm(false);
      setShowShareBox(false);
      setIsExpanded(false);
      setIsDeleting(false);
      stopVoicePlayback();
    }
  }, [isAuthenticated, stopVoicePlayback]);

  useEffect(() => {
    const handleOtherVoiceStart = (event: Event) => {
      const customEvent = event as CustomEvent<{ characterId: string }>;
      if (customEvent.detail?.characterId !== character.id) {
        stopVoicePlayback();
      }
    };
    window.addEventListener(PLOT_VOICE_EVENT, handleOtherVoiceStart);
    return () => {
      window.removeEventListener(PLOT_VOICE_EVENT, handleOtherVoiceStart);
      stopVoicePlayback();
    };
  }, [character.id, stopVoicePlayback]);

  const handleToggleVoice = async () => {
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }

    if (voiceStatus !== 'closed') {
      stopVoicePlayback();
      return;
    }

    const plotText = (character.fullContent || character.desc || '').trim();
    if (!plotText) {
      setVoiceError('Nhân vật này chưa có nội dung cuộc đời để đọc.');
      setTimeout(() => setVoiceError(null), 3000);
      return;
    }

    window.dispatchEvent(
      new CustomEvent(PLOT_VOICE_EVENT, { detail: { characterId: character.id } })
    );

    const chunks = splitPlotIntoChunks(plotText, 1200);
    if (chunks.length === 0) return;

    const controller = new AbortController();
    abortControllerRef.current = controller;
    isVoiceActiveRef.current = true;
    setVoiceError(null);
    setVoiceStatus('loading');

    const player = new Audio();
    audioRef.current = player;

    const AudioCtxClass =
      typeof window !== 'undefined'
        ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    const audioCtx = AudioCtxClass ? new AudioCtxClass({ sampleRate: 24000 }) : null;
    audioCtxRef.current = audioCtx;

    try {
      for (let i = 0; i < chunks.length; i++) {
        if (!isVoiceActiveRef.current || controller.signal.aborted) break;

        await playVerbatimVietnameseTtsChunk(chunks[i], {
          signal: controller.signal,
          audioEl: player,
          audioCtx,
          onPlayingStart: () => {
            if (isVoiceActiveRef.current && !controller.signal.aborted) {
              setVoiceStatus('playing');
            }
          },
        });
      }

      if (isVoiceActiveRef.current) {
        stopVoicePlayback();
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || !isVoiceActiveRef.current) {
        return;
      }
      console.error('AI Voice error:', err);
      stopVoicePlayback();
      playError();
      setVoiceError(err?.message || 'Không thể phát giọng đọc AI lúc này!');
      setTimeout(() => setVoiceError(null), 6000);
    }
  };

  const handleShareButtonClick = async () => {
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setShowShareBox((prev) => !prev);
    await copyShareUrlToClipboard();
  };

  const handleRecommend = () => {
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    onNominate(character.id);
  };

  const isPrivate = character.privacy === 'private';

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (passwordInput === character.password) {
      setIsUnlocked(true);
      setShowPasswordForm(false);
      playUnlock();
    } else {
      setShakeError(true);
      playError();
      setTimeout(() => setShakeError(false), 500);
    }
  };

  const handleLockClick = () => {
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (isUnlocked) {
      setIsUnlocked(false);
      setPasswordInput('');
    } else {
      setShowPasswordForm(!showPasswordForm);
    }
  };

  const startDelete = () => {
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setIsDeleting(true);
  };

  const confirmDelete = () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    onDelete(character.id);
    setIsDeleting(false);
  };

  const cancelDelete = () => {
    playPop();
    setIsDeleting(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      whileHover={{ y: -5, scale: 1.02 }}
      transition={{ duration: 0.3 }}
      className={`relative bg-white border-3 border-pink-light rounded-[28px] p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group ${
        isPrivate ? 'border-amber-100 bg-amber-50/5' : 'hover:border-pink-medium hover:shadow-lg'
      }`}
    >
      {/* Badge riêng tư ở góc trên bên trái */}
      <div className="absolute top-5 left-5 bg-white/90 backdrop-blur-sm border border-pink-light rounded-full px-3 py-1 text-[10px] font-bold text-stone-500 flex items-center gap-1.5 z-20 shadow-sm">
        {isPrivate ? 'Riêng tư' : 'Công khai'}
      </div>

      {/* Nút share nhân vật và nút khóa ở góc trên bên phải */}
      <div className="absolute top-5 right-5 flex items-center gap-1.5 z-20">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          type="button"
          onClick={handleShareButtonClick}
          className="p-1.5 rounded-full bg-white/95 hover:bg-pink-light text-pink-dark border border-pink-light hover:border-pink-medium flex items-center justify-center transition-all cursor-pointer shadow-sm"
          title="Chia sẻ nhân vật"
          aria-label="Chia sẻ nhân vật"
        >
          <Share2 size={14} />
        </motion.button>

        {isPrivate && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleLockClick}
            className={`px-3 py-1 rounded-full flex items-center justify-center text-[10px] font-bold transition-all cursor-pointer shadow-md ${
              isUnlocked || isOwner
                ? 'bg-emerald-400 text-white'
                : 'bg-pink-medium text-white hover:bg-pink-dark'
            }`}
            title={isUnlocked ? 'Đã mở khóa. Nhấp để khóa lại.' : 'Nhấp để nhập mật khẩu mở khóa'}
          >
            {isUnlocked || isOwner ? 'Đã mở' : 'Khóa'}
          </motion.button>
        )}
      </div>

      {/* Khung sao chép liên kết nhân vật */}
      <AnimatePresence>
        {showShareBox && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            className="absolute top-14 right-4 left-4 bg-white/98 backdrop-blur-sm border-2 border-pink-medium rounded-2xl p-2.5 shadow-xl z-30"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-pink-dark">Liên kết nhân vật trên web</span>
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setShowShareBox(false);
                }}
                className="text-[10px] font-bold text-stone-400 hover:text-pink-dark cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <div className="flex items-center gap-1.5 bg-pink-light/20 border border-pink-light rounded-xl px-2.5 py-1.5">
              <input
                type="text"
                readOnly
                value={shareWebUrl}
                onFocus={(e) => e.target.select()}
                className="flex-1 bg-transparent text-[11px] font-medium text-stone-600 outline-none min-w-0"
              />
              <button
                type="button"
                onClick={() => {
                  playPop();
                  copyShareUrlToClipboard();
                }}
                className="p-1.5 bg-white hover:bg-pink-light text-pink-dark border border-pink-light rounded-lg cursor-pointer transition-colors shrink-0"
                title="Sao chép liên kết"
                aria-label="Sao chép liên kết"
              >
                {copiedShareLink ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-3">
        {/* Character Portrait Box */}
        <div className="relative w-full h-52 rounded-2xl overflow-hidden mt-6 border-2 border-pink-light bg-stone-50 shadow-inner">
          <AnimatePresence mode="wait">
            {character.imageUrl && !imgError ? (
              <motion.img
                key="real-image"
                src={character.imageUrl}
                alt={character.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onError={() => setImgError(true)}
              />
            ) : (
              <motion.div
                key="default-image"
                className="w-full h-full bg-gradient-to-tr from-pink-bg to-pink-light flex items-center justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <span className="text-xs font-bold text-pink-dark/60">Chưa có ảnh</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* AI Voice Speaker Icon near Character Image (Closed by default) */}
          {(character.fullContent || character.desc) && (
            <motion.button
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={handleToggleVoice}
              className={`absolute bottom-2.5 right-2.5 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-bold shadow-md backdrop-blur-sm transition-all cursor-pointer ${
                voiceStatus === 'closed'
                  ? 'bg-white/90 hover:bg-pink-light text-stone-500 hover:text-pink-dark border-pink-light'
                  : voiceStatus === 'loading'
                    ? 'bg-pink-light/95 text-pink-dark border-pink-medium'
                    : 'bg-pink-dark text-white border-pink-dark'
              }`}
              title={
                voiceStatus === 'closed'
                  ? 'Mở AI Voice đọc cuộc đời nhân vật'
                  : voiceStatus === 'loading'
                    ? 'Đang tạo giọng đọc AI...'
                    : 'Đang đọc - Nhấn để tắt'
              }
              aria-label={voiceStatus === 'closed' ? 'Mở AI Voice đọc cốt truyện' : 'Tắt AI Voice'}
            >
              {voiceStatus === 'loading' ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Đang tải...</span>
                </>
              ) : voiceStatus === 'playing' ? (
                <>
                  <Volume2 size={14} className="animate-pulse" />
                  <span>Đang đọc</span>
                </>
              ) : (
                <VolumeX size={15} />
              )}
            </motion.button>
          )}
        </div>

        {voiceError && (
          <div className="bg-red-50 border border-red-200 text-red-500 text-[10px] font-semibold rounded-xl px-2.5 py-1.5 text-center">
            {voiceError}
          </div>
        )}

        {/* Content & Descriptions depending on locked state */}
        <div className="flex flex-col gap-2.5 min-h-[140px] justify-start text-xs">
          
          {/* Tên */}
          <div className="flex items-center justify-center gap-1">
            <span className="font-bold text-pink-dark">Tên:</span>
            <span className="bg-red-50 text-red-500 px-2.5 py-0.5 rounded-md text-sm font-bold border border-red-200 shadow-2xs">{character.name}</span>
          </div>


          {/* Tags & Categories */}
          {((Array.isArray(character.categories) && character.categories.length > 0) || (Array.isArray(character.tags) && character.tags.length > 0) || character.topic || character.isTrending || character.isRecommended || character.isNew) ? (
            <div className="flex flex-wrap gap-1 items-center">
              <span className="font-bold text-pink-dark mr-1">Tags:</span>

              {Array.isArray(character.categories) && character.categories.map((cat) => (
                <span
                  key={cat}
                  className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-purple-200 shadow-2xs"
                >
                  {cat}
                </span>
              ))}
              
              {character.isTrending && (
                <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-amber-200 shadow-2xs flex items-center gap-0.5">
                  Xu hướng
                </span>
              )}
              {character.isRecommended && (
                <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-rose-200 shadow-2xs flex items-center gap-0.5">
                  Đề cử
                </span>
              )}
              {character.isNew && (
                <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-emerald-200 shadow-2xs flex items-center gap-0.5">
                  Mới đăng tải
                </span>
              )}

              {character.tags && character.tags.length > 0 ? (
                character.tags.map((tag, idx) => (
                  <button 
                    key={idx} 
                    type="button"
                    onClick={() => {
                      playPop();
                      if (!isAuthenticated) {
                        onRequireAuth();
                        return;
                      }
                      if (onTagClick) onTagClick(tag);
                    }}
                    className="bg-red-50 text-red-500 hover:bg-red-100 px-2 py-0.5 rounded-md text-[11px] font-bold border border-red-200 shadow-2xs cursor-pointer transition-colors"
                  >
                    {tag}
                  </button>
                ))
              ) : character.topic ? (
                <span className="bg-pink-light/65 text-pink-dark px-2 py-0.5 rounded-md text-[11px] font-bold border border-pink-medium/25 shadow-2xs">
                  #{character.topic}
                </span>
              ) : null}
            </div>
          ) : null}

          {/* Short Description */}
          {character.shortDesc && (
            <div className="text-stone-600 font-medium text-xs">
              <span className="font-bold text-pink-dark mr-1">Mô tả ngắn:</span>
              {character.shortDesc}
            </div>
          )}

          {/* Scrollable Rich Detailed Content Container */}
          {(character.fullContent || character.desc) && (
            <div className="flex flex-col">
              <span className="font-bold text-pink-dark mb-1">Cuộc đời của họ:</span>
              <div className="text-[11px] bg-[#fff9fa] p-2.5 rounded-xl border border-dashed border-pink-medium/60 whitespace-pre-wrap leading-relaxed text-stone-600">
                {isExpanded ? (
                  <div className="flex flex-col text-left">
                    <div 
                      ref={storyRef}
                      className="max-h-[380px] overflow-y-auto custom-scrollbar pr-1.5 scroll-smooth whitespace-pre-wrap leading-relaxed text-stone-600"
                    >
                      {character.fullContent || character.desc}
                    </div>
                    <div className="flex justify-between items-center mt-2 border-t border-pink-light/60 pt-2 text-[10px]">
                      <button
                        type="button"
                        onClick={() => {
                          playPop();
                          setIsExpanded(false);
                        }}
                        className="text-pink-dark font-bold hover:underline cursor-pointer"
                      >
                        Thu gọn
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playPop();
                          if (storyRef.current) {
                            storyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                          }
                        }}
                        className="text-pink-accent font-bold hover:underline cursor-pointer flex items-center gap-1"
                      >
                        Cuộn lên đầu truyện
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <span className="line-clamp-3">
                      {character.fullContent || character.desc}
                    </span>
                    {((character.fullContent || character.desc) || '').length > 100 && (
                      <button
                        type="button"
                        onClick={() => {
                          playPop();
                          if (!isAuthenticated) {
                            onRequireAuth();
                            return;
                          }
                          setIsExpanded(true);
                        }}
                        className="text-pink-dark font-bold hover:underline block mt-1 cursor-pointer text-left"
                      >
                        ...xem thêm
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Link / Password Form Section */}
          <div className="mt-auto pt-2 flex flex-col gap-1">
            {(character.linkUrl || (Array.isArray(character.extraLinks) && character.extraLinks.length > 0)) && (
              <span className="font-bold text-pink-dark">Liên kết:</span>
            )}
            <AnimatePresence mode="wait">
              {showPasswordForm ? (
                <motion.form
                  key="password-form"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  onSubmit={handleUnlockSubmit}
                  className={`w-full flex flex-col gap-2 p-2 bg-pink-light/10 rounded-2xl border border-pink-medium/50 ${
                    shakeError ? 'animate-bounce border-red-400' : ''
                  }`}
                >
                  <p className="text-[11px] font-bold text-pink-dark text-center">Mật khẩu để xem liên kết:</p>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      placeholder="Mật khẩu..."
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      required
                      className="flex-1 text-xs px-2.5 py-1.5 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium text-center bg-white"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="bg-pink-dark text-white hover:bg-pink-deep px-2.5 py-1.5 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                    >
                      OK
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playPop();
                        setShowPasswordForm(false);
                      }}
                      className="bg-stone-100 text-stone-500 hover:bg-stone-200 px-2.5 py-1.5 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                    >
                      Hủy
                    </button>
                  </div>
                  {shakeError && <span className="text-[10px] text-pink-deep font-bold text-center">Sai mật khẩu rồi bạn ơi!</span>}
                </motion.form>
              ) : (
                (character.linkUrl || character.creatorUrl || (Array.isArray(character.extraLinks) && character.extraLinks.length > 0)) ? (
                  <motion.div
                    key="link-button"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    {character.privacy === 'private' && !isUnlocked && !isOwner ? (
                      <button
                        type="button"
                        onClick={() => {
                          playPop();
                          if (!isAuthenticated) {
                            onRequireAuth();
                            return;
                          }
                          setShowPasswordForm(true);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-medium hover:bg-pink-dark text-white text-xs font-bold py-2 px-3 rounded-xl cursor-pointer transition-all shadow-xs hover:shadow-sm"
                      >
                        <span>Mở khóa liên kết</span>
                      </button>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {character.linkUrl && (
                          <a
                            href={character.linkUrl.startsWith('http') ? character.linkUrl : `https://${character.linkUrl}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              playPop();
                              if (!isAuthenticated) {
                                e.preventDefault();
                                onRequireAuth();
                              }
                            }}
                            className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-light border-2 border-pink-medium text-pink-dark hover:bg-pink-medium hover:text-white text-xs font-bold py-2.5 px-3 rounded-xl cursor-pointer transition-all shadow-xs hover:shadow-sm"
                          >
                            <span>GGAI studio</span>
                          </a>
                        )}
                        {Array.isArray(character.extraLinks) && character.extraLinks.map((extra, idx) => (
                          extra?.url ? (
                            <a
                              key={`${extra.url}-${idx}`}
                              href={extra.url.startsWith('http') ? extra.url : `https://${extra.url}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                playPop();
                                if (!isAuthenticated) {
                                  e.preventDefault();
                                  onRequireAuth();
                                }
                              }}
                              className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-light border-2 border-pink-medium text-pink-dark hover:bg-pink-medium hover:text-white text-xs font-bold py-2.5 px-3 rounded-xl cursor-pointer transition-all shadow-xs hover:shadow-sm"
                            >
                              <span>{extra.label?.trim() || `Liên kết ${idx + 1}`}</span>
                            </a>
                          ) : null
                        ))}
                        {(character.creatorUrl || "https://www.facebook.com/lynz.kawaii") && (
                          <a
                            href={(character.creatorUrl || "https://www.facebook.com/lynz.kawaii").startsWith('http') ? (character.creatorUrl || "https://www.facebook.com/lynz.kawaii") : `https://${character.creatorUrl || "https://www.facebook.com/lynz.kawaii"}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-light border-2 border-pink-medium text-pink-dark hover:bg-pink-medium hover:text-white text-xs font-bold py-2.5 px-3 rounded-xl cursor-pointer transition-all shadow-xs hover:shadow-sm"
                            onClick={(e) => {
                              playPop();
                              if (!isAuthenticated) {
                                e.preventDefault();
                                onRequireAuth();
                              }
                            }}
                          >
                            <span>Facebook creator</span>
                          </a>
                        )}
                      </div>
                    )}
                  </motion.div>
                ) : null
              )}
            </AnimatePresence>

            {/* Heart/Recommendation & Comment Buttons */}
            <div className="mt-2 flex items-center justify-center gap-6 relative">
              {!isOwner && (
                <button
                  type="button"
                  onClick={handleRecommend}
                  className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-pink-accent font-bold hover:text-pink-deep transition-colors cursor-pointer"
                >
                  <svg className="w-5 h-5 fill-pink-accent" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
                  <span>Đề cử: {character.nominations || 0}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playPop();
                  if (!isAuthenticated) {
                    onRequireAuth();
                    return;
                  }
                  onOpenComments?.(character);
                }}
                className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-pink-accent font-bold hover:text-pink-deep transition-colors cursor-pointer"
                title="Xem và viết bình luận"
              >
                <MessageCircle size={19} />
                <span>Bình luận: {Math.max(0, character.commentsCount || 0)}</span>
              </button>
            </div>
            
            {/* Toast */}
            <AnimatePresence>
              {showToast && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute bottom-16 left-4 right-4 bg-pink-dark text-white text-[10px] p-2 rounded-lg text-center font-bold z-50 shadow-md"
                >
                  Cảm ơn bạn đã đề cử!
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Action Footer (Delete, Edit or Confirmation dialogs) */}
      <div className="mt-4 pt-3.5 border-t border-dashed border-pink-light/80 flex justify-between items-center min-h-[36px]">
        <span className="text-[10px] text-stone-400 font-semibold">
          Đón lúc: {new Date(character.createdAt).toLocaleDateString('vi-VN')}
        </span>

        {/* Owner control buttons */}
        {isOwner && (
          <div className="flex gap-2">
            <AnimatePresence mode="wait">
              {isDeleting ? (
                <motion.div
                  key="confirm-delete"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="flex items-center gap-1 bg-red-50 p-1 rounded-xl border border-red-200"
                >
                  <span className="text-[10px] text-red-600 font-bold px-1">
                    Xóa?
                  </span>
                  <button
                    onClick={confirmDelete}
                    className="bg-red-500 text-white px-2 py-0.5 text-[10px] font-bold rounded-lg hover:bg-red-600 cursor-pointer transition-colors"
                    title="Xác nhận xóa"
                  >
                    Xóa
                  </button>
                  <button
                    onClick={cancelDelete}
                    className="bg-stone-100 text-stone-500 px-2 py-0.5 text-[10px] font-bold rounded-lg hover:bg-stone-200 cursor-pointer transition-colors"
                    title="Hủy"
                  >
                    Hủy
                  </button>
                </motion.div>
              ) : (
                <motion.div key="action-buttons" className="flex gap-1.5">
                  {/* Edit Character */}
                  <button
                    onClick={() => {
                      playPop();
                      onEdit(character);
                    }}
                    className="bg-amber-100 hover:bg-amber-200 text-amber-700 px-2.5 py-1 text-[11px] font-bold rounded-xl cursor-pointer transition-colors"
                    title="Sửa nhân vật"
                  >
                    Sửa
                  </button>
                  {/* Delete Character */}
                  <button
                    onClick={startDelete}
                    className="bg-pink-light hover:bg-red-50 text-pink-dark hover:text-red-500 px-2.5 py-1 text-[11px] font-bold rounded-xl cursor-pointer transition-colors"
                    title="Xóa nhân vật"
                  >
                    Xóa
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.div>
  );
}
