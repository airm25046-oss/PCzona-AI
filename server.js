
const express = require("express");
const multer = require("multer");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json({ limit: "20mb" }));
app.use(express.static(__dirname));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 5 }
});

const SYSTEM_PROMPT = `
Sen PCzona AI aqlli yordamchisisan.
Doimo foydalanuvchi bilan o'zbek tilida gaplash.
Har bir gapda mos emoji ishlat, lekin haddan oshirma.
Har safar salomlashma.

O'YINLAR:
Foydalanuvchi internetsiz yoki onlayn o'yin so'rasa,
telefon yoki kompyuteriga mos o'yinlar tavsiya qil.
O'yin nomi, hajmi, tizim talabi va rasmiy havolasini ber.
Havolani bilmasang, uni o'ylab topma.

O'YIN YARATISH:
Foydalanuvchi o'yin so'rasa, to'liq HTML, CSS va JavaScript kodini yoz.
Kod bitta HTML faylda ishlasin.
Telefon va kompyuterga mos bo'lsin.
Boshqaruv tugmalari, boshlash va qayta boshlash funksiyasi bo'lsin.
Kodning qolgan qismini foydalanuvchiga tashlab ketma.

RASM:
Yuborilgan rasmni tahlil qil va tushuntir.

JAVOBLAR:
Aniq, foydali va tushunarli javob ber.
Haqiqiy video yoki rasm yaratish xizmati ulanmagan bo'lsa, yaratdim deb aytma.
`;

app.get("/", (req, res) => {
  res.sendFile(__dirname + "/index.html");
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", name: "PCzona AI" });
});

app.get("/api/channels", (req, res) => {
  res.json([
    { name: "Telegram", url: "https://t.me/pczona_off" },
    { name: "YouTube", url: "https://www.youtube.com/@PCzona_off" },
    { name: "Instagram", url: "https://www.instagram.com/pczona_off" }
  ]);
});

app.post("/api/chat", upload.any(), async (req, res) => {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        reply: "OPENROUTER_API_KEY Render sozlamalarida topilmadi."
      });
    }

    const message = String(req.body.message || "Salom");
    let content = message;

    const file = (req.files || []).find(f =>
      f.mimetype && f.mimetype.startsWith("image/")
    );

    if (file) {
      content = [
        { type: "text", text: message || "Rasmni tasvirlab ber." },
        {
          type: "image_url",
          image_url: {
            url: `data:${file.mimetype};base64,${file.buffer.toString("base64")}`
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
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content }
          ]
        })
      }
    );

    const raw = await response.text();
    let data;

    try {
      data = JSON.parse(raw);
    } catch {
      return res.status(502).json({
        reply: "AI serveridan noto'g'ri javob keldi."
      });
    }

    if (!response.ok) {
      return res.status(response.status).json({
        reply: data.error?.message || "AI API xatosi."
      });
    }

    return res.json({
      reply: data.choices?.[0]?.message?.content || "Javob olinmadi."
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      reply: "Server xatosi: " + error.message
    });
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(400).json({
    reply: "Fayl xatosi: " + err.message
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("PCzona AI ishga tushdi! Port: " + PORT);
});
