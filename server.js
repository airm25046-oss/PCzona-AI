const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname)));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ error: "Xabar yozilmadi." });
    }

    if (!process.env.OPENROUTER_API_KEY) {
      return res.status(500).json({
        error: "OPENROUTER_API_KEY Render sozlamalarida yo‘q."
      });
    }

    const messages = [
      {
        role: "system",
        content: "Sen PCzona AI nomli aqlli yordamchisan. Foydalanuvchi bilan o‘zbek tilida tabiiy, samimiy va tushunarli gaplash. Kerakli joylarda me'yorida emoji ishlat. Har bir javobni salom bilan boshlama. Emoji belgilarini ovoz chiqarib o‘qima."
      },
      ...history.slice(-12).filter(m =>
        ["user", "assistant"].includes(m.role)
      ),
      { role: "user", content: message }
    ];

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "https://pczona-ai-1.onrender.com",
          "X-Title": "PCzona AI"
        },
        body: JSON.stringify({
          model: "openrouter/free",
          messages
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("AI xatosi:", data);
      return res.status(response.status).json({
        error: data.error?.message || "AI javob bera olmadi."
      });
    }

    const answer = data.choices?.[0]?.message?.content;

    res.json({
      reply: typeof answer === "string"
        ? answer
        : "Kechirasiz, javob olinmadi."
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Serverda xatolik yuz berdi." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("PCzona AI ishga tushdi: " + PORT);
});
