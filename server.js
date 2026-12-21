// Ma Boutique - Serveur Cloud (API Sync + Catalogue + E-mails OTP + Web Client)
// Pret pour hebergement sur Render, Railway, Fly.io ou VPS Node.js (>= 18)

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const nodemailer = require("nodemailer");

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const BACKUP_DIR = path.join(DATA_DIR, "backups");
const DATA_FILE = path.join(DATA_DIR, "boutique.json");
const ADMIN_SYNC_KEY = (process.env.ADMIN_SYNC_KEY || "").trim();

const app = express();
app.use(cors({ origin: "*", methods: ["GET", "POST", "PUT", "OPTIONS"], allowedHeaders: ["Content-Type", "X-Boutique", "X-Admin-Key"] }));
app.use(express.json({ limit: "50mb" }));

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function ymd() {
  const d = new Date();
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function emptyState() {
  return {
    products: [],
    sales: [],
    users: [],
    clientOrders: [],
    services: [],
    log: []
  };
}

function readData() {
  ensureDirs();
  if (!fs.existsSync(DATA_FILE)) return emptyState();
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw || "{}");
    if (!parsed || typeof parsed !== "object") return emptyState();
    return parsed;
  } catch (e) {
    console.error("Erreur lecture boutique.json:", e.message);
    return emptyState();
  }
}

function writeData(obj) {
  ensureDirs();
  const tmp = DATA_FILE + ".tmp";
  const text = JSON.stringify(obj);
  fs.writeFileSync(tmp, text, "utf8");
  fs.renameSync(tmp, DATA_FILE);
  try {
    fs.copyFileSync(DATA_FILE, path.join(BACKUP_DIR, `boutique_${ymd()}.json`));
  } catch (_) {}
}

// Configuration SMTP pour l'envoi reel des codes OTP par e-mail
function createTransporter() {
  const host = (process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").trim();
  if (!host || !user || !pass) return null;
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });
}

// === API Sante ===
app.get("/health", (req, res) => {
  const data = readData();
  res.json({
    ok: true,
    service: "ma-boutique-cloud",
    products: Array.isArray(data.products) ? data.products.length : 0,
    users: Array.isArray(data.users) ? data.users.length : 0,
    orders: Array.isArray(data.clientOrders) ? data.clientOrders.length : 0,
    emailConfigured: !!createTransporter(),
    time: new Date().toISOString()
  });
});

