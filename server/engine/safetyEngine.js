import fs from 'node:fs';

const pharmacologyRules = JSON.parse(
  fs.readFileSync(new URL('../data/pharmacology_rules.json', import.meta.url), 'utf8')
);
const lasaConflicts = JSON.parse(
  fs.readFileSync(new URL('../data/lasa_conflicts.json', import.meta.url), 'utf8')
);

const CONFIDENCE_THRESHOLD = 85;
const LASA_CONFIDENCE_THRESHOLD = 92;

function normalizeSaltKey(saltName) {
  return String(saltName || '')
    .trim()
    .toLowerCase()
    .replace(/\s*\+\s*/g, ' + ')
    .replace(/\s+/g, ' ');
}

function findPharmacologyRule(saltName) {
  const key = normalizeSaltKey(saltName);
  if (!key) return null;
  if (pharmacologyRules[key]) {
    return pharmacologyRules[key];
  }
  // Fallback if combo order or spacing varies slightly
  for (const [ruleKey, ruleValue] of Object.entries(pharmacologyRules)) {
    if (key.includes(ruleKey) && ruleKey.length > 4) {
      return ruleValue;
    }
  }
  return null;
}

function findLasaConflict(brandName) {
  const cleanedBrand = String(brandName || '')
    .trim()
    .toLowerCase()
    .replace(/^(tab|tablet|cap|capsule|syp|syrup|inj)\.?\s+/i, '')
    .trim();

  if (!cleanedBrand) return null;

  for (const conflict of lasaConflicts) {
    for (const brand of conflict.brands) {
      if (
        cleanedBrand === brand ||
        cleanedBrand.startsWith(`${brand} `) ||
        cleanedBrand.startsWith(`${brand}-`)
      ) {
        return conflict;
      }
    }
  }
  return null;
}

function formatClinicPhone(clinicPhone) {
  return clinicPhone && String(clinicPhone).trim()
    ? String(clinicPhone).trim()
    : 'your clinic';
}

function buildRefusalInstructions(brandName, clinicPhone, reasonEn, reasonHi, reasonTe) {
  const phone = formatClinicPhone(clinicPhone);
  return {
    instruction_en: `${reasonEn} Please call ${phone} before taking ${brandName}.`,
    instruction_hi: `${reasonHi} ${brandName} lene se pehle clinic (${phone}) par phone karke confirm karein.`,
    instruction_te: `${reasonTe} ${brandName} vesukune mundu clinic (${phone}) ki call chesi confirm chesukondi.`,
  };
}

function buildPrescriptionInstructions(brandName, mealWindow, scheduleWindows, rule) {
  const isMultiDose = scheduleWindows.length > 1;
  if (isMultiDose && scheduleWindows.includes('AFTER_NASHTA') && scheduleWindows.includes('AFTER_RAAT')) {
    const isBefore = mealWindow === 'BEFORE_NASHTA';
    return {
      instruction_en: isBefore
        ? `Take ${brandName} twice daily: 30 minutes before morning breakfast and before dinner.`
        : `Take ${brandName} twice daily: after morning breakfast and after dinner.`,
      instruction_hi: isBefore
        ? `${brandName} din mein do baar lein: subah nashte se pehle aur raat ke khane se pehle.`
        : `${brandName} din mein do baar lein: subah nashte ke baad aur raat ke khane ke baad.`,
      instruction_te: isBefore
        ? `${brandName} rojuku rendu sarlu vesukondi: podduna tiffin ki mundu mariyu ratri bhojanam ki mundu.`
        : `${brandName} rojuku rendu sarlu vesukondi: podduna tiffin tarvata mariyu ratri bhojanam tarvata.`,
    };
  }

  if (rule) {
    return {
      instruction_en: rule.routine_en,
      instruction_hi: rule.routine_hi,
      instruction_te: rule.routine_te,
    };
  }

  const windowMapEn = {
    BEFORE_NASHTA: 'before morning breakfast',
    AFTER_NASHTA: 'after morning breakfast',
    BEFORE_DOPAHAR: 'before lunch',
    AFTER_DOPAHAR: 'after lunch',
    BEFORE_RAAT: 'before dinner',
    AFTER_RAAT: 'after dinner',
    BEDTIME: 'at bedtime',
    AS_NEEDED: 'only when needed as prescribed',
  };
  const labelEn = windowMapEn[mealWindow] || 'as prescribed by your doctor';

  return {
    instruction_en: `Take ${brandName} ${labelEn} with water.`,
    instruction_hi: `${brandName} doctor ke bataye samay (${labelEn}) ke anusaar paani ke saath lein.`,
    instruction_te: `${brandName} doctor cheppina samayam (${labelEn}) prakaram neellatho vesukondi.`,
  };
}

