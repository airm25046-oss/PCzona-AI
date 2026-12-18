
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const admin = require("firebase-admin");

const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.static("."));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }
});

// Firebase service account JSON ni Render ENV orqali beramiz.
let firebaseReady = false;

try {
  const serviceAccount = JSON.parse(
    process.env.FIREBASE_SERVICE_ACCOUNT
  );

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });

  firebaseReady = true;
  console.log("Firebase ulandi");
} catch (e) {
  console.error("Firebase sozlanmagan:", e.message);
}

const db = () => admin.firestore();

async function verifyUser(req, res, next) {
  if (!firebaseReady) {
    return res.status(500).json({ error: "Firebase sozlanmagan." });
  }

  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ")
      ? header.slice(7)
      : "";

    if (!token) {
      return res.status(401).json({ error: "Google akkaunt bilan kiring." });
    }

    req.user = await admin.auth().verifyIdToken(token);
    next();
  } catch (e) {
    return res.status(401).json({ error: "Kirish muddati tugagan. Qayta kiring." });
  }
}

const SYSTEM_PROMPT = `
Sen PCzona AI nomli aqlli yordamchisan.
Foydalanuvchiga tabiiy, tushunarli va do'stona o'zbek tilida javob ber.
Kerakli joyda emoji ishlat, lekin haddan tashqari ko'p emas.
Emojilarni oddiy matn sifatida ishlat, kod yoki texnik atamalarni keraksiz yozma.
Savolga to'g'ridan-to'g'ri javob ber.
O'yin yaratishni so'rasa, HTML/CSS/JavaScript bilan ishlaydigan
to'liq o'yin kodini bitta html code block ichida ber.
O'yin kodini oddiy suhbat matniga aralashtirma.
Rasm yoki video yaratish xizmati ulanmagan bo'lsa, yaratdim deb yolg'on aytma.
Noma'lum havolalarni ishonchli deb ko'rsatma.
`;

app.get("/api/status", (req, res) => {
  res.json({
    ok: true,
    firebase: firebaseReady,
    ai: Boolean(process.env.OPENROUTER_API_KEY)
  });
});

// AI chat + rasm tahlili
app.post("/api/chat", verifyUser, upload.single("image"), async (req, res) => {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ reply: "AI API kaliti sozlanmagan." });
    }

    const message = String(req.body.message || "").slice(0, 10000);
    if (!message && !req.file) {
      return res.status(400).json({ reply: "Xabar yozing yoki rasm yuboring." });
    }

    const userRef = db().collection("users").doc(req.user.uid);
    const historyRef = userRef.collection("messages");

    const oldMessages = await historyRef
      .orderBy("createdAt", "desc")
      .limit(12)
      .get();

    const history = oldMessages.docs.reverse().map(doc => {
      const d = doc.data();
      return {
        role: d.role,
        content: d.content
      };
    });

    let userContent = message || "Bu rasmni tahlil qilib ber.";

    if (req.file) {
      if (!req.file.mimetype.startsWith("image/")) {
        return res.status(400).json({ reply: "Faqat rasm yuboring." });
      }

      const base64 = req.file.buffer.toString("base64");

      userContent = [
        { type: "text", text: message || "Bu rasmda nima bor?" },
        {
          type: "image_url",
          image_url: {
            url: `data:${req.file.mimetype};base64,${base64}`
          }
        }
      ];
    }

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "https://pczona-ai-1.onrender.com",
        "X-Title": "PCzona AI"
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL || "openai/gpt-4o-mini",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...history,
          { role: "user", content: userContent }
        ]
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("AI xatosi:", data);
      return res.status(502).json({
        reply: data.error?.message || "AI hozir javob bera olmadi."
      });
    }

    const answer = data.choices?.[0]?.message?.content;

    if (!answer || typeof answer !== "string") {
      return res.status(502).json({ reply: "AI javobi olinmadi." });
    }

    const batch = db().batch();

    batch.set(userRef, {
      uid: req.user.uid,
      email: req.user.email || "",
      name: req.user.name || "",
      lastSeen: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    batch.set(historyRef.doc(), {
      role: "user",
      content: message || "[Rasm yuborildi]",
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    batch.set(historyRef.doc(), {
      role: "assistant",
      content: answer,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    await batch.commit();

    res.json({ reply: answer });
  } catch (e) {
    console.error(e);
    res.status(500).json({ reply: "Server xatosi. Keyinroq urinib ko'ring." });
  }
});

// Kirgan foydalanuvchining suhbat tarixi
app.get("/api/history", verifyUser, async (req, res) => {
  try {
    const snap = await db()
      .collection("users").doc(req.user.uid)
      .collection("messages")
      .orderBy("createdAt", "asc")
      .limit(100)
      .get();

    res.json(snap.docs.map(d => ({
      role: d.data().role,
      content: d.data().content
    })));
  } catch (e) {
    res.status(500).json({ error: "Tarixni olishda xatolik." });
  }
});

// Faqat admin foydalanuvchilar ro'yxatini ko'radi.
app.get("/api/admin/users", verifyUser, async (req, res) => {
  const adminEmail = (process.env.ADMIN_EMAIL || "").toLowerCase();

  if (!adminEmail || (req.user.email || "").toLowerCase() !== adminEmail) {
    return res.status(403).json({ error: "Ruxsat yo'q." });
  }

  try {
    const snap = await db().collection("users")
      .orderBy("lastSeen", "desc")
      .limit(100)
      .get();

    res.json(snap.docs.map(d => {
      const u = d.data();
      return {
        name: u.name || "",
        email: u.email || "",
        lastSeen: u.lastSeen?.toDate?.()?.toISOString() || ""
      };
    }));
  } catch (e) {
    res.status(500).json({ error: "Foydalanuvchilarni olishda xatolik." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("PCzona AI ishga tushdi!"));
