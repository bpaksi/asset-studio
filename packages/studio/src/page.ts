// The whole page: HTML, CSS and a small plain script. Nothing is built or
// fetched from elsewhere. Dynamic text is only ever set with textContent.
// The script never uses backticks or dollar-brace, so it can sit in this string.

const css = `
:root { color-scheme: dark; --bg:#14161a; --panel:#1d2026; --line:#2f343d; --fg:#e6e8ec; --dim:#9aa3b2; --accent:#6aa7ff; --bad:#ff7a7a; --ok:#6fd08c; }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--fg); font:14px/1.45 system-ui, sans-serif; }
header { display:flex; gap:16px; align-items:center; padding:10px 16px; border-bottom:1px solid var(--line); }
header h1 { font-size:16px; margin:0; }
header a { color:var(--accent); cursor:pointer; text-decoration:none; }
main { padding:16px; }
form { display:flex; gap:8px; align-items:end; flex-wrap:wrap; margin-bottom:12px; }
label { display:flex; flex-direction:column; gap:4px; color:var(--dim); }
input[type=text], select, textarea { background:var(--panel); color:var(--fg); border:1px solid var(--line); border-radius:4px; padding:6px 8px; font:inherit; }
input[type=text] { min-width:420px; }
button { background:var(--accent); color:#06101f; border:0; border-radius:4px; padding:7px 14px; font:inherit; cursor:pointer; }
button:disabled { opacity:.4; cursor:not-allowed; }
button.secondary { background:var(--panel); color:var(--fg); border:1px solid var(--line); }
#error { border:1px solid var(--bad); color:var(--bad); background:#2a1717; padding:8px 12px; border-radius:4px; margin:0 0 12px; white-space:pre-wrap; }
#error[hidden] { display:none; }
#warning { border:1px solid #d4a72c; color:#ffe9a8; background:#3a301a; padding:8px 12px; border-radius:4px; margin:0 0 12px; white-space:pre-wrap; }
#warning[hidden] { display:none; }
#layout { display:grid; grid-template-columns:520px minmax(0,1fr); gap:20px; align-items:start; }
table { border-collapse:collapse; width:100%; }
th, td { text-align:left; padding:5px 8px; border-bottom:1px solid var(--line); vertical-align:top; }
tbody tr { cursor:pointer; }
tbody tr[aria-selected=true] { background:#243049; }
.status { font-weight:600; }
.status-final { color:var(--ok); } .status-rejected { color:var(--bad); } .status-draft { color:var(--accent); } .status-missing { color:var(--dim); }
.dim { color:var(--dim); }
#filters { display:flex; gap:12px; margin-bottom:8px; }
#empty { padding:12px; color:var(--dim); }
#detail { min-width:0; }
#detail h2 { margin:0 0 6px; font-size:16px; }
dl { display:grid; grid-template-columns:max-content 1fr; gap:2px 12px; margin:0 0 10px; }
dt { color:var(--dim); } dd { margin:0; overflow-wrap:anywhere; }
#stage { position:relative; display:inline-block; line-height:0; outline:1px solid var(--line); }
#stage img { display:block; }
#stage img.mask { position:absolute; left:0; top:0; mix-blend-mode:screen; }
#chin-stage { position:relative; display:inline-block; line-height:0; }
#chin-line { position:absolute; left:0; right:0; height:2px; background:#ffcf56; pointer-events:none; box-shadow:0 0 4px #000; }
#glow-canvas { position:absolute; left:0; top:0; cursor:crosshair; }
.editor-box { margin-top:12px; padding:10px 12px; background:var(--panel); border:1px solid var(--line); border-radius:4px; }
.editor-box h3 { margin:0 0 8px; font-size:14px; }
.editor-row { display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:8px; }
#contact-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:12px; margin-top:12px; }
.contact-card { background:var(--panel); border:1px solid var(--line); border-radius:4px; padding:8px; display:flex; flex-direction:column; gap:6px; }
.contact-card img { width:100%; height:130px; object-fit:cover; border-radius:2px; background:#0d0f13; }
.overlay-wrap { position:relative; display:inline-block; line-height:0; }
.safe-zone { position:absolute; border:1px dashed #6aa7ff; pointer-events:none; font-size:11px; color:#6aa7ff; padding:2px 4px; }
.redline-box { position:absolute; border:2px solid var(--bad); pointer-events:none; font-size:11px; color:#ffd6d9; background:rgba(255,122,122,0.12); padding:1px 3px; }
.ab-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:8px; }
.ab-grid img { max-width:100%; display:block; border:1px solid var(--line); }
#preview { display:block; outline:1px solid var(--line); }
#caption { font-size:16px; margin:8px 0; padding:8px; background:var(--panel); border-left:3px solid var(--accent); }
#actions { margin-top:12px; display:flex; gap:12px; align-items:start; }
#reject-note { width:320px; height:54px; }
`;

