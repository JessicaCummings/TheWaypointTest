/**
 * Receives feedback from the Waypoint UAT site and appends one row per comment.
 * Setup: see README.md in this folder. Paste this into Extensions > Apps Script on the feedback sheet.
 */
var SHEET_NAME = 'Feedback';
var HEADERS = ['Received', 'Reviewer', 'Email', 'Version', 'Screen', 'Page file', 'Tags', 'Comment', 'Kind',
  'X %', 'Y %', 'Width px', 'Height px', 'Element', 'Element text', 'Viewport', 'Page URL', 'Comment ID',
  'Status', 'Priority', 'Owner', 'Resolution notes', 'Rel X', 'Rel Y'];

function clip(v, n) {
  return String(v == null ? '' : v).slice(0, n);
}

// Keeps spreadsheet formulas from running if someone types =, +, - or @ first.
function safe(v, n) {
  var s = clip(v, n);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  if (sh.getName() !== SHEET_NAME) sh.setName(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.website) return out({ ok: true });            // honeypot field: bots only
    if (!d.comment || !d.id) return out({ ok: false, error: 'missing fields' });

    var sh = getSheet();
    var last = sh.getLastRow();
    if (last > 1) {                                       // ignore resends of the same comment
      var ids = sh.getRange(2, 18, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) if (ids[i][0] === d.id) return out({ ok: true, duplicate: true });
    }
    sh.appendRow([
      new Date(), safe(d.reviewer, 120), safe(d.email, 160), safe(d.version, 20),
      safe(d.pageTitle, 200), safe(d.page, 120), safe(d.tags, 200), safe(d.comment, 4000), safe(d.kind, 20),
      Number(d.xPct) || 0, Number(d.yPct) || 0, Number(d.w) || 0, Number(d.h) || 0,
      safe(d.selector, 500), safe(d.elementText, 200), safe(d.viewport, 20), safe(d.url, 300), clip(d.id, 40),
      'New', '', '', '', Number(d.relX) || 0, Number(d.relY) || 0
    ]);
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) { /* not held */ }
  }
}

// Owner-only read access for the site's review mode. Set Project Settings > Script properties > REVIEW_KEY.
// With no key set, listing is off. Emails are never returned.
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action !== 'list') return out({ ok: true, service: 'waypoint-uat-feedback' });
  var key = PropertiesService.getScriptProperties().getProperty('REVIEW_KEY');
  if (!key || p.key !== key) return out({ ok: false, error: 'not allowed' });
  var sh = getSheet(), last = sh.getLastRow();
  if (last < 2) return out({ ok: true, items: [] });
  var rows = sh.getRange(2, 1, last - 1, 24).getValues();
  var items = rows.map(function (r) {
    return { reviewer: r[1], page: r[5], tags: r[6], comment: r[7], kind: r[8], xPct: r[9], yPct: r[10],
      w: r[11], h: r[12], selector: r[13], id: r[17], status: r[18], relX: r[22], relY: r[23] };
  }).filter(function (i) { return i.comment; });
  return out({ ok: true, items: items });
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
