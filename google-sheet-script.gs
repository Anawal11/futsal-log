/**
 * Receives logs from the Futsal log app and writes them into this Google Sheet.
 * The next line limits this script to this one spreadsheet.
 * @OnlyCurrentDoc
 */
var TABS = {
  Workouts: ['Date', 'Session', 'Phase', 'Exercise', 'Set', 'Weight or band', 'Left or total reps', 'Right reps', 'Done'],
  'Check-ins': ['Date', 'Session', 'Sets done', 'Sets planned', 'Left shoulder', 'Knee and hamstring', 'Sleep', 'Notes'],
  Body: ['Date', 'Weight kg', 'Waist cm'],
  Tests: ['Date', 'Test', 'Left', 'Right', 'Score %'],
  Backup: ['Id', 'Updated', 'Data']
};

function doGet() { return reply({ ok: true, message: 'Futsal log is connected to this sheet.' }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var msg = JSON.parse(e.postData.contents);
    var backup = read('Backup');
    if (msg.action === 'load') return reply({ ok: true, items: backup.map(function (r) { return { id: r[0], v: JSON.parse(r[2]) }; }) });

    var tabs = {}, at = {};
    backup.forEach(function (r, i) { at[r[0]] = i; });
    msg.items.forEach(function (it) {
      var i = at[it.id];
      if (i !== undefined && Number(backup[i][1]) > it.updated) return; // the sheet already has a newer copy
      var row = [it.id, it.updated, JSON.stringify(it.v)];
      if (i === undefined) { at[it.id] = backup.length; backup.push(row); } else backup[i] = row;
      Object.keys(it.rows).forEach(function (name) {
        if (!TABS[name] || name === 'Backup') return;
        tabs[name] = (tabs[name] || read(name)).filter(function (r) { return r[0] !== it.date; }).concat(it.rows[name]);
      });
    });
    Object.keys(tabs).forEach(function (name) {
      write(name, tabs[name].map(function (r, i) { return [r, i]; }).sort(function (a, b) { return a[0][0] < b[0][0] ? -1 : a[0][0] > b[0][0] ? 1 : a[1] - b[1]; }).map(function (x) { return x[0]; }));
    });
    write('Backup', backup);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally { lock.releaseLock(); }
}

function tab(name) {
  var book = SpreadsheetApp.getActiveSpreadsheet(), s = book.getSheetByName(name);
  if (!s) { s = book.insertSheet(name); s.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]).setFontWeight('bold'); s.setFrozenRows(1); }
  return s;
}
function read(name) { var s = tab(name), n = s.getLastRow() - 1; return n > 0 ? s.getRange(2, 1, n, TABS[name].length).getValues() : []; }
function write(name, rows) {
  var s = tab(name), w = TABS[name].length, old = s.getLastRow() - 1;
  // A leading apostrophe keeps text as text, so notes and dates are never read as formulas.
  if (rows.length) s.getRange(2, 1, rows.length, w).setValues(rows.map(function (r) { return r.map(function (c) { return typeof c === 'string' && c ? "'" + c : c; }); }));
  if (old > rows.length) s.getRange(2 + rows.length, 1, old - rows.length, w).clearContent();
}
function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
