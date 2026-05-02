const express = require("express");
const fs = require("fs");
const path = require("path");
const app = express();

// ── Config ───────────────────────────────────────────────
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "FlightWellness2026";
const DATA_FILE = path.join(__dirname, "bookings.json");
const PORT = process.env.PORT || 3000;

// ── Middleware ───────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS — allow the GitHub Pages site to POST here
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Content-Type");
  res.header("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// ── Helpers ──────────────────────────────────────────────
function loadBookings() {
  if (!fs.existsSync(DATA_FILE)) return [];
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch(e) { return []; }
}

function saveBooking(data) {
  const bookings = loadBookings();
  bookings.unshift({ id: Date.now(), ...data, receivedAt: new Date().toISOString() });
  fs.writeFileSync(DATA_FILE, JSON.stringify(bookings, null, 2));
}

// ── Routes ───────────────────────────────────────────────

// Health check
app.get("/", (req, res) => {
  res.json({ status: "Flight Wellness server is running" });
});

// Form submission endpoint
app.post("/submit", (req, res) => {
  const { name, phone, email, goal, location, time, notes, source } = req.body;
  if (!name || !phone) {
    return res.status(400).json({ error: "Name and phone are required" });
  }
  saveBooking({ name, phone, email, goal, location, time, notes, source });
  res.json({ success: true, message: "Booking received" });
});

// Admin login page
app.get("/admin", (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Flight Wellness — Admin</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700&family=Cormorant+Garamond:ital,wght@0,300;0,400;1,400&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Montserrat",sans-serif;background:#1C1A16;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
.login-box{background:#F6EFE9;border-radius:12px;padding:48px 44px;width:100%;max-width:400px;text-align:center}
.login-title{font-family:"Cormorant Garamond",serif;font-size:36px;font-weight:300;color:#1C1A16;margin-bottom:6px}
.login-title em{font-style:italic;color:#886644}
.login-sub{font-size:12px;color:#8A8278;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:32px}
.login-label{font-size:10px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#383E41;display:block;text-align:left;margin-bottom:7px}
.login-input{width:100%;padding:13px 15px;font-family:"Montserrat",sans-serif;font-size:15px;color:#1C1A16;background:white;border:2px solid #E2D9D0;border-radius:6px;outline:none;transition:border-color .3s;margin-bottom:20px}
.login-input:focus{border-color:#77967C}
.login-btn{width:100%;font-family:"Montserrat",sans-serif;font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;background:#565229;color:white;border:none;padding:16px;border-radius:6px;cursor:pointer;transition:background .3s}
.login-btn:hover{background:#383E41}
.login-error{color:#B04040;font-size:12px;margin-top:12px;display:none}
</style>
</head>
<body>
<div class="login-box">
  <h1 class="login-title">Flight <em>Admin</em></h1>
  <p class="login-sub">Booking Dashboard</p>
  <form method="POST" action="/admin/login">
    <label class="login-label">Password</label>
    <input class="login-input" type="password" name="password" placeholder="Enter password" required autofocus />
    <button class="login-btn" type="submit">Sign In</button>
  </form>
</div>
</body>
</html>`);
});

// Admin login POST
app.post("/admin/login", (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    // Simple token in cookie
    res.cookie("flight_auth", Buffer.from(ADMIN_PASSWORD).toString("base64"), {
      httpOnly: true, maxAge: 24 * 60 * 60 * 1000
    });
    res.redirect("/admin/dashboard");
  } else {
    res.redirect("/admin?error=1");
  }
});

// Auth middleware
function requireAuth(req, res, next) {
  const cookie = req.cookies && req.cookies.flight_auth;
  const expected = Buffer.from(ADMIN_PASSWORD).toString("base64");
  if (cookie === expected) return next();
  res.redirect("/admin");
}
app.use(require("cookie-parser")());

// Admin dashboard
app.get("/admin/dashboard", requireAuth, (req, res) => {
  const bookings = loadBookings();
  const rows = bookings.map((b, i) => `
    <tr class="${i % 2 === 0 ? "even" : "odd"}">
      <td>${new Date(b.receivedAt).toLocaleDateString("en-NG", {day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})}</td>
      <td><strong>${b.name || ""}</strong></td>
      <td>${b.phone || ""}</td>
      <td>${b.email || ""}</td>
      <td>${b.goal || ""}</td>
      <td>${b.location || ""}</td>
      <td>${b.time || ""}</td>
      <td>${b.source || ""}</td>
    </tr>`).join("");

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Flight Wellness — Bookings</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Cormorant+Garamond:ital,wght@0,300;0,400;1,400&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Montserrat",sans-serif;background:#F6EFE9;color:#1C1A16;min-height:100vh}
.topbar{background:#1C1A16;padding:16px 32px;display:flex;justify-content:space-between;align-items:center}
.topbar-brand{font-family:"Cormorant Garamond",serif;font-size:24px;font-weight:300;color:#D7A564}
.topbar-brand em{font-style:italic}
.topbar-right{display:flex;align-items:center;gap:20px}
.topbar-count{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.45)}
.logout-btn{font-size:10px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.5);text-decoration:none;transition:color .3s}
.logout-btn:hover{color:#D7A564}
.main{padding:32px}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:32px}
.stat{background:white;border-radius:8px;padding:20px 24px;border-left:3px solid #77967C}
.stat-num{font-family:"Cormorant Garamond",serif;font-size:40px;font-weight:300;color:#886644;display:block;line-height:1}
.stat-label{font-size:9px;letter-spacing:2px;text-transform:uppercase;color:#8A8278;margin-top:4px;display:block}
.table-wrap{background:white;border-radius:8px;overflow:hidden;box-shadow:0 2px 12px rgba(28,26,22,.06)}
.table-header{padding:20px 24px;border-bottom:1px solid #F0EAE3;display:flex;justify-content:space-between;align-items:center}
.table-title{font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;color:#383E41}
.export-btn{font-size:10px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;background:#565229;color:white;border:none;padding:9px 20px;border-radius:4px;cursor:pointer;transition:background .3s;text-decoration:none}
.export-btn:hover{background:#383E41}
table{width:100%;border-collapse:collapse;font-size:13px}
thead tr{background:#1C1A16}
thead th{padding:12px 16px;text-align:left;font-size:9px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.55);white-space:nowrap}
tbody tr.even{background:#FDFAF7}
tbody tr.odd{background:white}
tbody tr:hover{background:#F6EFE9}
tbody td{padding:12px 16px;color:#3A3530;border-bottom:1px solid #F5EFE9;vertical-align:top;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
tbody td strong{color:#1C1A16;font-weight:600}
.empty{text-align:center;padding:60px 24px;color:#B0A89E}
.empty-icon{font-size:36px;display:block;margin-bottom:12px}
.empty-text{font-family:"Cormorant Garamond",serif;font-size:22px;font-style:italic;color:#C0B6AE}
@media(max-width:768px){
  .stats{grid-template-columns:1fr 1fr}
  .main{padding:16px}
  .topbar{padding:14px 16px}
  thead th:nth-child(n+5){display:none}
  tbody td:nth-child(n+5){display:none}
}
</style>
</head>
<body>
<div class="topbar">
  <div class="topbar-brand">Flight <em>Admin</em></div>
  <div class="topbar-right">
    <span class="topbar-count">${bookings.length} booking${bookings.length !== 1 ? "s" : ""}</span>
    <a href="/admin/logout" class="logout-btn">Sign Out</a>
  </div>
</div>
<div class="main">
  <div class="stats">
    <div class="stat"><span class="stat-num">${bookings.length}</span><span class="stat-label">Total Bookings</span></div>
    <div class="stat"><span class="stat-num">${bookings.filter(b => b.source && b.source.includes("Session")).length}</span><span class="stat-label">Session Requests</span></div>
    <div class="stat"><span class="stat-num">${bookings.filter(b => b.source && b.source.includes("Exit")).length}</span><span class="stat-label">Exit Captures</span></div>
    <div class="stat"><span class="stat-num">${bookings.filter(b => { const d = new Date(b.receivedAt); const now = new Date(); return now - d < 7 * 24 * 60 * 60 * 1000; }).length}</span><span class="stat-label">This Week</span></div>
  </div>
  <div class="table-wrap">
    <div class="table-header">
      <span class="table-title">All Bookings</span>
      <a href="/admin/export" class="export-btn">Export CSV</a>
    </div>
    <table>
      <thead><tr>
        <th>Date</th><th>Name</th><th>WhatsApp</th><th>Email</th>
        <th>Goal</th><th>Location</th><th>Preferred Time</th><th>Source</th>
      </tr></thead>
      <tbody>
        ${rows || '<tr><td colspan="8"><div class="empty"><span class="empty-icon">✦</span><div class="empty-text">No bookings yet. They will appear here.</div></div></td></tr>'}
      </tbody>
    </table>
  </div>
</div>
</body>
</html>`);
});

// Export CSV
app.get("/admin/export", requireAuth, (req, res) => {
  const bookings = loadBookings();
  const headers = "Date,Name,WhatsApp,Email,Goal,Location,Preferred Time,Notes,Source";
  const rows = bookings.map(b =>
    [b.receivedAt, b.name, b.phone, b.email, b.goal, b.location, b.time, b.notes, b.source]
    .map(v => `"${(v||"").replace(/"/g, '""')}"`)
    .join(",")
  ).join("\n");
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=flight-bookings.csv");
  res.send(headers + "\n" + rows);
});

// Logout
app.get("/admin/logout", (req, res) => {
  res.clearCookie("flight_auth");
  res.redirect("/admin");
});

app.listen(PORT, () => console.log("Flight server running on port", PORT));
