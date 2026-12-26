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

app.get("/", (req, res) => {
  res.send("Lakshya Associates AI is running!");
});

app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  res.sendStatus(403);
});

app.post("/webhook", async (req, res) => {
  res.sendStatus(200);

  try {
    const message = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!message || message.type !== "text") return;

    const customerNumber = message.from;
    const question = message.text.body;

    const ai = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${GEMINI_API_KEY}`,
      {
        contents: [{ parts: [{ text:
          `You are Lakshya Associates customer support. Reply in simple Gujarati. Help with home loans, personal loans, business loans, balance transfer and term insurance. Never promise loan approval or guaranteed rates. Customer: ${question}`
        }]}]
      }
    );

    const answer = ai.data.candidates[0].content.parts[0].text;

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
    console.error("AI reply error:", error.message);
  }
});

app.listen(process.env.PORT || 3000);