const script = String.raw`
"use strict";
var $ = function (s) { return document.querySelector(s); };
var app = $("#app");
var S = { folder: null, saved: null, fromFlag: false, jobPath: null, review: null, kind: "", status: "", selected: null, busy: false, decoded: {} };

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
    el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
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
  box.textContent = err.code + ": " + err.message;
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

function shell(view) {
  app.textContent = "";
  var nav = h("header", {}, h("h1", { text: "asset-studio" }));
  if (view !== "setup") {
    nav.appendChild(h("a", { id: "nav-review", href: "#", text: "Review" }));
    nav.appendChild(h("a", { id: "nav-contact", href: "#contact-sheet", text: "Contact Sheet" }));
    nav.appendChild(h("a", { id: "nav-camera", href: "#camera", text: "Painting Editor" }));
    nav.appendChild(h("a", { id: "nav-settings", href: "#settings", text: "Settings" }));
  }
  app.appendChild(nav);
  var main = h("main", {}, h("p", { id: "error", role: "alert", hidden: true }), h("p", { id: "warning", role: "status", hidden: true }));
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
    S.folder = s.workFolder; S.saved = s.saved; S.fromFlag = s.fromFlag;
    if (!S.jobPath) S.jobPath = new URLSearchParams(location.search).get("job") || s.job || "";
  });
}

function viewSetup() {
  var main = shell("setup");
  main.appendChild(h("h2", { text: "Choose the work folder" }));
  main.appendChild(h("p", { class: "dim", text: "Where asset-studio keeps each story's index, notes and files." }));
  main.appendChild(pathForm("setup-form", "Work folder path", "", function (v) { return saveFolder(v).then(route); }));
}

function viewSettings() {
  var main = shell("settings");
  main.appendChild(h("h2", { text: "Settings" }));
  main.appendChild(h("p", { id: "current-folder", text: "Work folder in use: " + S.folder }));
  if (S.fromFlag) main.appendChild(h("p", { class: "dim", id: "flag-note", text: "This run uses --work-folder. Saving changes the saved setting for later runs." }));
  main.appendChild(pathForm("settings-form", "Work folder path", S.saved || S.folder, function (v) {
    return saveFolder(v).then(function () {
      $("#current-folder").textContent = "Work folder in use: " + S.folder;
      main.appendChild(h("p", { id: "saved-note", text: "Saved." }));
    });
  }));
}

function sizeText(size) {
  if (!size) return "unavailable";
  if (size.seconds !== undefined) return size.seconds + " s";
  return size.width + "×" + size.height;
}

function viewReview() {
  var main = shell("review");
  var input = h("input", { type: "text", id: "job-input", value: S.jobPath || "", autocomplete: "off", spellcheck: "false" });
  main.appendChild(h("form", { id: "job-form", on: { submit: function (ev) {
    ev.preventDefault();
    S.jobPath = input.value; S.selected = null;
    var q = new URLSearchParams(); q.set("job", S.jobPath);
    history.replaceState(null, "", "?" + q.toString());
    loadReview();
  } } }, h("label", {}, "Job file (asset-job.json)", input), h("button", { type: "submit", id: "job-open", text: "Open" })));
  if (S.fromFlag) main.appendChild(h("p", { id: "pinned-note", class: "dim", text: "Work folder pinned by --work-folder for this run: " + S.folder }));
  main.appendChild(h("div", { id: "review" }));
  if (S.jobPath) loadReview();
}

function loadReview() {
  showError(null);
  var host = $("#review");
  if (!host) return Promise.resolve();
  return api("/api/review?job=" + encodeURIComponent(S.jobPath)).then(function (r) {
    S.review = r; S.decoded = {}; renderReview();
  }, function (err) { S.review = null; host.textContent = ""; showError(err, true); });
}

function rowMatches(r) {
  return (!S.kind || r.kind === S.kind) && (!S.status || r.status === S.status);
}

function renderReview() {
  var host = $("#review"); host.textContent = "";
  var r = S.review;
  var kinds = []; r.rows.forEach(function (x) { if (kinds.indexOf(x.kind) < 0) kinds.push(x.kind); });
  if (S.kind && kinds.indexOf(S.kind) < 0) S.kind = "";
  var kindSel = h("select", { id: "filter-kind", on: { change: function (e) { S.kind = e.target.value; renderReview(); } } }, h("option", { value: "", text: "All kinds" }));
  kinds.forEach(function (k) { kindSel.appendChild(h("option", { value: k, text: k })); });
  kindSel.value = S.kind;
  var statusSel = h("select", { id: "filter-status", on: { change: function (e) { S.status = e.target.value; renderReview(); } } }, h("option", { value: "", text: "All statuses" }));
  r.statuses.forEach(function (s) { statusSel.appendChild(h("option", { value: s, text: s })); });
  statusSel.value = S.status;
  var shown = r.rows.filter(rowMatches);
  host.appendChild(h("h2", { id: "story", text: "Story: " + r.story }));
  host.appendChild(h("div", { id: "filters" }, h("label", {}, "Kind", kindSel), h("label", {}, "Status", statusSel),
    h("span", { id: "count", class: "dim", text: shown.length + " of " + r.rows.length + " assets" })));
  var layout = h("div", { id: "layout" });
  var left = h("div", {});
  if (r.rows.length === 0) left.appendChild(h("p", { id: "empty", text: "This job needs no assets." }));
  else if (shown.length === 0) left.appendChild(h("p", { id: "empty", text: "No assets match these filters." }));
  else {
    var body = h("tbody", {});
    shown.forEach(function (x) {
      body.appendChild(h("tr", { "data-key": x.key, "aria-selected": S.selected === x.key ? "true" : "false", on: { click: function () { S.selected = x.key; renderReview(); } } },
        h("td", { text: x.key }), h("td", { text: x.kind }),
        h("td", { class: "status status-" + x.status, "data-status": x.status, text: x.status }),
        h("td", { class: "dim", text: sizeText(x.size) })));
    });
    left.appendChild(h("table", { id: "needs" }, h("thead", {}, h("tr", {}, h("th", { text: "ID" }), h("th", { text: "Kind" }), h("th", { text: "Status" }), h("th", { text: "Size" }))), body));
  }
  var detail = h("div", { id: "detail" });
  layout.appendChild(left); layout.appendChild(detail);
  host.appendChild(layout);
  var sel = r.rows.filter(function (x) { return x.key === S.selected && rowMatches(x); })[0];
  if (sel) renderDetail(detail, sel);
  else detail.appendChild(h("p", { class: "dim", id: "pick", text: "Pick an asset to look at it." }));
}

function mediaFailed(row, what, err, el) {
  // The server explains a bad file with its own code; ask it.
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

function imageEl(row, url, cls) {
  var img = h("img", { src: url, alt: row.key, class: cls || null });
  img.addEventListener("load", function () {
    S.decoded[row.key] = "ok";
    var d = $("#decoded");
    if (d) {
      var txt = img.naturalWidth + "×" + img.naturalHeight;
      if (row.declared && (row.declared.width !== img.naturalWidth || row.declared.height !== img.naturalHeight)) txt += " (declared " + row.declared.width + "×" + row.declared.height + ")";
      d.textContent = txt;
    }
  });
  img.addEventListener("error", function () { mediaFailed(row, "The image", null, img); });
  return img;
}

function renderDetail(detail, row) {
  detail.appendChild(h("h2", { id: "detail-title", text: row.key }));
  var dl = h("dl", {});
  function add(k, v, id) { dl.appendChild(h("dt", { text: k })); dl.appendChild(h("dd", { id: id || null, text: v })); }
  add("Kind", row.kind, "d-kind");
  add("Status", row.status, "d-status");
  add("Profile", row.profile || "none", "d-profile");
  add("File", row.file || "unavailable", "d-file");
  add("Recorded size", sizeText(row.size), "d-size");
  add("Declared size", row.declared ? row.declared.width + "×" + row.declared.height : "unavailable", "d-declared");
  add("Decoded", row.media ? "loading" : "nothing to decode", "decoded");
  if (row.speaker) add("Speaker", row.speaker, "d-speaker");
  add("Notes", row.notes.length ? row.notes.join(" | ") : "none", "d-notes");
  detail.appendChild(dl);

  if (row.mediaError) {
    showError(new ApiError(row.mediaError.code, row.mediaError.message), true);
    $("#decoded") && ($("#decoded").textContent = "failed: " + row.mediaError.code);
  }
  var blocked = !!row.mediaError || S.decoded[row.key] === "failed";
  var note = h("textarea", { id: "reject-note", placeholder: "Why? (needed to reject)", "aria-label": "Rejection note" });
  var approve = h("button", { id: "approve", type: "button", text: "Approve", disabled: S.busy || blocked || row.status === "final" || row.status === "missing", on: { click: function () { decide(row, "approve", {}); } } });
  var reject = h("button", { id: "reject", type: "button", class: "secondary", text: "Reject", disabled: S.busy || row.status === "rejected" || row.status === "missing", on: { click: function () { decide(row, "reject", { note: note.value }); } } });
  detail.appendChild(h("div", { id: "actions" }, approve, h("div", {}, note), reject));
  if (row.media === "image" && row.mediaUrl && !row.mediaError) {
    if (row.kind === "glow") {
      var stage = h("div", { id: "stage" });
      if (row.overlay && row.overlay.mediaUrl) stage.appendChild(h("img", { id: "painting-img", src: row.overlay.mediaUrl, alt: row.overlay.key }));
      var mask = imageEl(row, row.mediaUrl, "mask"); mask.id = "mask-img";
      stage.appendChild(mask);
      detail.appendChild(h("label", {}, h("span", {}, "Show glow mask"), h("input", { type: "checkbox", id: "mask-toggle", checked: true, on: { change: function (e) { mask.style.display = e.target.checked ? "" : "none"; } } })));
      if (!(row.overlay && row.overlay.mediaUrl)) detail.appendChild(h("p", { id: "overlay-missing", class: "dim", text: "The painting for this mask (" + (row.overlay ? row.overlay.key : "unknown") + ") has no file yet; the mask is shown alone." }));
      detail.appendChild(stage);
      renderGlowBrush(detail, row, stage);
    } else if (row.kind === "portrait") {
      var cstage = h("div", { id: "chin-stage" });
      var pimg = imageEl(row, row.mediaUrl); pimg.id = "preview";
      cstage.appendChild(pimg);
      var chinVal = typeof row.chin === "number" ? row.chin : 0.7;
      var line = h("div", { id: "chin-line" });
      line.style.top = (chinVal * 100).toFixed(1) + "%";
      cstage.appendChild(line);
      detail.appendChild(cstage);
      renderChinEditor(detail, row, chinVal, line);
    } else {
      var owrap = h("div", { class: "overlay-wrap", id: "image-overlay-wrap" });
      var img = imageEl(row, row.mediaUrl); img.id = "preview";
      owrap.appendChild(img);
      detail.appendChild(owrap);
      renderSafeZoneTools(detail, row, owrap);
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
    var state = h("span", { id: "play-state", class: "dim", text: "stopped" });
    audio.addEventListener("playing", function () { state.textContent = "playing"; });
    audio.addEventListener("ended", function () { state.textContent = "ended"; });
    audio.addEventListener("pause", function () { if (!audio.ended) state.textContent = "stopped"; });
    var play = h("button", { id: "play", type: "button", class: "secondary", text: "Play", on: { click: function () {
      audio.currentTime = 0;
      audio.play().catch(function (e) { showError(new ApiError("AS-STUDIO-5", "The audio for " + row.key + " could not be played: " + e.message), true); });
    } } });
    detail.appendChild(h("div", {}, play, " ", state));
    detail.appendChild(audio);
    if (row.audioMetrics) {
      var m = row.audioMetrics;
      detail.appendChild(h("p", { id: "audio-metrics", class: "dim", text: "Loudness: " + m.lufs + " LUFS | True peak: " + m.truePeakDb + " dBFS" + (m.clipped ? " | CLIPPED" : "") }));
    }
    if (row.caption !== null) detail.appendChild(h("p", { id: "caption", text: row.caption }));
    renderAudioRedlineTools(detail, row);
    if (row.takes && row.takes.length > 1) renderTakeCompare(detail, row);
  } else if (!row.media && row.status !== "missing" && !row.mediaError) {
    detail.appendChild(h("p", { id: "no-preview", class: "dim", text: "No preview for this file type." }));
  } else if (row.status === "missing") {
    detail.appendChild(h("p", { id: "missing-note", class: "dim", text: "No file yet. Render this asset first." }));
    if (row.caption !== null) detail.appendChild(h("p", { id: "caption", text: row.caption }));
  }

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
  var readout = h("span", { id: "chin-readout", text: initial.toFixed(2) });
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
    main.appendChild(h("p", { class: "dim", text: "Open a job in Review first, then switch to Painting Editor." }));
    return;
  }
  var moments = S.review.moments || [];
  if (moments.length === 0) {
    main.appendChild(h("p", { id: "camera-empty", class: "dim", text: "This job has no moments to edit." }));
    return;
  }
  var sel = h("select", { id: "camera-moment" }, moments.map(function (m) { return h("option", { value: m.id, text: m.id + " (" + m.picture + ")" }); }));
  var moves = ["push-in", "pull-out", "pan-left", "pan-right", "tilt-up", "tilt-down", "drift"];
  var speeds = ["slow", "medium", "fast"];
  var moveSel = h("select", { id: "camera-move" }, moves.map(function (m) { return h("option", { value: m, text: m }); }));
  var speedSel = h("select", { id: "camera-speed" }, speeds.map(function (s) { return h("option", { value: s, text: s }); }));
  var fx = h("input", { id: "focus-x", type: "number", min: "0", max: "1", step: "0.05", value: "0.25" });
  var fy = h("input", { id: "focus-y", type: "number", min: "0", max: "1", step: "0.05", value: "0.25" });
  var fw = h("input", { id: "focus-w", type: "number", min: "0.1", max: "1", step: "0.05", value: "0.5" });
  var fh = h("input", { id: "focus-h", type: "number", min: "0.1", max: "1", step: "0.05", value: "0.5" });
  var previewImg = h("img", { id: "camera-preview", alt: "Moment painting" });
  previewImg.style.maxWidth = "640px"; previewImg.style.display = "block";
  function sync() {
    var m = moments.filter(function (x) { return x.id === sel.value; })[0] || moments[0];
    var cam = m.camera || {};
    moveSel.value = cam.move || "drift";
    speedSel.value = cam.speed || "slow";
    var f = cam.focus || { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
    fx.value = String(f.x); fy.value = String(f.y); fw.value = String(f.w); fh.value = String(f.h);
    if (m.mediaUrl) { previewImg.src = m.mediaUrl; previewImg.hidden = false; } else previewImg.hidden = true;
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
    previewImg));
  sync();
}

function renderSafeZoneTools(detail, row, wrap) {
  var presets = [
    { label: "TV 90% safe", x: 0.05, y: 0.05, w: 0.9, h: 0.9 },
    { label: "8:9 center crop", x: 0.25, y: 0, w: 0.5, h: 1 },
    { label: "Lower-third caption", x: 0, y: 0.67, w: 1, h: 0.33 },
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
  detail.appendChild(h("div", { class: "editor-row" }, h("label", {}, h("span", {}, "Show safe-zone guides"), cb)));
}

function renderRedlineTools(detail, row, wrap) {
  (row.annotations || []).forEach(function (a) {
    if (!a.box) return;
    var b = h("div", { class: "redline-box", text: a.text });
    b.style.left = (a.box.x * 100) + "%"; b.style.top = (a.box.y * 100) + "%";
    b.style.width = (a.box.w * 100) + "%"; b.style.height = (a.box.h * 100) + "%";
    wrap.appendChild(b);
  });
  var rx = h("input", { type: "number", min: "0", max: "1", step: "0.05", value: "0.25" });
  var ry = h("input", { type: "number", min: "0", max: "1", step: "0.05", value: "0.25" });
  var rw = h("input", { type: "number", min: "0.05", max: "1", step: "0.05", value: "0.4" });
  var rh = h("input", { type: "number", min: "0.05", max: "1", step: "0.05", value: "0.3" });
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
  var start = h("input", { type: "number", min: "0", step: "0.1", value: "0" });
  var end = h("input", { type: "number", min: "0", step: "0.1", value: "1" });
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
      var card = h("div", {}, h("p", { class: "dim", text: "Take #" + t.take + (t.file === row.file ? " (active)" : "") }));
      if (row.media === "image") card.appendChild(h("img", { src: t.mediaUrl, alt: row.key + " take " + t.take }));
      else if (row.media === "audio") card.appendChild(h("audio", { controls: true, src: t.mediaUrl }));
      card.appendChild(h("button", { type: "button", class: "secondary", text: "Use take #" + t.take, on: { click: function () {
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
    main.appendChild(h("p", { class: "dim", text: "Open a job in Review first, then switch to Contact Sheet." }));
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
  main.appendChild(h("div", { class: "editor-row", id: "batch-bar" },
    h("button", { id: "batch-approve", type: "button", text: "Batch Approve", on: { click: function () { runBatch("approve"); } } }),
    batchNote,
    h("button", { id: "batch-reject", type: "button", class: "secondary", text: "Batch Reject", on: { click: function () { runBatch("reject", { note: batchNote.value }); } } })));
  var grid = h("div", { id: "contact-grid" });
  S.review.rows.forEach(function (x) {
    var cb = h("input", { type: "checkbox", on: { change: function () { selected[x.key] = cb.checked; } } });
    var card = h("div", { class: "contact-card", "data-key": x.key },
      h("div", { class: "editor-row" }, cb, h("strong", { text: x.key })),
      h("span", { class: "status status-" + x.status, text: x.kind + " · " + x.status + (x.stage ? " (" + x.stage + ")" : "") }));
    if (x.media === "image" && x.mediaUrl) card.appendChild(h("img", { src: x.mediaUrl, alt: x.key }));
    else if (x.media === "audio" && x.mediaUrl) card.appendChild(h("audio", { controls: true, src: x.mediaUrl }));
    card.appendChild(h("button", { type: "button", class: "secondary", text: "Inspect", on: { click: function () { S.selected = x.key; location.hash = "#"; } } }));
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
