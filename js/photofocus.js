// Where a tall photo is cropped. Heads are usually near the top; the listed photos have their subject low down.
// Keep in step with LOW_SUBJECTS in ui/components/Journal.kt.
const LOW = { 'african-harrier-hawk': 85, 'lesser-striped-swallow': 90, 'african-snipe': 50, 'red-backed-shrike': 50 };
export const photoFocus = (id) => ({ objectPosition: `50% ${LOW[id] ?? 15}%` });
