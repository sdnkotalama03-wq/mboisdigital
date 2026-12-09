import {
  DEFAULT_DATABASE,
  DEFAULT_HERO_BG,
  DEFAULT_HERO_SLIDES,
  DEFAULT_LOGO_URL,
  DEFAULT_YOUTUBE_URL,
} from '../data/seedData';
import {
  AppSettings,
  DataBantuanItem,
  DataSOP,
  DatabaseState,
  HeroSlideItem,
  Jenjang,
  KategoriBantuan,
  KondisiBarang,
  KontenMPI,
  KontenPembelajaran,
  MAX_HERO_SLIDES,
  StatusBarang,
  StatusSekolah,
  TimDigitalisasi,
  TracingBarangBantuan,
  TracingHistoryEntry,
  UserSatpen,
} from '../types/mbois';

export const LOCAL_DB_KEY = 'mbois_digital_local_db_v1';
const SCRIPT_URL_KEY = 'mbois_digital_apps_script_url';

export function getSavedScriptUrl(): string {
  try {
    const stored = localStorage.getItem(SCRIPT_URL_KEY);
    if (stored !== null) return stored.trim();
    const envUrl = import.meta.env.VITE_APPS_SCRIPT_URL;
    return typeof envUrl === 'string' ? envUrl.trim() : '';
  } catch {
    return '';
  }
}

export function saveScriptUrl(url: string): void {
  try {
    localStorage.setItem(SCRIPT_URL_KEY, url.trim());
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalDatabase(): DatabaseState {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(DEFAULT_DATABASE));
      return structuredClone(DEFAULT_DATABASE);
    }
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    const normalized = normalizeDatabase(parsed, true);
    return normalized;
  } catch {
    return structuredClone(DEFAULT_DATABASE);
  }
}

export function saveLocalDatabase(db: DatabaseState): void {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage errors
  }
}

export function resetLocalDatabase(): DatabaseState {
  const fresh = structuredClone(DEFAULT_DATABASE);
  saveLocalDatabase(fresh);
  return fresh;
}

export function normalizeJenjangValue(val: unknown): Jenjang {
  const upper = String(val ?? '').trim().toUpperCase();
  if (upper === 'KB' || upper.includes('KELOMPOK BERMAIN')) return 'KB';
  if (upper === 'TK' || upper.includes('TAMAN KANAK')) return 'TK';
  if (upper === 'SMP' || upper.includes('MTS')) return 'SMP';
  if (upper === 'PKBM') return 'PKBM';
  if (upper === 'SKB') return 'SKB';
  return 'SD';
}

export function normalizeStatusSekolah(val: unknown, namaSekolah = ''): StatusSekolah {
  const upper = String(val ?? '').trim().toUpperCase();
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

function normalizeKategoriBantuan(val: unknown): KategoriBantuan {
  const raw = String(val ?? '').trim().toLowerCase();
  if (raw === 'pid' || raw.includes('ifp') || raw.includes('papan')) return 'PID';
  if (raw.includes('laptop')) return 'Laptop';
  if (raw.includes('hardisk') || raw.includes('hdd') || raw.includes('eksternal')) {
    return 'Hardisk Eksternal';
  }
  return 'Bantuan Lainnya';
}

function normalizeKondisiBarang(val: unknown): KondisiBarang {
  const s = String(val ?? '').trim();
  const valid: KondisiBarang[] = [
    'Baik',
    'Rusak Ringan',
    'Rusak Berat',
    'Perlu Perbaikan',
    'Hilang / Tidak Ditemukan',
  ];
  return (valid.find((v) => v.toLowerCase() === s.toLowerCase()) || 'Baik') as KondisiBarang;
}

function normalizeStatusBarang(val: unknown): StatusBarang {
  const s = String(val ?? '').trim();
  const valid: StatusBarang[] = [
    'Diterima Sekolah',
    'Aktif Digunakan',
    'Dalam Perbaikan',
    'Mutasi / Dipindahtangankan',
    'Non-Aktif / Rusak',
    'Dihapuskan',
  ];
  return (valid.find((v) => v.toLowerCase() === s.toLowerCase()) ||
    'Diterima Sekolah') as StatusBarang;
}

function parseRiwayatPerubahan(raw: unknown): TracingHistoryEntry[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => ({
      timestamp: String((item as TracingHistoryEntry).timestamp ?? ''),
      kondisi_lama: String((item as TracingHistoryEntry).kondisi_lama ?? '-'),
      kondisi_baru: normalizeKondisiBarang((item as TracingHistoryEntry).kondisi_baru),
      status_lama: String((item as TracingHistoryEntry).status_lama ?? '-'),
      status_baru: normalizeStatusBarang((item as TracingHistoryEntry).status_baru),
      catatan: String((item as TracingHistoryEntry).catatan ?? ''),
      admin: String((item as TracingHistoryEntry).admin ?? 'admin'),
    }));
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parseRiwayatPerubahan(parsed);
    } catch {
      return [];
    }
  }
  return [];
}

