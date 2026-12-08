// Mirrors backend/config/featureFlags.js. v1 of the mobile app only ships the core
// study flow — Notes, Goals, Study hours (time track) and Budget are built but not
// in v1 yet, so they are off here too.
//
// This is a plain build-time list, not a setting: there is no storage key, context
// value or runtime toggle that flips an entry — a student opening devtools and
// setting something in localStorage or calling a function in the console has
// nothing here to change. The nav, the widget picker and the routes below all read
// from this same list, and the backend blocks the matching API routes outright
// (backend/middleware/featureFlag.js), so hiding the UI is not the only thing
// standing in the way. Only changing this file (and its backend twin) and
// redeploying brings a feature back.
export const DISABLED_FEATURES = new Set(['notes', 'goals', 'timetrack', 'finance']);

export function isFeatureEnabled(id) {
  return !DISABLED_FEATURES.has(id);
}
