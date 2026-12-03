import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FilePlus2,
  FileText,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  selectSamplePrescription,
  submitLocalPrescription,
} from '../utils/api.js';
import { getLabels } from '../utils/i18n.js';
import {
  extractTextFromImage,
  parsePrescriptionOcrText,
} from '../utils/localOcr.js';

const MAX_CANVAS_WIDTH = 1280;

const QUICK_MEDICINE_PRESETS = [
  {
    brand_name: 'Tab Pan-D',
    salt_name: 'pantoprazole + domperidone',
    strength: '40mg',
    appearance: 'yellow capsule',
    aliases: 'peeli goli,yellow capsule,gas,acidity',
    frequency_raw: '',
    meal_raw: '',
    ocr_confidence: 95,
  },
  {
    brand_name: 'Tab Ibuprofen',
    salt_name: 'ibuprofen',
    strength: '400mg',
    appearance: 'pink oval tablet',
    aliases: 'bukhar,dard,fever,pain,gulabi goli',
    frequency_raw: '0-1-0',
    meal_raw: 'PC',
    ocr_confidence: 94,
  },
  {
    brand_name: 'Tab Glycomet',
    salt_name: 'metformin',
    strength: '500mg',
    appearance: 'round white tablet',
    aliases: 'sugar,safed goli,white tablet',
    frequency_raw: '1-0-0',
    meal_raw: 'PC',
    ocr_confidence: 95,
  },
  {
    brand_name: 'Tab Telma',
    salt_name: 'telmisartan',
    strength: '40mg',
    appearance: 'small white tablet',
    aliases: 'bp,blood pressure,choti goli',
    frequency_raw: '1-0-0',
    meal_raw: 'PC',
    ocr_confidence: 90,
  },
  {
    brand_name: 'Tab Prednisolone',
    salt_name: 'prednisolone',
    strength: '10mg',
    appearance: 'small flat white tablet',
    aliases: 'steroid,sujan,swelling',
    frequency_raw: '',
    meal_raw: '',
    ocr_confidence: 68,
  },
];