function inferDefaultKecamatan(namaSekolah: string): string {
  const lower = namaSekolah.toLowerCase();
  if (lower.includes('blimbing')) return 'Blimbing';
  if (lower.includes('kotalama') || lower.includes('kedungkandang')) return 'Kedungkandang';
  if (lower.includes('lowokwaru')) return 'Lowokwaru';
  if (lower.includes('sukun')) return 'Sukun';
  return 'Klojen';
}

function parseHeroSlides(raw: unknown): HeroSlideItem[] {
  let list: unknown[] | null = null;
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        list = parsed;
      }
    } catch {
      list = null;
    }
  }

  if (!list) {
    return structuredClone(DEFAULT_HERO_SLIDES);
  }

  const normalized = list
    .map((item, idx): HeroSlideItem | null => {
      if (typeof item === 'string') {
        const url = item.trim();
        if (!url) return null;
        return {
          id: `slide-${idx + 1}`,
          url,
          caption: '',
        };
      }
      if (item && typeof item === 'object') {
        const obj = item as Partial<HeroSlideItem>;
        const url = String(obj.url ?? '').trim();
        if (!url) return null;
        return {
          id: String(obj.id ?? '').trim() || `slide-${idx + 1}`,
          url,
          caption: String(obj.caption ?? '').trim(),
        };
      }
      return null;
    })
    .filter((item): item is HeroSlideItem => item !== null)
    .slice(0, MAX_HERO_SLIDES);

  return normalized.length > 0 ? normalized : structuredClone(DEFAULT_HERO_SLIDES);
}

function parseSiteTexts(raw: unknown): Record<string, string> {
  let obj: unknown = raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      obj = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return {};
  }
  const result: Record<string, string> = {};
  Object.entries(obj as Record<string, unknown>).forEach(([k, v]) => {
    const key = k.trim();
    if (key && typeof v === 'string') {
      result[key] = v;
    }
  });
  return result;
}

