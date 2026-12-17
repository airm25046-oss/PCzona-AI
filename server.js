
const express = require("express");
const multer = require("multer");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static("."));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

// PCzona kanallari
const CHANNELS = [
  { name: "Telegram", url: "https://t.me/pczona_off" },
  { name: "YouTube", url: "https://www.youtube.com/@PCzona_off" },
  { name: "Instagram", url: "https://www.instagram.com/pczona_off" }
];

app.get("/api/channels", (req, res) => {
  res.json(CHANNELS);
});

// AI chatbot — OpenRouter
app.post("/api/chat", upload.single("image"), async (req, res) => {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        reply: "OPENROUTER_API_KEY Render sozlamalarida topilmadi."
      });
    }

    const message = req.body.message || "Salom";

    let content = message;

    if (req.file) {
      const base64 = req.file.buffer.toString("base64");
      content = [
        { type: "text", text: message || "Bu rasmni tasvirlab ber." },
        {
          type: "image_url",
          image_url: {
            url: `data:${req.file.mimetype};base64,${base64}`
          }
        }
      ];
    }

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://pczona-ai-1.onrender.com",
          "X-Title": "PCzona AI"
        },
        body: JSON.stringify({
          model: "openai/gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: "Sen PCzona AI yordamchisisan. Har doim o'zbek tilida aniq va do'stona javob ber."
            },
            {
              role: "user",
              content
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenRouter xatosi:", data);
      return res.status(response.status).json({
        reply: data.error?.message || "OpenRouter API xatosi"
      });
    }

    res.json({
      reply: data.choices?.[0]?.message?.content || "Javob olinmadi."
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      reply: "Server xatosi: " + error.message
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("PCzona-AI ishga tushdi!");
});
