const express = require("express");
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const pino = require("pino");
const QRCode = require("qrcode");

const app = express();
const PORT = process.env.PORT || 3000;

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

let latestQR = "";
let connectionStatus = "Starting...";

// બ્રાઉઝરમાં QR Code જોવા માટેનું પેજ
app.get("/", async (req, res) => {
  if (connectionStatus === "Connected") {
    return res.send("<h2>✅ Lakshya Associates AI WhatsApp Bot Connected!</h2>");
  }
  if (latestQR) {
    const qrImage = await QRCode.toDataURL(latestQR);
    return res.send(`
      <h2>Scan this QR in WhatsApp (Linked Devices)</h2>
      <p>Status: ${connectionStatus}</p>
      <img src="${qrImage}" style="width:300px;height:300px;" />
      <script>setTimeout(() => location.reload(), 10000);</script>
    `);
  }
  res.send(`<h2>Status: ${connectionStatus}</h2><p>Refresh after 10 seconds...</p>`);
});

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("auth_info");

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      latestQR = qr;
      connectionStatus = "Waiting for QR Scan";
    }
    if (connection === "open") {
      latestQR = "";
      connectionStatus = "Connected";
      console.log("✅ WhatsApp Bot Connected!");
    }
    if (connection === "close") {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      connectionStatus = "Disconnected, reconnecting...";
      if (shouldReconnect) startBot();
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const from = msg.key.remoteJid;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
    if (!text) return;

    try {
      const prompt = `તમે Lakshya Associates (નિકોલ, અમદાવાદ) ના AI આસિસ્ટન્ટ છો. તમે Home Loan, Personal Loan, Business Loan, Car Loan, Balance Transfer (7.65% થી શરૂ) અને Term Insurance વિશે ટૂંકમાં, વિનમ્રતાથી અને ગુજરાતીમાં જવાબ આપો. વધુ માહિતી માટે રવિ કડિયા (7600013128) અથવા કાર્તિક કડિયા (9173041200) નો સંપર્ક કરવા જણાવો.\n\nગ્રાહકનો પ્રશ્ન: ${text}`;
      const result = await model.generateContent(prompt);
      const reply = result.response.text();

      await sock.sendMessage(from, { text: reply });
    } catch (err) {
      console.error("AI Error:", err.message);
      await sock.sendMessage(from, {
        text: "નમસ્કાર! Lakshya Associates (નિકોલ, અમદાવાદ) માં આપનું સ્વાગત છે. વધુ માહિતી માટે રવિ કડિયા (7600013128) અથવા કાર્તિક કડિયા (9173041200) નો સંપર્ક કરો."
      });
    }
  });
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  startBot();
});
 
   