export function normalizeDatabase(
  raw: Partial<DatabaseState> | Record<string, unknown>,
  hydrateMissingCollectionsWithSeed = false
): DatabaseState {
  const r = raw as Partial<DatabaseState>;
  const rawSettings = (r.settings || {}) as Partial<AppSettings> & Record<string, unknown>;

  const rawBg = typeof rawSettings.bg_url === 'string' ? rawSettings.bg_url.trim() : '';
  const isLegacyDefaultBg =
    !rawBg || rawBg === '/src/assets/images/hero_tugu_malang_1796007845538.jpg';

  const rawLogo = typeof rawSettings.logo_url === 'string' ? rawSettings.logo_url.trim() : '';
  const isLegacyDefaultLogo =
    !rawLogo || rawLogo === '/src/assets/images/logo_pemkot_malang_1796007847318.jpg';

  const hasYoutubeUrlKey = Object.prototype.hasOwnProperty.call(rawSettings, 'youtube_url');

  const settings: AppSettings = {
    app_title:
      typeof rawSettings.app_title === 'string' && rawSettings.app_title.trim()
        ? rawSettings.app_title.trim()
        : DEFAULT_DATABASE.settings.app_title,
    app_subtitle:
      typeof rawSettings.app_subtitle === 'string' && rawSettings.app_subtitle.trim()
        ? rawSettings.app_subtitle.trim()
        : DEFAULT_DATABASE.settings.app_subtitle,
    bg_url: isLegacyDefaultBg ? DEFAULT_HERO_BG : rawBg,
    logo_url: isLegacyDefaultLogo ? DEFAULT_LOGO_URL : rawLogo,
    lms_url: typeof rawSettings.lms_url === 'string' ? rawSettings.lms_url.trim() : '',
    youtube_url: hasYoutubeUrlKey
      ? String(rawSettings.youtube_url ?? '').trim()
      : DEFAULT_YOUTUBE_URL,
    youtube_title:
      typeof rawSettings.youtube_title === 'string' && rawSettings.youtube_title.trim()
        ? rawSettings.youtube_title.trim()
        : DEFAULT_DATABASE.settings.youtube_title,
    hero_slides: parseHeroSlides(rawSettings.hero_slides),
    site_texts: parseSiteTexts(rawSettings.site_texts),
    admin_user:
      typeof rawSettings.admin_user === 'string' && rawSettings.admin_user.trim()
        ? rawSettings.admin_user.trim()
        : DEFAULT_DATABASE.settings.admin_user,
    admin_pass:
      typeof rawSettings.admin_pass === 'string' && rawSettings.admin_pass.trim()
        ? rawSettings.admin_pass.trim()
        : DEFAULT_DATABASE.settings.admin_pass,
  };

  const usersSatpen: UserSatpen[] = Array.isArray(r.usersSatpen)
    ? r.usersSatpen.map((u) => {
        const nama = String(u.Nama_Sekolah ?? '').trim();
        return {
          NPSN: String(u.NPSN ?? '').trim(),
          Password: String(u.Password ?? ''),
          Jenjang: normalizeJenjangValue(u.Jenjang),
          Status_Sekolah: normalizeStatusSekolah(u.Status_Sekolah, nama),
          Kecamatan: String(u.Kecamatan ?? '').trim() || inferDefaultKecamatan(nama),
          Nama_Sekolah: nama,
          Nama_Kepala_Sekolah: String(u.Nama_Kepala_Sekolah ?? '').trim(),
          Updated_At: String(u.Updated_At ?? ''),
        };
      })
    : [];

  const timDigitalisasi: TimDigitalisasi[] = Array.isArray(r.timDigitalisasi)
    ? r.timDigitalisasi.map((t) => ({
        ID: String(t.ID ?? ''),
        Timestamp: String(t.Timestamp ?? ''),
        NPSN: String(t.NPSN ?? ''),
        Nama_Sekolah: String(t.Nama_Sekolah ?? ''),
        Jenjang: normalizeJenjangValue(t.Jenjang),
        Nama_Anggota: String(t.Nama_Anggota ?? ''),
        Peran: String(t.Peran ?? ''),
        NIP_NUPTK: String(t.NIP_NUPTK ?? ''),
        No_HP: String(t.No_HP ?? ''),
      }))
    : [];

  const kontenMpi: KontenMPI[] = Array.isArray(r.kontenMpi)
    ? r.kontenMpi.map((m) => ({
        ID: String(m.ID ?? ''),
        Timestamp: String(m.Timestamp ?? ''),
        NPSN: String(m.NPSN ?? ''),
        Nama_Sekolah: String(m.Nama_Sekolah ?? ''),
        Jenjang: normalizeJenjangValue(m.Jenjang),
        Judul_MPI: String(m.Judul_MPI ?? ''),
        Jenis_Konten: String(m.Jenis_Konten ?? ''),
        Mapel_Tema: String(m.Mapel_Tema ?? ''),
        Pembuat: String(m.Pembuat ?? ''),
        Link_MPI: String(m.Link_MPI ?? ''),
        Deskripsi: String(m.Deskripsi ?? ''),
      }))
    : [];

  const kontenPembelajaran: KontenPembelajaran[] = Array.isArray(r.kontenPembelajaran)
    ? r.kontenPembelajaran.map((k) => ({
        ID: String(k.ID ?? ''),
        Timestamp: String(k.Timestamp ?? ''),
        NPSN: String(k.NPSN ?? ''),
        Nama_Sekolah: String(k.Nama_Sekolah ?? ''),
        Jenjang: normalizeJenjangValue(k.Jenjang),
        Judul_Konten: String(k.Judul_Konten ?? ''),
        Jenis_Konten: String(k.Jenis_Konten ?? ''),
        Mapel_Tema: String(k.Mapel_Tema ?? ''),
        Pembuat: String(k.Pembuat ?? ''),
        Link_Konten: String(k.Link_Konten ?? ''),
        Deskripsi: String(k.Deskripsi ?? ''),
      }))
    : [];

  const dataSop: DataSOP[] = Array.isArray(r.dataSop)
    ? r.dataSop.map((s) => ({
        ID: String(s.ID ?? ''),
        Timestamp: String(s.Timestamp ?? ''),
        NPSN: String(s.NPSN ?? ''),
        Nama_Sekolah: String(s.Nama_Sekolah ?? ''),
        Jenjang: normalizeJenjangValue(s.Jenjang),
        Status_Sekolah: normalizeStatusSekolah(s.Status_Sekolah, String(s.Nama_Sekolah ?? '')),
        Kecamatan: String(s.Kecamatan ?? '').trim() || 'Klojen',
        Nomor_SOP: String(s.Nomor_SOP ?? ''),
        Judul_SOP: String(s.Judul_SOP ?? ''),
        Kategori_SOP: String(s.Kategori_SOP ?? ''),
        Tanggal_Berlaku: String(s.Tanggal_Berlaku ?? ''),
        Link_Dokumen: String(s.Link_Dokumen ?? ''),
        Keterangan: String(s.Keterangan ?? ''),
      }))
    : hydrateMissingCollectionsWithSeed
      ? structuredClone(DEFAULT_DATABASE.dataSop)
      : [];

  const dataBantuan: DataBantuanItem[] = Array.isArray(r.dataBantuan)
    ? r.dataBantuan.map((b) => ({
        ID: String(b.ID ?? ''),
        Timestamp: String(b.Timestamp ?? ''),
        NPSN: String(b.NPSN ?? ''),
        Nama_Sekolah: String(b.Nama_Sekolah ?? ''),
        Jenjang: normalizeJenjangValue(b.Jenjang),
        Status_Sekolah: normalizeStatusSekolah(b.Status_Sekolah, String(b.Nama_Sekolah ?? '')),
        Kecamatan: String(b.Kecamatan ?? '').trim() || 'Klojen',
        Kategori: normalizeKategoriBantuan(b.Kategori),
        Nama_Barang: String(b.Nama_Barang ?? ''),
        Merek_Tipe: String(b.Merek_Tipe ?? ''),
        Nomor_Seri: String(b.Nomor_Seri ?? ''),
        Spesifikasi: String(b.Spesifikasi ?? ''),
        Sumber_Bantuan: String(b.Sumber_Bantuan ?? ''),
        Tahun_Perolehan: String(b.Tahun_Perolehan ?? ''),
        Jumlah_Unit: Math.max(1, Number(b.Jumlah_Unit) || 1),
        Lokasi_Ruangan: String(b.Lokasi_Ruangan ?? ''),
        Keterangan: String(b.Keterangan ?? ''),
      }))
    : hydrateMissingCollectionsWithSeed
      ? structuredClone(DEFAULT_DATABASE.dataBantuan)
      : [];

  const tracingBantuan: TracingBarangBantuan[] = Array.isArray(r.tracingBantuan)
    ? r.tracingBantuan.map((tr) => ({
        ID: String(tr.ID ?? ''),
        Bantuan_ID: String(tr.Bantuan_ID ?? ''),
        Kode_Inventaris: String(tr.Kode_Inventaris ?? ''),
        Kategori: normalizeKategoriBantuan(tr.Kategori),
        Nama_Barang: String(tr.Nama_Barang ?? ''),
        Merek_Tipe: String(tr.Merek_Tipe ?? ''),
        Nomor_Seri: String(tr.Nomor_Seri ?? ''),
        Jumlah_Unit: Math.max(1, Number(tr.Jumlah_Unit) || 1),
        NPSN: String(tr.NPSN ?? ''),
        Nama_Sekolah: String(tr.Nama_Sekolah ?? ''),
        Jenjang: normalizeJenjangValue(tr.Jenjang),
        Status_Sekolah: normalizeStatusSekolah(tr.Status_Sekolah, String(tr.Nama_Sekolah ?? '')),
        Kecamatan: String(tr.Kecamatan ?? '').trim() || 'Klojen',
        Tahun_Bantuan: String(tr.Tahun_Bantuan ?? ''),
        Kondisi_Barang: normalizeKondisiBarang(tr.Kondisi_Barang),
        Status_Barang: normalizeStatusBarang(tr.Status_Barang),
        Catatan_Admin: String(tr.Catatan_Admin ?? ''),
        Updated_At: String(tr.Updated_At ?? ''),
        Updated_By: String(tr.Updated_By ?? 'admin'),
        Riwayat_Perubahan: parseRiwayatPerubahan(tr.Riwayat_Perubahan),
      }))
    : hydrateMissingCollectionsWithSeed
      ? structuredClone(DEFAULT_DATABASE.tracingBantuan)
      : [];

  return {
    settings,
    usersSatpen,
    timDigitalisasi,
    kontenMpi,
    kontenPembelajaran,
    dataSop,
    dataBantuan,
    tracingBantuan,
  };
}

