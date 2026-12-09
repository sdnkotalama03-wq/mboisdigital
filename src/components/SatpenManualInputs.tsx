import { FormEvent, useMemo, useState } from 'react';
import {
  ExternalLink,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Laptop,
  Monitor,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  DataBantuanItem,
  DataSOP,
  KATEGORI_SOP_OPTIONS,
  KategoriBantuan,
  SUMBER_BANTUAN_OPTIONS,
  UserSatpen,
} from '../types/mbois';
import { exportRowsToExcel } from '../utils/excelHelper';
import { sanitizeExternalUrl } from '../utils/youtubeHelper';

export type ManualInputTab = 'sop' | 'pid' | 'laptop' | 'hardisk' | 'bantuan_lainnya';

export type SopPayload = Omit<
  DataSOP,
  'ID' | 'Timestamp' | 'NPSN' | 'Nama_Sekolah' | 'Jenjang' | 'Status_Sekolah' | 'Kecamatan'
>;

export type BantuanPayload = Omit<
  DataBantuanItem,
  'ID' | 'Timestamp' | 'NPSN' | 'Nama_Sekolah' | 'Jenjang' | 'Status_Sekolah' | 'Kecamatan'
>;

interface SatpenManualInputsProps {
  activeTab: ManualInputTab;
  currentSatpen: UserSatpen;
  schoolSop: DataSOP[];
  schoolBantuan: DataBantuanItem[];
  isSubmitting: boolean;
  onSaveSop: (data: SopPayload, editId?: string) => Promise<boolean>;
  onDeleteSop: (id: string) => Promise<void>;
  onSaveBantuan: (data: BantuanPayload, editId?: string) => Promise<boolean>;
  onDeleteBantuan: (id: string) => Promise<void>;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, message?: string) => void;
}

const BANTUAN_TAB_CONFIG: Record<
  Exclude<ManualInputTab, 'sop'>,
  {
    kategori: KategoriBantuan;
    title: string;
    subtitle: string;
    namaLabel: string;
    namaPlaceholder: string;
    merekPlaceholder: string;
    seriPlaceholder: string;
    spesifikasiLabel: string;
    spesifikasiPlaceholder: string;
    lokasiPlaceholder: string;
    icon: typeof Monitor;
  }
> = {
  pid: {
    kategori: 'PID',
    title: 'Input Manual Data PID (Papan Interaktif Digital / IFP)',
    subtitle:
      'Catat unit Papan Interaktif Digital / Interactive Flat Panel yang diterima atau dimiliki sekolah. Data otomatis terhubung ke modul Tracing Admin Dinas.',
    namaLabel: 'Nama / Jenis PID *',
    namaPlaceholder: 'Contoh: Interactive Flat Panel (PID) 75 Inch',
    merekPlaceholder: 'Contoh: Hisense 75WR6CE / ViewSonic / BenQ',
    seriPlaceholder: 'Contoh: PID-MLG-75-00312',
    spesifikasiLabel: 'Ukuran Layar & Spesifikasi PID',
    spesifikasiPlaceholder: 'Contoh: 75 Inch 4K UHD, Android 13 + OPS Windows, Standing Bracket',
    lokasiPlaceholder: 'Contoh: Ruang Kelas 5A / Aula',
    icon: Monitor,
  },
  laptop: {
    kategori: 'Laptop',
    title: 'Input Manual Data Laptop',
    subtitle:
      'Catat perangkat laptop pembelajaran, laptop guru, maupun laptop Chromebook/operator sekolah secara manual.',
    namaLabel: 'Nama / Peruntukan Laptop *',
    namaPlaceholder: 'Contoh: Laptop Pembelajaran Guru / Chromebook Siswa',
    merekPlaceholder: 'Contoh: Axioo MyBook Pro K5 / Acer Chromebook',
    seriPlaceholder: 'Contoh: LPT-MLG-26-0148',
    spesifikasiLabel: 'Spesifikasi (Prosesor, RAM, Penyimpanan)',
    spesifikasiPlaceholder: 'Contoh: Intel Core i5, RAM 8GB, SSD 512GB, 14 Inch',
    lokasiPlaceholder: 'Contoh: Ruang Guru / Lab Komputer',
    icon: Laptop,
  },
  hardisk: {
    kategori: 'Hardisk Eksternal',
    title: 'Input Manual Data Hardisk Eksternal',
    subtitle:
      'Catat media penyimpanan hardisk eksternal untuk arsip konten digital, backup MPI, dan dokumentasi sekolah.',
    namaLabel: 'Nama / Kegunaan Hardisk *',
    namaPlaceholder: 'Contoh: Hardisk Eksternal Arsip Konten Digital',
    merekPlaceholder: 'Contoh: WD My Passport / Seagate One Touch',
    seriPlaceholder: 'Contoh: HDD-MLG-2TB-0089',
    spesifikasiLabel: 'Kapasitas & Antarmuka (USB / SSD / HDD)',
    spesifikasiPlaceholder: 'Contoh: Kapasitas 2 TB, USB 3.2 Gen 1, Enkripsi',
    lokasiPlaceholder: 'Contoh: Ruang Tim Digitalisasi / Lemari Arsip',
    icon: HardDrive,
  },
  bantuan_lainnya: {
    kategori: 'Bantuan Lainnya',
    title: 'Input Manual Data Bantuan Lainnya',
    subtitle:
      'Catat bantuan sarana digitalisasi lainnya seperti proyektor, access point Wi-Fi, kamera, speaker, tablet, atau perangkat pendukung kelas.',
    namaLabel: 'Nama Barang Bantuan *',
    namaPlaceholder: 'Contoh: Access Point Wi-Fi 6 / Proyektor LCD / Tablet Edukasi',
    merekPlaceholder: 'Contoh: TP-Link EAP650 / Epson EB-X500',
    seriPlaceholder: 'Contoh: BNT-MLG-2026-0024',
    spesifikasiLabel: 'Spesifikasi / Deskripsi Teknis',
    spesifikasiPlaceholder: 'Contoh: Dual-Band AX3000 Wi-Fi 6 + Speaker Portable 40W',
    lokasiPlaceholder: 'Contoh: Ruang Kelas / Perpustakaan / Aula',
    icon: Package,
  },
};

