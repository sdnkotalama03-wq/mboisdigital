import { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  LayoutGrid,
  RefreshCw,
  RotateCcw,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {
  JENIS_KONTEN_OPTIONS,
  JENIS_MPI_OPTIONS,
  JENJANG_OPTIONS,
  Jenjang,
  KontenMPI,
  KontenPembelajaran,
} from '../types/mbois';
import { exportRowsToCsv, exportRowsToExcel } from '../utils/excelHelper';
import { sanitizeExternalUrl } from '../utils/youtubeHelper';

type CatalogMode = 'mpi' | 'konten';

interface UnifiedCatalogItem {
  id: string;
  timestamp: string;
  npsn: string;
  namaSekolah: string;
  jenjang: Jenjang;
  judul: string;
  jenisKonten: string;
  mapelTema: string;
  pembuat: string;
  link: string;
  deskripsi: string;
}

interface CatalogViewProps {
  mode: CatalogMode;
  mpiItems?: KontenMPI[];
  kontenItems?: KontenPembelajaran[];
  isSyncing: boolean;
  onSync: () => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, message?: string) => void;
}

export function CatalogView({
  mode,
  mpiItems = [],
  kontenItems = [],
  isSyncing,
  onSync,
  onNotify,
}: CatalogViewProps) {
  const [viewLayout, setViewLayout] = useState<'table' | 'grid'>('table');
  const [keyword, setKeyword] = useState('');
  const [jenjangFilter, setJenjangFilter] = useState<'ALL' | Jenjang>('ALL');
  const [jenisFilter, setJenisFilter] = useState('ALL');
  const [sekolahFilter, setSekolahFilter] = useState('');
  const [pembuatFilter, setPembuatFilter] = useState('');
  const [selectedItem, setSelectedItem] = useState<UnifiedCatalogItem | null>(null);

  const items: UnifiedCatalogItem[] = useMemo(() => {
    if (mode === 'mpi') {
      return [...mpiItems]
        .reverse()
        .map((m) => ({
          id: m.ID,
          timestamp: m.Timestamp,
          npsn: m.NPSN,
          namaSekolah: m.Nama_Sekolah,
          jenjang: m.Jenjang,
          judul: m.Judul_MPI,
          jenisKonten: m.Jenis_Konten,
          mapelTema: m.Mapel_Tema,
          pembuat: m.Pembuat,
          link: m.Link_MPI,
          deskripsi: m.Deskripsi,
        }));
    }
    return [...kontenItems]
      .reverse()
      .map((k) => ({
        id: k.ID,
        timestamp: k.Timestamp,
        npsn: k.NPSN,
        namaSekolah: k.Nama_Sekolah,
        jenjang: k.Jenjang,
        judul: k.Judul_Konten,
        jenisKonten: k.Jenis_Konten,
        mapelTema: k.Mapel_Tema,
        pembuat: k.Pembuat,
        link: k.Link_Konten,
        deskripsi: k.Deskripsi,
      }));
  }, [mode, mpiItems, kontenItems]);

  const jenisOptions = useMemo(() => {
    const base = mode === 'mpi' ? [...JENIS_MPI_OPTIONS] : [...JENIS_KONTEN_OPTIONS];
    const set = new Set<string>(base);
    items.forEach((item) => {
      if (item.jenisKonten.trim()) set.add(item.jenisKonten.trim());
    });
    return Array.from(set);
  }, [mode, items]);

  const sekolahSuggestions = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.namaSekolah.trim()) set.add(item.namaSekolah.trim());
    });
    return Array.from(set).sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const s = sekolahFilter.trim().toLowerCase();
    const p = pembuatFilter.trim().toLowerCase();

    return items.filter((item) => {
      if (jenjangFilter !== 'ALL' && item.jenjang !== jenjangFilter) return false;
      if (jenisFilter !== 'ALL' && item.jenisKonten !== jenisFilter) return false;
      if (s && !item.namaSekolah.toLowerCase().includes(s)) return false;
      if (p && !item.pembuat.toLowerCase().includes(p)) return false;
      if (q) {
        const hay = `${item.judul} ${item.deskripsi} ${item.mapelTema} ${item.jenisKonten} ${item.namaSekolah} ${item.pembuat}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, keyword, jenjangFilter, jenisFilter, sekolahFilter, pembuatFilter]);

  const stats = useMemo(() => {
    const paud = items.filter((i) => i.jenjang === 'KB' || i.jenjang === 'TK').length;
    const sd = items.filter((i) => i.jenjang === 'SD').length;
    const smp = items.filter((i) => i.jenjang === 'SMP').length;
    const pnf = items.filter((i) => i.jenjang === 'PKBM' || i.jenjang === 'SKB').length;
    const jenisCount = new Map<string, number>();
    items.forEach((i) => {
      jenisCount.set(i.jenisKonten, (jenisCount.get(i.jenisKonten) || 0) + 1);
    });
    let topJenis = '-';
    let topCount = 0;
    jenisCount.forEach((cnt, key) => {
      if (cnt > topCount) {
        topCount = cnt;
        topJenis = key;
      }
    });
    return { total: items.length, paud, sd, smp, pnf, topJenis, topCount };
  }, [items]);

  const hasActiveFilters =
    keyword !== '' ||
    jenjangFilter !== 'ALL' ||
    jenisFilter !== 'ALL' ||
    sekolahFilter !== '' ||
    pembuatFilter !== '';

  const resetFilters = () => {
    setKeyword('');
    setJenjangFilter('ALL');
    setJenisFilter('ALL');
    setSekolahFilter('');
    setPembuatFilter('');
  };

  const buildExportRows = () =>
    filteredItems.map((item, index) => ({
      No: index + 1,
      ID: item.id,
      Tanggal: item.timestamp,
      Jenjang: item.jenjang,
      NPSN: item.npsn,
      Nama_Sekolah: item.namaSekolah,
      [mode === 'mpi' ? 'Judul_MPI' : 'Judul_Konten']: item.judul,
      Jenis_Konten: item.jenisKonten,
      Mapel_Tema: item.mapelTema,
      Pembuat: item.pembuat,
      [mode === 'mpi' ? 'Link_MPI' : 'Link_Konten']: item.link,
      Deskripsi: item.deskripsi,
    }));

  const handleExportExcel = () => {
    if (filteredItems.length === 0) {
      onNotify('warning', 'Tidak ada data untuk diekspor', 'Sesuaikan filter agar ada baris yang tampil.');
      return;
    }
    const name = mode === 'mpi' ? 'Katalog_MPI_Kota_Malang.xlsx' : 'Katalog_Konten_Pembelajaran_Kota_Malang.xlsx';
    exportRowsToExcel(buildExportRows(), name, mode === 'mpi' ? 'Konten_MPI' : 'Konten_Pembelajaran');
    onNotify('success', 'Ekspor Excel berhasil', `${filteredItems.length} baris telah diunduh.`);
  };

  const handleExportCsv = () => {
    if (filteredItems.length === 0) {
      onNotify('warning', 'Tidak ada data untuk diekspor', 'Sesuaikan filter agar ada baris yang tampil.');
      return;
    }
    const name = mode === 'mpi' ? 'Katalog_MPI_Kota_Malang.csv' : 'Katalog_Konten_Pembelajaran_Kota_Malang.csv';
    exportRowsToCsv(buildExportRows(), name);
    onNotify('success', 'Ekspor CSV berhasil', `${filteredItems.length} baris telah diunduh.`);
  };

  const pageTitle =
    mode === 'mpi'
      ? 'Katalog MPI (Media Pembelajaran Interaktif)'
      : 'Katalog Konten Pembelajaran';

  const pageDesc =
    mode === 'mpi'
      ? 'Kumpulan media pembelajaran interaktif kiriman guru dan satuan pendidikan KB, TK, SD, SMP, PKBM, serta SKB se-Kota Malang.'
      : 'Repositori publik video pembelajaran, modul ajar, LKPD digital, bahan tayang IFP, dan gim edukasi sekolah se-Kota Malang.';

  const openActionLabel = mode === 'mpi' ? 'Buka / Pratinjau MPI' : 'Buka Konten';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Row */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-blue-700">Katalog Publik Kota Malang</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {pageTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{pageDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSync}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span>Ekspor Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-blue-700" />
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>

      {/* Mini Dashboard Summary */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            {mode === 'mpi' ? 'Total Konten MPI' : 'Total Konten Pembelajaran'}
          </p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Menampilkan {filteredItems.length} hasil
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Jenjang PAUD & PNF</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stats.paud} <span className="text-slate-300">/</span> {stats.pnf}
          </p>
          <p className="mt-1 text-xs text-slate-500">KB/TK · PKBM/SKB</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Jenjang SD & SMP</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            SD {stats.sd} <span className="text-slate-300">/</span> SMP {stats.smp}
          </p>
          <p className="mt-1 text-xs text-slate-500">Pendidikan dasar</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            {mode === 'mpi' ? 'Platform / Jenis Terbanyak' : 'Kategori Terbanyak'}
          </p>
          <p className="mt-1.5 truncate font-display text-lg font-bold text-slate-900">
            {stats.topJenis}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {stats.topCount} karya terdata
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-12">
          {/* Keyword Search */}
          <div className="lg:col-span-4">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Pencarian Kata Kunci
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Cari judul, mapel, tema, atau deskripsi..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Jenis Konten */}
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">Jenis Konten</label>
            <select
              value={jenisFilter}
              onChange={(e) => setJenisFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="ALL">Semua Jenis Konten</option>
              {jenisOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {/* Nama Sekolah */}
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Nama Sekolah (Satpen)
            </label>
            <input
              type="text"
              list={`${mode}-sekolah-list`}
              value={sekolahFilter}
              onChange={(e) => setSekolahFilter(e.target.value)}
              placeholder="Filter nama sekolah..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
            <datalist id={`${mode}-sekolah-list`}>
              {sekolahSuggestions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          {/* Nama Pembuat */}
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Nama Pembuat</label>
            <input
              type="text"
              value={pembuatFilter}
              onChange={(e) => setPembuatFilter(e.target.value)}
              placeholder="Nama guru..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Jenjang Segmented Control + View Switcher */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Jenjang:</span>
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['ALL', ...JENJANG_OPTIONS] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setJenjangFilter(lvl)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    jenjangFilter === lvl
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lvl === 'ALL' ? 'Semua' : lvl}
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Filter</span>
              </button>
            )}
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewLayout('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewLayout === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Tabel</span>
            </button>
            <button
              type="button"
              onClick={() => setViewLayout('grid')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewLayout === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Kartu</span>
            </button>
          </div>
        </div>
      </div>

      {/* Results Area */}
      <div className="mt-6">
        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
            <p className="font-display text-base font-bold text-slate-900">
              Tidak ada data yang cocok dengan filter Anda
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Coba ubah kata kunci pencarian, jenjang, atau jenis konten yang dipilih.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Tampilkan Semua Data</span>
              </button>
            )}
          </div>
        ) : viewLayout === 'table' ? (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3.5">Judul & Deskripsi</th>
                    <th className="px-4 py-3.5">Jenis & Mapel</th>
                    <th className="px-4 py-3.5">Sekolah & Jenjang</th>
                    <th className="px-4 py-3.5">Pembuat</th>
                    <th className="px-4 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="max-w-xs px-4 py-3.5 align-top">
                        <p className="font-semibold text-slate-900">{item.judul}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                          {item.deskripsi || 'Tidak ada deskripsi tambahan.'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs font-semibold text-blue-700">{item.jenisKonten}</p>
                        <p className="mt-0.5 text-xs text-slate-600">{item.mapelTema}</p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs font-semibold text-slate-900">{item.namaSekolah}</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                          {item.jenjang} · {item.npsn}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs font-medium text-slate-800">{item.pembuat}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                          {item.timestamp.slice(0, 10)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedItem(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Detail</span>
                          </button>
                          <a
                            href={sanitizeExternalUrl(item.link)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
                          >
                            <span>{openActionLabel}</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-md"
              >
                <div>
                  <p className="text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">{item.jenjang}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-medium text-blue-700">{item.jenisKonten}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{item.mapelTema}</span>
                  </p>
                  <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                    {item.judul}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">
                    {item.deskripsi || 'Tidak ada deskripsi tambahan.'}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold text-slate-900">{item.namaSekolah}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Pembuat: {item.pembuat}
                  </p>
                  <div className="mt-4 flex items-center gap-2">
                    <a
                      href={sanitizeExternalUrl(item.link)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                    >
                      <span>{openActionLabel}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Detail
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">
                  <span className="font-semibold text-slate-800">{selectedItem.jenjang}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-medium text-blue-700">{selectedItem.jenisKonten}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{selectedItem.mapelTema}</span>
                </p>
                <h2 className="mt-1.5 font-display text-xl font-bold text-slate-900">
                  {selectedItem.judul}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Tutup jendela detail"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 border-y border-slate-100 py-4 text-sm text-slate-700">
              <p className="leading-relaxed">{selectedItem.deskripsi || 'Tidak ada deskripsi.'}</p>
              <dl className="grid grid-cols-1 gap-2 pt-2 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">Satuan Pendidikan</dt>
                  <dd className="font-semibold text-slate-900">{selectedItem.namaSekolah}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">NPSN</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {selectedItem.npsn}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Nama Pembuat</dt>
                  <dd className="font-semibold text-slate-900">{selectedItem.pembuat}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Tanggal Kirim</dt>
                  <dd className="font-mono text-slate-800 tabular-nums">{selectedItem.timestamp}</dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <a
                href={sanitizeExternalUrl(selectedItem.link)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <span>{openActionLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
