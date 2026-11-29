import { GoogleGenAI, Type } from '@google/genai';
import { getRuntimeConfig } from '../utils/config.js';

let cachedClient = null;
let cachedApiKey = null;

function getGeminiClient() {
  const { hasGeminiKey } = getRuntimeConfig();
  if (!hasGeminiKey) {
    return null;
  }
  const apiKey = process.env.GEMINI_API_KEY.trim();
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

const GEMINI_MISSING_RESPONSE = {
  keyMissing: true,
  errorCode: 'GEMINI_KEY_NOT_SET',
  message:
    'GEMINI_API_KEY not set — add your key in .env for live OCR, or test with the 3 pre-loaded prescriptions.',
};

const PRESCRIPTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    clinic_name: { type: Type.STRING },
    clinic_phone: { type: Type.STRING },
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
        },
        required: ['brand_name', 'salt_name', 'ocr_confidence'],
      },
    },
  },
  required: ['clinic_name', 'items'],
};

const STRIP_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    brand_name: { type: Type.STRING },
    salt_name: { type: Type.STRING },
    strength: { type: Type.STRING },
    ocr_confidence: { type: Type.INTEGER },
  },
  required: ['brand_name', 'salt_name', 'ocr_confidence'],
};

/**
 * Extracts structured Indian OPD prescription medicines from an uploaded slip photo.
 */
export async function extractPrescriptionFromImage(
  imageBuffer,
  mimeType = 'image/jpeg'
) {
  const ai = getGeminiClient();
  if (!ai) {
    return { ...GEMINI_MISSING_RESPONSE };
  }

  try {
    const { geminiModel } = getRuntimeConfig();
    const response = await ai.models.generateContent({
      model: geminiModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: [
                'You are a clinical pharmacist OCR extractor for Indian OPD prescriptions.',
                'Extract clinic_name, clinic_phone (if present, else ""), and every medicine line.',
                'Rules:',
                '1. salt_name MUST be the lowercase generic active pharmaceutical salt (e.g., "pantoprazole + domperidone", "metformin").',
                '2. Do NOT invent or guess omitted meal timings or frequencies — leave frequency_raw and meal_raw as "" if not explicitly written.',
                '3. Give an honest integer ocr_confidence (0-100); set below 80 if handwriting is blurry, smudged, or ambiguous.',
              ].join('\n'),
            },
            {
              inlineData: {
                data: imageBuffer.toString('base64'),
                mimeType: mimeType || 'image/jpeg',
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: PRESCRIPTION_SCHEMA,
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    return {
      ok: true,
      clinic_name: parsed.clinic_name || 'Scanned OPD Clinic',
      clinic_phone: parsed.clinic_phone || '',
      items: Array.isArray(parsed.items) ? parsed.items : [],
    };
  } catch (error) {
    console.warn('Gemini prescription OCR error:', error.message);
    return {
      ok: false,
      error: true,
      errorCode: 'GEMINI_OCR_FAILED',
      message: error.message || 'Failed to read prescription image.',
    };
  }
}

/**
 * Extracts brand_name, salt_name, strength, and confidence from a medicine blister foil photo.
 */
export async function extractBlisterStripFromImage(
  imageBuffer,
  mimeType = 'image/jpeg'
) {
  const ai = getGeminiClient();
  if (!ai) {
    return { ...GEMINI_MISSING_RESPONSE };
  }

  try {
    const { geminiModel } = getRuntimeConfig();
    const response = await ai.models.generateContent({
      model: geminiModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: 'Read this medicine blister strip/foil photo and return JSON with brand_name, lowercase active salt_name, strength, and integer ocr_confidence (0-100).',
            },
            {
              inlineData: {
                data: imageBuffer.toString('base64'),
                mimeType: mimeType || 'image/jpeg',
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: STRIP_SCHEMA,
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    return {
      ok: true,
      brand_name: parsed.brand_name || '',
      salt_name: (parsed.salt_name || '').toLowerCase(),
      strength: parsed.strength || '',
      ocr_confidence: Number(parsed.ocr_confidence ?? 0),
    };
  } catch (error) {
    console.warn('Gemini blister strip OCR error:', error.message);
    return {
      ok: false,
      error: true,
      errorCode: 'GEMINI_STRIP_OCR_FAILED',
      message: error.message || 'Failed to read blister strip image.',
    };
  }
}

/**
 * Rephrases ONLY verified non-blocking clinical facts into warm, simple
 * native Devanagari Hindi (hi-IN) or native Telugu (te-IN) sentences.
 * Returns null if Gemini key is absent or on any error.
 */
export async function renderGroundedDialectReply(
  verifiedFacts,
  language = 'hi-IN'
) {
  const ai = getGeminiClient();
  if (!ai) {
    return null;
  }

  try {
    const { geminiModel } = getRuntimeConfig();
    const isTelugu = String(language || '').toLowerCase().startsWith('te');
    const isEnglish = String(language || '').toLowerCase().startsWith('en');
    const targetLangInstruction = isTelugu
      ? 'Respond ONLY in natural, respectful NATIVE Telugu script (తెలుగు లిపి). Never use Romanized Telugu.'
      : isEnglish
        ? 'Respond ONLY in warm, simple English for an elderly patient.'
        : 'Respond ONLY in natural, respectful NATIVE Devanagari Hindi script (देवनागरी लिपि). Never use Romanized Hinglish.';

    const response = await ai.models.generateContent({
      model: geminiModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: [
                'You are DawaVani, a warm medication helper for elderly Indian patients.',
                targetLangInstruction,
                'Rephrase ONLY the verified facts below into 1-2 short, clear, jargon-free sentences.',
                'Do NOT add new medical claims, dosages, or timings beyond these facts.',
                `Verified facts: ${JSON.stringify(verifiedFacts)}`,
              ].join('\n'),
            },
          ],
        },
      ],
    });

    const text = (response.text || '').trim();
    return text || null;
  } catch (error) {
    console.warn('Gemini dialect reply fallback:', error.message);
    return null;
  }
}
