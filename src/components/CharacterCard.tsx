import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, Unlock, Trash2, Edit2, Check, X, ShieldAlert, Sparkle, ExternalLink } from 'lucide-react';
import { Character } from '../types';
import { playPop, playUnlock, playError } from '../utils/audio';
import { useFirebase } from '../FirebaseProvider';
import { auth } from '../firebase';

interface CharacterCardProps {
  key?: string | number;
  character: Character;
  isOwner: boolean;
  onDelete: (id: string) => void;
  onEdit: (character: Character) => void;
  onNominate: (id: string) => void;
  onTagClick?: (tag: string) => void;
}

export default function CharacterCard({ character, isOwner, onDelete, onEdit, onNominate, onTagClick }: CharacterCardProps) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [shakeError, setShakeError] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const storyRef = useRef<HTMLDivElement>(null);
  const [showToast, setShowToast] = useState(false);
  const [imgError, setImgError] = useState(false);
  const { user, signIn } = useFirebase();

  const handleRecommend = () => {
    playPop();
    onNominate(character.id);
  };

  const handleGGAILink = async () => {
    playPop();
    let currentUser = user;
    if (!currentUser) {
      try {
        await signIn();
        currentUser = auth.currentUser;
      } catch (e) {
        console.error('Sign in failed', e);
        return;
      }
    }
    
    if (currentUser) {
      const url = character.linkUrl.startsWith('http') ? character.linkUrl : `https://${character.linkUrl}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const isPrivate = character.privacy === 'private';

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
    if (isUnlocked) {
      setIsUnlocked(false);
      setPasswordInput('');
    } else {
      setShowPasswordForm(!showPasswordForm);
    }
  };

  const startDelete = () => {
    playPop();
    setIsDeleting(true);
  };

  const confirmDelete = () => {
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
      {/* Sparkly corner background effect */}
      <div className="absolute top-0 right-0 p-1 opacity-10 pointer-events-none text-pink-dark">
        <Sparkle size={50} />
      </div>

      {/* Badge riêng tư ở góc trên bên trái */}
      <div className="absolute top-5 left-5 bg-white/90 backdrop-blur-sm border border-pink-light rounded-full px-3 py-1 text-[10px] font-bold text-stone-500 flex items-center gap-1.5 z-20 shadow-sm">
        {isPrivate ? '🔑 Riêng tư' : '🌸 Công khai'}
      </div>

      {/* Icon ổ khóa hồng góc trên bên phải */}
      {isPrivate && (
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleLockClick}
          className={`absolute top-5 right-5 w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer z-20 shadow-md ${
            isUnlocked || isOwner
              ? 'bg-emerald-400 text-white'
              : 'bg-pink-medium text-white hover:bg-pink-dark'
          }`}
          title={isUnlocked ? 'Đã mở khóa. Nhấp để khóa lại.' : 'Nhấp để nhập mật khẩu mở khóa'}
        >
          {isUnlocked || isOwner ? <Unlock size={16} /> : <Lock size={16} />}
        </motion.button>
      )}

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
                <span className="text-6xl">{character.emoji || '🧸'}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Chú gấu hồng nhỏ đính kèm ở góc dưới bên phải bức ảnh */}
          <div className="absolute -bottom-1 -right-1 w-12 h-12 bg-pink-light border-4 border-pink-medium rounded-full flex items-center justify-center text-2xl shadow-md z-10">
            🧸
          </div>
        </div>

        {/* Content & Descriptions depending on locked state */}
        <div className="flex flex-col gap-2.5 min-h-[140px] justify-start text-xs">
          
          {/* Tên */}
          <div className="flex items-center justify-center gap-1">
            <span className="font-bold text-pink-dark">Tên:</span>
            <span className="bg-red-50 text-red-500 px-2.5 py-0.5 rounded-md text-sm font-bold border border-red-200 shadow-2xs">{character.name}</span>
          </div>


          {/* Tags */}
          {(character.tags?.length || character.topic || character.isTrending || character.isRecommended || character.isNew) ? (
            <div className="flex flex-wrap gap-1 items-center">
              <span className="font-bold text-pink-dark mr-1">Tags:</span>
              
              {character.isTrending && (
                <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-amber-200 shadow-2xs flex items-center gap-0.5">
                  Xu hướng 🔥
                </span>
              )}
              {character.isRecommended && (
                <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-rose-200 shadow-2xs flex items-center gap-0.5">
                  Đề cử 👍
                </span>
              )}
              {character.isNew && (
                <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md text-[11px] font-bold border border-emerald-200 shadow-2xs flex items-center gap-0.5">
                  Mới đăng tải 🌟
                </span>
              )}

              {character.tags && character.tags.length > 0 ? (
                character.tags.map((tag, idx) => (
                  <button 
                    key={idx} 
                    type="button"
                    onClick={() => {
                      playPop();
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
                        Cuộn lên đầu truyện ⬆️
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
            {character.linkUrl && <span className="font-bold text-pink-dark">Liên kết:</span>}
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
                      className="bg-pink-dark text-white hover:bg-pink-deep px-2.5 rounded-xl cursor-pointer transition-colors"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playPop();
                        setShowPasswordForm(false);
                      }}
                      className="bg-stone-100 text-stone-500 hover:bg-stone-200 px-2 rounded-xl cursor-pointer transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  {shakeError && <span className="text-[10px] text-pink-deep font-bold text-center">Sai mật khẩu rồi bạn ơi! 🥺</span>}
                </motion.form>
              ) : (
                (character.linkUrl || character.creatorUrl) ? (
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
                          setShowPasswordForm(true);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-medium hover:bg-pink-dark text-white text-xs font-bold py-2 px-3 rounded-xl cursor-pointer transition-all shadow-xs hover:shadow-sm"
                      >
                        <Lock size={12} />
                        <span>Mở khóa liên kết</span>
                      </button>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {character.linkUrl && (
                          <button
                            type="button"
                            onClick={handleGGAILink}
                            className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-light border-2 border-pink-medium text-pink-dark hover:bg-pink-medium hover:text-white text-xs font-bold py-2.5 px-3 rounded-xl cursor-pointer transition-all shadow-xs hover:shadow-sm"
                          >
                            <span>GGAI studio</span>
                          </button>
                        )}
                        {(character.creatorUrl || "https://www.facebook.com/lynz.kawaii") && (
                          <a
                            href={(character.creatorUrl || "https://www.facebook.com/lynz.kawaii").startsWith('http') ? (character.creatorUrl || "https://www.facebook.com/lynz.kawaii") : `https://${character.creatorUrl || "https://www.facebook.com/lynz.kawaii"}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full inline-flex items-center justify-center gap-1.5 bg-pink-light border-2 border-pink-medium text-pink-dark hover:bg-pink-medium hover:text-white text-xs font-bold py-2.5 px-3 rounded-xl cursor-pointer transition-all shadow-xs hover:shadow-sm"
                            onClick={() => playPop()}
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

            {/* Heart/Recommendation Button for visitors */}
            {!isOwner && (
              <button
                type="button"
                onClick={handleRecommend}
                className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-pink-accent font-bold hover:text-pink-deep mt-2 transition-colors relative"
              >
                <svg className="w-5 h-5 fill-pink-accent" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
                <span>Đề cử: {character.nominations || 0}</span>
              </button>
            )}
            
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
                  <span className="text-[9px] text-red-600 font-bold px-1 flex items-center gap-1">
                    <ShieldAlert size={9} /> Xóa?
                  </span>
                  <button
                    onClick={confirmDelete}
                    className="bg-red-500 text-white p-1 rounded-lg hover:bg-red-600 cursor-pointer transition-colors"
                    title="Xác nhận xóa"
                  >
                    <Check size={11} />
                  </button>
                  <button
                    onClick={cancelDelete}
                    className="bg-stone-100 text-stone-500 p-1 rounded-lg hover:bg-stone-200 cursor-pointer transition-colors"
                    title="Hủy"
                  >
                    <X size={11} />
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
                    className="bg-amber-100 hover:bg-amber-200 text-amber-600 p-1.5 rounded-xl cursor-pointer transition-colors"
                    title="Sửa nhân vật"
                  >
                    <Edit2 size={12} />
                  </button>
                  {/* Delete Character */}
                  <button
                    onClick={startDelete}
                    className="bg-pink-light hover:bg-red-50 text-pink-dark hover:text-red-500 p-1.5 rounded-xl cursor-pointer transition-colors"
                    title="Xóa nhân vật"
                  >
                    <Trash2 size={12} />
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
