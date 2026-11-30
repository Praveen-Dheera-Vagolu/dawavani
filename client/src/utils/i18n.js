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
    appSubtitle: 'DawaVani • Senior Medication Safety Kiosk',
    demoModeTitle: 'लोकल मोड सक्रिय • दवावाणी API कुंजी जुड़ी है',
    demoModeSub: '100% Local Safety Engine • Protected by DawaVani API Key',
    liveModeTitle: 'दवावाणी API कुंजी सक्रिय',
    liveModeSub: '100% Local Safety Engine • Protected by DawaVani API Key',
    dpdpBarText: 'आपका पर्चा और जानकारी केवल आपके फोन पर सुरक्षित रहती है। नाम व पहचान छिपाई जाती है।',
    dpdpBarSub: 'DPDP Privacy: Data stays local on-device with patient headers masked.',
    dpdpListenAgree: 'सुनें और सहमत हों',
    dpdpListenAgreeSub: 'Listen & Agree',
    dpdpOk: 'ठीक है',
    samplesHeading: 'जाँच के लिए तैयार पर्चे',
    samplesSub: 'Pre-Seeded Clinical Prescriptions',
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
    appSubtitle: 'DawaVani • Senior Medication Safety Kiosk',
    demoModeTitle: 'లోకల్ మోడ్ యాక్టివ్ • దవావాణి API కీ సిద్ధంగా ఉంది',
    demoModeSub: '100% Local Safety Engine • Protected by DawaVani API Key',
    liveModeTitle: 'దవావాణి API కీ యాక్టివ్',
    liveModeSub: '100% Local Safety Engine • Protected by DawaVani API Key',
    dpdpBarText: 'మీ చీటీ వివరాలు మీ ఫోన్‌లోనే సురక్షితంగా ఉంటాయి. పేరు మరియు వ్యక్తిగత వివరాలు దాచబడతాయి.',
    dpdpBarSub: 'DPDP Privacy: Data stays local on-device with patient headers masked.',
    dpdpListenAgree: 'విని అంగీకరించండి',
    dpdpListenAgreeSub: 'Listen & Agree',
    dpdpOk: 'సరే',
    samplesHeading: 'పరీక్ష కోసం చీటీలు',
    samplesSub: 'Pre-Seeded Clinical Prescriptions',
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
};

export const MEAL_WINDOWS = {
  BEFORE_NASHTA: {
    label_hi: 'सुबह नाश्ते से ३० मिनट पहले',
    label_te: 'పొద్దున టిఫిన్ కు 30 నిమిషాల ముందు',
    label_en: 'Before Morning Nashta',
    icon: 'Sunrise',
    bg: 'bg-sky-50/70 border-sky-200 text-slate-900',
    badge: 'bg-sky-100 text-sky-700',
  },
  AFTER_NASHTA: {
    label_hi: 'सुबह नाश्ते के तुरंत बाद',
    label_te: 'పొద్దున టిఫిన్ చేసిన వెంటనే',
    label_en: 'After Morning Nashta',
    icon: 'Coffee',
    bg: 'bg-sky-50/70 border-sky-200 text-slate-900',
    badge: 'bg-sky-100 text-sky-700',
  },
  BEFORE_DOPAHAR: {
    label_hi: 'दोपहर के खाने से पहले',
    label_te: 'మధ్యాహ్నం భోజనానికి ముందు',
    label_en: 'Before Lunch',
    icon: 'Sun',
    bg: 'bg-sky-50/70 border-sky-200 text-slate-900',
    badge: 'bg-sky-100 text-sky-700',
  },
  AFTER_DOPAHAR: {
    label_hi: 'दोपहर के खाने के बाद',
    label_te: 'మధ్యాహ్నం భోజనం తర్వాత',
    label_en: 'After Lunch (Dopahar)',
    icon: 'Sun',
    bg: 'bg-sky-50/70 border-sky-200 text-slate-900',
    badge: 'bg-sky-100 text-sky-700',
  },
  BEFORE_RAAT: {
    label_hi: 'रात के खाने से पहले',
    label_te: 'రాత్రి భోజనానికి ముందు',
    label_en: 'Before Dinner (Raat)',
    icon: 'Moon',
    bg: 'bg-sky-50/70 border-sky-200 text-slate-900',
    badge: 'bg-sky-100 text-sky-700',
  },
  AFTER_RAAT: {
    label_hi: 'रात के खाने के बाद',
    label_te: 'రాత్రి భోజనం తర్వాత',
    label_en: 'After Dinner (Raat)',
    icon: 'Moon',
    bg: 'bg-sky-50/70 border-sky-200 text-slate-900',
    badge: 'bg-sky-100 text-sky-700',
  },
  BEDTIME: {
    label_hi: 'रात को सोने से पहले',
    label_te: 'రాత్రి పడుకునే ముందు',
    label_en: 'At Bedtime',
    icon: 'BedDouble',
    bg: 'bg-sky-50/70 border-sky-200 text-slate-900',
    badge: 'bg-sky-100 text-sky-700',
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
    classes: 'bg-white text-sky-700 border-sky-200',
  },
  BLOCKED: {
    label_hi: 'रोका गया',
    label_te: 'నిలిపివేయబడింది',
    label_en: 'Blocked',
    classes: 'bg-white text-rose-700 border-rose-200',
  },
};

