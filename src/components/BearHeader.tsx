import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { playGiggle, playPop, playSuccess, playError } from '../utils/audio';
import { safeGetItem, safeSetItem } from '../utils/storage';

// Assuming Character interface needs to be imported or defined here
import { Character } from '../types';

interface BearHeaderProps {
  characters: Character[];
  onSelectCharacter?: (character: Character) => void;
  user?: any;
  onRequireAuth?: () => void;
}

const DAILY_MAX_RECOMMENDATIONS = 2;
const CLICKS_PER_RECOMMENDATION = 5;

interface BearDailyState {
  date: string;
  rawClickCount: number;
  recommendedCharIds: string[];
}

function getTodayKey(): string {
  return new Date().toDateString();
}

function getBearStorageKey(user: any): string {
  return user?.uid ? `bear_daily_state_${user.uid}` : 'bear_daily_state_guest';
}

function loadBearDailyState(user: any): BearDailyState {
  const today = getTodayKey();
  const raw = safeGetItem(getBearStorageKey(user));
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        parsed.date === today &&
        typeof parsed.rawClickCount === 'number' &&
        Array.isArray(parsed.recommendedCharIds)
      ) {
        return {
          date: today,
          rawClickCount: Math.max(0, parsed.rawClickCount),
          recommendedCharIds: parsed.recommendedCharIds.filter(
            (id: unknown): id is string => typeof id === 'string' && id.length > 0
          ).slice(0, DAILY_MAX_RECOMMENDATIONS),
        };
      }
    } catch {
      // ignore corrupted cache
    }
  }
  return {
    date: today,
    rawClickCount: 0,
    recommendedCharIds: [],
  };
}

function saveBearDailyState(user: any, state: BearDailyState): void {
  safeSetItem(getBearStorageKey(user), JSON.stringify(state));
}

