/**
 * Shadow DOM styles. Theme with the custom properties below (set them on the
 * element or any ancestor); restyle details with ::part(). Dark defaults
 * apply under prefers-color-scheme: dark, but an explicit --tp-* set from
 * outside always wins (outer-tree rules beat a shadow tree's own :host at
 * equal specificity), light or dark.
 */
export const styles = /* css */ `
:host {
  --tp-primary: #2563eb;
  --tp-on-primary: #ffffff;
  --tp-surface: #ffffff;
  --tp-on-surface: #1f2328;
  --tp-muted: #6b7280;
  --tp-border: #d0d7de;
  --tp-dial-bg: #eef1f5;
  --tp-segment-bg: #eef1f5;
  --tp-segment-active-bg: color-mix(in srgb, var(--tp-primary) 18%, var(--tp-surface));
  --tp-segment-active-color: color-mix(in srgb, var(--tp-primary) 70%, black);
  --tp-radius: 8px;
  --tp-font: inherit;
  --tp-backdrop: rgba(0, 0, 0, 0.32);
  --tp-shadow: 0 10px 30px rgba(0, 0, 0, 0.18);

  color-scheme: light dark;
  display: inline-block;
  font-family: var(--tp-font);
  color: var(--tp-on-surface);
}
@media (prefers-color-scheme: dark) {
  :host {
    --tp-primary: #3b82f6;
    --tp-on-primary: #ffffff;
    --tp-surface: #20242b;
    --tp-on-surface: #e6e8eb;
    --tp-muted: #9aa3af;
    --tp-border: #3a3f47;
    --tp-dial-bg: #262b33;
    --tp-segment-bg: #262b33;
    --tp-segment-active-bg: color-mix(in srgb, var(--tp-primary) 28%, var(--tp-surface));
    --tp-segment-active-color: color-mix(in srgb, var(--tp-primary) 55%, white);
    --tp-backdrop: rgba(0, 0, 0, 0.55);
    --tp-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  }
}
:host([hidden]) { display: none; }
:host([for]) .field { display: none; }

button { font: inherit; color: inherit; }

.field {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 7.5em;
  width: 100%;
  box-sizing: border-box;
  padding: 6px 10px;
  background: var(--tp-surface);
  border: 1px solid var(--tp-border);
  border-radius: var(--tp-radius);
  cursor: pointer;
  text-align: left;
}
.field:focus-visible { outline: 2px solid var(--tp-primary); outline-offset: 1px; }
.field .placeholder { color: var(--tp-muted); }
.field svg { flex: none; width: 1.1em; height: 1.1em; fill: currentColor; opacity: 0.7; }
:host([disabled]) .field { cursor: default; opacity: 0.55; }

dialog {
  padding: 20px;
  border: 0;
  border-radius: calc(var(--tp-radius) * 1.5);
  background: var(--tp-surface);
  color: var(--tp-on-surface);
  box-shadow: var(--tp-shadow);
  width: min(320px, calc(100vw - 32px));
  box-sizing: border-box;
}
dialog::backdrop { background: var(--tp-backdrop); }

.header {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-bottom: 16px;
}
.seg {
  min-width: 2.2em;
  padding: 4px 8px;
  border: 2px solid transparent;
  border-radius: var(--tp-radius);
  background: var(--tp-segment-bg);
  font-size: 44px;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.seg.active {
  background: var(--tp-segment-active-bg);
  color: var(--tp-segment-active-color);
  border-color: var(--tp-primary);
}
.seg:focus-visible { outline: 2px solid var(--tp-primary); outline-offset: 2px; }
/* The active box already has a border; the dialog focuses it on open. */
.seg.active:focus-visible { outline: none; }
.colon { font-size: 40px; }
.period { display: flex; flex-direction: column; gap: 4px; margin-left: 6px; }
.period[hidden] { display: none; }
.period button {
  padding: 3px 8px;
  border: 1px solid var(--tp-border);
  border-radius: var(--tp-radius);
  background: transparent;
  font-size: 13px;
  cursor: pointer;
}
.period button[aria-pressed="true"] {
  background: var(--tp-segment-active-bg);
  color: var(--tp-segment-active-color);
  border-color: var(--tp-primary);
}

.dial { display: block; width: 100%; height: auto; touch-action: none; user-select: none; cursor: pointer; }
.dial .face { fill: var(--tp-dial-bg); }
.dial .hand { stroke: var(--tp-primary); stroke-width: 2; }
.dial .pivot, .dial .knob { fill: var(--tp-primary); }
.dial .knob-dot { fill: var(--tp-on-primary); }
.dial text {
  fill: var(--tp-on-surface);
  font-size: 15px;
  text-anchor: middle;
  dominant-baseline: central;
  pointer-events: none;
}
.dial text.inner { font-size: 13px; }
.dial text.selected { fill: var(--tp-on-primary); }
.dial text.disabled { opacity: 0.3; }

.actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
.actions button {
  min-width: 80px;
  padding: 7px 14px;
  border-radius: var(--tp-radius);
  border: 1px solid var(--tp-primary);
  background: transparent;
  color: var(--tp-primary);
  font-weight: 600;
  cursor: pointer;
}
.actions .clear { margin-right: auto; }
.actions .ok { background: var(--tp-primary); color: var(--tp-on-primary); }
.actions button:disabled { opacity: 0.45; cursor: default; }
`;
