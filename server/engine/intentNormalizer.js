const INTENT_KEYWORDS = {
  SIDE_EFFECT: [
    // English & Romanized Hinglish / Tenglish
    'side effect', 'jalan', 'pet jalan', 'chakkar', 'dizziness', 'dizzy',
    'vanti', 'vomiting', 'nausea', 'rash', 'itching', 'khujli', 'swelling',
    'sujan', 'kadupu manta', 'manta', 'headache', 'sar dard', 'reaction',
    'bleeding', 'breathless',
    // Native Devanagari Hindi
    'जलन', 'चक्कर', 'उल्टी', 'जी मिचलाना', 'खुजली', 'सूजन', 'दाने', 'घबराहट',
    'सिर दर्द', 'नुकसान', 'साइड इफेक्ट',
    // Native Telugu
    'మంట', 'కడుపు మంట', 'వాంతి', 'కళ్ళు తిరగడం', 'దురద', 'వాపు', 'తలనొప్పి',
    'సైడ్ ఎఫెక్ట్',
  ],
  CHECK_DOUBLE_DOSE: [
    // English & Romanized Hinglish / Tenglish
    'dobara', 'phir se', 'fir se', 'yaad nahi', 'bhool', 'bhul', 'marchipoyanu',
    'malli', 'again', 'already took', 'double', 'ek aur', 'extra dose',
    'forgot', 'two times', 'do baar', 'rendu sarlu',
    // Native Devanagari Hindi
    'दोबारा', 'फिर से', 'याद नहीं', 'भूल गया', 'भूल गई', 'भूल', 'एक और',
    'दो बार', 'डबल',
    // Native Telugu
    'మళ్ళీ', 'మర్చిపోయాను', 'మరచిపోయాను', 'రెండు సార్లు', 'ఇంకోసారి', 'డబుల్',
  ],
  LOG_DOSE: [
    // English & Romanized Hinglish / Tenglish
    'le li', 'kha li', 'le liya', 'kha liya', 'vesukunnanu', 'vesukunna',
    'taken', 'took', 'swallowed', 'done taking', 'just had', 'mark taken',
    // Native Devanagari Hindi
    'ले ली', 'खा ली', 'ले लिया', 'खा लिया', 'पी ली',
    // Native Telugu
    'వేసుకున్నాను', 'వేసుకున్నా', 'మింగాను',
  ],
  CHECK_FOOD: [
    // English & Romanized Hinglish / Tenglish
    'haldi', 'doodh', 'milk', 'paalu', 'kashayam', 'kadha', 'chai', 'tea',
    'coffee', 'khali pet', 'khali kadupu', 'empty stomach', 'before food',
    'after food', 'khana', 'khake', 'nashta', 'tiffin', 'bhojanam', 'curd',
    'dahi', 'water', 'paani', 'neellu', 'diet',
    // Native Devanagari Hindi
    'खाली पेट', 'हल्दी', 'दूध', 'चाय', 'कॉफी', 'खाना', 'खाने के बाद',
    'खाने से पहले', 'नाश्ता', 'काढ़ा', 'दही', 'पानी',
    // Native Telugu
    'ఖాళీ కడుపు', 'పాలు', 'పసుపు పాలు', 'కషాయం', 'టీ', 'కాఫీ', 'భోజనం',
    'టిఫిన్', 'పెరుగు', 'నీళ్ళు', 'ఆహారం',
  ],
  CHECK_TIMING: [
    // English & Romanized Hinglish / Tenglish
    'kab', 'eppudu', 'when', 'time', 'timing', 'subah', 'podduna', 'raat',
    'ratri', 'morning', 'night', 'afternoon', 'dopahar', 'madhyahnam',
    'evening', 'shaam', 'sone se pehle', 'bedtime', 'kitne baje', 'schedule',
    // Native Devanagari Hindi
    'कब', 'समय', 'कितने बजे', 'सुबह', 'दोपहर', 'शाम', 'रात', 'सोने से पहले',
    // Native Telugu
    'ఎప్పుడు', 'సమయం', 'పొద్దున', 'ఉదయం', 'మధ్యాహ్నం', 'సాయంత్రం', 'రాత్రి',
    'పడుకునే ముందు',
  ],
};

