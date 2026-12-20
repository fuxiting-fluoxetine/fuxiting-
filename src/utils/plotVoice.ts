const memoryAudioUrlCache = new Map<string, string>();

export const PLOT_VOICE_EVENT = 'pinkbear-voice-start';

const IDB_NAME = 'pinkbear_tts_cache_v2';
const IDB_STORE = 'audio_clips';
const PCM_SAMPLE_RATE = 24000;

interface CachedClip {
  audioBase64: string;
  mimeType: string;
}

function openTtsDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readCachedClip(key: string): Promise<CachedClip | null> {
  const db = await openTtsDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const val = req.result;
        if (val && typeof val.audioBase64 === 'string') {
          resolve(val as CachedClip);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeCachedClip(key: string, clip: CachedClip): Promise<void> {
  const db = await openTtsDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(clip, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function base64ToBytes(base64Data: string): Uint8Array {
  const binary = atob(base64Data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function wrapPcmBytesAsWav(pcmBytes: Uint8Array, sampleRate = PCM_SAMPLE_RATE): Uint8Array {
  const dataSize = pcmBytes.length;
  const wavBytes = new Uint8Array(44 + dataSize);
  const view = new DataView(wavBytes.buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      wavBytes[offset + i] = str.charCodeAt(i);
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  wavBytes.set(pcmBytes, 44);
  return wavBytes;
}

function base64ToBlobUrl(base64Data: string, mimeType: string): string {
  const bytes = base64ToBytes(base64Data);
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

/**
 * Cleans non-spoken decorative divider lines/markdown symbols while keeping
 * every written word and sentence verbatim for accurate reading.
 */
export function prepareVerbatimSpeechText(rawText: string): string {
  return rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s*[-*_]{3,}\s*$/g, '')
        .replace(/^\s*#{1,6}\s+/g, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/^\s*[-*•]\s+/g, '')
        .trim()
    )
    .filter(Boolean)
    .join('\n');
}

export function splitPlotIntoChunks(rawText: string, maxLen = 1200): string[] {
  const cleaned = prepareVerbatimSpeechText(rawText);
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const paragraphs = cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let currentBlock = '';

  const pushCurrentBlock = () => {
    if (currentBlock) {
      chunks.push(currentBlock);
      currentBlock = '';
    }
  };

  for (const para of paragraphs) {
    if ((currentBlock ? `${currentBlock}\n${para}` : para).length <= maxLen) {
      currentBlock = currentBlock ? `${currentBlock}\n${para}` : para;
      continue;
    }

    pushCurrentBlock();

    if (para.length <= maxLen) {
      currentBlock = para;
      continue;
    }

    const sentences = para.split(/(?<=[.!?…])\s+/).filter(Boolean);
    let current = '';

    for (const sentence of sentences) {
      if (sentence.length > maxLen) {
        if (current) {
          chunks.push(current);
          current = '';
        }
        const words = sentence.split(/\s+/).filter(Boolean);
        let wordBuf = '';
        for (const word of words) {
          if (word.length > maxLen) {
            if (wordBuf) {
              chunks.push(wordBuf);
              wordBuf = '';
            }
            for (let i = 0; i < word.length; i += maxLen) {
              chunks.push(word.slice(i, i + maxLen));
            }
          } else if ((wordBuf ? `${wordBuf} ${word}` : word).length > maxLen) {
            if (wordBuf) chunks.push(wordBuf);
            wordBuf = word;
          } else {
            wordBuf = wordBuf ? `${wordBuf} ${word}` : word;
          }
        }
        if (wordBuf) current = wordBuf;
      } else if ((current ? `${current} ${sentence}` : sentence).length > maxLen) {
        if (current) chunks.push(current);
        current = sentence;
      } else {
        current = current ? `${current} ${sentence}` : sentence;
      }
    }

    if (current) {
      chunks.push(current);
    }
  }

  pushCurrentBlock();
  return chunks;
}

export interface StreamPlaybackOptions {
  signal: AbortSignal;
  audioEl: HTMLAudioElement;
  audioCtx: AudioContext | null;
  onPlayingStart: () => void;
}

export async function playVerbatimVietnameseTtsChunk(
  text: string,
  options: StreamPlaybackOptions
): Promise<void> {
  const exactText = text.trim();
  const { signal, audioEl, audioCtx, onPlayingStart } = options;

  // 1. Play immediately from memory or IndexedDB cache if already generated
  let cachedUrl = memoryAudioUrlCache.get(exactText);
  if (!cachedUrl) {
    const idbClip = await readCachedClip(exactText);
    if (idbClip?.audioBase64) {
      cachedUrl = base64ToBlobUrl(idbClip.audioBase64, idbClip.mimeType || 'audio/wav');
      memoryAudioUrlCache.set(exactText, cachedUrl);
    }
  }

  if (cachedUrl) {
    onPlayingStart();
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        signal.removeEventListener('abort', onAbort);
      };
      const onAbort = () => {
        cleanup();
        reject(new DOMException('Aborted', 'AbortError'));
      };
      signal.addEventListener('abort', onAbort, { once: true });
      audioEl.onended = () => {
        cleanup();
        resolve();
      };
      audioEl.onerror = () => {
        cleanup();
        reject(new Error('Không thể phát tệp âm thanh AI.'));
      };
      audioEl.src = cachedUrl!;
      audioEl.play().catch((err) => {
        cleanup();
        reject(err);
      });
    });
    return;
  }

  // 2. Progressive low-latency PCM streaming via /api/tts-stream + Web AudioContext
  if (audioCtx && typeof ReadableStream !== 'undefined') {
    const response = await fetch('/api/tts-stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: exactText, voice: 'Kore' }),
      signal,
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.error || 'Không thể tạo giọng đọc AI tiếng Việt.');
    }

    if (response.body) {
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => undefined);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';
      let nextPlayTime = audioCtx.currentTime + 0.05;
      let started = false;
      const pcmParts: Uint8Array[] = [];
      let totalPcmLength = 0;
      let lastEndTime = audioCtx.currentTime;
      let activeSources: AudioBufferSourceNode[] = [];

      const stopScheduledSources = () => {
        for (const src of activeSources) {
          try {
            src.stop();
            src.disconnect();
          } catch {
            // ignore already stopped
          }
        }
        activeSources = [];
      };

      const onAbort = () => stopScheduledSources();
      signal.addEventListener('abort', onAbort, { once: true });

      const schedulePcmBase64 = (b64: string) => {
        const bytes = base64ToBytes(b64);
        if (bytes.length < 2) return;
        const evenLength = bytes.length - (bytes.length % 2);
        const pcmSlice = evenLength === bytes.length ? bytes : bytes.subarray(0, evenLength);

        pcmParts.push(pcmSlice);
        totalPcmLength += pcmSlice.length;

        const sampleCount = pcmSlice.length / 2;
        const float32 = new Float32Array(sampleCount);
        const view = new DataView(pcmSlice.buffer, pcmSlice.byteOffset, pcmSlice.byteLength);
        for (let i = 0; i < sampleCount; i++) {
          float32[i] = view.getInt16(i * 2, true) / 32768;
        }

        const audioBuffer = audioCtx.createBuffer(1, sampleCount, PCM_SAMPLE_RATE);
        audioBuffer.copyToChannel(float32, 0);

        const source = audioCtx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioCtx.destination);

        const startAt = Math.max(audioCtx.currentTime + 0.03, nextPlayTime);
        source.start(startAt);
        nextPlayTime = startAt + audioBuffer.duration;
        lastEndTime = nextPlayTime;
        activeSources.push(source);

        if (!started) {
          started = true;
          onPlayingStart();
        }
      };

      try {
        while (true) {
          if (signal.aborted) {
            throw new DOMException('Aborted', 'AbortError');
          }
          const { done, value } = await reader.read();
          if (done) break;

          sseBuffer += decoder.decode(value, { stream: true });
          const events = sseBuffer.split('\n\n');
          sseBuffer = events.pop() || '';

          for (const evt of events) {
            const dataLine = evt
              .split('\n')
              .find((l) => l.startsWith('data:'));
            if (!dataLine) continue;
            const jsonText = dataLine.slice(5).trim();
            if (!jsonText) continue;

            const parsed = JSON.parse(jsonText);
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (typeof parsed.audio === 'string' && parsed.audio.length > 0) {
              schedulePcmBase64(parsed.audio);
            }
          }
        }

        // Cache assembled WAV into IndexedDB for instant replay later
        if (totalPcmLength > 0 && !signal.aborted) {
          const allPcm = new Uint8Array(totalPcmLength);
          let offset = 0;
          for (const part of pcmParts) {
            allPcm.set(part, offset);
            offset += part.length;
          }
          const wavBytes = wrapPcmBytesAsWav(allPcm, PCM_SAMPLE_RATE);
          const wavBase64 = bytesToBase64(wavBytes);
          await writeCachedClip(exactText, { audioBase64: wavBase64, mimeType: 'audio/wav' });
          const blob = new Blob([wavBytes], { type: 'audio/wav' });
          memoryAudioUrlCache.set(exactText, URL.createObjectURL(blob));
        }

        // Wait until all scheduled audio buffers finish playing
        const remainingMs = Math.max(0, (lastEndTime - audioCtx.currentTime) * 1000);
        if (remainingMs > 0) {
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => {
              signal.removeEventListener('abort', onWaitAbort);
              resolve();
            }, remainingMs + 50);
            const onWaitAbort = () => {
              clearTimeout(timer);
              reject(new DOMException('Aborted', 'AbortError'));
            };
            signal.addEventListener('abort', onWaitAbort, { once: true });
          });
        }
      } finally {
        signal.removeEventListener('abort', onAbort);
        if (signal.aborted) {
          stopScheduledSources();
        }
      }
      return;
    }
  }

  // 3. Fallback to unary WAV endpoint if AudioContext/stream is unavailable
  const unaryResponse = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: exactText, voice: 'Kore' }),
    signal,
  });

  const unaryData = await unaryResponse.json().catch(() => ({}));
  if (!unaryResponse.ok) {
    throw new Error(unaryData?.error || 'Không thể tạo giọng đọc AI tiếng Việt.');
  }
  if (!unaryData?.audioBase64) {
    throw new Error('Không nhận được dữ liệu âm thanh từ AI.');
  }

  const mimeType = unaryData.mimeType || 'audio/wav';
  await writeCachedClip(exactText, { audioBase64: unaryData.audioBase64, mimeType });
  const blobUrl = base64ToBlobUrl(unaryData.audioBase64, mimeType);
  memoryAudioUrlCache.set(exactText, blobUrl);

  onPlayingStart();
  await new Promise<void>((resolve, reject) => {
    audioEl.onended = () => resolve();
    audioEl.onerror = () => reject(new Error('Không thể phát tệp âm thanh AI.'));
    audioEl.src = blobUrl;
    audioEl.play().catch((err) => reject(err));
  });
}
