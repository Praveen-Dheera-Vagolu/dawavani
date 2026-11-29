# DawaVani (दवावाणी • దవావాణి)

**Voice-First, Deterministic Multilingual Medication Adherence & Safety Companion for Indian Seniors (`हिन्दी` & `తెలుగు`).**

---

## Submission Links

- **Demo Video (YouTube):** `[Demo Video (YouTube)]` *(Add link in Phase 7)*
- **Pitch Deck (PDF):** `[Pitch Deck (PDF)]` *(Add link in Phase 7)*
- **Live Demo (Optional):** `[Live Demo (Optional)]` *(Add link in Phase 7)*

---

## One-Command Quick Start (Zero API Keys Required)

```bash
git clone <your-public-repo-url>
cd dawavani
docker compose up --build
```

Open **http://localhost:3000** in your browser. The app boots immediately in **Zero-Key Demo Mode** with **no `.env` file** required:
- **Deterministic Clinical Engine:** 4-gate prescription safety evaluator, 35-salt Indian OPD pharmacology rules, and 12 LASA brand conflict groups run 100% locally in Node.js + SQLite (`node:sqlite`).
- **3 Pre-Seeded Indian OPD Prescriptions:** Ready to test on first load (*Janya Hospital*, *Apollo Clinic Hyderabad*, *City Care OPD*).
- **Zero-Key Voice, Strip & Meal Call Flows:** Browser Web Speech API + prescription-aware Quick-Test Voice Chips, 3 Blister-Strip Demo Fixtures, SQLite IST double-dose lockout, and Proactive Meal-Time Call Simulator work out of the box.
- **Graceful Key Handling:** Uploading a custom prescription/strip photo or live audio file without keys returns a calm `"key not set"` notice instead of crashing.

### Running Locally Without Docker (Node.js >= 22.5)
```bash
cd server && npm ci && npm start
# In a second terminal:
cd client && npm ci && npm run dev
```

---

## Optional Live AI Mode

To enable live handwritten prescription OCR and Sarvam Indian STT/TTS:

```bash
cp .env.example .env
```

Fill in `.env` and restart (`docker compose up --build`):
- `GEMINI_API_KEY`: Enables Gemini Vision (`gemini-3.8-flash`) prescription & blister-strip OCR plus optional grounded dialect phrasing for non-blocking guidance.
- `SARVAM_API_KEY`: Enables Sarvam `saaras:v4` (codemix Indian STT with medicine keyterms) and `bulbul:v4-flash` (natural Hindi/Telugu MP3 TTS).

---

## Deterministic-First Architecture

```text
+-------------------------------------------------------------------------+
|                    Mobile-First Senior Kiosk (/client)                  |
|  - Client-Side DPDP Canvas Redaction ("PII REDACTED (DPDP)" top 18%)    |
|  - Bilingual UI (हिन्दी / తెలుగు) + English Judge Subtitles              |
|  - 2.5s Silence VAD Mic + Quick-Test Voice Chips + <200ms TTS Cache     |
+------------------------------------+------------------------------------+
                                     | REST (/api/*)
                                     v
+-------------------------------------------------------------------------+
|                     Express API + Safety Router (/server)               |
|                                                                         |
|   [STRICT LLM BOUNDARY]                                                 |
|   Gemini Vision OCR / Optional Dialect Polish ONLY                      |
|   (NEVER invents dosages, NEVER overrides refusals or lockouts)         |
|                                                                         |
|   +-----------------------------------------------------------------+   |
|   | Deterministic Clinical Engine (Zero-Key, 100% Auditable)        |   |
|   | 1. safetyEngine.js : Confidence (<85) -> High-Risk -> LASA ->   |   |
|   |                      35-Salt Pharmacology Fallback              |   |
|   | 2. doseGuard.js    : Asia/Kolkata IST Per-Window Double-Dose    |   |
|   |                      Lockout + Immutable audit_events           |   |
|   | 3. stripMatcher.js : Salt Normalization (+, /, &) vs Blister    |   |
|   | 4. intentNormalizer: 3-Script (EN/Romanized, Devanagari, Telugu)|   |
|   +-----------------------------------------------------------------+   |
|                                    |                                    |
|                                    v                                    |
|                     SQLite (node:sqlite -> dawavani.db)                 |
+-------------------------------------------------------------------------+
```

---

## 6 Clinical Safety Scenarios to Test in 60 Seconds