// === API Synchronisation (Catalogue, produits, photos, comptes, commandes) ===
app.get(["/api/sync", "/api/data"], (req, res) => {
  try {
    const data = readData();
    res.setHeader("Cache-Control", "no-store");
    res.json(data);
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post(["/api/sync", "/api/data"], (req, res) => {
  handleWriteSync(req, res, false);
});

app.put(["/api/sync", "/api/data"], (req, res) => {
  handleWriteSync(req, res, false);
});

// Route dediee au PC proprietaire pour cloner tout le catalogue vers le serveur cloud
app.post("/api/admin/upload-catalog", (req, res) => {
  if (ADMIN_SYNC_KEY) {
    const key = String(req.headers["x-admin-key"] || "").trim();
    if (key !== ADMIN_SYNC_KEY) {
      return res.status(401).json({ ok: false, error: "Cle admin invalide (X-Admin-Key)." });
    }
  }
  handleWriteSync(req, res, true);
});

function handleWriteSync(req, res, isAdminUpload) {
  try {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ ok: false, error: "Donnees JSON invalides." });
    }
    const next = Object.assign(emptyState(), body);
    if (!Array.isArray(next.products)) next.products = [];
    if (!Array.isArray(next.sales)) next.sales = [];
    if (!Array.isArray(next.users)) next.users = [];
    if (!Array.isArray(next.clientOrders)) next.clientOrders = [];

    writeData(next);
    res.json({
      ok: true,
      mode: isAdminUpload ? "admin-upload" : "sync",
      products: next.products.length,
      users: next.users.length,
      orders: next.clientOrders.length,
      updatedAt: new Date().toISOString()
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
}

// === API E-mail OTP (Brevo HTTPS prioritaire pour Render Free, sinon SMTP) ===
app.post("/auth/send-email-code", async (req, res) => {
  try {
    const email = String((req.body && req.body.email) || "").trim().toLowerCase();
    const name = String((req.body && req.body.name) || "Client").trim();
    const code = String((req.body && req.body.code) || "").trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ ok: false, error: "Adresse e-mail invalide." });
    }
    if (!code) {
      return res.status(400).json({ ok: false, error: "Code manquant." });
    }

    const fromEmail = (process.env.SMTP_FROM || process.env.SMTP_USER || "").trim();
    const subject = `Votre code de confirmation Ma Boutique : ${code}`;
    const textBody = `Bonjour ${name},\n\nVoici votre code de confirmation pour créer votre compte Ma Boutique :\n\n${code}\n\nCe code est valable 15 minutes.\n`;
    const htmlBody = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#0f172a;margin-top:0;">Ma Boutique</h2>
      <p>Bonjour <b>${name.replace(/[<>&"]/g, "")}</b>,</p>
      <p>Voici votre code de confirmation pour créer votre compte client :</p>
      <div style="font-size:28px;font-weight:bold;letter-spacing:6px;text-align:center;background:#eff6ff;color:#1d4ed8;padding:16px;border-radius:10px;margin:18px 0;">${code.replace(/[<>&"]/g, "")}</div>
      <p style="color:#64748b;font-size:13px;">Ce code est valable 15 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>
    </div>`;

    // 1) Brevo API HTTPS (port 443 : fonctionne toujours sur Render gratuit !)
    const brevoKey = (process.env.BREVO_API_KEY || "").trim();
    if (brevoKey) {
      if (!fromEmail) {
        return res.status(503).json({ ok: false, error: "SMTP_FROM manquant (votre adresse e-mail verifiee sur Brevo)." });
      }
      const r = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "accept": "application/json",
          "api-key": brevoKey,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          sender: { name: "Ma Boutique", email: fromEmail },
          to: [{ email, name }],
          subject,
          textContent: textBody,
          htmlContent: htmlBody
        })
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        console.error("Erreur envoi Brevo:", r.status, data);
        return res.status(502).json({ ok: false, error: "Erreur Brevo : " + (data.message || r.status) });
      }
      console.log("[BREVO OK] Code OTP envoye a", email);
      return res.json({ ok: true, sentTo: email, provider: "brevo" });
    }

    // 2) Repli SMTP classique (VPS / plan payant avec ports 465/587 ouverts)
    const transporter = createTransporter();
    if (!transporter) {
      console.warn("[E-mail non configure] Code OTP pour", email, ":", code);
      return res.status(503).json({
        ok: false,
        error: "Service e-mail non configure (ajoutez BREVO_API_KEY pour Render gratuit)."
      });
    }

    await transporter.sendMail({
      from: `Ma Boutique <${fromEmail}>`,
      to: email,
      subject,
      text: textBody,
      html: htmlBody
    });
    console.log("[SMTP OK] Code OTP envoye a", email);
    res.json({ ok: true, sentTo: email, provider: "smtp" });
  } catch (e) {
    console.error("Erreur envoi e-mail:", e.message);
    res.status(500).json({ ok: false, error: "Echec d'envoi e-mail : " + e.message });
  }
});

// === Fichiers statiques : Application Web Client ===
const publicIndex = path.join(__dirname, "public", "index.html");
const fallbackIndex = path.join(__dirname, "..", "MaBoutique-Windows", "Ma-Boutique.html");
if (fs.existsSync(path.join(__dirname, "public"))) {
  app.use(express.static(path.join(__dirname, "public")));
}

app.get("/", (req, res) => {
  if (fs.existsSync(publicIndex)) return res.sendFile(publicIndex);
  if (fs.existsSync(fallbackIndex)) return res.sendFile(fallbackIndex);
  res.type("html").send(`<!doctype html><html lang="fr"><meta charset="utf-8"><title>Ma Boutique Cloud</title>
  <body style="font-family:Arial,sans-serif;max-width:600px;margin:60px auto;padding:20px;line-height:1.5;">
    <h1>Ma Boutique — Serveur Cloud actif</h1>
    <p>L'API de synchronisation et d'e-mails est en ligne.</p>
    <ul>
      <li><code>GET /health</code> — état du serveur</li>
      <li><code>GET /api/sync</code> — catalogue &amp; données</li>
      <li><code>POST /auth/send-email-code</code> — envoi des codes OTP par e-mail</li>
    </ul>
    <p>Pour afficher l'application web directement ici, copiez <code>Ma-Boutique.html</code> dans <code>public/index.html</code>.</p>
  </body></html>`);
});

app.listen(PORT, "0.0.0.0", () => {
  ensureDirs();
  console.log("=============================================");
  console.log("  Ma Boutique - Serveur CLOUD actif");
  console.log("  Port     :", PORT);
  console.log("  Donnees  :", DATA_FILE);
  console.log("  SMTP OTP :", createTransporter() ? "CONFIGURE" : "NON CONFIGURE");
  console.log("=============================================");
});
