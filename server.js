const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req, res) => res.json({ ok: true }));

const players = new Map();
const ARENA = 24;
const MAX_HEALTH = 100;

function cleanName(value) {
  return String(value || "Player").replace(/[<>&"'`]/g, "").trim().slice(0, 16) || "Player";
}
function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
function publicPlayers() {
  return [...players.values()].map(p => ({
    id: p.id, name: p.name, x: p.x, z: p.z, yaw: p.yaw,
    health: p.health, score: p.score, color: p.color
  }));
}
function respawn(p) {
  p.x = (Math.random() - .5) * 16;
  p.z = (Math.random() - .5) * 16;
  p.health = MAX_HEALTH;
}

io.on("connection", socket => {
  socket.on("join", payload => {
    if (players.has(socket.id)) return;
    const colors = ["#39b8ff", "#ff775e", "#9c83ff", "#5cdb9b", "#f2c14e", "#ff78bc"];
    const p = {
      id: socket.id, name: cleanName(payload && payload.name),
      x: (Math.random() - .5) * 16, z: (Math.random() - .5) * 16,
      yaw: 0, health: MAX_HEALTH, score: 0,
      color: colors[Math.floor(Math.random() * colors.length)],
      lastMove: 0, lastShot: 0
    };
    players.set(socket.id, p);
    socket.emit("welcome", { id: socket.id, players: publicPlayers() });
    socket.broadcast.emit("playerJoined", {
      id: p.id, name: p.name, x: p.x, z: p.z, yaw: p.yaw,
      health: p.health, score: p.score, color: p.color
    });
    io.emit("leaderboard", publicPlayers());
  });

  // Server validates and clamps movement; clients cannot teleport outside the arena.
  socket.on("move", data => {
    const p = players.get(socket.id);
    if (!p || !data) return;
    const now = Date.now();
    if (now - p.lastMove < 25) return;
    p.lastMove = now;
    p.x = clamp(Number(data.x) || 0, -ARENA / 2, ARENA / 2);
    p.z = clamp(Number(data.z) || 0, -ARENA / 2, ARENA / 2);
    p.yaw = Number.isFinite(data.yaw) ? data.yaw : p.yaw;
    socket.broadcast.emit("playerMoved", {
      id: p.id, x: p.x, z: p.z, yaw: p.yaw, health: p.health, score: p.score
    });
  });

  // Hits are checked on the server using player positions and reported aim direction.
  socket.on("shoot", data => {
    const shooter = players.get(socket.id);
    if (!shooter || !data || Date.now() - shooter.lastShot < 220) return;
    shooter.lastShot = Date.now();
    const yaw = Number(data.yaw);
    if (!Number.isFinite(yaw)) return;
    const range = 22, halfAngle = 0.105;
    let target = null, best = halfAngle;
    for (const candidate of players.values()) {
      if (candidate.id === shooter.id || candidate.health <= 0) continue;
      const dx = candidate.x - shooter.x, dz = candidate.z - shooter.z;
      const distance = Math.hypot(dx, dz);
      const angleTo = Math.atan2(-dx, -dz);
      let delta = Math.atan2(Math.sin(angleTo - yaw), Math.cos(angleTo - yaw));
      const angle = Math.abs(delta);
      if (distance <= range && angle < best) {
        best = angle;
        target = candidate;
      }
    }
    if (target) {
      target.health = Math.max(0, target.health - 34);
      if (target.health === 0) {
        shooter.score += 1;
        io.to(shooter.id).emit("elimination", { victim: target.name, score: shooter.score });
        respawn(target);
        io.to(target.id).emit("respawned");
      }
      io.emit("playerState", {
        id: target.id, x: target.x, z: target.z, yaw: target.yaw,
        health: target.health, score: target.score
      });
      io.emit("leaderboard", publicPlayers());
    }
    socket.emit("shotFired");
  });

  socket.on("disconnect", () => {
    const p = players.get(socket.id);
    if (!p) return;
    players.delete(socket.id);
    io.emit("playerLeft", { id: socket.id, name: p.name });
    io.emit("leaderboard", publicPlayers());
  });
});

server.listen(PORT, () => console.log(`Arena Strike running on port ${PORT}`));
