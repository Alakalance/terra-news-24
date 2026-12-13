import { toBengaliDigits } from './calendarHelpers';

/**
 * Staff last-seen activity, stored in site_settings.settings.staffActivity
 * (no schema change): a map of normalized email -> ISO timestamp of the
 * last time that account had the admin panel open. Written on login and
 * by a throttled heartbeat while the panel stays open (see AdminPanel /
 * recordStaffActivity in data/store). Emails + timestamps only.
 */
export type StaffActivityMap = Record<string, string>;

/** Seen within this window counts as "online" in User Management. */
export const STAFF_ONLINE_WINDOW_MS = 10 * 60 * 1000;

/** Heartbeat writes are throttled to at most one per this interval. */
export const STAFF_ACTIVITY_HEARTBEAT_MS = 5 * 60 * 1000;

export function normalizeActivityEmail(email: string | undefined | null): string {
  return (email || '').trim().toLowerCase();
}

/**
 * Keep only well-formed entries: email-like keys and parseable timestamps.
 * Keys are normalized (trim + lowercase); duplicates keep the latest time.
 * Capped to the 200 most recent entries so the settings blob stays small.
 */
export function sanitizeStaffActivity(raw: unknown): StaffActivityMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: StaffActivityMap = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const email = normalizeActivityEmail(key);
    if (!email.includes('@') || typeof value !== 'string') continue;
    const time = Date.parse(value);
    if (Number.isNaN(time)) continue;
    const iso = new Date(time).toISOString();
    if (!out[email] || iso > out[email]) out[email] = iso;
  }
  const entries = Object.entries(out).sort((a, b) => (a[1] < b[1] ? 1 : -1));
  return Object.fromEntries(entries.slice(0, 200));
}

/** Merge two activity maps, keeping the latest timestamp per email. */
export function mergeStaffActivity(
  a: StaffActivityMap | undefined | null,
  b: StaffActivityMap | undefined | null
): StaffActivityMap {
  const out: StaffActivityMap = { ...sanitizeStaffActivity(a) };
  for (const [email, iso] of Object.entries(sanitizeStaffActivity(b))) {
    if (!out[email] || iso > out[email]) out[email] = iso;
  }
  return out;
}

export function isStaffOnline(
  lastSeenIso: string | undefined,
  now: number = Date.now()
): boolean {
  if (!lastSeenIso) return false;
  const time = Date.parse(lastSeenIso);
  if (Number.isNaN(time)) return false;
  // Small clock skew (timestamp slightly in the future) still counts.
  return now - time <= STAFF_ONLINE_WINDOW_MS;
}

/**
 * Bengali (or English) last-activity label, e.g. "এইমাত্র সক্রিয়",
 * "৫ মিনিট আগে সক্রিয়", "২ ঘণ্টা আগে সক্রিয়", "৩ দিন আগে সক্রিয়",
 * "কখনো লগইন করেননি".
 */
export function formatLastActive(
  lastSeenIso: string | undefined,
  isBn: boolean,
  now: number = Date.now()
): string {
  const time = lastSeenIso ? Date.parse(lastSeenIso) : NaN;
  if (Number.isNaN(time)) {
    return isBn ? 'কখনো লগইন করেননি' : 'Never logged in';
  }
  const num = (n: number) => (isBn ? toBengaliDigits(n) : String(n));
  const diffMs = Math.max(0, now - time);
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return isBn ? 'এইমাত্র সক্রিয়' : 'Active just now';
  if (minutes < 60) {
    return isBn ? `${num(minutes)} মিনিট আগে সক্রিয়` : `Active ${num(minutes)} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return isBn ? `${num(hours)} ঘণ্টা আগে সক্রিয়` : `Active ${num(hours)} hr ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return isBn ? `${num(days)} দিন আগে সক্রিয়` : `Active ${num(days)} day${days === 1 ? '' : 's'} ago`;
  }
  const months = Math.floor(days / 30);
  if (months < 12) {
    return isBn ? `${num(months)} মাস আগে সক্রিয়` : `Active ${num(months)} month${months === 1 ? '' : 's'} ago`;
  }
  const years = Math.floor(months / 12);
  return isBn ? `${num(years)} বছর আগে সক্রিয়` : `Active ${num(years)} year${years === 1 ? '' : 's'} ago`;
}
