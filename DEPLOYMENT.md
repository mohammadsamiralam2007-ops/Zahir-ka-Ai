# Lumen AI — Setup & Deployment Guide (Vercel + Render)

## 1. Project Structure

```
├── server.ts                  # Express backend + SSE streaming + rate limiting + Vite/static serving
├── server/
│   ├── ai.ts                  # Server-side @google/genai client, streaming, multimodal, Google Search grounding
│   ├── auth.ts                # scrypt password hashing, HMAC session tokens, secure cookies, CSRF guard
│   ├── sanitize.ts            # Input sanitization, MIME & size validation, URL safety
│   └── storage.ts             # Persistent JSON-backed store for user accounts and saved chats
├── src/
│   ├── App.tsx                # Main state coordinator (splash screen, chat stream, theme, language, auth)
│   ├── index.css              # Tailwind CSS v4 + dark variant + GPU-composited animations
│   ├── types/chat.ts          # Shared TypeScript types
│   ├── utils/
│   │   ├── formatters.ts      # Date grouping, title derivation, file validation, speech cleanup
│   │   ├── i18n.ts            # English, Hindi, and Hinglish translations
│   │   └── speech.ts          # Web Speech API (SpeechRecognition & SpeechSynthesis) wrappers
│   └── components/
│       ├── AuthModal.tsx      # Email Sign In / Register + optional Google Sign-In
│       ├── ChatMessageItem.tsx# Markdown + GFM + code copy + citations + edit/regenerate/read-aloud
│       ├── Composer.tsx       # File/image/PDF uploader, Web Search toggle, Mic input, Voice Call trigger
│       ├── ErrorBoundary.tsx  # Top-level crash recovery UI
│       ├── Sidebar.tsx        # Collapsible history sidebar with search, rename, delete, theme, language
│       ├── SplashScreen.tsx   # Gemini-style ~1.8s startup animation
│       ├── VoiceCallOverlay.tsx # Full-screen hands-free voice call loop with animated orb
│       └── WelcomeScreen.tsx  # Empty state with localized suggested prompts
├── .env.example               # Environment variable template
└── package.json               # Dependencies and npm scripts
```

---

## 2. Local Development Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```
   - `GEMINI_API_KEY`: Your Gemini API key from Google AI Studio (kept server-side only).
   - `AUTH_SECRET`: A random 32+ character string used to sign session cookies.
   - `GOOGLE_CLIENT_ID` *(optional)*: Your Google OAuth 2.0 Web Client ID for Google Sign-In.

3. **Run in development mode**
   ```bash
   npm run dev
   ```
   The full-stack Express + Vite server runs on `http://localhost:3000`.

4. **Run unit tests and typecheck**
   ```bash
   npx tsx --test server/sanitize.test.ts src/utils/formatters.test.ts
   npm run lint
   ```

---

## 3. Deploying Backend to Render

1. Push your repository to GitHub/GitLab.
2. In the **Render Dashboard**, create a new **Web Service** connected to your repository.
3. Configure the build and start commands:
   - **Runtime**: `Node` (Node 22+)
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
4. Add **Environment Variables** in Render:
   - `NODE_ENV=production`
   - `GEMINI_API_KEY=<your-gemini-api-key>`
   - `AUTH_SECRET=<long-random-secret>`
   - `ALLOWED_ORIGINS=https://your-app.vercel.app`
   - `GOOGLE_CLIENT_ID=<optional-google-client-id>`
5. *(Optional Persistent Disk / External DB)*:
   - Mount a Render Persistent Disk at `/opt/render/project/src/data` so `data/store.json` persists across deploys, **or** swap `server/storage.ts` to connect to **Supabase (PostgreSQL)** or **MongoDB Atlas** using `SUPABASE_URL` / `MONGODB_URI`.

---

## 4. Deploying Frontend to Vercel

You can deploy the built frontend to Vercel and proxy `/api/*` requests directly to your Render backend so cookies and streaming work cleanly on the same origin:

1. Create a `vercel.json` in the project root:
   ```json
   {
     "rewrites": [
       {
         "source": "/api/:path*",
         "destination": "https://your-render-service.onrender.com/api/:path*"
       },
       {
         "source": "/(.*)",
         "destination": "/index.html"
       }
     ]
   }
   ```
2. Import the repository into **Vercel**:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Deploy! Because `/api/*` is rewritten through Vercel to Render, all SSE streaming endpoints, authentication cookies, and file uploads work seamlessly without exposing API keys in the browser.
