
const express = require("express");
const WebSocket = require("ws");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static("public"));

let launches = [];

const ws = new WebSocket(
  "wss://pumpportal.fun/api/data"
);

ws.on("open", () => {
  console.log("Connected to PumpPortal");

  ws.send(JSON.stringify({
    method: "subscribeNewToken"
  }));
});

ws.on("message", (data) => {
  try {
    const token = JSON.parse(data.toString());

    launches.unshift({
      ...token,
      detectedAt: new Date().toISOString()
    });

    launches = launches.slice(0, 100);

    console.log("New token detected:", token);
  } catch (error) {
    console.error("Message error:", error.message);
  }
});

ws.on("close", () => {
  console.log("PumpPortal connection closed");
});

ws.on("error", (error) => {
  console.error("WebSocket error:", error.message);
});

app.get("/", (req, res) => {
  res.json({
    status: "Pump.fun Live Monitor is running",
    totalLaunches: launches.length,
    launches
  });
});

app.get("/launches", (req, res) => {
  res.json(launches);
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
