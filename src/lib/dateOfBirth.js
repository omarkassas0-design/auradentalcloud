/**
 * Calculate completed calendar years from a stored ISO date (yyyy-mm-dd).
 * Date-only values are parsed as local calendar dates to avoid timezone shifts.
 */
export function calculateAge(birthDate, today = new Date()) {
  if (!birthDate) return null;

  let year;
  let month;
  let day;
  const match = String(birthDate).match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (match) {
    year = Number(match[1]);
    month = Number(match[2]) - 1;
    day = Number(match[3]);
  } else {
    const parsed = new Date(birthDate);
    if (Number.isNaN(parsed.getTime())) return null;
    year = parsed.getFullYear();
    month = parsed.getMonth();
    day = parsed.getDate();
  }

  const birth = new Date(year, month, day, 12);
  if (
    Number.isNaN(birth.getTime()) ||
    birth.getFullYear() !== year ||
    birth.getMonth() !== month ||
    birth.getDate() !== day
  ) return null;

  const current = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  if (birth > current) return null;

  let age = current.getFullYear() - year;
  if (
    current.getMonth() < month ||
    (current.getMonth() === month && current.getDate() < day)
  ) age -= 1;

  return age >= 0 ? age : null;
}