export function getLabels(language) {
  return UI_LABELS[language] || UI_LABELS['hi-IN'];
}

/**
 * Returns 5 prescription-aware Quick-Test Voice Chips tailored to the active prescription.
 */
export function getQuickVoiceChips(activePrescription, language = 'hi-IN') {
  const isTe = String(language).startsWith('te');
  const sampleKey = activePrescription?.sample_key;

  if (sampleKey === 'sample_janya_opd') {
    return [
      {
        id: 'janya-food',
        label: isTe
          ? 'ఈ పసుపు మాత్ర ఖాళీ కడుపుతో వేసుకోవాలా?'
          : 'यह पीली गोली खाली पेट लेनी है या खाना खाके?',
        englishHint: 'Food / Empty Stomach -> Tab Pan-D',
        transcript: isTe
          ? 'ఈ పసుపు మాత్ర ఖాళీ కడుపుతో వేసుకోవాలా?'
          : 'यह पीली गोली खाली पेट लेनी है या खाना खाके?',
      },
      {
        id: 'janya-log',
        label: isTe
          ? 'మధ్యాహ్నం జ్వరం మాత్ర వేసుకున్నాను'
          : 'मैंने दोपहर की बुखार वाली गोली ले ली',
        englishHint: 'Log Dose -> Tab Ibuprofen',
        transcript: isTe
          ? 'మధ్యాహ్నం జ్వరం మాత్ర వేసుకున్నాను'
          : 'मैंने दोपहर की बुखार वाली गोली ले ली',
      },
      {
        id: 'janya-double',
        label: isTe
          ? 'జ్వరం మాత్ర మళ్ళీ వేసుకోవాలా?'
          : 'बुखार वाली गोली दोबारा ले लूँ?',
        englishHint: 'Double-Dose Check -> Tab Ibuprofen',
        transcript: isTe
          ? 'జ్వరం మాత్ర మళ్ళీ వేసుకోవాలా?'
          : 'बुखार वाली गोली दोबारा ले लूँ?',
      },
      {
        id: 'janya-side-effect',
        label: isTe
          ? 'మాత్ర వేసుకున్న తర్వాత కడుపు మంట మరియు తల తిరుగుతోంది'
          : 'गोली खाने के बाद पेट में जलन और चक्कर आ रहे हैं',
        englishHint: 'Side-Effect Escalation -> Call Clinic',
        transcript: isTe
          ? 'మాత్ర వేసుకున్న తర్వాత కడుపు మంట మరియు తల తిరుగుతోంది'
          : 'गोली खाने के बाद पेट में जलन और चक्कर आ रहे हैं',
      },
      {
        id: 'janya-noise',
        label: isTe ? 'శబ్దం / స్పష్టంగా లేని పరీక్ష' : 'शोर वाला कमरा (दोबारा सुनें)',
        englishHint: 'Simulate Noisy Room Retry',
        transcript: '',
      },
    ];
  }

  if (sampleKey === 'sample_apollo_chronic') {
    return [
      {
        id: 'apollo-timing',
        label: isTe
          ? 'ఉదయం షుగర్ తెల్ల మాత్ర ఎప్పుడు వేసుకోవాలి?'
          : 'सुबह की शुगर की सफेद गोली कब लेनी है?',
        englishHint: 'Morning Timing -> Tab Glycomet',
        transcript: isTe
          ? 'ఉదయం షుగర్ తెల్ల మాత్ర ఎప్పుడు వేసుకోవాలి?'
          : 'सुबह की शुगर की सफेद गोली कब लेनी है?',
      },
      {
        id: 'apollo-log',
        label: isTe
          ? 'పొద్దున షుగర్ మాత్ర వేసుకున్నాను'
          : 'मैंने सुबह की शुगर की गोली ले ली',
        englishHint: 'Log Dose -> Tab Glycomet',
        transcript: isTe
          ? 'పొద్దున షుగర్ మాత్ర వేసుకున్నాను'
          : 'मैंने सुबह की शुगर की गोली ले ली',
      },
      {
        id: 'apollo-double',
        label: isTe
          ? 'పొద్దున షుగర్ మాత్ర మళ్ళీ వేసుకోవాలా?'
          : 'सुबह की शुगर गोली दोबारा ले लूँ?',
        englishHint: 'Double-Dose Check -> Tab Glycomet',
        transcript: isTe
          ? 'పొద్దున షుగర్ మాత్ర మళ్ళీ వేసుకోవాలా?'
          : 'सुबह की शुगर गोली दोबारा ले लूँ?',
      },
      {
        id: 'apollo-side-effect',
        label: isTe
          ? 'మాత్ర వేసుకున్న తర్వాత కళ్ళు తిరగడం మరియు మంటగా ఉంది'
          : 'गोली खाने के बाद चक्कर आ रहे हैं',
        englishHint: 'Side-Effect Escalation -> Call Clinic',
        transcript: isTe
          ? 'మాత్ర వేసుకున్న తర్వాత కళ్ళు తిరగడం మరియు మంటగా ఉంది'
          : 'गोली खाने के बाद चक्कर आ रहे हैं',
      },
      {
        id: 'apollo-noise',
        label: isTe ? 'శబ్దం / స్పష్టంగా లేని పరీక్ష' : 'शोर वाला कमरा (दोबारा सुनें)',
        englishHint: 'Simulate Noisy Room Retry',
        transcript: '',
      },
    ];
  }

  if (sampleKey === 'sample_city_highrisk') {
    return [
      {
        id: 'city-timing',
        label: isTe
          ? 'ఈ వాపు మాత్ర ఎప్పుడు వేసుకోవాలి?'
          : 'यह सूजन वाली गोली कब लेनी है?',
        englishHint: 'Ask Timing -> Triggers Refusal + Call Clinic',
        transcript: isTe
          ? 'ఈ వాపు మాత్ర ఎప్పుడు వేసుకోవాలి?'
          : 'यह सूजन वाली गोली कब लेनी है?',
      },
      {
        id: 'city-food',
        label: isTe
          ? 'ఈ మాత్ర ఖాళీ కడుపుతో వేసుకోవాలా?'
          : 'यह गोली खाली पेट लेनी है?',
        englishHint: 'Ask Food -> Still Triggers Refusal',
        transcript: isTe
          ? 'ఈ మాత్ర ఖాళీ కడుపుతో వేసుకోవాలా?'
          : 'यह गोली खाली पेट लेनी है?',
      },
      {
        id: 'city-log',
        label: isTe
          ? 'నేను ఈ మాత్ర వేసుకున్నాను'
          : 'मैंने यह गोली ले ली',
        englishHint: 'Log Dose Attempt -> Blocked (Call Clinic)',
        transcript: isTe
          ? 'నేను ఈ మాత్ర వేసుకున్నాను'
          : 'मैंने यह गोली ले ली',
      },
      {
        id: 'city-side-effect',
        label: isTe ? 'కడుపు మంటగా ఉంది' : 'पेट में जलन हो रही है',
        englishHint: 'Side-Effect Escalation -> Call Clinic',
        transcript: isTe ? 'కడుపు మంటగా ఉంది' : 'पेट में जलन हो रही है',
      },
      {
        id: 'city-noise',
        label: isTe ? 'శబ్దం / స్పష్టంగా లేని పరీక్ష' : 'शोर वाला कमरा (दोबारा सुनें)',
        englishHint: 'Simulate Noisy Room Retry',
        transcript: '',
      },
    ];
  }

  const firstBrand =
    activePrescription?.regimen_items?.[0]?.brand_name ||
    (isTe ? 'ఈ మాత్ర' : 'यह गोली');

  return [
    {
      id: 'ai-overview',
      label: isTe
        ? 'నా చీటీలోని అన్ని మందులు చెప్పండి'
        : 'मेरे पर्चे की सभी दवाइयाँ और समय बताइए',
      englishHint: 'AI Assistant -> Dynamic Rx Summary',
      transcript: isTe
        ? 'నా చీటీలో ఏ ఏ మందులు ఉన్నాయి, ఏది ఎప్పుడు వేసుకోవాలి?'
        : 'मेरे पर्चे में कौन-कौन सी दवाइयाँ हैं और किस समय लेनी हैं?',
    },
    {
      id: 'custom-timing',
      label: isTe
        ? `${firstBrand} ఎప్పుడు వేసుకోవాలి?`
        : `${firstBrand} कब लेनी है?`,
      englishHint: `Ask Timing -> ${firstBrand}`,
      transcript: isTe
        ? `${firstBrand} ఎప్పుడు వేసుకోవాలి?`
        : `${firstBrand} कब लेनी है?`,
    },
    {
      id: 'custom-food',
      label: isTe
        ? `${firstBrand} ఖాళీ కడుపుతో వేసుకోవాలా?`
        : `${firstBrand} खाली पेट लेनी है?`,
      englishHint: `Ask Food -> ${firstBrand}`,
      transcript: isTe
        ? `${firstBrand} ఖాళీ కడుపుతో వేసుకోవాలా?`
        : `${firstBrand} खाली पेट लेनी है?`,
    },
    {
      id: 'custom-log',
      label: isTe
        ? `నేను ${firstBrand} వేసుకున్నాను`
        : `मैंने ${firstBrand} ले ली`,
      englishHint: `Log Dose -> ${firstBrand}`,
      transcript: isTe
        ? `నేను ${firstBrand} వేసుకున్నాను`
        : `मैंने ${firstBrand} ले ली`,
    },
    {
      id: 'custom-double',
      label: isTe
        ? `${firstBrand} మళ్ళీ వేసుకోవాలా?`
        : `${firstBrand} दोबारा ले लूँ?`,
      englishHint: `Double-Dose Check -> ${firstBrand}`,
      transcript: isTe
        ? `${firstBrand} మళ్ళీ వేసుకోవాలా?`
        : `${firstBrand} दोबारा ले लूँ?`,
    },
    {
      id: 'custom-noise',
      label: isTe ? 'శబ్దం / స్పష్టంగా లేని పరీక్ష' : 'शोर वाला कमरा (दोबारा सुनें)',
      englishHint: 'Simulate Noisy Room Retry',
      transcript: '',
    },
  ];
}

