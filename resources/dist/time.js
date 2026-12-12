const pad = (n) => String(n).padStart(2, '0');
/**
 * Reads "H:mm", "HH:mm", "HH:mm:ss" (seconds ignored) and "h:mm AM/PM"
 * (any case, space optional). Anything else, or an impossible time, is null.
 */
export function parseTime(value) {
    if (value == null)
        return null;
    const m = /^\s*(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*([aApP][mM])?\s*$/.exec(value);
    if (!m)
        return null;
    let hour = Number(m[1]);
    const minute = Number(m[2]);
    const period = m[3]?.toUpperCase();
    if (minute > 59)
        return null;
    if (period) {
        if (hour < 1 || hour > 12)
            return null;
        hour = from12h(hour, period);
    }
    else if (hour > 23) {
        return null;
    }
    return { hour, minute };
}
/** "HH:mm", the value format of the element and of <input type="time">. */
export function formatTime(t) {
    return `${pad(t.hour)}:${pad(t.minute)}`;
}
/** What the field shows: "HH:mm", or "h:mm AM" in 12-hour format. */
export function displayTime(t, format) {
    if (format === 24)
        return formatTime(t);
    const { hour12, period } = to12h(t.hour);
    return `${hour12}:${pad(t.minute)} ${period}`;
}
export function to12h(hour) {
    return { hour12: hour % 12 === 0 ? 12 : hour % 12, period: hour < 12 ? 'AM' : 'PM' };
}
export function from12h(hour12, period) {
    const h = hour12 % 12;
    return period === 'PM' ? h + 12 : h;
}
export const toMinutes = (t) => t.hour * 60 + t.minute;
export function fromMinutes(total) {
    const n = ((Math.round(total) % 1440) + 1440) % 1440;
    return { hour: Math.floor(n / 60), minute: n % 60 };
}
/** Nearest multiple of `step` (1-60), kept within 0-59. */
export function snapMinute(minute, step) {
    const s = normalizeStep(step);
    const snapped = Math.round(minute / s) * s;
    return snapped >= 60 ? 60 - s : snapped;
}
export function normalizeStep(step) {
    const s = Math.trunc(Number(step));
    return Number.isFinite(s) && s >= 1 && s <= 60 ? s : 1;
}
/**
 * Inside [min, max], both ends included. When min is later than max the range
 * runs overnight (e.g. 22:00-06:00). A missing end does not limit.
 */
export function isWithin(t, min, max) {
    const v = toMinutes(t);
    const lo = min ? toMinutes(min) : null;
    const hi = max ? toMinutes(max) : null;
    if (lo != null && hi != null && lo > hi)
        return v >= lo || v <= hi;
    return (lo == null || v >= lo) && (hi == null || v <= hi);
}
/** Can any minute of this hour (on the step grid) be chosen within the range? */
export function hourHasChoice(hour, step, min, max) {
    const s = normalizeStep(step);
    for (let minute = 0; minute < 60; minute += s) {
        if (isWithin({ hour, minute }, min, max))
            return true;
    }
    return false;
}
