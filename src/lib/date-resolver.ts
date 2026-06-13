const IST_TIME_ZONE = process.env.SAARTHI_TIME_ZONE || "Asia/Kolkata";

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export function resolveDate(raw: string): string {
  const value = raw.trim();
  if (!value) return value;

  const normalized = value.toLowerCase().replace(/\s+/g, " ");
  const today = istDateParts();

  if (normalized === "today") return formatDate(today.year, today.month, today.day);
  if (normalized === "tomorrow") return addDays(today, 1);
  if (normalized === "day after tomorrow") return addDays(today, 2);

  const isoMatch = normalized.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return validDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]))
      ? formatDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]))
      : value;
  }

  const dayFirstMatch = normalized.match(
    /^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)(?:[,\s]+(\d{4}))?$/,
  );
  if (dayFirstMatch) {
    return resolveNamedDate(dayFirstMatch[2], dayFirstMatch[1], dayFirstMatch[3], today.year, value);
  }

  const monthFirstMatch = normalized.match(
    /^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:[,\s]+(\d{4}))?$/,
  );
  if (monthFirstMatch) {
    return resolveNamedDate(monthFirstMatch[1], monthFirstMatch[2], monthFirstMatch[3], today.year, value);
  }

  return value;
}

function resolveNamedDate(
  monthName: string,
  dayValue: string,
  yearValue: string | undefined,
  defaultYear: number,
  fallback: string,
) {
  const month = MONTHS[monthName];
  const day = Number(dayValue);
  const year = yearValue ? Number(yearValue) : defaultYear;
  return month && validDate(year, month, day) ? formatDate(year, month, day) : fallback;
}

function istDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
}

function addDays(date: { year: number; month: number; day: number }, days: number) {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return formatDate(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

function validDate(year: number, month: number, day: number) {
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

function formatDate(year: number, month: number, day: number) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
