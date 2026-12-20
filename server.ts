import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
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
