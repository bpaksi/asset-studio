// The whole page: HTML, CSS and a small plain script. Nothing is built or
// fetched from elsewhere. Dynamic text is only ever set with textContent.
// The script never uses backticks or dollar-brace, so it can sit in this string.

const css = `
:root {
  color-scheme: dark;
  --bg: #0b0d10;
  --bg-elev: #12151a;
  --panel: #171b22;
  --panel-hover: #1f252f;
  --stage-bg: #07090c;
  --line: #252b35;
  --line-strong: #353e4d;
  --fg: #eef1f6;
  --fg-soft: #b6c0ce;
  --dim: #7f8b9c;
  --accent: #3b82f6;
  --accent-soft: #60a5fa;
  --accent-bg: rgba(59, 130, 246, 0.14);
  --ok: #22c55e;
  --ok-soft: #4ade80;
  --ok-bg: rgba(34, 197, 94, 0.14);
  --warn: #f59e0b;
  --warn-soft: #fbbf24;
  --warn-bg: rgba(245, 158, 11, 0.14);
  --bad: #ef4444;
  --bad-soft: #f87171;
  --bad-bg: rgba(239, 68, 68, 0.14);
  --draft: #38bdf8;
  --draft-bg: rgba(56, 189, 248, 0.14);
  --radius: 8px;
  --radius-sm: 5px;
  --mono: "JetBrains Mono", "SFMono-Regular", ui-monospace, Menlo, Consolas, monospace;
  --sans: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
}

* { box-sizing: border-box; }
html, body { height: 100%; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font: 13px/1.45 var(--sans);
  -webkit-font-smoothing: antialiased;
}

/* Top Chrome */
header.studio-header {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 0 18px;
  height: 52px;
  background: rgba(18, 21, 26, 0.94);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--line);
}
.header-left, .header-right { display: flex; align-items: center; gap: 10px; min-width: 0; }
.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -0.01em;
  margin: 0;
  color: var(--fg);
  white-space: nowrap;
}
.brand-mark {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: linear-gradient(135deg, #3b82f6, #1d4ed8);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font: 700 11px/1 var(--mono);
  color: #fff;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.25);
}
nav.studio-nav {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 7px;
}
nav.studio-nav a {
  color: var(--dim);
  text-decoration: none;
  padding: 5px 11px;
  border-radius: 5px;
  font-weight: 500;
  font-size: 12.5px;
  transition: background 0.12s, color 0.12s;
  white-space: nowrap;
}
nav.studio-nav a:hover { color: var(--fg); background: var(--panel); }
nav.studio-nav a.active { color: var(--fg); background: var(--panel-hover); box-shadow: inset 0 0 0 1px var(--line-strong); }

.pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--panel);
  color: var(--fg);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 5px 10px;
  font: 500 12.5px/1.2 var(--sans);
  cursor: pointer;
  white-space: nowrap;
}
.pill-btn:hover { background: var(--panel-hover); border-color: var(--line-strong); }
.pill-btn .mono { font-family: var(--mono); font-size: 12px; color: var(--accent-soft); }

.folder-chip {
  font: 11.5px/1 var(--mono);
  color: var(--dim);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 5px;
  padding: 5px 8px;
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.folder-chip.pinned { border-color: rgba(245, 158, 11, 0.45); color: var(--warn-soft); }

/* Main Container */
main {
  padding: 14px 18px 28px;
  max-width: 1920px;
  margin: 0 auto;
}

/* Alerts */
#error {
  border: 1px solid rgba(239, 68, 68, 0.5);
  color: #fecaca;
  background: rgba(127, 29, 29, 0.35);
  padding: 10px 14px;
  border-radius: var(--radius);
  margin: 0 0 12px;
  white-space: pre-wrap;
  font-family: var(--mono);
  font-size: 12px;
}
#error[hidden] { display: none; }
#warning {
  border: 1px solid rgba(245, 158, 11, 0.5);
  color: #fde68a;
  background: rgba(120, 53, 15, 0.3);
  padding: 10px 14px;
  border-radius: var(--radius);
  margin: 0 0 12px;
  white-space: pre-wrap;
  font-size: 12.5px;
}
#warning[hidden] { display: none; }

/* Buttons & Inputs */
button {
  background: var(--accent);
  color: #fff;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  padding: 6px 12px;
  font: 500 12.5px/1.3 var(--sans);
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s, opacity 0.12s;
  white-space: nowrap;
}
button:hover:not(:disabled) { background: #2563eb; }
button:disabled { opacity: 0.4; cursor: not-allowed; }
button.secondary {
  background: var(--panel);
  color: var(--fg);
  border: 1px solid var(--line-strong);
}
button.secondary:hover:not(:disabled) { background: var(--panel-hover); }
button.ghost {
  background: transparent;
  color: var(--fg-soft);
  border: 1px solid transparent;
}
button.ghost:hover:not(:disabled) { background: var(--panel); color: var(--fg); }
button.ok { background: #16a34a; color: #fff; }
button.ok:hover:not(:disabled) { background: #15803d; }
button.warn { background: #d97706; color: #fff; }
button.warn:hover:not(:disabled) { background: #b45309; }
button.danger { background: rgba(239, 68, 68, 0.16); color: var(--bad-soft); border: 1px solid rgba(239, 68, 68, 0.4); }
button.danger:hover:not(:disabled) { background: rgba(239, 68, 68, 0.26); }
button.sm { padding: 4px 9px; font-size: 12px; }

input[type=text], input[type=number], input[type=search], select, textarea {
  background: var(--bg);
  color: var(--fg);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  padding: 6px 9px;
  font: 12.5px/1.35 var(--sans);
}
input[type=text]:focus, input[type=number]:focus, input[type=search]:focus, select:focus, textarea:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
}
input[type=text] { min-width: 300px; }
label { display: inline-flex; flex-direction: column; gap: 4px; color: var(--dim); font-size: 11.5px; font-weight: 500; }
label.inline-check { flex-direction: row; align-items: center; gap: 6px; color: var(--fg-soft); font-size: 12px; cursor: pointer; }
form { display: flex; gap: 8px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 12px; }

.dim { color: var(--dim); }
.mono { font-family: var(--mono); }

/* Workflow Stepper */
#workflow-stepper {
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 12px 14px;
  margin-bottom: 14px;
}
.stepper-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.stepper-title {
  display: flex;
  align-items: center;
  gap: 10px;
}
.stepper-title h2 { margin: 0; font-size: 14px; font-weight: 600; }
.progress-track {
  width: 180px;
  height: 6px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 99px;
  overflow: hidden;
  display: flex;
}
.progress-seg-final { background: var(--ok); height: 100%; transition: width 0.2s; }
.progress-seg-draft { background: var(--draft); height: 100%; transition: width 0.2s; }
.progress-seg-rejected { background: var(--bad); height: 100%; transition: width 0.2s; }

.steps-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}
@media (max-width: 1180px) {
  .steps-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.step-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 9px 11px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}
.step-card.step-done { border-color: rgba(34, 197, 94, 0.38); }
.step-card.step-active { border-color: rgba(59, 130, 246, 0.55); box-shadow: inset 0 0 0 1px rgba(59, 130, 246, 0.2); }
.step-card.step-warn { border-color: rgba(245, 158, 11, 0.45); }
.step-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.step-num {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 12px;
  color: var(--fg);
}
.step-dot {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--bg);
  border: 1px solid var(--line-strong);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font: 700 10.5px/1 var(--mono);
  color: var(--dim);
}
.step-done .step-dot { background: var(--ok-bg); border-color: var(--ok); color: var(--ok-soft); }
.step-active .step-dot { background: var(--accent-bg); border-color: var(--accent); color: var(--accent-soft); }
.step-warn .step-dot { background: var(--warn-bg); border-color: var(--warn); color: var(--warn-soft); }
.step-meta { font-size: 11.5px; color: var(--dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.step-actions { display: flex; gap: 5px; flex-wrap: wrap; align-items: center; margin-top: auto; }

/* Status Badges */
.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 99px;
  font: 600 11px/1.3 var(--mono);
  letter-spacing: 0.01em;
}
.badge-final { background: var(--ok-bg); color: var(--ok-soft); }
.badge-draft { background: var(--draft-bg); color: var(--draft); }
.badge-rejected { background: var(--bad-bg); color: var(--bad-soft); }
.badge-missing { background: rgba(100, 116, 139, 0.2); color: #94a3b8; }
.badge-warn { background: var(--warn-bg); color: var(--warn-soft); }

/* Pack Finder Panel */
.panel-card {
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 14px 16px;
  margin-bottom: 14px;
}
.panel-card h2, .panel-card h3 { margin: 0 0 8px; font-size: 14px; font-weight: 600; }
.pack-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 10px;
  margin-top: 10px;
}
.pack-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.pack-card.current { border-color: var(--accent); box-shadow: inset 0 0 0 1px rgba(59, 130, 246, 0.25); }
.pack-card-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.pack-card-title { font-weight: 600; font-size: 13px; color: var(--fg); }
.pack-card-sub { font: 11px/1.3 var(--mono); color: var(--dim); }

/* Job Form Bar */
#job-form {
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 10px 12px;
  margin-bottom: 12px;
}
#job-form input[type=text] { flex: 1; min-width: 260px; font-family: var(--mono); font-size: 12px; }

/* Master-Detail Review Workspace */
#layout {
  display: grid;
  grid-template-columns: minmax(320px, 420px) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}
@media (max-width: 980px) {
  #layout { grid-template-columns: 1fr; }
}
.rail-panel {
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}
.rail-toolbar {
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  background: var(--panel);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#filters { display: flex; gap: 8px; align-items: flex-end; flex-wrap: wrap; margin: 0; }
#filters select { min-width: 115px; }
#count { font: 11.5px/1 var(--mono); color: var(--dim); margin-left: auto; align-self: center; }

.table-scroll { max-height: calc(100vh - 280px); overflow: auto; }
table { border-collapse: collapse; width: 100%; }
th {
  position: sticky;
  top: 0;
  background: var(--bg-elev);
  color: var(--dim);
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  text-align: left;
  padding: 7px 10px;
  border-bottom: 1px solid var(--line);
}
td {
  text-align: left;
  padding: 7px 10px;
  border-bottom: 1px solid rgba(37, 43, 53, 0.7);
  vertical-align: middle;
  font-size: 12.5px;
}
td:first-child { font-family: var(--mono); font-size: 12px; word-break: break-word; }
tbody tr { cursor: pointer; transition: background 0.08s; }
tbody tr:hover { background: var(--panel); }
tbody tr[aria-selected=true] { background: rgba(59, 130, 246, 0.16); }
.status { font-weight: 600; font-family: var(--mono); font-size: 11.5px; }
.status-final { color: var(--ok-soft); }
.status-rejected { color: var(--bad-soft); }
.status-draft { color: var(--draft); }
.status-missing { color: var(--dim); }
#empty { padding: 20px 14px; color: var(--dim); text-align: center; }

/* Inspector Panel */
#detail {
  min-width: 0;
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 14px 16px;
}
#pick { padding: 36px 16px; text-align: center; color: var(--dim); margin: 0; }
.detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 12px;
}
#detail h2 { margin: 0; font-size: 15px; font-family: var(--mono); font-weight: 600; }

/* Viewport Preview Stage */
.viewport-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 10px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-bottom: 0;
  border-radius: var(--radius) var(--radius) 0 0;
}
.viewport-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.viewport-controls select { padding: 4px 8px; font-size: 12px; }
.viewport-custom { display: inline-flex; align-items: center; gap: 4px; }
.viewport-custom input { width: 70px; padding: 4px 6px; font: 12px var(--mono); }
#viewport-scale {
  font: 11.5px/1 var(--mono);
  color: var(--fg-soft);
  background: var(--bg);
  border: 1px solid var(--line);
  padding: 4px 8px;
  border-radius: 4px;
}

.preview-canvas {
  background: var(--stage-bg);
  background-image:
    linear-gradient(45deg, rgba(255,255,255,0.025) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(255,255,255,0.025) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.025) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.025) 75%);
  background-size: 20px 20px;
  background-position: 0 0, 0 10px, 10px -10px, -10px 0;
  border: 1px solid var(--line);
  border-radius: 0 0 var(--radius) var(--radius);
  padding: 14px;
  min-height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: auto;
  margin-bottom: 12px;
}
.preview-canvas.mode-native {
  display: block;
  max-height: 75vh;
  overflow: auto;
}
.device-frame {
  position: relative;
  background: #000;
  border: 2px solid var(--line-strong);
  border-radius: 6px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  max-width: 100%;
}
.device-frame-label {
  position: absolute;
  top: 6px;
  right: 8px;
  z-index: 5;
  background: rgba(11, 13, 16, 0.8);
  border: 1px solid var(--line-strong);
  color: var(--fg-soft);
  font: 10.5px/1 var(--mono);
  padding: 3px 6px;
  border-radius: 4px;
  pointer-events: none;
}

#stage, #chin-stage, .overlay-wrap {
  position: relative;
  display: inline-block;
  line-height: 0;
  outline: 1px solid var(--line);
}
#stage img, #chin-stage img, .overlay-wrap img, #preview {
  display: block;
}
.preview-canvas.mode-fit #stage,
.preview-canvas.mode-fit #chin-stage,
.preview-canvas.mode-fit .overlay-wrap {
  max-width: 100%;
}
.preview-canvas.mode-fit #stage img,
.preview-canvas.mode-fit #chin-stage img,
.preview-canvas.mode-fit .overlay-wrap img,
.preview-canvas.mode-fit #preview {
  max-width: 100%;
  max-height: 58vh;
  width: auto;
  height: auto;
}
.preview-canvas.mode-preset #stage,
.preview-canvas.mode-preset #chin-stage,
.preview-canvas.mode-preset .overlay-wrap {
  max-width: 100%;
  max-height: 100%;
}
.preview-canvas.mode-preset #stage img,
.preview-canvas.mode-preset #chin-stage img,
.preview-canvas.mode-preset .overlay-wrap img,
.preview-canvas.mode-preset #preview {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
}
#stage img.mask {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  mix-blend-mode: screen;
}
#chin-line {
  position: absolute;
  left: 0;
  right: 0;
  height: 2px;
  background: #ffcf56;
  pointer-events: none;
  box-shadow: 0 0 6px #000;
}
#glow-canvas {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  cursor: crosshair;
}
.safe-zone {
  position: absolute;
  border: 1px dashed var(--accent-soft);
  pointer-events: none;
  font: 10.5px/1 var(--mono);
  color: var(--accent-soft);
  padding: 2px 4px;
  background: rgba(59, 130, 246, 0.05);
}
.redline-box {
  position: absolute;
  border: 2px solid var(--bad);
  pointer-events: none;
  font-size: 11px;
  color: #ffd6d9;
  background: rgba(239, 68, 68, 0.14);
  padding: 2px 4px;
}

/* Decision Bar */
#actions {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  flex-wrap: wrap;
  padding: 10px 12px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  margin-bottom: 12px;
}
#reject-note { width: 320px; min-height: 44px; resize: vertical; }

/* Metadata Grid */
dl.meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 8px 14px;
  margin: 0 0 12px;
  padding: 10px 12px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}
.meta-item { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.meta-item dt { color: var(--dim); font-size: 11px; text-transform: uppercase; letter-spacing: 0.03em; }
.meta-item dd { margin: 0; font-family: var(--mono); font-size: 12px; color: var(--fg); overflow-wrap: anywhere; }

/* Audio Box */
.audio-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 12px 14px;
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.audio-controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
#player { width: 100%; height: 36px; }
#caption {
  font-size: 15px;
  line-height: 1.5;
  margin: 0;
  padding: 10px 12px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-left: 3px solid var(--accent);
  border-radius: 5px;
}

/* Editor Boxes */
.editor-box {
  margin-top: 12px;
  padding: 11px 13px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}
.editor-box h3 { margin: 0 0 9px; font-size: 13px; font-weight: 600; color: var(--fg); }
.editor-row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 8px; }
.editor-row:last-child { margin-bottom: 0; }

/* Contact Sheet */
#contact-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
  margin-top: 12px;
}
.contact-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.contact-card img {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: contain;
  border-radius: 4px;
  background: var(--stage-bg);
  border: 1px solid var(--line);
}
.ab-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 8px; }
.ab-grid img { max-width: 100%; height: auto; display: block; border: 1px solid var(--line); border-radius: 4px; background: var(--stage-bg); }

/* Workflow Console Drawer */
#workflow-console {
  margin-top: 14px;
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}
.console-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  background: var(--panel);
  border-bottom: 1px solid var(--line);
}
.console-title { display: flex; align-items: center; gap: 8px; font: 600 12px/1 var(--mono); }
.console-body {
  padding: 10px 12px;
  max-height: 260px;
  overflow: auto;
  font: 12px/1.5 var(--mono);
  color: var(--fg-soft);
  white-space: pre-wrap;
}
.qa-issue-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 8px;
  border-bottom: 1px solid var(--line);
  font-size: 12px;
}
.qa-issue-row:hover { background: var(--panel); }

/* Modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(5, 7, 10, 0.75);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.modal-card {
  width: 100%;
  max-width: 520px;
  background: var(--bg-elev);
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  padding: 18px 20px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
}
.modal-card h3 { margin: 0 0 6px; font-size: 16px; }
.cost-box {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 10px 12px;
  margin: 12px 0;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.cost-metric { display: flex; flex-direction: column; gap: 2px; }
.cost-metric span { font-size: 11px; color: var(--dim); }
.cost-metric strong { font: 700 15px/1.2 var(--mono); color: var(--fg); }
.cost-metric.warn strong { color: var(--warn-soft); }
.modal-footer { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }

/* Setup Card */
.setup-wrap {
  max-width: 560px;
  margin: 48px auto;
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 22px 24px;
}
.setup-wrap h2 { margin: 0 0 6px; font-size: 18px; }
`;

