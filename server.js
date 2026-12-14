
const express = require("express");
const multer = require("multer");
const cors = require("cors");

const app = express();

app.use(cors({
  origin: [
    "https://airm25046-oss.github.io",
    "https://pczona-ai.onrender.com"
  ]
}));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

app.post("/api/chat", upload.single("image"), async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({reply:"AI API kaliti ulanmagan."});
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
          "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: "Sen PCzona AI yordamchisisan. O'zbek tilida aniq, foydali va do'stona javob ber."
            },
            { role: "user", content }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "AI xatosi");
    }

    res.json({
      reply: data.choices[0].message.content
    });

  } catch (error) {
    res.status(500).json({reply: "Xatolik: " + error.message});
  }
});

app.listen(process.env.PORT || 3000);
