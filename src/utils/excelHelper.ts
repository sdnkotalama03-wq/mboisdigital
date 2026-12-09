import * as XLSX from 'xlsx';
import { Jenjang, StatusSekolah, UserSatpen } from '../types/mbois';

export function formatTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function downloadSatpenTemplate(): void {
  const templateRows = [
    {
      NPSN: '69812399',
      Password: 'kb_malang2026',
      Jenjang: 'KB',
      Status_Sekolah: 'Swasta',
      Kecamatan: 'Blimbing',
      Nama_Sekolah: 'KB Tunas Bangsa Blimbing',
      Nama_Kepala_Sekolah: 'Siti Rahayu, S.Pd.',
    },
    {
      NPSN: '20559201',
      Password: 'tk_malang2026',
      Jenjang: 'TK',
      Status_Sekolah: 'Negeri',
      Kecamatan: 'Klojen',
      Nama_Sekolah: 'TK Negeri Pembina 2 Malang',
      Nama_Kepala_Sekolah: 'Hj. Nurul Hidayati, S.Pd.',
    },
    {
      NPSN: '20533901',
      Password: 'sd_malang2026',
      Jenjang: 'SD',
      Status_Sekolah: 'Negeri',
      Kecamatan: 'Lowokwaru',
      Nama_Sekolah: 'SDN Lowokwaru 1 Malang',
      Nama_Kepala_Sekolah: 'Drs. Agus Salim, M.Pd.',
    },
    {
      NPSN: '20533605',
      Password: 'smp_malang2026',
      Jenjang: 'SMP',
      Status_Sekolah: 'Negeri',
      Kecamatan: 'Kedungkandang',
      Nama_Sekolah: 'SMPN 5 Malang',
      Nama_Kepala_Sekolah: 'Dra. Indriani Rahayu, M.Pd.',
    },
    {
      NPSN: 'P2964199',
      Password: 'pkbm_malang2026',
      Jenjang: 'PKBM',
      Status_Sekolah: 'Swasta',
      Kecamatan: 'Sukun',
      Nama_Sekolah: 'PKBM Harapan Sukun',
      Nama_Kepala_Sekolah: 'Budi Santoso, S.Pd.',
    },
    {
      NPSN: 'P9948201',
      Password: 'skb_malang2026',
      Jenjang: 'SKB',
      Status_Sekolah: 'Negeri',
      Kecamatan: 'Blimbing',
      Nama_Sekolah: 'SKB Kota Malang',
      Nama_Kepala_Sekolah: 'Dra. Retno Wulandari, M.Pd.',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(templateRows);
  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 18 },
    { wch: 10 },
    { wch: 14 },
    { wch: 18 },
    { wch: 32 },
    { wch: 30 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Users_Satpen');
  XLSX.writeFile(workbook, 'Template_Import_User_Satpen_MBOIS.xlsx');
}

function normalizeJenjang(raw: string): Jenjang {
  const upper = raw.trim().toUpperCase();
  if (upper === 'KB' || upper.startsWith('KB ') || upper.includes('KELOMPOK BERMAIN')) return 'KB';
  if (upper === 'TK' || upper.startsWith('TK ') || upper.includes('PAUD') || upper.includes('RA')) return 'TK';
  if (upper.includes('PKBM')) return 'PKBM';
  if (upper.includes('SKB')) return 'SKB';
  if (upper.includes('SMP') || upper.includes('MTS')) return 'SMP';
  return 'SD';
}

function normalizeStatus(raw: string, namaSekolah: string): StatusSekolah {
  const upper = raw.trim().toUpperCase();
  if (upper === 'SWASTA') return 'Swasta';
  if (upper === 'NEGERI') return 'Negeri';
  const schoolUpper = namaSekolah.toUpperCase();
  if (
    schoolUpper.includes('SDN') ||
    schoolUpper.includes('SMPN') ||
    schoolUpper.includes('NEGERI') ||
    schoolUpper.startsWith('SKB ')
  ) {
    return 'Negeri';
  }
  return 'Swasta';
}

export async function parseSatpenExcel(file: File): Promise<{
  validRows: UserSatpen[];
  skippedCount: number;
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const now = formatTimestamp();
  const validRows: UserSatpen[] = [];
  let skippedCount = 0;

  for (const row of rawRows) {
    const getVal = (keys: string[]) => {
      for (const k of Object.keys(row)) {
        const normalizedKey = k.trim().toLowerCase().replace(/[\s-]+/g, '_');
        if (keys.includes(normalizedKey)) {
          return String(row[k] ?? '').trim();
        }
      }
      return '';
    };

    const npsn = getVal(['npsn']);
    const password = getVal(['password', 'kata_sandi', 'sandi', 'pass']);
    const jenjangRaw = getVal(['jenjang', 'tingkat']);
    const statusRaw = getVal(['status_sekolah', 'status', 'negeri_swasta']);
    const kecamatan = getVal(['kecamatan', 'kec', 'wilayah']);
    const namaSekolah = getVal(['nama_sekolah', 'sekolah', 'satpen', 'nama_satpen']);
    const kepalaSekolah = getVal(['nama_kepala_sekolah', 'kepala_sekolah', 'kepsek']);

    if (!npsn || !namaSekolah) {
      skippedCount += 1;
      continue;
    }

    validRows.push({
      NPSN: npsn,
      Password: password || npsn,
      Jenjang: normalizeJenjang(jenjangRaw || namaSekolah),
      Status_Sekolah: normalizeStatus(statusRaw, namaSekolah),
      Kecamatan: kecamatan || 'Klojen',
      Nama_Sekolah: namaSekolah,
      Nama_Kepala_Sekolah: kepalaSekolah || '-',
      Updated_At: now,
    });
  }

  return { validRows, skippedCount };
}

export function exportRowsToExcel<T extends Record<string, unknown>>(
  rows: T[],
  fileName: string,
  sheetName: string
): void {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export function exportRowsToCsv<T extends Record<string, unknown>>(
  rows: T[],
  fileName: string
): void {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
