
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "12mb" }));
app.use(express.static(__dirname));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/api/status", (req, res) => {
  res.json({
    name: "PCzona AI",
    version: "4.0",
    aiReady: Boolean(process.env.OPENROUTER_API_KEY)
  });
});

app.post("/api/chat", upload.single("image"), async (req, res) => {
  try {
    const message = req.body.message || "";
    let history = [];

    try {
      history = JSON.parse(req.body.history || "[]");
    } catch {
      history = [];
    }

    if (!message.trim() && !req.file) {
      return res.status(400).json({ error: "Xabar yoki rasm yuboring." });
    }

    if (!process.env.OPENROUTER_API_KEY) {
      return res.status(500).json({
        error: "Render Environment ichida OPENROUTER_API_KEY topilmadi."
      });
    }

    const content = [];

    if (message.trim()) {
      content.push({ type: "text", text: message });
    }

    if (req.file) {
      const allowed = ["image/jpeg", "image/png", "image/webp"];
      if (!allowed.includes(req.file.mimetype)) {
        return res.status(400).json({
          error: "Faqat JPG, PNG yoki WEBP rasm yuborish mumkin."
        });
      }

      const base64 = req.file.buffer.toString("base64");
      content.push({
        type: "image_url",
        image_url: {
          url: `data:${req.file.mimetype};base64,${base64}`
        }
      });
    }

    const safeHistory = history
      .filter(m =>
        m &&
        ["user", "assistant"].includes(m.role) &&
        typeof m.content === "string"
      )
      .slice(-12)
      .map(m => ({ role: m.role, content: m.content }));

    const messages = [
      {
        role: "system",
        content:
          "Sen PCzona AI nomli aqlli yordamchisan. Asosan o'zbek tilida javob ber. Tabiiy, tushunarli, foydali gapir. Har safar salomlashma. Kerakli joylarda emoji ishlat. Kod so'ralsa, to'liq va ishlatishga tayyor kod ber. Foydalanuvchi rasm yuborsa, rasmni ko'rib tahlil qil. Rasm yoki video yaratish xizmati ulanmagan bo'lsa, yaratdim deb yolg'on aytma."
      },
      ...safeHistory,
      {
        role: "user",
        content: req.file ? content : message
      }
    ];

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer":
            process.env.APP_URL || "https://pczona-ai-1.onrender.com",
          "X-Title": "PCzona AI"
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_MODEL || "openrouter/free",
          messages
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenRouter:", data);
      return res.status(502).json({
        error: data.error?.message || "AI xizmatida xatolik."
      });
    }

    const answer = data.choices?.[0]?.message?.content;

    res.json({
      reply: typeof answer === "string"
        ? answer
        : "Kechirasiz, javob olinmadi."
    });

  } catch (error) {
    console.error("Server xatosi:", error);
    res.status(500).json({ error: "Serverda xatolik yuz berdi." });
  }
});

app.post("/api/generate-image", (req, res) => {
  res.status(501).json({
    error: "Rasm yaratish xizmati hali ulanmagan. Image API kerak."
  });
});

app.post("/api/generate-video", (req, res) => {
  res.status(501).json({
    error: "Video yaratish xizmati hali ulanmagan. Video API kerak."
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("PCzona AI v4.0 ishga tushdi: " + PORT);
});