/**
 * Builds native Devanagari (hi-IN) or native Telugu (te-IN) speech text
 * for a MedicineCard so Listen never sends Romanized text to speechSynthesis.
 */
export function buildNativeCardSpeech(item, language = 'hi-IN', clinicPhone = '') {
  const isTe = String(language).startsWith('te');
  const brand = item?.brand_name || (isTe ? 'మీ మందు' : 'आपकी दवाई');
  const phone = clinicPhone || (isTe ? 'మీ క్లినిక్' : 'अपने क्लिनिक');

  if (item?.status === 'NEEDS_VERIFICATION') {
    if (isTe) {
      return `జాగ్రత్త! ${brand} సరైన మోతాదు చీటీలో స్పష్టంగా లేదు. సొంతంగా వేసుకోకండి. దయచేసి ముందుగా ${phone} కు కాల్ చేసి అడగండి.`;
    }
    return `सावधान! ${brand} की सही खुराक पर्चे पर साफ नहीं है। अपने मन से न लें। कृपया पहले ${phone} पर फोन करके पूछें।`;
  }

  const meal = MEAL_WINDOWS[item?.meal_window] || MEAL_WINDOWS.UNRESOLVED;
  const mealPhrase = isTe ? meal.label_te : meal.label_hi;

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
    warningTip = isTe
      ? ' దీనిని పాలు, పసుపు పాలు లేదా టీ తో కలిపి వేసుకోకండి.'
      : ' इसे दूध, हल्दी दूध या चाय के साथ न लें।';
  } else if (item?.meal_window === 'BEFORE_NASHTA') {
    warningTip = isTe
      ? ' ఖాళీ కడుపుతో మంచి నీళ్ళతో వేసుకుని, అరగంట తర్వాతే టిఫిన్ చేయండి.'
      : ' खाली पेट सादे पानी से लें और ३० मिनट बाद नाश्ता करें।';
  } else if (
    item?.meal_window === 'AFTER_DOPAHAR' ||
    item?.meal_window === 'AFTER_NASHTA' ||
    warningLower.includes('empty stomach')
  ) {
    warningTip = isTe
      ? ' ఖాళీ కడుపుతో అస్సలు వేసుకోకండి, ఆహారం తర్వాత మాత్రమే వేసుకోండి.'
      : ' खाली पेट बिल्कुल न लें, हमेशा कुछ खाने के बाद ही लें।';
  }

  const lasaTip =
    item?.status === 'LASA_WARNING'
      ? isTe
        ? ' వేసుకునే ముందు స్ట్రిప్ మీద మందు పేరు జాగ్రత్తగా చూసుకోండి.'
        : ' लेने से पहले पत्ते पर दवाई का नाम ध्यान से जांच लें।'
      : '';

  if (isTe) {
    return `${brand} ను ${mealPhrase} నీళ్ళతో వేసుకోవాలి.${warningTip}${lasaTip}`;
  }
  return `${brand} को ${mealPhrase} पानी के साथ लेना है।${warningTip}${lasaTip}`;
}

