# Arhivă foto

Aplicație pentru organizarea fotografiilor de eveniment în albume pe client. Backend-ul folosește Google Drive-ul fotografului; fotografiile nu sunt făcute publice automat.

## Pornire locală

Ai nevoie de Node.js 22 sau mai nou.

```sh
npm install
cp .env.example .env
```

Generează valorile secrete și copiază-le în `.env`:

```sh
openssl rand -hex 32
openssl rand -base64 32
```

Prima valoare este `SESSION_SECRET`, a doua este `DRIVE_TOKEN_ENCRYPTION_KEY`. Alege și o parolă unică de cel puțin 12 caractere pentru `APP_PASSWORD`.

Pornește serverul:

```sh
npm start
```

Deschide `http://localhost:4173`. Autentifică-te cu parola din `.env`; apoi conectează contul Google din **Stocare → Conectează Google Drive**.

## Configurare Google Cloud

1. Creează un proiect în [Google Cloud Console](https://console.cloud.google.com/) și activează **Google Drive API**.
2. Configurează ecranul de consimțământ OAuth. În modul de test, adaugă contul Google care va fi folosit drept utilizator de test.
3. Creează un **OAuth Client ID** de tip **Web application**.
4. Adaugă originea autorizată `http://localhost:4173`.
5. Adaugă URI-ul de redirecționare `http://localhost:4173/auth/google/callback`.
6. Copiază Client ID și Client secret în `GOOGLE_CLIENT_ID` și `GOOGLE_CLIENT_SECRET` din `.env`, apoi repornește serverul.

Valorile din consola Google trebuie să corespundă exact cu `APP_ORIGIN` și `OAUTH_REDIRECT_URI`. Nu publica și nu trimite fișierul `.env`.

## Publicare: GitHub Pages + Render

GitHub Pages servește doar interfața statică; API-ul Express și OAuth rulează separat pe Render. Workflow-ul `.github/workflows/pages.yml` publică numai HTML, CSS, JavaScript și imaginile — nu publică serverul, `.env` sau cheile OAuth. `render.yaml` configurează API-ul Node și un disc persistent de 1 GB pentru tokenurile criptate și fișierele temporare. Planul Render configurat este Starter și poate avea cost; verifică prețul curent înainte de a crea serviciul.

1. Creează un repository GitHub, adaugă proiectul și împinge-l pe branch-ul implicit. Activează **Settings → Pages → Build and deployment → GitHub Actions**. Workflow-ul publică la fiecare push pe branch-ul implicit.
2. În Render, creează un serviciu din blueprint folosind `render.yaml`. Completează variabilele cerute în dashboard; nu pune secretele în GitHub sau în `config.js`.
3. După ce Render oferă URL-ul serviciului, configurează variabilele Render:
   - `APP_ORIGIN`: originea Pages fără cale, de exemplu `https://OWNER.github.io`.
   - `APP_URL`: URL-ul complet al paginii, cu calea repository-ului și `/` final, de exemplu `https://OWNER.github.io/REPOSITORY/`. Pentru un repository de tip `OWNER.github.io`, folosește `https://OWNER.github.io/`.
   - `APP_PASSWORD`: parolă unică de cel puțin 12 caractere.
   - `GOOGLE_CLIENT_ID` și `GOOGLE_CLIENT_SECRET`: acreditările OAuth Web.
   - `DRIVE_TOKEN_ENCRYPTION_KEY`: generează o cheie cu `openssl rand -base64 32`.
   - `SESSION_SECRET` este generat de Render; `API_ORIGIN` este detectat automat din `RENDER_EXTERNAL_URL`.
4. În Google Cloud, adaugă la OAuth redirect URIs exact `https://RENDER-SERVICE.onrender.com/auth/google/callback` (înlocuiește cu URL-ul real al serviciului). Adaugă și originea Pages la Authorized JavaScript origins dacă proiectul OAuth o solicită.
5. În `config.js`, setează `apiBaseUrl` la originea HTTPS a API-ului Render, de exemplu `https://arhiva-foto-api.onrender.com`, apoi împinge modificarea ca workflow-ul Pages să publice noua configurație. URL-ul API nu este secret.

Pe Pages + Render, API-ul este cross-site față de `*.github.io`; backend-ul folosește cookie-uri `SameSite=None; Secure` și CORS cu origine exactă, dar browser-ele care blochează cookie-urile third-party pot împiedica autentificarea. În plus, toate repository-urile Pages de sub același `OWNER.github.io` împart aceeași origine, pe care CORS nu o poate restrânge la o singură cale. Folosește doar repository-uri de încredere sub acel cont. Un domeniu propriu pentru Pages și API rămâne varianta recomandată pentru lansare fiabilă.

## Ce poate face backend-ul

- Autentifică fotograful cu o parolă și cookie HTTP-only, semnat, cu expirare.
- Conectează un singur cont Google prin OAuth, cu permisiunea restrânsă `drive.file`.
- Păstrează tokenurile OAuth criptate AES-256-GCM în `.data/google-tokens.enc`; cheia de criptare rămâne în `.env`.
- Creează dosarul rădăcină `Arhivă foto` și dosare pentru albume în Drive.
- Încarcă imagini în dosarul unui album și listează albumele/fotografiile prin API.
- Protejează operațiile de modificare prin verificarea originii, limite de autentificare și limite configurabile de încărcare (implicit 100 MB/fotografie, 10 fotografii/cerere).

API-ul de lucru folosește sesiunea fotografului: `GET /api/drive/status`, `POST /api/drive/oauth/start`, `POST /api/drive/disconnect`, `GET/POST /api/albums` și `GET/POST /api/albums/:albumId/photos`.

## Limite și găzduire

Linkurile pentru clienți și permisiunile de partajare **nu sunt implementate**. Fișierele rămân private în Google Drive; backend-ul nu activează accesul „oricine are linkul”. Modelul de acces al clienților trebuie decis înainte de implementarea galeriilor publice sau a linkurilor cu expirare.

Configurația este pentru un singur fotograf și un singur server. Pentru publicare, folosește HTTPS, stochează secretele în managerul de secrete al platformei și păstrează `.data` pe un volum persistent cu acces restrâns. Nu publica serverul cât timp `APP_PASSWORD`, secretul de sesiune și credențialele Google nu sunt configurate.

Serverul ascultă implicit doar pe `127.0.0.1`. Pentru un container care trebuie să primească trafic printr-un proxy, setează `HOST=0.0.0.0` și termină TLS la proxy.

## Verificări

```sh
npm test
node --check server.js
node --check app.js
```
