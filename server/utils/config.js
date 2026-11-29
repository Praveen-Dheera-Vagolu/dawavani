/**
 * Validates that an API key is configured and not a placeholder value.
 */
export function isValidApiKey(val) {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed.length < 10) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('your_') || lower.includes('placeholder')) return false;
  return true;
}

/**
 * Returns live/demo runtime configuration without requiring .env or API keys.
 */
export function getRuntimeConfig() {
  const hasGeminiKey = isValidApiKey(process.env.GEMINI_API_KEY);
  const hasSarvamKey = isValidApiKey(process.env.SARVAM_API_KEY);
  const mode = hasGeminiKey && hasSarvamKey ? 'live' : 'demo';

  return {
    hasGeminiKey,
    hasSarvamKey,
    mode,
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  };
}
