import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowRight,
  ClipboardCheck,
  FileSpreadsheet,
  History,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  JENJANG_OPTIONS,
  Jenjang,
  KATEGORI_BANTUAN_OPTIONS,
  KECAMATAN_OPTIONS,
  KONDISI_BARANG_OPTIONS,
  KategoriBantuan,
  KondisiBarang,
  STATUS_BARANG_OPTIONS,
  STATUS_SEKOLAH_OPTIONS,
  StatusBarang,
  StatusSekolah,
  TracingBarangBantuan,
  UserSatpen,
} from '../types/mbois';
import { exportRowsToExcel } from '../utils/excelHelper';

export interface NewTracingPayload {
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
}

interface AdminTracingBantuanProps {
  isAdminLoggedIn: boolean;
  tracingItems: TracingBarangBantuan[];
  usersSatpen: UserSatpen[];
  isSubmitting: boolean;
  onAddTracing: (payload: NewTracingPayload) => Promise<boolean>;
  onUpdateTracingStatus: (
    id: string,
    kondisiBaru: KondisiBarang,
    statusBaru: StatusBarang,
    catatan: string
  ) => Promise<boolean>;
  onDeleteTracing: (id: string) => Promise<void>;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, message?: string) => void;
}

function getKondisiColorClass(kondisi: KondisiBarang): string {
  switch (kondisi) {
    case 'Baik':
      return 'text-emerald-700 font-semibold';
    case 'Rusak Ringan':
    case 'Perlu Perbaikan':
      return 'text-amber-700 font-semibold';
    case 'Rusak Berat':
    case 'Hilang / Tidak Ditemukan':
      return 'text-red-700 font-semibold';
    default:
      return 'text-slate-700 font-semibold';
  }
}

function getStatusColorClass(status: StatusBarang): string {
  switch (status) {
    case 'Aktif Digunakan':
      return 'text-emerald-700 font-semibold';
    case 'Diterima Sekolah':
      return 'text-blue-700 font-semibold';
    case 'Dalam Perbaikan':
    case 'Mutasi / Dipindahtangankan':
      return 'text-amber-700 font-semibold';
    case 'Non-Aktif / Rusak':
    case 'Dihapuskan':
      return 'text-red-700 font-semibold';
    default:
      return 'text-slate-700 font-semibold';
  }
}

