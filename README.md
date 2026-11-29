# DawaVani (दवावाणी • దవావాణి)

**100% Local, Voice-First, Deterministic Multilingual Medication Adherence & Safety Companion for Indian Seniors (`हिन्दी` & `తెలుగు`) — with Built-In DawaVani API Key Management (`dwv_...`) and Zero External AI Keys Required.**

---

## One-Command Quick Start (Zero External API Keys Required)

```bash
git clone https://github.com/Praveen-Dheera-Vagolu/dawavani.git
cd dawavani
docker compose up --build
```

Open **http://localhost:3000** in your browser. DawaVani runs completely locally with **no Google Gemini or Sarvam API keys** and **no `.env` file** required:
- **Own DawaVani API Keys (`dwv_...`):** Issued and stored locally in SQLite (`api_keys` table via `POST /api/keys`), hashed with SHA-256, and enforced via `X-API-Key` on protected endpoints (`/api/prescriptions/scan`, `/api/prescriptions/verify-strip`, `/api/voice/query`, `/api/doses/log`, `/api/doses/reset`).
- **Deterministic Clinical Engine:** 4-gate prescription safety evaluator, 35-salt Indian OPD pharmacology rules, and 12 LASA brand conflict groups run 100% locally in Node.js + `node:sqlite`.
- **Browser Voice & Local Builder Flows:** Web Speech API (`SpeechRecognition` + native Devanagari/Telugu `speechSynthesis`), Quick-Test Voice Chips, Local Prescription Builder with client-side DPDP PII canvas masking, Blister Strip Salt Verifier, and Proactive Meal-Time Call Simulator work completely offline/locally.

### Running Locally Without Docker (Node.js >= 22.5)
```bash
cd server && npm ci && npm start
# In a second terminal:
cd client && npm ci && npm run dev
```

---

## Own API Key Usage (`X-API-Key`)

Generate a key via the **API Key** button in the top banner or via `POST /api/keys`:
```bash
curl -X POST http://localhost:3000/api/keys -H "Content-Type: application/json" -d '{"label":"My Key"}'
```
Then pass `X-API-Key: dwv_...` on protected API requests (`GET /api/health`, `GET /api/prescriptions/samples`, and `GET /api/doses/audit/:id` remain readable without a key).
