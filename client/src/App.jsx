import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Mic,
  Phone,
  PhoneCall,
  Pill,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  UserCheck,
  Volume2,
} from 'lucide-react';
import AuditDrawer from './components/AuditDrawer.jsx';
import IncomingCallModal from './components/IncomingCallModal.jsx';
import LockoutEscalation from './components/LockoutEscalation.jsx';
import MedicineCard from './components/MedicineCard.jsx';
import PrescriptionScan from './components/PrescriptionScan.jsx';
import StripVerifierModal from './components/StripVerifierModal.jsx';
import VoiceMicPanel from './components/VoiceMicPanel.jsx';
import {
  fetchAuditEvents,
  fetchHealth,
  fetchPrescriptionById,
  fetchSamplePrescriptions,
  logDose,
  resetPrescriptionDoses,
} from './utils/api.js';
import { playSpokenResponse, stopCurrentAudio } from './utils/audioPlayer.js';
import {
  buildConsentSpeech,
  buildFullPrescriptionSpeech,
  getLabels,
} from './utils/i18n.js';

const DPDP_STORAGE_KEY = 'dawavani_dpdp_consent_v1';

export default function App() {
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState(false);
  const [language, setLanguage] = useState('hi-IN');

  const [prescriptions, setPrescriptions] = useState([]);
  const [activePrescriptionId, setActivePrescriptionId] = useState(null);
  const [loadingSamples, setLoadingSamples] = useState(true);
  const [samplesError, setSamplesError] = useState('');

  const [safetyAlert, setSafetyAlert] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [auditOpen, setAuditOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [stripOpen, setStripOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [auditEvents, setAuditEvents] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [resettingAudit, setResettingAudit] = useState(false);
  const [loggingItemId, setLoggingItemId] = useState(null);

  const [dpdpConsentAccepted, setDpdpConsentAccepted] = useState(() => {
    try {
      return localStorage.getItem(DPDP_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [pendingCaregiverConfirmIds, setPendingCaregiverConfirmIds] = useState([]);

  const labels = getLabels(language);

  const activePrescription = useMemo(
    () => prescriptions.find((p) => p.id === activePrescriptionId) || null,
    [prescriptions, activePrescriptionId]
  );

  const awaitingCaregiverConfirm = Boolean(
    activePrescription && pendingCaregiverConfirmIds.includes(activePrescription.id)
  );

  const handlePlayAudio = useCallback(
    ({ spokenText, audioBase64, audioMimeType, language: overrideLang } = {}) => {
      playSpokenResponse({
        spokenText,
        audioBase64,
        audioMimeType,
        language: overrideLang || language,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [language]
  );

  const handleSafetyAlert = useCallback((alertPayload) => {
    setSafetyAlert(alertPayload);
  }, []);

  const loadAuditForPrescription = useCallback(async (rxId) => {
    if (!rxId) {
      setAuditEvents([]);
      return;
    }
    setAuditLoading(true);
    try {
      const events = await fetchAuditEvents(rxId);
      setAuditEvents(events);
    } catch {
      setAuditEvents([]);
    } finally {
      setAuditLoading(false);
    }
  }, []);

  const refreshActivePrescription = useCallback(
    async (targetId = activePrescriptionId) => {
      if (!targetId) return null;
      const updated = await fetchPrescriptionById(targetId);
      setPrescriptions((prev) => {
        const exists = prev.some((p) => p.id === updated.id);
        return exists
          ? prev.map((p) => (p.id === updated.id ? updated : p))
          : [updated, ...prev];
      });
      await loadAuditForPrescription(updated.id);
      return updated;
    },
    [activePrescriptionId, loadAuditForPrescription]
  );

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const h = await fetchHealth();
        if (active) {
          setHealth(h);
          setHealthError(false);
        }
      } catch {
        if (active) setHealthError(true);
      }

      try {
        const list = await fetchSamplePrescriptions();
        if (active) {
          setPrescriptions(list);
          if (list.length > 0) {
            setActivePrescriptionId(list[0].id);
          }
          setSamplesError('');
        }
      } catch (err) {
        if (active) {
          setSamplesError(err.message || 'Unable to load prescriptions.');
        }
      } finally {
        if (active) setLoadingSamples(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
      stopCurrentAudio();
    };
  }, []);

  useEffect(() => {
    if (activePrescriptionId) {
      loadAuditForPrescription(activePrescriptionId);
    }
  }, [activePrescriptionId, loadAuditForPrescription]);

  function handleLanguageSwitch(nextLang) {
    stopCurrentAudio();
    setLanguage(nextLang);
  }

  function handleAcceptDpdp({ speakFirst = false } = {}) {
    if (speakFirst) {
      handlePlayAudio({
        spokenText: buildConsentSpeech(language),
        language,
      });
    }
    try {
      localStorage.setItem(DPDP_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage failures
    }
    setDpdpConsentAccepted(true);
  }

  function handleSelectPrescription(rx) {
    setSafetyAlert(null);
    setPrescriptions((prev) => {
      const exists = prev.some((p) => p.id === rx.id);
      return exists ? prev.map((p) => (p.id === rx.id ? rx : p)) : [rx, ...prev];
    });
    setActivePrescriptionId(rx.id);
  }

  function handleNewPrescriptionScanned(newRx) {
    setSafetyAlert(null);
    setPrescriptions((prev) => [newRx, ...prev.filter((p) => p.id !== newRx.id)]);
    setPendingCaregiverConfirmIds((prev) =>
      prev.includes(newRx.id) ? prev : [...prev, newRx.id]
    );
    setActivePrescriptionId(newRx.id);
  }

  function handleConfirmCaregiverSchedule() {
    if (!activePrescription) return;
    setPendingCaregiverConfirmIds((prev) =>
      prev.filter((id) => id !== activePrescription.id)
    );
  }

  async function handleLogDose(item) {
    if (!activePrescription) return;
    setLoggingItemId(item.id);

    try {
      const res = await logDose(
        activePrescription.id,
        item.id,
        item.meal_window,
        language
      );

      if (res.action === 'BLOCK_DOUBLE_DOSE') {
        handleSafetyAlert({
          type: 'BLOCK_DOUBLE_DOSE',
          brandName: item.brand_name,
          clinicName: activePrescription.clinic_name,
          clinicPhone: activePrescription.clinic_phone,
          previousTakenAt: res.previousTakenAt,
          spokenText: res.spokenText,
          englishSubtitle: res.message_en,
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
        });
      } else if (res.action === 'CALL_CLINIC_REQUIRED') {
        handleSafetyAlert({
          type: 'CALL_CLINIC',
          brandName: item.brand_name,
          clinicName: activePrescription.clinic_name,
          clinicPhone: activePrescription.clinic_phone,
          ocrConfidence: item.ocr_confidence,
          riskTier: item.risk_tier,
          spokenText: res.spokenText,
          englishSubtitle: res.message_en,
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
        });
      } else {
        setSafetyAlert(null);
      }

      if (res.spokenText || res.audioBase64) {
        handlePlayAudio({
          spokenText: res.spokenText,
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
          language,
        });
      }

      await refreshActivePrescription(activePrescription.id);
    } catch (err) {
      setSafetyAlert({
        type: 'CALL_CLINIC',
        clinicName: activePrescription.clinic_name,
        clinicPhone: activePrescription.clinic_phone,
        spokenText: err.message || 'Unable to log dose.',
      });
    } finally {
      setLoggingItemId(null);
    }
  }

  async function handleResetPrescription(rxId) {
    setResettingAudit(true);
    try {
      await resetPrescriptionDoses(rxId);
      setSafetyAlert(null);
      await refreshActivePrescription(rxId);
    } finally {
      setResettingAudit(false);
    }
  }

  const pendingCount = activePrescription?.pending_items?.length ?? 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 via-white to-sky-100/60 flex justify-center">
      <div className="w-full max-w-[430px] mx-auto min-h-screen bg-white shadow-[0_12px_40px_rgba(14,165,233,0.12)] border-x border-sky-100 flex flex-col relative">
        {/* Sticky Top Kiosk Header */}
        <header className="bg-white/95 backdrop-blur border-b border-sky-100 px-4 pt-4 pb-3.5 sticky top-0 z-30 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                <Pill className="w-6 h-6 text-sky-600" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-bold tracking-tight leading-snug text-slate-900 truncate">
                  {labels.appTitle}
                </h1>
                <p className="text-xs font-medium text-slate-500 truncate">
                  {labels.appSubtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopCurrentAudio}
                  className="px-2.5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1 animate-pulse cursor-pointer shadow-sm"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>{labels.speakingStop}</span>
                </button>
              )}

              {activePrescription && (
                <button
                  type="button"
                  disabled={resettingAudit}
                  onClick={() => handleResetPrescription(activePrescription.id)}
                  className="min-h-11 px-2.5 py-2 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
                  aria-label="Reset Demo Doses"
                  title="Reset Today's Doses"
                >
                  <RotateCcw className={`w-4 h-4 text-sky-600 ${resettingAudit ? 'animate-spin' : ''}`} />
                  <span>Reset</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (activePrescriptionId) {
                    loadAuditForPrescription(activePrescriptionId);
                  }
                  setAuditOpen(true);
                }}
                className="min-h-11 px-2.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 flex items-center gap-1.5 cursor-pointer transition"
                aria-label="Open Caregiver Audit Log"
              >
                <ClipboardList className="w-4 h-4 text-sky-600" />
                <span className="text-xs font-bold">{labels.auditBtn}</span>
                <span className="min-w-5 h-5 px-1.5 rounded-full bg-sky-600 text-white text-xs font-bold flex items-center justify-center">
                  {auditEvents.length}
                </span>
              </button>
            </div>
          </div>

          <div
            className="grid grid-cols-3 gap-1.5 bg-sky-50 p-1 rounded-2xl border border-sky-200"
            role="group"
            aria-label="Language toggle"
          >
            <button
              type="button"
              onClick={() => handleLanguageSwitch('hi-IN')}
              className={`min-h-12 rounded-xl text-sm font-bold transition cursor-pointer ${
                language === 'hi-IN'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-sky-100/70'
              }`}
            >
              हिन्दी
            </button>
            <button
              type="button"
              onClick={() => handleLanguageSwitch('te-IN')}
              className={`min-h-12 rounded-xl text-sm font-bold transition cursor-pointer ${
                language === 'te-IN'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-sky-100/70'
              }`}
            >
              తెలుగు
            </button>
            <button
              type="button"
              onClick={() => handleLanguageSwitch('en-IN')}
              className={`min-h-12 rounded-xl text-sm font-bold transition cursor-pointer ${
                language === 'en-IN'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-sky-100/70'
              }`}
            >
              English
            </button>
          </div>
        </header>

        {/* Zero-Wall Mode Banner */}
        <div className="px-4 pt-4 space-y-3 bg-sky-50/30">
          {/* Guided 3-Step Elder Roadmap */}
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-xl bg-sky-100/80 border border-sky-200 px-2 py-2 text-xs font-bold text-sky-950">
              {labels.step1Title}
            </div>
            <div
              className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                activePrescription
                  ? 'bg-sky-600 border-sky-600 text-white shadow-xs'
                  : 'bg-white border-sky-200 text-slate-600'
              }`}
            >
              {labels.step2Title}
            </div>
            <div
              className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                activePrescription && pendingCount === 0
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                  : 'bg-white border-sky-200 text-slate-700'
              }`}
            >
              {labels.step3Title}
            </div>
          </div>

          {healthError ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-amber-950 flex items-center gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" />
              <div className="text-xs font-semibold leading-normal">
                Backend unreachable on `/api/health` — ensure Express server is running.
              </div>
            </div>
          ) : !health ? (
            <div className="rounded-2xl border border-sky-100 bg-white p-3.5 text-xs font-semibold text-slate-600">
              Checking local system status...
            </div>
          ) : (
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 text-slate-900 flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-sky-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold leading-snug truncate">
                  {health.hasGeminiKey ? labels.liveModeTitle : labels.demoModeTitle}
                </div>
                <div className="text-xs font-medium text-slate-600 truncate">
                  {health.hasGeminiKey ? labels.liveModeSub : labels.demoModeSub}
                </div>
              </div>
            </div>
          )}

          {/* First-Launch DPDP Consent Bar */}
          {!dpdpConsentAccepted && (
            <div className="rounded-2xl border border-sky-200 bg-white p-4 space-y-3 text-slate-900 shadow-sm">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-sm font-bold leading-snug">
                    {labels.dpdpBarText}
                  </p>
                  <p className="text-xs font-medium text-slate-500">
                    {labels.dpdpBarSub}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleAcceptDpdp({ speakFirst: true })}
                  className="flex-1 min-h-12 rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-3.5 py-2 text-xs font-bold cursor-pointer transition"
                >
                  {labels.dpdpListenAgree} ({labels.dpdpListenAgreeSub})
                </button>
                <button
                  type="button"
                  onClick={() => handleAcceptDpdp({ speakFirst: false })}
                  className="min-h-12 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 px-4 py-2 text-xs font-bold cursor-pointer transition"
                >
                  {labels.dpdpOk}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Main Scrollable Body */}
        <main className="flex-1 px-4 py-4 pb-28 space-y-4 bg-sky-50/30">
          {safetyAlert && (
            <LockoutEscalation
              type={safetyAlert.type}
              language={language}
              brandName={safetyAlert.brandName}
              clinicName={safetyAlert.clinicName}
              clinicPhone={safetyAlert.clinicPhone}
              ocrConfidence={safetyAlert.ocrConfidence}
              riskTier={safetyAlert.riskTier}
              previousTakenAt={safetyAlert.previousTakenAt}
              spokenText={safetyAlert.spokenText}
              englishSubtitle={safetyAlert.englishSubtitle}
              onPlayAudio={() =>
                handlePlayAudio({
                  spokenText: safetyAlert.spokenText,
                  audioBase64: safetyAlert.audioBase64,
                  audioMimeType: safetyAlert.audioMimeType,
                  language,
                })
              }
              onDismiss={() => setSafetyAlert(null)}
            />
          )}

          {loadingSamples ? (
            <div className="rounded-2xl border border-sky-100 bg-white p-5 text-center text-sm font-semibold text-slate-600">
              Loading prescriptions...
            </div>
          ) : samplesError ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-950">
              {samplesError}
            </div>
          ) : (
            <PrescriptionScan
              prescriptions={prescriptions}
              activePrescriptionId={activePrescriptionId}
              health={health}
              language={language}
              onSelectPrescription={handleSelectPrescription}
              onNewPrescriptionScanned={handleNewPrescriptionScanned}
              onPlayAudio={handlePlayAudio}
            />
          )}

          {activePrescription && (
            <section className="space-y-3.5 pt-1 animate-card-enter">
              <div className="rounded-3xl bg-gradient-to-br from-sky-600 via-sky-600 to-sky-500 text-white p-4 shadow-md space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-lg font-bold leading-snug truncate">
                      🏥 {activePrescription.clinic_name}
                    </div>
                    <div className="text-xs font-medium text-sky-100 truncate">
                      {activePrescription.label}
                    </div>
                    {activePrescription.clinic_phone && (
                      <a
                        href={`tel:${String(activePrescription.clinic_phone).replace(/[^\d+]/g, '')}`}
                        className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-white hover:underline whitespace-nowrap tabular-nums"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{activePrescription.clinic_phone}</span>
                      </a>
                    )}
                  </div>

                  <div className="rounded-2xl bg-white/15 border border-white/25 px-3.5 py-2 text-center shrink-0">
                    <div className="text-xl font-bold leading-none text-white">
                      {pendingCount}
                    </div>
                    <div className="text-xs font-medium text-sky-100 mt-1">
                      {labels.pendingDosesSub}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handlePlayAudio({
                      spokenText: buildFullPrescriptionSpeech(activePrescription, language),
                      language,
                    })
                  }
                  className="w-full min-h-14 rounded-2xl bg-white hover:bg-sky-50 active:scale-[0.98] text-sky-900 px-4 py-2.5 flex items-center justify-center gap-3 cursor-pointer shadow-sm transition"
                >
                  <Volume2 className="w-6 h-6 text-sky-600 shrink-0" />
                  <div className="text-left">
                    <div className="text-sm font-bold leading-snug">
                      {labels.hearAllBtn}
                    </div>
                    <div className="text-xs font-medium text-slate-600">
                      {labels.hearAllSub}
                    </div>
                  </div>
                </button>
              </div>

              {awaitingCaregiverConfirm && (
                <div className="rounded-2xl border border-sky-300 bg-sky-50 p-4 space-y-3 text-slate-900 shadow-sm">
                  <div className="flex items-start gap-3">
                    <UserCheck className="w-6 h-6 text-sky-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <h3 className="text-base font-bold leading-snug">
                        {labels.caregiverConfirmTitle}
                      </h3>
                      <p className="text-sm font-semibold text-slate-700">
                        {labels.caregiverConfirmDesc}
                      </p>
                      <p className="text-xs font-medium text-slate-500">
                        {labels.caregiverConfirmSub}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleConfirmCaregiverSchedule}
                    className="w-full min-h-16 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-3 flex flex-col items-center justify-center cursor-pointer shadow-sm transition"
                  >
                    <span className="text-base font-bold leading-snug">
                      {labels.caregiverConfirmBtn}
                    </span>
                    <span className="text-xs font-medium text-sky-100">
                      {labels.caregiverConfirmBtnSub}
                    </span>
                  </button>
                </div>
              )}

              <div className="space-y-3">
                {(activePrescription.regimen_items || []).map((item) => (
                  <MedicineCard
                    key={item.id}
                    item={item}
                    language={language}
                    clinicName={activePrescription.clinic_name}
                    clinicPhone={activePrescription.clinic_phone}
                    awaitingCaregiverConfirm={awaitingCaregiverConfirm}
                    loggingItemId={loggingItemId}
                    onPlayAudio={handlePlayAudio}
                    onLogDose={handleLogDose}
                  />
                ))}
              </div>
            </section>
          )}
        </main>

        {/* Sticky Bottom Kiosk Dock */}
        <footer className="sticky bottom-0 z-20 bg-white/95 backdrop-blur border-t border-sky-100 px-4 py-3 shadow-[0_-4px_20px_rgba(14,165,233,0.08)]">
          <div className="grid grid-cols-3 gap-2.5 items-stretch">
            <button
              type="button"
              disabled={!activePrescription}
              onClick={() => {
                stopCurrentAudio();
                setVoiceOpen(false);
                setCallOpen(false);
                setStripOpen(true);
              }}
              className="min-h-16 rounded-2xl bg-sky-50 hover:bg-sky-100 disabled:opacity-50 border border-sky-200 text-sky-900 px-2.5 py-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer disabled:cursor-not-allowed transition"
            >
              <ScanLine className="w-5 h-5 text-sky-600" />
              <span className="text-xs font-bold leading-snug text-center">
                {labels.dockVerifyStrip}
              </span>
              <span className="text-xs font-medium text-sky-700">
                {labels.dockVerifyStripSub}
              </span>
            </button>

            <button
              type="button"
              disabled={!activePrescription}
              onClick={() => {
                stopCurrentAudio();
                setStripOpen(false);
                setCallOpen(false);
                setVoiceOpen(true);
              }}
              className="min-h-18 -mt-2 rounded-2xl bg-sky-600 hover:bg-sky-700 active:scale-95 disabled:opacity-50 border-2 border-white text-white px-2.5 py-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer disabled:cursor-not-allowed shadow-lg shadow-sky-600/30 animate-mic-ripple transition"
            >
              <Mic className="w-5 h-5 text-white" />
              <span className="text-xs font-bold leading-snug text-center">
                {labels.dockSpeak}
              </span>
              <span className="text-xs font-medium text-sky-100">
                {labels.dockSpeakSub}
              </span>
            </button>

            <button
              type="button"
              disabled={!activePrescription}
              onClick={() => {
                stopCurrentAudio();
                setVoiceOpen(false);
                setStripOpen(false);
                setCallOpen(true);
              }}
              className="min-h-16 rounded-2xl bg-white hover:bg-sky-50 disabled:opacity-50 border border-sky-200 text-sky-900 px-2.5 py-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer disabled:cursor-not-allowed transition"
            >
              <PhoneCall className="w-5 h-5 text-sky-600" />
              <span className="text-xs font-bold leading-snug text-center">
                {labels.dockMealCall}
              </span>
              <span className="text-xs font-medium text-sky-700">
                {labels.dockMealCallSub}
              </span>
            </button>
          </div>
        </footer>

        <VoiceMicPanel
          open={voiceOpen}
          onClose={() => setVoiceOpen(false)}
          health={health}
          language={language}
          activePrescription={activePrescription}
          isAwaitingCaregiverConfirm={awaitingCaregiverConfirm}
          onPlayAudio={handlePlayAudio}
          onSafetyAlert={handleSafetyAlert}
          onPrescriptionUpdated={() =>
            refreshActivePrescription(activePrescription?.id)
          }
        />

        <StripVerifierModal
          open={stripOpen}
          onClose={() => setStripOpen(false)}
          language={language}
          activePrescription={activePrescription}
          onPlayAudio={handlePlayAudio}
          onAuditUpdated={() =>
            loadAuditForPrescription(activePrescription?.id)
          }
        />

        <IncomingCallModal
          open={callOpen}
          onClose={() => setCallOpen(false)}
          language={language}
          activePrescription={activePrescription}
          isAwaitingCaregiverConfirm={awaitingCaregiverConfirm}
          onPlayAudio={handlePlayAudio}
          onSafetyAlert={handleSafetyAlert}
          onPrescriptionUpdated={() =>
            refreshActivePrescription(activePrescription?.id)
          }
        />

        <AuditDrawer
          open={auditOpen}
          onClose={() => setAuditOpen(false)}
          language={language}
          prescription={activePrescription}
          events={auditEvents}
          loading={auditLoading}
          resetting={resettingAudit}
          onReset={handleResetPrescription}
        />
      </div>
    </div>
  );
}
