import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Copy, ExternalLink, Lock, MessageCircle, Share2, X } from 'lucide-react';
import { Character } from '../types';
import { playError, playPop, playUnlock } from '../utils/audio';
import { buildCharacterWebUrl } from '../utils/characterLink';
import {
  normalizeExternalUrl,
  normalizePasswordAnswer,
  parseLegacyQuestionToSteps,
  splitTextWithLinks,
} from '../utils/passwordAnswer';
import CharacterSoundButton from './CharacterSoundButton';
import { isCharacterNew, isCharacterTrending } from '../utils/characterStatus';

interface CharacterDetailModalProps {
  character: Character | null;
  isOwner: boolean;
  isAuthenticated: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
  onDelete: (id: string) => void;
  onEdit: (character: Character) => void;
  onNominate: (id: string) => void;
  onOpenComments: (character: Character) => void;
  onTagClick?: (tag: string) => void;
  onCopyLink?: (characterName: string) => void;
}

export default function CharacterDetailModal({
  character,
  isOwner,
  isAuthenticated,
  onClose,
  onRequireAuth,
  onDelete,
  onEdit,
  onNominate,
  onOpenComments,
  onTagClick,
  onCopyLink,
}: CharacterDetailModalProps) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [shakeError, setShakeError] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [showShareBox, setShowShareBox] = useState(false);
  const [isStoryExpanded, setIsStoryExpanded] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsUnlocked(false);
    setPasswordInput('');
    setShowPasswordForm(false);
    setShakeError(false);
    setIsDeleting(false);
    setImgError(false);
    setShowShareBox(false);
    setCopiedShareLink(false);
    setIsStoryExpanded(false);
  }, [character?.id, isAuthenticated]);

  useEffect(() => {
    if (!character) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [character, onClose]);

  if (!character) return null;

  const isPrivate = character.privacy === 'private';
  const shareWebUrl = buildCharacterWebUrl(character);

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

  const handleShareButtonClick = async () => {
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setShowShareBox((prev) => !prev);
    await copyShareUrlToClipboard();
  };

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    const storedPassword = character.password || '';
    const trimmedInput = passwordInput.trim();
    const hasQuestionOrSteps =
      !!character.passwordQuestion ||
      (Array.isArray(character.passwordSteps) && character.passwordSteps.length > 0);
    const isMatch =
      trimmedInput === storedPassword ||
      (hasQuestionOrSteps ? trimmedInput === normalizePasswordAnswer(storedPassword) : false);

    if (isMatch) {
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
      setShowPasswordForm((prev) => !prev);
    }
  };

  const creatorUrl = character.creatorUrl || 'https://www.facebook.com/lynz.kawaii';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-stone-900/40 backdrop-blur-xs"
          onClick={() => {
            playPop();
            onClose();
          }}
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ duration: 0.22 }}
          className="relative bg-white w-full max-w-lg rounded-[28px] border-3 border-pink-medium shadow-2xl z-10 max-h-[90vh] flex flex-col overflow-hidden"
        >
          {/* Sticky Top Bar */}
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-pink-light bg-pink-light/15 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 inline-flex items-center gap-1 ${
                  isPrivate
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-white border-pink-light text-stone-500'
                }`}
              >
                {isPrivate && <Lock size={10} />}
                {isPrivate ? 'Riêng tư' : 'Công khai'}
              </span>

              {isPrivate && (
                <button
                  type="button"
                  onClick={handleLockClick}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all cursor-pointer shadow-xs shrink-0 ${
                    isUnlocked || isOwner
                      ? 'bg-emerald-400 text-white'
                      : 'bg-pink-medium text-white hover:bg-pink-dark'
                  }`}
                  title={isUnlocked ? 'Đã mở khóa. Nhấp để khóa lại.' : 'Nhấp để mở khóa'}
                >
                  {isUnlocked || isOwner ? 'Đã mở' : 'Khóa'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {character.soundUrl && (
                <CharacterSoundButton
                  soundUrl={character.soundUrl}
                  soundType={character.soundType}
                  soundName={character.soundName}
                  resetKey={character.id}
                />
              )}
              <button
                type="button"
                onClick={handleShareButtonClick}
                className="p-1.5 rounded-full bg-white hover:bg-pink-light text-pink-dark border border-pink-light hover:border-pink-medium transition-colors cursor-pointer"
                title="Chia sẻ nhân vật"
                aria-label="Chia sẻ nhân vật"
              >
                <Share2 size={15} />
              </button>
              <button
                type="button"
                onClick={() => {
                  playPop();
                  onClose();
                }}
                className="p-1.5 rounded-full bg-white hover:bg-pink-light text-stone-500 hover:text-pink-dark border border-pink-light transition-colors cursor-pointer"
                title="Đóng"
                aria-label="Đóng chi tiết nhân vật"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Copyable Share Link Box */}
          <AnimatePresence>
            {showShareBox && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden border-b border-pink-light bg-pink-light/10 px-4 sm:px-5"
              >
                <div className="py-2.5 flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={shareWebUrl}
                    onFocus={(e) => e.target.select()}
                    className="flex-1 bg-white border border-pink-light rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-stone-600 outline-none min-w-0"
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
                    {copiedShareLink ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Scrollable Body */}
          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5 flex flex-col gap-3.5 text-xs"
          >
            {/* Full Portrait */}
            <div className="w-full h-60 sm:h-72 rounded-2xl overflow-hidden border-2 border-pink-light bg-stone-50 shadow-inner shrink-0">
              {character.imageUrl && !imgError ? (
                <img
                  src={character.imageUrl}
                  alt={character.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-tr from-pink-bg to-pink-light flex items-center justify-center">
                  <span className="text-xs font-bold text-pink-dark/60">Chưa có ảnh</span>
                </div>
              )}
            </div>

            {/* Name */}
            <div className="text-center">
              <span className="inline-block bg-red-50 text-red-500 px-3.5 py-1 rounded-xl text-base sm:text-lg font-bold border border-red-200 shadow-2xs">
                {character.name}
              </span>
            </div>

            {/* Categories & Tags */}
            {((Array.isArray(character.categories) && character.categories.length > 0) ||
              (Array.isArray(character.tags) && character.tags.length > 0) ||
              character.topic ||
              isCharacterTrending(character) ||
              character.isRecommended ||
              isCharacterNew(character)) && (
              <div className="flex flex-wrap gap-1.5 items-center justify-center">
                {Array.isArray(character.categories) &&
                  character.categories.map((cat) => (
                    <span
                      key={cat}
                      className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-purple-200"
                    >
                      {cat}
                    </span>
                  ))}
                {isCharacterTrending(character) && (
                  <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-amber-200">
                    Đang xu hướng
                  </span>
                )}
                {character.isRecommended && (
                  <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-rose-200">
                    Đề cử
                  </span>
                )}
                {isCharacterNew(character) && (
                  <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-emerald-200">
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
                        onTagClick?.(tag);
                        onClose();
                      }}
                      className="bg-red-50 text-red-500 hover:bg-red-100 px-2 py-0.5 rounded-md text-[11px] font-bold border border-red-200 cursor-pointer transition-colors"
                    >
                      {tag}
                    </button>
                  ))
                ) : character.topic ? (
                  <button
                    type="button"
                    onClick={() => {
                      playPop();
                      if (!isAuthenticated) {
                        onRequireAuth();
                        return;
                      }
                      onTagClick?.(character.topic || '');
                      onClose();
                    }}
                    className="bg-pink-light/65 hover:bg-pink-light text-pink-dark px-2 py-0.5 rounded-md text-[11px] font-bold border border-pink-medium/25 cursor-pointer transition-colors"
                  >
                    #{character.topic}
                  </button>
                ) : null}
              </div>
            )}

            {/* Short Description */}
            {character.shortDesc && (
              <div className="bg-pink-light/15 border border-pink-light rounded-2xl p-3 text-stone-700 leading-relaxed">
                <span className="font-bold text-pink-dark mr-1">Mô tả ngắn:</span>
                <span>{character.shortDesc}</span>
              </div>
            )}

            {/* Full Content / Story (shows first 12 words + ...xem thêm by default) */}
            {(character.fullContent || character.desc) && (() => {
              const rawStory = (character.fullContent || character.desc || '').trim();
              const words = rawStory.split(/\s+/).filter(Boolean);
              const needsTruncate = words.length > 12;
              const previewText = needsTruncate ? words.slice(0, 12).join(' ') : rawStory;

              return (
                <div className="flex flex-col gap-1">
                  <span className="font-bold text-pink-dark">Cuộc đời của họ:</span>
                  <div
                    role={needsTruncate ? 'button' : undefined}
                    tabIndex={needsTruncate ? 0 : undefined}
                    onClick={() => {
                      if (!needsTruncate) return;
                      if (window.getSelection()?.toString()) return;
                      playPop();
                      setIsStoryExpanded((prev) => !prev);
                    }}
                    onKeyDown={(e) => {
                      if (!needsTruncate) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        playPop();
                        setIsStoryExpanded((prev) => !prev);
                      }
                    }}
                    title={
                      needsTruncate
                        ? isStoryExpanded
                          ? 'Nhấn 1 lần để thu gọn'
                          : 'Nhấn để xem thêm'
                        : undefined
                    }
                    className={`text-xs bg-[#fff9fa] p-3 rounded-2xl border border-dashed border-pink-medium/60 whitespace-pre-wrap leading-relaxed text-stone-600 transition-colors ${
                      needsTruncate ? 'cursor-pointer hover:bg-pink-light/20 select-text' : ''
                    }`}
                  >
                    {isStoryExpanded || !needsTruncate ? (
                      <>
                        <span>{rawStory}</span>
                        {needsTruncate && (
                          <span className="block mt-2 text-right text-[10.5px] text-pink-dark/80 font-bold">
                            (Nhấn vào khung để thu gọn)
                          </span>
                        )}
                      </>
                    ) : (
                      <span>
                        {previewText}
                        <span className="text-pink-dark font-bold hover:underline">
                          ...xem thêm
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Links Section (Facebook creator stays unlocked even when character links are locked) */}
            <div className="flex flex-col gap-2 pt-1">
              <span className="font-bold text-pink-dark">Liên kết:</span>
              <AnimatePresence mode="wait">
                {showPasswordForm ? (
                  <motion.form
                    key="password-form"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    onSubmit={handleUnlockSubmit}
                    className={`w-full flex flex-col gap-2 p-2.5 bg-pink-light/10 rounded-2xl border border-pink-medium/50 ${
                      shakeError ? 'animate-bounce border-red-400' : ''
                    }`}
                  >
                    {(() => {
                      const stepsToDisplay =
                        Array.isArray(character.passwordSteps) && character.passwordSteps.length > 0
                          ? character.passwordSteps
                          : character.passwordQuestion
                            ? parseLegacyQuestionToSteps(character.passwordQuestion)
                            : [];

                      if (stepsToDisplay.length === 0) {
                        return (
                          <p className="text-[11px] font-bold text-pink-dark text-center">
                            Mật khẩu để xem liên kết:
                          </p>
                        );
                      }

                      return (
                        <div className="space-y-2">
                          <div className="space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar pr-0.5">
                            {stepsToDisplay.map((step, idx) => {
                              const resolvedLink = normalizeExternalUrl(step.link);
                              return (
                                <div
                                  key={idx}
                                  className="bg-white border border-pink-light rounded-xl px-3 py-2 text-left space-y-1.5 shadow-2xs"
                                >
                                  <div className="flex items-start gap-2">
                                    <span className="shrink-0 mt-0.5 bg-pink-light text-pink-dark text-[9.5px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap">
                                      Bước {idx + 1}
                                    </span>
                                    {step.instruction && (
                                      <p className="text-[11px] font-semibold text-stone-700 leading-relaxed whitespace-pre-wrap break-words flex-1 min-w-0">
                                        {splitTextWithLinks(step.instruction).map((seg, segIdx) =>
                                          seg.type === 'link' && seg.href ? (
                                            <a
                                              key={segIdx}
                                              href={seg.href}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                playPop();
                                              }}
                                              className={`inline-flex items-center gap-0.5 font-bold underline break-all transition-colors ${
                                                seg.isShopee
                                                  ? 'text-orange-600 hover:text-orange-700 decoration-orange-300'
                                                  : 'text-sky-600 hover:text-sky-700 decoration-sky-300'
                                              }`}
                                            >
                                              <span>{seg.value}</span>
                                              <ExternalLink size={10} className="inline shrink-0" />
                                            </a>
                                          ) : (
                                            <React.Fragment key={segIdx}>{seg.value}</React.Fragment>
                                          )
                                        )}
                                      </p>
                                    )}
                                  </div>

                                  {resolvedLink && (
                                    <a
                                      href={resolvedLink.href}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        playPop();
                                      }}
                                      className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-colors border ${
                                        resolvedLink.isShopee
                                          ? 'bg-orange-50 hover:bg-orange-100 text-orange-600 border-orange-200'
                                          : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200'
                                      }`}
                                    >
                                      <span>{resolvedLink.isShopee ? 'Mở link Shopee' : 'Mở liên kết'}</span>
                                      <ExternalLink size={11} className="shrink-0" />
                                    </a>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          <p className="text-[10px] font-semibold text-stone-400 text-center">
                            (Đáp án viết thường, không dấu, không cách)
                          </p>
                        </div>
                      );
                    })()}
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder={character.passwordQuestion ? 'Nhập đáp án...' : 'Mật khẩu...'}
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        required
                        className="flex-1 text-xs px-2.5 py-1.5 border-2 border-pink-light rounded-xl outline-none focus:border-pink-medium text-center bg-white"
                        autoFocus
                      />
                      <button
                        type="submit"
                        className="bg-pink-dark text-white hover:bg-pink-deep px-3 py-1.5 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                      >
                        OK
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playPop();
                          setShowPasswordForm(false);
                        }}
                        className="bg-stone-100 text-stone-500 hover:bg-stone-200 px-3 py-1.5 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                      >
                        Hủy
                      </button>
                    </div>
                    {shakeError && (
                      <span className="text-[10px] text-pink-deep font-bold text-center">
                        Sai đáp án rồi bạn ơi!
                      </span>
                    )}
                  </motion.form>
                ) : character.linkUrl ||
                  (Array.isArray(character.extraLinks) && character.extraLinks.length > 0) ? (
                  <motion.div
                    key="link-button"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    {isPrivate && !isUnlocked && !isOwner ? (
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
                        className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-medium hover:bg-pink-dark text-white text-xs font-bold py-2.5 px-3 rounded-xl cursor-pointer transition-all shadow-xs"
                      >
                        <Lock size={13} />
                        <span>Mở khóa liên kết</span>
                      </button>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {character.linkUrl && (
                          <a
                            href={
                              character.linkUrl.startsWith('http')
                                ? character.linkUrl
                                : `https://${character.linkUrl}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              playPop();
                              if (!isAuthenticated) {
                                e.preventDefault();
                                onRequireAuth();
                              }
                            }}
                            className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-light border-2 border-pink-medium text-pink-dark hover:bg-pink-medium hover:text-white text-xs font-bold py-2.5 px-3 rounded-xl cursor-pointer transition-all shadow-xs"
                          >
                            <span>GGAI studio</span>
                          </a>
                        )}
                        {Array.isArray(character.extraLinks) &&
                          character.extraLinks.map((extra, idx) =>
                            extra?.url ? (
                              <a
                                key={`${extra.url}-${idx}`}
                                href={
                                  extra.url.startsWith('http')
                                    ? extra.url
                                    : `https://${extra.url}`
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => {
                                  playPop();
                                  if (!isAuthenticated) {
                                    e.preventDefault();
                                    onRequireAuth();
                                  }
                                }}
                                className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-light border-2 border-pink-medium text-pink-dark hover:bg-pink-medium hover:text-white text-xs font-bold py-2.5 px-3 rounded-xl cursor-pointer transition-all shadow-xs"
                              >
                                <span>{extra.label?.trim() || `Liên kết ${idx + 1}`}</span>
                              </a>
                            ) : null
                          )}
                      </div>
                    )}
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* Facebook creator link always stays unlocked */}
              <a
                href={creatorUrl.startsWith('http') ? creatorUrl : `https://${creatorUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  playPop();
                  if (!isAuthenticated) {
                    e.preventDefault();
                    onRequireAuth();
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-light border-2 border-pink-medium text-pink-dark hover:bg-pink-medium hover:text-white text-xs font-bold py-2.5 px-3 rounded-xl cursor-pointer transition-all shadow-xs"
              >
                <span>Facebook creator</span>
              </a>
            </div>
            {/* Compact Nomination & Comment Row (inside scroll area so it never covers Cuộc đời của họ) */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  playPop();
                  if (!isAuthenticated) {
                    onRequireAuth();
                    return;
                  }
                  onNominate(character.id);
                }}
                className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-pink-light/30 hover:bg-pink-light/65 active:scale-95 border border-pink-medium/35 text-pink-accent hover:text-pink-deep font-bold text-xs transition-all cursor-pointer"
                title="Đề cử nhân vật"
              >
                <svg className="w-4 h-4 fill-pink-accent shrink-0" viewBox="0 0 24 24">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                <span>Đề cử: {Math.max(0, character.nominations || 0)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playPop();
                  if (!isAuthenticated) {
                    onRequireAuth();
                    return;
                  }
                  onOpenComments(character);
                }}
                className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-pink-light/30 hover:bg-pink-light/65 active:scale-95 border border-pink-medium/35 text-pink-accent hover:text-pink-deep font-bold text-xs transition-all cursor-pointer"
                title="Xem và viết bình luận"
              >
                <MessageCircle size={16} className="shrink-0" />
                <span>Bình luận: {Math.max(0, character.commentsCount || 0)}</span>
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="px-4 sm:px-5 py-3 border-t border-pink-light bg-pink-light/10 flex justify-between items-center gap-2 shrink-0">
            <span className="text-[11px] text-stone-400 font-semibold">
              Đón lúc: {new Date(character.createdAt).toLocaleDateString('vi-VN')}
            </span>

            {isOwner && (
              <div className="flex gap-2 items-center">
                {isDeleting ? (
                  <div className="flex items-center gap-1 bg-red-50 px-2 py-1 rounded-xl border border-red-200">
                    <span className="text-[10px] text-red-600 font-bold">Xóa?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(character.id);
                        setIsDeleting(false);
                        onClose();
                      }}
                      className="bg-red-500 text-white px-2 py-0.5 text-[10px] font-bold rounded-lg hover:bg-red-600 cursor-pointer"
                    >
                      Xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playPop();
                        setIsDeleting(false);
                      }}
                      className="bg-stone-100 text-stone-500 px-2 py-0.5 text-[10px] font-bold rounded-lg hover:bg-stone-200 cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        playPop();
                        onClose();
                        onEdit(character);
                      }}
                      className="bg-amber-100 hover:bg-amber-200 text-amber-700 px-3 py-1 text-[11px] font-bold rounded-xl cursor-pointer transition-colors"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playPop();
                        setIsDeleting(true);
                      }}
                      className="bg-pink-light hover:bg-red-50 text-pink-dark hover:text-red-500 px-3 py-1 text-[11px] font-bold rounded-xl cursor-pointer transition-colors"
                    >
                      Xóa
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
