
const express = require("express");
const multer = require("multer");

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(express.static("."));

app.post("/api/chat", upload.single("image"), async (req, res) => {
  try {
    const message = req.body.message || "";
    const image = req.file;

    const content = [{ type: "text", text: message }];

    if (image) {
      const base64 = image.buffer.toString("base64");
      content.push({
        type: "image_url",
        image_url: {
          url: `data:${image.mimetype};base64,${base64}`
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
          messages: [{ role: "user", content }]
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error?.message || "AI xatosi");
    }

    res.json({
      reply: result.choices[0].message.content
    });

  } catch (error) {
    res.status(500).json({ reply: error.message });
  }
});

app.listen(process.env.PORT || 3000);
