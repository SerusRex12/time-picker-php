import { DIAL_SIZE, hourAt, hourPoint, minuteAt, minutePoint } from './dial.js';
import { styles } from './styles.js';
import { displayTime, formatTime, from12h, hourHasChoice, isWithin, normalizeStep, parseTime, snapMinute, to12h, } from './time.js';
const SVG_NS = 'http://www.w3.org/2000/svg';
const pad = (n) => String(n).padStart(2, '0');
const CLOCK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm.5-13H11v6l5.2 3.1.8-1.2-4.5-2.7V7z"/></svg>';
const TEMPLATE = `
<style>${styles}</style>
<button type="button" part="field" class="field" aria-haspopup="dialog"><span class="text"></span>${CLOCK_ICON}</button>
<dialog part="dialog" aria-label="Choose a time">
  <div part="header" class="header">
    <button type="button" class="seg" data-unit="hour" role="spinbutton" aria-label="Hour"></button>
    <span class="colon" aria-hidden="true">:</span>
    <button type="button" class="seg" data-unit="minute" role="spinbutton" aria-label="Minute"></button>
    <div class="period" role="group" aria-label="AM or PM">
      <button type="button" data-period="AM" aria-pressed="false">AM</button>
      <button type="button" data-period="PM" aria-pressed="false">PM</button>
    </div>
  </div>
  <svg part="dial" class="dial" viewBox="0 0 ${DIAL_SIZE} ${DIAL_SIZE}" aria-hidden="true">
    <circle class="face" cx="128" cy="128" r="124"></circle>
    <line class="hand" x1="128" y1="128" x2="128" y2="28"></line>
    <circle class="pivot" cx="128" cy="128" r="4"></circle>
    <circle class="knob" cx="128" cy="28" r="18"></circle>
    <circle class="knob-dot" cx="128" cy="28" r="2.5"></circle>
    <g class="labels"></g>
  </svg>
  <div part="actions" class="actions">
    <button type="button" part="clear" class="clear"></button>
    <button type="button" part="cancel" class="cancel"></button>
    <button type="button" part="ok" class="ok"></button>
  </div>
</dialog>`;
/**
 * <time-picker>: a clock-dial time picker. Value "HH:mm" (24-hour) or "".
 * Fires `input` and `change` on OK or Clear, `open` and
 * `close` around the dialog. Takes part in forms (name, required, min, max).
 */
