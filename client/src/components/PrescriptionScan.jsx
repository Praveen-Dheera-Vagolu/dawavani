import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { scanPrescriptionImage, selectSamplePrescription } from '../utils/api.js';
import { getLabels } from '../utils/i18n.js';

const MAX_CANVAS_WIDTH = 1280;

export default function PrescriptionScan({
  prescriptions,
  activePrescriptionId,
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
  const [scanning, setScanning] = useState(false);
  const [demoNotice, setDemoNotice] = useState(null);
  const [uploadError, setUploadError] = useState('');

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
    setDemoNotice(null);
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

    setDemoNotice(null);
    setUploadError('');

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      loadedImageRef.current = img;
      setHasPreviewImage(true);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setUploadError('Could not read the selected image file.');
    };
    img.src = objectUrl;
  }

  function clearPreview() {
    loadedImageRef.current = null;
    setHasPreviewImage(false);
    setDemoNotice(null);
    setUploadError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleConfirmScan() {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setScanning(true);
    setDemoNotice(null);
    setUploadError('');

    try {
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.88)
      );
      if (!blob) {
        throw new Error('Failed to encode prescription image.');
      }

      const result = await scanPrescriptionImage(blob, language);

      if (result?.keyMissing && result?.errorCode === 'GEMINI_KEY_NOT_SET') {
        setDemoNotice(result.message);
        return;
      }

      if (result?.ok && result?.prescription) {
        clearPreview();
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

      setUploadError(result?.message || 'Unable to scan prescription image.');
    } catch (err) {
      setUploadError(err.message || 'Upload failed.');
    } finally {
      setScanning(false);
    }
  }

  return (
    <section className="space-y-3" aria-label="Prescriptions and Scan">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 leading-snug">
            {labels.samplesHeading}
          </h2>
          <p className="text-xs font-medium text-slate-500">{labels.samplesSub}</p>
        </div>
        <span className="text-xs font-bold bg-sky-100 text-sky-800 px-2.5 py-1 rounded-full">
          {prescriptions.length}
        </span>
      </div>

      {/* One-Tap Prescription Switcher Cards */}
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
              className={`w-full min-h-16 rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                isActive
                  ? 'border-2 border-sky-500 bg-sky-50/70 shadow-sm'
                  : 'border border-sky-100 bg-white hover:border-sky-300 shadow-sm'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-sky-600 text-white'
                      : 'bg-sky-50 text-sky-600 border border-sky-100'
                  }`}
                >
                  {isBusy ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <FileText className="w-5 h-5" />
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
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-800 bg-sky-100 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" />
                    Active
                  </span>
                )}
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                    hasRiskFlag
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

      {/* Upload Prescription Photo Button */}
      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
          id="rx-photo-upload"
        />
        <label
          htmlFor="rx-photo-upload"
          className="w-full min-h-16 rounded-2xl border border-dashed border-sky-400 bg-white hover:bg-sky-50 px-4 py-3 flex items-center justify-center gap-3 cursor-pointer transition shadow-sm"
        >
          <Camera className="w-5 h-5 text-sky-600 shrink-0" />
          <div className="text-left">
            <div className="text-sm font-bold text-slate-900 leading-snug">
              {labels.uploadBtn}
            </div>
            <div className="text-xs font-medium text-sky-700">
              {labels.uploadBtnSub}
            </div>
          </div>
        </label>
      </div>

      {/* Client-Side DPDP PII Redaction Preview & Confirm */}
      {hasPreviewImage && (
        <div className="rounded-2xl border border-sky-200 bg-white p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="w-5 h-5 text-sky-600 shrink-0" />
              <span>DPDP Preview</span>
            </div>
            <button
              type="button"
              onClick={clearPreview}
              className="p-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-slate-700 cursor-pointer"
              aria-label="Discard selected photo"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <canvas
            ref={canvasRef}
            className="w-full rounded-xl border border-sky-100 bg-slate-50 max-h-64 object-contain"
          />

          <label className="flex items-start gap-3 p-3 rounded-xl bg-sky-50/70 border border-sky-200 cursor-pointer">
            <input
              type="checkbox"
              checked={maskHeader}
              onChange={(e) => setMaskHeader(e.target.checked)}
              className="w-5 h-5 mt-0.5 accent-sky-600 shrink-0"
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
            onClick={handleConfirmScan}
            disabled={scanning}
            className="w-full min-h-16 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white px-4 py-3 flex items-center justify-center gap-3 cursor-pointer shadow-sm transition"
          >
            {scanning ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-sky-100" />
            )}
            <div className="text-left">
              <div className="text-base font-bold leading-snug">
                {labels.confirmScanBtn}
              </div>
              <div className="text-xs font-medium text-sky-100">
                {labels.confirmScanSub}
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Calm Zero-Key Demo Card */}
      {demoNotice && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 flex items-start gap-3"
        >
          <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm">
            <div className="font-bold">Demo Mode — Live OCR Key Optional</div>
            <p className="font-medium leading-snug">{demoNotice}</p>
            <p className="text-xs font-medium text-amber-800">
              Tap any of the 3 pre-loaded prescriptions above to test all clinical safety gates.
            </p>
          </div>
        </div>
      )}

      {uploadError && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-950">
          {uploadError}
        </div>
      )}
    </section>
  );
}