export async function fetchFromAppsScript(scriptUrl: string): Promise<DatabaseState> {
  const separator = scriptUrl.includes('?') ? '&' : '?';
  const url = `${scriptUrl}${separator}action=getAll&t=${Date.now()}`;
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: Gagal membaca data dari Google Spreadsheet.`);
  }

  const json = (await response.json()) as {
    status?: string;
    message?: string;
    data?: Partial<DatabaseState>;
  };

  if (json.status === 'error') {
    throw new Error(json.message || 'Terjadi kesalahan pada Google Apps Script.');
  }

  const normalized = normalizeDatabase(json.data || {}, false);
  saveLocalDatabase(normalized);
  return normalized;
}

export async function postToAppsScript(
  scriptUrl: string,
  action: string,
  payload: unknown
): Promise<{ status: string; message?: string }> {
  const response = await fetch(scriptUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({ action, payload }),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: Gagal mengirim data ke Google Spreadsheet.`);
  }

  const text = await response.text();
  try {
    const parsed = JSON.parse(text) as { status?: string; message?: string };
    if (parsed.status === 'error') {
      throw new Error(parsed.message || 'Gagal memproses permintaan di Apps Script.');
    }
    return { status: parsed.status || 'ok', message: parsed.message };
  } catch (err) {
    if (err instanceof SyntaxError) {
      return { status: 'ok' };
    }
    throw err;
  }
}

export function generateRecordId(
  prefix: 'TIM' | 'MPI' | 'KPB' | 'SOP' | 'BNT' | 'TRC'
): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const ts = Date.now().toString().slice(-4);
  return `${prefix}-${ts}${rand}`;
}
