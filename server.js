import express from "express";
import axios from "axios";

const app = express();
app.use(express.json());

const {
  GEMINI_API_KEY,
  WHATSAPP_TOKEN,
  PHONE_NUMBER_ID,
  VERIFY_TOKEN
} = process.env;

const expectedVerifyToken = (VERIFY_TOKEN || "").trim();

app.get("/", (req, res) => {
  res.send("Lakshya Associates AI is running!");
});

app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = (req.query["hub.verify_token"] || "").toString().trim();
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && expectedVerifyToken && token === expectedVerifyToken) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

app.post("/webhook", async (req, res) => {
  res.sendStatus(200);

  try {
    const message = req.body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!message || message.type !== "text") return;

    const customerNumber = message.from;
    const question = message.text.body;

    const prompt = [
      "You are Lakshya Associates customer support in Nikol, Ahmedabad.",
      "Reply in simple, polite Gujarati (matching customer language only if clearly requested).",
      "Help with home loans, personal loans, business loans, car loans, balance transfer (starting from 7.65% p.a. subject to eligibility), top-up loans, and term insurance.",
      "Never promise loan approval or guaranteed interest rates.",
      "For direct assistance, share contacts: Ravi Kadiya (7600013120), Kartik Kadiya (9173047321), Office/WhatsApp (9023419673).",
      `Customer: ${question}`
    ].join(" ");

    const ai = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${GEMINI_API_KEY}`,
      {
        contents: [{ parts: [{ text: prompt }] }]
      }
    );

    const answer =
      ai.data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "નમસ્કાર! Lakshya Associates (નિકોલ, અમદાવાદ) માં આપનું સ્વાગત છે. વધુ માહિતી માટે રવિ કડિયા (7600013120) અથવા કાર્તિક કડિયા (9173047321) નો સંપર્ક કરો.";

    await axios.post(
      `https://graph.facebook.com/v23.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to: customerNumber,
        type: "text",
        text: { body: answer }
      },
      {
        headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` }
      }
    );
  } catch (error) {
    console.error("AI reply error:", error.response?.data || error.message);
  }
});

app.listen(process.env.PORT || 3000, () => {
  console.log("Server is running");
});
