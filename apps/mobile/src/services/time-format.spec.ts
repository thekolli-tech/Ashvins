import {
  addUniqueSortedTime,
  format12HourDisplay,
  from24HourString,
  to24HourString,
} from './time-format';
import { computeNextTriggerMillis } from './native-reminder-engine';

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  NativeModules: {},
}));

describe('12-hour clock time conversion', () => {
  it.each([
    [{ hour12: 12, minute: 0, meridiem: 'AM' as const }, '00:00', '12:00 AM'],
    [{ hour12: 12, minute: 0, meridiem: 'PM' as const }, '12:00', '12:00 PM'],
    [{ hour12: 1, minute: 0, meridiem: 'AM' as const }, '01:00', '1:00 AM'],
    [{ hour12: 1, minute: 0, meridiem: 'PM' as const }, '13:00', '1:00 PM'],
    [{ hour12: 8, minute: 30, meridiem: 'AM' as const }, '08:30', '8:30 AM'],
    [{ hour12: 8, minute: 30, meridiem: 'PM' as const }, '20:30', '8:30 PM'],
    [{ hour12: 11, minute: 59, meridiem: 'PM' as const }, '23:59', '11:59 PM'],
  ])('converts %o <-> %s (%s)', (input, expected24, expectedLabel) => {
    expect(to24HourString(input)).toBe(expected24);
    expect(from24HourString(expected24)).toEqual(input);
    expect(format12HourDisplay(expected24)).toBe(expectedLabel);
  });

  it('handles midnight rollover correctly for AlarmManager trigger millis', () => {
    const now = new Date('2026-12-31T23:50:00');
    const trigger12am = new Date(computeNextTriggerMillis('00:00', now)!);
    expect(trigger12am.getFullYear()).toBe(2027);
    expect(trigger12am.getMonth()).toBe(0);
    expect(trigger12am.getDate()).toBe(1);
    expect(trigger12am.getHours()).toBe(0);
    expect(trigger12am.getMinutes()).toBe(0);
  });

  it('deduplicates and sorts multiple daily reminder times chronologically', () => {
    const first = addUniqueSortedTime(['20:30'], '08:30');
    const second = addUniqueSortedTime(first, '00:00');
    const third = addUniqueSortedTime(second, '08:30');
    expect(third).toEqual(['00:00', '08:30', '20:30']);
  });
});
