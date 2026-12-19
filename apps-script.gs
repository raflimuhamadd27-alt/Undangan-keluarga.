/**
 * BACKEND RSVP UNDANGAN KELUARGA PARDJI
 * Tempel seluruh isi file ini di Apps Script yang terikat ke Google Sheets.
 * Ganti ADMIN_TOKEN dengan password rahasia milik admin.
 */
const ADMIN_TOKEN = 'GANTI_PASSWORD_ADMIN';
const SHEET_NAME = 'RSVP';

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Script harus dibuat dari Extensions > Apps Script pada spreadsheet RSVP.');
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['ID', 'Waktu', 'Nama', 'Asal keluarga', 'Status', 'Jumlah orang']);
    sh.setFrozenRows(1);
    sh.getRange('A1:F1').setFontWeight('bold');
  }
  return sh;
}

function safeCell_(value) {
  const text = String(value == null ? '' : value).trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function jsonOutput_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function postMessageOutput_(data) {
  // HTML response ditampilkan di hidden iframe dan mengirim hasil ke halaman undangan.
  const safeJson = JSON.stringify(data).replace(/</g, '\\u003c');
  const html = '<!doctype html><html><head><meta charset="utf-8"></head><body>' +
    '<script>window.top.postMessage(' + safeJson + ', "*");</script>' +
    '<p>Konfirmasi diproses.</p></body></html>';
  return HtmlService.createHtmlOutput(html)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  let lock;
  let response = { type: 'pardji-rsvp-result', id: '', ok: false, error: 'Permintaan tidak valid.' };
  try {
    const raw = e && e.parameter && e.parameter.payload
      ? e.parameter.payload
      : (e && e.postData ? e.postData.contents : '');
    if (!raw) throw new Error('Data konfirmasi kosong.');

    const data = JSON.parse(raw);
    const id = String(data.id || '').trim().slice(0, 100);
    response.id = id;
    const name = String(data.name || '').trim().slice(0, 80);
    const family = String(data.family || '').trim().slice(0, 100);
    const attendance = String(data.attendance || '').trim();

    if (!id) throw new Error('ID konfirmasi kosong.');
    if (!name) throw new Error('Nama wajib diisi.');
    if (attendance !== 'Hadir' && attendance !== 'Tidak hadir') {
      throw new Error('Status kehadiran tidak dikenal.');
    }

    let count = 0;
    if (attendance === 'Hadir') {
      count = Math.floor(Number(data.count));
      if (!Number.isFinite(count) || count < 1 || count > 30) {
        throw new Error('Jumlah orang harus antara 1 sampai 30.');
      }
    }
    // Status Tidak hadir selalu disimpan persis dengan teks ini dan jumlah 0.
    if (attendance === 'Tidak hadir') count = 0;

    lock = LockService.getScriptLock();
    lock.waitLock(15000);

    const sh = getSheet_();
    const lastRow = sh.getLastRow();
    if (lastRow >= 2) {
      const ids = sh.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
      if (ids.some(row => String(row[0]) === id)) {
        response.ok = true;
        response.duplicate = true;
        response.status = attendance;
        return postMessageOutput_(response);
      }
    }

    sh.appendRow([
      id,
      new Date(),
      safeCell_(name),
      safeCell_(family),
      attendance,
      count
    ]);

    response.ok = true;
    response.status = attendance;
    response.count = count;
    return postMessageOutput_(response);
  } catch (error) {
    response.error = String(error && error.message ? error.message : error);
    return postMessageOutput_(response);
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const token = String(params.token || '');
  const callback = String(params.callback || '');
  let result;

  if (!ADMIN_TOKEN || ADMIN_TOKEN === 'GANTI_PASSWORD_ADMIN' || token !== ADMIN_TOKEN) {
    result = { ok: false, error: 'Password admin salah atau belum diatur.' };
  } else {
    try {
      const sh = getSheet_();
      const values = sh.getDataRange().getValues().slice(1);
      const rows = values.map(row => ({
        id: row[0],
        createdAt: row[1],
        name: row[2],
        family: row[3],
        attendance: row[4],
        count: row[5]
      }));
      result = { ok: true, rows: rows };
    } catch (error) {
      result = { ok: false, error: String(error && error.message ? error.message : error) };
    }
  }

  // JSONP dipakai halaman admin agar pembacaan data tidak terhambat CORS browser.
  if (/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + JSON.stringify(result) + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return jsonOutput_(result);
}
