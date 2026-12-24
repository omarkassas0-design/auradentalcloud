const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_INDIC = '۰۱۲۳۴۵۶۷۸۹';

export function normalizePhoneNumber(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/[٠-٩۰-۹]/g, (digit) => {
      const arabicIndex = ARABIC_INDIC.indexOf(digit);
      if (arabicIndex >= 0) return String(arabicIndex);
      const persianIndex = PERSIAN_INDIC.indexOf(digit);
      return persianIndex >= 0 ? String(persianIndex) : digit;
    })
    .replace(/[\s().-]/g, '');
}

export function isValidPhoneNumber(value: unknown): boolean {
  const normalized = normalizePhoneNumber(value);
  return !normalized || /^\+?[0-9]{7,15}$/.test(normalized);
}

export function isValidEmailAddress(value: unknown): boolean {
  const normalized = String(value ?? '').trim();
  return !normalized || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}
