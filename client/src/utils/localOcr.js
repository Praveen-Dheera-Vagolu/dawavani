const KNOWN_INDIAN_MEDS = [
  {
    patterns: ['pan-d', 'pan d', 'pantoprazole', 'pantocid', 'pan 40', 'pan40', 'rantac', 'omeprazole', 'rabeprazole'],
    brand: 'Tab Pan-D',
    salt: 'pantoprazole + domperidone',
    strength: '40mg',
    appearance: 'yellow capsule',
    aliases: 'peeli goli,yellow capsule,gas,acidity,pet jalan,pan-d',
  },
  {
    patterns: ['brufen', 'ibuprofen', 'combiflam'],
    brand: 'Tab Brufen',
    salt: 'ibuprofen',
    strength: '400mg',
    appearance: 'pink oval tablet',
    aliases: 'bukhar,dard,fever,pain,gulabi goli,brufen',
  },
  {
    patterns: ['dolo', 'calpol', 'crocin', 'paracetamol', 'acetaminophen', 'p-500', 'p-650'],
    brand: 'Tab Dolo',
    salt: 'paracetamol',
    strength: '650mg',
    appearance: 'white oval tablet',
    aliases: 'bukhar,dard,fever,pain,safed goli,dolo,paracetamol',
  },
  {
    patterns: ['glycomet', 'metformin', 'glucophage'],
    brand: 'Tab Glycomet',
    salt: 'metformin',
    strength: '500mg',
    appearance: 'round white tablet',
    aliases: 'sugar,safed goli,white tablet,madhumeh,glycomet',
  },
  {
    patterns: ['glizid', 'gliclazide', 'diamicron', 'glimepiride', 'amaryl'],
    brand: 'Tab Glizid',
    salt: 'gliclazide',
    strength: '80mg',
    appearance: 'white scored tablet',
    aliases: 'sugar,diabetes,glizid,gliclazide',
  },
  {
    patterns: ['telma', 'telmisartan', 'telsar'],
    brand: 'Tab Telma',
    salt: 'telmisartan',
    strength: '40mg',
    appearance: 'small white tablet',
    aliases: 'bp,blood pressure,choti goli,telma',
  },
  {
    patterns: ['amlong', 'amlodipine', 'stamlo', 'amlokind'],
    brand: 'Tab Amlong',
    salt: 'amlodipine',
    strength: '5mg',
    appearance: 'small white tablet',
    aliases: 'bp,blood pressure,amlong,amlodipine',
  },
  {
    patterns: ['atorva', 'atorvastatin', 'rosuvas', 'rosuvastatin'],
    brand: 'Tab Atorva',
    salt: 'atorvastatin',
    strength: '10mg',
    appearance: 'white film tablet',
    aliases: 'cholesterol,heart,raat ki goli,atorva',
  },
  {
    patterns: ['ecosprin', 'aspirin', 'clopidogrel', 'clopilet'],
    brand: 'Tab Ecosprin',
    salt: 'aspirin',
    strength: '75mg',
    appearance: 'small pink tablet',
    aliases: 'blood thinner,heart,ecosprin,aspirin',
  },
  {
    patterns: ['prednisolone', 'wysolone', 'omnacortil', 'methylprednisolone'],
    brand: 'Tab Prednisolone',
    salt: 'prednisolone',
    strength: '10mg',
    appearance: 'small flat white tablet',
    aliases: 'steroid,sujan,swelling,prednisolone',
  },
  {
    patterns: ['azithral', 'azithromycin', 'azee'],
    brand: 'Tab Azithral',
    salt: 'azithromycin',
    strength: '500mg',
    appearance: 'pink coated tablet',
    aliases: 'antibiotic,khansi,gala,azithral',
  },
  {
    patterns: ['augmentin', 'amoxyclav', 'amoxicillin', 'moxikind'],
    brand: 'Tab Augmentin',
    salt: 'amoxicillin + clavulanic acid',
    strength: '625mg',
    appearance: 'white oval tablet',
    aliases: 'antibiotic,infection,augmentin',
  },
  {
    patterns: ['cetirizine', 'okacet', 'cetzine', 'allegra', 'montair', 'levocet'],
    brand: 'Tab Cetirizine',
    salt: 'cetirizine',
    strength: '10mg',
    appearance: 'small white tablet',
    aliases: 'allergy,sardi,khujli,cetirizine',
  },
  {
    patterns: ['shelcal', 'calcium', 'becosules', 'zincovit', 'neurobion'],
    brand: 'Tab Shelcal',
    salt: 'calcium + vitamin d3',
    strength: '500mg',
    appearance: 'white oval tablet',
    aliases: 'haddi,taqat,vitamin,calcium,shelcal',
  },
];

