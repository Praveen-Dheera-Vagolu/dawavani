import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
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
import DailyTimeline from './components/DailyTimeline.jsx';
import IncomingCallModal from './components/IncomingCallModal.jsx';
import LockoutEscalation from './components/LockoutEscalation.jsx';
import MedicineCard from './components/MedicineCard.jsx';
import NextDoseHeroCard from './components/NextDoseHeroCard.jsx';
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
import {
  playSpokenResponse,
  stopCurrentAudio,
  warmUpSpeech,
} from './utils/audioPlayer.js';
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
  const [dockHint, setDockHint] = useState('');
  const rxSectionRef = useRef(null);
  const medsSectionRef = useRef(null);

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
      warmUpSpeech();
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
    setDockHint('');
    setPrescriptions((prev) => {
      const exists = prev.some((p) => p.id === rx.id);
      return exists ? prev.map((p) => (p.id === rx.id ? rx : p)) : [rx, ...prev];
    });
    setActivePrescriptionId(rx.id);
  }

  function handleNewPrescriptionScanned(newRx) {
    setSafetyAlert(null);
    setDockHint('');
    setPrescriptions((prev) => [newRx, ...prev.filter((p) => p.id !== newRx.id)]);
    setPendingCaregiverConfirmIds((prev) =>
      prev.includes(newRx.id) ? prev : [...prev, newRx.id]
    );
    setActivePrescriptionId(newRx.id);
  }

  function requirePrescriptionOrPrompt() {
    if (activePrescription) return true;
    const msg = String(language).startsWith('te')
      ? 'దయచేసి ముందుగా కింద డాక్టర్ చీటీ ఫోటో అప్‌లోడ్ చేయండి లేదా శాంపిల్ చీటీ ఎంచుకోండి.'
      : String(language).startsWith('en')
        ? 'Please scan a doctor slip, enter medicines manually, or tap a sample slip below first.'
        : 'कृपया पहले नीचे डॉक्टर की पर्ची जोड़ें या सैंपल पर्ची चुनें।';
    setDockHint(msg);
    rxSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    handlePlayAudio({ spokenText: msg, language });
    return false;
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

  const statusHeadline = useMemo(() => {
    if (!health) return 'Checking status...';
    if (health.hasGeminiKey && health.hasSarvamKey) {
      return labels.liveModeTitle;
    }
    if (health.hasGeminiKey) {
      return 'Live Photo OCR Active • Optional Voice Ready';
    }
    if (health.hasSarvamKey) {
      return 'Sarvam Voice Active • Zero-Key Rx Mode';
    }
    return labels.demoModeTitle;
  }, [health, labels.demoModeTitle, labels.liveModeTitle]);

  const statusSubline = useMemo(() => {
    if (!health) return '';
    if (health.hasGeminiKey && health.hasSarvamKey) {
      return labels.liveModeSub;
    }
    return labels.demoModeSub;
  }, [health, labels.demoModeSub, labels.liveModeSub]);

  function handleTimelineSelect(slotKey) {
    if (!activePrescription) return;
    const windowMap = {
      morning: new Set(['BEFORE_NASHTA', 'AFTER_NASHTA']),
      lunch: new Set(['BEFORE_DOPAHAR', 'AFTER_DOPAHAR']),
      dinner: new Set(['BEFORE_RAAT', 'AFTER_RAAT', 'BEDTIME']),
    };
    const slotSet = windowMap[slotKey];
    const matches = (activePrescription.regimen_items || []).filter((item) =>
      slotSet?.has(item.meal_window)
    );
    if (matches.length > 0) {
      const spoken = matches
        .map((m) =>
          String(language).startsWith('te')
            ? m.instruction_te || m.instruction_en
            : String(language).startsWith('en')
              ? m.instruction_en
              : m.instruction_hi || m.instruction_en
        )
        .join(' ');
      handlePlayAudio({ spokenText: spoken, language });
    }
    medsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-emerald-50/50 flex justify-center">
      <div className="w-full max-w-[430px] mx-auto min-h-screen bg-white shadow-[0_12px_40px_rgba(16,185,129,0.10)] border-x border-emerald-100 flex flex-col relative">
        {/* Sticky Top Kiosk Header in Rich Emerald Green */}
        <header className="relative bg-gradient-to-br from-emerald-600 via-emerald-600 to-emerald-700 text-white border-b border-emerald-700/60 px-4 pt-4 pb-3 sticky top-0 z-30 overflow-hidden space-y-2.5 shadow-sm">
          <svg
            viewBox="0 0 430 64"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 w-full h-16 pointer-events-none select-none opacity-20"
            aria-hidden="true"
          >
            <path
              d="M0,0 L430,0 L430,36 C335,58 245,16 145,42 C72,60 25,44 0,34 Z"
              fill="#ffffff"
            />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white text-emerald-700 shadow-sm flex items-center justify-center shrink-0">
                <Pill className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-extrabold tracking-tight leading-tight text-white truncate">
                  {labels.appTitle}
                </h1>
                <p className="text-[11px] font-semibold text-emerald-100 truncate">
                  {labels.appSubtitle}
                </p>
              </div>
            </div>

            {/* Compact Segmented Language Switcher (EN | हिंदी | తెలుగు) */}
            <div
              className="inline-flex items-center bg-emerald-800/45 border border-white/25 p-1 rounded-2xl shadow-xs shrink-0"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                onClick={() => handleLanguageSwitch('en-IN')}
                className={`min-h-9 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${language === 'en-IN'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-white hover:bg-white/15'
                  }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleLanguageSwitch('hi-IN')}
                className={`min-h-9 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${language === 'hi-IN'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-white hover:bg-white/15'
                  }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => handleLanguageSwitch('te-IN')}
                className={`min-h-9 px-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${language === 'te-IN'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-white hover:bg-white/15'
                  }`}
              >
                తెలుగు
              </button>
            </div>
          </div>

          {/* Accurate Runtime Status Line + Stop Audio / Quick Reset */}
          <div className="relative z-10 flex items-center justify-between gap-2 pt-0.5">
            {healthError ? (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200 truncate">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span className="truncate">Backend unreachable</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-emerald-100 shrink-0" />
                <div className="min-w-0 truncate text-xs font-bold text-white">
                  {statusHeadline}
                  {statusSubline && (
                    <span className="hidden sm:inline font-medium text-emerald-100">
                      {' '}
                      • {statusSubline}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center gap-1.5 shrink-0">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopCurrentAudio}
                  className="px-2.5 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold flex items-center gap-1 animate-pulse cursor-pointer shadow-xs"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>{labels.speakingStop}</span>
                </button>
              )}

              {activePrescription && (
                <button
                  type="button"
                  disabled={resettingAudit}
                  onClick={() => handleResetPrescription(activePrescription.id)}
                  className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 transition"
                  aria-label="Reset Today's Doses"
                >
                  <RotateCcw className={`w-3 h-3 text-white ${resettingAudit ? 'animate-spin' : ''}`} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Scrollable Body */}
        <main className="flex-1 px-4 py-4 pb-32 space-y-4">
          {/* First-Launch DPDP Consent Bar */}
          {!dpdpConsentAccepted && (
            <div className="rounded-2xl border border-emerald-200 bg-white p-4 space-y-3 text-slate-900 shadow-sm">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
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
                  className="flex-1 min-h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold cursor-pointer transition"
                >
                  {labels.dpdpListenAgree} ({labels.dpdpListenAgreeSub})
                </button>
                <button
                  type="button"
                  onClick={() => handleAcceptDpdp({ speakFirst: false })}
                  className="min-h-12 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 px-4 py-2 text-xs font-bold cursor-pointer transition"
                >
                  {labels.dpdpOk}
                </button>
              </div>
            </div>
          )}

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

          {/* Empty State when no doctor slip is selected */}
          {!activePrescription && !loadingSamples && !samplesError && (
            <div className="rounded-3xl border-2 border-dashed border-emerald-300 bg-white p-5 shadow-sm text-center space-y-2.5 animate-card-enter">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                <Camera className="w-7 h-7 text-emerald-600" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 leading-snug">
                {String(language).startsWith('te')
                  ? 'డాక్టర్ చీటీ ఇంకా ఎంచుకోలేదు'
                  : String(language).startsWith('en')
                    ? 'No Doctor Slip Selected'
                    : 'कोई डॉक्टर पर्ची चुनी नहीं गई है'}
              </h2>
              <p className="text-sm font-medium text-slate-600 leading-relaxed max-w-[340px] mx-auto">
                {String(language).startsWith('te')
                  ? 'మీ మందుల సమయం చూడటానికి కింద డాక్టర్ చీటీ ఫోటో తీయండి లేదా వివరాలు నమోదు చేయండి.'
                  : String(language).startsWith('en')
                    ? 'Upload or take a photo of your doctor slip below, or enter medicines manually to start.'
                    : 'दवाइयों का समय देखने के लिए नीचे डॉक्टर की पर्ची की फोटो अपलोड करें या दवाइयां लिखें।'}
              </p>
              {dockHint && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950">
                  {dockHint}
                </div>
              )}
            </div>
          )}

          {activePrescription && awaitingCaregiverConfirm && !loadingSamples && (
            <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4 space-y-3 text-slate-900 shadow-sm animate-card-enter">
              <div className="flex items-start gap-3">
                <UserCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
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
                className="w-full min-h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-3 flex flex-col items-center justify-center cursor-pointer shadow-sm transition"
              >
                <span className="text-base font-bold leading-snug">
                  {labels.caregiverConfirmBtn}
                </span>
                <span className="text-xs font-medium text-emerald-100">
                  {labels.caregiverConfirmBtnSub}
                </span>
              </button>
            </div>
          )}

          {/* Prominent Next Dose Hero Card */}
          {activePrescription && !loadingSamples && (
            <NextDoseHeroCard
              prescription={activePrescription}
              language={language}
              awaitingCaregiverConfirm={awaitingCaregiverConfirm}
              loggingItemId={loggingItemId}
              onPlayAudio={handlePlayAudio}
              onLogDose={handleLogDose}
            />
          )}

          {/* Visual Daily Timeline (Morning, Lunch, Dinner) */}
          {activePrescription && !loadingSamples && (
            <DailyTimeline
              prescription={activePrescription}
              language={language}
              onSelectSlot={handleTimelineSelect}
            />
          )}

          {/* Prescription Selector & Photo Scan Section */}
          <div ref={rxSectionRef} id="rx-section">
            {loadingSamples ? (
              <div className="rounded-2xl border border-emerald-100 bg-white p-5 text-center text-sm font-semibold text-slate-600">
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
          </div>

          {activePrescription && (
            <section
              ref={medsSectionRef}
              id="all-meds-section"
              className="space-y-3.5 pt-1 animate-card-enter"
            >
              <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-600 to-emerald-500 text-white p-4 shadow-md space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-lg font-bold leading-snug truncate">
                      🏥 {activePrescription.clinic_name}
                    </div>
                    <div className="text-xs font-medium text-emerald-100 truncate">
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

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="rounded-2xl bg-white/15 border border-white/25 px-3.5 py-2 text-center">
                      <div className="text-xl font-bold leading-none text-white">
                        {pendingCount}
                      </div>
                      <div className="text-xs font-medium text-emerald-100 mt-1">
                        {labels.pendingDosesSub}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        stopCurrentAudio();
                        setActivePrescriptionId(null);
                        setSafetyAlert(null);
                      }}
                      className="min-h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer transition"
                    >
                      {String(language).startsWith('te')
                        ? 'మార్చు'
                        : String(language).startsWith('en')
                          ? 'Clear'
                          : 'बदलें'}
                    </button>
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
                  className="w-full min-h-14 rounded-2xl bg-white hover:bg-emerald-50 active:scale-[0.98] text-emerald-900 px-4 py-2.5 flex items-center justify-center gap-3 cursor-pointer shadow-sm transition"
                >
                  <Volume2 className="w-6 h-6 text-emerald-600 shrink-0" />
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

        {/* Sticky 5-Slot Curved Voice Dock (4 Distinct Actions + Center Mic) */}
        <footer className="sticky bottom-0 z-20 bg-white/95 backdrop-blur border-t border-emerald-100 px-2 pt-2 pb-2.5 shadow-[0_-6px_24px_rgba(16,185,129,0.10)]">
          <div className="grid grid-cols-5 gap-1 items-end">
            {/* 1. Verify Strip */}
            <button
              type="button"
              onClick={() => {
                warmUpSpeech();
                if (!requirePrescriptionOrPrompt()) return;
                stopCurrentAudio();
                setVoiceOpen(false);
                setCallOpen(false);
                setStripOpen(true);
              }}
              className={`min-h-15 rounded-2xl hover:bg-emerald-50 text-slate-700 px-1 py-1.5 flex flex-col items-center justify-center gap-1 cursor-pointer transition ${
                !activePrescription ? 'opacity-65' : ''
              }`}
            >
              <ScanLine className="w-5 h-5 text-emerald-600" />
              <span className="text-[11px] font-bold leading-tight text-center line-clamp-1">
                {labels.dockVerifyStrip}
              </span>
            </button>

            {/* 2. Meal Call */}
            <button
              type="button"
              onClick={() => {
                warmUpSpeech();
                if (!requirePrescriptionOrPrompt()) return;
                stopCurrentAudio();
                setVoiceOpen(false);
                setStripOpen(false);
                setCallOpen(true);
              }}
              className={`min-h-15 rounded-2xl hover:bg-emerald-50 text-slate-700 px-1 py-1.5 flex flex-col items-center justify-center gap-1 cursor-pointer transition ${
                !activePrescription ? 'opacity-65' : ''
              }`}
            >
              <PhoneCall className="w-5 h-5 text-emerald-600" />
              <span className="text-[11px] font-bold leading-tight text-center line-clamp-1">
                {labels.dockMealCall}
              </span>
            </button>

            {/* 3. Center Hero Mic: Tap to Speak */}
            <button
              type="button"
              onClick={() => {
                warmUpSpeech();
                if (!requirePrescriptionOrPrompt()) return;
                stopCurrentAudio();
                setStripOpen(false);
                setCallOpen(false);
                setVoiceOpen(true);
              }}
              className={`-mt-6 min-h-18 rounded-3xl bg-gradient-to-b from-emerald-500 to-emerald-700 hover:from-emerald-600 hover:to-emerald-800 active:scale-95 border-4 border-white text-white px-1.5 py-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer shadow-lg shadow-emerald-600/35 animate-mic-ripple transition ${
                !activePrescription ? 'opacity-80' : ''
              }`}
              aria-label={labels.dockSpeak}
            >
              <div className="flex items-center gap-1">
                <span className="w-0.5 h-2.5 bg-emerald-200 rounded-full" />
                <Mic className="w-6 h-6 text-white" />
                <span className="w-0.5 h-2.5 bg-emerald-200 rounded-full" />
              </div>
              <span className="text-[10px] font-extrabold leading-tight text-center">
                {labels.dockSpeak}
              </span>
            </button>

            {/* 4. Scan / Rx */}
            <button
              type="button"
              onClick={() => {
                rxSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="min-h-15 rounded-2xl hover:bg-emerald-50 text-slate-700 px-1 py-1.5 flex flex-col items-center justify-center gap-1 cursor-pointer transition"
            >
              <Camera className="w-5 h-5 text-emerald-600" />
              <span className="text-[11px] font-bold leading-tight text-center line-clamp-1">
                {labels.dockScanRx}
              </span>
            </button>

            {/* 5. Caregiver Log */}
            <button
              type="button"
              onClick={() => {
                if (activePrescriptionId) {
                  loadAuditForPrescription(activePrescriptionId);
                }
                setAuditOpen(true);
              }}
              className="min-h-15 rounded-2xl hover:bg-emerald-50 text-slate-700 px-1 py-1.5 flex flex-col items-center justify-center gap-1 cursor-pointer transition relative"
            >
              <div className="relative">
                <ClipboardList className="w-5 h-5 text-emerald-600" />
                {auditEvents.length > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {auditEvents.length}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-bold leading-tight text-center line-clamp-1">
                {labels.dockCaregiverLog}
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
          health={health}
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