export class TimePickerElement extends HTMLElement {
    static formAssociated = true;
    static observedAttributes = [
        'value',
        'format',
        'minute-step',
        'min',
        'max',
        'disabled',
        'required',
        'placeholder',
        'label',
        'ok-label',
        'cancel-label',
        'clear-label',
        'for',
    ];
    #internals;
    #root;
    #field;
    #fieldText;
    #dialog;
    #hourSeg;
    #minuteSeg;
    #periodBox;
    #dial;
    #labels;
    #ok;
    #cancel;
    #clear;
    #value = null;
    #draft = { hour: 0, minute: 0 };
    #view = 'hour';
    #dragging = false;
    #typed = '';
    #formDisabled = false;
    #hostRoot = null;
    constructor() {
        super();
        this.#internals = typeof this.attachInternals === 'function' ? this.attachInternals() : null;
        this.#root = this.attachShadow({ mode: 'open', delegatesFocus: true });
        this.#root.innerHTML = TEMPLATE;
        const $ = (sel) => this.#root.querySelector(sel);
        this.#field = $('.field');
        this.#fieldText = $('.field .text');
        this.#dialog = $('dialog');
        this.#hourSeg = $('.seg[data-unit="hour"]');
        this.#minuteSeg = $('.seg[data-unit="minute"]');
        this.#periodBox = $('.period');
        this.#dial = $('.dial');
        this.#labels = $('.labels');
        this.#ok = $('.ok');
        this.#cancel = $('.cancel');
        this.#clear = $('.clear');
        this.#field.addEventListener('click', () => this.open());
        for (const seg of [this.#hourSeg, this.#minuteSeg]) {
            seg.addEventListener('click', () => this.#setView(seg.dataset['unit']));
            seg.addEventListener('keydown', (e) => this.#onSegmentKey(e, seg.dataset['unit']));
            seg.addEventListener('blur', () => (this.#typed = ''));
        }
        this.#periodBox.addEventListener('click', (e) => {
            const p = e.target.closest('[data-period]')?.dataset['period'];
            if (p)
                this.#setPeriod(p);
        });
        this.#dial.addEventListener('pointerdown', (e) => this.#onPointerDown(e));
        this.#dial.addEventListener('pointermove', (e) => this.#dragging && this.#pick(e));
        this.#dial.addEventListener('pointerup', () => this.#onPointerUp());
        this.#dial.addEventListener('pointercancel', () => (this.#dragging = false));
        this.#ok.addEventListener('click', () => this.#commit());
        this.#cancel.addEventListener('click', () => this.close());
        this.#clear.addEventListener('click', () => this.#apply(null));
        // A modal dialog's clicks shouldn't reach the page (e.g. a clickable
        // wrapper around the field re-opening itself right after OK closes it).
        // The backdrop is part of the dialog itself, so this covers it too.
        this.#dialog.addEventListener('click', (e) => e.stopPropagation());
        // Same for keys: Escape or Enter in here must not also close or submit
        // whatever the page has around the picker. Stopping propagation leaves the
        // browser's own handling (Escape closes this dialog) as it is.
        for (const type of ['keydown', 'keyup', 'keypress']) {
            this.#dialog.addEventListener(type, (e) => e.stopPropagation());
        }
        this.#dialog.addEventListener('close', () => {
            this.#dragging = false;
            this.#typed = '';
            this.#resolveForInput()?.focus();
            this.dispatchEvent(new Event('close', { bubbles: true, composed: true }));
        });
    }
    connectedCallback() {
        this.#renderField();
        this.#syncForm();
        this.#hostRoot = this.getRootNode();
        this.#hostRoot.addEventListener('click', this.#onRootClick);
        this.#hostRoot.addEventListener('keydown', this.#onRootKeydown);
    }
    disconnectedCallback() {
        this.#hostRoot?.removeEventListener('click', this.#onRootClick);
        this.#hostRoot?.removeEventListener('keydown', this.#onRootKeydown);
        this.#hostRoot = null;
    }
    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue)
            return;
        if (name === 'value') {
            this.value = newValue;
            return;
        }
        this.#renderField();
        this.#syncForm();
        if (this.#dialog.open)
            this.#render();
    }
    // ---------- properties ----------
    /** "HH:mm" (24-hour), or "" when empty. Set "HH:mm", "h:mm AM", "" or null. */
    get value() {
        return this.#value ? formatTime(this.#value) : '';
    }
    set value(v) {
        this.#value = parseTime(v);
        this.#renderField();
        this.#syncForm();
    }
    /** The value as minutes after midnight, or null. */
    get valueAsMinutes() {
        return this.#value ? this.#value.hour * 60 + this.#value.minute : null;
    }
    get format() {
        return this.getAttribute('format') === '12' ? 12 : 24;
    }
    set format(f) {
        this.setAttribute('format', String(f === 12 ? 12 : 24));
    }
    get minuteStep() {
        return normalizeStep(Number(this.getAttribute('minute-step') ?? 1));
    }
    set minuteStep(step) {
        this.setAttribute('minute-step', String(normalizeStep(step)));
    }
    get min() {
        return this.getAttribute('min') ?? '';
    }
    set min(v) {
        this.#setOptionalAttr('min', v);
    }
    get max() {
        return this.getAttribute('max') ?? '';
    }
    set max(v) {
        this.#setOptionalAttr('max', v);
    }
    get disabled() {
        return this.hasAttribute('disabled');
    }
    set disabled(d) {
        this.toggleAttribute('disabled', !!d);
    }
    get required() {
        return this.hasAttribute('required');
    }
    set required(r) {
        this.toggleAttribute('required', !!r);
    }
    get placeholder() {
        return this.getAttribute('placeholder') ?? '--:--';
    }
    set placeholder(v) {
        this.#setOptionalAttr('placeholder', v);
    }
    /** Id of an input to attach to instead of drawing the element's own field. */
    get for() {
        return this.getAttribute('for') ?? '';
    }
    set for(v) {
        this.#setOptionalAttr('for', v);
    }
    /** True while the clock dialog is showing. */
    get isOpen() {
        return this.#dialog.open;
    }
    // ---------- form participation ----------
    get form() {
        return this.#internals?.form ?? null;
    }
    get name() {
        return this.getAttribute('name') ?? '';
    }
    get validity() {
        return this.#internals?.validity;
    }
    get validationMessage() {
        return this.#internals?.validationMessage ?? '';
    }
    get willValidate() {
        return this.#internals?.willValidate ?? false;
    }
    checkValidity() {
        return this.#internals?.checkValidity() ?? true;
    }
    reportValidity() {
        return this.#internals?.reportValidity() ?? true;
    }
    formResetCallback() {
        this.value = this.getAttribute('value');
    }
    formDisabledCallback(disabled) {
        this.#formDisabled = disabled;
        this.#renderField();
    }
    formStateRestoreCallback(state) {
        this.value = state;
    }
    // ---------- open / close ----------
    /** Opens the clock dialog on the current value (or the current time, on the step). */
    open() {
        if (this.#isDisabled() || this.#dialog.open)
            return;
        const forInput = this.#resolveForInput();
        if (forInput?.disabled)
            return;
        const source = forInput ? parseTime(forInput.value) : this.#value;
        this.#draft = source ? { ...source } : this.#startTime();
        this.#view = 'hour';
        this.#typed = '';
        this.#render();
        if (typeof this.#dialog.showModal === 'function')
            this.#dialog.showModal();
        else
            this.#dialog.setAttribute('open', '');
        this.#hourSeg.focus();
        this.dispatchEvent(new Event('open', { bubbles: true, composed: true }));
    }
    /** Closes the dialog without changing the value. */
    close() {
        if (!this.#dialog.open)
            return;
        if (typeof this.#dialog.close === 'function')
            this.#dialog.close();
        else {
            this.#dialog.removeAttribute('open');
            this.#dialog.dispatchEvent(new Event('close'));
        }
    }
    // ---------- internals ----------
    #isDisabled() {
        return this.disabled || this.#formDisabled;
    }
    /** Resolves the `for` input by id, looked up fresh each time (it may render later or be swapped). */
    #resolveForInput() {
        const forId = this.getAttribute('for');
        if (!forId)
            return null;
        const root = this.#hostRoot ?? this.getRootNode();
        const found = root.getElementById?.(forId);
        return found instanceof HTMLInputElement ? found : null;
    }
    #onRootClick = (e) => {
        if (this.#matchesForTarget(e.target))
            this.open();
    };
    #onRootKeydown = (e) => {
        const ke = e;
        if (!this.#matchesForTarget(ke.target))
            return;
        const isOpenKey = ke.key === 'Enter' || ke.key === ' ' || (ke.altKey && ke.key === 'ArrowDown');
        if (!isOpenKey)
            return;
        ke.preventDefault();
        this.open();
    };
    #matchesForTarget(target) {
        const forId = this.getAttribute('for');
        return !!forId && target instanceof HTMLElement && target.id === forId;
    }
    #setOptionalAttr(name, v) {
        if (v == null || v === '')
            this.removeAttribute(name);
        else
            this.setAttribute(name, v);
    }
    #range() {
        return [parseTime(this.getAttribute('min')), parseTime(this.getAttribute('max'))];
    }
    #inRange(t) {
        const [min, max] = this.#range();
        return isWithin(t, min, max);
    }
    #startTime() {
        const now = new Date();
        const step = this.minuteStep;
        let t = { hour: now.getHours(), minute: snapMinute(now.getMinutes(), step) };
        if (!this.#inRange(t))
            t = this.#range()[0] ?? t;
        return t;
    }
    #setView(view) {
        this.#view = view;
        this.#typed = '';
        this.#render();
    }
    #setPeriod(period) {
        const { hour12 } = to12h(this.#draft.hour);
        const hour = from12h(hour12, period);
        if (hourHasChoice(hour, this.minuteStep, ...this.#range()))
            this.#draft = { ...this.#draft, hour };
        this.#render();
    }
    #commit() {
        if (!this.#inRange(this.#draft))
            return;
        this.#apply({ ...this.#draft });
    }
    /** Stores a confirmed time (null = cleared), closes, and tells the page. */
    #apply(time) {
        this.#value = time;
        this.#renderField();
        this.#syncForm();
        this.close();
        this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        this.dispatchEvent(new Event('change', { bubbles: true }));
        const forInput = this.#resolveForInput();
        if (forInput) {
            forInput.value = this.value;
            forInput.dispatchEvent(new Event('input', { bubbles: true }));
            forInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }
    #onSegmentKey(e, unit) {
        if (e.key === 'Enter') {
            e.preventDefault();
            this.#commit();
            return;
        }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            this.#nudge(unit, e.key === 'ArrowUp' ? 1 : -1);
            return;
        }
        if (/^\d$/.test(e.key)) {
            e.preventDefault();
            this.#type(unit, e.key);
        }
    }
    #nudge(unit, dir) {
        const [min, max] = this.#range();
        const step = this.minuteStep;
        if (unit === 'hour') {
            let hour = this.#draft.hour;
            for (let i = 0; i < 24; i++) {
                hour = (hour + dir + 24) % 24;
                if (hourHasChoice(hour, step, min, max))
                    break;
            }
            this.#draft = { ...this.#draft, hour };
        }
        else {
            let minute = this.#draft.minute;
            for (let i = 0; i < 60; i++) {
                minute = (Math.floor(minute / step) * step + dir * step + 60) % 60;
                if (isWithin({ hour: this.#draft.hour, minute }, min, max))
                    break;
            }
            this.#draft = { ...this.#draft, minute };
        }
        this.#view = unit;
        this.#render();
    }
    /** Two digits fill a segment; one is enough when no second digit could follow. */
    #type(unit, digit) {
        this.#typed += digit;
        const n = Number(this.#typed);
        if (unit === 'hour') {
            const twelve = this.format === 12;
            const done = this.#typed.length === 2 || n > (twelve ? 1 : 2);
            let hour = this.#draft.hour;
            if (twelve && n >= 1 && n <= 12)
                hour = from12h(n, to12h(this.#draft.hour).period);
            else if (!twelve && n <= 23)
                hour = n;
            this.#draft = { ...this.#draft, hour };
            if (done) {
                this.#typed = '';
                this.#view = 'minute';
                this.#minuteSeg.focus();
            }
        }
        else {
            const done = this.#typed.length === 2 || n > 5;
            if (n < 60)
                this.#draft = { ...this.#draft, minute: done ? snapMinute(n, this.minuteStep) : n };
            if (done)
                this.#typed = '';
        }
        this.#render();
    }
    #onPointerDown(e) {
        e.preventDefault();
        try {
            this.#dial.setPointerCapture(e.pointerId);
        }
        catch {
            // Not every environment supports capture; dragging still works inside the dial.
        }
        this.#dragging = true;
        this.#pick(e);
    }
    #onPointerUp() {
        if (!this.#dragging)
            return;
        this.#dragging = false;
        if (this.#view === 'hour')
            this.#setView('minute');
    }
    #pick(e) {
        const rect = this.#dial.getBoundingClientRect();
        if (!rect.width || !rect.height)
            return;
        const x = ((e.clientX - rect.left) * DIAL_SIZE) / rect.width;
        const y = ((e.clientY - rect.top) * DIAL_SIZE) / rect.height;
        this.pickAt(x, y);
    }
    /** Selects what lies under a point in dial coordinates (0-256). For tests and custom input. */
    pickAt(x, y) {
        const [min, max] = this.#range();
        const step = this.minuteStep;
        if (this.#view === 'hour') {
            let hour = hourAt(x, y, this.format);
            if (this.format === 12)
                hour = from12h(hour, to12h(this.#draft.hour).period);
            if (hourHasChoice(hour, step, min, max))
                this.#draft = { ...this.#draft, hour };
        }
        else {
            const minute = minuteAt(x, y, step);
            if (isWithin({ hour: this.#draft.hour, minute }, min, max))
                this.#draft = { ...this.#draft, minute };
        }
        this.#render();
    }
    #syncForm() {
        const internals = this.#internals;
        if (!internals)
            return;
        if (this.hasAttribute('for')) {
            internals.setFormValue?.(null);
            internals.setValidity?.({});
            return;
        }
        internals.setFormValue?.(this.value || null);
        if (!internals.setValidity)
            return;
        if (this.required && !this.#value) {
            internals.setValidity({ valueMissing: true }, 'Please choose a time.', this.#field);
        }
        else if (this.#value && !this.#inRange(this.#value)) {
            internals.setValidity({ rangeOverflow: true }, 'The time is outside the allowed range.', this.#field);
        }
        else {
            internals.setValidity({});
        }
    }
    #renderField() {
        const text = this.#value ? displayTime(this.#value, this.format) : this.placeholder;
        this.#fieldText.textContent = text;
        this.#fieldText.classList.toggle('placeholder', !this.#value);
        this.#field.disabled = this.#isDisabled();
        const label = this.getAttribute('label') ?? 'Time';
        this.#field.setAttribute('aria-label', `${label}: ${this.#value ? text : 'not set'}`);
        this.#ok.textContent = this.getAttribute('ok-label') ?? 'OK';
        this.#cancel.textContent = this.getAttribute('cancel-label') ?? 'Cancel';
        this.#clear.textContent = this.getAttribute('clear-label') ?? 'Clear';
    }
    #render() {
        const { hour, minute } = this.#draft;
        const twelve = this.format === 12;
        const step = this.minuteStep;
        const [min, max] = this.#range();
        const { hour12, period } = to12h(hour);
        this.#hourSeg.textContent = pad(twelve ? hour12 : hour);
        this.#minuteSeg.textContent = pad(minute);
        this.#hourSeg.classList.toggle('active', this.#view === 'hour');
        this.#minuteSeg.classList.toggle('active', this.#view === 'minute');
        this.#hourSeg.setAttribute('aria-valuenow', String(twelve ? hour12 : hour));
        this.#hourSeg.setAttribute('aria-valuemin', twelve ? '1' : '0');
        this.#hourSeg.setAttribute('aria-valuemax', twelve ? '12' : '23');
        this.#minuteSeg.setAttribute('aria-valuenow', String(minute));
        this.#minuteSeg.setAttribute('aria-valuemin', '0');
        this.#minuteSeg.setAttribute('aria-valuemax', '59');
        this.#periodBox.hidden = !twelve;
        for (const b of this.#periodBox.querySelectorAll('[data-period]')) {
            b.setAttribute('aria-pressed', String(b.dataset['period'] === period));
        }
        const labels = [];
        let hand;
        if (this.#view === 'hour') {
            const hours = twelve ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [12, ...range(1, 11), 0, ...range(13, 23)];
            for (const h of hours) {
                const h24 = twelve ? from12h(h, period) : h;
                const p = hourPoint(h, this.format);
                labels.push({
                    text: twelve ? String(h) : h === 0 ? '00' : String(h),
                    x: p.x,
                    y: p.y,
                    inner: p.inner,
                    selected: h24 === hour,
                    disabled: !hourHasChoice(h24, step, min, max),
                });
            }
            hand = hourPoint(twelve ? hour12 : hour, this.format);
        }
        else {
            for (let m = 0; m < 60; m += 5) {
                const p = minutePoint(m);
                labels.push({
                    text: pad(m),
                    x: p.x,
                    y: p.y,
                    inner: false,
                    selected: m === minute,
                    disabled: m % step !== 0 || !isWithin({ hour, minute: m }, min, max),
                });
            }
            hand = minutePoint(minute);
        }
        const handEl = this.#dial.querySelector('.hand');
        handEl.setAttribute('x2', String(hand.x));
        handEl.setAttribute('y2', String(hand.y));
        for (const sel of ['.knob', '.knob-dot']) {
            const el = this.#dial.querySelector(sel);
            el.setAttribute('cx', String(hand.x));
            el.setAttribute('cy', String(hand.y));
        }
        this.#dial.querySelector('.knob').setAttribute('r', hand.inner ? '15' : '18');
        const offGrid = this.#view === 'minute' && minute % 5 !== 0;
        this.#dial.querySelector('.knob-dot').style.display = offGrid ? '' : 'none';
        this.#labels.replaceChildren(...labels.map((l) => {
            const t = document.createElementNS(SVG_NS, 'text');
            t.setAttribute('x', String(l.x));
            t.setAttribute('y', String(l.y));
            t.setAttribute('class', [l.inner && 'inner', l.selected && 'selected', l.disabled && 'disabled'].filter(Boolean).join(' '));
            t.textContent = l.text;
            return t;
        }));
        this.#ok.disabled = !isWithin(this.#draft, min, max);
        // Clear is for optional fields, and only when there is something to clear.
        const input = this.#resolveForInput();
        const empty = input ? !input.value : !this.#value;
        this.#clear.disabled = this.required || !!input?.required || empty;
    }
}
function range(from, to) {
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}
/** Registers the element under `name` (default "time-picker"); safe to call twice. */
export function defineTimePicker(name = 'time-picker') {
    if (!customElements.get(name))
        customElements.define(name, class extends TimePickerElement {
        });
}
