import { insertAuditEvent } from '../db/queries.js';

const PHARM_NOISE_REGEX =
  /\b(tab|tabs|tablet|tablets|cap|caps|capsule|capsules|syp|syrup|inj|injection|ip|bp|usp|sr|xr|er|dr|cr|mr|dsr|forte|plus)\b/gi;
const DOSAGE_UNIT_REGEX = /\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|gm|ml|iu|%|w\/v)?\b/gi;

/**
 * Normalizes salt text by lowercasing, removing dosage strengths & pharmaceutical noise,
 * and splitting combo salts on +, /, &.
 */
export function normalizeSaltText(rawText) {
  if (!rawText) return [];

  const cleaned = String(rawText)
    .toLowerCase()
    .replace(/[()[\],.;:]/g, ' ')
    .replace(DOSAGE_UNIT_REGEX, ' ')
    .replace(PHARM_NOISE_REGEX, ' ');

  return cleaned
    .split(/[+/&]+/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function extractDetectedSaltLabel(foilInput) {
  if (foilInput && typeof foilInput === 'object') {
    const salt = String(foilInput.salt_name || '').trim();
    const brand = String(foilInput.brand_name || '').trim();
    return salt || brand || 'unknown';
  }

  const raw = String(foilInput || '').trim();
  const parenMatch = raw.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const inside = normalizeSaltText(parenMatch[1]).join(' + ');
    if (inside) return inside;
  }
  return normalizeSaltText(raw).join(' + ') || raw || 'unknown';
}

function extractFoilWordSet(foilInput) {
  const combinedText =
    foilInput && typeof foilInput === 'object'
      ? [foilInput.salt_name, foilInput.brand_name].filter(Boolean).join(' + ')
      : String(foilInput || '');

  const segments = normalizeSaltText(combinedText);
  const words = new Set();

  for (const segment of segments) {
    words.add(segment);
    for (const token of segment.split(/\s+/)) {
      if (token.length >= 2) {
        words.add(token);
      }
    }
  }
  return words;
}

function doesItemSaltMatchFoil(itemSaltName, foilWords) {
  const requiredSalts = normalizeSaltText(itemSaltName);
  if (requiredSalts.length === 0) return false;

  return requiredSalts.every((saltPart) => {
    if (foilWords.has(saltPart)) return true;
    const partTokens = saltPart.split(/\s+/).filter(Boolean);
    return partTokens.length > 0 && partTokens.every((t) => foilWords.has(t));
  });
}

/**
 * Verifies a scanned blister strip (plain string or { brand_name, salt_name })
 * against active prescription regimen items by active salt composition.
 */
export function verifyBlisterStrip(prescriptionId, foilInput, regimenItems = []) {
  const foilWords = extractFoilWordSet(foilInput);
  const detectedSalt = extractDetectedSaltLabel(foilInput);

  const matchedItem = regimenItems.find((item) =>
    doesItemSaltMatchFoil(item.salt_name, foilWords)
  );

  if (matchedItem) {
    return {
      match: true,
      action: 'STRIP_MATCH',
      matchedItem,
      detectedSalt,
      message_en: `Strip verified! This contains ${matchedItem.salt_name}, matching ${matchedItem.brand_name} on your prescription.`,
      message_hi: `Patta sahi hai! Ismein ${matchedItem.salt_name} hai, jo aapke parche ki ${matchedItem.brand_name} se mel khata hai.`,
      message_te: `Strip sarainade! Deentlo ${matchedItem.salt_name} undi, idi mee chiti lo unna ${matchedItem.brand_name} tho saripoyindi.`,
    };
  }

  insertAuditEvent(prescriptionId, 'STRIP_MISMATCH', {
    foil_input: foilInput,
    detected_salt: detectedSalt,
    regimen_salts: regimenItems.map((i) => i.salt_name),
  });

  return {
    match: false,
    action: 'STRIP_MISMATCH_ALERT',
    detectedSalt,
    message_en: `Warning! Detected salt (${detectedSalt}) is NOT on this prescription. Do not take this medicine without checking with your doctor.`,
    message_hi: `Savdhani! Yeh patta (${detectedSalt}) aapke parche mein nahi hai. Bina doctor se pooche yeh goli bilkul na khayein.`,
    message_te: `Jagratta! Ee strip (${detectedSalt}) mee chiti lo ledu. Doctor ni adagakunda ee mandu veyakandi.`,
  };
}
