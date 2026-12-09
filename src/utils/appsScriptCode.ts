export const APPS_SCRIPT_CODE = `/**
 * ============================================================================
 * MBOIS Digital — Google Apps Script Web App API v2.0 (Realtime 2-Way Sync)
 * Dinas Pendidikan dan Kebudayaan Kota Malang
 * ============================================================================
 *
 * FITUR UTAMA v2.0:
 * - Otomatis membuat & memigrasi 8 sheet lengkap (tanpa menghapus data lama):
 *   1. Settings (termasuk hero_slides, site_texts, youtube_url, youtube_title)
 *   2. Users_Satpen (mendukung KB, TK, SD, SMP, PKBM, SKB, Negeri/Swasta, Kecamatan)
 *   3. Tim_Digitalisasi
 *   4. Konten_MPI
 *   5. Konten_Pembelajaran
 *   6. Data_SOP
 *   7. Data_Bantuan (PID, Laptop, Hardisk Eksternal, Bantuan Lainnya)
 *   8. Tracing_Bantuan (Kondisi, Status, dan Riwayat Perubahan khusus Admin)
 * - Pemetaan kolom berdasarkan NAMA HEADER (aman jika urutan kolom berubah).
 * - Pemecahan otomatis data besar (>45.000 karakter) pada sheet Settings
 *   (anti error batas 50.000 karakter sel Google Sheets untuk slide foto & edit teks).
 * - Penguncian LockService untuk mencegah tabrakan saat simpan otomatis realtime.
 *
 * CARA PEMASANGAN (BARU):
 * 1. Buka Google Spreadsheet Anda di Google Drive.
 * 2. Klik menu Ekstensi (Extensions) > Apps Script.
 * 3. Hapus seluruh kode lama, lalu tempel (paste) seluruh kode ini.
 * 4. Simpan proyek (Ctrl+S), beri nama "MBOIS Digital API".
 * 5. Klik "Terapkan" (Deploy) > "Deployment baru" (New deployment).
 * 6. Pilih jenis "Aplikasi Web" (Web app):
 *    - Jalankan sebagai (Execute as): Saya (Me)
 *    - Yang memiliki akses (Who has access): Siapa saja (Anyone)
 * 7. Klik "Terapkan", izinkan akses, lalu salin URL Aplikasi Web (.../exec).
 * 8. Tempel URL tersebut di Menu Admin MBOIS Digital > Kode Apps Script (Code.gs).
 *
 * CARA UPDATE JIKA SUDAH PERNAH DEPLOY SEBELUMNYA (URL TETAP SAMA):
 * 1. Tempel kode terbaru ini lalu simpan (Ctrl+S).
 * 2. Klik "Terapkan" (Deploy) > "Kelola deployment" (Manage deployments).
 * 3. Klik ikon pensil (Edit) > ubah Versi menjadi "Versi baru" (New version).
 * 4. Klik "Terapkan" (Deploy). URL Web App tetap sama dan langsung aktif!
 */

var API_VERSION = '2.0.0';
var MAX_CELL_CHUNK_SIZE = 45000;
var CHUNK_MARKER_PREFIX = '__CHUNKED__:';

var SHEET_SCHEMAS = {
  Settings: ['Key', 'Value'],
  Users_Satpen: [
    'NPSN',
    'Password',
    'Jenjang',
    'Status_Sekolah',
    'Kecamatan',
    'Nama_Sekolah',
    'Nama_Kepala_Sekolah',
    'Updated_At'
  ],
  Tim_Digitalisasi: [
    'ID',
    'Timestamp',
    'NPSN',
    'Nama_Sekolah',
    'Jenjang',
    'Nama_Anggota',
    'Peran',
    'NIP_NUPTK',
    'No_HP'
  ],
  Konten_MPI: [
    'ID',
    'Timestamp',
    'NPSN',
    'Nama_Sekolah',
    'Jenjang',
    'Judul_MPI',
    'Jenis_Konten',
    'Mapel_Tema',
    'Pembuat',
    'Link_MPI',
    'Deskripsi'
  ],
  Konten_Pembelajaran: [
    'ID',
    'Timestamp',
    'NPSN',
    'Nama_Sekolah',
    'Jenjang',
    'Judul_Konten',
    'Jenis_Konten',
    'Mapel_Tema',
    'Pembuat',
    'Link_Konten',
    'Deskripsi'
  ],
  Data_SOP: [
    'ID',
    'Timestamp',
    'NPSN',
    'Nama_Sekolah',
    'Jenjang',
    'Status_Sekolah',
    'Kecamatan',
    'Nomor_SOP',
    'Judul_SOP',
    'Kategori_SOP',
    'Tanggal_Berlaku',
    'Link_Dokumen',
    'Keterangan'
  ],
  Data_Bantuan: [
    'ID',
    'Timestamp',
    'NPSN',
    'Nama_Sekolah',
    'Jenjang',
    'Status_Sekolah',
    'Kecamatan',
    'Kategori',
    'Nama_Barang',
    'Merek_Tipe',
    'Nomor_Seri',
    'Spesifikasi',
    'Sumber_Bantuan',
    'Tahun_Perolehan',
    'Jumlah_Unit',
    'Lokasi_Ruangan',
    'Keterangan'
  ],
  Tracing_Bantuan: [
    'ID',
    'Bantuan_ID',
    'Kode_Inventaris',
    'Kategori',
    'Nama_Barang',
    'Merek_Tipe',
    'Nomor_Seri',
    'Jumlah_Unit',
    'NPSN',
    'Nama_Sekolah',
    'Jenjang',
    'Status_Sekolah',
    'Kecamatan',
    'Tahun_Bantuan',
    'Kondisi_Barang',
    'Status_Barang',
    'Catatan_Admin',
    'Updated_At',
    'Updated_By',
    'Riwayat_Perubahan'
  ]
};

var DEFAULT_SETTINGS = [
  ['app_title', 'MBOIS Digital'],
  ['app_subtitle', 'Media Belajar Optimal, Inovatif, dan Sinergis — Kota Malang'],
  ['bg_url', ''],
  ['logo_url', ''],
  ['lms_url', ''],
  ['youtube_url', 'https://www.youtube.com/watch?v=M7lc1UVf-VE'],
  ['youtube_title', 'Tayangan Profil Digitalisasi Pembelajaran Kota Malang'],
  ['hero_slides', '[]'],
  ['site_texts', '{}'],
  ['admin_user', 'admin'],
  ['admin_pass', 'malangmbois2026'],
  ['settings_updated_at', '']
];

function styleHeaderRow(sheet, colCount) {
  var range = sheet.getRange(1, 1, 1, colCount);
  range.setFontWeight('bold');
  range.setBackground('#1E3A8A');
  range.setFontColor('#FFFFFF');
  sheet.setFrozenRows(1);
}

/**
 * Memastikan seluruh 8 sheet tersedia, memiliki seluruh kolom header terbaru
 * (auto-migrasi kolom baru tanpa menimpa data lama), serta melengkapi key bawaan Settings.
 */
function ensureSheetsExist() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  Object.keys(SHEET_SCHEMAS).forEach(function (name) {
    var expectedHeaders = SHEET_SCHEMAS[name];
    var sheet = ss.getSheetByName(name);

    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
      styleHeaderRow(sheet, expectedHeaders.length);

      if (name === 'Settings') {
        sheet.getRange(2, 1, DEFAULT_SETTINGS.length, 2).setValues(DEFAULT_SETTINGS);
      }
      return;
    }

    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
      styleHeaderRow(sheet, expectedHeaders.length);
    } else {
      // Auto-migrasi: tambahkan kolom baru dari skema terbaru jika belum ada di baris 1
      var lastCol = Math.max(sheet.getLastColumn(), 1);
      var currentHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
        return String(h || '').trim();
      });
      var lowerSet = {};
      currentHeaders.forEach(function (h) {
        if (h) lowerSet[h.toLowerCase()] = true;
      });

      var missingHeaders = [];
      expectedHeaders.forEach(function (col) {
        if (!lowerSet[col.toLowerCase()]) {
          missingHeaders.push(col);
        }
      });

      if (missingHeaders.length > 0) {
        var startCol = currentHeaders.length + 1;
        sheet.getRange(1, startCol, 1, missingHeaders.length).setValues([missingHeaders]);
        styleHeaderRow(sheet, currentHeaders.length + missingHeaders.length);
      }
    }

    // Pastikan seluruh key bawaan Settings ada (tidak menimpa nilai yang sudah diubah Admin)
    if (name === 'Settings') {
      var existingRows = sheetToObjects(sheet, SHEET_SCHEMAS.Settings);
      var existingKeySet = {};
      existingRows.forEach(function (r) {
        if (r.Key) existingKeySet[String(r.Key).trim()] = true;
      });
      var missingSettings = [];
      DEFAULT_SETTINGS.forEach(function (pair) {
        if (!existingKeySet[pair[0]]) {
          missingSettings.push(pair);
        }
      });
      if (missingSettings.length > 0) {
        sheet.getRange(sheet.getLastRow() + 1, 1, missingSettings.length, 2).setValues(missingSettings);
      }
    }
  });

  return ss;
}

function getSheetHeaderInfo(sheet, fallbackHeaders) {
  var lastCol = sheet.getLastColumn();
  if (lastCol <= 0) {
    return { headers: fallbackHeaders.slice(), indexMap: {} };
  }
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
    return String(h || '').trim();
  });
  var indexMap = {};
  headers.forEach(function (h, idx) {
    if (h) {
      indexMap[h] = idx;
      indexMap[h.toLowerCase()] = idx;
    }
  });
  return { headers: headers, indexMap: indexMap };
}

/**
 * Membaca seluruh baris sheet berdasarkan NAMA HEADER baris 1 (tahan perubahan urutan kolom).
 */
function sheetToObjects(sheet, expectedHeaders) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var headerInfo = getSheetHeaderInfo(sheet, expectedHeaders);
  var values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();

  return values
    .filter(function (row) {
      return row.some(function (cell) {
        return String(cell === undefined || cell === null ? '' : cell).trim() !== '';
      });
    })
    .map(function (row) {
      var obj = {};
      expectedHeaders.forEach(function (col) {
        var idx = headerInfo.indexMap[col];
        if (idx === undefined) idx = headerInfo.indexMap[col.toLowerCase()];
        var rawVal = idx !== undefined && idx < row.length ? row[idx] : '';
        obj[col] = rawVal !== undefined && rawVal !== null ? String(rawVal) : '';
      });
      return obj;
    });
}

function serializeCellValue(val) {
  if (val === undefined || val === null) return '';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

/**
 * Membaca sheet Settings sekaligus menggabungkan ulang data besar yang dipecah (__CHUNKED__:N).
 */
function readSettingsMap(settingsSheet) {
  var rows = sheetToObjects(settingsSheet, SHEET_SCHEMAS.Settings);
  var rawMap = {};
  rows.forEach(function (item) {
    var k = String(item.Key || '').trim();
    if (k) rawMap[k] = item.Value !== undefined && item.Value !== null ? String(item.Value) : '';
  });

  var finalMap = {};
  Object.keys(rawMap).forEach(function (k) {
    if (k.indexOf('__chunk_') !== -1) return;
    var val = rawMap[k];
    if (val.indexOf(CHUNK_MARKER_PREFIX) === 0) {
      var count = parseInt(val.substring(CHUNK_MARKER_PREFIX.length), 10) || 0;
      var combined = '';
      for (var i = 0; i < count; i++) {
        combined += rawMap[k + '__chunk_' + i] || '';
      }
      finalMap[k] = combined;
    } else {
      finalMap[k] = val;
    }
  });

  return finalMap;
}

/**
 * Menulis satu/banyak pasangan Key-Value ke sheet Settings dengan dukungan
 * pemecahan otomatis apabila melebihi 45.000 karakter per sel.
 */
function writeSettingsPatch(settingsSheet, patchObj) {
  var lastRow = settingsSheet.getLastRow();
  var keyRowMap = {};
  if (lastRow > 1) {
    var existingKeys = settingsSheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < existingKeys.length; i++) {
      var k = String(existingKeys[i][0] || '').trim();
      if (k) keyRowMap[k] = i + 2;
    }
  }

  function setSingleKey(key, strVal) {
    if (keyRowMap[key]) {
      settingsSheet.getRange(keyRowMap[key], 2).setValue(strVal);
    } else {
      settingsSheet.appendRow([key, strVal]);
      keyRowMap[key] = settingsSheet.getLastRow();
    }
  }

  function clearStaleChunks(baseKey, fromIndex) {
    var idx = fromIndex;
    while (keyRowMap[baseKey + '__chunk_' + idx]) {
      settingsSheet.getRange(keyRowMap[baseKey + '__chunk_' + idx], 2).setValue('');
      idx++;
    }
  }

  Object.keys(patchObj).forEach(function (key) {
    if (!key || key.indexOf('__chunk_') !== -1) return;
    var serialized = serializeCellValue(patchObj[key]);

    if (serialized.length <= MAX_CELL_CHUNK_SIZE) {
      setSingleKey(key, serialized);
      clearStaleChunks(key, 0);
    } else {
      var totalChunks = Math.ceil(serialized.length / MAX_CELL_CHUNK_SIZE);
      setSingleKey(key, CHUNK_MARKER_PREFIX + totalChunks);
      for (var c = 0; c < totalChunks; c++) {
        var part = serialized.substring(c * MAX_CELL_CHUNK_SIZE, (c + 1) * MAX_CELL_CHUNK_SIZE);
        setSingleKey(key + '__chunk_' + c, part);
      }
      clearStaleChunks(key, totalChunks);
    }
  });

  // Catat stempel waktu terakhir perubahan pengaturan/teks
  setSingleKey('settings_updated_at', new Date().toISOString());
}

function upsertRowByKey(sheet, expectedHeaders, keyCol, payload) {
  var headerInfo = getSheetHeaderInfo(sheet, expectedHeaders);
  var keyIdx = headerInfo.indexMap[keyCol];
  if (keyIdx === undefined) keyIdx = headerInfo.indexMap[keyCol.toLowerCase()];
  if (keyIdx === undefined) keyIdx = 0;

  var targetKey = String(payload[keyCol] || '').trim();
  var lastRow = sheet.getLastRow();
  var targetRow = -1;

  if (lastRow > 1 && targetKey) {
    var colVals = sheet.getRange(2, keyIdx + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < colVals.length; i++) {
      if (String(colVals[i][0] || '').trim() === targetKey) {
        targetRow = i + 2;
        break;
      }
    }
  }

  var rowData = headerInfo.headers.map(function (colName) {
    if (Object.prototype.hasOwnProperty.call(payload, colName)) {
      return serializeCellValue(payload[colName]);
    }
    return '';
  });

  if (targetRow > 0) {
    sheet.getRange(targetRow, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }
}

function deleteRowByKey(sheet, expectedHeaders, keyCol, keyVal) {
  var headerInfo = getSheetHeaderInfo(sheet, expectedHeaders);
  var keyIdx = headerInfo.indexMap[keyCol];
  if (keyIdx === undefined) keyIdx = headerInfo.indexMap[keyCol.toLowerCase()];
  if (keyIdx === undefined) keyIdx = 0;

  var target = String(keyVal || '').trim();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1 || !target) return;

  var colVals = sheet.getRange(2, keyIdx + 1, lastRow - 1, 1).getValues();
  for (var r = colVals.length - 1; r >= 0; r--) {
    if (String(colVals[r][0] || '').trim() === target) {
      sheet.deleteRow(r + 2);
      break;
    }
  }
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    var action = e && e.parameter && e.parameter.action ? String(e.parameter.action) : 'getAll';
    var ss = ensureSheetsExist();

    if (action === 'ping') {
      return jsonResponse({
        status: 'ok',
        version: API_VERSION,
        sheets: Object.keys(SHEET_SCHEMAS),
        timestamp: new Date().toISOString()
      });
    }

    var settingsMap = readSettingsMap(ss.getSheetByName('Settings'));

    var data = {
      settings: settingsMap,
      usersSatpen: sheetToObjects(ss.getSheetByName('Users_Satpen'), SHEET_SCHEMAS.Users_Satpen),
      timDigitalisasi: sheetToObjects(ss.getSheetByName('Tim_Digitalisasi'), SHEET_SCHEMAS.Tim_Digitalisasi),
      kontenMpi: sheetToObjects(ss.getSheetByName('Konten_MPI'), SHEET_SCHEMAS.Konten_MPI),
      kontenPembelajaran: sheetToObjects(ss.getSheetByName('Konten_Pembelajaran'), SHEET_SCHEMAS.Konten_Pembelajaran),
      dataSop: sheetToObjects(ss.getSheetByName('Data_SOP'), SHEET_SCHEMAS.Data_SOP),
      dataBantuan: sheetToObjects(ss.getSheetByName('Data_Bantuan'), SHEET_SCHEMAS.Data_Bantuan),
      tracingBantuan: sheetToObjects(ss.getSheetByName('Tracing_Bantuan'), SHEET_SCHEMAS.Tracing_Bantuan)
    };

    return jsonResponse({
      status: 'ok',
      version: API_VERSION,
      updatedAt: settingsMap.settings_updated_at || new Date().toISOString(),
      data: data
    });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  var hasLock = false;

  try {
    lock.waitLock(15000);
    hasLock = true;

    var ss = ensureSheetsExist();
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = body.action;
    var payload = body.payload || {};

    // 1. Update Settings (mendukung full object maupun partial patch seperti { site_texts } / { app_title })
    if (action === 'updateSettings') {
      writeSettingsPatch(ss.getSheetByName('Settings'), payload);
      return jsonResponse({
        status: 'ok',
        message: 'Pengaturan berhasil disimpan secara realtime.',
        updatedAt: new Date().toISOString()
      });
    }

    // 2. Endpoint cepat khusus simpan otomatis Edit Semua Teks Aplikasi
    if (action === 'updateSiteTexts') {
      var textsPayload = payload.site_texts !== undefined ? payload.site_texts : payload;
      writeSettingsPatch(ss.getSheetByName('Settings'), { site_texts: textsPayload });
      return jsonResponse({
        status: 'ok',
        message: 'Perubahan teks aplikasi tersimpan otomatis.',
        updatedAt: new Date().toISOString()
      });
    }

    // 3. CRUD Akun Satpen (KB, TK, SD, SMP, PKBM, SKB + Status Negeri/Swasta + Kecamatan)
    if (action === 'upsertUserSatpen') {
      upsertRowByKey(ss.getSheetByName('Users_Satpen'), SHEET_SCHEMAS.Users_Satpen, 'NPSN', payload);
      return jsonResponse({ status: 'ok', message: 'Data Satpen tersimpan.' });
    }

    if (action === 'batchImportUsers') {
      var bSheet = ss.getSheetByName('Users_Satpen');
      var headerInfo = getSheetHeaderInfo(bSheet, SHEET_SCHEMAS.Users_Satpen);
      var npsnIdx = headerInfo.indexMap.NPSN !== undefined ? headerInfo.indexMap.NPSN : 0;
      var lastRow = bSheet.getLastRow();
      var existingMap = {};
      if (lastRow > 1) {
        var existingNpsns = bSheet.getRange(2, npsnIdx + 1, lastRow - 1, 1).getValues();
        for (var i = 0; i < existingNpsns.length; i++) {
          var key = String(existingNpsns[i][0] || '').trim();
          if (key) existingMap[key] = i + 2;
        }
      }

      var list = Array.isArray(payload.users) ? payload.users : [];
      var toAppend = [];
      list.forEach(function (u) {
        var npsn = String(u.NPSN || '').trim();
        if (!npsn) return;
        var rowVals = headerInfo.headers.map(function (col) {
          return Object.prototype.hasOwnProperty.call(u, col) ? serializeCellValue(u[col]) : '';
        });
        if (existingMap[npsn]) {
          bSheet.getRange(existingMap[npsn], 1, 1, rowVals.length).setValues([rowVals]);
        } else {
          toAppend.push(rowVals);
        }
      });

      if (toAppend.length > 0) {
        bSheet.getRange(bSheet.getLastRow() + 1, 1, toAppend.length, headerInfo.headers.length).setValues(toAppend);
      }
      return jsonResponse({ status: 'ok', message: list.length + ' akun Satpen berhasil diimpor.' });
    }

    if (action === 'deleteUserSatpen') {
      deleteRowByKey(ss.getSheetByName('Users_Satpen'), SHEET_SCHEMAS.Users_Satpen, 'NPSN', payload.NPSN);
      return jsonResponse({ status: 'ok', message: 'Akun Satpen dihapus.' });
    }

    // 4. Upsert seluruh entitas data sekolah & tracing barang bantuan
    var upsertMap = {
      addTimDigitalisasi: 'Tim_Digitalisasi',
      addKontenMpi: 'Konten_MPI',
      addKontenPembelajaran: 'Konten_Pembelajaran',
      upsertDataSop: 'Data_SOP',
      upsertDataBantuan: 'Data_Bantuan',
      upsertTracingBantuan: 'Tracing_Bantuan'
    };

    if (upsertMap[action]) {
      var targetName = upsertMap[action];
      upsertRowByKey(ss.getSheetByName(targetName), SHEET_SCHEMAS[targetName], 'ID', payload);
      return jsonResponse({ status: 'ok', message: 'Data berhasil disimpan ke ' + targetName });
    }

    // 5. Hapus baris data berdasarkan ID
    var deleteMap = {
      deleteTimDigitalisasi: 'Tim_Digitalisasi',
      deleteKontenMpi: 'Konten_MPI',
      deleteKontenPembelajaran: 'Konten_Pembelajaran',
      deleteDataSop: 'Data_SOP',
      deleteDataBantuan: 'Data_Bantuan',
      deleteTracingBantuan: 'Tracing_Bantuan'
    };

    if (deleteMap[action]) {
      var delName = deleteMap[action];
      deleteRowByKey(ss.getSheetByName(delName), SHEET_SCHEMAS[delName], 'ID', payload.ID);
      return jsonResponse({ status: 'ok', message: 'Baris data berhasil dihapus.' });
    }

    return jsonResponse({ status: 'error', message: 'Aksi tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() });
  } finally {
    if (hasLock) {
      try {
        lock.releaseLock();
      } catch (releaseErr) {
        // Abaikan jika lock sudah dilepas
      }
    }
  }
}
`;
