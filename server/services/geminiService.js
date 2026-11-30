import { GoogleGenAI, Type } from '@google/genai';
import { isValidExternalKey } from '../utils/config.js';

const GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
];

let cachedClient = null;
let cachedKey = '';

function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!isValidExternalKey(apiKey)) {
    return null;
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: 25000 },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

async function generateJsonWithFallback(contents, responseSchema, systemInstruction) {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      keyMissing: true,
      error: 'GEMINI_API_KEY not set — using pre-loaded sample prescriptions in Demo Mode.',
    };
  }

  let lastError = null;
  for (const model of GEMINI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          temperature: 0.1,
        },
      });
      const rawText = response?.text?.trim();
      if (!rawText) {
        throw new Error('Empty response from Gemini');
      }
      const parsed = JSON.parse(rawText);
      return { ok: true, model, data: parsed };
    } catch (err) {
      lastError = err;
      const status = err?.status || '';
      console.warn(`Gemini [${model}] fallback: ${status} ${err?.message || err}`);
    }
  }

  return {
    ok: false,
    error: lastError?.message || 'Gemini request failed.',
  };
}

const PRESCRIPTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    clinic_name: { type: Type.STRING },
    clinic_phone: { type: Type.STRING },
    unreadable_reason: { type: Type.STRING },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          brand_name: { type: Type.STRING },
          salt_name: { type: Type.STRING },
          strength: { type: Type.STRING },
          appearance: { type: Type.STRING },
          aliases: { type: Type.STRING },
          frequency_raw: { type: Type.STRING },
          meal_raw: { type: Type.STRING },
          ocr_confidence: { type: Type.INTEGER },
          risk_tier_hint: { type: Type.STRING },
          food_warning: { type: Type.STRING },
          instruction_en: { type: Type.STRING },
          instruction_hi: { type: Type.STRING },
          instruction_te: { type: Type.STRING },
        },
        required: [
          'brand_name',
          'salt_name',
          'strength',
          'frequency_raw',
          'meal_raw',
          'ocr_confidence',
          'food_warning',
          'instruction_en',
          'instruction_hi',
          'instruction_te',
        ],
      },
    },
  },
  required: ['clinic_name', 'items'],
};

/**
 * Reads a doctor's prescription photo dynamically via Gemini Vision.
 * Never invents or hardcodes medicines not written on the image.
 */
export async function extractPrescriptionFromImage(
  imageBuffer,
  mimeType = 'image/jpeg',
  language = 'hi-IN'
) {
  const base64Data = Buffer.from(imageBuffer).toString('base64');

  const systemInstruction = [
    'You are a careful Indian clinical prescription OCR & pharmacology reader.',
    'Read ONLY the medicines actually written or printed in the uploaded prescription image.',
    'NEVER invent, guess from a default template, or add hardcoded medicines that are absent from the image.',
    'Ignore and do NOT extract patient personal details (name, age, address) for DPDP privacy.',
    'If a medicine timing/frequency is missing on the slip, set frequency_raw and meal_raw to empty string "".',
    'Set ocr_confidence honestly (0-100): below 85 if handwriting is blurry, smeared, or ambiguous.',
    'For aliases, include comma-separated helpful keywords in English + Hinglish + Hindi/Telugu for that specific medicine (symptom/indication + salt + brand).',
    'For instruction_hi use clean natural Devanagari Hindi; for instruction_te use clean natural Telugu script; for instruction_en use simple senior-friendly English.',
    'If no readable medicines appear in the image, return items: [] and explain briefly in unreadable_reason.',
  ].join(' ');

  const prompt = `Read this doctor prescription image carefully (user language preference: ${language}). Extract clinic info (clinic_name, clinic_phone if visible) and every medication line item dynamically.`;

  const res = await generateJsonWithFallback(
    [
      {
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: base64Data,
        },
      },
      prompt,
    ],
    PRESCRIPTION_SCHEMA,
    systemInstruction
  );

  if (!res.ok) {
    return res;
  }

  const items = Array.isArray(res.data?.items) ? res.data.items : [];
  return {
    ok: true,
    model: res.model,
    clinic_name: res.data?.clinic_name || 'Scanned OPD Prescription',
    clinic_phone: res.data?.clinic_phone || '',
    unreadable_reason: res.data?.unreadable_reason || '',
    items,
  };
}

const STRIP_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    brand_name: { type: Type.STRING },
    salt_name: { type: Type.STRING },
    strength: { type: Type.STRING },
    confidence: { type: Type.INTEGER },
    raw_foil_text: { type: Type.STRING },
  },
  required: ['brand_name', 'salt_name', 'raw_foil_text', 'confidence'],
};

