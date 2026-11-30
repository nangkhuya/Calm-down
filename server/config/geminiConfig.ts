export const DEFAULT_GEMINI_FLASH_MODEL = 'gemini-4-hydrogen';

export function getGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (configured && configured.length > 0) {
    return configured;
  }
  return DEFAULT_GEMINI_FLASH_MODEL;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}
