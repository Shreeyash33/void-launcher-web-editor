import type { CustomWidgetDefinition } from "./model";

/**
 * Starter widgets are ordinary custom WebView widgets: self-contained HTML,
 * CSS and JavaScript with no network, storage or bridge access. They are a
 * starting point, not a separate runtime.
 */
export interface WidgetTemplate {
  key: string;
  name: string;
  description: string;
  colSpan: number;
  rowSpan: number;
  minColSpan: number;
  minRowSpan: number;
  allowOverlap: boolean;
  html: string;
  css: string;
  js: string;
}

const CARD_CSS = `
.void-card {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid #2f2f2f;
  background: #141414;
  color: #ededed;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  overflow: hidden;
}
.void-label {
  margin: 0;
  font-size: 9px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #8a837a;
}
`;

export const WIDGET_TEMPLATES: WidgetTemplate[] = [
  {
    key: "clock",
    name: "Clock",
    description: "Live time and date, updated every second.",
    colSpan: 4,
    rowSpan: 2,
    minColSpan: 1,
    minRowSpan: 1,
    allowOverlap: true,
    html: `<div class="void-card void-clock">
  <div class="void-time" id="void-time">--:--</div>
  <div class="void-date" id="void-date">&nbsp;</div>
</div>`,
    css: `${CARD_CSS}
.void-clock {
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.void-time {
  font-size: clamp(26px, 18vw, 44px);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}
.void-date {
  margin-top: 6px;
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #a8a29a;
}
`,
    js: `(function () {
  var time = document.getElementById("void-time");
  var date = document.getElementById("void-date");
  function tick() {
    var now = new Date();
    time.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    date.textContent = now.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
  }
  tick();
  setInterval(tick, 1000);
})();`,
  },
  {
    key: "week",
    name: "Week strip",
    description: "Seven day markers with today highlighted.",
    colSpan: 5,
    rowSpan: 2,
    minColSpan: 2,
    minRowSpan: 1,
    allowOverlap: true,
    html: `<div class="void-card void-week-card">
  <p class="void-label">This week</p>
  <div class="void-week" id="void-week"></div>
</div>`,
    css: `${CARD_CSS}
.void-week-card {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
}
.void-week {
  display: flex;
  gap: 4px;
}
.void-day {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 5px 0;
  border-radius: 8px;
  background: #1b1b1b;
  color: #a8a29a;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.04em;
}
.void-day b {
  display: block;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: #3a3a3a;
}
.void-day.is-today {
  background: #e6e2d8;
  color: #080808;
}
.void-day.is-today b {
  background: #080808;
}
`,
    js: `(function () {
  var host = document.getElementById("void-week");
  var names = ["M", "T", "W", "T", "F", "S", "S"];
  var today = new Date().getDay();
  var monday = (today + 6) % 7;
  for (var i = 0; i < names.length; i += 1) {
    var cell = document.createElement("div");
    cell.className = "void-day" + (i === monday ? " is-today" : "");
    cell.innerHTML = "<b></b><span>" + names[i] + "</span>";
    host.appendChild(cell);
  }
})();`,
  },
  {
    key: "quote",
    name: "Quote",
    description: "A calm, static quote card.",
    colSpan: 4,
    rowSpan: 3,
    minColSpan: 2,
    minRowSpan: 2,
    allowOverlap: true,
    html: `<div class="void-card void-quote">
  <p class="void-label">Pause</p>
  <p class="void-quote-text">The quieter you become, the more you are able to hear.</p>
  <p class="void-quote-by">Ram Dass</p>
</div>`,
    css: `${CARD_CSS}
.void-quote {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: linear-gradient(150deg, #1a1a1a, #101010);
}
.void-quote-text {
  margin: 8px 0 6px;
  font-size: 13px;
  line-height: 1.45;
  font-weight: 500;
  color: #ededed;
}
.void-quote-by {
  margin: 0;
  font-size: 9px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #8a837a;
}
`,
    js: "",
  },
  {
    key: "progress",
    name: "Progress ring",
    description: "A percentage ring driven by one editable constant.",
    colSpan: 3,
    rowSpan: 3,
    minColSpan: 2,
    minRowSpan: 2,
    allowOverlap: true,
    html: `<div class="void-card void-progress">
  <div class="void-ring" id="void-ring" style="--progress: 68">
    <div class="void-ring-hole"></div>
  </div>
  <div class="void-ring-meta">
    <span class="void-ring-value" id="void-ring-value">68%</span>
    <span class="void-label">Weekly goal</span>
  </div>
</div>`,
    css: `${CARD_CSS}
.void-progress {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.void-ring {
  position: relative;
  width: 72px;
  height: 72px;
  border-radius: 999px;
  background: conic-gradient(#e6e2d8 calc(var(--progress) * 1%), #2a2a2a 0);
}
.void-ring-hole {
  position: absolute;
  inset: 9px;
  border-radius: 999px;
  background: #141414;
}
.void-ring-meta {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.void-ring-value {
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
`,
    js: `(function () {
  // Change this value to update the ring.
  var percent = 68;
  percent = Math.max(0, Math.min(100, Math.round(percent)));
  document.getElementById("void-ring").style.setProperty("--progress", String(percent));
  document.getElementById("void-ring-value").textContent = percent + "%";
})();`,
  },
  {
    key: "checklist",
    name: "Checklist",
    description: "Three tappable tasks. State resets on reload.",
    colSpan: 5,
    rowSpan: 3,
    minColSpan: 2,
    minRowSpan: 2,
    allowOverlap: true,
    html: `<div class="void-card void-checklist">
  <p class="void-label">Today</p>
  <button type="button" class="void-task" aria-pressed="false"><span class="void-box"></span><span>Water the plants</span></button>
  <button type="button" class="void-task" aria-pressed="false"><span class="void-box"></span><span>Read ten pages</span></button>
  <button type="button" class="void-task" aria-pressed="false"><span class="void-box"></span><span>Walk outside</span></button>
</div>`,
    css: `${CARD_CSS}
.void-checklist {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.void-task {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: #d6d1c8;
  font-family: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.void-box {
  flex: 0 0 auto;
  width: 13px;
  height: 13px;
  border-radius: 4px;
  border: 1px solid #4a4a4a;
  background: #0b0b0b;
}
.void-task[aria-pressed="true"] {
  color: #6b6157;
}
.void-task[aria-pressed="true"] span:last-child {
  text-decoration: line-through;
}
.void-task[aria-pressed="true"] .void-box {
  border-color: #e6e2d8;
  background: #e6e2d8;
}
.void-task:focus-visible {
  outline: 2px solid #e6e2d8;
  outline-offset: 2px;
}
`,
    js: `(function () {
  var tasks = document.querySelectorAll(".void-task");
  for (var i = 0; i < tasks.length; i += 1) {
    tasks[i].addEventListener("click", function () {
      var next = this.getAttribute("aria-pressed") !== "true";
      this.setAttribute("aria-pressed", next ? "true" : "false");
    });
  }
})();`,
  },
  {
    key: "stat",
    name: "Stat card",
    description: "A headline number with a small bar chart.",
    colSpan: 4,
    rowSpan: 3,
    minColSpan: 2,
    minRowSpan: 2,
    allowOverlap: true,
    html: `<div class="void-card void-stat">
  <p class="void-label">Current streak</p>
  <p class="void-stat-value">12<span class="void-stat-unit">days</span></p>
  <div class="void-bars" aria-hidden="true">
    <span style="height: 34%"></span>
    <span style="height: 52%"></span>
    <span style="height: 40%"></span>
    <span style="height: 71%"></span>
    <span style="height: 58%"></span>
    <span style="height: 88%"></span>
    <span style="height: 100%"></span>
  </div>
</div>`,
    css: `${CARD_CSS}
.void-stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.void-stat-value {
  margin: 2px 0 0;
  font-size: 34px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}
.void-stat-unit {
  margin-left: 5px;
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #8a837a;
}
.void-bars {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 34px;
  margin-top: auto;
}
.void-bars span {
  flex: 1 1 0;
  min-height: 3px;
  border-radius: 3px 3px 1px 1px;
  background: #e6e2d8;
  opacity: 0.85;
}
.void-bars span:last-child {
  opacity: 1;
}
`,
    js: "",
  },
];

export function widgetIdForTemplate(template: WidgetTemplate, existingIds: string[]): string {
  const base = `starter-${template.key}`;
  if (!existingIds.includes(base)) return base;
  let index = 2;
  while (existingIds.includes(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}

export function widgetFromTemplate(
  template: WidgetTemplate,
  existingIds: string[],
): CustomWidgetDefinition {
  return {
    id: widgetIdForTemplate(template, existingIds),
    name: template.name,
    runtime: "WEBVIEW",
    colSpan: template.colSpan,
    rowSpan: template.rowSpan,
    minColSpan: template.minColSpan,
    minRowSpan: template.minRowSpan,
    allowResize: true,
    allowOverlap: template.allowOverlap,
    html: template.html,
    css: template.css,
    js: template.js,
  };
}
