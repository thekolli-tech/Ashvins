export type Meridiem = 'AM' | 'PM';

export interface TwelveHourTime {
  hour12: number; // 1..12
  minute: number; // 0..59
  meridiem: Meridiem;
}

/**
 * Converts a 12-hour clock selection (1-12, 0-59, AM/PM) into a zero-padded
 * 24-hour HH:mm string suitable for backend storage and AlarmManager scheduling.
 */
export function to24HourString(time: TwelveHourTime): string {
  const h = Math.floor(time.hour12);
  const m = Math.floor(time.minute);
  if (h < 1 || h > 12 || m < 0 || m > 59) {
    throw new Error('Invalid 12-hour time.');
  }
  const hour24 = time.meridiem === 'AM' ? (h === 12 ? 0 : h) : h === 12 ? 12 : h + 12;
  return `${String(hour24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Parses a 24-hour HH:mm string into 12-hour clock components for editing/display.
 */
export function from24HourString(hhmm: string): TwelveHourTime {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) {
    return { hour12: 8, minute: 0, meridiem: 'AM' };
  }
  const hour24 = Number(match[1]);
  const minute = Number(match[2]);
  if (hour24 < 0 || hour24 > 23 || minute < 0 || minute > 59) {
    return { hour12: 8, minute: 0, meridiem: 'AM' };
  }
  if (hour24 === 0) return { hour12: 12, minute, meridiem: 'AM' };
  if (hour24 < 12) return { hour12: hour24, minute, meridiem: 'AM' };
  if (hour24 === 12) return { hour12: 12, minute, meridiem: 'PM' };
  return { hour12: hour24 - 12, minute, meridiem: 'PM' };
}

/**
 * Formats a 24-hour HH:mm string into human-friendly 12-hour display (e.g. "8:30 AM").
 */
export function format12HourDisplay(hhmm: string): string {
  const { hour12, minute, meridiem } = from24HourString(hhmm);
  return `${hour12}:${String(minute).padStart(2, '0')} ${meridiem}`;
}

/**
 * Adds a 24-hour HH:mm time to a list without duplicates, sorted chronologically.
 */
export function addUniqueSortedTime(list: readonly string[], hhmm: string): string[] {
  const next = Array.from(new Set([...list, hhmm]));
  return next.sort();
}
