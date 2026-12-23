const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** A small shared limit that protects a public demo. */
export function createLimiter({ perMinute, perDay }, now = Date.now) {
  let calls = [];
  return () => {
    const time = now();
    calls = calls.filter((call) => time - call < DAY);
    if (calls.length >= perDay || calls.filter((call) => time - call < MINUTE).length >= perMinute) return false;
    calls.push(time);
    return true;
  };
}
