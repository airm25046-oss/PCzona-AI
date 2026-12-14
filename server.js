
const express = require("express");
const multer = require("multer");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static("."));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

// PCzona kanallari
const CHANNELS = [
  {
    name: "Telegram",
    url: "https://t.me/pczona_off"
  },
  {
    name: "YouTube",
    url: "https://www.youtube.com/@PCzona_off"
  },
  {
    name: "Instagram",
    url: "https://www.instagram.com/pczona_off"
  }
];

// Kanallar ro'yxati
app.get("/api/channels", (req, res) => {
  res.json(CHANNELS);
});

// Telegram obunasini tekshirish
app.get("/api/check-subscription", async (req, res) => {
  try {
    const userId = req.query.userId;
    const token = process.env.BOT_TOKEN;

    if (!userId || !token) {
      return res.status(400).json({
        subscribed: false,
        error: "Telegram ma'lumotlari topilmadi"
      });
    }

    const response = await fetch(
      `https://api.telegram.org/bot${token}/getChatMember?chat_id=@pczona_off&user_id=${userId}`
    );

    const data = await response.json();

    const subscribed =
      data.ok &&
      ["creator", "administrator", "member"].includes(
        data.result.status
      );

    res.json({
      subscribed,
      telegram: subscribed,
      youtube: null,
      instagram: null,
      message: subscribed
        ? "Telegram obunasi tasdiqlandi"
        : "Telegram kanaliga obuna bo'ling"
    });

  } catch (error) {
    res.status(500).json({
      subscribed: false,
      error: error.message
    });
  }
});

// AI chatbot
app.post("/api/chat", upload.single("image"), async (req, res) => {
  try {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        reply: "OPENAI_API_KEY ulanmagan!"
      });
    }

    const content = [{
      type: "text",
      text: req.body.message || "Bu rasmni tasvirlab ber."
    }];

    if (req.file) {
      const base64 = req.file.buffer.toString("base64");

      content.push({
        type: "image_url",
        image_url: {
          url: `data:${req.file.mimetype};base64,${base64}`
        }
      });
    }

    const response = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: "Sen PCzona AI yordamchisisan. O'zbek tilida aniq va do'stona javob ber."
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
      throw new Error(data.error?.message || "AI API xatosi");
    }

    res.json({
      reply: data.choices[0].message.content
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      reply: "Xatolik: " + error.message
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("PCzona-AI ishga tushdi!");
});
