
const express = require("express");
const multer = require("multer");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json({ limit: "20mb" }));
app.use(express.static("."));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 5
  }
});

const CHANNELS = [
  { name: "Telegram", url: "https://t.me/pczona_off" },
  { name: "YouTube", url: "https://www.youtube.com/@PCzona_off" },
  { name: "Instagram", url: "https://www.instagram.com/pczona_off" }
];

app.get("/", (req, res) => {
  res.sendFile(__dirname + "/index.html");
});

app.get("/api/channels", (req, res) => {
  res.json(CHANNELS);
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "PCzona AI server ishlayapti!"
  });
});

app.post("/api/chat", upload.any(), async (req, res) => {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        reply: "OPENROUTER_API_KEY Render Environment sozlamalarida topilmadi."
      });
    }

    const message = req.body.message || "Salom";
    const files = req.files || [];

    let content = message;

    if (files.length > 0) {
      const file = files[0];

      if (!file.mimetype.startsWith("image/")) {
        return res.status(400).json({
          reply: "Hozircha faqat rasm yuborish mumkin."
        });
      }

      const base64 = file.buffer.toString("base64");

      content = [
        {
          type: "text",
          text: message || "Bu rasmni tahlil qilib ber."
        },
        {
          type: "image_url",
          image_url: {
            url: `data:${file.mimetype};base64,${base64}`
          }
        }
      ];
    }

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://pczona-ai-1.onrender.com",
          "X-Title": "PCzona AI"
        },
        body: JSON.stringify({
          model: "openai/gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: "Sen PCzona AI yordamchisisan. Foydalanuvchiga doimo o'zbek tilida aniq, foydali va do'stona javob ber. Har bir javobda vaziyatga mos emoji ishlat."
            },
            {
              role: "user",
              content: content
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenRouter:", data);

      return res.status(response.status).json({
        reply: data.error?.message || "AI API bilan bog'lanishda xatolik."
      });
    }

    res.json({
      reply:
        data.choices?.[0]?.message?.content ||
        "AI javob qaytarmadi."
    });

  } catch (error) {
    console.error("Chat xatosi:", error);

    res.status(500).json({
      reply: "Server xatosi: " + error.message
    });
  }
});

app.use((err, req, res, next) => {
  console.error("Fayl xatosi:", err);

  res.status(400).json({
    reply: "Fayl yuborishda xatolik: " + err.message
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("PCzona AI ishga tushdi! Port: " + PORT);
});
