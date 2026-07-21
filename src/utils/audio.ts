// Cute Web Audio API Synthesizer for pastel chimes, sound effects, and music box
let audioCtx: AudioContext | null = null;
let bgMusicInterval: any = null;
let isMusicPlaying = false;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

// 1. Pop Sound (for hover/click)
export function playPop() {
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.1);

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);

    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch (e) {
    console.warn('Audio playPop blocked or failed', e);
  }
}

// 2. Success Chime (when adding characters)
export function playSuccess() {
  try {
    const ctx = getAudioContext();
    const playNote = (freq: number, delay: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
      gain.gain.setValueAtTime(0.12, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration - 0.02);

      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + duration);
    };

    playNote(523.25, 0, 0.15); // C5
    playNote(659.25, 0.1, 0.15); // E5
    playNote(783.99, 0.2, 0.25); // G5
  } catch (e) {
    console.warn(e);
  }
}

// 3. Unlock Sparkle (when password is correct)
export function playUnlock() {
  try {
    const ctx = getAudioContext();
    const playNote = (freq: number, delay: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
      gain.gain.setValueAtTime(0.1, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);

      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + duration);
    };

    playNote(659.25, 0, 0.1); // E5
    playNote(783.99, 0.05, 0.1); // G5
    playNote(987.77, 0.1, 0.1); // B5
    playNote(1174.66, 0.15, 0.2); // D6
  } catch (e) {
    console.warn(e);
  }
}

// 4. Error sound
export function playError() {
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(90, ctx.currentTime + 0.3);

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (e) {
    console.warn(e);
  }
}

// 5. Cute Bear Giggle
export function playGiggle() {
  try {
    const ctx = getAudioContext();
    const time = ctx.currentTime;
    
    const playCheep = (delay: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, time + delay);
      osc.frequency.exponentialRampToValueAtTime(1600, time + delay + 0.08);
      
      gain.gain.setValueAtTime(0.08, time + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, time + delay + 0.08);
      osc.start(time + delay);
      osc.stop(time + delay + 0.09);
    };

    playCheep(0);
    playCheep(0.08);
    playCheep(0.16);
  } catch (e) {
    console.warn(e);
  }
}

// Music Box Background Ambiance (plays a soft, magical chimes loop)
// Pentatonic scale notes for beautiful harmonies (C5, D5, E5, G5, A5, C6)
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];

export function toggleBackgroundMusic(on: boolean, onStateChange?: (playing: boolean) => void) {
  if (!on) {
    if (bgMusicInterval) {
      clearInterval(bgMusicInterval);
      bgMusicInterval = null;
    }
    isMusicPlaying = false;
    if (onStateChange) onStateChange(false);
    return;
  }

  try {
    const ctx = getAudioContext();
    isMusicPlaying = true;
    if (onStateChange) onStateChange(true);

    const playRandomChime = () => {
      if (!isMusicPlaying) return;
      
      // Randomly pick 1 or 2 notes to play together for nice harmony
      const numNotes = Math.random() > 0.7 ? 2 : 1;
      
      for (let i = 0; i < numNotes; i++) {
        const noteFreq = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(noteFreq, ctx.currentTime);
        
        // Very soft, relaxing chimes volume
        gain.gain.setValueAtTime(0.02, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.5);
        
        osc.start();
        osc.stop(ctx.currentTime + 2.6);
      }
    };

    // Play immediately
    playRandomChime();

    // Play every 2-3 seconds randomly
    bgMusicInterval = setInterval(() => {
      if (Math.random() > 0.25) {
        playRandomChime();
      }
    }, 2000);

  } catch (e) {
    console.warn('Music Box failed to play', e);
    isMusicPlaying = false;
    if (onStateChange) onStateChange(false);
  }
}

export function isMusicPlayingState() {
  return isMusicPlaying;
}
