/** Formats an API time string (HH:mm or HH:mm:ss) into 12-hour AM/PM display. */
export function formatEventTime(value: string | null | undefined): string {
  if (!value) {
    return '--';
  }
  const parts = value.split(':');
  if (parts.length < 2) {
    return value;
  }
  const hourNum = Number(parts[0]);
  const minute = parts[1];
  if (Number.isNaN(hourNum)) {
    return value;
  }
  const period = hourNum >= 12 ? 'PM' : 'AM';
  const hour12 = hourNum % 12 === 0 ? 12 : hourNum % 12;
  return `${hour12}:${minute} ${period}`;
}

/** Returns local current date formatted as YYYY-MM-DD. */
export function getTodayDateString(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** True when the event date is strictly before today (YYYY-MM-DD). */
export function isEventExpired(
  eventDate: string | null | undefined,
  today: string = getTodayDateString()
): boolean {
  const day = eventDate?.substring(0, 10) ?? '';
  return day.length > 0 && day < today;
}

/** True when an event status is Published or Approved. */
export function isPublicEventStatus(status: string | null | undefined): boolean {
  const normalized = (status ?? '').trim().toLowerCase();
  return normalized === 'published' || normalized === 'approved';
}
