/*
 * Waypoint UAT feedback layer
 * Drop-in overlay: click to pin a comment, drag to select an area, tag it, send it.
 * No dependencies. Lives in a shadow root so it cannot restyle the site under review.
 * Settings: feedback/config.js
 */
(function () {
  "use strict";
  if (window.__wpFeedbackLoaded) return;
  window.__wpFeedbackLoaded = true;

  var CFG = Object.assign(
    {
      endpoint: "",
      version: "5.1",
      siteName: "The Waypoint UAT",
      tags: [
        "Wording", "Color", "Accessibility", "Layout", "Navigation",
        "Content / data", "Branding", "Feature idea", "Bug", "Question", "Praise"
      ],
      homePath: "index.html"
    },
    window.WAYPOINT_FEEDBACK || {}
  );

  var STORE = "wp-uat-comments-v1";
  var WHO = "wp-uat-reviewer-v1";
  var MIN = "wp-uat-minimized-v1";
  var DRAG_PX = 8;

  /* ---------- storage ---------- */
  function load(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode */ }
  }
  var comments = load(STORE, []);
  var reviewer = load(WHO, { name: "", email: "" });

  var pageFile = decodeURIComponent((location.pathname.split("/").pop() || "index.html"));
  var pageTitle = document.title || pageFile;

  /* ---------- host + shadow ---------- */
  var host = document.createElement("div");
  host.id = "wp-fb-host";
  host.style.cssText = "position:absolute;top:0;left:0;width:0;height:0;overflow:visible;z-index:2147483000;";
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    '<style>' +
    ':host{all:initial}' +
    '*{box-sizing:border-box;font-family:"Atkinson Hyperlegible Next",-apple-system,"Segoe UI",Roboto,sans-serif}' +
    'button{font:inherit;cursor:pointer}' +
    'button:focus-visible,input:focus-visible,textarea:focus-visible,a:focus-visible{outline:3px solid #ffd400;outline-offset:2px;box-shadow:0 0 0 5px #0d141c}' +
    '.bar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);width:max-content;display:flex;gap:6px;align-items:center;padding:6px;background:#0d141c;color:#fff;border:1px solid #3a4452;border-radius:999px;box-shadow:0 8px 28px rgba(0,0,0,.45);z-index:5;max-width:calc(100vw - 16px);flex-wrap:wrap;justify-content:center}' +
    '.bar button,.bar a{min-height:44px;padding:0 16px;border-radius:999px;border:1.5px solid transparent;background:transparent;color:#fff;font-weight:700;font-size:15px;display:inline-flex;align-items:center;gap:8px;text-decoration:none;white-space:nowrap}' +
    '.bar button:hover,.bar a:hover{background:#1c2430}' +
    '.bar .primary{background:#2340f0}.bar .primary:hover{background:#3f58ff}' +
    '.bar .primary[aria-pressed="true"]{background:#ffd400;color:#0d141c}' +
    '.badge{background:#fff;color:#0d141c;border-radius:999px;min-width:22px;height:22px;padding:0 6px;display:inline-flex;align-items:center;justify-content:center;font-size:13px}' +
    '.mini{position:fixed;right:16px;bottom:16px;z-index:5;min-height:48px;padding:0 18px;border-radius:999px;background:#2340f0;color:#fff;border:2px solid #fff;font-weight:700;box-shadow:0 8px 28px rgba(0,0,0,.45)}' +
    '.capture{position:fixed;inset:0;z-index:3;cursor:crosshair;background:rgba(35,64,240,.05);touch-action:none}' +
    '.hint{position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:6;background:#ffd400;color:#0d141c;font-weight:700;font-size:15px;padding:10px 16px;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:calc(100vw - 24px);text-align:center}' +
    '.rubber{position:absolute;border:2px dashed #2340f0;background:rgba(35,64,240,.14);z-index:4;pointer-events:none}' +
    '.pin{position:absolute;z-index:4;transform:translate(-50%,-50%);width:30px;height:30px;border-radius:50%;background:#2340f0;color:#fff;border:2px solid #fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,.5);padding:0}' +
    '.area{position:absolute;z-index:3;border:2px dashed #ffd400;background:rgba(255,212,0,.12);pointer-events:none}' +
    '.area b{position:absolute;left:-2px;top:-26px;background:#ffd400;color:#0d141c;border-radius:6px;padding:2px 8px;font-size:13px;pointer-events:auto}' +
    '.rarea{position:absolute;z-index:3;border:2px dashed #e8590c;background:rgba(232,89,12,.12);pointer-events:none}' +
    '.rarea b{position:absolute;left:-2px;top:-26px;background:#e8590c;color:#fff;border-radius:6px;padding:2px 8px;font-size:13px}' +
    '.rpin{position:absolute;z-index:4;transform:translate(-50%,-50%);min-width:30px;height:30px;border-radius:15px;background:#e8590c;color:#fff;border:2px solid #fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,.5);padding:0 6px}' +
    '.bar .rev{background:#e8590c}.bar .rev:hover{background:#ff6a1f}.bar .rev[aria-pressed="false"]{background:transparent;border-color:#e8590c}' +
    '.pop{position:fixed;z-index:7;width:380px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;background:#fff;color:#0d141c;border:1px solid #6a7683;border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.5);padding:16px;display:flex;flex-direction:column;gap:12px}' +
    '.pop h2{margin:0;font-size:18px;line-height:1.2}' +
    '.pop p{margin:0;font-size:14px;color:#4b5662}' +
    '.pop label,.pop legend{font-weight:700;font-size:14px;padding:0}' +
    '.pop fieldset{border:0;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}' +
    '.chips{display:flex;flex-wrap:wrap;gap:6px}' +
    '.chip{min-height:36px;padding:0 12px;border-radius:999px;border:1.5px solid #6a7683;background:#fff;color:#0d141c;font-size:14px;font-weight:700}' +
    '.chip[aria-pressed="true"]{background:#2340f0;border-color:#2340f0;color:#fff}' +
    '.pop textarea,.pop input[type=text],.pop input[type=email]{width:100%;min-height:44px;border:1.5px solid #6a7683;border-radius:8px;padding:10px 12px;font-size:15px;color:#0d141c;background:#fff}' +
    '.pop textarea{min-height:96px;resize:vertical}' +
    '.row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}' +
    '.btn{min-height:44px;padding:0 18px;border-radius:999px;border:1.5px solid #6a7683;background:#fff;color:#0d141c;font-weight:700;font-size:15px}' +
    '.btn.go{background:#2340f0;border-color:#2340f0;color:#fff}' +
    '.err{color:#c42b1c;font-weight:700;font-size:14px;min-height:0}' +
    '.meta{font-size:13px;color:#4b5662;word-break:break-word}' +
    '.panel{position:fixed;right:16px;bottom:84px;z-index:7;width:420px;max-width:calc(100vw - 16px);max-height:min(70vh,640px);overflow:auto;background:#fff;color:#0d141c;border:1px solid #6a7683;border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.5);padding:16px;display:flex;flex-direction:column;gap:12px}' +
    '.panel h2{margin:0;font-size:18px}' +
    '.item{border:1px solid #c9d1d9;border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}' +
    '.item .tags{display:flex;flex-wrap:wrap;gap:4px}' +
    '.item .tag{font-size:12px;font-weight:700;border:1px solid #6a7683;border-radius:999px;padding:1px 8px}' +
    '.item .st{font-size:12px;font-weight:700}' +
    '.st.sent{color:#0b7a43}.st.queued{color:#8a6d00}.st.local{color:#4b5662}' +
    '.tip{position:absolute;z-index:6;max-width:300px;background:#0d141c;color:#fff;border-radius:10px;padding:10px 12px;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.5)}' +
    '.toast{position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:8;background:#0b7a43;color:#fff;font-weight:700;padding:10px 18px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.4)}' +
    '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    '@media (prefers-reduced-motion:no-preference){.toast{animation:in .2s ease-out}@keyframes in{from{opacity:0;transform:translate(-50%,8px)}}}' +
    '</style>' +
    '<div id="live" class="sr" role="status" aria-live="polite"></div>' +
    '<div id="pins"></div>' +
    '<div id="rev"></div>' +
    '<div id="ui"></div>';
  var ui = root.getElementById("ui");
  var pinsEl = root.getElementById("pins");
  var live = root.getElementById("live");

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "class") n.className = attrs[k];
      else if (k === "text") n.textContent = attrs[k];
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function say(msg) { live.textContent = ""; setTimeout(function () { live.textContent = msg; }, 30); }
  function toast(msg) {
    var t = el("div", { class: "toast", text: msg });
    ui.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
    say(msg);
  }

  /* ---------- geometry + anchoring ---------- */
  function docSize() {
    var d = document.documentElement, b = document.body;
    return {
      w: Math.max(d.scrollWidth, b ? b.scrollWidth : 0, d.clientWidth),
      h: Math.max(d.scrollHeight, b ? b.scrollHeight : 0, d.clientHeight)
    };
  }
  function cssPath(node) {
    var parts = [];
    while (node && node.nodeType === 1 && node !== document.body && parts.length < 12) {
      if (node.id && !/\d{4,}/.test(node.id)) { parts.unshift("#" + CSS.escape(node.id)); break; }
      var tag = node.tagName.toLowerCase();
      var idx = 1, sib = node;
      while ((sib = sib.previousElementSibling)) if (sib.tagName === node.tagName) idx++;
      parts.unshift(tag + ":nth-of-type(" + idx + ")");
      node = node.parentElement;
    }
    return "body > " + parts.join(" > ");
  }
  function elementAt(cx, cy) {
    host.style.display = "none";
    var n = document.elementFromPoint(cx, cy);
    host.style.display = "";
    return n;
  }
  function snippet(node) {
    if (!node) return "";
    var t = (node.innerText || node.getAttribute("aria-label") || node.alt || "").replace(/\s+/g, " ").trim();
    return t.slice(0, 160);
  }
  function anchorFor(docX, docY, target) {
    var sz = docSize();
    var a = {
      x: Math.round(docX), y: Math.round(docY),
      xPct: +(docX / sz.w * 100).toFixed(2), yPct: +(docY / sz.h * 100).toFixed(2),
      selector: "", elementText: "", relX: 0, relY: 0
    };
    if (target && target !== document.documentElement) {
      var r = target.getBoundingClientRect();
      a.selector = cssPath(target);
      a.elementText = snippet(target);
      if (r.width > 0 && r.height > 0) {
        a.relX = +((docX - (r.left + window.scrollX)) / r.width).toFixed(4);
        a.relY = +((docY - (r.top + window.scrollY)) / r.height).toFixed(4);
      }
    }
    return a;
  }
  function resolve(c) {
    // Prefer the element the comment was made on; fall back to page percentages.
    var x = c.x, y = c.y, found = false;
    if (c.selector) {
      try {
        var n = document.querySelector(c.selector);
        if (n) {
          var r = n.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            x = r.left + window.scrollX + c.relX * r.width;
            y = r.top + window.scrollY + c.relY * r.height;
            found = true;
          }
        }
      } catch (e) { /* bad selector */ }
    }
    if (!found) {
      var sz = docSize();
      x = c.xPct / 100 * sz.w; y = c.yPct / 100 * sz.h;
    }
    return { x: x, y: y };
  }

  /* ---------- pins ---------- */
  function mine() { return comments.filter(function (c) { return c.page === pageFile; }); }
  var openTip = null;
  function closeTip() { if (openTip) { openTip.remove(); openTip = null; } }
  function renderPins() {
    pinsEl.innerHTML = "";
    mine().forEach(function (c, i) {
      var p = resolve(c);
      if (c.kind === "area") {
        var box = el("div", { class: "area" });
        box.style.left = p.x + "px"; box.style.top = p.y + "px";
        box.style.width = c.w + "px"; box.style.height = c.h + "px";
        var lab = el("b", { text: "#" + (i + 1) });
        box.appendChild(lab);
        pinsEl.appendChild(box);
        pinsEl.appendChild(makePinButton(c, i, p.x + c.w, p.y, true));
      } else if (c.kind === "pin" || c.kind === "element") {
        pinsEl.appendChild(makePinButton(c, i, p.x, p.y, false));
      }
    });
  }
  function makePinButton(c, i, x, y, small) {
    var b = el("button", {
      class: "pin", type: "button",
      "aria-label": "Your comment " + (i + 1) + ": " + c.tags.join(", ") + ". " + c.comment.slice(0, 80)
    }, [el("span", { text: String(i + 1) })]);
    b.style.left = x + "px"; b.style.top = y + "px";
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      closeTip();
      var tip = el("div", { class: "tip", role: "note" }, [
        el("strong", { text: (c.tags.join(" · ") || "No tag") }),
        el("div", { text: c.comment })
      ]);
      tip.style.left = Math.max(8, x - 20) + "px";
      tip.style.top = (y + 8) + "px";
      pinsEl.appendChild(tip);
      openTip = tip;
    });
    return b;
  }
  document.addEventListener("click", function (e) { if (openTip && e.target !== host) closeTip(); });
  var rafId = 0;
  function schedule() { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(function () { renderPins(); renderReview(); }); }
  window.addEventListener("resize", schedule);
  window.addEventListener("load", function () { setTimeout(schedule, 600); setTimeout(schedule, 2000); });
  try {
    new MutationObserver(function () { clearTimeout(schedule._t); schedule._t = setTimeout(schedule, 250); })
      .observe(document.body, { childList: true, subtree: true });
  } catch (e) { /* ignore */ }


  /* ---------- review mode (owner only: ?review=KEY) ---------- */
  var REVKEY = "wp-uat-review-key";
  var reviewKey = "";
  try {
    var qk = new URLSearchParams(location.search).get("review");
    if (qk) {
      sessionStorage.setItem(REVKEY, qk);
      var u = new URL(location.href); u.searchParams.delete("review");
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    }
    reviewKey = sessionStorage.getItem(REVKEY) || "";
  } catch (e) { /* storage blocked */ }
  var review = { on: !!(reviewKey && CFG.endpoint), items: [], shown: true, error: "" };
  var revEl = root.getElementById("rev");
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function loadReview() {
    if (!review.on) return;
    fetch(CFG.endpoint + (CFG.endpoint.indexOf("?") > -1 ? "&" : "?") + "action=list&key=" + encodeURIComponent(reviewKey))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.ok) {
          review.items = (d.items || []).map(function (i) {
            var hasRel = i.relX !== "" && i.relX != null && i.relY !== "" && i.relY != null;
            return {
              id: i.id, page: i.page, kind: i.kind, reviewer: i.reviewer, status: i.status,
              tags: String(i.tags || "").split(", ").filter(Boolean), comment: i.comment,
              xPct: num(i.xPct), yPct: num(i.yPct), w: num(i.w), h: num(i.h),
              selector: hasRel ? i.selector : "", relX: num(i.relX), relY: num(i.relY), x: 0, y: 0
            };
          });
          review.error = "";
        } else { review.error = "Review key not accepted"; }
        buildBar(); renderReview();
      })
      .catch(function () { review.error = "Could not load comments"; buildBar(); });
  }
  function revHere() { return review.items.filter(function (c) { return c.page === pageFile; }); }
  function renderReview() {
    if (!revEl) return;
    revEl.innerHTML = "";
    if (!review.on || !review.shown) return;
    revHere().forEach(function (c, i) {
      var p = resolve(c), n = "R" + (i + 1), px = p.x, py = p.y;
      if (c.kind === "area") {
        var box = el("div", { class: "rarea" });
        box.style.left = p.x + "px"; box.style.top = p.y + "px";
        box.style.width = c.w + "px"; box.style.height = c.h + "px";
        box.appendChild(el("b", { text: n }));
        revEl.appendChild(box);
        px = p.x + c.w; py = p.y;
      }
      if (c.kind === "page") return;
      var b = el("button", { class: "rpin", type: "button", text: n,
        "aria-label": "Reviewer comment " + n + " by " + (c.reviewer || "unknown") + ": " + c.comment.slice(0, 80) });
      b.style.left = px + "px"; b.style.top = py + "px";
      b.addEventListener("click", function (e) {
        e.stopPropagation(); closeTip();
        var tip = el("div", { class: "tip", role: "note" }, [
          el("strong", { text: (c.tags.join(" · ") || "No tag") + " — " + (c.reviewer || "Anonymous") + (c.status ? " (" + c.status + ")" : "") }),
          el("div", { text: c.comment })
        ]);
        tip.style.left = Math.max(8, px - 20) + "px"; tip.style.top = (py + 14) + "px";
        pinsEl.appendChild(tip); openTip = tip;
      });
      revEl.appendChild(b);
    });
  }

  /* ---------- bar ---------- */
  var mode = false;
  var barEl = null, miniEl = null, captureEl = null, hintEl = null, popEl = null, panelEl = null;
  var lastFocus = null;
  document.addEventListener("focusin", function (e) {
    if (e.target && e.target !== host && e.target !== document.body) lastFocus = e.target;
  });

  function buildBar() {
    if (barEl) barEl.remove();
    if (miniEl) miniEl.remove();
    if (load(MIN, false)) {
      miniEl = el("button", { class: "mini", type: "button", text: "Feedback", "aria-label": "Show feedback bar",
        onclick: function () { save(MIN, false); buildBar(); } });
      ui.appendChild(miniEl);
      return;
    }
    var toggle = el("button", { class: "primary", type: "button", "aria-pressed": mode ? "true" : "false",
      onclick: function () { setMode(!mode); } }, [mode ? "Done commenting" : "Leave feedback"]);
    var n = mine().length, total = comments.length;
    barEl = el("div", { class: "bar", role: "region", "aria-label": "Feedback tools" }, [
      toggle,
      el("button", { type: "button", onclick: function () { openForm({ kind: "page" }); } }, ["Comment on whole page"]),
      el("button", { type: "button", "aria-haspopup": "dialog", onclick: togglePanel }, ["My comments", el("span", { class: "badge", text: String(total) })]),
      review.on ? el("button", { class: "rev", type: "button", "aria-pressed": review.shown ? "true" : "false",
        title: review.error || "Show or hide reviewer comments",
        onclick: function () { review.shown = !review.shown; buildBar(); renderReview(); } },
        [review.error ? review.error : "Reviewer comments", review.error ? null : el("span", { class: "badge", text: String(revHere().length) })]) : null,
      el("a", { href: CFG.homePath }, ["All screens"]),
      el("button", { type: "button", "aria-label": "Minimize feedback bar", title: "Minimize",
        onclick: function () { setMode(false); save(MIN, true); buildBar(); } }, ["–"])
    ]);
    ui.appendChild(barEl);
    void n;
  }

  function setMode(on) {
    mode = on;
    closePop();
    if (captureEl) { captureEl.remove(); captureEl = null; }
    if (hintEl) { hintEl.remove(); hintEl = null; }
    if (on) {
      hintEl = el("div", { class: "hint", role: "status", text: "Click to drop a pin, or drag to select an area. Esc to stop." });
      ui.appendChild(hintEl);
      captureEl = el("div", { class: "capture", "aria-hidden": "true" });
      wireCapture(captureEl);
      ui.appendChild(captureEl);
      say("Comment mode on. Click or drag on the page. Keyboard users: focus an element and press Alt Shift C.");
    } else {
      say("Comment mode off.");
    }
    buildBar();
  }

  function wireCapture(layer) {
    var start = null, rubber = null;
    layer.addEventListener("pointerdown", function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      layer.setPointerCapture(e.pointerId);
      start = { cx: e.clientX, cy: e.clientY, sx: window.scrollX, sy: window.scrollY };
      rubber = el("div", { class: "rubber" });
      rubber.style.display = "none";
      pinsEl.appendChild(rubber);
      e.preventDefault();
    });
    layer.addEventListener("pointermove", function (e) {
      if (!start) return;
      var dx = e.clientX - start.cx, dy = e.clientY - start.cy;
      if (Math.abs(dx) < DRAG_PX && Math.abs(dy) < DRAG_PX) return;
      rubber.style.display = "";
      var x1 = Math.min(start.cx, e.clientX) + start.sx, y1 = Math.min(start.cy, e.clientY) + start.sy;
      rubber.style.left = x1 + "px"; rubber.style.top = y1 + "px";
      rubber.style.width = Math.abs(dx) + "px"; rubber.style.height = Math.abs(dy) + "px";
    });
    layer.addEventListener("pointerup", function (e) {
      if (!start) return;
      var s = start; start = null;
      if (rubber) { rubber.remove(); rubber = null; }
      var dx = e.clientX - s.cx, dy = e.clientY - s.cy;
      if (Math.abs(dx) >= DRAG_PX || Math.abs(dy) >= DRAG_PX) {
        var left = Math.min(s.cx, e.clientX), top = Math.min(s.cy, e.clientY);
        var w = Math.abs(dx), h = Math.abs(dy);
        var target = elementAt(left + w / 2, top + h / 2);
        var a = anchorFor(left + s.sx, top + s.sy, target);
        openForm(Object.assign({ kind: "area", w: Math.round(w), h: Math.round(h) }, a), left + w, top + h);
        pendingEl = el("div", { class: "area" });
        pendingEl.style.left = (left + s.sx) + "px"; pendingEl.style.top = (top + s.sy) + "px";
        pendingEl.style.width = w + "px"; pendingEl.style.height = h + "px";
        pinsEl.appendChild(pendingEl);
      } else {
        var t = elementAt(e.clientX, e.clientY);
        var a2 = anchorFor(e.clientX + window.scrollX, e.clientY + window.scrollY, t);
        openForm(Object.assign({ kind: "pin" }, a2), e.clientX, e.clientY);
      }
    });
    layer.addEventListener("pointercancel", function () { start = null; if (rubber) { rubber.remove(); rubber = null; } });
  }

  /* ---------- form ---------- */
  var pendingEl = null;
  function clearPending() { if (pendingEl) { pendingEl.remove(); pendingEl = null; } }
  function closePop() { if (popEl) { popEl.remove(); popEl = null; } clearPending(); }
  function openForm(anchor, cx, cy) {
    closePop(); closePanel();
    var chosen = {};
    var chips = el("div", { class: "chips" }, CFG.tags.map(function (t) {
      return el("button", { class: "chip", type: "button", "aria-pressed": "false", text: t, onclick: function (e) {
        chosen[t] = !chosen[t];
        e.currentTarget.setAttribute("aria-pressed", chosen[t] ? "true" : "false");
      } });
    }));
    var ta = el("textarea", { id: "c", rows: "4", required: "required", "aria-describedby": "err" });
    var name = el("input", { id: "n", type: "text", autocomplete: "name", required: "required" });
    name.value = reviewer.name || "";
    var email = el("input", { id: "e", type: "email", autocomplete: "email" });
    email.value = reviewer.email || "";
    var hp = el("input", { type: "text", name: "website", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
    hp.style.cssText = "position:absolute;left:-9999px;width:1px;height:1px;opacity:0";
    var err = el("div", { id: "err", class: "err", role: "alert" });
    var where = anchor.kind === "page" ? "This whole screen"
      : anchor.kind === "area" ? "Selected area" : anchor.kind === "element" ? "Focused element" : "Pinned spot";
    var sub = pageTitle + (anchor.elementText ? " — “" + anchor.elementText.slice(0, 70) + "”" : "");

    function submit() {
      var tags = CFG.tags.filter(function (t) { return chosen[t]; });
      if (!ta.value.trim()) { err.textContent = "Write a comment first."; ta.focus(); return; }
      if (!name.value.trim()) { err.textContent = "Add your name so we know who to follow up with."; name.focus(); return; }
      if (hp.value) { closePop(); return; }
      reviewer = { name: name.value.trim(), email: email.value.trim() };
      save(WHO, reviewer);
      var c = Object.assign({
        id: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        ts: new Date().toISOString(),
        version: CFG.version,
        page: pageFile, pageTitle: pageTitle,
        url: location.href.split("#")[0],
        tags: tags, comment: ta.value.trim(),
        reviewer: reviewer.name, email: reviewer.email,
        w: 0, h: 0, x: 0, y: 0, xPct: 0, yPct: 0, selector: "", elementText: "", relX: 0, relY: 0,
        viewport: window.innerWidth + "x" + window.innerHeight,
        status: "local"
      }, anchor);
      comments.push(c);
      save(STORE, comments);
      closePop();
      if (mode) setMode(false);
      schedule();
      buildBar();
      send(c).then(function (st) {
        c.status = st; save(STORE, comments); buildBar();
        toast(st === "sent" ? "Thanks — comment sent." : st === "queued" ? "Saved. It will send when you're back online." : "Saved on this device. Use My comments to export.");
      });
    }

    popEl = el("div", { class: "pop", role: "dialog", "aria-modal": "false", "aria-labelledby": "ttl" }, [
      el("h2", { id: "ttl", text: "Leave feedback: " + where }),
      el("p", { class: "meta", text: sub }),
      el("fieldset", null, [el("legend", { text: "Tags (pick any)" }), chips]),
      el("div", null, [el("label", { for: "c", text: "Comment" }), ta]),
      el("div", null, [el("label", { for: "n", text: "Your name" }), name]),
      el("div", null, [el("label", { for: "e", text: "Email (optional)" }), email]),
      hp, err,
      el("div", { class: "row" }, [
        el("button", { class: "btn", type: "button", text: "Cancel", onclick: closePop }),
        el("button", { class: "btn go", type: "button", text: "Send feedback", onclick: submit })
      ])
    ]);
    popEl.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.stopPropagation(); closePop(); }
      else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
    });
    ui.appendChild(popEl);
    // place near the click, clamped to the viewport
    var pw = 380, ph = Math.min(560, window.innerHeight - 16);
    var left = typeof cx === "number" ? Math.min(Math.max(8, cx + 14), window.innerWidth - pw - 8) : (window.innerWidth - pw) / 2;
    var top = typeof cy === "number" ? Math.min(Math.max(8, cy - 20), window.innerHeight - ph - 8) : 80;
    popEl.style.left = Math.max(8, left) + "px";
    popEl.style.top = Math.max(8, top) + "px";
    var realH = popEl.offsetHeight;
    popEl.style.top = Math.max(8, Math.min(top, window.innerHeight - realH - 8)) + "px";
    setTimeout(function () { ta.focus(); }, 0);
  }

  /* ---------- sending ---------- */
  function payload(c) {
    var o = {};
    Object.keys(c).forEach(function (k) { if (k !== "status") o[k] = c[k]; });
    o.tags = c.tags.join(", ");
    o.userAgent = navigator.userAgent;
    return o;
  }
  function send(c) {
    if (!CFG.endpoint) return Promise.resolve("local");
    return fetch(CFG.endpoint, {
      method: "POST", mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload(c))
    }).then(function () { return "sent"; }, function () { return "queued"; });
  }
  function flush() {
    if (!CFG.endpoint) return;
    var todo = comments.filter(function (c) { return c.status === "queued" || c.status === "local"; });
    todo.reduce(function (p, c) {
      return p.then(function () { return send(c).then(function (st) { c.status = st; }); });
    }, Promise.resolve()).then(function () { save(STORE, comments); buildBar(); });
  }
  window.addEventListener("online", flush);

  /* ---------- my comments panel ---------- */
  function closePanel() { if (panelEl) { panelEl.remove(); panelEl = null; } }
  function togglePanel() {
    if (panelEl) { closePanel(); return; }
    closePop();
    var list = comments.length ? comments.slice().reverse().map(function (c) {
      var label = c.status === "sent" ? "Sent" : c.status === "queued" ? "Waiting to send" : "Saved on this device";
      return el("div", { class: "item" }, [
        el("div", { class: "meta", text: c.pageTitle + (c.kind === "page" ? " (whole screen)" : "") }),
        el("div", { class: "tags" }, c.tags.map(function (t) { return el("span", { class: "tag", text: t }); })),
        el("div", { text: c.comment }),
        el("div", { class: "st " + c.status, text: label }),
        el("div", { class: "row" }, [
          c.page !== pageFile ? el("a", { href: c.page, text: "Open screen", style: "font-size:14px" }) : null,
          el("button", { class: "btn", type: "button", text: "Delete", "aria-label": "Delete comment: " + c.comment.slice(0, 40),
            onclick: function () {
              comments = comments.filter(function (x) { return x.id !== c.id; });
              save(STORE, comments); closePanel(); schedule(); buildBar(); togglePanel();
            } })
        ])
      ]);
    }) : [el("p", { text: "Nothing yet. Choose Leave feedback, then click or drag on the page." })];
    panelEl = el("div", { class: "panel", role: "dialog", "aria-label": "My comments" }, [
      el("h2", { text: "My comments (" + comments.length + ")" }),
      el("p", { class: "meta", text: "Everything you send goes to the review team. These pins only show on this device." })
    ].concat(list, [
      el("div", { class: "row" }, [
        CFG.endpoint ? el("button", { class: "btn", type: "button", text: "Resend unsent", onclick: function () { flush(); toast("Retrying…"); } }) : null,
        el("button", { class: "btn", type: "button", text: "Download as CSV", onclick: exportCsv }),
        el("button", { class: "btn", type: "button", text: "Close", onclick: closePanel })
      ])
    ]));
    panelEl.addEventListener("keydown", function (e) { if (e.key === "Escape") closePanel(); });
    ui.appendChild(panelEl);
    var first = panelEl.querySelector("button,a");
    if (first) first.focus();
  }
  function exportCsv() {
    var cols = ["ts", "reviewer", "email", "version", "pageTitle", "page", "tags", "comment", "kind", "xPct", "yPct", "w", "h", "selector", "elementText", "viewport", "url"];
    var q = function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; };
    var rows = [cols.join(",")].concat(comments.map(function (c) {
      var o = payload(c);
      return cols.map(function (k) { return q(o[k]); }).join(",");
    }));
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
    a.download = "waypoint-uat-feedback.csv";
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- keyboard ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && mode && !popEl) { setMode(false); return; }
    if (e.altKey && e.shiftKey && (e.key === "C" || e.key === "c")) {
      e.preventDefault();
      var t = lastFocus && document.contains(lastFocus) ? lastFocus : null;
      if (!t) { openForm({ kind: "page" }); return; }
      var r = t.getBoundingClientRect();
      var a = anchorFor(r.left + window.scrollX + r.width / 2, r.top + window.scrollY + r.height / 2, t);
      openForm(Object.assign({ kind: "element" }, a), r.left + r.width / 2, r.top + r.height / 2);
    }
  });

  /* ---------- go ---------- */
  function boot() {
    document.documentElement.appendChild(host);
    buildBar();
    schedule();
    flush();
    loadReview();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
