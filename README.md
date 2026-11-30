# DawaVani (दवावाणी • దవావాణి)

**Voice-First, Deterministic Multilingual Medication Adherence & Safety Companion for Indian Seniors (`हिन्दी`, `తెలుగు`, & `English`) — featuring Google Gemini AI Vision Prescription Reading & Grounded Assistant, Sarvam AI Neural Voice (`saaras:v4` STT + `bulbul:v4-flash` TTS), Built-In DawaVani API Key Management (`dwv_...`), and Automatic Browser Fallback.**

---

## One-Command Quick Start

```bash
git clone https://github.com/Praveen-Dheera-Vagolu/dawavani.git
cd dawavani
docker compose up --build
```

Open **http://localhost:3000** in your browser. DawaVani runs out of the box locally with automatic browser voice fallback, and enables live neural AI & voice when `GEMINI_API_KEY` and `SARVAM_API_KEY` are configured in `.env`:
- **Google Gemini AI Assistant & OCR (`GEMINI_API_KEY` in `.env`):** Reads uploaded doctor prescription photos and blister strip photos dynamically (`gemini-3.5-flash-lite` / `gemini-flash-latest`), extracts ONLY the medicines present on that prescription (never hardcoded), and answers patient queries strictly grounded in that prescription and today's dose logs.
- **Sarvam AI Voice (`SARVAM_API_KEY` in `.env`):** Enables real-time multilingual Speech-to-Text (`saaras:v4`, `codemix` mode for Hindi/Telugu/English) and natural conversational Text-to-Speech (`bulbul:v4-flash` with `kavya_hi_conversational`, `kavitha_te_conversation`, and `simran_en_customer`).
- **Own DawaVani API Keys (`dwv_...`):** Issued and stored locally in SQLite (`api_keys` table via `POST /api/keys`), hashed with SHA-256, and enforced via `X-API-Key` on protected endpoints (`/api/prescriptions/scan`, `/api/prescriptions/verify-strip`, `/api/voice/query`, `/api/doses/log`, `/api/doses/reset`).
- **Deterministic Clinical Engine:** 4-gate prescription safety evaluator, 35-salt Indian OPD pharmacology rules, and 12 LASA brand conflict groups run 100% locally in Node.js + `node:sqlite`.
- **Browser Voice & Local Builder Flows:** Web Speech API (`SpeechRecognition` + native Devanagari/Telugu `speechSynthesis`) works automatically whenever `SARVAM_API_KEY` is omitted, alongside Quick-Test Voice Chips, Local Prescription Builder with client-side DPDP PII canvas masking, Blister Strip Salt Verifier, and Proactive Meal-Time Call Simulator.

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