/**
 * Reads brand name and active generic salt printed on a medicine blister strip photo.
 */
export async function extractBlisterStripFromImage(
  imageBuffer,
  mimeType = 'image/jpeg'
) {
  const base64Data = Buffer.from(imageBuffer).toString('base64');

  const systemInstruction = [
    'You inspect Indian medicine blister strip foil photos.',
    'Read the printed brand_name, generic salt_name (active ingredient), and strength from the foil.',
    'Return ONLY what is visibly printed on the strip. Set confidence 0-100.',
  ].join(' ');

  return generateJsonWithFallback(
    [
      {
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: base64Data,
        },
      },
      'Extract the brand name, active salt composition, and dosage strength printed on this medicine blister strip.',
    ],
    STRIP_SCHEMA,
    systemInstruction
  );
}

const ASSISTANT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    matched_item_id: { type: Type.INTEGER },
    spoken_reply: { type: Type.STRING },
    english_summary: { type: Type.STRING },
    suggested_action: { type: Type.STRING },
  },
  required: ['spoken_reply', 'english_summary', 'suggested_action'],
};

function getTargetLanguageInstruction(language = 'hi-IN') {
  const lower = String(language || 'hi-IN').toLowerCase();
  if (lower.startsWith('te')) {
    return 'Respond in warm, respectful natural Telugu script (తెలుగు) suitable for a senior citizen, 1 to 3 short clear sentences.';
  }
  if (lower.startsWith('en')) {
    return 'Respond in warm, clear, simple Indian English suitable for a senior citizen, 1 to 3 short sentences.';
  }
  return 'Respond in warm, respectful natural Devanagari Hindi (हिन्दी) suitable for an Indian senior citizen ("अम्मा / जी"), 1 to 3 short clear sentences.';
}

/**
 * Grounded Gemini AI Medication Assistant:
 * Suggests and explains ONLY medications dynamically present in the active prescription.
 */
export async function generatePrescriptionAssistantReply({
  query,
  language = 'hi-IN',
  prescription,
  doseStatusMap = {},
}) {
  const regimenSummary = (prescription?.regimen_items || []).map((item) => ({
    id: item.id,
    brand_name: item.brand_name,
    salt_name: item.salt_name,
    strength: item.strength,
    appearance: item.appearance,
    meal_window: item.meal_window,
    status: item.status,
    risk_tier: item.risk_tier,
    food_warning: item.food_warning,
    instruction_en: item.instruction_en,
    taken_today: Boolean(doseStatusMap[item.id]?.taken),
    taken_at: doseStatusMap[item.id]?.log?.taken_at || null,
  }));

  const systemInstruction = [
    'You are DawaVani, a safe, empathetic Indian senior medication AI assistant.',
    'STRICT CLINICAL SAFETY RULES:',
    '1. ONLY reference or suggest medicines listed in the active prescription JSON below. NEVER recommend or invent medicines that are not on this prescription.',
    '2. If a relevant medicine has status="NEEDS_VERIFICATION", do NOT advise taking it; tell the senior clearly to call the clinic phone shown in the prescription.',
    '3. If taken_today=true for a medicine the user wants to take again, firmly warn against a double dose.',
    '4. If the user asks which medicine on their prescription is for a symptom (e.g., pain, fever, gas, sugar, BP) or what to take at morning/night, dynamically check their prescription items and answer using ONLY those items.',
    '5. If no medicine on the active prescription matches their need, clearly state that their current prescription has no medicine for that and advise consulting their doctor/clinic.',
    `6. ${getTargetLanguageInstruction(language)}`,
    '7. Keep spoken_reply natural for Sarvam text-to-speech (no markdown bullets, asterisks, or emojis).',
  ].join('\n');

  const prompt = JSON.stringify({
    patient_query: query,
    clinic_name: prescription?.clinic_name || '',
    clinic_phone: prescription?.clinic_phone || '',
    prescribed_medicines: regimenSummary,
  });

  const res = await generateJsonWithFallback(
    prompt,
    ASSISTANT_SCHEMA,
    systemInstruction
  );

  if (!res.ok) {
    return res;
  }

  const validIds = new Set(regimenSummary.map((r) => r.id));
  const rawMatchedId = Number(res.data?.matched_item_id);
  const matchedItem = validIds.has(rawMatchedId)
    ? prescription.regimen_items.find((r) => r.id === rawMatchedId) || null
    : null;

  return {
    ok: true,
    model: res.model,
    matchedItem,
    spokenReply: String(res.data?.spoken_reply || '').trim(),
    englishSummary: String(res.data?.english_summary || '').trim(),
    suggestedAction: String(res.data?.suggested_action || 'AI_GUIDANCE').trim(),
  };
}