function extractFrequencyAndMeal(line) {
  const lower = String(line || '').toLowerCase();
  let frequency_raw = '';
  let meal_raw = '';

  const dashMatch = lower.match(/\b([01]\s*[-–/]\s*[01]\s*[-–/]\s*[01])\b/);
  if (dashMatch) {
    frequency_raw = dashMatch[1].replace(/\s+/g, '').replace(/[–/]/g, '-');
  } else if (/\b(bd|bid|twice)\b/.test(lower)) {
    frequency_raw = '1-0-1';
  } else if (/\b(tds|tid|thrice)\b/.test(lower)) {
    frequency_raw = '1-1-1';
  } else if (/\b(hs|bedtime|night)\b/.test(lower)) {
    frequency_raw = '0-0-1';
  } else if (/\b(od|once|morning)\b/.test(lower)) {
    frequency_raw = '1-0-0';
  }

  if (/\b(ac|before\s*(food|meal|breakfast|nashta)|empty\s*stomach|khali\s*pet)\b/.test(lower)) {
    meal_raw = 'AC';
  } else if (/\b(pc|after\s*(food|meal|breakfast|lunch|dinner))\b/.test(lower)) {
    meal_raw = 'PC';
  }

  return { frequency_raw, meal_raw };
}

function extractStrength(line) {
  const match = String(line || '').match(/\b(\d{1,4}(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu))\b/i);
  return match ? match[1].replace(/\s+/g, '').toLowerCase() : '';
}

/**
 * Runs zero-key in-browser OCR via Tesseract.js so prescription and blister-strip
 * photo scanning works 100% locally on Render without external API keys.
 */
export async function extractTextFromImage(imageSource, { onProgress } = {}) {
  const { recognize } = await import('tesseract.js');
  const result = await recognize(imageSource, 'eng', {
    logger: (msg) => {
      if (msg?.status === 'recognizing text' && typeof msg.progress === 'number') {
        onProgress?.(Math.min(99, Math.max(5, Math.round(msg.progress * 100))));
      }
    },
  });

  const text = String(result?.data?.text || '').trim();
  const rawConfidence = Number(result?.data?.confidence);
  const confidence = Number.isFinite(rawConfidence) && rawConfidence > 0
    ? Math.max(40, Math.min(98, Math.round(rawConfidence)))
    : 85;

  return { text, confidence };
}

/**
 * Parses OCR text from an Indian OPD prescription into structured medicine items.
 */
export function parsePrescriptionOcrText(rawText, overallConfidence = 88) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2);

  let clinicName = 'Scanned OPD Clinic';
  let clinicPhone = '';

  const phoneMatch = String(rawText || '').match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/);
  if (phoneMatch) {
    clinicPhone = phoneMatch[0].replace(/\s+/g, '');
  }

  for (const line of lines.slice(0, 6)) {
    if (/(hospital|clinic|medical|care|pharmacy|opd|health|dr\.?\s)/i.test(line)) {
      clinicName = line.replace(/[^\w\s.,&+-]/g, '').trim().slice(0, 60) || clinicName;
      break;
    }
  }

  const items = [];
  const seenKeys = new Set();

  for (const line of lines) {
    const lower = line.toLowerCase();
    const matchedKnown = KNOWN_INDIAN_MEDS.find((med) =>
      med.patterns.some((pat) => lower.includes(pat))
    );

    if (matchedKnown) {
      const dedupeKey = matchedKnown.salt;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const { frequency_raw, meal_raw } = extractFrequencyAndMeal(line);
      const strength = extractStrength(line) || matchedKnown.strength;

      items.push({
        brand_name: matchedKnown.brand,
        salt_name: matchedKnown.salt,
        strength,
        appearance: matchedKnown.appearance,
        aliases: matchedKnown.aliases,
        frequency_raw,
        meal_raw,
        ocr_confidence: overallConfidence,
      });
      continue;
    }

    // Fallback generic Indian Rx prefix pattern: Tab / Cap / Syp <Name> <Strength?>
    const genericMatch = line.match(
      /\b(tab\.?|cap\.?|tablet|capsule|syp\.?|syrup)\s+([A-Za-z][A-Za-z0-9-]{2,24})(?:\s+(\d{1,4}\s*(?:mg|mcg|ml)))?/i
    );
    if (genericMatch) {
      const prefix = /cap/i.test(genericMatch[1])
        ? 'Cap'
        : /syp|syrup/i.test(genericMatch[1])
          ? 'Syp'
          : 'Tab';
      const brandWord = genericMatch[2].trim();
      const dedupeKey = brandWord.toLowerCase();
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const { frequency_raw, meal_raw } = extractFrequencyAndMeal(line);
      const strength =
        (genericMatch[3] ? genericMatch[3].replace(/\s+/g, '').toLowerCase() : '') ||
        extractStrength(line);

      items.push({
        brand_name: `${prefix} ${brandWord}`,
        salt_name: brandWord.toLowerCase(),
        strength,
        appearance: prefix === 'Cap' ? 'capsule' : 'tablet',
        aliases: brandWord.toLowerCase(),
        frequency_raw,
        meal_raw,
        ocr_confidence: Math.min(overallConfidence, 82),
      });
    }
  }

  return {
    clinicName,
    clinicPhone,
    items,
    rawText: String(rawText || '').trim(),
    confidence: overallConfidence,
  };
}
