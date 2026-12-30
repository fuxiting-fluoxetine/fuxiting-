import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Eye, Lock, MessageCircle, Share2, Volume2 } from 'lucide-react';
import { Character } from '../types';
import { playPop } from '../utils/audio';
import { buildCharacterWebUrl } from '../utils/characterLink';
import { isCharacterNew, isCharacterTrending } from '../utils/characterStatus';

interface CharacterCardProps {
  key?: string | number;
  character: Character;
  isOwner: boolean;
  isHighlighted?: boolean;
  isNameUnderlined?: boolean;
  isAuthenticated: boolean;
  cardRef?: (el: HTMLDivElement | null) => void;
  onRequireAuth: () => void;
  onOpenDetail: (character: Character) => void;
  onTagClick?: (tag: string) => void;
  onNominate: (id: string) => void;
  onOpenComments: (character: Character) => void;
  onCopyLink?: (characterName: string) => void;
}

export default function CharacterCard({
  character,
  isHighlighted = false,
  isNameUnderlined = false,
  isAuthenticated,
  cardRef,
  onRequireAuth,
  onOpenDetail,
  onTagClick,
  onNominate,
  onOpenComments,
  onCopyLink,
}: CharacterCardProps) {
  const [imgError, setImgError] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const isPrivate = character.privacy === 'private';

  const handleOpenDetail = () => {
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    onOpenDetail(character);
  };

  const handleShareClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    playPop();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    const shareWebUrl = buildCharacterWebUrl(character);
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
    window.setTimeout(() => setCopiedShareLink(false), 1800);
    onCopyLink?.(character.name);
  };

  const summaryText = (character.shortDesc || character.desc || '').trim();

  return (
    <motion.div
      ref={cardRef}
      data-character-id={character.id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94 }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.25 }}
      className={`relative bg-white border-2 rounded-2xl sm:rounded-3xl p-2.5 sm:p-3.5 transition-all flex flex-col gap-2 overflow-hidden group ${
        isHighlighted
          ? 'border-pink-dark ring-4 ring-pink-medium/60 shadow-xl'
          : isPrivate
            ? 'border-amber-200 bg-amber-50/10 shadow-xs hover:shadow-md'
            : 'border-pink-light shadow-xs hover:shadow-md hover:border-pink-medium'
      }`}
    >
      {/* Compact Portrait */}
      <div className="relative w-full h-32 sm:h-40 rounded-xl sm:rounded-2xl overflow-hidden border border-pink-light bg-stone-50 shadow-inner">
        <button
          type="button"
          onClick={handleOpenDetail}
          className="w-full h-full cursor-pointer block text-left"
          aria-label={`Xem chi tiết ${character.name}`}
        >
          {character.imageUrl && !imgError ? (
            <img
              src={character.imageUrl}
              alt={character.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-tr from-pink-bg to-pink-light flex items-center justify-center">
              <span className="text-[11px] font-bold text-pink-dark/60">Chưa có ảnh</span>
            </div>
          )}
        </button>

        <span
          className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold shadow-xs backdrop-blur-sm border inline-flex items-center gap-1 pointer-events-none ${
            isPrivate
              ? 'bg-amber-50/95 border-amber-200 text-amber-700'
              : 'bg-white/90 border-pink-light text-stone-500'
          }`}
        >
          {isPrivate && <Lock size={9} />}
          {isPrivate ? 'Riêng tư' : 'Công khai'}
        </span>

        <button
          type="button"
          onClick={handleShareClick}
          className="absolute top-2 right-2 p-1.5 rounded-full bg-white/95 hover:bg-pink-light text-pink-dark border border-pink-light hover:border-pink-medium shadow-xs backdrop-blur-sm transition-colors cursor-pointer flex items-center justify-center"
          title="Chia sẻ nhân vật"
          aria-label={`Chia sẻ ${character.name}`}
        >
          {copiedShareLink ? (
            <Check size={12} className="text-emerald-600" />
          ) : (
            <Share2 size={12} />
          )}
        </button>

        {character.soundUrl && (
          <button
            type="button"
            onClick={handleOpenDetail}
            className="absolute bottom-2 left-2 p-1.5 rounded-full bg-white/95 hover:bg-pink-light text-pink-dark border border-pink-light hover:border-pink-medium shadow-xs backdrop-blur-sm transition-colors cursor-pointer flex items-center justify-center"
            title="Nhân vật có nhạc / âm thanh — nhấn để mở và bật loa"
            aria-label={`Mở ${character.name} để nghe âm thanh`}
          >
            <Volume2 size={12} />
          </button>
        )}
      </div>

      {/* Character Name (click to view full details, underlines once clicked) */}
      <div className="flex flex-col gap-1.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={handleOpenDetail}
          className="text-left w-fit max-w-full cursor-pointer group/name"
          title={`Xem đầy đủ thông tin về ${character.name}`}
        >
          <span
            className={`inline-block bg-red-50 group-hover/name:bg-pink-dark text-red-500 group-hover/name:text-white px-2.5 py-0.5 rounded-lg text-xs sm:text-sm font-bold border border-red-200 group-hover/name:border-pink-dark shadow-2xs transition-all truncate max-w-full ${
              isNameUnderlined ? 'underline underline-offset-2 decoration-2' : ''
            }`}
          >
            {character.name}
          </span>
        </button>

        {/* Short Description */}
        {summaryText && (
          <p className="text-[11px] sm:text-xs text-stone-600 font-medium leading-snug line-clamp-2 break-words">
            {summaryText}
          </p>
        )}

        {/* Tags & Categories */}
        {((Array.isArray(character.categories) && character.categories.length > 0) ||
          (Array.isArray(character.tags) && character.tags.length > 0) ||
          character.topic ||
          isCharacterTrending(character) ||
          character.isRecommended ||
          isCharacterNew(character)) && (
          <div className="flex flex-wrap gap-1 items-center pt-0.5">
            {Array.isArray(character.categories) &&
              character.categories.map((cat) => (
                <span
                  key={cat}
                  className="bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded-md text-[10px] font-bold border border-purple-200"
                >
                  {cat}
                </span>
              ))}

            {isCharacterTrending(character) && (
              <span className="bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded-md text-[10px] font-bold border border-amber-200">
                Đang xu hướng
              </span>
            )}
            {character.isRecommended && (
              <span className="bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded-md text-[10px] font-bold border border-rose-200">
                Đề cử
              </span>
            )}
            {isCharacterNew(character) && (
              <span className="bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded-md text-[10px] font-bold border border-emerald-200">
                Mới
              </span>
            )}

            {character.tags && character.tags.length > 0 ? (
              character.tags.map((tag, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playPop();
                    if (!isAuthenticated) {
                      onRequireAuth();
                      return;
                    }
                    onTagClick?.(tag);
                  }}
                  title={`Lọc theo ${tag}`}
                  className="bg-red-50 text-red-500 hover:bg-red-100 px-1.5 py-0.5 rounded-md text-[10px] font-bold border border-red-200 cursor-pointer transition-colors"
                >
                  {tag}
                </button>
              ))
            ) : character.topic ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playPop();
                  if (!isAuthenticated) {
                    onRequireAuth();
                    return;
                  }
                  onTagClick?.(character.topic || '');
                }}
                title={`Lọc theo #${character.topic}`}
                className="bg-pink-light/65 hover:bg-pink-light text-pink-dark px-1.5 py-0.5 rounded-md text-[10px] font-bold border border-pink-medium/25 cursor-pointer transition-colors"
              >
                #{character.topic}
              </button>
            ) : null}
          </div>
        )}

        {/* Nomination, Comments & View Count Section (visible to both owner and guests) */}
        <div className="mt-auto pt-1.5 border-t border-dashed border-pink-light/80 flex flex-col gap-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playPop();
                if (!isAuthenticated) {
                  onRequireAuth();
                  return;
                }
                onNominate(character.id);
              }}
              className="inline-flex items-center justify-center gap-1 py-1 px-2 rounded-lg bg-pink-light/25 hover:bg-pink-light/60 active:scale-95 border border-pink-light/70 text-pink-accent hover:text-pink-deep transition-all cursor-pointer min-w-0"
              title="Đề cử nhân vật"
            >
              <svg className="w-3.5 h-3.5 fill-pink-accent shrink-0" viewBox="0 0 24 24">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
              <span className="text-[10px] sm:text-[10.5px] font-bold leading-none whitespace-nowrap">
                Đề cử: {Math.max(0, character.nominations || 0)}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playPop();
                if (!isAuthenticated) {
                  onRequireAuth();
                  return;
                }
                onOpenComments(character);
              }}
              className="inline-flex items-center justify-center gap-1 py-1 px-2 rounded-lg bg-pink-light/25 hover:bg-pink-light/60 active:scale-95 border border-pink-light/70 text-pink-accent hover:text-pink-deep transition-all cursor-pointer min-w-0"
              title="Xem và viết bình luận"
            >
              <MessageCircle size={14} className="shrink-0" />
              <span className="text-[10px] sm:text-[10.5px] font-bold leading-none whitespace-nowrap">
                Bình luận: {Math.max(0, character.commentsCount || 0)}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-end pr-0.5">
            <span
              className="inline-flex items-center gap-1 text-[10px] text-stone-400 font-bold"
              title="Lượt truy cập"
            >
              <Eye size={12} className="shrink-0" />
              <span>{Math.max(0, character.viewsCount || 0)}</span>
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