export default function PrescriptionScan({
  prescriptions,
  activePrescriptionId,
  health,
  language,
  onSelectPrescription,
  onNewPrescriptionScanned,
  onPlayAudio,
}) {
  const labels = getLabels(language);
  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);
  const loadedImageRef = useRef(null);

  const [switchingKey, setSwitchingKey] = useState(null);
  const [hasPreviewImage, setHasPreviewImage] = useState(false);
  const [maskHeader, setMaskHeader] = useState(true);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [clinicName, setClinicName] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [draftItems, setDraftItems] = useState([]);
  const [customBrand, setCustomBrand] = useState('');
  const [customSalt, setCustomSalt] = useState('');
  const [customStrength, setCustomStrength] = useState('');
  const [customFreq, setCustomFreq] = useState('');
  const [customClarity, setCustomClarity] = useState('95');
  const [scanning, setScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrPreviewText, setOcrPreviewText] = useState('');
  const [uploadError, setUploadError] = useState('');
  const hasGeminiKey = Boolean(health?.hasGeminiKey);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = loadedImageRef.current;
    if (!canvas || !img || !hasPreviewImage) return;

    const targetWidth = Math.min(img.width, MAX_CANVAS_WIDTH);
    const scale = targetWidth / img.width;
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    if (maskHeader) {
      const barHeight = Math.max(40, Math.round(targetHeight * 0.18));
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, targetWidth, barHeight);

      ctx.fillStyle = '#ffffff';
      const fontSize = Math.max(18, Math.round(targetWidth * 0.032));
      ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PII REDACTED (DPDP)', targetWidth / 2, barHeight / 2);
    }
  }, [hasPreviewImage, maskHeader]);

  async function handleSelectFixture(rx) {
    setUploadError('');

    if (!rx.sample_key) {
      onSelectPrescription(rx);
      return;
    }

    setSwitchingKey(rx.sample_key);
    try {
      const res = await selectSamplePrescription(rx.sample_key, language);
      if (res?.prescription) {
        onSelectPrescription(res.prescription);
      } else {
        onSelectPrescription(rx);
      }

      if (res?.spokenText || res?.audioBase64) {
        onPlayAudio({
          spokenText: res.spokenText,
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
          language,
        });
      }
    } catch {
      onSelectPrescription(rx);
    } finally {
      setSwitchingKey(null);
    }
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadError('');

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      loadedImageRef.current = img;
      setHasPreviewImage(true);
      setShowManualForm(false);
      setBuilderOpen(true);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setUploadError('Could not read the selected image file.');
    };
    img.src = objectUrl;
  }

  function clearBuilder() {
    loadedImageRef.current = null;
    setHasPreviewImage(false);
    setBuilderOpen(false);
    setShowManualForm(false);
    setOcrProgress(0);
    setOcrPreviewText('');
    setUploadError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleAddPreset(preset) {
    setDraftItems((prev) => [...prev, { ...preset }]);
  }

  function handleAddCustomMedicine() {
    if (!customBrand.trim() || !customSalt.trim()) {
      setUploadError('Enter both Brand Name and Active Salt to add a medicine.');
      return;
    }
    setUploadError('');
    setDraftItems((prev) => [
      ...prev,
      {
        brand_name: customBrand.trim(),
        salt_name: customSalt.trim().toLowerCase(),
        strength: customStrength.trim(),
        appearance: 'tablet',
        aliases: `${customBrand.trim().toLowerCase()},${customSalt.trim().toLowerCase()}`,
        frequency_raw: customFreq,
        meal_raw: customFreq === 'AC' ? 'AC' : customFreq ? 'PC' : '',
        ocr_confidence: Number(customClarity) || 95,
      },
    ]);
    setCustomBrand('');
    setCustomSalt('');
    setCustomStrength('');
    setCustomFreq('');
  }

  async function handleScanWithGemini() {
    if (!hasPreviewImage || !canvasRef.current) {
      setUploadError('Attach a doctor prescription photo first.');
      return;
    }

    setScanning(true);
    setOcrProgress(0);
    setOcrPreviewText('');
    setUploadError('');

    try {
      const imageBlob = await new Promise((resolve) =>
        canvasRef.current.toBlob(resolve, 'image/jpeg', 0.9)
      );

      if (hasGeminiKey && imageBlob) {
        const result = await submitLocalPrescription({
          clinicName: clinicName.trim(),
          clinicPhone: clinicPhone.trim(),
          items: null,
          imageBlob,
          language,
        });

        if (result?.ok && result?.prescription) {
          clearBuilder();
          onNewPrescriptionScanned(result.prescription);
          if (result.spokenText || result.audioBase64) {
            onPlayAudio({
              spokenText: result.spokenText,
              audioBase64: result.audioBase64,
              audioMimeType: result.audioMimeType,
              language,
            });
          }
          return;
        }
        if (!result?.keyMissing) {
          setUploadError(result?.message || result?.error || 'Could not extract medicines from photo.');
          return;
        }
      }

      // Zero-Key On-Device OCR fallback (DPDP-safe in browser)
      const { text, confidence } = await extractTextFromImage(canvasRef.current, {
        onProgress: setOcrProgress,
      });
      const parsed = parsePrescriptionOcrText(text, confidence);

      if (parsed.items.length > 0) {
        const saved = await submitLocalPrescription({
          clinicName: clinicName.trim() || parsed.clinicName,
          clinicPhone: clinicPhone.trim() || parsed.clinicPhone,
          items: parsed.items,
          imageBlob,
          language,
        });

        if (saved?.ok && saved?.prescription) {
          clearBuilder();
          onNewPrescriptionScanned(saved.prescription);
          if (saved.spokenText || saved.audioBase64) {
            onPlayAudio({
              spokenText: saved.spokenText,
              audioBase64: saved.audioBase64,
              audioMimeType: saved.audioMimeType,
              language,
            });
          }
          return;
        }
      }

      if (!clinicName && parsed.clinicName) setClinicName(parsed.clinicName);
      if (!clinicPhone && parsed.clinicPhone) setClinicPhone(parsed.clinicPhone);
      setOcrPreviewText(parsed.rawText || '');
      setShowManualForm(true);
      setUploadError(
        isTe
          ? 'చేతిరాత స్పష్టంగా చదవలేకపోయాము — కింద ఉన్న మందులపై నొక్కి జోడించండి.'
          : isEn
            ? 'Could not auto-detect printed medicine names from handwriting — tap quick medicines below or enter manually.'
            : 'हाथ की लिखावट से दवा का नाम साफ नहीं पढ़ा जा सका — कृपया नीचे से दवाई चुनें या लिखें।'
      );
    } catch (err) {
      setShowManualForm(true);
      setUploadError(err.message || 'Prescription scan failed. You can add medicines manually below.');
    } finally {
      setScanning(false);
      setOcrProgress(0);
    }
  }

  async function handleConfirmLocalSave() {
    if (draftItems.length === 0) {
      setUploadError('Add at least one medicine to evaluate.');
      return;
    }

    setScanning(true);
    setUploadError('');

    try {
      let imageBlob = null;
      if (hasPreviewImage && canvasRef.current) {
        imageBlob = await new Promise((resolve) =>
          canvasRef.current.toBlob(resolve, 'image/jpeg', 0.88)
        );
      }

      const result = await submitLocalPrescription({
        clinicName,
        clinicPhone,
        items: draftItems,
        imageBlob,
        language,
      });

      if (result?.ok && result?.prescription) {
        clearBuilder();
        onNewPrescriptionScanned(result.prescription);
        if (result.spokenText || result.audioBase64) {
          onPlayAudio({
            spokenText: result.spokenText,
            audioBase64: result.audioBase64,
            audioMimeType: result.audioMimeType,
            language,
          });
        }
        return;
      }

      setUploadError(result?.message || result?.error || 'Unable to save prescription.');
    } catch (err) {
      setUploadError(err.message || 'Save failed.');
    } finally {
      setScanning(false);
    }
  }

  const isTe = String(language).startsWith('te');
  const isEn = String(language).startsWith('en');

  return (
    <section className="space-y-4" aria-label="Prescriptions and Local Scan">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 leading-snug">
            {isTe
              ? 'మీ డాక్టర్ చీటీని ఇవ్వండి'
              : isEn
                ? 'Give Your Doctor Slip'
                : 'अपनी डॉक्टर की पर्ची दें'}
          </h2>
          <p className="text-xs font-medium text-slate-500">
            {isTe
              ? 'ఫోటో తీయండి లేదా మందుల వివరాలు నమోదు చేయండి'
              : isEn
                ? 'Take a photo of your slip or enter medicines manually'
                : 'पर्ची की फोटो लें या दवाइयों के नाम खुद लिखें'}
          </p>
        </div>
      </div>

      {/* Upload Photo (DPDP Shield) OR Open Local Prescription Builder */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            id="rx-photo-upload"
          />
          <label
            htmlFor="rx-photo-upload"
            className="w-full min-h-16 rounded-2xl border-2 border-dashed border-emerald-400 bg-white hover:bg-emerald-50 px-3 py-3 flex flex-col items-center justify-center gap-1 cursor-pointer transition shadow-sm text-center"
          >
            <Camera className="w-5 h-5 text-emerald-600" />
            <span className="text-xs font-bold text-slate-900 leading-snug">
              {labels.uploadBtn || 'Scan Rx Photo'}
            </span>
          </label>
        </div>

        <button
          type="button"
          onClick={() => {
            setBuilderOpen((prev) => {
              const next = !prev;
              if (next) setShowManualForm(true);
              return next;
            });
          }}
          className="w-full min-h-16 rounded-2xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-3 py-3 flex flex-col items-center justify-center gap-1 cursor-pointer transition shadow-sm text-center"
        >
          <FilePlus2 className="w-5 h-5 text-emerald-600" />
          <span className="text-xs font-bold text-slate-900 leading-snug">
            {isTe
              ? 'చేతితో నమోదు చేయండి'
              : isEn
                ? 'Enter Slip Manually'
                : 'दवाई खुद लिखें'}
          </span>
        </button>
      </div>

      {/* Dynamic Gemini Photo Scanner + Optional Manual Builder */}
      {builderOpen && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              {hasPreviewImage ? (
                <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              )}
              <span>
                {hasPreviewImage
                  ? 'Smart Prescription Reader'
                  : 'Manual Prescription Builder'}
              </span>
            </div>
            <button
              type="button"
              onClick={clearBuilder}
              className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-slate-700 cursor-pointer"
              aria-label="Close prescription builder"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {hasPreviewImage && (
            <div className="space-y-2.5">
              <canvas
                ref={canvasRef}
                className="w-full rounded-xl border border-emerald-100 bg-slate-50 max-h-56 object-contain"
              />
              <label className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={maskHeader}
                  onChange={(e) => setMaskHeader(e.target.checked)}
                  className="w-5 h-5 mt-0.5 accent-emerald-600 shrink-0"
                />
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-slate-900">
                    {labels.privacyMaskToggle}
                  </div>
                  <div className="text-xs font-medium text-slate-600">
                    {labels.privacyMaskSub}
                  </div>
                </div>
              </label>

              <button
                type="button"
                onClick={handleScanWithGemini}
                disabled={scanning}
                className="w-full min-h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-3 flex items-center justify-center gap-3 cursor-pointer shadow-sm transition"
              >
                {scanning ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Sparkles className="w-5 h-5 text-emerald-100" />
                )}
                <div className="text-left">
                  <div className="text-base font-bold leading-snug">
                    {scanning
                      ? ocrProgress > 0
                        ? `Reading Prescription (${ocrProgress}%)...`
                        : 'Reading Doctor Prescription...'
                      : labels.confirmScanBtn || 'Read Prescription Photo'}
                  </div>
                  <div className="text-xs font-medium text-emerald-100">
                    {labels.confirmScanSub}
                  </div>
                </div>
              </button>

              {ocrPreviewText && (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-2.5 text-xs text-slate-700">
                  <div className="font-bold text-emerald-900 mb-1">OCR Read Preview:</div>
                  <pre className="whitespace-pre-wrap font-sans text-[11px] leading-snug max-h-24 overflow-y-auto">
                    {ocrPreviewText}
                  </pre>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowManualForm((prev) => !prev)}
                className="w-full text-xs font-bold text-emerald-700 hover:text-emerald-900 py-1 cursor-pointer"
              >
                {showManualForm
                  ? 'Hide Manual Entry Form'
                  : 'Or Add / Edit Medicines Manually'}
              </button>
            </div>
          )}

          {(!hasPreviewImage || showManualForm) && (
            <div className="space-y-3 pt-1">

              {/* Clinic Details */}
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  placeholder="Clinic Name"
                  className="min-h-11 rounded-xl border border-emerald-200 px-3 text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  value={clinicPhone}
                  onChange={(e) => setClinicPhone(e.target.value)}
                  placeholder="Clinic Phone"
                  className="min-h-11 rounded-xl border border-emerald-200 px-3 text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Quick Indian OPD Medicine Presets */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-600">
                  Tap to Add Indian OPD Medicines:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_MEDICINE_PRESETS.map((preset) => (
                    <button
                      key={preset.brand_name}
                      type="button"
                      onClick={() => handleAddPreset(preset)}
                      className="text-xs font-bold bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 px-2.5 py-1.5 rounded-full cursor-pointer"
                    >
                      + {preset.brand_name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Medicine Mini-Form */}
              <div className="rounded-xl bg-emerald-50/50 border border-emerald-100 p-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customBrand}
                    onChange={(e) => setCustomBrand(e.target.value)}
                    placeholder="Brand (e.g. Tab Dolo)"
                    className="min-h-10 rounded-lg border border-emerald-200 bg-white px-2.5 text-xs font-medium text-slate-900"
                  />
                  <input
                    type="text"
                    value={customSalt}
                    onChange={(e) => setCustomSalt(e.target.value)}
                    placeholder="Salt (e.g. paracetamol)"
                    className="min-h-10 rounded-lg border border-emerald-200 bg-white px-2.5 text-xs font-medium text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={customStrength}
                    onChange={(e) => setCustomStrength(e.target.value)}
                    placeholder="650mg"
                    className="min-h-10 rounded-lg border border-emerald-200 bg-white px-2.5 text-xs font-medium text-slate-900"
                  />
                  <select
                    value={customFreq}
                    onChange={(e) => setCustomFreq(e.target.value)}
                    className="min-h-10 rounded-lg border border-emerald-200 bg-white px-2 text-xs font-medium text-slate-900"
                  >
                    <option value="">Timing Omitted</option>
                    <option value="1-0-0">1-0-0 (Morning)</option>
                    <option value="1-0-1">1-0-1 (BD)</option>
                    <option value="0-0-1">0-0-1 (Night)</option>
                    <option value="AC">AC (Before Food)</option>
                  </select>
                  <select
                    value={customClarity}
                    onChange={(e) => setCustomClarity(e.target.value)}
                    className="min-h-10 rounded-lg border border-emerald-200 bg-white px-2 text-xs font-medium text-slate-900"
                  >
                    <option value="95">Clear (95%)</option>
                    <option value="88">LASA Check (88%)</option>
                    <option value="68">Blurry (68%)</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAddCustomMedicine}
                  className="w-full min-h-10 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Custom Medicine</span>
                </button>
              </div>

              {/* Staged Medicines */}
              <div className="space-y-1.5">
                {draftItems.map((item, idx) => (
                  <div
                    key={`${item.brand_name}-${idx}`}
                    className="rounded-xl border border-emerald-100 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900">{item.brand_name}</span>{' '}
                      <span className="text-slate-600">({item.salt_name})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleConfirmLocalSave}
                disabled={scanning}
                className="w-full min-h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-3 flex items-center justify-center gap-3 cursor-pointer shadow-sm transition"
              >
                {scanning ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-emerald-100" />
                )}
                <div className="text-left">
                  <div className="text-base font-bold leading-snug">
                    Save & Evaluate Manually
                  </div>
                  <div className="text-xs font-medium text-emerald-100">
                    Runs 4 Clinical Safety Gates locally
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>
      )}

      {uploadError && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-950">
          {uploadError}
        </div>
      )}

      {/* Optional Sample Demo Prescriptions (Unselected by default) */}
      {prescriptions.length > 0 && (
        <div className="pt-2 space-y-2.5 border-t border-emerald-100">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-800 leading-snug">
                {labels.samplesHeading}
              </h3>
              <p className="text-xs font-medium text-slate-500">{labels.samplesSub}</p>
            </div>
            <span className="text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              {prescriptions.length}
            </span>
          </div>

          <div className="space-y-2.5">
            {prescriptions.map((rx) => {
              const isActive = rx.id === activePrescriptionId;
              const isBusy = switchingKey && switchingKey === rx.sample_key;
              const items = rx.regimen_items || [];
              const hasRiskFlag = items.some((i) => i.status === 'NEEDS_VERIFICATION');

              return (
                <button
                  key={rx.id}
                  type="button"
                  onClick={() => handleSelectFixture(rx)}
                  disabled={Boolean(switchingKey)}
                  className={`animate-card-enter active:scale-[0.98] w-full min-h-18 rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition cursor-pointer ${isActive
                      ? 'border-2 border-emerald-500 bg-emerald-50/80 shadow-sm'
                      : 'border border-emerald-100 bg-white hover:border-emerald-300 shadow-sm'
                    }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-lg ${isActive
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <span role="img" aria-hidden="true">🏥</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-base font-bold text-slate-900 leading-snug truncate">
                        {rx.clinic_name}
                      </div>
                      <div className="text-xs font-medium text-slate-600 truncate">
                        {rx.label}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    {isActive && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Active
                      </span>
                    )}
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${hasRiskFlag
                          ? 'bg-rose-50 text-rose-800 border border-rose-200'
                          : 'bg-slate-100 text-slate-700'
                        }`}
                    >
                      {items.length} Meds
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
