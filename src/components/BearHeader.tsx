import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { playGiggle, playPop, playSuccess, playError } from '../utils/audio';
import { safeGetItem, safeSetItem } from '../utils/storage';

// Assuming Character interface needs to be imported or defined here
import { Character } from '../types';

interface BearHeaderProps {
  characters: Character[];
  onSelectCharacter?: (name: string) => void;
  user?: any;
  onRequireAuth?: () => void;
}

export default function BearHeader({ characters, onSelectCharacter, user, onRequireAuth }: BearHeaderProps) {
  const [isGiggling, setIsGiggling] = useState(false);
  const [rawClickCount, setRawClickCount] = useState(0);
  const [randomChars, setRandomChars] = useState<Character[]>([]);
  const [isExploded, setIsExploded] = useState(false);
  const [isSleeping, setIsSleeping] = useState(() => {
    return false;
  });
  const [hasNoMatch, setHasNoMatch] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showAccountBanner, setShowAccountBanner] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowAccountBanner(false);
    }, 4400);
    return () => clearTimeout(timer);
  }, []);

  // --- Sync Bear State when User changes ---
  useEffect(() => {
    setRawClickCount(0);
    setRandomChars([]);
    setHasNoMatch(false);

    const storageKey = user ? `last_exploded_date_${user.uid}` : 'last_exploded_date';
    const isExplodedToday = safeGetItem(storageKey) === new Date().toDateString();
    setIsSleeping(isExplodedToday);
  }, [user]);

  const handleBearClick = () => {
    if (!user) {
      playPop();
      onRequireAuth?.();
      return;
    }
    // Check if user already exploded it today
    const storageKey = user ? `last_exploded_date_${user.uid}` : 'last_exploded_date';
    const lastExplodedDate = safeGetItem(storageKey);
    const today = new Date().toDateString();
    if (lastExplodedDate === today) {
      playError();
      setIsSleeping(true);
      setToastMessage('Gấu đã mệt rồi, hẹn bạn ngày mai nhé!');
      setTimeout(() => {
        setToastMessage(null);
      }, 2500);
      return;
    }

    if (isExploded) return; // Disallow interaction during explosion

    playGiggle();
    setIsGiggling(true);

    const nextCount = rawClickCount + 1;
    setRawClickCount(nextCount);

    if (nextCount === 5) {
      // 1st official click: Randomly select 1 public character
      const publicChars = characters.filter(c => c.privacy === 'public');
      if (publicChars.length > 0) {
        const randomIndex = Math.floor(Math.random() * publicChars.length);
        const selected = publicChars[randomIndex];
        setRandomChars([selected]);
        setHasNoMatch(false);
        playSuccess();
      } else {
        setRandomChars([]);
        setHasNoMatch(true); // "không có nhân vật phù hợp"
        playError();
      }
    } else if (nextCount === 10) {
      // 2nd official click: Randomly select a second public character
      const publicChars = characters.filter(c => c.privacy === 'public');
      if (publicChars.length > 0) {
        const currentIds = randomChars.map(c => c.id);
        const remainingChars = publicChars.filter(c => !currentIds.includes(c.id));
        
        let selected: Character;
        if (remainingChars.length > 0) {
          const randomIndex = Math.floor(Math.random() * remainingChars.length);
          selected = remainingChars[randomIndex];
        } else {
          // If only 1 public character exists, we can repeat it or just keep it
          const randomIndex = Math.floor(Math.random() * publicChars.length);
          selected = publicChars[randomIndex];
        }

        setRandomChars(prev => {
          // Prevent duplicating same if only 1 public character exists overall
          if (prev.some(p => p.id === selected.id)) {
            return prev;
          }
          return [...prev, selected];
        });
        setHasNoMatch(false);
        playSuccess();
      } else {
        setHasNoMatch(true);
        playError();
      }
    } else if (nextCount === 15) {
      // 3rd official click (15 raw clicks): Bear gets super angry and explodes!
      setIsExploded(true);
      playError();
      setRawClickCount(0);
      setRandomChars([]);
      setHasNoMatch(false);
      
      // Mark as exploded for today
      safeSetItem(storageKey, new Date().toDateString());
      setIsSleeping(true);
      
      // Regenerate after 1.5s
      setTimeout(() => {
        setIsExploded(false);
      }, 1500);
    }

    setTimeout(() => setIsGiggling(false), 800);
  };

  const handleCharClick = (char: Character) => {
    playPop();
    if (!user) {
      onRequireAuth?.();
      return;
    }
    onSelectCharacter?.(char.name);
    setToastMessage(`Đã tìm kiếm chú gấu: ${char.name}`);
    setTimeout(() => setToastMessage(null), 2500);
  };

  return (
    <header className="relative w-full max-w-4xl mx-auto text-center mt-6 mb-10 z-10 px-4">
      {/* ... existing cloud decorations ... */}
      <div className="absolute inset-0 pointer-events-none -z-10 overflow-hidden select-none">
        {/* Cloud Left */}
        <div className="absolute top-4 left-4 md:-left-12 opacity-60 animate-cloud-left">
          <svg width="120" height="80" viewBox="0 0 120 80" fill="white">
            <path d="M20 50 a20 20 0 0 1 20 -20 a15 15 0 0 1 25 -10 a25 25 0 0 1 45 10 a20 20 0 0 1 0 40 a15 15 0 0 1 -15 15 L25 75 a20 20 0 0 1 -5 -25 Z" />
          </svg>
        </div>
        {/* Cloud Right */}
        <div className="absolute top-8 right-4 md:-right-12 opacity-50 animate-cloud-right">
          <svg width="100" height="70" viewBox="0 0 100 70" fill="white">
            <path d="M15 45 a15 15 0 0 1 15 -15 a12 12 0 0 1 20 -8 a20 20 0 0 1 35 8 a15 15 0 0 1 0 30 a12 12 0 0 1 -12 12 L20 67 a15 15 0 0 1 -5 -22 Z" />
          </svg>
        </div>
      </div>

      {/* Step 1: Dialog box appears -> Step 2: Text runs left-to-right ('Vui' first -> 'sử dụng') -> Step 3: Box and text disappear together */}
      <AnimatePresence>
        {showAccountBanner && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95, height: 0, marginBottom: 0, borderWidth: 0, paddingTop: 0, paddingBottom: 0 }}
            transition={{ duration: 0.4 }}
            className="w-fit max-w-[92vw] mx-auto mb-3 bg-white border-2 border-red-500 rounded-xl px-4 py-1.5 overflow-hidden shadow-xs"
          >
            <motion.div
              initial={{ clipPath: 'inset(0 100% 0 0)' }}
              animate={{ clipPath: 'inset(0 0% 0 0)' }}
              transition={{ delay: 0.4, duration: 3.2, ease: 'linear' }}
              className="whitespace-nowrap text-xs font-bold text-pink-deep text-left"
            >
              Vui lòng tạo tài khoản trước khi sử dụng
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Interactive Floating Bear logo */}
      <motion.div
        className="w-44 h-44 mx-auto mb-6 cursor-pointer drop-shadow-[0_12px_24px_rgba(255,117,143,0.25)] relative"
        onClick={handleBearClick}

        animate={
          isExploded 
            ? { scale: [1, 2, 0], opacity: [1, 1, 0], rotate: [0, 360] }
            : isGiggling
              ? {
                  scale: [1, 1.15, 0.95, 1.08, 1],
                  rotate: [0, -8, 8, -4, 0],
                  y: [0, -15, 5, -2, 0],
                }
              : {
                  y: [0, -10, 0],
                }
        }
        transition={
          isExploded
            ? { duration: 0.5 }
            : isGiggling
              ? { duration: 0.8, ease: 'easeInOut' }
              : { repeat: Infinity, duration: 5, ease: 'easeInOut' }
        }
      >
        {/* SVG Bear Body - Omitted for brevity, keeping same as original */}
        <svg viewBox="0 0 200 200" width="100%" height="100%">
          {/* ... SVG paths ... */}
          {/* Angle Wings */}
          <ellipse cx="60" cy="100" rx="28" ry="14" fill="#e0f2fe" transform="rotate(-25 60 100)" opacity="0.85" />
          <ellipse cx="140" cy="100" rx="28" ry="14" fill="#e0f2fe" transform="rotate(25 140 100)" opacity="0.85" />
          
          {/* Ears background/outer */}
          <circle cx="65" cy="70" r="23" fill="#ffb3c1" />
          <circle cx="65" cy="70" r="13" fill="#fff0f3" />
          <circle cx="135" cy="70" r="23" fill="#ffb3c1" />
          <circle cx="135" cy="70" r="13" fill="#fff0f3" />
          
          {/* Head */}
          <circle cx="100" cy="110" r="48" fill="#ffb3c1" />
          
          {/* Bow ribbon on left ear */}
          <g transform="translate(58, 58) scale(0.68)">
            <ellipse cx="10" cy="10" rx="14" ry="9" fill="#bae6fd" />
            <ellipse cx="-10" cy="10" rx="14" ry="9" fill="#bae6fd" />
            <circle cx="0" cy="10" r="7" fill="#7dd3fc" />
          </g>

          {/* Muzzle (white circle) */}
          <ellipse cx="100" cy="120" rx="18" ry="12" fill="#fffbf0" />
          {/* Cute pink button nose */}
          <circle cx="100" cy="114" r="4.5" fill="#ff4f72" />
          {/* Smiling mouth path */}
          <path d={isSleeping ? "M 95 121 L 105 121" : "M 95 119 Q 100 124 105 119"} stroke="#4a3e3d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          
          {/* Eyes with sparkle and color gradient (Purple glitter) */}
          <g>
            {isSleeping ? (
              <path d="M 78 103 L 90 103" stroke="#5b21b6" strokeWidth="2" strokeLinecap="round" />
            ) : (
              <>
                <ellipse cx="84" cy="103" rx="6" ry="8.5" fill="#5b21b6" />
                <circle cx="82" cy="100" r="2.5" fill="#fff" />
                <circle cx="86" cy="105" r="1" fill="#fff" opacity="0.8" />
              </>
            )}
          </g>
          <g>
            {isSleeping ? (
              <path d="M 110 103 L 122 103" stroke="#5b21b6" strokeWidth="2" strokeLinecap="round" />
            ) : (
              <>
                <ellipse cx="116" cy="103" rx="6" ry="8.5" fill="#5b21b6" />
                <circle cx="114" cy="100" r="2.5" fill="#fff" />
                <circle cx="118" cy="105" r="1" fill="#fff" opacity="0.8" />
              </>
            )}
          </g>

          {/* Blushing cheeks - active when clicked */}
          <ellipse
            cx="73"
            cy="116"
            rx={isExploded ? "8" : isGiggling ? "10" : "7"}
            ry={isExploded ? "5" : isGiggling ? "6" : "4"}
            fill={isExploded ? "#ef4444" : "#ff758f"}
            opacity={isGiggling ? "0.8" : "0.5"}
          />
          <ellipse
            cx="127"
            cy="116"
            rx={isExploded ? "8" : isGiggling ? "10" : "7"}
            ry={isExploded ? "5" : isGiggling ? "6" : "4"}
            fill={isExploded ? "#ef4444" : "#ff758f"}
            opacity={isGiggling ? "0.8" : "0.5"}
          />
          
          {/* Angry eyebrows when exploded */}
          {isExploded && (
            <g stroke="#4a3e3d" strokeWidth="3" strokeLinecap="round">
              <path d="M 75 90 L 90 98" />
              <path d="M 125 90 L 110 98" />
            </g>
          )}

          {/* Drool when sleeping */}
          {isSleeping && (
            <path d="M 100 125 Q 102 135 98 140" stroke="#bfdbfe" strokeWidth="2" fill="none" strokeLinecap="round" />
          )}

          {/* Sleeping zzzz */}
          {isSleeping && (
            <foreignObject x="120" y="50" width="100" height="100">
              <motion.div initial={{ opacity: 0, y: 0 }} animate={{ opacity: 1, y: -20 }} className="text-3xl text-blue-500">
                Zzz
              </motion.div>
            </foreignObject>
          )}
        </svg>
      </motion.div>

      {/* Charge Status & Explosion Info */}
      <div className="min-h-8 flex flex-col items-center justify-center mb-2">
        <AnimatePresence mode="wait">
          {isExploded ? (
            <motion.div
              key="exploded"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="bg-red-500 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-md animate-pulse flex items-center gap-1.5"
            >
              <span>ÔI VL!</span>
            </motion.div>
          ) : rawClickCount > 0 ? (
            <motion.div
              key="charging"
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`text-xs font-bold px-3 py-1 rounded-full shadow-xs ${
                rawClickCount < 5
                  ? 'bg-pink-100 text-pink-dark border border-pink-200'
                  : rawClickCount < 10
                    ? 'bg-pink-200 text-pink-deep border border-pink-300'
                    : 'bg-red-100 text-red-600 border border-red-200'
              }`}
            >
              {rawClickCount < 5 && `Đang tìm nhân vật: ${rawClickCount}/5...`}
              {rawClickCount >= 5 && rawClickCount < 10 && `Đang tìm nhân vật tiếp theo: ${rawClickCount}/10...`}
              {rawClickCount >= 10 && rawClickCount < 15 && `Đã đủ link, tôi không tìm nữa... ${rawClickCount}/15...`}
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Toast Feedback */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-stone-800 text-xs font-bold px-4 py-2.5 rounded-2xl shadow-sm bg-pink-100 border border-pink-200 mt-2"
            >
              <span>{toastMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Random Characters Display */}
      {randomChars.length > 0 && (
        <div className="flex flex-col items-center gap-2 mt-2 mb-4 animate-fade-in">
          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Đề cử từ Phục Hi Đinh:</span>
          <div className="flex gap-3.5 justify-center flex-wrap">
            {randomChars.map(char => (
              <motion.button 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                key={char.id} 
                className="bg-white px-3.5 py-2 rounded-2xl text-xs font-bold text-pink-dark hover:bg-pink-light/50 transition-colors cursor-pointer shadow-sm border border-pink-100 flex items-center gap-1"
                onClick={() => handleCharClick(char)}
              >
                <span>{char.name}</span>
              </motion.button>
            ))}
          </div>
        </div>
      )}


      {hasNoMatch && (
        <div className="mt-2 mb-4 text-xs font-extrabold text-stone-500 bg-stone-100 px-3 py-1.5 rounded-full inline-block">
          Không có nhân vật phù hợp
        </div>
      )}

      {/* Heading details ... */}
      <h1 className="font-display text-4xl md:text-5xl font-bold text-pink-dark tracking-tight drop-shadow-[0_2px_4px_rgba(255,255,255,0.8)] flex items-center justify-center gap-2">
        Phục Hi Đinh
      </h1>
      <p className="font-display text-sm md:text-base text-stone-500 font-medium mt-2 max-w-md mx-auto">
        Fluoxetine
      </p>
    </header>
  );
}