export default function BearHeader({ characters, onSelectCharacter, user, onRequireAuth }: BearHeaderProps) {
  const [isGiggling, setIsGiggling] = useState(false);
  const [rawClickCount, setRawClickCount] = useState(0);
  const [recommendedIds, setRecommendedIds] = useState<string[]>([]);
  const [randomChars, setRandomChars] = useState<Character[]>([]);
  const [isExploded] = useState(false);
  const [isSleeping, setIsSleeping] = useState(false);
  const [hasNoMatch, setHasNoMatch] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showAccountBanner, setShowAccountBanner] = useState(true);
  const toastTimeoutRef = React.useRef<number | null>(null);

  const showBearToast = (msg: string, duration = 2800) => {
    setToastMessage(msg);
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, duration);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowAccountBanner(false);
    }, 4400);
    return () => {
      clearTimeout(timer);
      if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  // --- Sync Bear State when User changes (auto-resets on a new day) ---
  useEffect(() => {
    if (!user) {
      setRawClickCount(0);
      setRecommendedIds([]);
      setRandomChars([]);
      setHasNoMatch(false);
      setIsSleeping(false);
      return;
    }
    const daily = loadBearDailyState(user);
    setRawClickCount(daily.rawClickCount);
    setRecommendedIds(daily.recommendedCharIds);
    setHasNoMatch(false);
    setIsSleeping(daily.recommendedCharIds.length >= DAILY_MAX_RECOMMENDATIONS);
  }, [user?.uid]);

  // --- Hydrate recommended character objects when characters load/update ---
  useEffect(() => {
    if (!user || recommendedIds.length === 0) {
      setRandomChars([]);
      return;
    }
    const resolved = recommendedIds
      .map((id) => characters.find((c) => c.id === id))
      .filter((c): c is Character => !!c);
    setRandomChars(resolved);
  }, [user?.uid, recommendedIds, characters]);

  const handleBearClick = () => {
    if (!user) {
      playPop();
      onRequireAuth?.();
      return;
    }

    // Re-check stored daily state so crossing midnight automatically resets progress
    const today = getTodayKey();
    const daily = loadBearDailyState(user);

    if (daily.recommendedCharIds.length >= DAILY_MAX_RECOMMENDATIONS) {
      playError();
      setRawClickCount(daily.rawClickCount);
      setRecommendedIds(daily.recommendedCharIds);
      setIsSleeping(true);
      showBearToast('đã đề xuất đủ 2/2 nhân vật rồi, hẹn bạn ngày mai nhé!');
      return;
    }

    if (isExploded) return;

    playGiggle();
    setIsGiggling(true);
    setTimeout(() => setIsGiggling(false), 800);

    const nextCount = daily.rawClickCount + 1;
    const isRecommendationStep = nextCount % CLICKS_PER_RECOMMENDATION === 0;

    if (!isRecommendationStep) {
      const updatedState: BearDailyState = {
        date: today,
        rawClickCount: nextCount,
        recommendedCharIds: daily.recommendedCharIds,
      };
      setRawClickCount(nextCount);
      setRecommendedIds(daily.recommendedCharIds);
      saveBearDailyState(user, updatedState);
      return;
    }

    // Every 5th click -> recommend 1 public character and navigate directly to it
    const publicChars = characters.filter((c) => c.privacy === 'public');
    if (publicChars.length === 0) {
      const rollbackCount = nextCount - CLICKS_PER_RECOMMENDATION;
      const rollbackState: BearDailyState = {
        date: today,
        rawClickCount: rollbackCount,
        recommendedCharIds: daily.recommendedCharIds,
      };
      setRawClickCount(rollbackCount);
      saveBearDailyState(user, rollbackState);
      setHasNoMatch(true);
      playError();
      showBearToast('Chưa có nhân vật công khai nào để đề xuất.');
      return;
    }

    const remainingChars = publicChars.filter(
      (c) => !daily.recommendedCharIds.includes(c.id)
    );
    const pool = remainingChars.length > 0 ? remainingChars : publicChars;
    const selected = pool[Math.floor(Math.random() * pool.length)];

    const nextIds = [...daily.recommendedCharIds, selected.id].slice(
      0,
      DAILY_MAX_RECOMMENDATIONS
    );
    const updatedState: BearDailyState = {
      date: today,
      rawClickCount: nextCount,
      recommendedCharIds: nextIds,
    };

    setRawClickCount(nextCount);
    setRecommendedIds(nextIds);
    setHasNoMatch(false);
    setIsSleeping(nextIds.length >= DAILY_MAX_RECOMMENDATIONS);
    saveBearDailyState(user, updatedState);
    playSuccess();
  };

  const handleCharClick = (char: Character) => {
    playPop();
    if (!user) {
      onRequireAuth?.();
      return;
    }
    onSelectCharacter?.(char);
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
        <svg viewBox="0 0 200 200" width="100%" height="100%" className="overflow-visible">
          {/* ... SVG paths ... */}
          {/* White Angel Wings (flap every ~1s) */}
          <g className="animate-wing-left">
            <ellipse
              cx="56"
              cy="98"
              rx="30"
              ry="14"
              fill="#ffffff"
              stroke="#e0f2fe"
              strokeWidth="2"
              transform="rotate(-24 56 98)"
              opacity="0.96"
            />
          </g>
          <g className="animate-wing-right">
            <ellipse
              cx="144"
              cy="98"
              rx="30"
              ry="14"
              fill="#ffffff"
              stroke="#e0f2fe"
              strokeWidth="2"
              transform="rotate(24 144 98)"
              opacity="0.96"
            />
          </g>
          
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

        </svg>

        {/* Dreamy floating Zzz overlay (outside SVG so it never clips) */}
        {isSleeping && (
          <div className="pointer-events-none select-none absolute top-9 right-5 w-16 h-20 overflow-visible">
            {[
              { label: 'z', size: 'text-base', delay: 0, driftX: [0, 8, 14, 20], riseY: [6, -12, -28, -44], rot: [-10, 6, -6, 8] },
              { label: 'z', size: 'text-xl', delay: 0.95, driftX: [4, 14, 20, 28], riseY: [2, -16, -34, -52], rot: [8, -8, 10, -4] },
              { label: 'Z', size: 'text-2xl', delay: 1.9, driftX: [8, 16, 26, 34], riseY: [-2, -20, -40, -60], rot: [-6, 10, -6, 12] },
            ].map((item, idx) => (
              <motion.span
                key={idx}
                initial={{ opacity: 0, scale: 0.6, x: item.driftX[0], y: item.riseY[0], rotate: item.rot[0] }}
                animate={{
                  opacity: [0, 0.95, 0.85, 0],
                  scale: [0.6, 0.95, 1.15, 1.25],
                  x: item.driftX,
                  y: item.riseY,
                  rotate: item.rot,
                }}
                transition={{
                  duration: 2.85,
                  delay: item.delay,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className={`absolute bottom-0 left-0 font-display italic font-bold text-sky-500 drop-shadow-[0_2px_4px_rgba(255,255,255,0.95)] ${item.size}`}
              >
                {item.label}
              </motion.span>
            ))}
          </div>
        )}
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
          ) : rawClickCount > 0 &&
            rawClickCount % CLICKS_PER_RECOMMENDATION !== 0 &&
            recommendedIds.length < DAILY_MAX_RECOMMENDATIONS ? (
            <motion.div
              key="charging"
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`text-xs font-bold px-3 py-1 rounded-full shadow-xs ${
                rawClickCount < CLICKS_PER_RECOMMENDATION
                  ? 'bg-pink-100 text-pink-dark border border-pink-200'
                  : 'bg-pink-200 text-pink-deep border border-pink-300'
              }`}
            >
              {rawClickCount < CLICKS_PER_RECOMMENDATION
                ? `Đang tìm nhân vật: ${rawClickCount}/${CLICKS_PER_RECOMMENDATION}...`
                : `Đang tìm nhân vật tiếp theo: ${rawClickCount}/${CLICKS_PER_RECOMMENDATION * DAILY_MAX_RECOMMENDATIONS}...`}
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
      <h1 className="font-signature w-full text-center text-[clamp(3rem,12vw,5.25rem)] font-normal text-pink-dark leading-[1.25] tracking-normal px-3 py-1.5 whitespace-nowrap drop-shadow-[0_2px_4px_rgba(255,255,255,0.8)]">
        Phục Hi Đinh
      </h1>
      <p className="font-display w-full text-center text-sm md:text-base text-stone-500 font-medium mt-0.5 mx-auto">
        Fluoxetine
      </p>
    </header>
  );
}
