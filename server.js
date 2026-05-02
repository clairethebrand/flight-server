const express = require("express");
const fs = require("fs");
const path = require("path");
const cookieParser = require("cookie-parser");
const app = express();

// ── Config ───────────────────────────────────────────────
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "FlightAdmin2026";
const DATA_FILE = path.join(__dirname, "bookings.json");
const PORT = process.env.PORT || 3000;

// ── Middleware ───────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// CORS — allow any browser to POST here
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Content-Type, Accept");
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
  bookings.unshift({
    id: Date.now(),
    name:      data.name      || "",
    phone:     data.phone     || "",
    email:     data.email     || "",
    goal:      data.goal      || "",
    location:  data.location  || "",
    time:      data.time      || "",
    notes:     data.notes     || "",
    source:    data.source    || "Website",
    receivedAt: new Date().toISOString()
  });
  fs.writeFileSync(DATA_FILE, JSON.stringify(bookings, null, 2));
}

function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies.flight_auth;
  const expected = Buffer.from(ADMIN_PASSWORD).toString("base64");
  if (token === expected) return next();
  res.redirect("/admin");
}

// ── Routes ───────────────────────────────────────────────

// Health check
app.get("/", (req, res) => {
  res.json({ status: "Flight Wellness server is running" });
});

// Form submission
app.post("/submit", (req, res) => {
  try {
    const { name, phone } = req.body;
    if (!name || !phone) return res.status(400).json({ error: "Name and phone required" });
    saveBooking(req.body);
    res.json({ success: true });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// Admin login page
app.get("/admin", (req, res) => {
  const error = req.query.error ? '<p style="color:#B04040;font-size:13px;margin-top:12px">Incorrect password. Try again.</p>' : "";
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Flight Wellness Admin</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700&family=Cormorant+Garamond:ital,wght@0,300;1,400&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Montserrat",sans-serif;background:#1C1A16;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
.box{background:#F6EFE9;border-radius:12px;padding:48px 44px;width:100%;max-width:400px;text-align:center}
h1{font-family:"Cormorant Garamond",serif;font-size:38px;font-weight:300;color:#1C1A16;margin-bottom:4px}
h1 em{font-style:italic;color:#886644}
.sub{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#8A8278;margin-bottom:32px}
label{font-size:10px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#383E41;display:block;text-align:left;margin-bottom:7px}
input{width:100%;padding:14px 15px;font-family:"Montserrat",sans-serif;font-size:15px;color:#1C1A16;background:white;border:2px solid #E2D9D0;border-radius:6px;outline:none;transition:border-color .3s;margin-bottom:20px}
input:focus{border-color:#77967C}
button{width:100%;font-family:"Montserrat",sans-serif;font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;background:#565229;color:white;border:none;padding:16px;border-radius:6px;cursor:pointer;transition:background .3s}
button:hover{background:#383E41}
</style>
</head>
<body>
<div class="box">
  <h1>Flight <em>Admin</em></h1>
  <p class="sub">Booking Dashboard</p>
  <form method="POST" action="/admin/login">
    <label>Password</label>
    <input type="password" name="password" placeholder="Enter your password" required autofocus />
    <button type="submit">Sign In</button>
    ${error}
  </form>
</div>
</body>
</html>`);
});

// Admin login POST
app.post("/admin/login", (req, res) => {
  if (req.body.password === ADMIN_PASSWORD) {
    res.cookie("flight_auth", Buffer.from(ADMIN_PASSWORD).toString("base64"), {
      httpOnly: true, maxAge: 24 * 60 * 60 * 1000
    });
    res.redirect("/admin/dashboard");
  } else {
    res.redirect("/admin?error=1");
  }
});

// Admin dashboard
app.get("/admin/dashboard", requireAuth, (req, res) => {
  const bookings = loadBookings();
  const total = bookings.length;
  const sessions = bookings.filter(b => (b.source||"").includes("Session")).length;
  const exits = bookings.filter(b => (b.source||"").includes("Exit")).length;
  const thisWeek = bookings.filter(b => {
    return b.receivedAt && (Date.now() - new Date(b.receivedAt).getTime()) < 7*24*60*60*1000;
  }).length;

  const rows = bookings.length ? bookings.map((b,i) => `
  <tr class="${i%2===0?"even":"odd"}">
    <td>${b.receivedAt ? new Date(b.receivedAt).toLocaleString("en-NG",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}) : ""}</td>
    <td><strong>${b.name}</strong></td>
    <td><a href="https://wa.me/${(b.phone||"").replace(/\D/g,"")}" style="color:#77967C;text-decoration:none">${b.phone}</a></td>
    <td>${b.email||""}</td>
    <td>${b.goal||""}</td>
    <td>${b.location||""}</td>
    <td>${b.time||""}</td>
    <td><span style="font-size:10px;background:#F0EAE3;padding:3px 8px;border-radius:10px;color:#886644">${b.source||""}</span></td>
  </tr>`).join("") : `<tr><td colspan="8" style="text-align:center;padding:60px;color:#C0B6AE;font-family:'Cormorant Garamond',serif;font-size:22px;font-style:italic">No bookings yet. They will appear here.</td></tr>`;

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Flight Wellness — Bookings</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Cormorant+Garamond:ital,wght@0,300;1,400&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Montserrat",sans-serif;background:#F6EFE9;color:#1C1A16;min-height:100vh}
.topbar{background:#1C1A16;padding:16px 32px;display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;z-index:10}
.brand{font-family:"Cormorant Garamond",serif;font-size:26px;font-weight:300;color:#D7A564}
.brand em{font-style:italic}
.topbar-right{display:flex;align-items:center;gap:20px}
.count{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.4)}
a.logout{font-size:10px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.45);text-decoration:none;transition:color .3s}
a.logout:hover{color:#D7A564}
.main{padding:28px 32px}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:28px}
.stat{background:white;border-radius:8px;padding:18px 22px;border-left:3px solid #77967C;box-shadow:0 2px 8px rgba(28,26,22,.06)}
.stat-num{font-family:"Cormorant Garamond",serif;font-size:42px;font-weight:300;color:#886644;display:block;line-height:1}
.stat-label{font-size:9px;letter-spacing:2px;text-transform:uppercase;color:#8A8278;margin-top:5px;display:block}
.card{background:white;border-radius:8px;overflow:hidden;box-shadow:0 2px 12px rgba(28,26,22,.06)}
.card-header{padding:18px 24px;border-bottom:1px solid #F0EAE3;display:flex;justify-content:space-between;align-items:center}
.card-title{font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;color:#383E41}
a.export{font-size:10px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;background:#565229;color:white;padding:9px 20px;border-radius:4px;text-decoration:none;transition:background .3s}
a.export:hover{background:#383E41}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13px;min-width:700px}
thead tr{background:#1C1A16}
thead th{padding:11px 16px;text-align:left;font-size:9px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.5);white-space:nowrap}
tbody tr.even{background:#FDFAF7}
tbody tr.odd{background:white}
tbody tr:hover{background:#F6EFE9;transition:background .2s}
tbody td{padding:12px 16px;border-bottom:1px solid #F5EFE9;vertical-align:middle;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
tbody td strong{font-weight:600;color:#1C1A16}
@media(max-width:768px){
  .main{padding:16px}
  .stats{grid-template-columns:1fr 1fr}
  .topbar{padding:12px 16px}
}
</style>
</head>
<body>
<div class="topbar">
  <div class="brand">Flight <em>Admin</em></div>
  <div class="topbar-right">
    <span class="count">${total} booking${total!==1?"s":""}</span>
    <a href="/admin/logout" class="logout">Sign Out</a>
  </div>
</div>
<div class="main">
  <div class="stats">
    <div class="stat"><span class="stat-num">${total}</span><span class="stat-label">Total Bookings</span></div>
    <div class="stat"><span class="stat-num">${sessions}</span><span class="stat-label">Session Requests</span></div>
    <div class="stat"><span class="stat-num">${exits}</span><span class="stat-label">Exit Captures</span></div>
    <div class="stat"><span class="stat-num">${thisWeek}</span><span class="stat-label">This Week</span></div>
  </div>
  <div class="card">
    <div class="card-header">
      <span class="card-title">All Bookings</span>
      <a href="/admin/export" class="export">Export CSV</a>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th>Date</th><th>Name</th><th>WhatsApp</th><th>Email</th>
          <th>Goal</th><th>Location</th><th>Preferred Time</th><th>Source</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>
</div>
</body>
</html>`);
});

// Export CSV
app.get("/admin/export", requireAuth, (req, res) => {
  const bookings = loadBookings();
  const headers = ["Date","Name","WhatsApp","Email","Goal","Location","Preferred Time","Notes","Source"].join(",");
  const rows = bookings.map(b =>
    [b.receivedAt,b.name,b.phone,b.email,b.goal,b.location,b.time,b.notes,b.source]
    .map(v => `"${(v||"").replace(/"/g,'""')}"`)
    .join(",")
  ).join("\n");
  res.setHeader("Content-Type","text/csv");
  res.setHeader("Content-Disposition","attachment; filename=flight-bookings.csv");
  res.send(headers + "\n" + rows);
});

// Logout
app.get("/admin/logout", (req, res) => {
  res.clearCookie("flight_auth");
  res.redirect("/admin");
});

app.listen(PORT, () => console.log(`Flight Wellness server running on port ${PORT}`));