1. **Missing-Timing Pharmacology Fallback (`Janya Hospital`)**
   - Select **Janya Hospital — Fever & Acidity OPD**. Notice `Tab Pan-D` (`pantoprazole + domperidone`) was auto-filled to **Before Morning Nashta** (`Auto-Filled via Clinical Rule`) because morning timing was omitted on the slip. Tap **Listen** to hear native Hindi/Telugu guidance.
2. **Vernacular Voice Query + 2.5s Pause Tolerance & Quick Chips**
   - Tap **Tap to Speak** in the bottom dock. Ask aloud (or tap Chip #1): *"यह पीली गोली खाली पेट लेनी है या खाना खाके?"* (or Telugu). Confirm `Tab Pan-D` resolves with `CHECK_FOOD` -> `FOOD_GUIDANCE` in native script and caches on replay (`Cached (<200ms)`).
3. **Blister Foil Salt Match vs. Wrong-Dispensed Mismatch**
   - Tap **Verify Strip** in the bottom dock.
   - On **Janya Hospital**, test `Brufen 400 (Ibuprofen IP 400mg)` -> **STRIP MATCH** (matches `Tab Ibuprofen` by active salt!).
   - Switch to **Apollo Clinic**, test `Glizid 80 (Gliclazide 80mg)` -> **STRIP MISMATCH ALERT** (LASA look-alike for `Glycomet` / Metformin blocked and logged to `audit_events`).
4. **Double-Dose Hard Lockout + Caregiver Audit Log & Reset (`Apollo Clinic`)**
   - On **Apollo Clinic**, tap **Mark Taken** on `Tab Glycomet`. Then tap **Log Again (Test Double-Dose Lockout)** (or ask *"सुबह की शुगर गोली दोबारा ले लूँ?"* via Voice).
   - Observe the crimson **STOP — DOUBLE DOSE BLOCKED** banner with the exact IST timestamp. Open **Audit** (top right) to view `DOUBLE_DOSE_BLOCK` and tap **Reset Today's Doses & Audit Log** to restore clean state.
5. **Low-Confidence High-Risk Steroid Refusal + One-Tap Call Clinic (`City Care OPD`)**
   - Select **City Care OPD — Blurry Steroid Slip**. `Tab Prednisolone 10mg` (`ocr_confidence: 68`, `HIGH` risk) completely hides dose logging and displays a giant one-tap **Call Clinic (`+91-40-23456789`)** escalation card. Ask about it in **Tap to Speak** to verify `CALL_CLINIC` enforcement.
6. **Proactive Meal-Time Reminder Call Simulator**
   - Switch back to **Janya Hospital** or **Apollo Clinic** and tap **Meal Call** in the bottom dock. Hear the native greeting for the next pending dose and confirm by tapping the green **Mark Taken** button or speaking **"Haan" / "Avunu" / "Yes"**.

---

## Dependencies & Cost/Outage Resilience

| Component | Primary (Live AI Mode) | Offline / Zero-Key / Outage Fallback | Cost / Latency Impact |
| --- | --- | --- | --- |
| **Prescription & Strip OCR** | Gemini Vision (`gemini-3.8-flash`) | 3 pre-seeded clinical fixtures + 3 blister strip fixtures; calm `"GEMINI_KEY_NOT_SET"` prompt; Tesseract-compatible JSON contract | ₹0 in Demo Mode; client `<canvas>` downscale (`<=1280px`) cuts token & upload cost |
| **Indian Speech-to-Text** | Sarvam `saaras:v4` (`codemix` + 50 drug keyterms) | Browser `SpeechRecognition` (2.5s debounce + early-`onend` flush) + Quick-Test Voice Chips + typed input; open-weight IndicConformer/Whisper swap-in ready | ₹0 fallback with deterministic 3-script `intentNormalizer.js` |
| **Indian Text-to-Speech** | Sarvam `bulbul:v4-flash` (MP3) | Native Devanagari/Telugu `window.speechSynthesis` + in-memory `Map` audio cache | `<200ms` cached replay; zero recurring cost on repeated meal guidance |
| **Clinical Rules & Storage** | Node.js `node:sqlite` + local JSON rules | 100% local deterministic safety engine (`safetyEngine.js`, `doseGuard.js`, `stripMatcher.js`) | ₹0, zero external network dependency for safety decisions |

---

## Voice-First Development Workflow

Prompts, multilingual senior-care copy, clinical edge-case specifications, and project documentation for DawaVani were authored hands-free using **Wispr Flow**, accelerating rapid bilingual iteration across Hindi, Telugu, and English safety flows.
