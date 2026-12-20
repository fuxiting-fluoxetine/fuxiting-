import "dotenv/config";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

// Audio TTS requires v1beta
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function wrapPcmAsWav(pcmBuffer: Buffer, sampleRate = 24000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 for PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function normalizeAudioToPlayable(
  base64Data: string,
  rawMimeType?: string
): { audioBase64: string; mimeType: string } {
  const buf = Buffer.from(base64Data, "base64");
  const isRiffWav =
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WAVE";

  if (isRiffWav) {
    return { audioBase64: base64Data, mimeType: "audio/wav" };
  }

  const lowerMime = (rawMimeType || "").toLowerCase();
  if (!lowerMime || lowerMime.includes("l16") || lowerMime.includes("pcm") || lowerMime.includes("wav")) {
    const rateMatch = lowerMime.match(/rate=(\d+)/);
    const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
    const wavBuf = wrapPcmAsWav(buf, sampleRate);
    return { audioBase64: wavBuf.toString("base64"), mimeType: "audio/wav" };
  }

  return { audioBase64: base64Data, mimeType: rawMimeType || "audio/wav" };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.post("/api/tts", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ.",
        });
      }

      const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      if (!rawText) {
        return res.status(400).json({
          error: "Nội dung đọc không được để trống.",
        });
      }

      const textToSpeak = rawText.slice(0, 2500);
      const allowedVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"] as const;
      const requestedVoice = typeof req.body?.voice === "string" ? req.body.voice : "Kore";
      const voice = (allowedVoices as readonly string[]).includes(requestedVoice)
        ? requestedVoice
        : "Kore";

      const interaction = await audioAi.interactions.create({
        model: "gemini-3.8-flash-lite-tts",
        input: [
          {
            type: "text",
            text: textToSpeak,
            annotations: [
              {
                type: "speech_metadata",
                style: "Clear, calm, steady narrator",
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: "vi-VN",
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        return res.status(502).json({
          error: "Không nhận được dữ liệu âm thanh từ AI.",
        });
      }

      const normalized = normalizeAudioToPlayable(audio.data, audio.mime_type);
      return res.json(normalized);
    } catch (error: any) {
      console.error("TTS API error:", error);
      const rawMsg = String(error?.message || "");
      const isRateLimit =
        error?.status === 429 ||
        rawMsg.includes("429") ||
        rawMsg.includes("Rate limit") ||
        rawMsg.includes("too_many_requests") ||
        rawMsg.includes("RESOURCE_EXHAUSTED");

      if (isRateLimit) {
        return res.status(429).json({
          error:
            "Đã hết lượt đọc AI miễn phí trong ngày (giới hạn 10 lượt/ngày của gói Free Tier). Vui lòng thử lại sau hoặc nâng cấp gói trả phí trong Settings > Secrets.",
        });
      }

      const status = typeof error?.status === "number" ? error.status : 500;
      return res.status(status).json({
        error: rawMsg || "Lỗi khi tạo giọng đọc AI tiếng Việt.",
      });
    }
  });

  app.post("/api/tts-stream", async (req, res) => {
    let clientClosed = false;
    req.on("close", () => {
      clientClosed = true;
    });

    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ.",
        });
      }

      const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      if (!rawText) {
        return res.status(400).json({
          error: "Nội dung đọc không được để trống.",
        });
      }

      const textToSpeak = rawText.slice(0, 2000);
      const allowedVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"] as const;
      const requestedVoice = typeof req.body?.voice === "string" ? req.body.voice : "Kore";
      const voice = (allowedVoices as readonly string[]).includes(requestedVoice)
        ? requestedVoice
        : "Kore";

      const stream = await audioAi.interactions.create({
        model: "gemini-3.8-flash-lite-tts",
        input: [
          {
            type: "text",
            text: textToSpeak,
            annotations: [
              {
                type: "speech_metadata",
                style: "Clear, calm, steady narrator",
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: "vi-VN",
              voice,
            },
          ],
        },
        stream: true,
        store: false,
      });

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();

      for await (const event of stream) {
        if (clientClosed) break;
        if (
          event.event_type === "step.delta" &&
          event.delta?.type === "audio" &&
          event.delta.data
        ) {
          res.write(`data: ${JSON.stringify({ audio: event.delta.data })}\n\n`);
        }
      }

      if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (error: any) {
      console.error("TTS stream error:", error);
      const rawMsg = String(error?.message || "");
      const isRateLimit =
        error?.status === 429 ||
        rawMsg.includes("429") ||
        rawMsg.includes("Rate limit") ||
        rawMsg.includes("too_many_requests") ||
        rawMsg.includes("RESOURCE_EXHAUSTED");

      const friendlyMessage = isRateLimit
        ? "Đã hết lượt đọc AI miễn phí trong ngày (giới hạn 10 lượt/ngày của gói Free Tier). Vui lòng thử lại sau hoặc nâng cấp gói trả phí trong Settings > Secrets."
        : rawMsg || "Lỗi khi tạo giọng đọc AI tiếng Việt.";

      if (!res.headersSent) {
        const status = isRateLimit ? 429 : typeof error?.status === "number" ? error.status : 500;
        return res.status(status).json({ error: friendlyMessage });
      }
      if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ error: friendlyMessage })}\n\n`);
        res.end();
      }
    }
  });

  app.get("/api/characters", (req, res) => {
    // Return the character requested by the user
    res.json({
      characters: [
        {
          id: '1',
          name: 'Mofurun',
          emoji: '🧸',
          topic: 'Gấu bông ma thuật',
          tags: ['#GấuBông', '#MaThuật', '#KẹoNgọt'],
          imageUrl: 'https://images.unsplash.com/photo-1559251606-c623743a6d76?auto=format&fit=crop&q=80&w=400',
          shortDesc: 'Biết bay, thơm lừng mùi bánh ngọt dâu tây mới nướng.',
          desc: 'Bé gấu bông sinh ra từ tinh thể kẹo ngọt mộng mơ. Có thể trò chuyện với muôn loài và giúp xua tan những giấc mơ buồn của bạn.',
          fullContent: 'Bé gấu bông sinh ra từ tinh thể kẹo ngọt mộng mơ. Có thể trò chuyện với muôn loài và giúp xua tan những giấc mơ buồn của bạn.\n\nHướng dẫn chăm sóc:\n- Ôm bé mỗi tối trước khi đi ngủ.\n- Đút cho bé ăn bánh quy mật ong tưởng tượng nhé!',
          linkUrl: 'https://vi.wikipedia.org/wiki/Pretty_Cure',
          privacy: 'public',
          createdAt: '2026-07-20T08:00:00.000Z',
          isTrending: true,
          isRecommended: false,
          nominations: 0
        },
        {
          id: '2',
          name: 'Thỏ Hồng Bánh Ngọt',
          emoji: '🐰',
          topic: 'Thỏ bông ngọt ngào',
          tags: ['#ThỏBông', '#TiệcTrà', '#QuýTộc'],
          imageUrl: 'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&q=80&w=400',
          shortDesc: 'Thích đầm xếp ly ren, thích uống trà chiều thảo mộc.',
          desc: 'Một tiểu thư thỏ quý tộc từ Vương quốc Kẹo Bông. Thường xuyên tổ chức các buổi tiệc trà chiều lãng mạn cho các bạn gấu hồng cùng tham gia.',
          fullContent: 'Một tiểu thư thỏ quý tộc từ Vương quốc Kẹo Bông. Thường xuyên tổ chức các buổi tiệc trà chiều lãng mạn cho các bạn gấu hồng cùng tham gia.\n\nSở thích đặc biệt:\n- Sưu tầm ấm trà gốm sứ mini.\n- May váy xếp ly cho búp bê.',
          linkUrl: 'https://shopee.vn',
          privacy: 'public',
          createdAt: '2026-07-20T08:15:00.000Z',
          isTrending: false,
          isRecommended: true,
          nominations: 0
        }
      ]
    });
  });

  app.post("/api/characters", (req, res) => {
    // Implement save later
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