// Maps multilingual color/symptom/medicine phrases into canonical tokens
// so native Devanagari and Telugu queries match item aliases & appearances.
const ALIAS_EXPANSION_GROUPS = [
  {
    canonical: ['peeli', 'yellow', 'capsule'],
    terms: ['peeli', 'peela', 'yellow', 'పసుపు', 'पीली', 'पीला'],
  },
  {
    canonical: ['safed', 'tella', 'white'],
    terms: ['safed', 'tella', 'white', 'सफेद', 'सफ़ेद', 'తెల్ల'],
  },
  {
    canonical: ['gulabi', 'pink'],
    terms: ['gulabi', 'pink', 'गुलाबी', 'గులాబీ'],
  },
  {
    canonical: ['blue', 'neeli'],
    terms: ['blue', 'neeli', 'neela', 'నీలం', 'नीली', 'नीला'],
  },
  {
    canonical: ['sugar', 'madhumeh', 'metformin', 'diabetes'],
    terms: ['sugar', 'madhumeh', 'diabetes', 'शुगर', 'मधुमेह', 'షుగర్', 'డయాబెటిస్'],
  },
  {
    canonical: ['bp', 'blood pressure'],
    terms: ['bp', 'blood pressure', 'बीपी', 'బీపీ'],
  },
  {
    canonical: ['gas', 'acidity', 'pet jalan'],
    terms: ['gas', 'acidity', 'pet jalan', 'गैस', 'एसिडिटी', 'గ్యాస్', 'ఎసిడిటీ'],
  },
  {
    canonical: ['bukhar', 'fever', 'jwaram'],
    terms: ['bukhar', 'fever', 'jwaram', 'बुखार', 'జ్వరం'],
  },
  {
    canonical: ['dard', 'pain', 'noppi'],
    terms: ['dard', 'pain', 'noppi', 'दर्द', 'నొప్పి'],
  },
  {
    canonical: ['steroid', 'sujan', 'swelling'],
    terms: ['steroid', 'sujan', 'swelling', 'सूजन', 'స్టెరాయిడ్', 'వాపు'],
  },
  {
    canonical: ['goli', 'tablet', 'pill'],
    terms: ['goli', 'tablet', 'pill', 'गोली', 'దవాయి', 'మాత్ర'],
  },
];

function containsKeyword(lowerTranscript, keyword) {
  const isAscii = /^[\x00-\x7F]+$/.test(keyword);
  if (isAscii && keyword.length <= 3) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    return regex.test(lowerTranscript);
  }
  return lowerTranscript.includes(keyword.toLowerCase());
}

