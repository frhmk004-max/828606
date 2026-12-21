# Ma Boutique — Serveur Cloud (Hébergement en ligne)

Ce dossier contient le **serveur complet prêt à héberger sur Internet** pour que vos clients puissent se connecter **de n'importe où** (sur Android, PC ou iOS), voir votre catalogue et recevoir leurs **codes de confirmation par e-mail**.

## Ce qui est inclus
- `server.js` : serveur Node.js / Express avec :
  - `GET /health` : état du serveur et nombre de produits/comptes
  - `GET /api/sync` et `POST/PUT /api/sync` : synchronisation complète du catalogue, photos, comptes et commandes
  - `POST /api/admin/upload-catalog` : clonage de votre base PC vers le serveur (protégé par `ADMIN_SYNC_KEY`)
  - `POST /auth/send-email-code` : envoi réel des codes OTP par e-mail (SMTP via Nodemailer)
  - Service de l'application web client si vous copiez `Ma-Boutique.html` dans `public/index.html`
- `render.yaml` : configuration prête pour **Render**
- `Envoyer-Catalogue-Au-Cloud.bat` + `push-catalog.js` : envoie tout votre `C:\MaBoutique\Donnees\boutique.json` (produits, photos, comptes) vers le serveur en ligne

## Variables d'environnement à configurer sur l'hébergeur
- `PORT` : `3000` (ou attribué automatiquement par Render / Railway)
- `DATA_DIR` : `./data` (ou `/var/data` si vous activez un disque persistant)
- `ADMIN_SYNC_KEY` : un mot de passe long de votre choix pour protéger l'envoi du catalogue depuis votre PC
- `SMTP_HOST` : ex. `smtp.gmail.com` (Gmail) ou `smtp-relay.brevo.com` (Brevo)
- `SMTP_PORT` : `465` (SSL) ou `587` (TLS)
- `SMTP_USER` : votre adresse e-mail expéditrice
- `SMTP_PASS` : mot de passe d'application Google (Gmail) ou clé SMTP
- `SMTP_FROM` : adresse e-mail expéditrice

## Étape 1 — Héberger en ligne (Render)
1. Créez un dépôt sur **GitHub** et déposez-y le contenu de `MaBoutique-Serveur-Cloud` (copiez aussi `MaBoutique-Windows\Ma-Boutique.html` vers `MaBoutique-Serveur-Cloud\public\index.html` si vous voulez que l'application web s'ouvre directement à l'URL du serveur).
2. Connectez-vous sur **Render** → **New → Web Service** → sélectionnez votre dépôt GitHub.
3. Build Command : `npm install` — Start Command : `npm start`.
4. Dans **Environment**, renseignez les variables ci-dessus.
5. Cliquez sur **Create Web Service**. Render vous attribue une adresse publique HTTPS unique.

## Étape 2 — Cloner votre catalogue PC sur le serveur
Double-cliquez sur **`Envoyer-Catalogue-Au-Cloud.bat`**, collez l'URL publique donnée par Render et votre `ADMIN_SYNC_KEY`. Tous vos produits, photos et comptes de `C:\MaBoutique\Donnees\boutique.json` sont immédiatement stockés sur le serveur.

## Étape 3 — Connecter vos clients (Android et PC)
Dans l'application client (Android ou PC), appuyez sur le bouton **Serveur** en bas à gauche et collez l'URL publique HTTPS de votre serveur. Vos clients voient alors tout votre catalogue et reçoivent bien leur code d'inscription par e-mail.

> **Persistance des données :** sur l'offre gratuite de Render, le disque local est réinitialisé à chaque redémarrage. Pour conserver les données définitivement en production, activez un **Disk** persistant (`/var/data` avec `DATA_DIR=/var/data`) ou utilisez un petit VPS Node.js (Hetzner / Railway avec volume).
