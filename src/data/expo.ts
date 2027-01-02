// The notice leaves the site by itself at midnight after the last day, Cairo time (UTC+2 in January).
const EXPO_ENDS_AT = Date.UTC(2027, 0, 12, 22, 0, 0);

export const EXPO_MAP_URL =
  'https://www.google.com/maps/search/?api=1&query=Egypt+International+Exhibition+Center+New+Cairo';

export function isExpoNoticeActive(now: Date = new Date()): boolean {
  return now.getTime() < EXPO_ENDS_AT;
}
