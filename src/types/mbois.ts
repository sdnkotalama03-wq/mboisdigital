export type Jenjang = 'KB' | 'TK' | 'SD' | 'SMP' | 'PKBM' | 'SKB';

export type StatusSekolah = 'Negeri' | 'Swasta';

export type PageRoute = 'home' | 'mpi' | 'konten' | 'satpen' | 'admin';

export const JENJANG_OPTIONS: Jenjang[] = ['KB', 'TK', 'SD', 'SMP', 'PKBM', 'SKB'];

export const STATUS_SEKOLAH_OPTIONS: StatusSekolah[] = ['Negeri', 'Swasta'];

export const KECAMATAN_OPTIONS = [
  'Blimbing',
  'Kedungkandang',
  'Klojen',
  'Lowokwaru',
  'Sukun',
] as const;

export type KategoriBantuan = 'PID' | 'Laptop' | 'Hardisk Eksternal' | 'Bantuan Lainnya';

export const KATEGORI_BANTUAN_OPTIONS: KategoriBantuan[] = [
  'PID',
  'Laptop',
  'Hardisk Eksternal',
  'Bantuan Lainnya',
];

export type KondisiBarang =
  | 'Baik'
  | 'Rusak Ringan'
  | 'Rusak Berat'
  | 'Perlu Perbaikan'
  | 'Hilang / Tidak Ditemukan';

export const KONDISI_BARANG_OPTIONS: KondisiBarang[] = [
  'Baik',
  'Rusak Ringan',
  'Rusak Berat',
  'Perlu Perbaikan',
  'Hilang / Tidak Ditemukan',
];

export type StatusBarang =
  | 'Diterima Sekolah'
  | 'Aktif Digunakan'
  | 'Dalam Perbaikan'
  | 'Mutasi / Dipindahtangankan'
  | 'Non-Aktif / Rusak'
  | 'Dihapuskan';

export const STATUS_BARANG_OPTIONS: StatusBarang[] = [
  'Diterima Sekolah',
  'Aktif Digunakan',
  'Dalam Perbaikan',
  'Mutasi / Dipindahtangankan',
  'Non-Aktif / Rusak',
  'Dihapuskan',
];

export const MAX_HERO_SLIDES = 10;

export interface HeroSlideItem {
  id: string;
  url: string;
  caption: string;
}

export interface AppSettings {
  app_title: string;
  app_subtitle: string;
  bg_url: string;
  logo_url: string;
  lms_url: string;
  youtube_url: string;
  youtube_title: string;
  hero_slides: HeroSlideItem[];
  site_texts: Record<string, string>;
  admin_user: string;
  admin_pass: string;
}

export interface UserSatpen {
  NPSN: string;
  Password: string;
  Jenjang: Jenjang;
  Status_Sekolah: StatusSekolah;
  Kecamatan: string;
  Nama_Sekolah: string;
  Nama_Kepala_Sekolah: string;
  Updated_At: string;
}

export interface TimDigitalisasi {
  ID: string;
  Timestamp: string;
  NPSN: string;
  Nama_Sekolah: string;
  Jenjang: Jenjang;
  Nama_Anggota: string;
  Peran: string;
  NIP_NUPTK: string;
  No_HP: string;
}

export interface KontenMPI {
  ID: string;
  Timestamp: string;
  NPSN: string;
  Nama_Sekolah: string;
  Jenjang: Jenjang;
  Judul_MPI: string;
  Jenis_Konten: string;
  Mapel_Tema: string;
  Pembuat: string;
  Link_MPI: string;
  Deskripsi: string;
}

export interface KontenPembelajaran {
  ID: string;
  Timestamp: string;
  NPSN: string;
  Nama_Sekolah: string;
  Jenjang: Jenjang;
  Judul_Konten: string;
  Jenis_Konten: string;
  Mapel_Tema: string;
  Pembuat: string;
  Link_Konten: string;
  Deskripsi: string;
}

export interface DataSOP {
  ID: string;
  Timestamp: string;
  NPSN: string;
  Nama_Sekolah: string;
  Jenjang: Jenjang;
  Status_Sekolah: StatusSekolah;
  Kecamatan: string;
  Nomor_SOP: string;
  Judul_SOP: string;
  Kategori_SOP: string;
  Tanggal_Berlaku: string;
  Link_Dokumen: string;
  Keterangan: string;
}

export interface DataBantuanItem {
  ID: string;
  Timestamp: string;
  NPSN: string;
  Nama_Sekolah: string;
  Jenjang: Jenjang;
  Status_Sekolah: StatusSekolah;
  Kecamatan: string;
  Kategori: KategoriBantuan;
  Nama_Barang: string;
  Merek_Tipe: string;
  Nomor_Seri: string;
  Spesifikasi: string;
  Sumber_Bantuan: string;
  Tahun_Perolehan: string;
  Jumlah_Unit: number;
  Lokasi_Ruangan: string;
  Keterangan: string;
}

export interface TracingHistoryEntry {
  timestamp: string;
  kondisi_lama: string;
  kondisi_baru: KondisiBarang;
  status_lama: string;
  status_baru: StatusBarang;
  catatan: string;
  admin: string;
}

export interface TracingBarangBantuan {
  ID: string;
  Bantuan_ID: string;
  Kode_Inventaris: string;
  Kategori: KategoriBantuan;
  Nama_Barang: string;
  Merek_Tipe: string;
  Nomor_Seri: string;
  Jumlah_Unit: number;
  NPSN: string;
  Nama_Sekolah: string;
  Jenjang: Jenjang;
  Status_Sekolah: StatusSekolah;
  Kecamatan: string;
  Tahun_Bantuan: string;
  Kondisi_Barang: KondisiBarang;
  Status_Barang: StatusBarang;
  Catatan_Admin: string;
  Updated_At: string;
  Updated_By: string;
  Riwayat_Perubahan: TracingHistoryEntry[];
}

export interface DatabaseState {
  settings: AppSettings;
  usersSatpen: UserSatpen[];
  timDigitalisasi: TimDigitalisasi[];
  kontenMpi: KontenMPI[];
  kontenPembelajaran: KontenPembelajaran[];
  dataSop: DataSOP[];
  dataBantuan: DataBantuanItem[];
  tracingBantuan: TracingBarangBantuan[];
}

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

export const JENIS_MPI_OPTIONS = [
  'Canva Interaktif',
  'Genially',
  'Articulate Storyline',
  'HTML5 Interaktif',
  'IFP Interaktif',
  'Wordwall',
  'Quizizz Interaktif',
  'Scratch / Simulasi',
  'Lainnya',
] as const;

export const JENIS_KONTEN_OPTIONS = [
  'Video Pembelajaran',
  'Modul Ajar',
  'LKPD Digital',
  'Bahan Tayang IFP',
  'Gim Edukasi',
  'Buku Cerita Digital',
  'Audio / Podcast Belajar',
  'Lainnya',
] as const;

export const KATEGORI_SOP_OPTIONS = [
  'Penggunaan & Perawatan PID / IFP',
  'Peminjaman & Pengelolaan Laptop',
  'Penyimpanan & Backup Hardisk Eksternal',
  'Keamanan Aset & Jaringan Sekolah',
  'Pemanfaatan LMS & Konten Digital',
  'Lainnya',
] as const;

export const SUMBER_BANTUAN_OPTIONS = [
  'APBD Kota Malang',
  'APBN / Kemendikdasmen',
  'DAK Fisik Pendidikan',
  'BOS / BOSP Reguler',
  'CSR / Hibah Mitra',
  'Swadaya Sekolah',
  'Lainnya',
] as const;
