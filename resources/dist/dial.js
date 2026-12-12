import { normalizeStep } from './time.js';
/** The dial is drawn in a square viewBox of this size. */
export const DIAL_SIZE = 256;
const CENTER = DIAL_SIZE / 2;
export const OUTER_RADIUS = 100;
export const INNER_RADIUS = 64;
/** Degrees clockwise from 12 o'clock, 0 <= a < 360, for a point in dial coordinates. */
export function angleOf(x, y) {
    const deg = (Math.atan2(x - CENTER, CENTER - y) * 180) / Math.PI;
    return (deg + 360) % 360;
}
function pointAt(angle, radius, inner = false) {
    const rad = (angle * Math.PI) / 180;
    return { x: CENTER + radius * Math.sin(rad), y: CENTER - radius * Math.cos(rad), inner };
}
/**
 * The hour under a dial point. 24-hour: outer ring 1-12 (12 on top), inner
 * ring 13-23 with 00 on top. 12-hour: 1-12 (the caller applies AM/PM).
 */
export function hourAt(x, y, format) {
    const index = Math.round(angleOf(x, y) / 30) % 12;
    if (format === 12)
        return index === 0 ? 12 : index;
    const r = Math.hypot(x - CENTER, y - CENTER);
    const inner = r < (OUTER_RADIUS + INNER_RADIUS) / 2;
    if (inner)
        return index === 0 ? 0 : index + 12;
    return index === 0 ? 12 : index;
}
/** The minute under a dial point, rounded to the step. */
export function minuteAt(x, y, step) {
    const s = normalizeStep(step);
    const raw = Math.round(angleOf(x, y) / 6) % 60;
    const snapped = Math.round(raw / s) * s;
    return snapped >= 60 ? 0 : snapped;
}
/** Where an hour sits on the dial (12-hour callers pass 1-12). */
export function hourPoint(hour, format) {
    const angle = (hour % 12) * 30;
    const inner = format === 24 && (hour === 0 || hour > 12);
    return pointAt(angle, inner ? INNER_RADIUS : OUTER_RADIUS, inner);
}
export function minutePoint(minute) {
    return pointAt(minute * 6, OUTER_RADIUS);
}