/**
 * Deterministically maps common Indian prescription Latin shorthand & numeric
 * frequency codes to standard meal windows.
 */
export function decodeLatinShorthand(frequencyRaw, mealRaw) {
  const freq = String(frequencyRaw || '').trim().toUpperCase();
  const meal = String(mealRaw || '').trim().toUpperCase();
  const combined = `${freq} ${meal}`.trim();

  if (!combined) {
    return { meal_window: null, schedule_windows: [] };
  }

  const isAC = /\bAC\b|BEFORE\s*(FOOD|MEAL|BREAKFAST|NASHTA|TIFFIN|DINNER)/i.test(combined);
  const isPC = /\bPC\b|AFTER\s*(FOOD|MEAL|BREAKFAST|LUNCH|DINNER|NASHTA|TIFFIN)/i.test(combined);
  const isBedtime = /\bHS\b|BED\s*TIME|NIGHT/i.test(combined);

  if (freq === '1-0-1' || freq === 'BD' || freq === 'BID') {
    if (isAC) {
      return {
        meal_window: 'BEFORE_NASHTA',
        schedule_windows: ['AFTER_NASHTA', 'AFTER_RAAT'],
      };
    }
    return {
      meal_window: 'AFTER_NASHTA',
      schedule_windows: ['AFTER_NASHTA', 'AFTER_RAAT'],
    };
  }

  if (freq === '1-1-1' || freq === 'TDS' || freq === 'TID') {
    return isAC
      ? {
          meal_window: 'BEFORE_NASHTA',
          schedule_windows: ['BEFORE_NASHTA', 'BEFORE_DOPAHAR', 'BEFORE_RAAT'],
        }
      : {
          meal_window: 'AFTER_NASHTA',
          schedule_windows: ['AFTER_NASHTA', 'AFTER_DOPAHAR', 'AFTER_RAAT'],
        };
  }

  if (freq === '1-0-0' || freq === 'OD') {
    if (isAC) {
      return { meal_window: 'BEFORE_NASHTA', schedule_windows: ['BEFORE_NASHTA'] };
    }
    if (isBedtime) {
      return { meal_window: 'BEDTIME', schedule_windows: ['BEDTIME'] };
    }
    return { meal_window: 'AFTER_NASHTA', schedule_windows: ['AFTER_NASHTA'] };
  }

  if (freq === '0-0-1' || freq === 'HS') {
    if (freq === 'HS' || isBedtime) {
      return { meal_window: 'BEDTIME', schedule_windows: ['BEDTIME'] };
    }
    const nightWindow = isAC ? 'BEFORE_RAAT' : 'AFTER_RAAT';
    return { meal_window: nightWindow, schedule_windows: [nightWindow] };
  }

  if (freq === '0-1-0') {
    const lunchWindow = isAC ? 'BEFORE_DOPAHAR' : 'AFTER_DOPAHAR';
    return { meal_window: lunchWindow, schedule_windows: [lunchWindow] };
  }

  if (freq === 'SOS' || freq === 'PRN') {
    return { meal_window: 'AS_NEEDED', schedule_windows: ['AS_NEEDED'] };
  }

  if (freq === 'AC' || isAC) {
    return { meal_window: 'BEFORE_NASHTA', schedule_windows: ['BEFORE_NASHTA'] };
  }

  if (freq === 'PC' || isPC) {
    return { meal_window: 'AFTER_NASHTA', schedule_windows: ['AFTER_NASHTA'] };
  }

  if (isBedtime) {
    return { meal_window: 'BEDTIME', schedule_windows: ['BEDTIME'] };
  }

  return { meal_window: null, schedule_windows: [] };
}

