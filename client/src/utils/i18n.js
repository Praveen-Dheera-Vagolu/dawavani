/**
 * Safely parses SQLite UTC timestamps ("YYYY-MM-DD HH:MM:SS") or ISO strings
 * and formats them in Asia/Kolkata (IST) 12-hour format (e.g., "8:15 PM IST").
 */
export function formatISTTime(sqliteTimestamp) {
  if (!sqliteTimestamp) return '';
  let raw = String(sqliteTimestamp).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(raw)) {
    raw = `${raw.replace(' ', 'T')}Z`;
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return String(sqliteTimestamp);
  }
  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(date)
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());

  return `${formatted} IST`;
}

export const UI_LABELS = {
  'hi-IN': {
    appTitle: 'दवावाणी',
    appSubtitle: 'बुज़ुर्गों की दवाई का आसान साथी',
    demoModeTitle: 'Zero-Key Demo Mode • लोकल सुरक्षा सक्रिय',
    demoModeSub: 'ऑनलाइन की के बिना भी 100% काम करता है',
    liveModeTitle: 'Gemini AI + Sarvam Voice Active',
    liveModeSub: 'लाइव AI पर्चा स्कैन और आवाज़ सहायक सक्रिय',
    heroHeading: 'अगली खुराक (Next Dose)',
    heroAllDone: 'आज की सुरक्षित खुराक पूरी हुई',
    heroTimeMorningBefore: '7:30 AM',
    heroTimeMorningAfter: '8:30 AM',
    heroTimeLunch: '1:30 PM',
    heroTimeDinner: '8:30 PM',
    heroTimeBedtime: '9:30 PM',
    timelineTitle: 'आज का दवाई समय (Daily Timeline)',
    timelineMorning: 'सुबह',
    timelineMorningSub: 'Morning',
    timelineLunch: 'दोपहर',
    timelineLunchSub: 'Lunch',
    timelineDinner: 'रात',
    timelineDinnerSub: 'Dinner',
    dockScanRx: 'पर्चा / स्कैन',
    dockScanRxSub: 'Scan / Rx',
    dockCaregiverLog: 'ऑडिट लॉग',
    dockCaregiverLogSub: 'Caregiver Log',
    step1Title: '1. पर्चा चुनें',
    step2Title: '2. सुनें / पूछें',
    step3Title: '3. दवाई दर्ज',
    hearAllBtn: 'आज की सारी दवाइयाँ सुनें',
    hearAllSub: 'आसान शब्दों में पूरा समय और सावधानी सुनें',
    dpdpBarText: 'आपका पर्चा और जानकारी केवल आपके फोन पर सुरक्षित रहती है। नाम व पहचान छिपाई जाती है।',
    dpdpBarSub: 'DPDP Privacy: Data stays safe on this device.',
    dpdpListenAgree: 'सुनें और सहमत हों',
    dpdpListenAgreeSub: 'Listen & Agree',
    dpdpOk: 'ठीक है',
    samplesHeading: '1. अपना पर्चा चुनें या फ़ोटो लें',
    samplesSub: 'नीचे डॉक्टर के पर्चे पर टैप करें',
    uploadBtn: 'नया पर्चा स्कैन करें (फ़ोटो)',
    uploadBtnSub: 'Upload Prescription Photo',
    privacyMaskToggle: 'गोपनीयता कवच: मरीज़ का नाम छिपाएं (DPDP)',
    privacyMaskSub: 'Privacy Shield: Mask Patient Header (DPDP)',
    confirmScanBtn: 'सुरक्षित फ़ोटो स्कैन करें',
    confirmScanSub: 'Confirm & Scan Protected Image',
    caregiverConfirmTitle: 'परिवार / केयरगिवर पुष्टि आवश्यक',
    caregiverConfirmDesc: 'कृपया सभी दवाइयों और समय की जाँच करके नीचे पुष्टि करें।',
    caregiverConfirmSub: 'Caregiver Review: Verify extracted medicines before enabling dose logging.',
    caregiverConfirmBtn: 'समय सही है — सक्रिय करें',
    caregiverConfirmBtnSub: 'Confirm Schedule & Activate',
    markTaken: 'दवाई ले ली (दर्ज करें)',
    markTakenSub: 'Mark Taken',
    takenTodayAt: 'आज ले ली:',
    takenTodaySub: 'Taken Today at',
    logAgainTest: 'दोबारा दर्ज करें (डबल-डोज़ जाँच)',
    logAgainTestSub: 'Log Again (Test Double-Dose Lockout)',
    callClinic: 'क्लिनिक पर फोन करें',
    callClinicSub: 'Call Clinic',
    listen: 'सुनें',
    listenSub: 'Listen',
    speakingStop: 'बोल रहा है… रोकें',
    speakingStopSub: 'Speaking… Stop',
    auditBtn: 'ऑडिट',
    auditTitle: 'केयरगिवर ऑडिट लॉग',
    auditSub: 'Caregiver Audit & Safety Log',
    resetBtn: 'आज की खुराक और ऑडिट लॉग रीसेट करें',
    resetBtnSub: "Reset Today's Doses & Audit Log",
    doubleDoseHeader: 'रुकिए — दोहरी खुराक रोकी गई',
    doubleDoseHeaderEn: 'STOP — DOUBLE DOSE BLOCKED',
    needsVerificationTitle: 'सुरक्षा रोक — क्लिनिक से पूछें',
    needsVerificationSub: 'Automated dosing blocked due to low clarity or high-risk medication.',
    lasaTitle: 'मिलते-जुलते नाम की चेतावनी (LASA)',
    lasaSub: 'Look-Alike/Sound-Alike risk: verify blister foil strip name before taking.',
    pendingDoses: 'बाकी खुराक',
    pendingDosesSub: 'pending today',
    dockVerifyStrip: 'पत्ता जांचें',
    dockVerifyStripSub: 'Verify Strip',
    dockSpeak: 'बोलने के लिए दबाएं',
    dockSpeakSub: 'Tap to Speak',
    dockMealCall: 'भोजन कॉल',
    dockMealCallSub: 'Meal Call',
    // Phase 5 Voice Mic Panel
    voiceTitle: 'दवावाणी आवाज़ सहायक',
    voiceSub: 'Ask Naturally in Hindi, Telugu, or Hinglish',
    voiceTapMic: 'माइक दबाएं और आराम से पूछें',
    voiceTapMicSub: 'Tap Mic & Ask Naturally',
    voiceListening: 'सुन रहा हूँ… आराम से बोलिए (२.५ सेकंड रुकने की छूट)',
    voiceListeningSub: 'Listening… take your time (2.5s pause tolerance)',
    voiceDoneSpeaking: 'बोलना पूरा हुआ',
    voiceDoneSpeakingSub: 'Done Speaking',
    voiceChecking: 'आपका पर्चा जांच रहा हूँ…',
    voiceCheckingSub: 'Checking your prescription…',
    voiceBackchannel: 'हाँ अम्मा, देख रहा हूँ...',
    voiceChipsTitle: 'तुरंत जांच के सवाल (Quick-Test Voice Chips)',
    voiceInputPlaceholder: 'या अपना सवाल यहाँ लिखें…',
    voiceCaregiverLockNote: 'केयरगिवर पुष्टि बाकी है: पहले नीचे दिए शेड्यूल को कन्फर्म करें, फिर दवाई दर्ज करें।',
    // Phase 5 Strip Verifier
    stripTitle: 'दवाई का पत्ता जांचें',
    stripSub: 'Blister Strip Salt Verifier',
    stripFixturesTitle: 'डेमो पत्ता जांच (Zero-Key Quick Test)',
    stripUploadBtn: 'पत्ते की फ़ोटो चुनें',
    stripUploadSub: 'Upload Blister Strip Photo',
    stripMatchTitle: 'पत्ता सही है (STRIP MATCH)',
    stripMismatchTitle: 'सावधान — गलत दवाई का पत्ता!',
    // Phase 5 Incoming Meal Call
    callBannerTitle: 'दवावाणी रिमाइंडर कॉल',
    callBannerSub: 'DawaVani Proactive Meal-Time Call',
    callSpeakConfirm: "'हाँ' बोलकर पुष्टि करें",
    callSpeakConfirmSub: "Say 'Haan' or 'Yes' to confirm",
    callListeningConfirm: "सुन रहा हूँ… 'हाँ' बोलें",
    callTapTaken: 'हाँ, दवाई ले ली',
    callTapTakenSub: 'Mark Taken',
    callDismiss: 'कॉल काटें / बाद में',
    callDismissSub: 'Dismiss',
  },
  'te-IN': {
    appTitle: 'దవావాణి',
    appSubtitle: 'పెద్దల మందుల సులభ సహాయకుడు',
    demoModeTitle: 'Zero-Key Demo Mode • సురక్షా మోడ్ సిద్ధం',
    demoModeSub: 'ఎలాంటి కీ లేకుండానే 100% పనిచేస్తుంది',
    liveModeTitle: 'Gemini AI + Sarvam Voice Active',
    liveModeSub: 'లైవ్ AI చీటీ స్కాన్ మరియు వాయిస్ యాక్టివ్',
    heroHeading: 'తదుపరి మోతాదు (Next Dose)',
    heroAllDone: 'ఈరోజు సురక్షిత మందులు పూర్తయ్యాయి',
    heroTimeMorningBefore: '7:30 AM',
    heroTimeMorningAfter: '8:30 AM',
    heroTimeLunch: '1:30 PM',
    heroTimeDinner: '8:30 PM',
    heroTimeBedtime: '9:30 PM',
    timelineTitle: 'ఈరోజు మందుల సమయం (Daily Timeline)',
    timelineMorning: 'ఉదయం',
    timelineMorningSub: 'Morning',
    timelineLunch: 'మధ్యాహ్నం',
    timelineLunchSub: 'Lunch',
    timelineDinner: 'రాత్రి',
    timelineDinnerSub: 'Dinner',
    dockScanRx: 'చీటీ / స్కాన్',
    dockScanRxSub: 'Scan / Rx',
    dockCaregiverLog: 'ఆడిట్ లాగ్',
    dockCaregiverLogSub: 'Caregiver Log',
    step1Title: '1. చీటీ ఎంచుకోండి',
    step2Title: '2. వినండి / అడగండి',
    step3Title: '3. నమోదు చేయండి',
    hearAllBtn: 'ఈరోజు అన్ని మందులు వినండి',
    hearAllSub: 'మీ చీటీ వివరాలు సులభంగా వినండి',
    dpdpBarText: 'మీ చీటీ వివరాలు మీ ఫోన్‌లోనే సురక్షితంగా ఉంటాయి. పేరు మరియు వ్యక్తిగత వివరాలు దాచబడతాయి.',
    dpdpBarSub: 'DPDP Privacy: Data stays safe on this device.',
    dpdpListenAgree: 'విని అంగీకరించండి',
    dpdpListenAgreeSub: 'Listen & Agree',
    dpdpOk: 'సరే',
    samplesHeading: '1. మీ చీటీ ఎంచుకోండి లేదా ఫోటో తీయండి',
    samplesSub: 'క్రింద డాక్టర్ చీటీపై నొక్కండి',
    uploadBtn: 'కొత్త చీటీ ఫోటో తీయండి',
    uploadBtnSub: 'Upload Prescription Photo',
    privacyMaskToggle: 'గోప్యత కవచం: రోగి పేరు దాచండి (DPDP)',
    privacyMaskSub: 'Privacy Shield: Mask Patient Header (DPDP)',
    confirmScanBtn: 'సురక్షిత ఫోటో స్కాన్ చేయండి',
    confirmScanSub: 'Confirm & Scan Protected Image',
    caregiverConfirmTitle: 'కేర్‌గివర్ నిర్ధారణ అవసరం',
    caregiverConfirmDesc: 'దయచేసి మందులు మరియు సమయాన్ని సరిచూసి క్రింద నిర్ధారించండి.',
    caregiverConfirmSub: 'Caregiver Review: Verify extracted medicines before enabling dose logging.',
    caregiverConfirmBtn: 'సమయం సరైనది — యాక్టివేట్ చేయండి',
    caregiverConfirmBtnSub: 'Confirm Schedule & Activate',
    markTaken: 'మందు వేసుకున్నాను',
    markTakenSub: 'Mark Taken',
    takenTodayAt: 'ఈరోజు వేసుకున్నారు:',
    takenTodaySub: 'Taken Today at',
    logAgainTest: 'మళ్ళీ నమోదు చేయండి (డబుల్-డోస్ టెస్ట్)',
    logAgainTestSub: 'Log Again (Test Double-Dose Lockout)',
    callClinic: 'క్లినిక్‌కు కాల్ చేయండి',
    callClinicSub: 'Call Clinic',
    listen: 'వినండి',
    listenSub: 'Listen',
    speakingStop: 'చదువుతోంది… ఆపండి',
    speakingStopSub: 'Speaking… Stop',
    auditBtn: 'ఆడిట్',
    auditTitle: 'కేర్‌గివర్ ఆడిట్ లాగ్',
    auditSub: 'Caregiver Audit & Safety Log',
    resetBtn: 'ఈరోజు మోతాదు & ఆడిట్ లాగ్ రీసెట్ చేయండి',
    resetBtnSub: "Reset Today's Doses & Audit Log",
    doubleDoseHeader: 'ఆగండి — డబుల్ డోస్ ఆపబడింది',
    doubleDoseHeaderEn: 'STOP — DOUBLE DOSE BLOCKED',
    needsVerificationTitle: 'భద్రతా నిలుపుదల — క్లినిక్‌ని అడగండి',
    needsVerificationSub: 'Automated dosing blocked due to low clarity or high-risk medication.',
    lasaTitle: 'ఒకేలాంటి పేర్ల హెచ్చరిక (LASA)',
    lasaSub: 'Look-Alike/Sound-Alike risk: verify blister foil strip name before taking.',
    pendingDoses: 'మిగిలినవి',
    pendingDosesSub: 'pending today',
    dockVerifyStrip: 'స్ట్రిప్ తనిఖీ',
    dockVerifyStripSub: 'Verify Strip',
    dockSpeak: 'మాట్లాడటానికి నొక్కండి',
    dockSpeakSub: 'Tap to Speak',
    dockMealCall: 'భోజన కాల్',
    dockMealCallSub: 'Meal Call',
    // Phase 5 Voice Mic Panel
    voiceTitle: 'దవావాణి వాయిస్ సహాయకుడు',
    voiceSub: 'Ask Naturally in Telugu, Hindi, or Tenglish',
    voiceTapMic: 'మైక్ నొక్కి సహజంగా అడగండి',
    voiceTapMicSub: 'Tap Mic & Ask Naturally',
    voiceListening: 'వింటున్నాను… నిదానంగా చెప్పండి (2.5 సెకన్ల విరామం)',
    voiceListeningSub: 'Listening… take your time (2.5s pause tolerance)',
    voiceDoneSpeaking: 'మాట్లాడటం పూర్తయింది',
    voiceDoneSpeakingSub: 'Done Speaking',
    voiceChecking: 'మీ చీటీని తనిఖీ చేస్తున్నాను…',
    voiceCheckingSub: 'Checking your prescription…',
    voiceBackchannel: 'చూస్తున్నాను అమ్మా...',
    voiceChipsTitle: 'త్వరిత పరీక్ష ప్రశ్నలు (Quick-Test Voice Chips)',
    voiceInputPlaceholder: 'లేదా మీ ప్రశ్నను ఇక్కడ టైప్ చేయండి…',
    voiceCaregiverLockNote: 'కేర్‌గివర్ నిర్ధారణ పెండింగ్‌లో ఉంది: ముందుగా షెడ్యూల్ నిర్ధారించండి.',
    // Phase 5 Strip Verifier
    stripTitle: 'మందుల స్ట్రిప్ తనిఖీ',
    stripSub: 'Blister Strip Salt Verifier',
    stripFixturesTitle: 'డెమో స్ట్రిప్ తనిఖీ (Zero-Key Quick Test)',
    stripUploadBtn: 'స్ట్రిప్ ఫోటో ఎంచుకోండి',
    stripUploadSub: 'Upload Blister Strip Photo',
    stripMatchTitle: 'స్ట్రిప్ సరైనదే (STRIP MATCH)',
    stripMismatchTitle: 'జాగ్రత్త — తప్పు మందుల స్ట్రిప్!',
    // Phase 5 Incoming Meal Call
    callBannerTitle: 'దవావాణి రిమైండర్ కాల్',
    callBannerSub: 'DawaVani Proactive Meal-Time Call',
    callSpeakConfirm: "'అవును' అని చెప్పి నిర్ధారించండి",
    callSpeakConfirmSub: "Say 'Avunu' or 'Yes' to confirm",
    callListeningConfirm: "వింటున్నాను… 'అవును' చెప్పండి",
    callTapTaken: 'అవును, మందు వేసుకున్నాను',
    callTapTakenSub: 'Mark Taken',
    callDismiss: 'కాల్ కట్ చేయండి',
    callDismissSub: 'Dismiss',
  },
  'en-IN': {
    appTitle: 'DawaVani',
    appSubtitle: 'Senior Medication Safety Kiosk',
    demoModeTitle: 'Zero-Key Demo Mode',
    demoModeSub: 'Works 100% locally with optional live AI upgrade',
    liveModeTitle: 'Gemini AI + Sarvam Voice Active',
    liveModeSub: 'Live OCR & neural voice active',
    heroHeading: 'Next Dose',
    heroAllDone: 'All Safe Doses Completed Today',
    heroTimeMorningBefore: '7:30 AM',
    heroTimeMorningAfter: '8:30 AM',
    heroTimeLunch: '1:30 PM',
    heroTimeDinner: '8:30 PM',
    heroTimeBedtime: '9:30 PM',
    timelineTitle: 'Daily Medication Timeline',
    timelineMorning: 'Morning',
    timelineMorningSub: 'Nashta',
    timelineLunch: 'Lunch',
    timelineLunchSub: 'Dopahar',
    timelineDinner: 'Dinner',
    timelineDinnerSub: 'Raat',
    dockScanRx: 'Scan / Rx',
    dockScanRxSub: 'Slips & Photo',
    dockCaregiverLog: 'Caregiver Log',
    dockCaregiverLogSub: 'Audit & Reset',
    step1Title: '1. Pick Slip',
    step2Title: '2. Listen / Ask',
    step3Title: '3. Mark Taken',
    hearAllBtn: 'Hear Full Medicine Guide',
    hearAllSub: 'Listen to all medicines and meal timings slowly',
    dpdpBarText: 'Your prescription stays private on this device. Patient headers are masked before any scan.',
    dpdpBarSub: 'Privacy Shield: Patient name hidden locally.',
    dpdpListenAgree: 'Listen & Agree',
    dpdpListenAgreeSub: 'Speak Consent',
    dpdpOk: 'Okay',
    samplesHeading: '1. Pick or Snap Doctor Slip',
    samplesSub: 'Tap any clinic card below or take a photo',
    uploadBtn: 'Scan / Snap Prescription',
    uploadBtnSub: 'Upload Slip Photo',
    privacyMaskToggle: 'Privacy Shield: Mask Patient Header (DPDP)',
    privacyMaskSub: 'Covers patient name & phone before processing',
    confirmScanBtn: 'Scan Protected Prescription',
    confirmScanSub: 'Reads medicines or falls back to Demo Mode',
    caregiverConfirmTitle: 'Caregiver Review Required',
    caregiverConfirmDesc: 'Please verify all medicines and meal timings below before logging doses.',
    caregiverConfirmSub: 'Confirm extracted schedule to enable Mark as Taken.',
    caregiverConfirmBtn: 'Confirm Schedule & Activate',
    caregiverConfirmBtnSub: 'Enable Dose Logging',
    markTaken: 'Mark as Taken',
    markTakenSub: 'Log Today IST Dose',
    takenTodayAt: 'Taken Today at',
    takenTodaySub: 'Taken Today at',
    logAgainTest: 'Log Again (Test Double-Dose Stop)',
    logAgainTestSub: 'Tap to verify SQLite Double-Dose Alert',
    callClinic: 'Call Clinic',
    callClinicSub: 'Call Clinic',
    listen: 'Listen',
    listenSub: 'Neural Voice',
    speakingStop: 'Speaking… Stop',
    speakingStopSub: 'Stop',
    auditBtn: 'Audit',
    auditTitle: 'Caregiver Safety Audit Log',
    auditSub: 'Safety Guardrails & Dose Events',
    resetBtn: "Reset Today's Doses",
    resetBtnSub: 'Clear today IST dose logs for demo retake',
    doubleDoseHeader: 'STOP — DOUBLE DOSE BLOCKED',
    doubleDoseHeaderEn: 'Already logged for this meal window today',
    needsVerificationTitle: 'Safety Block — Call Clinic Before Taking',
    needsVerificationSub: 'Automated dosing blocked due to low clarity or high-risk medication.',
    lasaTitle: 'Look-Alike Name Warning (LASA)',
    lasaSub: 'Verify blister foil strip salt name carefully before taking.',
    pendingDoses: 'pending today',
    pendingDosesSub: 'pending today',
    dockVerifyStrip: 'Verify Strip',
    dockVerifyStripSub: 'Salt Check',
    dockSpeak: 'Tap to Speak',
    dockSpeakSub: 'Ask in Hindi / Telugu / English',
    dockMealCall: 'Meal Call',
    dockMealCallSub: 'Reminder Demo',
    voiceTitle: 'DawaVani Voice Assistant',
    voiceSub: 'Ask in Hindi, Telugu, Hinglish, or Indian English',
    voiceTapMic: 'Tap Mic & Ask Naturally',
    voiceTapMicSub: '2.5s pause tolerance for elderly speakers',
    voiceListening: 'Listening… take your time (2.5s pause tolerance)',
    voiceListeningSub: 'Speak slowly and naturally',
    voiceDoneSpeaking: 'Done Speaking',
    voiceDoneSpeakingSub: 'Submit Query',
    voiceChecking: 'Checking your prescription…',
    voiceCheckingSub: 'Running deterministic safety gates',
    voiceBackchannel: 'One moment, checking your prescription...',
    voiceChipsTitle: 'Quick-Test Voice Chips (No Mic Needed)',
    voiceInputPlaceholder: 'Or type your question here…',
    voiceCaregiverLockNote: 'Caregiver confirmation pending: confirm schedule below before logging.',
    stripTitle: 'Blister Strip Verifier',
    stripSub: 'Verify Tablet Foil Salt',
    stripFixturesTitle: 'Quick-Test Strip Presets',
    stripUploadBtn: 'Upload Blister Strip Photo',
    stripUploadSub: 'Scan Strip Photo',
    stripMatchTitle: 'STRIP VERIFIED — MATCHES RX',
    stripMismatchTitle: 'ALERT — WRONG MEDICINE STRIP!',
    callBannerTitle: 'DawaVani Meal Reminder Call',
    callBannerSub: 'Proactive Meal-Time Check-In',
    callSpeakConfirm: "Say 'Yes' or 'Haan' to confirm",
    callSpeakConfirmSub: 'Voice Confirmation',
    callListeningConfirm: "Listening… say 'Yes'",
    callTapTaken: 'Yes, Mark Taken',
    callTapTakenSub: 'Log Dose Now',
    callDismiss: 'Dismiss',
    callDismissSub: 'Close',
  },
};