function buildExpandedSearchTokens(transcript) {
  const lower = transcript.toLowerCase();
  const baseWords = lower
    .replace(/[?.,!।]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  const tokenSet = new Set(baseWords);

  for (const group of ALIAS_EXPANSION_GROUPS) {
    if (group.terms.some((term) => containsKeyword(lower, term))) {
      for (const c of group.canonical) {
        tokenSet.add(c);
      }
    }
  }

  return { lower, tokenSet };
}

function resolveMatchedItem(transcript, regimenItems = []) {
  if (!Array.isArray(regimenItems) || regimenItems.length === 0) {
    return null;
  }

  const { lower, tokenSet } = buildExpandedSearchTokens(transcript);
  let bestItem = null;
  let bestScore = 0;

  for (const item of regimenItems) {
    let score = 0;
    const brandClean = String(item.brand_name || '')
      .toLowerCase()
      .replace(/^(tab|cap|tablet|capsule|syp)\s+/i, '')
      .trim();

    if (brandClean && lower.includes(brandClean)) {
      score += 10;
    }

    const saltLower = String(item.salt_name || '').toLowerCase();
    for (const saltPart of saltLower.split(/[+/&]+/)) {
      const s = saltPart.trim();
      if (s && lower.includes(s)) {
        score += 8;
      }
    }

    const appearanceLower = String(item.appearance || '').toLowerCase();
    const aliasList = String(item.aliases || '')
      .toLowerCase()
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);

    for (const alias of aliasList) {
      if (lower.includes(alias)) {
        score += 6;
        continue;
      }
      const aliasWords = alias.split(/\s+/).filter(Boolean);
      const hits = aliasWords.filter((w) => tokenSet.has(w)).length;
      if (hits > 0) {
        score += hits * 3;
      }
    }

    for (const appWord of appearanceLower.split(/\s+/).filter(Boolean)) {
      if (appWord.length >= 3 && tokenSet.has(appWord)) {
        score += 4;
      }
    }

    // Disambiguate flat/small white steroid vs round white sugar pill when color/symptom words appear
    if (appearanceLower.includes('white') && tokenSet.has('white')) {
      if (
        lower.includes('round') ||
        lower.includes('sugar') ||
        lower.includes('diabetes') ||
        lower.includes('glycomet')
      ) {
        score += appearanceLower.includes('round') ? 4 : 0;
      }
      if (
        lower.includes('small') ||
        lower.includes('flat') ||
        lower.includes('steroid') ||
        lower.includes('swelling') ||
        lower.includes('sujan')
      ) {
        score += appearanceLower.includes('flat') || appearanceLower.includes('small') ? 4 : 0;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestScore >= 3 ? bestItem : null;
}

function getPromptMessages(intent, matchedItem) {
  const med = matchedItem?.brand_name || 'your medicine';

  if (intent === 'NOISE_OR_EMPTY') {
    return {
      message_en: 'I could not hear clearly. Please hold the button and speak again slowly.',
      message_hi: 'Aapki awaaz saaf nahi aayi. Kripya button dabakar dhire se dobara bolein.',
      message_te: 'Mee maata sarigga vinapadaledu. Dayachesi button nokki malli mellaga cheppandi.',
    };
  }

  if (intent === 'UNRESOLVED') {
    return {
      message_en: 'Please tell me the pill color (yellow, white, pink) or show the medicine strip to the camera.',
      message_hi: 'Kripya goli ka rang (peeli, safed, gulabi) batayein ya dawai ka patta camera ke saamne dikhayein.',
      message_te: 'Dayachesi maatra rangu (pasupu, tella, gulabi) cheppandi leda strip ni camera ku chupinchandi.',
    };
  }

  return {
    message_en: `Understood (${intent}) for ${med}.`,
    message_hi: `${med} ke liye aapka sawal (${intent}) samajh aa gaya.`,
    message_te: `${med} gurinchi mee prashna (${intent}) artham ayyindi.`,
  };
}

/**
 * Classifies multilingual voice transcripts (Hindi/Devanagari, Telugu, Hinglish,
 * Tenglish, English) into deterministic clinical intents and resolves the medicine.
 */
export function normalizeVoiceQuery(transcript, regimenItems = [], language = 'hi-IN') {
  const raw = String(transcript || '');
  const meaningfulChars = raw.replace(/[\s\p{P}\p{S}]/gu, '');

  // 1. NOISE_OR_EMPTY
  if (meaningfulChars.length < 3) {
    const prompts = getPromptMessages('NOISE_OR_EMPTY', null);
    return {
      intent: 'NOISE_OR_EMPTY',
      matchedItem: null,
      language,
      ...prompts,
    };
  }

  const lower = raw.toLowerCase();

  // Strict precedence order:
  // 2. SIDE_EFFECT -> 3. CHECK_DOUBLE_DOSE -> 4. LOG_DOSE -> 5. CHECK_FOOD -> 6. CHECK_TIMING
  const precedenceOrder = [
    'SIDE_EFFECT',
    'CHECK_DOUBLE_DOSE',
    'LOG_DOSE',
    'CHECK_FOOD',
    'CHECK_TIMING',
  ];

  let detectedIntent = 'UNRESOLVED';
  for (const intent of precedenceOrder) {
    const keywords = INTENT_KEYWORDS[intent];
    if (keywords.some((kw) => containsKeyword(lower, kw))) {
      detectedIntent = intent;
      break;
    }
  }

  const matchedItem = resolveMatchedItem(raw, regimenItems);
  const prompts = getPromptMessages(detectedIntent, matchedItem);

  return {
    intent: detectedIntent,
    matchedItem,
    language,
    ...prompts,
  };
}
