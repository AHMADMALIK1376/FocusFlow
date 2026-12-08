// Which features are live. v1 of the mobile app only ships the core study flow —
// subjects, grades, exams, flashcards, focus mode, routine/timetable and attendance
// (plus habits and the kanban board, which the owner is keeping in for v1 too).
//
// Notes, Goals, Study hours (time track) and Budget are built but not ready for other
// students yet, so they are switched off here. This is the ONLY switch: there is no
// request, header, setting or build flag that turns one back on from outside this file.
// To bring a feature back, change the line below and redeploy — nothing else needed.
//
// frontend/src/config/featureFlags.js carries the same list, for the UI (hiding nav
// items, widgets and routes). Keep the two in sync.
const DISABLED_FEATURES = new Set(['notes', 'goals', 'timetrack', 'finance']);

function isFeatureEnabled(id) {
    return !DISABLED_FEATURES.has(id);
}

module.exports = { DISABLED_FEATURES, isFeatureEnabled };