export const MEAL_WINDOWS = {
  BEFORE_NASHTA: {
    label_hi: 'सुबह नाश्ते से ३० मिनट पहले',
    label_te: 'పొద్దున టిఫిన్ కు 30 నిమిషాల ముందు',
    label_en: 'Before Morning Nashta',
    icon: 'Sunrise',
    bg: 'bg-emerald-50/70 border-emerald-200 text-slate-900',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  AFTER_NASHTA: {
    label_hi: 'सुबह नाश्ते के तुरंत बाद',
    label_te: 'పొద్దున టిఫిన్ చేసిన వెంటనే',
    label_en: 'After Morning Nashta',
    icon: 'Coffee',
    bg: 'bg-emerald-50/70 border-emerald-200 text-slate-900',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  BEFORE_DOPAHAR: {
    label_hi: 'दोपहर के खाने से पहले',
    label_te: 'మధ్యాహ్నం భోజనానికి ముందు',
    label_en: 'Before Lunch',
    icon: 'Sun',
    bg: 'bg-emerald-50/70 border-emerald-200 text-slate-900',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  AFTER_DOPAHAR: {
    label_hi: 'दोपहर के खाने के बाद',
    label_te: 'మధ్యాహ్నం భోజనం తర్వాత',
    label_en: 'After Lunch (Dopahar)',
    icon: 'Sun',
    bg: 'bg-emerald-50/70 border-emerald-200 text-slate-900',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  BEFORE_RAAT: {
    label_hi: 'रात के खाने से पहले',
    label_te: 'రాత్రి భోజనానికి ముందు',
    label_en: 'Before Dinner (Raat)',
    icon: 'Moon',
    bg: 'bg-emerald-50/70 border-emerald-200 text-slate-900',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  AFTER_RAAT: {
    label_hi: 'रात के खाने के बाद',
    label_te: 'రాత్రి భోజనం తర్వాత',
    label_en: 'After Dinner (Raat)',
    icon: 'Moon',
    bg: 'bg-emerald-50/70 border-emerald-200 text-slate-900',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  BEDTIME: {
    label_hi: 'रात को सोने से पहले',
    label_te: 'రాత్రి పడుకునే ముందు',
    label_en: 'At Bedtime',
    icon: 'BedDouble',
    bg: 'bg-emerald-50/70 border-emerald-200 text-slate-900',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  UNRESOLVED: {
    label_hi: 'क्लिनिक से पुष्टि ज़रूरी',
    label_te: 'క్లినిక్ నిర్ధారణ అవసరం',
    label_en: 'Needs Clinic Verification',
    icon: 'AlertTriangle',
    bg: 'bg-rose-50 border-rose-200 text-rose-950',
    badge: 'bg-rose-100 text-rose-700',
  },
};

export const STATUS_LABELS = {
  VERIFIED: {
    label_hi: 'सत्यापित',
    label_te: 'ధృవీకరించబడింది',
    label_en: 'VERIFIED',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  LASA_WARNING: {
    label_hi: 'नाम जांच चेतावनी',
    label_te: 'పేరు జాగ్రత్త',
    label_en: 'LASA WARNING',
    classes: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  NEEDS_VERIFICATION: {
    label_hi: 'क्लिनिक पुष्टि ज़रूरी',
    label_te: 'క్లినిక్ కాల్ అవసరం',
    label_en: 'NEEDS VERIFICATION',
    classes: 'bg-rose-50 text-rose-900 border-rose-300',
  },
};

export const TIMING_SOURCE_LABELS = {
  PRESCRIPTION: {
    label_hi: 'पर्चे से दर्ज',
    label_te: 'చీటీ నుండి',
    label_en: 'From Prescription',
    classes: 'bg-white text-emerald-700 border-emerald-200',
  },
  PHARMACOLOGY_FALLBACK: {
    label_hi: 'चिकित्सा नियम से भरा गया',
    label_te: 'క్లినికల్ నియమం ద్వారా',
    label_en: 'Auto-Filled via Clinical Rule',
    classes: 'bg-white text-emerald-700 border-emerald-200',
  },
  BLOCKED: {
    label_hi: 'रोका गया',
    label_te: 'నిలిపివేయబడింది',
    label_en: 'Blocked',
    classes: 'bg-white text-rose-700 border-rose-200',
  },
};

export function getLangKey(language = 'hi-IN') {
  const lower = String(language || 'hi-IN').toLowerCase();
  if (lower.startsWith('te')) return 'te';
  if (lower.startsWith('en')) return 'en';
  return 'hi';
}

export function getLabels(language) {
  return UI_LABELS[language] || UI_LABELS['hi-IN'];
}

/**
 * Returns 4 prescription-aware Quick-Test Voice Chips tailored to the active prescription.
 */
export function getQuickVoiceChips(activePrescription, language = 'hi-IN') {
  const langKey = getLangKey(language);
  const sampleKey = activePrescription?.sample_key;

  if (sampleKey === 'sample_janya_opd') {
    return [
      {
        id: 'janya-food',
        label:
          langKey === 'te'
            ? 'ఈ పసుపు మాత్ర ఖాళీ కడుపుతో వేసుకోవాలా?'
            : langKey === 'en'
              ? 'Should I take this yellow capsule on an empty stomach?'
              : 'यह पीली गोली खाली पेट लेनी है या खाना खाके?',
        englishHint: 'Missing-Timing Rule -> Tab Pan-D (Before Nashta)',
        transcript:
          langKey === 'te'
            ? 'ఈ పసుపు మాత్ర ఖాళీ కడుపుతో వేసుకోవాలా?'
            : langKey === 'en'
              ? 'Should I take Pan-D on an empty stomach?'
              : 'यह पीली गोली खाली पेट लेनी है या खाना खाके?',
      },
      {
        id: 'janya-log',
        label:
          langKey === 'te'
            ? 'మధ్యాహ్నం జ్వరం మాత్ర వేసుకున్నాను'
            : langKey === 'en'
              ? 'I took my afternoon fever tablet'
              : 'मैंने दोपहर की बुखार वाली गोली ले ली',
        englishHint: 'Voice Log Dose -> Tab Ibuprofen',
        transcript:
          langKey === 'te'
            ? 'మధ్యాహ్నం జ్వరం మాత్ర వేసుకున్నాను'
            : langKey === 'en'
              ? 'I have taken my fever tablet'
              : 'मैंने दोपहर की बुखार वाली गोली ले ली',
      },
      {
        id: 'janya-double',
        label:
          langKey === 'te'
            ? 'జ్వరం మాత్ర మళ్ళీ వేసుకోవాలా?'
            : langKey === 'en'
              ? 'Can I take the fever tablet again?'
              : 'बुखार वाली गोली दोबारा ले लूँ?',
        englishHint: 'Double-Dose Check -> Tab Ibuprofen',
        transcript:
          langKey === 'te'
            ? 'జ్వరం మాత్ర మళ్ళీ వేసుకోవాలా?'
            : langKey === 'en'
              ? 'Can I take Ibuprofen again?'
              : 'बुखार वाली गोली दोबारा ले लूँ?',
      },
      {
        id: 'janya-noise',
        label:
          langKey === 'te'
            ? 'శబ్దం / స్పష్టంగా లేని పరీక్ష'
            : langKey === 'en'
              ? 'Test Noisy Room Retry'
              : 'शोर वाला कमरा (दोबारा सुनें)',
        englishHint: 'Simulate Noisy Room Retry',
        transcript: '',
      },
    ];
  }

  if (sampleKey === 'sample_apollo_chronic') {
    return [
      {
        id: 'apollo-timing',
        label:
          langKey === 'te'
            ? 'ఉదయం షుగర్ తెల్ల మాత్ర ఎప్పుడు వేసుకోవాలి?'
            : langKey === 'en'
              ? 'When should I take my morning sugar tablet?'
              : 'सुबह की शुगर की सफेद गोली कब लेनी है?',
        englishHint: 'Morning Timing -> Tab Glycomet',
        transcript:
          langKey === 'te'
            ? 'ఉదయం షుగర్ తెల్ల మాత్ర ఎప్పుడు వేసుకోవాలి?'
            : langKey === 'en'
              ? 'When should I take Glycomet?'
              : 'सुबह की शुगर की सफेद गोली कब लेनी है?',
      },
      {
        id: 'apollo-log',
        label:
          langKey === 'te'
            ? 'పొద్దున షుగర్ మాత్ర వేసుకున్నాను'
            : langKey === 'en'
              ? 'I took my morning sugar tablet'
              : 'मैंने सुबह की शुगर की गोली ले ली',
        englishHint: 'Log Dose -> Tab Glycomet',
        transcript:
          langKey === 'te'
            ? 'పొద్దున షుగర్ మాత్ర వేసుకున్నాను'
            : langKey === 'en'
              ? 'I took Glycomet today'
              : 'मैंने सुबह की शुगर की गोली ले ली',
      },
      {
        id: 'apollo-double',
        label:
          langKey === 'te'
            ? 'పొద్దున షుగర్ మాత్ర మళ్ళీ వేసుకోవాలా?'
            : langKey === 'en'
              ? 'Did I already take my sugar tablet? Can I take it again?'
              : 'सुबह की शुगर गोली दोबारा ले लूँ?',
        englishHint: 'Double-Dose STOP Alert -> Tab Glycomet',
        transcript:
          langKey === 'te'
            ? 'పొద్దున షుగర్ మాత్ర మళ్ళీ వేసుకోవాలా?'
            : langKey === 'en'
              ? 'Can I take Glycomet again?'
              : 'सुबह की शुगर गोली दोबारा ले लूँ?',
      },
      {
        id: 'apollo-pred',
        label:
          langKey === 'te'
            ? 'ఈ వాపు మాత్ర (Prednisolone) ఎప్పుడు వేసుకోవాలి?'
            : langKey === 'en'
              ? 'When should I take Prednisolone?'
              : 'यह सूजन वाली गोली (Prednisolone) कब लेनी है?',
        englishHint: 'Low Clarity Block -> Call Clinic (+91-40-23456789)',
        transcript:
          langKey === 'te'
            ? 'ఈ వాపు మాత్ర (Prednisolone) ఎప్పుడు వేసుకోవాలి?'
            : langKey === 'en'
              ? 'When should I take Prednisolone?'
              : 'यह सूजन वाली गोली (Prednisolone) कब लेनी है?',
      },
    ];
  }

  const firstBrand =
    activePrescription?.regimen_items?.[0]?.brand_name ||
    (langKey === 'te' ? 'ఈ మాత్ర' : langKey === 'en' ? 'this tablet' : 'यह गोली');

  return [
    {
      id: 'custom-timing',
      label:
        langKey === 'te'
          ? `${firstBrand} ఎప్పుడు వేసుకోవాలి?`
          : langKey === 'en'
            ? `When should I take ${firstBrand}?`
            : `${firstBrand} कब लेनी है?`,
      englishHint: `Ask Timing -> ${firstBrand}`,
      transcript:
        langKey === 'te'
          ? `${firstBrand} ఎప్పుడు వేసుకోవాలి?`
          : langKey === 'en'
            ? `When should I take ${firstBrand}?`
            : `${firstBrand} कब लेनी है?`,
    },
    {
      id: 'custom-food',
      label:
        langKey === 'te'
          ? `${firstBrand} ఖాళీ కడుపుతో వేసుకోవాలా?`
          : langKey === 'en'
            ? `Should I take ${firstBrand} before food?`
            : `${firstBrand} खाली पेट लेनी है?`,
      englishHint: `Ask Food -> ${firstBrand}`,
      transcript:
        langKey === 'te'
          ? `${firstBrand} ఖాళీ కడుపుతో వేసుకోవాలా?`
          : langKey === 'en'
            ? `Should I take ${firstBrand} before food?`
            : `${firstBrand} खाली पेट लेनी है?`,
    },
    {
      id: 'custom-log',
      label:
        langKey === 'te'
          ? `నేను ${firstBrand} వేసుకున్నాను`
          : langKey === 'en'
            ? `I took ${firstBrand}`
            : `मैंने ${firstBrand} ले ली`,
      englishHint: `Log Dose -> ${firstBrand}`,
      transcript:
        langKey === 'te'
          ? `నేను ${firstBrand} వేసుకున్నాను`
          : langKey === 'en'
            ? `I took ${firstBrand}`
            : `मैंने ${firstBrand} ले ली`,
    },
    {
      id: 'custom-double',
      label:
        langKey === 'te'
          ? `${firstBrand} మళ్ళీ వేసుకోవాలా?`
          : langKey === 'en'
            ? `Can I take ${firstBrand} again?`
            : `${firstBrand} दोबारा ले लूँ?`,
      englishHint: `Double-Dose Check -> ${firstBrand}`,
      transcript:
        langKey === 'te'
          ? `${firstBrand} మళ్ళీ వేసుకోవాలా?`
          : langKey === 'en'
            ? `Can I take ${firstBrand} again?`
            : `${firstBrand} दोबारा ले लूँ?`,
    },
  ];
}

/**
 * Builds native Hindi (hi-IN), Telugu (te-IN), or Indian English (en-IN) speech text
 * for a MedicineCard.
 */
export function buildNativeCardSpeech(item, language = 'hi-IN', clinicPhone = '') {
  const langKey = getLangKey(language);
  const brand =
    item?.brand_name ||
    (langKey === 'te' ? 'మీ మందు' : langKey === 'en' ? 'your medicine' : 'आपकी दवाई');
  const phone =
    clinicPhone ||
    (langKey === 'te' ? 'మీ క్లినిక్' : langKey === 'en' ? 'your clinic' : 'अपने क्लिनिक');

  if (item?.status === 'NEEDS_VERIFICATION') {
    if (langKey === 'te') {
      return `జాగ్రత్త! ${brand} సరైన మోతాదు చీటీలో స్పష్టంగా లేదు. సొంతంగా వేసుకోకండి. దయచేసి ముందుగా ${phone} కు కాల్ చేసి అడగండి.`;
    }
    if (langKey === 'en') {
      return `Warning! Dosage for ${brand} is unclear on the slip. Do not guess. Please call ${phone} before taking it.`;
    }
    return `सावधान! ${brand} की सही खुराक पर्चे पर साफ नहीं है। अपने मन से न लें। कृपया पहले ${phone} पर फोन करके पूछें।`;
  }

  const meal = MEAL_WINDOWS[item?.meal_window] || MEAL_WINDOWS.UNRESOLVED;
  const mealPhrase =
    langKey === 'te' ? meal.label_te : langKey === 'en' ? meal.label_en : meal.label_hi;

  let warningTip = '';
  const saltLower = String(item?.salt_name || '').toLowerCase();
  const warningLower = String(item?.food_warning || '').toLowerCase();

  if (
    saltLower.includes('levothyroxine') ||
    saltLower.includes('ciprofloxacin') ||
    saltLower.includes('doxycycline') ||
    saltLower.includes('ferrous') ||
    warningLower.includes('milk') ||
    warningLower.includes('dairy')
  ) {
    warningTip =
      langKey === 'te'
        ? ' దీనిని పాలు, పసుపు పాలు లేదా టీ తో కలిపి వేసుకోకండి.'
        : langKey === 'en'
          ? ' Avoid milk, turmeric milk, or tea within 2 hours.'
          : ' इसे दूध, हल्दी दूध या चाय के साथ न लें।';
  } else if (item?.meal_window === 'BEFORE_NASHTA') {
    warningTip =
      langKey === 'te'
        ? ' ఖాళీ కడుపుతో మంచి నీళ్ళతో వేసుకుని, అరగంట తర్వాతే టిఫిన్ చేయండి.'
        : langKey === 'en'
          ? ' Take on an empty stomach with water and wait 30 minutes before breakfast.'
          : ' खाली पेट सादे पानी से लें और ३० मिनट बाद नाश्ता करें।';
  } else if (
    item?.meal_window === 'AFTER_DOPAHAR' ||
    item?.meal_window === 'AFTER_NASHTA' ||
    warningLower.includes('empty stomach')
  ) {
    warningTip =
      langKey === 'te'
        ? ' ఖాళీ కడుపుతో అస్సలు వేసుకోకండి, ఆహారం తర్వాత మాత్రమే వేసుకోండి.'
        : langKey === 'en'
          ? ' Never take on an empty stomach; always take right after food.'
          : ' खाली पेट बिल्कुल न लें, हमेशा कुछ खाने के बाद ही लें।';
  }

  const lasaTip =
    item?.status === 'LASA_WARNING'
      ? langKey === 'te'
        ? ' వేసుకునే ముందు స్ట్రిప్ మీద మందు పేరు జాగ్రత్తగా చూసుకోండి.'
        : langKey === 'en'
          ? ' Check the blister foil name carefully before taking.'
          : ' लेने से पहले पत्ते पर दवाई का नाम ध्यान से जांच लें।'
      : '';

  if (langKey === 'te') {
    return `${brand} ను ${mealPhrase} నీళ్ళతో వేసుకోవాలి.${warningTip}${lasaTip}`;
  }
  if (langKey === 'en') {
    return `Take ${brand} ${mealPhrase.toLowerCase()} with water.${warningTip}${lasaTip}`;
  }
  return `${brand} को ${mealPhrase} पानी के साथ लेना है।${warningTip}${lasaTip}`;
}

export function buildConsentSpeech(language = 'hi-IN') {
  const langKey = getLangKey(language);
  if (langKey === 'te') {
    return 'మీ మందుల చీటీ మరియు ఆరోగ్య వివరాలు మీ ఫోన్‌లోనే సురక్షితంగా ఉంటాయి. మీరు కొనసాగడానికి అంగీకరిస్తున్నారు.';
  }
  if (langKey === 'en') {
    return 'Your prescription stays private on this device with patient headers masked. Tap okay to continue.';
  }
  return 'आपका पर्चा और जानकारी केवल आपके फोन पर सुरक्षित रहती है। गोपनीयता के लिए मरीज़ का नाम छिपाया जाता है।';
}

/**
 * Builds greeting for Proactive Meal-Time Call Simulator in hi-IN / te-IN / en-IN.
 */
export function buildMealCallGreeting(item, language = 'hi-IN') {
  const langKey = getLangKey(language);

  if (!item) {
    if (langKey === 'te') {
      return 'నమస్కారం అమ్మా! ఈ రోజు మీ అన్ని సురక్షిత మందులు ఇప్పటికే నమోదు చేయబడ్డాయి.';
    }
    if (langKey === 'en') {
      return 'Namaste! All your safe medicines for today have already been logged.';
    }
    return 'नमस्ते अम्मा! आज की आपकी सभी सुरक्षित दवाइयाँ पहले ही दर्ज हो चुकी हैं।';
  }

  const meal = MEAL_WINDOWS[item.meal_window] || MEAL_WINDOWS.AFTER_NASHTA;
  const mealPhrase =
    langKey === 'te' ? meal.label_te : langKey === 'en' ? meal.label_en : meal.label_hi;

  if (langKey === 'te') {
    return `నమస్కారం అమ్మా! ఇప్పుడు ${mealPhrase} ${item.brand_name} వేసుకునే సమయం అయింది. వేసుకున్న తర్వాత 'అవును' అని చెప్పండి లేదా ఆకుపచ్చ బటన్ నొక్కండి.`;
  }
  if (langKey === 'en') {
    return `Namaste! It is time for ${item.brand_name} (${mealPhrase}). Please say Yes or tap Mark Taken after taking it.`;
  }
  return `नमस्ते अम्मा! अब ${mealPhrase} आपकी ${item.brand_name} लेने का समय हो गया है। लेने के बाद 'हाँ' बोलिए या हरा बटन दबाइए।`;
}

/**
 * Builds a complete slow, warm audio guide for every medicine on the active slip.
 */
export function buildFullPrescriptionSpeech(prescription, language = 'hi-IN') {
  const items = prescription?.regimen_items || [];
  if (items.length === 0) return '';
  return items
    .map((item) => buildNativeCardSpeech(item, language, prescription.clinic_phone))
    .join(' ');
}
