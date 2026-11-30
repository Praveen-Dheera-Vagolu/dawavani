# DawaVani (दवावाणी • దవావాణి)

**Single-Session, Voice-First, Deterministic Medication Safety Kiosk for Indian Seniors (`हिन्दी`, `తెలుగు`, & `Indian English`) — Zero Login Wall, Zero API Keys Required.**

---

## One-Command Quick Start (Zero Keys Needed)

```bash
git clone https://github.com/Praveen-Dheera-Vagolu/dawavani.git
cd dawavani
docker compose up --build
```

Open **http://localhost:3000** in your browser. DawaVani boots immediately with **no `.env` file**, **no login wall**, and **2 pre-loaded Indian OPD prescriptions**:
1. **Janya Hospital OPD (`sample_janya_opd`):** Demonstrates the missing-timing clinical pharmacology rule (`Tab Pan-D` auto-filled to `BEFORE_NASHTA`) + empty-stomach food warning (`Tab Ibuprofen 400mg`).
2. **Apollo Clinic Hyderabad (`sample_apollo_chronic`):** Demonstrates stateful SQLite IST double-dose **STOP** lockout (`Tab Glycomet 500mg`) + low-clarity high-risk steroid refusal with one-tap `Call Clinic` (`Tab Prednisolone 10mg`, `68%` clarity).

### Key Capabilities
- **Zero-Key Neural Voice (`edge-tts-universal` + Web Speech API):** Uses Microsoft Edge Neural voices (`hi-IN-SwaraNeural`, `te-IN-ShrutiNeural`, `en-IN-NeerjaNeural`) via `POST /api/tts` and attaches neural MP3 audio to `/api/voice/query`, `/api/prescriptions/scan`, and `/api/doses/log`, falling back automatically to browser `window.speechSynthesis` offline.
- **2.5-Second Pause-Tolerant Voice Input:** Supports Hindi (`hi-IN`), Telugu (`te-IN`), and Indian English (`en-IN`) including Hinglish & Tenglish voice phrases via Web Speech API, raw audio fallback, typed input, and 1-click Quick-Test Voice Chips.
- **Deterministic Clinical Safety Gates (`node:sqlite`):**
  - Missing-timing pharmacology fallback (`PHARMACOLOGY_FALLBACK`).
  - Stateful IST double-dose lockout (`BLOCK_DOUBLE_DOSE`) with 1-click **Reset** in the header bar for fast demo retakes.
  - Illegible (`< 85%`) / high-risk (`Prednisolone`, `Insulin`, `Warfarin`) refusal with one-tap `tel:` clinic escalation.
- **DPDP Privacy Shield + Optional Live Photo OCR:** Client-side HTML5 canvas masks patient headers (`PII REDACTED`) before upload. If `GEMINI_API_KEY` is configured in `.env`, uploaded prescription photos are parsed dynamically via `@google/genai`; without a key, Demo Mode works cleanly with zero crashes.

### Running Locally Without Docker (Node.js >= 22.5)
```bash
cd server && npm ci && npm start
# In a second terminal (builds client/dist or runs Vite dev server):
cd client && npm ci && npm run dev
```
