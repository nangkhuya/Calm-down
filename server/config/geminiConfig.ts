export const DEFAULT_GEMINI_FLASH_MODEL = 'gemini-4-hydrogen';

const UNSUPPORTED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
  'gemini-2.5-flash',
]);

export function getGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (configured && configured.length > 0 && !UNSUPPORTED_MODELS.has(configured)) {
    return configured;
  }
  return DEFAULT_GEMINI_FLASH_MODEL;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}
