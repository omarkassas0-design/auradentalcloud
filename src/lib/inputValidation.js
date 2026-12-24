const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_INDIC = '۰۱۲۳۴۵۶۷۸۹';

export function normalizePhoneNumber(value) {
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

export function isValidPhoneNumber(value) {
  const normalized = normalizePhoneNumber(value);
  return !normalized || /^\+?[0-9]{7,15}$/.test(normalized);
}

export function isValidEmailAddress(value) {
  const normalized = String(value ?? '').trim();
  return !normalized || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}
