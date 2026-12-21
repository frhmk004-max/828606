// Envoie (clone) tout le catalogue PC (C:\MaBoutique\Donnees\boutique.json)
// vers votre serveur cloud en ligne.
const fs = require("fs");
const http = require("http");
const https = require("https");

const FILE = process.env.LOCAL_DATA_FILE || "C:\\MaBoutique\\Donnees\\boutique.json";
const TARGET = (process.env.CLOUD_URL || process.argv[2] || "").trim().replace(/\/+$/, "");
const ADMIN_KEY = (process.env.ADMIN_SYNC_KEY || process.argv[3] || "").trim();

if (!TARGET) {
  console.log("Usage : node push-catalog.js <URL_SERVEUR_CLOUD> [ADMIN_SYNC_KEY]");
  process.exit(1);
}
if (!fs.existsSync(FILE)) {
  console.error("Fichier introuvable :", FILE);
  process.exit(1);
}

const body = fs.readFileSync(FILE, "utf8");
const parsed = JSON.parse(body);
console.log("Envoi vers :", TARGET + "/api/admin/upload-catalog");
console.log("Produits :", (parsed.products || []).length, "| Comptes :", (parsed.users || []).length);

const u = new URL(TARGET + "/api/admin/upload-catalog");
const lib = u.protocol === "https:" ? https : http;
const headers = {
  "Content-Type": "application/json",
  "Content-Length": Buffer.byteLength(body, "utf8")
};
if (ADMIN_KEY) headers["X-Admin-Key"] = ADMIN_KEY;

const req = lib.request(u, { method: "POST", headers }, res => {
  let out = "";
  res.on("data", c => (out += c));
  res.on("end", () => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      console.log("SUCCES ! Catalogue clone sur le serveur cloud :", out);
    } else {
      console.error("ERREUR HTTP", res.statusCode, ":", out);
      process.exit(1);
    }
  });
});
req.on("error", err => {
  console.error("Erreur reseau :", err.message);
  process.exit(1);
});
req.write(body);
req.end();