export function SatpenManualInputs({
  activeTab,
  currentSatpen,
  schoolSop,
  schoolBantuan,
  isSubmitting,
  onSaveSop,
  onDeleteSop,
  onSaveBantuan,
  onDeleteBantuan,
  onNotify,
}: SatpenManualInputsProps) {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // SOP Form State
  const [editSopId, setEditSopId] = useState<string | null>(null);
  const [nomorSop, setNomorSop] = useState('');
  const [judulSop, setJudulSop] = useState('');
  const [kategoriSop, setKategoriSop] = useState<string>(KATEGORI_SOP_OPTIONS[0]);
  const [tanggalBerlaku, setTanggalBerlaku] = useState('');
  const [linkSop, setLinkSop] = useState('');
  const [ketSop, setKetSop] = useState('');

  // Bantuan Form State (shared across PID, Laptop, Hardisk Eksternal, Bantuan Lainnya)
  const [editBantuanId, setEditBantuanId] = useState<string | null>(null);
  const [namaBarang, setNamaBarang] = useState('');
  const [merekTipe, setMerekTipe] = useState('');
  const [nomorSeri, setNomorSeri] = useState('');
  const [spesifikasi, setSpesifikasi] = useState('');
  const [sumberBantuan, setSumberBantuan] = useState<string>(SUMBER_BANTUAN_OPTIONS[0]);
  const [tahunPerolehan, setTahunPerolehan] = useState('2026');
  const [jumlahUnit, setJumlahUnit] = useState('1');
  const [lokasiRuangan, setLokasiRuangan] = useState('');
  const [keterangan, setKeterangan] = useState('');

  const resetSopForm = () => {
    setEditSopId(null);
    setNomorSop('');
    setJudulSop('');
    setKategoriSop(KATEGORI_SOP_OPTIONS[0]);
    setTanggalBerlaku('');
    setLinkSop('');
    setKetSop('');
  };

  const resetBantuanForm = () => {
    setEditBantuanId(null);
    setNamaBarang('');
    setMerekTipe('');
    setNomorSeri('');
    setSpesifikasi('');
    setSumberBantuan(SUMBER_BANTUAN_OPTIONS[0]);
    setTahunPerolehan('2026');
    setJumlahUnit('1');
    setLokasiRuangan('');
    setKeterangan('');
  };

  const handleEditSop = (item: DataSOP) => {
    setEditSopId(item.ID);
    setNomorSop(item.Nomor_SOP);
    setJudulSop(item.Judul_SOP);
    setKategoriSop(item.Kategori_SOP || KATEGORI_SOP_OPTIONS[0]);
    setTanggalBerlaku(item.Tanggal_Berlaku);
    setLinkSop(item.Link_Dokumen);
    setKetSop(item.Keterangan);
  };

  const handleEditBantuan = (item: DataBantuanItem) => {
    setEditBantuanId(item.ID);
    setNamaBarang(item.Nama_Barang);
    setMerekTipe(item.Merek_Tipe);
    setNomorSeri(item.Nomor_Seri);
    setSpesifikasi(item.Spesifikasi);
    setSumberBantuan(item.Sumber_Bantuan || SUMBER_BANTUAN_OPTIONS[0]);
    setTahunPerolehan(item.Tahun_Perolehan || '2026');
    setJumlahUnit(String(item.Jumlah_Unit || 1));
    setLokasiRuangan(item.Lokasi_Ruangan);
    setKeterangan(item.Keterangan);
  };

  const filteredSop = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return schoolSop;
    return schoolSop.filter((s) =>
      `${s.Nomor_SOP} ${s.Judul_SOP} ${s.Kategori_SOP} ${s.Keterangan}`.toLowerCase().includes(q)
    );
  }, [schoolSop, search]);

  const currentBantuanConfig =
    activeTab !== 'sop' ? BANTUAN_TAB_CONFIG[activeTab] : null;

  const filteredBantuan = useMemo(() => {
    if (!currentBantuanConfig) return [];
    const byCategory = schoolBantuan.filter(
      (b) => b.Kategori === currentBantuanConfig.kategori
    );
    const q = search.trim().toLowerCase();
    if (!q) return byCategory;
    return byCategory.filter((b) =>
      `${b.Nama_Barang} ${b.Merek_Tipe} ${b.Nomor_Seri} ${b.Spesifikasi} ${b.Sumber_Bantuan} ${b.Lokasi_Ruangan}`
        .toLowerCase()
        .includes(q)
    );
  }, [schoolBantuan, currentBantuanConfig, search]);

  const handleSopSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nomorSop.trim() || !judulSop.trim()) {
      onNotify('warning', 'Lengkapi data wajib SOP', 'Nomor SOP dan Judul SOP wajib diisi.');
      return;
    }
    const cleanLink = linkSop.trim() ? sanitizeExternalUrl(linkSop.trim()) : '';
    const ok = await onSaveSop(
      {
        Nomor_SOP: nomorSop.trim(),
        Judul_SOP: judulSop.trim(),
        Kategori_SOP: kategoriSop,
        Tanggal_Berlaku: tanggalBerlaku.trim() || '-',
        Link_Dokumen: cleanLink === '#' ? '' : cleanLink,
        Keterangan: ketSop.trim(),
      },
      editSopId || undefined
    );
    if (ok) resetSopForm();
  };

  const handleBantuanSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentBantuanConfig) return;
    if (!namaBarang.trim() || !merekTipe.trim()) {
      onNotify(
        'warning',
        `Lengkapi data wajib ${currentBantuanConfig.kategori}`,
        'Nama Barang dan Merek/Tipe wajib diisi.'
      );
      return;
    }
    const parsedUnits = Math.max(1, parseInt(jumlahUnit, 10) || 1);
    const ok = await onSaveBantuan(
      {
        Kategori: currentBantuanConfig.kategori,
        Nama_Barang: namaBarang.trim(),
        Merek_Tipe: merekTipe.trim(),
        Nomor_Seri: nomorSeri.trim() || '-',
        Spesifikasi: spesifikasi.trim() || '-',
        Sumber_Bantuan: sumberBantuan,
        Tahun_Perolehan: tahunPerolehan.trim() || '2026',
        Jumlah_Unit: parsedUnits,
        Lokasi_Ruangan: lokasiRuangan.trim() || '-',
        Keterangan: keterangan.trim(),
      },
      editBantuanId || undefined
    );
    if (ok) resetBantuanForm();
  };

  // RENDER TAB: DATA SOP
  if (activeTab === 'sop') {
    return (
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <form
          onSubmit={handleSopSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-700" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  {editSopId ? 'Edit Data SOP' : 'Input Manual Data SOP'}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Catat dokumen Standar Operasional Prosedur (SOP) pemanfaatan perangkat & digitalisasi
                di {currentSatpen.Nama_Sekolah}.
              </p>
            </div>
            {editSopId && (
              <button
                type="button"
                onClick={resetSopForm}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 shrink-0"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div className="mt-5 space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nomor / Kode SOP *
                </label>
                <input
                  type="text"
                  required
                  value={nomorSop}
                  onChange={(e) => setNomorSop(e.target.value)}
                  placeholder="SOP/SEKOLAH/001/2026"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 placeholder:font-sans focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal Berlaku
                </label>
                <input
                  type="date"
                  value={tanggalBerlaku}
                  onChange={(e) => setTanggalBerlaku(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Judul SOP *
              </label>
              <input
                type="text"
                required
                value={judulSop}
                onChange={(e) => setJudulSop(e.target.value)}
                placeholder="Contoh: SOP Penggunaan & Perawatan PID / IFP"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kategori SOP *
              </label>
              <select
                value={kategoriSop}
                onChange={(e) => setKategoriSop(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                {KATEGORI_SOP_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Link Dokumen SOP (Google Drive / PDF — Opsional)
              </label>
              <input
                type="text"
                value={linkSop}
                onChange={(e) => setLinkSop(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Keterangan / Ringkasan Prosedur
              </label>
              <textarea
                rows={3}
                value={ketSop}
                onChange={(e) => setKetSop(e.target.value)}
                placeholder="Uraikan ruang lingkup atau penanggung jawab SOP..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>
                {isSubmitting
                  ? 'Menyimpan...'
                  : editSopId
                    ? 'Perbarui Data SOP'
                    : 'Simpan Data SOP'}
              </span>
            </button>
          </div>
        </form>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Daftar Data SOP ({filteredSop.length})
              </h3>
              <p className="text-xs text-slate-500">
                {currentSatpen.Jenjang} · {currentSatpen.Status_Sekolah} · Kec.{' '}
                {currentSatpen.Kecamatan}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari SOP..."
                  className="w-40 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              {filteredSop.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    exportRowsToExcel(
                      filteredSop.map((s) => ({ ...s })),
                      `Data_SOP_${currentSatpen.NPSN}.xlsx`,
                      'Data_SOP'
                    );
                    onNotify('success', 'Data SOP diekspor ke Excel');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Excel</span>
                </button>
              )}
            </div>
          </div>

          {filteredSop.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-slate-500">
              Belum ada Data SOP yang dicatat. Gunakan formulir di samping untuk menambahkan SOP
              secara manual.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredSop.map((item) => (
                <div key={item.ID} className="flex items-start justify-between gap-4 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">
                        {item.Nomor_SOP}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-medium text-blue-700">{item.Kategori_SOP}</span>
                    </p>
                    <h4 className="mt-1 text-sm font-semibold text-slate-900">{item.Judul_SOP}</h4>
                    {item.Keterangan && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {item.Keterangan}
                      </p>
                    )}
                    <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                      Berlaku: {item.Tanggal_Berlaku} · Diinput: {item.Timestamp.slice(0, 10)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {item.Link_Dokumen && (
                      <a
                        href={sanitizeExternalUrl(item.Link_Dokumen)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <span>Dokumen</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEditSop(item)}
                      aria-label={`Edit ${item.Judul_SOP}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {confirmDeleteId === item.ID ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteSop(item.ID);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded bg-red-600 px-2 py-1 text-xs font-semibold text-white"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-600"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.ID)}
                        aria-label={`Hapus ${item.Judul_SOP}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // RENDER TABS: PID, DATA LAPTOP, DATA HARDISK EKSTERNAL, BANTUAN LAINNYA
  if (!currentBantuanConfig) return null;
  const Icon = currentBantuanConfig.icon;
  const totalUnits = filteredBantuan.reduce((sum, b) => sum + (b.Jumlah_Unit || 1), 0);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <form
        onSubmit={handleBantuanSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4 text-blue-700" />
              <h2 className="font-display text-base font-bold text-slate-900">
                {editBantuanId
                  ? `Edit Data ${currentBantuanConfig.kategori}`
                  : currentBantuanConfig.title}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">{currentBantuanConfig.subtitle}</p>
          </div>
          {editBantuanId && (
            <button
              type="button"
              onClick={resetBantuanForm}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 shrink-0"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {currentBantuanConfig.namaLabel}
            </label>
            <input
              type="text"
              required
              value={namaBarang}
              onChange={(e) => setNamaBarang(e.target.value)}
              placeholder={currentBantuanConfig.namaPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Merek & Tipe *
              </label>
              <input
                type="text"
                required
                value={merekTipe}
                onChange={(e) => setMerekTipe(e.target.value)}
                placeholder={currentBantuanConfig.merekPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nomor Seri / Kode Barang
              </label>
              <input
                type="text"
                value={nomorSeri}
                onChange={(e) => setNomorSeri(e.target.value)}
                placeholder={currentBantuanConfig.seriPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 placeholder:font-sans focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {currentBantuanConfig.spesifikasiLabel}
            </label>
            <input
              type="text"
              value={spesifikasi}
              onChange={(e) => setSpesifikasi(e.target.value)}
              placeholder={currentBantuanConfig.spesifikasiPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Jumlah Unit *
              </label>
              <input
                type="number"
                min={1}
                required
                value={jumlahUnit}
                onChange={(e) => setJumlahUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tahun Perolehan
              </label>
              <input
                type="text"
                value={tahunPerolehan}
                onChange={(e) => setTahunPerolehan(e.target.value)}
                placeholder="2026"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Sumber Bantuan
              </label>
              <select
                value={sumberBantuan}
                onChange={(e) => setSumberBantuan(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                {SUMBER_BANTUAN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Lokasi Penempatan / Ruangan
            </label>
            <input
              type="text"
              value={lokasiRuangan}
              onChange={(e) => setLokasiRuangan(e.target.value)}
              placeholder={currentBantuanConfig.lokasiPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Keterangan Tambahan
            </label>
            <textarea
              rows={2}
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Catatan kelengkapan aksesoris atau pemanfaatan..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>
              {isSubmitting
                ? 'Menyimpan...'
                : editBantuanId
                  ? `Perbarui Data ${currentBantuanConfig.kategori}`
                  : `Simpan Data ${currentBantuanConfig.kategori}`}
            </span>
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Daftar {currentBantuanConfig.kategori} ({filteredBantuan.length} entri ·{' '}
              <span className="tabular-nums">{totalUnits}</span> unit)
            </h3>
            <p className="text-xs text-slate-500">
              Verifikasi kondisi & perubahan status aset dikelola eksklusif oleh Admin Dinas.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari barang / seri..."
                className="w-40 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            {filteredBantuan.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  exportRowsToExcel(
                    filteredBantuan.map((b) => ({ ...b })),
                    `Data_${currentBantuanConfig.kategori.replace(/\s+/g, '_')}_${currentSatpen.NPSN}.xlsx`,
                    'Data_Bantuan'
                  );
                  onNotify('success', `Data ${currentBantuanConfig.kategori} diekspor ke Excel`);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                <span>Excel</span>
              </button>
            )}
          </div>
        </div>

        {filteredBantuan.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">
            Belum ada data {currentBantuanConfig.kategori} yang diinputkan oleh sekolah Anda.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredBantuan.map((item) => (
              <div key={item.ID} className="flex items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      {item.Nomor_Seri}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-semibold text-blue-700 tabular-nums">
                      {item.Jumlah_Unit} unit
                    </span>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span>
                      {item.Sumber_Bantuan} ({item.Tahun_Perolehan})
                    </span>
                  </p>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900">
                    {item.Nama_Barang}{' '}
                    <span className="font-normal text-slate-600">— {item.Merek_Tipe}</span>
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Spesifikasi: {item.Spesifikasi} · Lokasi: {item.Lokasi_Ruangan}
                  </p>
                  {item.Keterangan && (
                    <p className="mt-0.5 text-xs text-slate-500">{item.Keterangan}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEditBantuan(item)}
                    aria-label={`Edit ${item.Nama_Barang}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {confirmDeleteId === item.ID ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteBantuan(item.ID);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded bg-red-600 px-2 py-1 text-xs font-semibold text-white"
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-600"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.ID)}
                      aria-label={`Hapus ${item.Nama_Barang}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
