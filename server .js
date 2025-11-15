import express from "express";
import { WebSocketServer } from "ws";

const app = express();
const rooms = {};

// سرور HTTP
const server = app.listen(process.env.PORT || 3000);

// WebSocket Server
const wss = new WebSocketServer({ noServer: true });

// اتصال WebSocket
wss.on("connection", ws => {

  ws.on("message", msg => {
    let data;
    try {
      data = JSON.parse(msg);
    } catch {
      // JSON نامعتبر → نادیده گرفته شود
      return;
    }

    // کاربر وارد اتاق شد
    if (data.type === "join") {
      const key = data.key;
      if (!rooms[key]) rooms[key] = [];
      rooms[key].push(ws);

      // ارسال پیام connecting به کلاینت
      ws.send(JSON.stringify({ type: "connecting" }));

      // اگر دو نفر حاضر شدند → ready
      if (rooms[key].length === 2) {
        rooms[key].forEach(s =>
          s.send(JSON.stringify({ type: "ready" }))
        );
      }
      return;
    }

    // تبادل signaling data (offer / answer / ice)
    if (["offer", "answer", "ice"].includes(data.type)) {
      const key = data.key;
      if (rooms[key]) {
        rooms[key].filter(s => s !== ws).forEach(s => s.send(msg));
      }
      return;
    }
  });

  // هنگام قطع اتصال → پاکسازی اتاق و ارسال پیام failed
  ws.on("close", () => {
    for (const key in rooms) {
      rooms[key] = rooms[key].filter(s => s !== ws);
      if (rooms[key].length === 0) delete rooms[key];
    }
  });

  ws.on("error", () => {
    ws.send(JSON.stringify({ type: "failed" }));
  });
});

// Upgrade HTTP → WebSocket
server.on("upgrade", (req, socket, head) => {
  wss.handleUpgrade(req, socket, head, ws => {
    wss.emit("connection", ws, req);
  });
});