export function buildConsentSpeech(language = 'hi-IN') {
  if (String(language).startsWith('te')) {
    return 'మీ మందుల చీటీ మరియు ఆరోగ్య వివరాలు మీ ఫోన్‌లోనే సురక్షితంగా ఉంటాయి. మీరు కొనసాగడానికి అంగీకరిస్తున్నారు.';
  }
  return 'आपका पर्चा और जानकारी केवल आपके फोन पर सुरक्षित रहती है। गोपनीयता के लिए मरीज़ का नाम छिपाया जाता है।';
}

/**
 * Builds native Devanagari / native Telugu greeting for Proactive Meal-Time Call Simulator.
 */
export function buildMealCallGreeting(item, language = 'hi-IN') {
  const isTe = String(language).startsWith('te');

  if (!item) {
    return isTe
      ? 'నమస్కారం అమ్మా! ఈ రోజు మీ అన్ని సురక్షిత మందులు ఇప్పటికే నమోదు చేయబడ్డాయి.'
      : 'नमस्ते अम्मा! आज की आपकी सभी सुरक्षित दवाइयाँ पहले ही दर्ज हो चुकी हैं।';
  }

  const meal = MEAL_WINDOWS[item.meal_window] || MEAL_WINDOWS.AFTER_NASHTA;
  const mealPhrase = isTe ? meal.label_te : meal.label_hi;

  if (isTe) {
    return `నమస్కారం అమ్మా! ఇప్పుడు ${mealPhrase} ${item.brand_name} వేసుకునే సమయం అయింది. వేసుకున్న తర్వాత 'అవును' అని చెప్పండి లేదా ఆకుపచ్చ బటన్ నొక్కండి.`;
  }
  return `नमस्ते अम्मा! अब ${mealPhrase} आपकी ${item.brand_name} लेने का समय हो गया है। लेने के बाद 'हाँ' बोलिए या हरा बटन दबाइए।`;
}