export function AdminTracingBantuan({
  isAdminLoggedIn,
  tracingItems,
  usersSatpen,
  isSubmitting,
  onAddTracing,
  onUpdateTracingStatus,
  onDeleteTracing,
  onNotify,
}: AdminTracingBantuanProps) {
  // Filters
  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState<'ALL' | KategoriBantuan>('ALL');
  const [jenjangFilter, setJenjangFilter] = useState<'ALL' | Jenjang>('ALL');
  const [kondisiFilter, setKondisiFilter] = useState<'ALL' | KondisiBarang>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StatusBarang>('ALL');

  // Modals
  const [showAddForm, setShowAddForm] = useState(false);
  const [updatingItem, setUpdatingItem] = useState<TracingBarangBantuan | null>(null);
  const [nextKondisi, setNextKondisi] = useState<KondisiBarang>('Baik');
  const [nextStatus, setNextStatus] = useState<StatusBarang>('Aktif Digunakan');
  const [nextCatatan, setNextCatatan] = useState('');
  const [historyItem, setHistoryItem] = useState<TracingBarangBantuan | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add manual tracing form state
  const [kodeInv, setKodeInv] = useState('');
  const [kategori, setKategori] = useState<KategoriBantuan>('PID');
  const [namaBarang, setNamaBarang] = useState('');
  const [merekTipe, setMerekTipe] = useState('');
  const [nomorSeri, setNomorSeri] = useState('');
  const [jumlahUnit, setJumlahUnit] = useState('1');
  const [selectedNpsn, setSelectedNpsn] = useState('');
  const [namaSekolah, setNamaSekolah] = useState('');
  const [jenjang, setJenjang] = useState<Jenjang>('SD');
  const [statusSekolah, setStatusSekolah] = useState<StatusSekolah>('Negeri');
  const [kecamatan, setKecamatan] = useState<string>(KECAMATAN_OPTIONS[0]);
  const [tahunBantuan, setTahunBantuan] = useState('2026');
  const [kondisiAwal, setKondisiAwal] = useState<KondisiBarang>('Baik');
  const [statusAwal, setStatusAwal] = useState<StatusBarang>('Diterima Sekolah');
  const [catatanAwal, setCatatanAwal] = useState('');

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...tracingItems].reverse().filter((item) => {
      if (kategoriFilter !== 'ALL' && item.Kategori !== kategoriFilter) return false;
      if (jenjangFilter !== 'ALL' && item.Jenjang !== jenjangFilter) return false;
      if (kondisiFilter !== 'ALL' && item.Kondisi_Barang !== kondisiFilter) return false;
      if (statusFilter !== 'ALL' && item.Status_Barang !== statusFilter) return false;
      if (!q) return true;
      return `${item.Kode_Inventaris} ${item.Nama_Barang} ${item.Merek_Tipe} ${item.Nomor_Seri} ${item.Nama_Sekolah} ${item.NPSN} ${item.Kecamatan}`
        .toLowerCase()
        .includes(q);
    });
  }, [tracingItems, search, kategoriFilter, jenjangFilter, kondisiFilter, statusFilter]);

  const stats = useMemo(() => {
    const totalUnit = tracingItems.reduce((sum, i) => sum + (i.Jumlah_Unit || 1), 0);
    const baik = tracingItems.filter((i) => i.Kondisi_Barang === 'Baik').length;
    const bermasalah = tracingItems.filter((i) => i.Kondisi_Barang !== 'Baik').length;
    const perbaikanMutasi = tracingItems.filter(
      (i) =>
        i.Status_Barang === 'Dalam Perbaikan' ||
        i.Status_Barang === 'Mutasi / Dipindahtangankan'
    ).length;
    return { total: tracingItems.length, totalUnit, baik, bermasalah, perbaikanMutasi };
  }, [tracingItems]);

  // Strict admin-only safeguard
  if (!isAdminLoggedIn) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <Lock className="mx-auto h-6 w-6 text-red-700" />
        <p className="mt-2 font-display text-sm font-bold text-red-900">
          Akses Terbatas Khusus Admin
        </p>
        <p className="mt-1 text-xs text-red-700">
          Menu Tracing Barang Bantuan hanya dapat diakses dan diubah oleh Admin Dinas Pendidikan.
        </p>
      </div>
    );
  }

  const handleSelectSatpenPreset = (npsn: string) => {
    setSelectedNpsn(npsn);
    const matched = usersSatpen.find((u) => u.NPSN === npsn);
    if (matched) {
      setNamaSekolah(matched.Nama_Sekolah);
      setJenjang(matched.Jenjang);
      setStatusSekolah(matched.Status_Sekolah);
      setKecamatan(matched.Kecamatan || KECAMATAN_OPTIONS[0]);
    }
  };

  const resetAddForm = () => {
    setKodeInv('');
    setKategori('PID');
    setNamaBarang('');
    setMerekTipe('');
    setNomorSeri('');
    setJumlahUnit('1');
    setSelectedNpsn('');
    setNamaSekolah('');
    setJenjang('SD');
    setStatusSekolah('Negeri');
    setKecamatan(KECAMATAN_OPTIONS[0]);
    setTahunBantuan('2026');
    setKondisiAwal('Baik');
    setStatusAwal('Diterima Sekolah');
    setCatatanAwal('');
  };

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!namaBarang.trim() || !namaSekolah.trim()) {
      onNotify(
        'warning',
        'Lengkapi data barang bantuan',
        'Nama Barang dan Nama Sekolah penerima wajib diisi.'
      );
      return;
    }
    const ok = await onAddTracing({
      Kode_Inventaris:
        kodeInv.trim() || `INV-DISDIK-${Date.now().toString().slice(-5)}`,
      Kategori: kategori,
      Nama_Barang: namaBarang.trim(),
      Merek_Tipe: merekTipe.trim() || '-',
      Nomor_Seri: nomorSeri.trim() || '-',
      Jumlah_Unit: Math.max(1, parseInt(jumlahUnit, 10) || 1),
      NPSN: selectedNpsn.trim() || '-',
      Nama_Sekolah: namaSekolah.trim(),
      Jenjang: jenjang,
      Status_Sekolah: statusSekolah,
      Kecamatan: kecamatan,
      Tahun_Bantuan: tahunBantuan.trim() || '2026',
      Kondisi_Barang: kondisiAwal,
      Status_Barang: statusAwal,
      Catatan_Admin: catatanAwal.trim() || 'Pencatatan awal oleh Admin Dinas.',
    });
    if (ok) {
      resetAddForm();
      setShowAddForm(false);
    }
  };

  const openUpdateModal = (item: TracingBarangBantuan) => {
    setUpdatingItem(item);
    setNextKondisi(item.Kondisi_Barang);
    setNextStatus(item.Status_Barang);
    setNextCatatan('');
  };

  const handleUpdateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!updatingItem) return;
    if (!nextCatatan.trim()) {
      onNotify(
        'warning',
        'Catatan perubahan wajib diisi',
        'Tuliskan keterangan verifikasi kondisi atau alasan perubahan status barang.'
      );
      return;
    }
    const ok = await onUpdateTracingStatus(
      updatingItem.ID,
      nextKondisi,
      nextStatus,
      nextCatatan.trim()
    );
    if (ok) {
      setUpdatingItem(null);
      setNextCatatan('');
    }
  };

  const hasActiveFilter =
    search !== '' ||
    kategoriFilter !== 'ALL' ||
    jenjangFilter !== 'ALL' ||
    kondisiFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setKategoriFilter('ALL');
    setJenjangFilter('ALL');
    setKondisiFilter('ALL');
    setStatusFilter('ALL');
  };

  const handleExport = () => {
    if (filteredItems.length === 0) {
      onNotify('warning', 'Tidak ada data tracing untuk diekspor');
      return;
    }
    exportRowsToExcel(
      filteredItems.map((item, idx) => ({
        No: idx + 1,
        Kode_Inventaris: item.Kode_Inventaris,
        Kategori: item.Kategori,
        Nama_Barang: item.Nama_Barang,
        Merek_Tipe: item.Merek_Tipe,
        Nomor_Seri: item.Nomor_Seri,
        Jumlah_Unit: item.Jumlah_Unit,
        NPSN: item.NPSN,
        Nama_Sekolah: item.Nama_Sekolah,
        Jenjang: item.Jenjang,
        Status_Sekolah: item.Status_Sekolah,
        Kecamatan: item.Kecamatan,
        Tahun_Bantuan: item.Tahun_Bantuan,
        Kondisi_Barang: item.Kondisi_Barang,
        Status_Barang: item.Status_Barang,
        Catatan_Admin: item.Catatan_Admin,
        Updated_At: item.Updated_At,
        Updated_By: item.Updated_By,
        Jumlah_Perubahan: item.Riwayat_Perubahan.length,
      })),
      'Tracing_Barang_Bantuan_Disdikbud_Malang.xlsx',
      'Tracing_Bantuan'
    );
    onNotify('success', 'Laporan Tracing diekspor ke Excel');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
            <Lock className="h-3.5 w-3.5" />
            <span>Akses Eksklusif Admin Dinas Pendidikan</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
            Tracing Barang Bantuan (Kondisi & Perubahan Status)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Pantau kondisi fisik dan catat riwayat perubahan status seluruh barang bantuan (PID,
            Laptop, Hardisk Eksternal, dan Bantuan Lainnya). Hanya Admin yang dapat mengakses dan
            mengubah data ini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span>Ekspor Excel</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showAddForm ? 'Tutup Form' : 'Tambah Data Tracing'}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Entri Terlacak</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stats.total}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            Total {stats.totalUnit} unit barang
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Kondisi Baik</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {stats.baik}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Siap / layak operasional</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Perlu Perhatian / Rusak</p>
          <p className="mt-1 font-display text-2xl font-bold text-red-700 tabular-nums">
            {stats.bermasalah}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Rusak ringan, berat, atau hilang</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Perbaikan / Mutasi</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {stats.perbaikanMutasi}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Status sedang ditindaklanjuti</p>
        </div>
      </div>

      {/* Manual Add Tracing Form (Collapsible) */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-xl border border-blue-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">
              Registrasi Manual Barang Bantuan ke Tracing
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Tutup form"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Pilih Sekolah Terdaftar (Opsional)
              </label>
              <select
                value={selectedNpsn}
                onChange={(e) => handleSelectSatpenPreset(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                <option value="">-- Isi manual / pilih Satpen --</option>
                {usersSatpen.map((u) => (
                  <option key={u.NPSN} value={u.NPSN}>
                    {u.Jenjang} · {u.Nama_Sekolah} ({u.NPSN})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Sekolah Penerima *
              </label>
              <input
                type="text"
                required
                value={namaSekolah}
                onChange={(e) => setNamaSekolah(e.target.value)}
                placeholder="Nama Satuan Pendidikan"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Jenjang *</label>
              <select
                value={jenjang}
                onChange={(e) => setJenjang(e.target.value as Jenjang)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                {JENJANG_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={statusSekolah}
                  onChange={(e) => setStatusSekolah(e.target.value as StatusSekolah)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                >
                  {STATUS_SEKOLAH_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Kecamatan</label>
                <select
                  value={kecamatan}
                  onChange={(e) => setKecamatan(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                >
                  {KECAMATAN_OPTIONS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kode Inventaris
              </label>
              <input
                type="text"
                value={kodeInv}
                onChange={(e) => setKodeInv(e.target.value)}
                placeholder="INV-DISDIK-2026-xxx"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 placeholder:font-sans focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Kategori *</label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value as KategoriBantuan)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                {KATEGORI_BANTUAN_OPTIONS.map((kat) => (
                  <option key={kat} value={kat}>
                    {kat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Barang Bantuan *
              </label>
              <input
                type="text"
                required
                value={namaBarang}
                onChange={(e) => setNamaBarang(e.target.value)}
                placeholder="Contoh: PID 75 Inch / Laptop Guru"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Merek / Tipe & Nomor Seri
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={merekTipe}
                  onChange={(e) => setMerekTipe(e.target.value)}
                  placeholder="Merek/Tipe"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={nomorSeri}
                  onChange={(e) => setNomorSeri(e.target.value)}
                  placeholder="No. Seri"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 placeholder:font-sans focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Jumlah</label>
                <input
                  type="number"
                  min={1}
                  value={jumlahUnit}
                  onChange={(e) => setJumlahUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Tahun</label>
                <input
                  type="text"
                  value={tahunBantuan}
                  onChange={(e) => setTahunBantuan(e.target.value)}
                  placeholder="2026"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kondisi Barang *
              </label>
              <select
                value={kondisiAwal}
                onChange={(e) => setKondisiAwal(e.target.value as KondisiBarang)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                {KONDISI_BARANG_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Status Barang *
              </label>
              <select
                value={statusAwal}
                onChange={(e) => setStatusAwal(e.target.value as StatusBarang)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                {STATUS_BARANG_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Catatan Admin
              </label>
              <input
                type="text"
                value={catatanAwal}
                onChange={(e) => setCatatanAwal(e.target.value)}
                placeholder="Catatan verifikasi awal..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isSubmitting ? 'Menyimpan...' : 'Simpan ke Tracing'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter & Table Container */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4 space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode, barang, nomor seri, sekolah..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value as 'ALL' | KategoriBantuan)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="ALL">Semua Kategori</option>
              {KATEGORI_BANTUAN_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <select
              value={jenjangFilter}
              onChange={(e) => setJenjangFilter(e.target.value as 'ALL' | Jenjang)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="ALL">Semua Jenjang</option>
              {JENJANG_OPTIONS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
            <select
              value={kondisiFilter}
              onChange={(e) => setKondisiFilter(e.target.value as 'ALL' | KondisiBarang)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="ALL">Semua Kondisi</option>
              {KONDISI_BARANG_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | StatusBarang)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="ALL">Semua Status</option>
              {STATUS_BARANG_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          {hasActiveFilter && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Menampilkan <strong className="text-slate-900 tabular-nums">{filteredItems.length}</strong>{' '}
                dari {tracingItems.length} barang bantuan
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Filter</span>
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-4 py-3">Kode & Barang Bantuan</th>
                <th className="px-4 py-3">Satuan Pendidikan</th>
                <th className="px-4 py-3">Kondisi Barang</th>
                <th className="px-4 py-3">Status Barang</th>
                <th className="px-4 py-3">Pembaruan</th>
                <th className="px-4 py-3 text-right">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => (
                <tr key={item.ID} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 align-top">
                    <p className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                      {item.Kode_Inventaris} · {item.Kategori} · {item.Jumlah_Unit} unit
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-900">{item.Nama_Barang}</p>
                    <p className="text-slate-500">
                      {item.Merek_Tipe} · SN:{' '}
                      <span className="font-mono tabular-nums">{item.Nomor_Seri}</span>
                    </p>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <p className="font-semibold text-slate-900">{item.Nama_Sekolah}</p>
                    <p className="text-slate-500">
                      {item.Jenjang} · {item.Status_Sekolah} · Kec. {item.Kecamatan}
                    </p>
                    <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                      NPSN: {item.NPSN} · Thn {item.Tahun_Bantuan}
                    </p>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <p className={getKondisiColorClass(item.Kondisi_Barang)}>
                      {item.Kondisi_Barang}
                    </p>
                    {item.Catatan_Admin && (
                      <p className="mt-0.5 max-w-[200px] line-clamp-2 text-[11px] text-slate-500">
                        {item.Catatan_Admin}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <p className={getStatusColorClass(item.Status_Barang)}>{item.Status_Barang}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                      {item.Riwayat_Perubahan.length} catatan riwayat
                    </p>
                  </td>
                  <td className="px-4 py-3 align-top font-mono text-[11px] text-slate-600 tabular-nums">
                    <p>{item.Updated_At.slice(0, 16)}</p>
                    <p className="font-sans text-slate-400">oleh {item.Updated_By}</p>
                  </td>
                  <td className="px-4 py-3 align-top text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openUpdateModal(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        <span>Ubah Status</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistoryItem(item)}
                        title="Lihat riwayat perubahan"
                        aria-label={`Riwayat ${item.Nama_Barang}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        <History className="h-3.5 w-3.5" />
                        <span>Riwayat</span>
                      </button>
                      {confirmDeleteId === item.ID ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteTracing(item.ID);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded bg-red-600 px-2 py-1 font-semibold text-white"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-slate-200 px-2 py-1 text-slate-600"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.ID)}
                          aria-label={`Hapus ${item.Nama_Barang}`}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    Tidak ada data tracing barang bantuan yang sesuai filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Update Kondisi & Perubahan Status Barang */}
      {updatingItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleUpdateSubmit}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                  {updatingItem.Kode_Inventaris} · {updatingItem.Kategori}
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                  Perbarui Kondisi & Status Barang
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {updatingItem.Nama_Barang} — {updatingItem.Nama_Sekolah}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUpdatingItem(null)}
                aria-label="Tutup"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <p className="text-slate-500">Keadaan Saat Ini:</p>
              <p className="mt-1 text-slate-800">
                Kondisi:{' '}
                <span className={getKondisiColorClass(updatingItem.Kondisi_Barang)}>
                  {updatingItem.Kondisi_Barang}
                </span>
                <span className="mx-2 text-slate-300">|</span>
                Status:{' '}
                <span className={getStatusColorClass(updatingItem.Status_Barang)}>
                  {updatingItem.Status_Barang}
                </span>
              </p>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kondisi Barang Terbaru *
                </label>
                <select
                  value={nextKondisi}
                  onChange={(e) => setNextKondisi(e.target.value as KondisiBarang)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                >
                  {KONDISI_BARANG_OPTIONS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Perubahan Status Barang *
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as StatusBarang)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                >
                  {STATUS_BARANG_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan / Berita Acara Perubahan *
                </label>
                <textarea
                  rows={3}
                  required
                  value={nextCatatan}
                  onChange={(e) => setNextCatatan(e.target.value)}
                  placeholder="Contoh: Telah diperbaiki teknisi dan kembali digunakan di Ruang Kelas 5..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setUpdatingItem(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>{isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan Status'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Riwayat Perubahan Status & Kondisi */}
      {historyItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                  {historyItem.Kode_Inventaris} · SN: {historyItem.Nomor_Seri}
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                  Riwayat Perubahan Kondisi & Status
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {historyItem.Nama_Barang} — {historyItem.Nama_Sekolah} ({historyItem.Jenjang}{' '}
                  {historyItem.Status_Sekolah}, Kec. {historyItem.Kecamatan})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryItem(null)}
                aria-label="Tutup"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 max-h-96 space-y-3 overflow-y-auto pr-1">
              {historyItem.Riwayat_Perubahan.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Belum ada catatan riwayat perubahan.
                </p>
              ) : (
                [...historyItem.Riwayat_Perubahan].reverse().map((entry, idx) => (
                  <div
                    key={`${entry.timestamp}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-mono font-semibold text-slate-700 tabular-nums">
                        {entry.timestamp}
                      </span>
                      <span>Admin: {entry.admin}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Kondisi:</span>
                        <span className="text-slate-600">{entry.kondisi_lama}</span>
                        <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                        <span className={getKondisiColorClass(entry.kondisi_baru)}>
                          {entry.kondisi_baru}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Status:</span>
                        <span className="text-slate-600">{entry.status_lama}</span>
                        <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                        <span className={getStatusColorClass(entry.status_baru)}>
                          {entry.status_baru}
                        </span>
                      </div>
                    </div>
                    {entry.catatan && (
                      <p className="mt-2 border-t border-slate-200/70 pt-2 text-slate-700">
                        {entry.catatan}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryItem(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