/**
 * Evaluates a single extracted prescription item through 4 sequential safety gates.
 * Returns exact Phase 1 regimen_items columns plus optional non-DB safety metadata.
 */
export function evaluatePrescriptionItem(rawItem, clinicPhone) {
  const brandName = String(rawItem?.brand_name || 'Unknown Medicine').trim();
  const saltName = normalizeSaltKey(rawItem?.salt_name || '');
  const strength = rawItem?.strength ? String(rawItem.strength).trim() : null;
  const appearance = rawItem?.appearance ? String(rawItem.appearance).trim() : null;
  const aliases = rawItem?.aliases ? String(rawItem.aliases).trim() : null;
  const confidence = Number(rawItem?.ocr_confidence ?? 0);

  const rule = findPharmacologyRule(saltName);
  const lasaConflict = findLasaConflict(brandName);
  const hintedRisk = String(rawItem?.risk_tier_hint || '').trim().toUpperCase();
  const validHintedRisk = ['LOW', 'MODERATE', 'HIGH'].includes(hintedRisk) ? hintedRisk : null;
  const riskTier = rule?.risk_tier || validHintedRisk || 'MODERATE';
  const decoded = decodeLatinShorthand(rawItem?.frequency_raw, rawItem?.meal_raw);

  // Gate 1: OCR Confidence Gate (< 85)
  if (confidence < CONFIDENCE_THRESHOLD) {
    const refusal = buildRefusalInstructions(
      brandName,
      clinicPhone,
      `Prescription handwriting is unclear (OCR confidence ${confidence}%). Do not guess this dose.`,
      `Parchi ki likhavat saaf nahi hai (confidence ${confidence}%). Bina pooche mat lein.`,
      `Chiti meeda ratha spastanga ledu (confidence ${confidence}%). Adagakunda veyakandi.`
    );

    return {
      brand_name: brandName,
      salt_name: saltName || 'unknown',
      strength,
      appearance,
      aliases,
      meal_window: 'UNRESOLVED',
      timing_source: 'BLOCKED',
      instruction_en: refusal.instruction_en,
      instruction_hi: refusal.instruction_hi,
      instruction_te: refusal.instruction_te,
      food_warning:
        rule?.food_warning_en ||
        'Unclear handwritten prescription. Verify dosage and timing with clinic.',
      ocr_confidence: confidence,
      risk_tier: riskTier,
      status: 'NEEDS_VERIFICATION',
      schedule_windows: [],
      food_warning_hi: rule?.food_warning_hi || null,
      food_warning_te: rule?.food_warning_te || null,
    };
  }

  // Gate 2: High-Risk Drug Ambiguity Gate
  if (riskTier === 'HIGH' && (!decoded.meal_window || decoded.meal_window === 'AS_NEEDED')) {
    const refusal = buildRefusalInstructions(
      brandName,
      clinicPhone,
      `High-risk medication (${saltName || brandName}) has missing or unclear timing.`,
      `Yeh tez dawai (${brandName}) hai aur iska sahi samay parchi par saaf nahi hai.`,
      `Idi high-risk mandu (${brandName}); chiti meeda samayam spastanga ledu.`
    );

    return {
      brand_name: brandName,
      salt_name: saltName || 'unknown',
      strength,
      appearance,
      aliases,
      meal_window: 'UNRESOLVED',
      timing_source: 'BLOCKED',
      instruction_en: refusal.instruction_en,
      instruction_hi: refusal.instruction_hi,
      instruction_te: refusal.instruction_te,
      food_warning:
        rule?.food_warning_en ||
        'High-risk drug with unclear dosing instructions. Do NOT guess.',
      ocr_confidence: confidence,
      risk_tier: 'HIGH',
      status: 'NEEDS_VERIFICATION',
      schedule_windows: [],
      food_warning_hi: rule?.food_warning_hi || null,
      food_warning_te: rule?.food_warning_te || null,
    };
  }

  // Gate 3: LASA Conflict Gate (confidence < 92)
  let status = 'VERIFIED';
  const lasaMetadata = {};
  if (lasaConflict && confidence < LASA_CONFIDENCE_THRESHOLD) {
    status = 'LASA_WARNING';
    lasaMetadata.lasa_warning_en = lasaConflict.warning_en;
    lasaMetadata.lasa_warning_hi = lasaConflict.warning_hi;
    lasaMetadata.lasa_warning_te = lasaConflict.warning_te;
  }

  // Gate 4: Explicit Timing vs Missing-Timing Pharmacology Fallback
  let mealWindow = decoded.meal_window;
  let timingSource = 'PRESCRIPTION';
  let scheduleWindows = decoded.schedule_windows;
  let instructions;

  if (mealWindow) {
    const genericInstructions = buildPrescriptionInstructions(
      brandName,
      mealWindow,
      scheduleWindows,
      rule
    );
    instructions = {
      instruction_en:
        !rule && rawItem?.instruction_en
          ? String(rawItem.instruction_en).trim()
          : genericInstructions.instruction_en,
      instruction_hi:
        !rule && rawItem?.instruction_hi
          ? String(rawItem.instruction_hi).trim()
          : genericInstructions.instruction_hi,
      instruction_te:
        !rule && rawItem?.instruction_te
          ? String(rawItem.instruction_te).trim()
          : genericInstructions.instruction_te,
    };
  } else if (rule && rule.default_window) {
    mealWindow = rule.default_window;
    timingSource = 'PHARMACOLOGY_FALLBACK';
    scheduleWindows = [rule.default_window];
    instructions = {
      instruction_en: rule.routine_en,
      instruction_hi: rule.routine_hi,
      instruction_te: rule.routine_te,
    };
  } else {
    const refusal = buildRefusalInstructions(
      brandName,
      clinicPhone,
      `Timing for ${brandName} is missing and no safe default rule exists.`,
      `${brandName} ka samay parchi par nahi likha hai.`,
      `${brandName} vesukune samayam chiti meeda ledu.`
    );
    return {
      brand_name: brandName,
      salt_name: saltName || 'unknown',
      strength,
      appearance,
      aliases,
      meal_window: 'UNRESOLVED',
      timing_source: 'BLOCKED',
      instruction_en: refusal.instruction_en,
      instruction_hi: refusal.instruction_hi,
      instruction_te: refusal.instruction_te,
      food_warning: 'Missing dosage timing. Please verify with your clinic.',
      ocr_confidence: confidence,
      risk_tier: riskTier,
      status: 'NEEDS_VERIFICATION',
      schedule_windows: [],
      ...lasaMetadata,
    };
  }

  const baseFoodWarningEn =
    rule?.food_warning_en ||
    (rawItem?.food_warning ? String(rawItem.food_warning).trim() : null) ||
    'Take with a full glass of plain water.';
  const foodWarningEn = lasaMetadata.lasa_warning_en
    ? `${lasaMetadata.lasa_warning_en} ${baseFoodWarningEn}`
    : baseFoodWarningEn;

  return {
    brand_name: brandName,
    salt_name: saltName || 'unknown',
    strength,
    appearance,
    aliases,
    meal_window: mealWindow,
    timing_source: timingSource,
    instruction_en: instructions.instruction_en,
    instruction_hi: instructions.instruction_hi,
    instruction_te: instructions.instruction_te,
    food_warning: foodWarningEn,
    ocr_confidence: confidence,
    risk_tier: riskTier,
    status,
    schedule_windows: scheduleWindows,
    food_warning_hi: rule?.food_warning_hi || null,
    food_warning_te: rule?.food_warning_te || null,
    ...lasaMetadata,
  };
}

/**
 * Evaluates all extracted items in a prescription batch.
 */
export function evaluatePrescriptionBatch(rawItems = [], clinicPhone = null) {
  return rawItems.map((item) => evaluatePrescriptionItem(item, clinicPhone));
}