const script = String.raw`
"use strict";
var $ = function (s) { return document.querySelector(s); };
var app = $("#app");

var VIEWPORT_PRESETS = [
  { id: "fit", label: "Fit to Window", w: 0, h: 0 },
  { id: "native", label: "1:1 Native", w: -1, h: -1 },
  { id: "samsung-tv", label: "Samsung TV (1024×600)", w: 1024, h: 600 },
  { id: "ipad-landscape", label: "iPad Landscape (1024×768)", w: 1024, h: 768 },
  { id: "desktop-hd", label: "Desktop HD (1280×720)", w: 1280, h: 720 },
  { id: "full-hd", label: "Full HD (1920×1080)", w: 1920, h: 1080 },
  { id: "mobile-portrait", label: "Mobile Portrait (390×844)", w: 390, h: 844 },
  { id: "custom", label: "Custom…", w: 1024, h: 600 }
];

var S = {
  folder: null,
  saved: null,
  fromFlag: false,
  capabilities: {},
  jobPath: null,
  review: null,
  packs: null,
  packQuery: "",
  showPackFinder: false,
  kind: "",
  status: "",
  search: "",
  selected: null,
  busy: false,
  workflowBusy: false,
  decoded: {},
  viewportPreset: "fit",
  customW: 1024,
  customH: 600,
  lastQa: null,
  lastPack: null,
  consoleOpen: false,
  consoleTitle: "",
  consoleCmd: "",
  consoleOk: null,
  consoleLines: [],
  consoleQaIssues: []
};

function h(tag, attrs) {
  var el = document.createElement(tag);
  for (var k in (attrs || {})) {
    if (k === "text") el.textContent = attrs[k];
    else if (k === "on") { for (var ev in attrs.on) el.addEventListener(ev, attrs.on[ev]); }
    else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) el.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
  }
  for (var i = 2; i < arguments.length; i++) {
    var c = arguments[i];
    if (c === null || c === undefined) continue;
    if (Array.isArray(c)) {
      for (var j = 0; j < c.length; j++) {
        if (c[j] !== null && c[j] !== undefined) el.appendChild(typeof c[j] === "string" ? document.createTextNode(c[j]) : c[j]);
      }
    } else {
      el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
  }
  return el;
}

function ApiError(code, message, lines) { this.code = code; this.message = message; this.lines = lines || []; }

function errorFrom(data, status) {
  var e = data && data.error;
  var code = e && typeof e.code === "string" && e.code ? e.code : "AS-STUDIO-11";
  var message = e && typeof e.message === "string" && e.message ? e.message : "The studio answered with an error it could not explain (HTTP " + status + ").";
  return new ApiError(code, message, e && Array.isArray(e.lines) ? e.lines : []);
}

function api(path, body) {
  var opts = body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
  return fetch(path, opts).then(function (res) {
    return res.json().then(function (data) {
      if (!res.ok) throw errorFrom(data, res.status);
      return data;
    }, function () { throw errorFrom(null, res.status); });
  }, function (err) { throw new ApiError("AS-STUDIO-11", "The studio could not be reached: " + err.message); });
}

function showError(err, alsoLog) {
  var box = $("#error");
  if (!box) return;
  if (!err) { box.hidden = true; box.textContent = ""; box.removeAttribute("data-code"); return; }
  box.hidden = false;
  box.setAttribute("data-code", err.code);
  box.textContent = err.code + ": " + err.message + (err.lines && err.lines.length ? "\n" + err.lines.join("\n") : "");
  if (alsoLog) api("/api/client-error", { code: err.code, message: err.message }).catch(function (e) { box.textContent += "\n" + e.code + ": " + e.message; });
}

function showWarning(warn) {
  var box = $("#warning");
  if (!box) return;
  if (!warn) { box.hidden = true; box.textContent = ""; box.removeAttribute("data-code"); return; }
  box.hidden = false;
  box.setAttribute("data-code", warn.code);
  box.textContent = warn.code + ": " + warn.message;
}

function setConsole(title, cmd, ok, lines, qaIssues) {
  S.consoleOpen = true;
  S.consoleTitle = title;
  S.consoleCmd = cmd;
  S.consoleOk = ok;
  S.consoleLines = lines || [];
  S.consoleQaIssues = qaIssues || [];
  renderConsole();
}

function renderConsole() {
  var host = $("#console-host");
  if (!host) return;
  host.textContent = "";
  if (!S.consoleOpen) return;
  var statusBadge = S.consoleOk === null
    ? h("span", { class: "badge badge-draft", text: "RUNNING" })
    : (S.consoleOk
      ? h("span", { class: "badge badge-final", text: "OK" })
      : h("span", { class: "badge badge-rejected", text: "ISSUES" }));
  var body = h("div", { class: "console-body", id: "console-output" });
  if (S.consoleQaIssues && S.consoleQaIssues.length > 0) {
    S.consoleQaIssues.forEach(function (iss) {
      var jump = h("button", { type: "button", class: "secondary sm", text: "Inspect", on: { click: function () {
        S.selected = iss.id;
        S.kind = "";
        S.status = "";
        if (location.hash && location.hash !== "#") location.hash = "#";
        else renderReview();
      } } });
      body.appendChild(h("div", { class: "qa-issue-row" },
        h("span", { class: "badge badge-rejected", text: iss.code }),
        h("strong", { class: "mono", text: iss.id }),
        h("span", { text: iss.message }),
        jump));
    });
  }
  if (S.consoleLines.length > 0) {
    body.appendChild(h("div", { text: S.consoleLines.join("\n") }));
  } else if (!S.consoleQaIssues.length) {
    body.appendChild(h("span", { class: "dim", text: "Waiting for output..." }));
  }
  host.appendChild(h("div", { id: "workflow-console" },
    h("div", { class: "console-head" },
      h("div", { class: "console-title" },
        statusBadge,
        h("span", { text: S.consoleTitle || "Workflow Console" }),
        S.consoleCmd ? h("span", { class: "dim", text: "$ " + S.consoleCmd }) : null),
      h("div", { class: "editor-row" },
        h("button", { type: "button", class: "ghost sm", text: "Hide", on: { click: function () { S.consoleOpen = false; renderConsole(); } } }))),
    body));
}

function shell(view) {
  app.textContent = "";
  var left = h("div", { class: "header-left" },
    h("h1", { class: "brand" }, h("span", { class: "brand-mark", text: "AS" }), "asset-studio"));
  if (view !== "setup") {
    left.appendChild(h("button", {
      id: "pack-picker-btn",
      type: "button",
      class: "pill-btn",
      on: { click: function () { S.showPackFinder = !S.showPackFinder; if (location.hash && location.hash !== "#") location.hash = "#"; else renderPackFinderHost(); } }
    }, "Pack: ", h("span", { class: "mono", text: S.review ? S.review.story : "Find pack..." })));
  }
  var nav = null;
  if (view !== "setup") {
    nav = h("nav", { class: "studio-nav" },
      h("a", { id: "nav-review", href: "#", class: view === "review" ? "active" : null, text: "Review" }),
      h("a", { id: "nav-contact", href: "#contact-sheet", class: view === "contact-sheet" ? "active" : null, text: "Contact Sheet" }),
      h("a", { id: "nav-camera", href: "#camera", class: view === "camera" ? "active" : null, text: "Painting Editor" }),
      h("a", { id: "nav-settings", href: "#settings", class: view === "settings" ? "active" : null, text: "Settings" }));
  }
  var right = h("div", { class: "header-right" });
  if (view !== "setup" && S.folder) {
    right.appendChild(h("span", {
      class: "folder-chip" + (S.fromFlag ? " pinned" : ""),
      title: S.folder,
      text: (S.fromFlag ? "PINNED: " : "") + S.folder
    }));
    right.appendChild(h("button", {
      id: "console-toggle",
      type: "button",
      class: "pill-btn",
      text: S.consoleOpen ? "Hide Log" : "Log",
      on: { click: function () { S.consoleOpen = !S.consoleOpen; renderConsole(); } }
    }));
  }
  app.appendChild(h("header", { class: "studio-header" }, left, nav, right));
  var main = h("main", {},
    h("p", { id: "error", role: "alert", hidden: true }),
    h("p", { id: "warning", role: "status", hidden: true }));
  app.appendChild(main);
  return main;
}

function pathForm(id, label, value, onSave) {
  var input = h("input", { type: "text", id: id + "-input", name: "workFolder", value: value || "", autocomplete: "off", spellcheck: "false" });
  var save = h("button", { type: "submit", id: id + "-save", text: "Save" });
  return h("form", { id: id, on: { submit: function (ev) {
    ev.preventDefault();
    showError(null);
    save.disabled = true;
    onSave(input.value).then(function () { save.disabled = false; }, function (err) { save.disabled = false; showError(err, true); });
  } } }, h("label", {}, label, input), save);
}

function saveFolder(value) {
  return api("/api/config", { workFolder: value }).then(function (r) { return refreshState().then(function () { return r; }); });
}

function refreshState() {
  return api("/api/state").then(function (s) {
    S.folder = s.workFolder;
    S.saved = s.saved;
    S.fromFlag = s.fromFlag;
    S.capabilities = s.capabilities || {};
    if (!S.jobPath) S.jobPath = new URLSearchParams(location.search).get("job") || s.job || "";
  });
}

function fetchPacks() {
  return api("/api/packs").then(function (res) {
    S.packs = res.packs || [];
    renderPackFinderHost();
  }, function (err) {
    S.packs = [];
    showError(err, true);
  });
}

function openStoryPack(storyId) {
  if (S.workflowBusy) return;
  S.workflowBusy = true;
  showError(null);
  setConsole("Preparing pack: " + storyId, "pnpm assets:studio " + storyId, null, ["Refreshing asset-job.json for " + storyId + "..."], []);
  api("/api/packs/open", { story: storyId }).then(function (res) {
    S.workflowBusy = false;
    S.jobPath = res.jobPath;
    S.review = res.review;
    S.selected = null;
    S.decoded = {};
    S.showPackFinder = false;
    S.lastQa = null;
    S.lastPack = null;
    var q = new URLSearchParams();
    q.set("job", S.jobPath);
    history.replaceState(null, "", "?" + q.toString());
    var inp = $("#job-input");
    if (inp) inp.value = S.jobPath;
    setConsole("Opened pack: " + storyId, "pnpm assets:studio " + storyId, true, [res.summary].concat(res.lines || []), []);
    viewReview();
  }, function (err) {
    S.workflowBusy = false;
    setConsole("Open pack failed", "pnpm assets:studio " + storyId, false, [err.code + ": " + err.message], []);
    showError(err, true);
  });
}

function renderPackFinderHost() {
  var host = $("#pack-finder-host");
  if (!host) return;
  host.textContent = "";
  var show = S.showPackFinder || !S.review;
  if (!show) return;
  var search = h("input", {
    id: "pack-search",
    type: "search",
    placeholder: "Filter packs by name...",
    value: S.packQuery,
    on: { input: function (e) { S.packQuery = e.target.value; renderPackGrid(); } }
  });
  var refreshBtn = h("button", {
    id: "pack-refresh",
    type: "button",
    class: "secondary sm",
    text: "Rescan Packs",
    on: { click: function () { fetchPacks(); } }
  });
  var closeBtn = S.review
    ? h("button", { type: "button", class: "ghost sm", text: "Close", on: { click: function () { S.showPackFinder = false; renderPackFinderHost(); } } })
    : null;
  var gridHost = h("div", { id: "pack-grid-host" });
  host.appendChild(h("section", { class: "panel-card", id: "pack-finder" },
    h("div", { class: "stepper-top" },
      h("div", { class: "stepper-title" },
        h("h2", { text: "Find Story Packs" }),
        h("span", { class: "dim", text: S.capabilities.hostPacks ? "Discovered from packs/ & work folder" : "Discovered from work folder" })),
      h("div", { class: "editor-row" }, search, refreshBtn, closeBtn)),
    gridHost));

  function renderPackGrid() {
    gridHost.textContent = "";
    if (S.packs === null) {
      gridHost.appendChild(h("p", { class: "dim", text: "Scanning packs..." }));
      return;
    }
    var q = S.packQuery.trim().toLowerCase();
    var list = S.packs.filter(function (p) {
      if (!q) return true;
      return p.id.toLowerCase().indexOf(q) >= 0 || (p.label && p.label.toLowerCase().indexOf(q) >= 0) || (p.description && p.description.toLowerCase().indexOf(q) >= 0);
    });
    if (list.length === 0) {
      gridHost.appendChild(h("p", { class: "dim", text: S.packs.length === 0 ? "No packs discovered yet. Open an asset-job.json file below." : "No packs match that search." }));
      return;
    }
    var grid = h("div", { class: "pack-grid" });
    list.forEach(function (p) {
      var isCurrent = S.review && S.review.story === p.id;
      var counts = p.counts;
      var pct = counts && counts.total > 0 ? Math.round((counts.final / counts.total) * 100) : 0;
      var bar = counts
        ? h("div", { class: "progress-track", style: "width:100%" },
            h("div", { class: "progress-seg-final", style: "width:" + (counts.total ? (counts.final / counts.total * 100) : 0) + "%" }),
            h("div", { class: "progress-seg-draft", style: "width:" + (counts.total ? (counts.draft / counts.total * 100) : 0) + "%" }),
            h("div", { class: "progress-seg-rejected", style: "width:" + (counts.total ? (counts.rejected / counts.total * 100) : 0) + "%" }))
        : null;
      var metaText = counts
        ? (counts.final + "/" + counts.total + " final (" + pct + "%) · " + counts.draft + " draft · " + counts.missing + " missing")
        : (p.hasJob ? "Job ready" : "Not initialized yet");
      grid.appendChild(h("div", { class: "pack-card" + (isCurrent ? " current" : ""), "data-pack": p.id },
        h("div", { class: "pack-card-head" },
          h("span", { class: "pack-card-title", text: p.label || p.id }),
          h("span", { class: "badge " + (p.source === "host" ? "badge-draft" : "badge-missing"), text: p.source === "host" ? "pack" : "job" })),
        h("div", { class: "pack-card-sub", text: metaText }),
        bar,
        h("div", { class: "step-actions" },
          h("button", {
            type: "button",
            class: isCurrent ? "secondary sm" : "sm",
            text: isCurrent ? "Refresh Job" : "Open Pack",
            disabled: S.workflowBusy,
            on: { click: function () { openStoryPack(p.id); } }
          }))));
    });
    gridHost.appendChild(grid);
  }
  renderPackGrid();
}

function viewSetup() {
  var main = shell("setup");
  main.appendChild(h("div", { class: "setup-wrap" },
    h("h2", { text: "Choose the work folder" }),
    h("p", { class: "dim", text: "Where asset-studio keeps each story's index, notes and rendered files." }),
    pathForm("setup-form", "Work folder path", "", function (v) { return saveFolder(v).then(route); })));
}

function viewSettings() {
  var main = shell("settings");
  main.appendChild(h("div", { class: "panel-card" },
    h("h2", { text: "Settings" }),
    h("p", { id: "current-folder", class: "mono", text: "Work folder in use: " + S.folder }),
    S.fromFlag ? h("p", { class: "dim", id: "flag-note", text: "This run uses --work-folder. Saving changes the saved setting for later runs." }) : null,
    pathForm("settings-form", "Work folder path", S.saved || S.folder, function (v) {
      return saveFolder(v).then(function () {
        $("#current-folder").textContent = "Work folder in use: " + S.folder;
        var prev = $("#saved-note");
        if (prev) prev.remove();
        main.querySelector(".panel-card").appendChild(h("p", { id: "saved-note", class: "status-final", text: "Saved." }));
      });
    })));
}

function sizeText(size) {
  if (!size) return "unavailable";
  if (size.seconds !== undefined) return size.seconds + " s";
  return size.width + "×" + size.height;
}

function runDryRender(ai) {
  if (!S.jobPath || !S.review || S.workflowBusy) return;
  S.workflowBusy = true;
  showError(null);
  var cmd = "pnpm assets:render " + S.review.story + (ai ? " --ai" : "") + " --dry-run";
  setConsole("Estimating render cost...", cmd, null, ["Running dry-run cost estimate..."], []);
  api("/api/workflow/render", { job: S.jobPath, ai: ai, dryRun: true }).then(function (res) {
    S.workflowBusy = false;
    var lines = res.log || [];
    if (res.estimate) {
      lines = ["Estimated cost: $" + res.estimate.estimatedUsd.toFixed(2) + " (" + res.estimate.voiceCalls + " voice, " + res.estimate.imageCalls + " image calls)"].concat(lines);
    }
    setConsole("Dry-run complete", cmd, true, lines, []);
    renderStepper();
  }, function (err) {
    S.workflowBusy = false;
    setConsole("Dry-run failed", cmd, false, [err.code + ": " + err.message], []);
    showError(err, true);
  });
}

function openRenderModal() {
  if (!S.jobPath || !S.review) return;
  var existing = $("#render-modal");
  if (existing) existing.remove();

  var aiCheck = h("input", { id: "render-ai-toggle", type: "checkbox", checked: true });
  var maxCostInput = h("input", { id: "render-max-cost", type: "number", min: "0", step: "0.25", value: "1.00", style: "width:96px" });
  var onlySel = h("select", { id: "render-only" },
    h("option", { value: "", text: "All (voice + picture)" }),
    h("option", { value: "picture", text: "Pictures only" }),
    h("option", { value: "voice", text: "Voice only" }),
    h("option", { value: "avatar", text: "Avatars only" }));
  var takesInput = h("input", { id: "render-takes", type: "number", min: "1", max: "4", step: "1", value: "1", style: "width:70px" });
  var estVoice = h("strong", { text: "…" });
  var estImg = h("strong", { text: "…" });
  var estUsd = h("strong", { text: "…" });
  var estNote = h("p", { class: "dim", id: "render-est-note", text: "Calculating free dry-run estimate..." });
  var confirmBtn = h("button", { id: "render-confirm-btn", type: "button", class: "warn", text: "Confirm & Render", disabled: true });

  function updateEstimate() {
    confirmBtn.disabled = true;
    estNote.textContent = "Calculating free dry-run estimate...";
    api("/api/workflow/render", {
      job: S.jobPath,
      ai: aiCheck.checked,
      dryRun: true,
      only: onlySel.value || undefined,
      takes: Number(takesInput.value) || 1
    }).then(function (res) {
      var e = res.estimate || { voiceCalls: 0, imageCalls: 0, estimatedUsd: 0 };
      estVoice.textContent = String(e.voiceCalls);
      estImg.textContent = String(e.imageCalls);
      estUsd.textContent = "$" + e.estimatedUsd.toFixed(2);
      var cap = Number(maxCostInput.value);
      if (Number.isFinite(cap) && e.estimatedUsd > cap) {
        estNote.textContent = "Estimated cost ($" + e.estimatedUsd.toFixed(2) + ") exceeds your --max-cost cap ($" + cap.toFixed(2) + "). Raise the cap or filter with --only.";
        confirmBtn.disabled = true;
      } else {
        estNote.textContent = "Rendering can spend real money on configured providers. Cap enforced at $" + (Number.isFinite(cap) ? cap.toFixed(2) : "1.00") + ".";
        confirmBtn.disabled = false;
      }
    }, function (err) {
      estNote.textContent = err.code + ": " + err.message;
      confirmBtn.disabled = true;
    });
  }

  aiCheck.addEventListener("change", updateEstimate);
  onlySel.addEventListener("change", updateEstimate);
  takesInput.addEventListener("change", updateEstimate);
  maxCostInput.addEventListener("input", updateEstimate);

  var backdrop = h("div", { class: "modal-backdrop", id: "render-modal" },
    h("div", { class: "modal-card", role: "dialog", "aria-modal": "true" },
      h("h3", { text: "Render Assets — " + S.review.story }),
      h("p", { class: "dim", text: "Review the free dry-run estimate before calling providers." }),
      h("div", { class: "cost-box" },
        h("div", { class: "cost-metric" }, h("span", { text: "Voice calls" }), estVoice),
        h("div", { class: "cost-metric" }, h("span", { text: "Image calls" }), estImg),
        h("div", { class: "cost-metric warn" }, h("span", { text: "Est. spend" }), estUsd)),
      h("div", { class: "editor-row" },
        h("label", { class: "inline-check" }, aiCheck, "AI image mode (--ai)"),
        h("label", {}, "Max cost USD", maxCostInput),
        h("label", {}, "Scope", onlySel),
        h("label", {}, "Takes", takesInput)),
      estNote,
      h("div", { class: "modal-footer" },
        h("button", { type: "button", class: "secondary", text: "Cancel", on: { click: function () { backdrop.remove(); } } }),
        confirmBtn)));

  confirmBtn.addEventListener("click", function () {
    var ai = aiCheck.checked;
    var maxCost = Number(maxCostInput.value);
    var only = onlySel.value || undefined;
    var takes = Number(takesInput.value) || 1;
    backdrop.remove();
    S.workflowBusy = true;
    showError(null);
    var cmd = "pnpm assets:render " + S.review.story + (ai ? " --ai" : "") + (Number.isFinite(maxCost) ? " --max-cost " + maxCost.toFixed(2) : "") + (only ? " --only " + only : "");
    setConsole("Rendering assets...", cmd, null, ["Running render job..."], []);
    api("/api/workflow/render", {
      job: S.jobPath,
      ai: ai,
      dryRun: false,
      maxCostUsd: Number.isFinite(maxCost) ? maxCost : undefined,
      only: only,
      takes: takes
    }).then(function (res) {
      S.workflowBusy = false;
      S.review = res.review;
      S.decoded = {};
      var summary = "Rendered " + res.outcome.rendered + ", failed " + res.outcome.failed + ".";
      setConsole(res.ok ? "Render finished" : "Render finished with failures", cmd, res.ok, [summary].concat(res.log || []), []);
      renderReview();
    }, function (err) {
      S.workflowBusy = false;
      setConsole("Render failed", cmd, false, [err.code + ": " + err.message].concat(err.lines || []), []);
      showError(err, true);
    });
  });

  document.body.appendChild(backdrop);
  updateEstimate();
}

function runQa(drafts) {
  if (!S.jobPath || !S.review || S.workflowBusy) return;
  S.workflowBusy = true;
  showError(null);
  var cmd = "pnpm assets:qa " + S.review.story + (drafts ? " --drafts" : "");
  setConsole("Running QA...", cmd, null, ["Checking asset integrity, dimensions, grayscale masks..."], []);
  api("/api/workflow/qa", { job: S.jobPath, drafts: drafts }).then(function (res) {
    S.workflowBusy = false;
    S.lastQa = res;
    setConsole(
      res.ok ? "QA passed (" + res.report.passed + "/" + res.report.checked + ")" : "QA found " + res.report.issues.length + " issue(s)",
      cmd,
      res.ok,
      res.log || [],
      res.report ? res.report.issues : []
    );
    renderStepper();
  }, function (err) {
    S.workflowBusy = false;
    setConsole("QA failed", cmd, false, [err.code + ": " + err.message], []);
    showError(err, true);
  });
}

function runPack(drafts) {
  if (!S.jobPath || !S.review || S.workflowBusy) return;
  S.workflowBusy = true;
  showError(null);
  var cmd = "pnpm assets:pack " + S.review.story + (drafts ? " --drafts" : "");
  setConsole("Packing story...", cmd, null, ["Exporting and packing assets..."], []);
  api("/api/workflow/pack", { job: S.jobPath, drafts: drafts }).then(function (res) {
    S.workflowBusy = false;
    S.lastPack = res;
    setConsole(res.ok ? "Pack complete" : "Pack finished with warnings", cmd, res.ok, [res.summary].concat(res.lines || []), []);
    renderStepper();
  }, function (err) {
    S.workflowBusy = false;
    setConsole("Pack failed", cmd, false, [err.code + ": " + err.message].concat(err.lines || []), []);
    showError(err, true);
  });
}

function renderStepper() {
  var host = $("#stepper-host");
  if (!host) return;
  host.textContent = "";
  if (!S.review) return;
  var r = S.review;
  var counts = { total: r.rows.length, missing: 0, draft: 0, final: 0, rejected: 0 };
  r.rows.forEach(function (x) { counts[x.status] = (counts[x.status] || 0) + 1; });
  var pct = counts.total ? Math.round((counts.final / counts.total) * 100) : 100;
  var needsRender = counts.missing + counts.rejected;

  var step1State = "step-done";
  var step2State = needsRender === 0 ? "step-done" : "step-active";
  var step3State = counts.final === counts.total && counts.total > 0 ? "step-done" : (counts.draft > 0 ? "step-active" : "");
  var step4State = S.lastQa ? (S.lastQa.ok ? "step-done" : "step-warn") : (counts.final > 0 ? "step-active" : "");
  var step5State = S.lastPack && S.lastPack.ok ? "step-done" : (counts.final === counts.total && counts.total > 0 ? "step-active" : "");

  var packDrafts = h("input", { id: "pack-drafts-toggle", type: "checkbox" });

  host.appendChild(h("section", { id: "workflow-stepper" },
    h("div", { class: "stepper-top" },
      h("div", { class: "stepper-title" },
        h("h2", { id: "story", text: "Story: " + r.story }),
        h("span", { class: "badge badge-final", text: counts.final + " final" }),
        h("span", { class: "badge badge-draft", text: counts.draft + " draft" }),
        counts.rejected > 0 ? h("span", { class: "badge badge-rejected", text: counts.rejected + " rejected" }) : null,
        counts.missing > 0 ? h("span", { class: "badge badge-missing", text: counts.missing + " missing" }) : null),
      h("div", { class: "editor-row" },
        h("span", { class: "mono dim", text: pct + "% approved" }),
        h("div", { class: "progress-track", title: counts.final + " of " + counts.total + " final" },
          h("div", { class: "progress-seg-final", style: "width:" + (counts.total ? (counts.final / counts.total * 100) : 0) + "%" }),
          h("div", { class: "progress-seg-draft", style: "width:" + (counts.total ? (counts.draft / counts.total * 100) : 0) + "%" }),
          h("div", { class: "progress-seg-rejected", style: "width:" + (counts.total ? (counts.rejected / counts.total * 100) : 0) + "%" })))),
    h("div", { class: "steps-grid" },
      // Step 1: Select & Refresh Pack
      h("div", { class: "step-card " + step1State },
        h("div", { class: "step-head" },
          h("span", { class: "step-num" }, h("span", { class: "step-dot", text: "1" }), "Pack & Needs")),
        h("div", { class: "step-meta", text: r.story + " (" + counts.total + " assets)" }),
        h("div", { class: "step-actions" },
          h("button", { id: "btn-find-packs", type: "button", class: "secondary sm", text: "Find Packs", on: { click: function () { S.showPackFinder = !S.showPackFinder; renderPackFinderHost(); } } }),
          h("button", { id: "btn-studio-refresh", type: "button", class: "secondary sm", text: "Refresh", disabled: S.workflowBusy, on: { click: function () { openStoryPack(r.story); } } }))),
      // Step 2: Render
      h("div", { class: "step-card " + step2State },
        h("div", { class: "step-head" },
          h("span", { class: "step-num" }, h("span", { class: "step-dot", text: "2" }), "Render")),
        h("div", { class: "step-meta", text: needsRender === 0 ? "All assets rendered" : (needsRender + " pending render") }),
        h("div", { class: "step-actions" },
          h("button", { id: "btn-render-dry", type: "button", class: "secondary sm", text: "Dry Run (--ai)", disabled: S.workflowBusy || !S.capabilities.render, on: { click: function () { runDryRender(true); } } }),
          h("button", { id: "btn-render-ai", type: "button", class: "sm", text: "Render AI…", disabled: S.workflowBusy || !S.capabilities.render, on: { click: openRenderModal } }))),
      // Step 3: Review & Approve
      h("div", { class: "step-card " + step3State },
        h("div", { class: "step-head" },
          h("span", { class: "step-num" }, h("span", { class: "step-dot", text: "3" }), "Review")),
        h("div", { class: "step-meta", text: counts.draft > 0 ? (counts.draft + " draft(s) awaiting review") : (counts.final + "/" + counts.total + " approved") }),
        h("div", { class: "step-actions" },
          h("button", { type: "button", class: "secondary sm", text: "Filter Drafts", on: { click: function () { S.status = "draft"; renderReview(); } } }),
          h("button", { type: "button", class: "secondary sm", text: "Contact Sheet", on: { click: function () { location.hash = "#contact-sheet"; } } }))),
      // Step 4: QA Gate
      h("div", { class: "step-card " + step4State },
        h("div", { class: "step-head" },
          h("span", { class: "step-num" }, h("span", { class: "step-dot", text: "4" }), "QA Gate"),
          S.lastQa ? h("span", { class: "badge " + (S.lastQa.ok ? "badge-final" : "badge-rejected"), text: S.lastQa.ok ? "PASS" : (S.lastQa.report.issues.length + " err") }) : null),
        h("div", { class: "step-meta", text: S.lastQa ? ("Checked " + S.lastQa.report.checked + ", passed " + S.lastQa.report.passed) : "Verify dimensions & masks" }),
        h("div", { class: "step-actions" },
          h("button", { id: "btn-qa-drafts", type: "button", class: "secondary sm", text: "QA Drafts", disabled: S.workflowBusy || !S.capabilities.qa, on: { click: function () { runQa(true); } } }),
          h("button", { id: "btn-qa-final", type: "button", class: "secondary sm", text: "QA Finals", disabled: S.workflowBusy || !S.capabilities.qa, on: { click: function () { runQa(false); } } }))),
      // Step 5: Pack
      h("div", { class: "step-card " + step5State },
        h("div", { class: "step-head" },
          h("span", { class: "step-num" }, h("span", { class: "step-dot", text: "5" }), S.capabilities.hostPack ? "Pack Story" : "Export")),
        h("div", { class: "step-meta", text: S.lastPack ? S.lastPack.summary : (S.capabilities.hostPack ? "Write to packs/" + r.story : "Export to folder") }),
        h("div", { class: "step-actions" },
          h("button", { id: "btn-pack-story", type: "button", class: "ok sm", text: S.capabilities.hostPack ? "Pack Story" : "Export", disabled: S.workflowBusy || (!S.capabilities.hostPack && !S.capabilities.export), on: { click: function () { runPack(packDrafts.checked); } } }),
          h("label", { class: "inline-check" }, packDrafts, "Drafts"))))));
}

function viewReview() {
  var main = shell("review");
  var input = h("input", { type: "text", id: "job-input", value: S.jobPath || "", autocomplete: "off", spellcheck: "false", placeholder: "/path/to/asset-job.json" });
  main.appendChild(h("div", { id: "stepper-host" }));
  main.appendChild(h("div", { id: "pack-finder-host" }));
  main.appendChild(h("form", { id: "job-form", on: { submit: function (ev) {
    ev.preventDefault();
    S.jobPath = input.value; S.selected = null;
    var q = new URLSearchParams(); q.set("job", S.jobPath);
    history.replaceState(null, "", "?" + q.toString());
    loadReview();
  } } }, h("label", { style: "flex:1" }, "Job file (asset-job.json)", input), h("button", { type: "submit", id: "job-open", text: "Open" })));
  if (S.fromFlag) main.appendChild(h("p", { id: "pinned-note", class: "dim", text: "Work folder pinned by --work-folder for this run: " + S.folder }));
  main.appendChild(h("div", { id: "review" }));
  main.appendChild(h("div", { id: "console-host" }));
  renderConsole();
  if (S.packs === null) fetchPacks();
  else renderPackFinderHost();
  if (S.jobPath) loadReview();
}

function loadReview() {
  showError(null);
  var host = $("#review");
  if (!host) return Promise.resolve();
  return api("/api/review?job=" + encodeURIComponent(S.jobPath)).then(function (r) {
    S.review = r; S.decoded = {};
    var pill = $("#pack-picker-btn .mono");
    if (pill) pill.textContent = r.story;
    renderStepper();
    renderPackFinderHost();
    renderReview();
  }, function (err) { S.review = null; host.textContent = ""; renderStepper(); renderPackFinderHost(); showError(err, true); });
}

function rowMatches(r) {
  var q = S.search.trim().toLowerCase();
  return (!S.kind || r.kind === S.kind) &&
    (!S.status || r.status === S.status) &&
    (!q || r.key.toLowerCase().indexOf(q) >= 0 || r.kind.toLowerCase().indexOf(q) >= 0 || (r.caption && r.caption.toLowerCase().indexOf(q) >= 0));
}

function renderReview() {
  var host = $("#review");
  if (!host) return;
  host.textContent = "";
  var r = S.review;
  if (!r) return;
  renderStepper();

  var kinds = [];
  r.rows.forEach(function (x) { if (kinds.indexOf(x.kind) < 0) kinds.push(x.kind); });
  if (S.kind && kinds.indexOf(S.kind) < 0) S.kind = "";
  var kindSel = h("select", { id: "filter-kind", on: { change: function (e) { S.kind = e.target.value; renderReview(); } } }, h("option", { value: "", text: "All kinds" }));
  kinds.forEach(function (k) { kindSel.appendChild(h("option", { value: k, text: k })); });
  kindSel.value = S.kind;

  var statusSel = h("select", { id: "filter-status", on: { change: function (e) { S.status = e.target.value; renderReview(); } } }, h("option", { value: "", text: "All statuses" }));
  r.statuses.forEach(function (s) { statusSel.appendChild(h("option", { value: s, text: s })); });
  statusSel.value = S.status;

  var searchInput = h("input", {
    id: "filter-search",
    type: "search",
    placeholder: "Search assets...",
    value: S.search,
    style: "width:100%",
    on: { input: function (e) { S.search = e.target.value; renderReview(); } }
  });

  var shown = r.rows.filter(rowMatches);
  var layout = h("div", { id: "layout" });
  var left = h("div", { class: "rail-panel" },
    h("div", { class: "rail-toolbar" },
      searchInput,
      h("div", { id: "filters" },
        h("label", {}, "Kind", kindSel),
        h("label", {}, "Status", statusSel),
        h("span", { id: "count", text: shown.length + " / " + r.rows.length }))));

  if (r.rows.length === 0) left.appendChild(h("p", { id: "empty", text: "This job needs no assets." }));
  else if (shown.length === 0) left.appendChild(h("p", { id: "empty", text: "No assets match these filters." }));
  else {
    var body = h("tbody", {});
    shown.forEach(function (x) {
      body.appendChild(h("tr", { "data-key": x.key, "aria-selected": S.selected === x.key ? "true" : "false", on: { click: function () { S.selected = x.key; renderReview(); } } },
        h("td", { text: x.key }),
        h("td", { class: "dim", text: x.kind }),
        h("td", { class: "status status-" + x.status, "data-status": x.status, text: x.status }),
        h("td", { class: "dim mono", text: sizeText(x.size) })));
    });
    left.appendChild(h("div", { class: "table-scroll" },
      h("table", { id: "needs" },
        h("thead", {}, h("tr", {}, h("th", { text: "ID" }), h("th", { text: "Kind" }), h("th", { text: "Status" }), h("th", { text: "Size" }))),
        body)));
  }

  var detail = h("div", { id: "detail" });
  layout.appendChild(left);
  layout.appendChild(detail);
  host.appendChild(layout);

  var sel = r.rows.filter(function (x) { return x.key === S.selected && rowMatches(x); })[0];
  if (sel) renderDetail(detail, sel);
  else detail.appendChild(h("p", { class: "dim", id: "pick", text: "Pick an asset from the list to inspect, preview, or approve it." }));
}

function mediaFailed(row, what, err, el) {
  var url = el.currentSrc || el.src;
  return fetch(url).then(function (res) {
    if (!res.ok) return res.json().then(function (d) { var e = errorFrom(d, res.status); return { code: e.code, message: e.message }; }, function () { var e = errorFrom(null, res.status); return { code: e.code, message: e.message }; });
    return { code: "AS-STUDIO-5", message: what + " for " + row.key + " could not be decoded by the browser." };
  }, function (e) { return { code: "AS-STUDIO-11", message: "The studio could not be reached: " + e.message }; })
  .then(function (e) {
    S.decoded[row.key] = "failed";
    showError(new ApiError(e.code, e.message), true);
    var a = $("#approve"); if (a) a.disabled = true;
    var d = $("#decoded"); if (d) d.textContent = "failed: " + e.code;
  });
}

function imageEl(row, url, cls, onLoaded) {
  var img = h("img", { src: url, alt: row.key, class: cls || null });
  img.addEventListener("load", function () {
    S.decoded[row.key] = "ok";
    var d = $("#decoded");
    if (d) {
      var txt = img.naturalWidth + "×" + img.naturalHeight;
      if (row.declared && (row.declared.width !== img.naturalWidth || row.declared.height !== img.naturalHeight)) txt += " (declared " + row.declared.width + "×" + row.declared.height + ")";
      d.textContent = txt;
    }
    if (onLoaded) onLoaded(img);
  });
  img.addEventListener("error", function () { mediaFailed(row, "The image", null, img); });
  return img;
}

function activeViewportDims() {
  var preset = VIEWPORT_PRESETS.filter(function (p) { return p.id === S.viewportPreset; })[0] || VIEWPORT_PRESETS[0];
  if (preset.id === "custom") return { id: "custom", label: "Custom (" + S.customW + "×" + S.customH + ")", w: S.customW, h: S.customH };
  return preset;
}

function buildViewportStage(detail, row, stageEl, extraControls) {
  var presetSel = h("select", { id: "viewport-preset", "aria-label": "Preview size preset" },
    VIEWPORT_PRESETS.map(function (p) { return h("option", { value: p.id, text: p.label }); }));
  presetSel.value = S.viewportPreset;

  var cw = h("input", { id: "viewport-custom-w", type: "number", min: "160", max: "4096", value: String(S.customW), "aria-label": "Custom width" });
  var ch = h("input", { id: "viewport-custom-h", type: "number", min: "160", max: "4096", value: String(S.customH), "aria-label": "Custom height" });
  var customWrap = h("span", { class: "viewport-custom" }, cw, "×", ch);
  var scaleBadge = h("span", { id: "viewport-scale", text: "Fit" });

  var canvas = h("div", { class: "preview-canvas", id: "preview-canvas" });
  var frame = h("div", { class: "device-frame", id: "device-frame" });
  var frameLabel = h("span", { class: "device-frame-label" });

  function applyViewport() {
    var vp = activeViewportDims();
    customWrap.style.display = vp.id === "custom" ? "inline-flex" : "none";
    canvas.textContent = "";
    canvas.className = "preview-canvas";
    stageEl.style.width = "";
    stageEl.style.height = "";
    stageEl.style.aspectRatio = "";

    var natW = (row.declared && row.declared.width) || (row.size && row.size.width) || 0;
    var natH = (row.declared && row.declared.height) || (row.size && row.size.height) || 0;
    var primaryImg = stageEl.querySelector("img");
    if (primaryImg && primaryImg.naturalWidth > 0) {
      natW = primaryImg.naturalWidth;
      natH = primaryImg.naturalHeight;
    }

    if (vp.id === "native") {
      canvas.classList.add("mode-native");
      if (natW > 0 && natH > 0) {
        stageEl.style.width = natW + "px";
        stageEl.style.height = natH + "px";
      }
      canvas.appendChild(stageEl);
      scaleBadge.textContent = natW ? (natW + "×" + natH + " · 100%") : "1:1 Native";
    } else if (vp.id === "fit") {
      canvas.classList.add("mode-fit");
      if (natW > 0 && natH > 0) {
        stageEl.style.aspectRatio = natW + " / " + natH;
      }
      canvas.appendChild(stageEl);
      requestAnimationFrame(function () {
        var box = stageEl.getBoundingClientRect();
        if (natW > 0 && box.width > 0) {
          var pct = Math.round((box.width / natW) * 100);
          scaleBadge.textContent = natW + "×" + natH + " → " + Math.round(box.width) + "×" + Math.round(box.height) + " (" + pct + "%)";
        } else {
          scaleBadge.textContent = "Fit to Window";
        }
      });
    } else {
      canvas.classList.add("mode-preset");
      var availW = Math.max(240, canvas.clientWidth - 28);
      var availH = Math.max(200, Math.round(window.innerHeight * 0.58));
      var scale = Math.min(1, availW / vp.w, availH / vp.h);
      var fw = Math.round(vp.w * scale);
      var fh = Math.round(vp.h * scale);
      frame.style.width = fw + "px";
      frame.style.height = fh + "px";
      frameLabel.textContent = vp.label + " · " + Math.round(scale * 100) + "%";
      frame.textContent = "";
      frame.appendChild(frameLabel);
      if (natW > 0 && natH > 0) {
        var innerScale = Math.min(fw / natW, fh / natH);
        stageEl.style.width = Math.round(natW * innerScale) + "px";
        stageEl.style.height = Math.round(natH * innerScale) + "px";
      }
      frame.appendChild(stageEl);
      canvas.appendChild(frame);
      scaleBadge.textContent = vp.w + "×" + vp.h + " (" + Math.round(scale * 100) + "% viewport)";
    }
  }

  presetSel.addEventListener("change", function () {
    S.viewportPreset = presetSel.value;
    applyViewport();
  });
  cw.addEventListener("change", function () {
    S.customW = Math.max(160, Math.min(4096, Number(cw.value) || 1024));
    applyViewport();
  });
  ch.addEventListener("change", function () {
    S.customH = Math.max(160, Math.min(4096, Number(ch.value) || 600));
    applyViewport();
  });

  var controls = h("div", { class: "viewport-controls" },
    h("span", { class: "dim", text: "Viewport" }),
    presetSel,
    customWrap);
  (extraControls || []).forEach(function (c) { if (c) controls.appendChild(c); });

  detail.appendChild(h("div", { class: "viewport-bar", id: "viewport-bar" }, controls, scaleBadge));
  detail.appendChild(canvas);

  if (typeof ResizeObserver !== "undefined") {
    var ro = new ResizeObserver(function () {
      if (!document.body.contains(canvas)) { ro.disconnect(); return; }
      applyViewport();
    });
    ro.observe(canvas);
  }
  return applyViewport;
}

function renderDetail(detail, row) {
  detail.appendChild(h("div", { class: "detail-header" },
    h("h2", { id: "detail-title", text: row.key }),
    h("span", { class: "badge badge-" + row.status, text: row.status })));

  if (row.mediaError) {
    showError(new ApiError(row.mediaError.code, row.mediaError.message), true);
  }
  var blocked = !!row.mediaError || S.decoded[row.key] === "failed";
  var note = h("textarea", { id: "reject-note", placeholder: "Why? (needed to reject)", "aria-label": "Rejection note" });
  var approve = h("button", { id: "approve", type: "button", class: "ok", text: "Approve", disabled: S.busy || blocked || row.status === "final" || row.status === "missing", on: { click: function () { decide(row, "approve", {}); } } });
  var reject = h("button", { id: "reject", type: "button", class: "danger", text: "Reject", disabled: S.busy || row.status === "rejected" || row.status === "missing", on: { click: function () { decide(row, "reject", { note: note.value }); } } });
  detail.appendChild(h("div", { id: "actions" }, approve, h("div", {}, note), reject));

  if (row.media === "image" && row.mediaUrl && !row.mediaError) {
    if (row.kind === "glow") {
      var stage = h("div", { id: "stage" });
      var refreshVp = null;
      if (row.overlay && row.overlay.mediaUrl) {
        var baseImg = h("img", { id: "painting-img", src: row.overlay.mediaUrl, alt: row.overlay.key });
        baseImg.addEventListener("load", function () { if (refreshVp) refreshVp(); });
        stage.appendChild(baseImg);
      }
      var mask = imageEl(row, row.mediaUrl, "mask", function () { if (refreshVp) refreshVp(); });
      mask.id = "mask-img";
      stage.appendChild(mask);
      var maskCb = h("input", { type: "checkbox", id: "mask-toggle", checked: true, on: { change: function (e) { mask.style.display = e.target.checked ? "" : "none"; } } });
      var maskLbl = h("label", { class: "inline-check" }, maskCb, h("span", {}, "Show glow mask"));
      if (!(row.overlay && row.overlay.mediaUrl)) {
        detail.appendChild(h("p", { id: "overlay-missing", class: "dim", text: "The painting for this mask (" + (row.overlay ? row.overlay.key : "unknown") + ") has no file yet; the mask is shown alone." }));
      }
      refreshVp = buildViewportStage(detail, row, stage, [maskLbl]);
      refreshVp();
      renderGlowBrush(detail, row, stage);
    } else if (row.kind === "portrait") {
      var cstage = h("div", { id: "chin-stage" });
      var refreshPort = null;
      var pimg = imageEl(row, row.mediaUrl, null, function () { if (refreshPort) refreshPort(); });
      pimg.id = "preview";
      cstage.appendChild(pimg);
      var chinVal = typeof row.chin === "number" ? row.chin : 0.7;
      var line = h("div", { id: "chin-line" });
      line.style.top = (chinVal * 100).toFixed(1) + "%";
      cstage.appendChild(line);
      refreshPort = buildViewportStage(detail, row, cstage, []);
      refreshPort();
      renderChinEditor(detail, row, chinVal, line);
    } else {
      var owrap = h("div", { class: "overlay-wrap", id: "image-overlay-wrap" });
      var refreshImg = null;
      var img = imageEl(row, row.mediaUrl, null, function () { if (refreshImg) refreshImg(); });
      img.id = "preview";
      owrap.appendChild(img);
      var safeToggleEl = renderSafeZoneTools(row, owrap);
      refreshImg = buildViewportStage(detail, row, owrap, [safeToggleEl]);
      refreshImg();
      renderRedlineTools(detail, row, owrap);
    }
    if (row.takes && row.takes.length > 1) renderTakeCompare(detail, row);
  } else if (row.media === "audio" && row.mediaUrl && !row.mediaError) {
    var audio = h("audio", { id: "player", controls: true, preload: "metadata", src: row.mediaUrl });
    audio.addEventListener("loadedmetadata", function () {
      S.decoded[row.key] = "ok";
      var d = $("#decoded"); if (d) d.textContent = "audio, " + audio.duration.toFixed(2) + " s";
    });
    audio.addEventListener("error", function () { mediaFailed(row, "The audio", null, audio); });
    var state = h("span", { id: "play-state", class: "dim mono", text: "stopped" });
    audio.addEventListener("playing", function () { state.textContent = "playing"; });
    audio.addEventListener("ended", function () { state.textContent = "ended"; });
    audio.addEventListener("pause", function () { if (!audio.ended) state.textContent = "stopped"; });
    var play = h("button", { id: "play", type: "button", class: "secondary", text: "Play", on: { click: function () {
      audio.currentTime = 0;
      audio.play().catch(function (e) { showError(new ApiError("AS-STUDIO-5", "The audio for " + row.key + " could not be played: " + e.message), true); });
    } } });
    var acard = h("div", { class: "audio-card" },
      h("div", { class: "audio-controls" }, play, state,
        row.audioMetrics ? h("span", { id: "audio-metrics", class: "dim mono", text: "Loudness: " + row.audioMetrics.lufs + " LUFS | True peak: " + row.audioMetrics.truePeakDb + " dBFS" + (row.audioMetrics.clipped ? " | CLIPPED" : "") }) : null),
      audio);
    if (row.caption !== null) acard.appendChild(h("p", { id: "caption", text: row.caption }));
    detail.appendChild(acard);
    renderAudioRedlineTools(detail, row);
    if (row.takes && row.takes.length > 1) renderTakeCompare(detail, row);
  } else if (!row.media && row.status !== "missing" && !row.mediaError) {
    detail.appendChild(h("p", { id: "no-preview", class: "dim", text: "No preview for this file type." }));
  } else if (row.status === "missing") {
    detail.appendChild(h("p", { id: "missing-note", class: "dim", text: "No file yet. Use the Render step above to generate this asset." }));
    if (row.caption !== null) detail.appendChild(h("p", { id: "caption", text: row.caption }));
  }

  var dl = h("dl", { class: "meta-grid" });
  function add(k, v, id) {
    dl.appendChild(h("div", { class: "meta-item" }, h("dt", { text: k }), h("dd", { id: id || null, text: v })));
  }
  add("Kind", row.kind, "d-kind");
  add("Status", row.status, "d-status");
  add("Profile", row.profile || "none", "d-profile");
  add("File", row.file || "unavailable", "d-file");
  add("Recorded size", sizeText(row.size), "d-size");
  add("Declared size", row.declared ? row.declared.width + "×" + row.declared.height : "unavailable", "d-declared");
  add("Decoded", row.mediaError ? ("failed: " + row.mediaError.code) : (row.media ? "loading" : "nothing to decode"), "decoded");
  if (row.speaker) add("Speaker", row.speaker, "d-speaker");
  add("Notes", row.notes.length ? row.notes.join(" | ") : "none", "d-notes");
  detail.appendChild(dl);
}

function decide(row, action, extra) {
  if (S.busy) return;
  S.busy = true;
  ["#approve", "#reject"].forEach(function (s) { var b = $(s); if (b) b.disabled = true; });
  showError(null);
  showWarning(null);
  var body = { job: S.jobPath, id: row.key, file: row.file, status: row.status };
  for (var k in extra) body[k] = extra[k];
  return api("/api/" + action, body).then(function (data) { return { err: null, warning: data && data.warning ? data.warning : null }; }, function (err) { return { err: err, warning: null }; })
    .then(function (res) {
      S.busy = false;
      return loadReview().then(function () {
        if (res.err) showError(res.err, true);
        if (res.warning) showWarning(res.warning);
      });
    });
}

function renderChinEditor(detail, row, initial, lineEl) {
  var slider = h("input", { id: "chin-slider", type: "range", min: "0", max: "1", step: "0.01", value: String(initial) });
  var readout = h("span", { id: "chin-readout", class: "mono", text: initial.toFixed(2) });
  slider.addEventListener("input", function () {
    var v = Number(slider.value);
    lineEl.style.top = (v * 100).toFixed(1) + "%";
    readout.textContent = v.toFixed(2);
  });
  var save = h("button", { id: "chin-save", type: "button", text: "Save chin line", on: { click: function () {
    showError(null);
    api("/api/chin", { job: S.jobPath, id: row.key, chin: Number(slider.value) })
      .then(function () { return loadReview(); }, function (err) { showError(err, true); });
  } } });
  detail.appendChild(h("div", { class: "editor-box", id: "chin-editor" },
    h("h3", { text: "Chin line (0 = top, 1 = bottom)" }),
    h("div", { class: "editor-row" }, slider, readout, save)));
}

function renderGlowBrush(detail, row, stage) {
  var w = (row.declared && row.declared.width) || (row.size && row.size.width) || 512;
  var ht = (row.declared && row.declared.height) || (row.size && row.size.height) || 288;
  var canvas = h("canvas", { id: "glow-canvas", width: String(w), height: String(ht) });
  canvas.style.display = "none";
  stage.appendChild(canvas);
  var ctx2d = canvas.getContext("2d");
  var drawing = false;
  var brushSize = h("input", { id: "glow-brush-size", type: "range", min: "8", max: "160", value: "48" });
  var toggle = h("button", { id: "glow-paint-toggle", type: "button", class: "secondary", text: "Paint glow mask", on: { click: function () {
    var on = canvas.style.display === "none";
    canvas.style.display = on ? "block" : "none";
    if (on && ctx2d) { ctx2d.fillStyle = "#000"; ctx2d.fillRect(0, 0, w, ht); }
    toggle.textContent = on ? "Hide brush canvas" : "Paint glow mask";
  } } });
  function dab(ev) {
    if (!ctx2d) return;
    var rect = canvas.getBoundingClientRect();
    var x = ((ev.clientX - rect.left) / rect.width) * w;
    var y = ((ev.clientY - rect.top) / rect.height) * ht;
    var r = Number(brushSize.value);
    var g = ctx2d.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.6)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx2d.fillStyle = g;
    ctx2d.beginPath(); ctx2d.arc(x, y, r, 0, Math.PI * 2); ctx2d.fill();
  }
  canvas.addEventListener("pointerdown", function (ev) { drawing = true; dab(ev); });
  canvas.addEventListener("pointermove", function (ev) { if (drawing) dab(ev); });
  window.addEventListener("pointerup", function () { drawing = false; });
  var save = h("button", { id: "glow-save", type: "button", text: "Save painted mask", on: { click: function () {
    showError(null);
    var b64 = canvas.toDataURL("image/png").replace(/^data:image\/png;base64,/, "");
    api("/api/glow-mask", { job: S.jobPath, id: row.key, pngBase64: b64, width: w, height: ht })
      .then(function () { canvas.style.display = "none"; return loadReview(); }, function (err) { showError(err, true); });
  } } });
  detail.appendChild(h("div", { class: "editor-box", id: "glow-editor" },
    h("h3", { text: "Soft-brush glow mask editor" }),
    h("div", { class: "editor-row" }, toggle, h("label", {}, "Brush", brushSize), save)));
}

function viewCamera() {
  var main = shell("camera");
  if (!S.review) {
    main.appendChild(h("div", { class: "panel-card" }, h("p", { class: "dim", text: "Open a job in Review first, then switch to Painting Editor." })));
    return;
  }
  var moments = S.review.moments || [];
  if (moments.length === 0) {
    main.appendChild(h("div", { class: "panel-card" }, h("p", { id: "camera-empty", class: "dim", text: "This job has no moments to edit." })));
    return;
  }
  var sel = h("select", { id: "camera-moment" }, moments.map(function (m) { return h("option", { value: m.id, text: m.id + " (" + m.picture + ")" }); }));
  var moves = ["push-in", "pull-out", "pan-left", "pan-right", "tilt-up", "tilt-down", "drift"];
  var speeds = ["slow", "medium", "fast"];
  var moveSel = h("select", { id: "camera-move" }, moves.map(function (m) { return h("option", { value: m, text: m }); }));
  var speedSel = h("select", { id: "camera-speed" }, speeds.map(function (s) { return h("option", { value: s, text: s }); }));
  var fx = h("input", { id: "focus-x", type: "number", min: "0", max: "1", step: "0.05", value: "0.25", style: "width:76px" });
  var fy = h("input", { id: "focus-y", type: "number", min: "0", max: "1", step: "0.05", value: "0.25", style: "width:76px" });
  var fw = h("input", { id: "focus-w", type: "number", min: "0.1", max: "1", step: "0.05", value: "0.5", style: "width:76px" });
  var fh = h("input", { id: "focus-h", type: "number", min: "0.1", max: "1", step: "0.05", value: "0.5", style: "width:76px" });
  var previewImg = h("img", { id: "camera-preview", alt: "Moment painting" });
  var camStage = h("div", { class: "overlay-wrap" }, previewImg);
  var vpHost = h("div", {});
  var refreshCamVp = buildViewportStage(vpHost, { declared: null, size: null }, camStage, []);
  previewImg.addEventListener("load", function () { refreshCamVp(); });
  function sync() {
    var m = moments.filter(function (x) { return x.id === sel.value; })[0] || moments[0];
    var cam = m.camera || {};
    moveSel.value = cam.move || "drift";
    speedSel.value = cam.speed || "slow";
    var f = cam.focus || { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
    fx.value = String(f.x); fy.value = String(f.y); fw.value = String(f.w); fh.value = String(f.h);
    if (m.mediaUrl) { previewImg.src = m.mediaUrl; previewImg.hidden = false; } else previewImg.hidden = true;
    refreshCamVp();
  }
  sel.addEventListener("change", sync);
  var save = h("button", { id: "camera-save", type: "button", text: "Save to camera.json", on: { click: function () {
    showError(null);
    var camera = { move: moveSel.value, speed: speedSel.value, focus: { x: Number(fx.value), y: Number(fy.value), w: Number(fw.value), h: Number(fh.value) } };
    api("/api/camera", { job: S.jobPath, momentId: sel.value, camera: camera })
      .then(function () { return loadReview(); }, function (err) { showError(err, true); });
  } } });
  main.appendChild(h("div", { class: "editor-box", id: "camera-editor" },
    h("h3", { text: "Painting camera editor (writes camera.json)" }),
    h("div", { class: "editor-row" }, h("label", {}, "Moment", sel), h("label", {}, "Move", moveSel), h("label", {}, "Speed", speedSel)),
    h("div", { class: "editor-row" }, h("label", {}, "Focus X", fx), h("label", {}, "Y", fy), h("label", {}, "W", fw), h("label", {}, "H", fh), save),
    vpHost));
  sync();
}

function renderSafeZoneTools(row, wrap) {
  var presets = [
    { label: "TV 90% safe", x: 0.05, y: 0.05, w: 0.9, h: 0.9 },
    { label: "8:9 center crop", x: 0.25, y: 0, w: 0.5, h: 1 },
    { label: "Lower-third caption", x: 0, y: 0.67, w: 1, h: 0.33 }
  ].concat(row.safeZones || []);
  var layer = h("div", { id: "safe-zone-layer" });
  wrap.appendChild(layer);
  var cb = h("input", { id: "safe-zone-toggle", type: "checkbox" });
  cb.addEventListener("change", function () {
    layer.textContent = "";
    if (!cb.checked) return;
    presets.forEach(function (z) {
      var box = h("div", { class: "safe-zone", text: z.label });
      box.style.left = (z.x * 100) + "%"; box.style.top = (z.y * 100) + "%";
      box.style.width = (z.w * 100) + "%"; box.style.height = (z.h * 100) + "%";
      layer.appendChild(box);
    });
  });
  return h("label", { class: "inline-check" }, cb, h("span", {}, "Safe zones"));
}

function renderRedlineTools(detail, row, wrap) {
  (row.annotations || []).forEach(function (a) {
    if (!a.box) return;
    var b = h("div", { class: "redline-box", text: a.text });
    b.style.left = (a.box.x * 100) + "%"; b.style.top = (a.box.y * 100) + "%";
    b.style.width = (a.box.w * 100) + "%"; b.style.height = (a.box.h * 100) + "%";
    wrap.appendChild(b);
  });
  var rx = h("input", { type: "number", min: "0", max: "1", step: "0.05", value: "0.25", style: "width:70px" });
  var ry = h("input", { type: "number", min: "0", max: "1", step: "0.05", value: "0.25", style: "width:70px" });
  var rw = h("input", { type: "number", min: "0.05", max: "1", step: "0.05", value: "0.4", style: "width:70px" });
  var rh = h("input", { type: "number", min: "0.05", max: "1", step: "0.05", value: "0.3", style: "width:70px" });
  var note = h("input", { id: "redline-text", type: "text", placeholder: "Redline note for this region" });
  var add = h("button", { id: "redline-add", type: "button", class: "secondary", text: "Add visual redline", on: { click: function () {
    showError(null);
    api("/api/annotate", { job: S.jobPath, id: row.key, text: note.value, box: { x: Number(rx.value), y: Number(ry.value), w: Number(rw.value), h: Number(rh.value) } })
      .then(function () { return loadReview(); }, function (err) { showError(err, true); });
  } } });
  detail.appendChild(h("div", { class: "editor-box", id: "redline-editor" },
    h("h3", { text: "Visual redline annotations" }),
    h("div", { class: "editor-row" }, h("label", {}, "X", rx), h("label", {}, "Y", ry), h("label", {}, "W", rw), h("label", {}, "H", rh)),
    h("div", { class: "editor-row" }, note, add)));
}

function renderAudioRedlineTools(detail, row) {
  var start = h("input", { type: "number", min: "0", step: "0.1", value: "0", style: "width:80px" });
  var end = h("input", { type: "number", min: "0", step: "0.1", value: "1", style: "width:80px" });
  var note = h("input", { id: "audio-note-text", type: "text", placeholder: "Timestamped audio note" });
  var add = h("button", { id: "audio-note-add", type: "button", class: "secondary", text: "Add timestamp note", on: { click: function () {
    showError(null);
    api("/api/annotate", { job: S.jobPath, id: row.key, text: note.value, timeRange: { start: Number(start.value), end: Number(end.value) } })
      .then(function () { return loadReview(); }, function (err) { showError(err, true); });
  } } });
  detail.appendChild(h("div", { class: "editor-box", id: "audio-redline-editor" },
    h("h3", { text: "Timestamped audio notes" }),
    h("div", { class: "editor-row" }, h("label", {}, "Start (s)", start), h("label", {}, "End (s)", end), note, add)));
}

function renderTakeCompare(detail, row) {
  var takes = row.takes || [];
  var selA = h("select", { id: "take-a" }, takes.map(function (t) { return h("option", { value: String(t.take), text: "Take #" + t.take }); }));
  var selB = h("select", { id: "take-b" }, takes.map(function (t) { return h("option", { value: String(t.take), text: "Take #" + t.take }); }));
  selA.value = String(takes[0].take);
  selB.value = String(takes[takes.length - 1].take);
  var grid = h("div", { class: "ab-grid" });
  function syncAB() {
    grid.textContent = "";
    [selA.value, selB.value].forEach(function (val) {
      var t = takes.filter(function (x) { return String(x.take) === val; })[0];
      if (!t) return;
      var card = h("div", {}, h("p", { class: "dim mono", text: "Take #" + t.take + (t.file === row.file ? " (active)" : "") }));
      if (row.media === "image") card.appendChild(h("img", { src: t.mediaUrl, alt: row.key + " take " + t.take }));
      else if (row.media === "audio") card.appendChild(h("audio", { controls: true, src: t.mediaUrl }));
      card.appendChild(h("button", { type: "button", class: "secondary sm", text: "Use take #" + t.take, on: { click: function () {
        api("/api/pick", { job: S.jobPath, id: row.key, take: t.take })
          .then(function () { return loadReview(); }, function (err) { showError(err, true); });
      } } }));
      grid.appendChild(card);
    });
  }
  selA.addEventListener("change", syncAB);
  selB.addEventListener("change", syncAB);
  syncAB();
  detail.appendChild(h("div", { class: "editor-box", id: "take-compare" },
    h("h3", { text: "A/B Take comparison (" + takes.length + " takes)" }),
    h("div", { class: "editor-row" }, h("label", {}, "Left", selA), h("label", {}, "Right", selB)),
    grid));
}

function viewContactSheet() {
  var main = shell("contact-sheet");
  if (!S.review) {
    main.appendChild(h("div", { class: "panel-card" }, h("p", { class: "dim", text: "Open a job in Review first, then switch to Contact Sheet." })));
    return;
  }
  var selected = {};
  var batchNote = h("input", { id: "batch-note", type: "text", placeholder: "Note for batch reject" });
  function runBatch(action, extra) {
    var ids = Object.keys(selected).filter(function (k) { return selected[k]; });
    if (ids.length === 0) return;
    showError(null);
    var body = { job: S.jobPath, action: action, ids: ids };
    for (var k in (extra || {})) body[k] = extra[k];
    api("/api/batch", body).then(function () { return loadReview().then(viewContactSheet); }, function (err) { showError(err, true); });
  }
  main.appendChild(h("div", { class: "panel-card" },
    h("div", { class: "editor-row", id: "batch-bar" },
      h("button", { id: "batch-approve", type: "button", class: "ok", text: "Batch Approve", on: { click: function () { runBatch("approve"); } } }),
      batchNote,
      h("button", { id: "batch-reject", type: "button", class: "danger", text: "Batch Reject", on: { click: function () { runBatch("reject", { note: batchNote.value }); } } }))));
  var grid = h("div", { id: "contact-grid" });
  S.review.rows.forEach(function (x) {
    var cb = h("input", { type: "checkbox", on: { change: function () { selected[x.key] = cb.checked; } } });
    var card = h("div", { class: "contact-card", "data-key": x.key },
      h("div", { class: "editor-row" }, cb, h("strong", { class: "mono", text: x.key })),
      h("span", { class: "badge badge-" + x.status, text: x.kind + " · " + x.status + (x.stage ? " (" + x.stage + ")" : "") }));
    if (x.media === "image" && x.mediaUrl) card.appendChild(h("img", { src: x.mediaUrl, alt: x.key }));
    else if (x.media === "audio" && x.mediaUrl) card.appendChild(h("audio", { controls: true, src: x.mediaUrl, style: "width:100%" }));
    card.appendChild(h("button", { type: "button", class: "secondary sm", text: "Inspect", on: { click: function () { S.selected = x.key; location.hash = "#"; } } }));
    grid.appendChild(card);
  });
  main.appendChild(grid);
}

function route() {
  if (!S.folder) return viewSetup();
  if (location.hash === "#settings") return viewSettings();
  if (location.hash === "#contact-sheet") return viewContactSheet();
  if (location.hash === "#camera") return viewCamera();
  return viewReview();
}

window.addEventListener("unhandledrejection", function (ev) {
  var r = ev.reason;
  showError(r instanceof ApiError ? r : new ApiError("AS-STUDIO-12", "Something went wrong in the page: " + (r && r.message ? r.message : String(r))), true);
});
window.addEventListener("hashchange", function () { if (S.folder) route(); });
refreshState().then(route, function (err) {
  app.textContent = "";
  app.appendChild(h("main", {}, h("p", { id: "error", role: "alert", "data-code": err.code, text: err.code + ": " + err.message })));
});
`;

export const pageHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>asset-studio</title>
<style>${css}</style>
</head>
<body>
<div id="app"></div>
<script>${script}</script>
</body>
</html>
`;
