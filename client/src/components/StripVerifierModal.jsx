import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  Phone,
  ScanLine,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import {
  verifyStripFixture,
  verifyStripImage,
  verifyStripText,
} from '../utils/api.js';
import { getLabels } from '../utils/i18n.js';
import { extractTextFromImage } from '../utils/localOcr.js';

const DEMO_FIXTURES = [
  {
    key: 'correct_brufen',
    title: 'Brufen 400 (Ibuprofen IP 400mg)',
    subtitle: 'Matches Janya Hospital Fever Rx',
  },
  {
    key: 'correct_glycomet',
    title: 'Glycomet 500 (Metformin IP 500mg)',
    subtitle: 'Matches Apollo Clinic Diabetes Rx',
  },
  {
    key: 'wrong_glizid',
    title: 'Glizid 80 (Gliclazide 80mg)',
    subtitle: 'LASA Mismatch Alert Test (Not on Rx)',
  },
];

export default function StripVerifierModal({
  open,
  onClose,
  health,
  language,
  activePrescription,
  onPlayAudio,
  onAuditUpdated,
}) {
  const labels = getLabels(language);
  const [loading, setLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [foilInput, setFoilInput] = useState('');
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const hasGeminiKey = Boolean(health?.hasGeminiKey);

  if (!open) return null;

  async function handleFixtureClick(fixtureKey) {
    if (!activePrescription) return;
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await verifyStripFixture(
        fixtureKey,
        activePrescription.id,
        language
      );
      setResult(res);
      if (res?.spokenText || res?.audioBase64) {
        onPlayAudio({
          spokenText: res.spokenText,
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
          language,
        });
      }
      if (res && !res.match) {
        onAuditUpdated?.();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Strip verification failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCustomFoilSubmit(e) {
    e.preventDefault();
    const text = foilInput.trim();
    if (!text || !activePrescription) return;

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await verifyStripText({
        foilText: text,
        prescriptionId: activePrescription.id,
        language,
      });
      setResult(res);
      if (res?.spokenText || res?.audioBase64) {
        onPlayAudio({
          spokenText: res.spokenText,
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
          language,
        });
      }
      if (res && !res.match) {
        onAuditUpdated?.();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Strip verification failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleStripPhotoUpload(event) {
    const file = event.target.files?.[0];
    if (!file || !activePrescription) return;
    event.target.value = '';

    setLoading(true);
    setOcrProgress(0);
    setErrorMsg('');

    try {
      let res = null;
      if (hasGeminiKey) {
        try {
          res = await verifyStripImage(file, activePrescription.id, language);
        } catch (err) {
          if (!err?.payload?.keyMissing) {
            throw err;
          }
        }
      }

      if (!res) {
        const { text } = await extractTextFromImage(file, {
          onProgress: setOcrProgress,
        });
        const cleanText = String(text || '').replace(/\s+/g, ' ').trim();
        if (!cleanText) {
          setErrorMsg(
            'Could not read foil print from that image. Try a closer, well-lit photo or type the medicine salt below.'
          );
          return;
        }
        setFoilInput(cleanText.slice(0, 120));
        res = await verifyStripText({
          foilText: cleanText,
          prescriptionId: activePrescription.id,
          language,
        });
      }

      setResult(res);
      if (res?.spokenText || res?.audioBase64) {
        onPlayAudio({
          spokenText: res.spokenText,
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
          language,
        });
      }
      if (res && !res.match) {
        onAuditUpdated?.();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Blister strip photo scan failed.');
    } finally {
      setLoading(false);
      setOcrProgress(0);
    }
  }

  const cleanTel = activePrescription?.clinic_phone
    ? String(activePrescription.clinic_phone).replace(/[^\d+]/g, '')
    : '';

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[2px] flex justify-center items-end"
      role="dialog"
      aria-modal="true"
      aria-label="Blister Strip Salt Verifier"
    >
      <div className="w-full max-w-[430px] max-h-[90vh] bg-white rounded-t-3xl shadow-2xl border-x border-t border-emerald-200 flex flex-col overflow-hidden">
        <div className="bg-white border-b border-emerald-100 px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
              <ScanLine className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 leading-snug truncate">
                {labels.stripTitle}
              </h2>
              <p className="text-xs font-medium text-slate-500 truncate">
                {labels.stripSub} • {activePrescription?.clinic_name || ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-slate-700 cursor-pointer"
            aria-label="Close strip verifier"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {result && (
            <div
              role="status"
              className={`rounded-2xl border p-4 space-y-3 shadow-sm ${
                result.match
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-red-700 bg-red-600 text-white'
              }`}
            >
              <div className="flex items-start gap-3">
                {result.match ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-6 h-6 text-white shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <h3 className="text-lg font-bold leading-snug">
                    {result.match
                      ? labels.stripMatchTitle
                      : labels.stripMismatchTitle}
                  </h3>
                  {result.matchedItem ? (
                    <p className="text-xs font-semibold">
                      {result.matchedItem.brand_name} ({result.matchedItem.salt_name})
                    </p>
                  ) : (
                    <p className="text-xs font-semibold text-red-100">
                      Detected Salt: {result.detectedSalt}
                    </p>
                  )}
                </div>
              </div>

              <div
                className={`rounded-xl p-3.5 space-y-1 ${
                  result.match
                    ? 'bg-white border border-emerald-200'
                    : 'bg-red-700/80 border border-red-400'
                }`}
              >
                <p className="text-base font-semibold leading-relaxed">
                  {result.spokenText}
                </p>
                {result.message_en && (
                  <p
                    className={`text-xs font-medium ${
                      result.match ? 'text-slate-600' : 'text-red-100'
                    }`}
                  >
                    {result.message_en}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  onPlayAudio({
                    spokenText: result.spokenText,
                    audioBase64: result.audioBase64,
                    audioMimeType: result.audioMimeType,
                    language,
                  })
                }
                className={`w-full min-h-12 rounded-xl px-4 py-2.5 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer ${
                  result.match
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-white hover:bg-red-50 text-red-700'
                }`}
              >
                <Volume2 className="w-5 h-5" />
                <span>
                  {labels.listen} ({labels.listenSub})
                </span>
              </button>

              {!result.match && activePrescription?.clinic_phone && (
                <a
                  href={`tel:${cleanTel}`}
                  className="w-full min-h-14 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Phone className="w-5 h-5 text-emerald-300" />
                  <span>
                    {labels.callClinic}: {activePrescription.clinic_phone}
                  </span>
                </a>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-semibold text-amber-950">
              <p>{errorMsg}</p>
            </div>
          )}

          {/* Blister Strip Photo Upload (Gemini Vision OCR) */}
          <div className="space-y-2">
            <input
              type="file"
              accept="image/*"
              onChange={handleStripPhotoUpload}
              disabled={loading || !activePrescription}
              className="hidden"
              id="strip-photo-upload"
            />
            <label
              htmlFor="strip-photo-upload"
              className="w-full min-h-14 rounded-2xl border-2 border-dashed border-emerald-400 bg-emerald-50/70 hover:bg-emerald-100 px-4 py-3 flex items-center justify-center gap-2.5 cursor-pointer transition text-emerald-950 font-bold text-sm"
            >
              {loading && ocrProgress > 0 ? (
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600 shrink-0" />
              ) : (
                <Camera className="w-5 h-5 text-emerald-600 shrink-0" />
              )}
              <span>
                {loading && ocrProgress > 0
                  ? `Reading Blister Strip (${ocrProgress}%)...`
                  : labels.stripUploadBtn || 'Scan Blister Strip Photo'}
              </span>
            </label>
          </div>

          {/* Local Strip Salt Text Check */}
          <form onSubmit={handleCustomFoilSubmit} className="space-y-2">
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide">
              Enter Blister Foil Label or Salt
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={foilInput}
                onChange={(e) => setFoilInput(e.target.value)}
                placeholder="e.g. Brufen 400 (Ibuprofen IP 400mg)"
                className="flex-1 min-h-12 rounded-xl border border-emerald-200 bg-white px-3.5 text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={loading || !foilInput.trim()}
                className="min-h-12 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold flex items-center justify-center cursor-pointer"
                aria-label="Verify typed strip text"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </form>

          {/* Local Quick-Test Strip Presets */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wide">
              Quick-Test Strip Presets
            </h3>
            <div className="space-y-2.5">
              {DEMO_FIXTURES.map((fixture) => (
                <button
                  key={fixture.key}
                  type="button"
                  disabled={loading || !activePrescription}
                  onClick={() => handleFixtureClick(fixture.key)}
                  className="w-full min-h-16 rounded-2xl border border-emerald-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/70 px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer disabled:opacity-50 transition"
                >
                  <div className="space-y-0.5">
                    <div className="text-base font-bold text-slate-900 leading-snug">
                      {fixture.title}
                    </div>
                    <div className="text-xs font-medium text-slate-500">
                      {fixture.subtitle}
                    </div>
                  </div>
                  {loading && <Loader2 className="w-5 h-5 animate-spin text-emerald-600 shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
