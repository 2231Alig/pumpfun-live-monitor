
const express = require("express");
const WebSocket = require("ws");

const app = express();
const PORT = process.env.PORT || 3000;

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

app.use(express.json());
app.use(express.static("public"));

let launches = [];

function escapeHTML(value) {
  return String(value || "N/A").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

async function sendTelegram(token) {
  if (!BOT_TOKEN || !CHAT_ID) {
    console.log("Telegram credentials missing");
    return;
  }

  const marketCap = Number(token.marketCapSol);

  const marketCapText =
    Number.isFinite(marketCap) && marketCap > 0
      ? marketCap.toFixed(2) + " SOL"
      : "Not available";

  const marketCapCategory =
    !Number.isFinite(marketCap) || marketCap <= 0
      ? "Unknown"
      : marketCap < 5
      ? "🌱 Early Launch"
      : marketCap <= 20
      ? "📈 Growing"
      : "🔥 Higher Market Cap";

  const creator =
    token.traderPublicKey || token.creator || "Not available";

  const message =
    "🚀 <b>NEW PUMP.FUN LAUNCH!</b>\n\n" +
    "🪙 <b>Name:</b> " + escapeHTML(token.name) + "\n" +
    "🔤 <b>Symbol:</b> " + escapeHTML(token.symbol) + "\n\n" +
    "💰 <b>Market Cap:</b> " + marketCapText + "\n" +
    "📊 <b>Category:</b> " + marketCapCategory + "\n\n" +
    "👛 <b>Creator Wallet:</b>\n<code>" +
    escapeHTML(creator) + "</code>\n\n" +
    "📍 <b>Mint:</b>\n<code>" +
    escapeHTML(token.mint) + "</code>\n\n" +
    "🔗 <a href=\"https://pump.fun/coin/" +
    encodeURIComponent(token.mint || "") +
    "\">View on Pump.fun</a>\n\n" +
    "⚠️ <i>Market cap is not a guarantee of value or safety.</i>";

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: CHAT_ID,
          text: message,
          parse_mode: "HTML",
          disable_web_page_preview: true
        })
      }
    );

    const result = await response.json();

    if (!result.ok) {
      console.error("Telegram error:", result.description);
    } else {
      console.log("Telegram alert sent successfully");
    }
  } catch (error) {
    console.error("Telegram sending failed:", error.message);
  }
}
let pumpPortalConnected = false;
function connectPumpPortal() {
  console.log("Connecting to PumpPortal...");

  const ws = new WebSocket("wss://pumpportal.fun/api/data");

  ws.on("open", () => {
    console.log("Connected to PumpPortal");

    ws.send(JSON.stringify({
      method: "subscribeNewToken"
    }));
  });

  ws.on("message", async (data) => {
    try {
      const token = JSON.parse(data.toString());

      launches.unshift({
        ...token,
        detectedAt: new Date().toISOString()
      });

      launches = launches.slice(0, 100);

      console.log("New token:", token.name, token.symbol);

      await sendTelegram(token);
    } catch (error) {
      console.error("Token processing error:", error.message);
    }
  });

  ws.on("error", (error) => {
    console.error("WebSocket error:", error.message);
  });

  ws.on("close", () => {
    console.log("PumpPortal disconnected. Reconnecting in 5 seconds...");

    setTimeout(connectPumpPortal, 5000);
  });
}

connectPumpPortal();

app.get("/", (req, res) => {
  res.sendFile(__dirname + "/public/index.html");
});

app.get("/launches", (req, res) => {
  res.json(launches);
});

app.listen(PORT, () => {
  console.log("Pump.fun monitor running on port " + PORT);
});
