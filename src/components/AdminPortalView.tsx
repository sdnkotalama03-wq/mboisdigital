import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  ClipboardCheck,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Images,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  Type,
  Upload,
  Users,
  Youtube,
} from 'lucide-react';
import { DEFAULT_HERO_BG, DEFAULT_HERO_SLIDES, DEFAULT_LOGO_URL } from '../data/seedData';
import {
  AppSettings,
  DatabaseState,
  HeroSlideItem,
  JENJANG_OPTIONS,
  Jenjang,
  KECAMATAN_OPTIONS,
  KondisiBarang,
  MAX_HERO_SLIDES,
  PageRoute,
  STATUS_SEKOLAH_OPTIONS,
  StatusBarang,
  StatusSekolah,
  UserSatpen,
} from '../types/mbois';
import { APPS_SCRIPT_CODE } from '../utils/appsScriptCode';
import {
  downloadSatpenTemplate,
  exportRowsToExcel,
  formatTimestamp,
  parseSatpenExcel,
} from '../utils/excelHelper';
import {
  buildYouTubeAutoplayLoopUrl,
  extractYouTubeVideoId,
  sanitizeExternalUrl,
} from '../utils/youtubeHelper';
import { AdminTracingBantuan, NewTracingPayload } from './AdminTracingBantuan';
import { EditableSettingKey, TextSaveStatus } from './AdminTextEditor';

interface AdminPortalViewProps {
  db: DatabaseState;
  isAdminLoggedIn: boolean;
  isTextEditMode: boolean;
  textSaveStatus: TextSaveStatus;
  scriptUrl: string;
  isSyncing: boolean;
  isSubmitting: boolean;
  onAdminLogin: () => void;
  onAdminLogout: () => void;
  onToggleTextEditMode: (next: boolean) => void;
  onLaunchTextEditOnRoute: (route: PageRoute) => void;
  onSaveSiteTexts: (nextTexts: Record<string, string>, immediate?: boolean) => Promise<void>;
  onSaveSettingText: (
    key: EditableSettingKey,
    value: string,
    immediate?: boolean
  ) => Promise<void>;
  onSync: () => void;
  onSaveScriptUrl: (url: string) => Promise<void>;
  onResetDemoData: () => void;
  onSaveSettings: (settings: AppSettings) => Promise<void>;
  onUpsertUser: (user: UserSatpen) => Promise<boolean>;
  onDeleteUser: (npsn: string) => Promise<void>;
  onBatchImportUsers: (users: UserSatpen[]) => Promise<boolean>;
  onDeleteTim: (id: string) => Promise<void>;
  onDeleteMpi: (id: string) => Promise<void>;
  onDeleteKonten: (id: string) => Promise<void>;
  onDeleteSop: (id: string) => Promise<void>;
  onDeleteBantuan: (id: string) => Promise<void>;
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

type AdminTab = 'overview' | 'tracing' | 'moderation' | 'cms' | 'texts' | 'users' | 'script';
type ModerationSubTab = 'mpi' | 'konten' | 'tim' | 'sop' | 'bantuan';

export function AdminPortalView({
  db,
  isAdminLoggedIn,
  isTextEditMode,
  textSaveStatus,
  scriptUrl,
  isSyncing,
  isSubmitting,
  onAdminLogin,
  onAdminLogout,
  onToggleTextEditMode,
  onLaunchTextEditOnRoute,
  onSaveSiteTexts,
  onSaveSettingText,
  onSync,
  onSaveScriptUrl,
  onResetDemoData,
  onSaveSettings,
  onUpsertUser,
  onDeleteUser,
  onBatchImportUsers,
  onDeleteTim,
  onDeleteMpi,
  onDeleteKonten,
  onDeleteSop,
  onDeleteBantuan,
  onAddTracing,
  onUpdateTracingStatus,
  onDeleteTracing,
  onNotify,
}: AdminPortalViewProps) {
  // Login state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Navigation
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [modTab, setModTab] = useState<ModerationSubTab>('mpi');
  const [modSearch, setModSearch] = useState('');
  const [modJenjang, setModJenjang] = useState<'ALL' | Jenjang>('ALL');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // CMS Settings Form state (synced when db.settings updates)
  const [cmsForm, setCmsForm] = useState<AppSettings>(db.settings);
  const [newSlideUrl, setNewSlideUrl] = useState('');
  const [newSlideCaption, setNewSlideCaption] = useState('');
  useEffect(() => {
    setCmsForm(db.settings);
  }, [db.settings]);

  // User Satpen CRUD state
  const [userSearch, setUserSearch] = useState('');
  const [userJenjangFilter, setUserJenjangFilter] = useState<'ALL' | Jenjang>('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState<'ALL' | StatusSekolah>('ALL');
  const [editingNpsn, setEditingNpsn] = useState<string | null>(null);
  const [uNpsn, setUNpsn] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uJenjang, setUJenjang] = useState<Jenjang>('SD');
  const [uStatus, setUStatus] = useState<StatusSekolah>('Negeri');
  const [uKecamatan, setUKecamatan] = useState<string>(KECAMATAN_OPTIONS[0]);
  const [uNamaSekolah, setUNamaSekolah] = useState('');
  const [uKepalaSekolah, setUKepalaSekolah] = useState('');

  // Excel import preview
  const [importPreview, setImportPreview] = useState<UserSatpen[]>([]);
  const [importSkipped, setImportSkipped] = useState(0);

  // Apps Script config state
  const [urlInput, setUrlInput] = useState(scriptUrl);
  useEffect(() => {
    setUrlInput(scriptUrl);
  }, [scriptUrl]);
  const [copiedCode, setCopiedCode] = useState(false);

  // Admin Site Text Editor tab state
  const [textSearch, setTextSearch] = useState('');
  const [editingTextKey, setEditingTextKey] = useState<string | null>(null);
  const [editingTextDraft, setEditingTextDraft] = useState('');
  const [confirmResetAllTexts, setConfirmResetAllTexts] = useState(false);

  const siteTextEntries = useMemo(
    () => Object.entries(db.settings.site_texts || {}),
    [db.settings.site_texts]
  );

  const filteredSiteTextEntries = useMemo(() => {
    const q = textSearch.trim().toLowerCase();
    if (!q) return siteTextEntries;
    return siteTextEntries.filter(
      ([orig, custom]) => orig.toLowerCase().includes(q) || custom.toLowerCase().includes(q)
    );
  }, [siteTextEntries, textSearch]);

  const handleTabChange = (tab: AdminTab) => {
    if (tab === 'cms') {
      setCmsForm(db.settings);
    }
    if (tab === 'script') {
      setUrlInput(scriptUrl);
    }
    setActiveTab(tab);
  };

  const handleAdminSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (
      username.trim() === db.settings.admin_user &&
      password === db.settings.admin_pass
    ) {
      onAdminLogin();
      setPassword('');
    } else {
      setLoginError('Username atau kata sandi Admin tidak sesuai.');
    }
  };

  // Analytics Data for Recharts (all 6 Jenjang: KB, TK, SD, SMP, PKBM, SKB)
  const jenjangChartData = useMemo(() => {
    return JENJANG_OPTIONS.map((lvl) => ({
      jenjang: lvl,
      Satpen: db.usersSatpen.filter((u) => u.Jenjang === lvl).length,
      'Tim Digitalisasi': db.timDigitalisasi.filter((t) => t.Jenjang === lvl).length,
      'Konten MPI': db.kontenMpi.filter((m) => m.Jenjang === lvl).length,
      'Konten Pembelajaran': db.kontenPembelajaran.filter((k) => k.Jenjang === lvl).length,
    }));
  }, [db]);

  const jenisKontenChartData = useMemo(() => {
    const counts = new Map<string, { jenis: string; MPI: number; Pembelajaran: number }>();
    db.kontenMpi.forEach((m) => {
      const key = m.Jenis_Konten || 'Lainnya';
      const entry = counts.get(key) || { jenis: key, MPI: 0, Pembelajaran: 0 };
      entry.MPI += 1;
      counts.set(key, entry);
    });
    db.kontenPembelajaran.forEach((k) => {
      const key = k.Jenis_Konten || 'Lainnya';
      const entry = counts.get(key) || { jenis: key, MPI: 0, Pembelajaran: 0 };
      entry.Pembelajaran += 1;
      counts.set(key, entry);
    });
    return Array.from(counts.values())
      .sort((a, b) => b.MPI + b.Pembelajaran - (a.MPI + a.Pembelajaran))
      .slice(0, 8);
  }, [db]);

  const negeriCount = db.usersSatpen.filter((u) => u.Status_Sekolah === 'Negeri').length;
  const swastaCount = db.usersSatpen.filter((u) => u.Status_Sekolah === 'Swasta').length;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return db.usersSatpen.filter((u) => {
      if (userJenjangFilter !== 'ALL' && u.Jenjang !== userJenjangFilter) return false;
      if (userStatusFilter !== 'ALL' && u.Status_Sekolah !== userStatusFilter) return false;
      if (!q) return true;
      return `${u.NPSN} ${u.Nama_Sekolah} ${u.Nama_Kepala_Sekolah} ${u.Jenjang} ${u.Status_Sekolah} ${u.Kecamatan}`
        .toLowerCase()
        .includes(q);
    });
  }, [db.usersSatpen, userSearch, userJenjangFilter, userStatusFilter]);

  const filteredModMpi = useMemo(() => {
    const q = modSearch.trim().toLowerCase();
    return [...db.kontenMpi].reverse().filter((item) => {
      if (modJenjang !== 'ALL' && item.Jenjang !== modJenjang) return false;
      if (!q) return true;
      return `${item.Judul_MPI} ${item.Nama_Sekolah} ${item.Pembuat} ${item.Jenis_Konten}`
        .toLowerCase()
        .includes(q);
    });
  }, [db.kontenMpi, modSearch, modJenjang]);

  const filteredModKonten = useMemo(() => {
    const q = modSearch.trim().toLowerCase();
    return [...db.kontenPembelajaran].reverse().filter((item) => {
      if (modJenjang !== 'ALL' && item.Jenjang !== modJenjang) return false;
      if (!q) return true;
      return `${item.Judul_Konten} ${item.Nama_Sekolah} ${item.Pembuat} ${item.Jenis_Konten}`
        .toLowerCase()
        .includes(q);
    });
  }, [db.kontenPembelajaran, modSearch, modJenjang]);

  const filteredModTim = useMemo(() => {
    const q = modSearch.trim().toLowerCase();
    return [...db.timDigitalisasi].reverse().filter((item) => {
      if (modJenjang !== 'ALL' && item.Jenjang !== modJenjang) return false;
      if (!q) return true;
      return `${item.Nama_Anggota} ${item.Nama_Sekolah} ${item.Peran} ${item.NIP_NUPTK}`
        .toLowerCase()
        .includes(q);
    });
  }, [db.timDigitalisasi, modSearch, modJenjang]);

  const filteredModSop = useMemo(() => {
    const q = modSearch.trim().toLowerCase();
    return [...db.dataSop].reverse().filter((item) => {
      if (modJenjang !== 'ALL' && item.Jenjang !== modJenjang) return false;
      if (!q) return true;
      return `${item.Nomor_SOP} ${item.Judul_SOP} ${item.Nama_Sekolah} ${item.Kecamatan}`
        .toLowerCase()
        .includes(q);
    });
  }, [db.dataSop, modSearch, modJenjang]);

  const filteredModBantuan = useMemo(() => {
    const q = modSearch.trim().toLowerCase();
    return [...db.dataBantuan].reverse().filter((item) => {
      if (modJenjang !== 'ALL' && item.Jenjang !== modJenjang) return false;
      if (!q) return true;
      return `${item.Kategori} ${item.Nama_Barang} ${item.Merek_Tipe} ${item.Nomor_Seri} ${item.Nama_Sekolah} ${item.Kecamatan}`
        .toLowerCase()
        .includes(q);
    });
  }, [db.dataBantuan, modSearch, modJenjang]);

  const resetUserForm = () => {
    setEditingNpsn(null);
    setUNpsn('');
    setUPassword('');
    setUJenjang('SD');
    setUStatus('Negeri');
    setUKecamatan(KECAMATAN_OPTIONS[0]);
    setUNamaSekolah('');
    setUKepalaSekolah('');
  };

  const handleEditUser = (u: UserSatpen) => {
    setEditingNpsn(u.NPSN);
    setUNpsn(u.NPSN);
    setUPassword(u.Password);
    setUJenjang(u.Jenjang);
    setUStatus(u.Status_Sekolah || 'Negeri');
    setUKecamatan(u.Kecamatan || KECAMATAN_OPTIONS[0]);
    setUNamaSekolah(u.Nama_Sekolah);
    setUKepalaSekolah(u.Nama_Kepala_Sekolah);
  };

  const handleUserSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!uNpsn.trim() || !uPassword.trim() || !uNamaSekolah.trim()) {
      onNotify('warning', 'Lengkapi data Satpen', 'NPSN, Password, dan Nama Sekolah wajib diisi.');
      return;
    }
    const ok = await onUpsertUser({
      NPSN: uNpsn.trim(),
      Password: uPassword.trim(),
      Jenjang: uJenjang,
      Status_Sekolah: uStatus,
      Kecamatan: uKecamatan.trim() || KECAMATAN_OPTIONS[0],
      Nama_Sekolah: uNamaSekolah.trim(),
      Nama_Kepala_Sekolah: uKepalaSekolah.trim() || '-',
      Updated_At: formatTimestamp(),
    });
    if (ok) resetUserForm();
  };

  const handleExcelUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { validRows, skippedCount } = await parseSatpenExcel(file);
      if (validRows.length === 0) {
        onNotify(
          'warning',
          'File Excel tidak memiliki baris valid',
          'Pastikan kolom NPSN dan Nama_Sekolah sesuai dengan template.'
        );
        return;
      }
      setImportPreview(validRows);
      setImportSkipped(skippedCount);
      onNotify(
        'info',
        `${validRows.length} data Satpen siap diimpor`,
        skippedCount > 0 ? `${skippedCount} baris kosong dilewati.` : 'Periksa pratinjau lalu klik Simpan.'
      );
    } catch {
      onNotify('error', 'Gagal membaca file Excel', 'Pastikan format file adalah .xlsx atau .csv yang valid.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmBatchImport = async () => {
    if (importPreview.length === 0) return;
    const ok = await onBatchImportUsers(importPreview);
    if (ok) {
      setImportPreview([]);
      setImportSkipped(0);
    }
  };

  const handleAddHeroSlideByUrl = () => {
    const currentSlides = cmsForm.hero_slides || [];
    if (currentSlides.length >= MAX_HERO_SLIDES) {
      onNotify(
        'warning',
        `Batas maksimal ${MAX_HERO_SLIDES} gambar tercapai`,
        'Hapus salah satu gambar slide terlebih dahulu sebelum menambahkan gambar baru.'
      );
      return;
    }
    const rawUrl = newSlideUrl.trim();
    if (!rawUrl) {
      onNotify('warning', 'URL gambar belum diisi', 'Masukkan tautan URL gambar atau unggah file gambar.');
      return;
    }
    const safeUrl =
      rawUrl.startsWith('/') || rawUrl.startsWith('data:image/')
        ? rawUrl
        : sanitizeExternalUrl(rawUrl);
    if (safeUrl === '#') {
      onNotify('warning', 'URL gambar tidak valid', 'Masukkan alamat URL gambar yang valid.');
      return;
    }
    const nextSlide: HeroSlideItem = {
      id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      url: safeUrl,
      caption: newSlideCaption.trim(),
    };
    setCmsForm({
      ...cmsForm,
      hero_slides: [...currentSlides, nextSlide],
    });
    setNewSlideUrl('');
    setNewSlideCaption('');
  };

  const handleUploadHeroSlideFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const currentSlides = cmsForm.hero_slides || [];
    if (currentSlides.length >= MAX_HERO_SLIDES) {
      onNotify(
        'warning',
        `Batas maksimal ${MAX_HERO_SLIDES} gambar tercapai`,
        'Hapus salah satu gambar terlebih dahulu.'
      );
      return;
    }
    if (!file.type.startsWith('image/')) {
      onNotify('warning', 'Format file tidak didukung', 'Pilih file gambar (.jpg, .png, .webp).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxWidth = 1080;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        const nextSlide: HeroSlideItem = {
          id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          url: compressed,
          caption: newSlideCaption.trim() || file.name.replace(/\.[^.]+$/, ''),
        };
        setCmsForm((prev) => ({
          ...prev,
          hero_slides: [...(prev.hero_slides || []), nextSlide].slice(0, MAX_HERO_SLIDES),
        }));
        setNewSlideCaption('');
        onNotify(
          'info',
          'Gambar ditambahkan ke daftar slide',
          'Klik "Simpan Pengaturan Tampilan" di bagian bawah untuk menerbitkan perubahan.'
        );
      };
      img.onerror = () => {
        onNotify('error', 'Gagal memproses gambar', 'Pastikan file gambar tidak rusak.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateHeroSlide = (id: string, patch: Partial<HeroSlideItem>) => {
    setCmsForm((prev) => ({
      ...prev,
      hero_slides: (prev.hero_slides || []).map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const handleMoveHeroSlide = (index: number, direction: -1 | 1) => {
    setCmsForm((prev) => {
      const list = [...(prev.hero_slides || [])];
      const target = index + direction;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...prev, hero_slides: list };
    });
  };

  const handleRemoveHeroSlide = (id: string) => {
    setCmsForm((prev) => ({
      ...prev,
      hero_slides: (prev.hero_slides || []).filter((s) => s.id !== id),
    }));
  };

  const handleCmsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedLms = cmsForm.lms_url.trim()
      ? sanitizeExternalUrl(cmsForm.lms_url.trim())
      : '';
    const cleanedYoutube = cmsForm.youtube_url.trim();
    if (cleanedYoutube && !extractYouTubeVideoId(cleanedYoutube)) {
      onNotify(
        'warning',
        'Link YouTube tidak dikenali',
        'Masukkan tautan YouTube yang valid (youtube.com/watch?v=..., youtu.be/..., atau youtube.com/shorts/...).'
      );
      return;
    }

    const validSlides = (cmsForm.hero_slides || [])
      .filter((s) => s.url.trim() !== '')
      .slice(0, MAX_HERO_SLIDES);

    if (validSlides.length === 0) {
      onNotify(
        'warning',
        'Minimal 1 gambar slide diperlukan',
        'Tambahkan minimal 1 gambar slide atau gunakan slide bawaan.'
      );
      return;
    }

    await onSaveSettings({
      ...cmsForm,
      lms_url: cleanedLms === '#' ? '' : cleanedLms,
      youtube_url: cleanedYoutube,
      hero_slides: validSlides,
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopiedCode(true);
      onNotify('success', 'Kode Code.gs disalin', 'Tempelkan langsung ke editor Google Apps Script.');
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      onNotify('error', 'Gagal menyalin otomatis', 'Silakan sorot kode dan salin secara manual.');
    }
  };

  const cmsYoutubeId = extractYouTubeVideoId(cmsForm.youtube_url);
  const cmsYoutubePreviewUrl = buildYouTubeAutoplayLoopUrl(cmsForm.youtube_url, false);

  // Unauthenticated Admin Login Gate
  if (!isAdminLoggedIn) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                Login Admin Dinas
              </h1>
              <p className="text-xs text-slate-500">
                Panel pengelolaan & Tracing Barang Bantuan MBOIS Digital
              </p>
            </div>
          </div>

          <form onSubmit={handleAdminSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Username Admin
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Kata Sandi
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi Admin"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            {loginError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <KeyRound className="h-4 w-4" />
              <span>Masuk Panel Admin</span>
            </button>
          </form>

          {!scriptUrl && (
            <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <p>
                Kredensial bawaan demo:{' '}
                <button
                  type="button"
                  onClick={() => {
                    setUsername(db.settings.admin_user);
                    setPassword(db.settings.admin_pass);
                  }}
                  className="font-mono font-semibold text-blue-700 hover:underline"
                >
                  {db.settings.admin_user} / {db.settings.admin_pass}
                </button>
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold text-blue-700">
            Dinas Pendidikan dan Kebudayaan Kota Malang
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Panel Admin MBOIS Digital
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleTextEditMode(!isTextEditMode)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isTextEditMode
                ? 'border-blue-700 bg-blue-700 text-white hover:bg-blue-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{isTextEditMode ? 'Mode Edit Teks: Aktif' : 'Edit Semua Teks'}</span>
          </button>
          <button
            type="button"
            onClick={onSync}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Spreadsheet'}</span>
          </button>
          <button
            type="button"
            onClick={onAdminLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar Admin</span>
          </button>
        </div>
      </div>

      {/* Main Layout: Sidebar + Viewport */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3">
          <nav
            aria-label="Menu Admin"
            className="flex flex-row gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 lg:flex-col"
          >
            {[
              { id: 'overview', label: 'Ringkasan & Grafik', icon: BarChart3 },
              { id: 'tracing', label: 'Tracing Barang Bantuan', icon: ClipboardCheck },
              { id: 'moderation', label: 'Moderasi Data Sekolah', icon: Database },
              { id: 'cms', label: 'Pengaturan Tampilan & Video', icon: Settings2 },
              { id: 'texts', label: 'Edit Semua Teks', icon: Type },
              { id: 'users', label: 'User Satpen & Import Excel', icon: Users },
              { id: 'script', label: 'Kode Apps Script (Code.gs)', icon: Code2 },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabChange(item.id as AdminTab)}
                  className={`flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-left text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-4 hidden rounded-xl border border-slate-200 bg-white p-4 lg:block">
            <p className="text-xs font-semibold text-slate-900">Sumber Basis Data</p>
            <p className="mt-1 text-xs text-slate-600">
              {scriptUrl
                ? 'Terhubung 2 arah ke Google Spreadsheet Web App.'
                : 'Berjalan dalam Mode Demo Lokal (localStorage).'}
            </p>
            <button
              type="button"
              onClick={() => handleTabChange('script')}
              className="mt-3 text-xs font-semibold text-blue-700 hover:underline"
            >
              Atur koneksi Spreadsheet
            </button>
          </div>
        </aside>

        {/* Main Panel Content */}
        <div className="min-w-0 lg:col-span-9">
          {/* TAB 1: OVERVIEW & CHARTS */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Satpen Terdaftar</p>
                  <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
                    {db.usersSatpen.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    Negeri {negeriCount} · Swasta {swastaCount}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Tim Digitalisasi</p>
                  <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
                    {db.timDigitalisasi.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Total personel sekolah</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Konten MPI & Belajar</p>
                  <p className="mt-1.5 font-display text-3xl font-bold text-blue-700 tabular-nums">
                    {db.kontenMpi.length + db.kontenPembelajaran.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    MPI {db.kontenMpi.length} · Konten {db.kontenPembelajaran.length}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Tracing Bantuan & SOP</p>
                  <p className="mt-1.5 font-display text-3xl font-bold text-emerald-700 tabular-nums">
                    {db.tracingBantuan.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    Aset terlacak · {db.dataSop.length} SOP
                  </p>
                </div>
              </div>

              {/* Chart 1: Sebaran per Jenjang (KB - SKB) */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Sebaran Satpen, Tim Digitalisasi, dan Konten per Jenjang (KB – SKB)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Perbandingan partisipasi digitalisasi jenjang KB, TK, SD, SMP, PKBM, dan SKB di
                  Kota Malang
                </p>
                <div className="mt-6 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={jenjangChartData}
                      margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="jenjang" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '0.75rem',
                          borderColor: '#E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="Satpen" fill="#64748B" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Tim Digitalisasi" fill="#D97706" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Konten MPI" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Konten Pembelajaran" fill="#059669" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Chart 2: Sebaran Jenis Konten */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Sebaran Berdasarkan Jenis Konten & Platform
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Kategori media interaktif dan konten pembelajaran yang paling banyak digunakan guru
                </p>
                <div className="mt-6 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={jenisKontenChartData}
                      layout="vertical"
                      margin={{ top: 8, right: 20, left: 24, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fontSize: 12, fill: '#475569' }}
                      />
                      <YAxis
                        type="category"
                        dataKey="jenis"
                        width={130}
                        tick={{ fontSize: 11, fill: '#334155' }}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '0.75rem',
                          borderColor: '#E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="MPI" stackId="a" fill="#1D4ED8" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="Pembelajaran" stackId="a" fill="#059669" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TRACING BARANG BANTUAN (ADMIN-ONLY) */}
          {activeTab === 'tracing' && (
            <AdminTracingBantuan
              isAdminLoggedIn={isAdminLoggedIn}
              tracingItems={db.tracingBantuan}
              usersSatpen={db.usersSatpen}
              isSubmitting={isSubmitting}
              onAddTracing={onAddTracing}
              onUpdateTracingStatus={onUpdateTracingStatus}
              onDeleteTracing={onDeleteTracing}
              onNotify={onNotify}
            />
          )}

          {/* TAB 3: MODERASI DATA SEKOLAH */}
          {activeTab === 'moderation' && (
            <div className="rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 p-5">
                <div className="flex flex-col gap-4">
                  <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                    {[
                      { id: 'mpi', label: `Konten MPI (${db.kontenMpi.length})` },
                      { id: 'konten', label: `Konten Belajar (${db.kontenPembelajaran.length})` },
                      { id: 'tim', label: `Tim Digitalisasi (${db.timDigitalisasi.length})` },
                      { id: 'sop', label: `Data SOP (${db.dataSop.length})` },
                      { id: 'bantuan', label: `Input Bantuan (${db.dataBantuan.length})` },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setModTab(tab.id as ModerationSubTab)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                          modTab === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={modSearch}
                        onChange={(e) => setModSearch(e.target.value)}
                        placeholder="Cari judul, sekolah, barang, kecamatan..."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <select
                      value={modJenjang}
                      onChange={(e) => setModJenjang(e.target.value as 'ALL' | Jenjang)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    >
                      <option value="ALL">Semua Jenjang</option>
                      {JENJANG_OPTIONS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                {modTab === 'mpi' && (
                  <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                        <th className="px-4 py-3">Judul MPI & Jenis</th>
                        <th className="px-4 py-3">Sekolah</th>
                        <th className="px-4 py-3">Pembuat</th>
                        <th className="px-4 py-3 text-right">Moderasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredModMpi.map((m) => (
                        <tr key={m.ID} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{m.Judul_MPI}</p>
                            <p className="text-slate-500">
                              {m.Jenis_Konten} · {m.Mapel_Tema}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{m.Nama_Sekolah}</p>
                            <p className="font-mono text-slate-500 tabular-nums">
                              {m.Jenjang} · {m.NPSN}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{m.Pembuat}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <a
                                href={sanitizeExternalUrl(m.Link_MPI)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <span>Buka</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                              {confirmDeleteKey === `mpi-${m.ID}` ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onDeleteMpi(m.ID);
                                      setConfirmDeleteKey(null);
                                    }}
                                    className="rounded bg-red-600 px-2 py-1 font-semibold text-white"
                                  >
                                    Ya, Hapus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="rounded border border-slate-200 px-2 py-1 text-slate-600"
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`mpi-${m.ID}`)}
                                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  aria-label={`Hapus ${m.Judul_MPI}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredModMpi.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                            Tidak ada data MPI yang sesuai.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}

                {modTab === 'konten' && (
                  <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                        <th className="px-4 py-3">Judul Konten & Kategori</th>
                        <th className="px-4 py-3">Sekolah</th>
                        <th className="px-4 py-3">Pembuat</th>
                        <th className="px-4 py-3 text-right">Moderasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredModKonten.map((k) => (
                        <tr key={k.ID} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{k.Judul_Konten}</p>
                            <p className="text-slate-500">
                              {k.Jenis_Konten} · {k.Mapel_Tema}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{k.Nama_Sekolah}</p>
                            <p className="font-mono text-slate-500 tabular-nums">
                              {k.Jenjang} · {k.NPSN}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{k.Pembuat}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <a
                                href={sanitizeExternalUrl(k.Link_Konten)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <span>Buka</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                              {confirmDeleteKey === `konten-${k.ID}` ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onDeleteKonten(k.ID);
                                      setConfirmDeleteKey(null);
                                    }}
                                    className="rounded bg-red-600 px-2 py-1 font-semibold text-white"
                                  >
                                    Ya, Hapus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="rounded border border-slate-200 px-2 py-1 text-slate-600"
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`konten-${k.ID}`)}
                                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  aria-label={`Hapus ${k.Judul_Konten}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredModKonten.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                            Tidak ada data Konten Pembelajaran yang sesuai.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}

                {modTab === 'tim' && (
                  <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                        <th className="px-4 py-3">Nama Anggota & Peran</th>
                        <th className="px-4 py-3">Sekolah</th>
                        <th className="px-4 py-3">NIP/NUPTK & No HP</th>
                        <th className="px-4 py-3 text-right">Moderasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredModTim.map((t) => (
                        <tr key={t.ID} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{t.Nama_Anggota}</p>
                            <p className="text-slate-500">{t.Peran}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{t.Nama_Sekolah}</p>
                            <p className="font-mono text-slate-500 tabular-nums">
                              {t.Jenjang} · {t.NPSN}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-700 tabular-nums">
                            <p>{t.NIP_NUPTK}</p>
                            <p className="text-slate-500">{t.No_HP}</p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {confirmDeleteKey === `tim-${t.ID}` ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteTim(t.ID);
                                    setConfirmDeleteKey(null);
                                  }}
                                  className="rounded bg-red-600 px-2 py-1 font-semibold text-white"
                                >
                                  Ya, Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="rounded border border-slate-200 px-2 py-1 text-slate-600"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(`tim-${t.ID}`)}
                                className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                aria-label={`Hapus ${t.Nama_Anggota}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {filteredModTim.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                            Tidak ada data Tim Digitalisasi yang sesuai.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}

                {modTab === 'sop' && (
                  <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                        <th className="px-4 py-3">Nomor & Judul SOP</th>
                        <th className="px-4 py-3">Satuan Pendidikan</th>
                        <th className="px-4 py-3">Berlaku</th>
                        <th className="px-4 py-3 text-right">Moderasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredModSop.map((s) => (
                        <tr key={s.ID} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-mono text-[11px] font-semibold text-blue-700 tabular-nums">
                              {s.Nomor_SOP}
                            </p>
                            <p className="font-semibold text-slate-900">{s.Judul_SOP}</p>
                            <p className="text-slate-500">{s.Kategori_SOP}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{s.Nama_Sekolah}</p>
                            <p className="text-slate-500">
                              {s.Jenjang} · {s.Status_Sekolah} · Kec. {s.Kecamatan}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-600 tabular-nums">
                            {s.Tanggal_Berlaku}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              {s.Link_Dokumen && (
                                <a
                                  href={sanitizeExternalUrl(s.Link_Dokumen)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 font-medium text-slate-700 hover:bg-slate-100"
                                >
                                  <span>Dokumen</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                              {confirmDeleteKey === `sop-${s.ID}` ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onDeleteSop(s.ID);
                                      setConfirmDeleteKey(null);
                                    }}
                                    className="rounded bg-red-600 px-2 py-1 font-semibold text-white"
                                  >
                                    Ya, Hapus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="rounded border border-slate-200 px-2 py-1 text-slate-600"
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`sop-${s.ID}`)}
                                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  aria-label={`Hapus ${s.Judul_SOP}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredModSop.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                            Tidak ada Data SOP yang sesuai.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}

                {modTab === 'bantuan' && (
                  <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                        <th className="px-4 py-3">Kategori & Barang</th>
                        <th className="px-4 py-3">Satuan Pendidikan</th>
                        <th className="px-4 py-3">Sumber & Unit</th>
                        <th className="px-4 py-3 text-right">Moderasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredModBantuan.map((b) => (
                        <tr key={b.ID} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-blue-700">{b.Kategori}</p>
                            <p className="font-semibold text-slate-900">
                              {b.Nama_Barang} — {b.Merek_Tipe}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                              SN: {b.Nomor_Seri}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{b.Nama_Sekolah}</p>
                            <p className="text-slate-500">
                              {b.Jenjang} · {b.Status_Sekolah} · Kec. {b.Kecamatan}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            <p className="font-semibold tabular-nums">{b.Jumlah_Unit} unit</p>
                            <p className="text-slate-500">
                              {b.Sumber_Bantuan} ({b.Tahun_Perolehan})
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {confirmDeleteKey === `bnt-${b.ID}` ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteBantuan(b.ID);
                                    setConfirmDeleteKey(null);
                                  }}
                                  className="rounded bg-red-600 px-2 py-1 font-semibold text-white"
                                >
                                  Ya, Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="rounded border border-slate-200 px-2 py-1 text-slate-600"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(`bnt-${b.ID}`)}
                                className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                aria-label={`Hapus ${b.Nama_Barang}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {filteredModBantuan.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                            Tidak ada data input bantuan yang sesuai.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: PENGATURAN TAMPILAN, VIDEO YOUTUBE & LINK (CMS) */}
          {activeTab === 'cms' && (
            <form
              onSubmit={handleCmsSubmit}
              className="rounded-xl border border-slate-200 bg-white p-6 space-y-6"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Pengaturan Tampilan Beranda, Video YouTube & Tautan LMS
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Seluruh perubahan disimpan otomatis ke sheet <code className="font-mono">Settings</code>{' '}
                  dan langsung memperbarui halaman utama.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Judul Utama Aplikasi (app_title)
                  </label>
                  <input
                    type="text"
                    required
                    value={cmsForm.app_title}
                    onChange={(e) => setCmsForm({ ...cmsForm, app_title: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Subjudul / Tulisan Hero (app_subtitle)
                  </label>
                  <input
                    type="text"
                    required
                    value={cmsForm.app_subtitle}
                    onChange={(e) => setCmsForm({ ...cmsForm, app_subtitle: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Video YouTube Beranda (Autoplay & Looping) */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Youtube className="h-5 w-5 text-red-600 shrink-0" />
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        Video YouTube Beranda (Putar Otomatis & Berulang)
                      </h3>
                      <p className="text-xs text-slate-600">
                        Tempelkan link YouTube (watch, youtu.be, shorts, atau embed). Video akan
                        berputar otomatis dan mengulang terus-menerus di halaman Beranda.
                      </p>
                    </div>
                  </div>
                  {cmsForm.youtube_url && (
                    <button
                      type="button"
                      onClick={() => setCmsForm({ ...cmsForm, youtube_url: '' })}
                      className="text-xs font-medium text-slate-600 hover:text-red-700 whitespace-nowrap shrink-0"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Link Video YouTube (youtube_url)
                    </label>
                    <input
                      type="text"
                      value={cmsForm.youtube_url}
                      onChange={(e) => setCmsForm({ ...cmsForm, youtube_url: e.target.value })}
                      placeholder="https://www.youtube.com/watch?v=... atau https://youtu.be/..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                    {cmsForm.youtube_url.trim() && (
                      <p
                        className={`mt-1 text-xs ${
                          cmsYoutubeId ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {cmsYoutubeId
                          ? `Link valid — ID Video: ${cmsYoutubeId} (putar otomatis & berulang aktif)`
                          : 'Format link YouTube tidak dikenali. Periksa kembali tautan Anda.'}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Judul / Keterangan Video (youtube_title)
                    </label>
                    <input
                      type="text"
                      value={cmsForm.youtube_title}
                      onChange={(e) => setCmsForm({ ...cmsForm, youtube_title: e.target.value })}
                      placeholder="Tayangan Profil Digitalisasi Pembelajaran Kota Malang"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                {cmsYoutubePreviewUrl && (
                  <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
                    <div className="aspect-video w-full max-w-md">
                      <iframe
                        src={cmsYoutubePreviewUrl}
                        title="Pratinjau Video YouTube Beranda"
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Galeri Slide Gambar Hero Otomatis (Maksimal 10 Gambar) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Images className="h-5 w-5 text-blue-700 shrink-0" />
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        Galeri Slide Gambar Hero Beranda (Maksimal {MAX_HERO_SLIDES} Gambar)
                      </h3>
                      <p className="text-xs text-slate-600">
                        Gambar-gambar ini berganti slide secara otomatis di halaman Beranda. Input
                        manual via tautan URL atau unggah langsung dari perangkat Anda.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                      {(cmsForm.hero_slides || []).length} / {MAX_HERO_SLIDES} gambar
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCmsForm({
                          ...cmsForm,
                          hero_slides: structuredClone(DEFAULT_HERO_SLIDES),
                        })
                      }
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      Slide Bawaan
                    </button>
                  </div>
                </div>

                {/* Add new slide controls */}
                {(cmsForm.hero_slides || []).length < MAX_HERO_SLIDES ? (
                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                      <div className="md:col-span-6">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          URL Gambar Baru
                        </label>
                        <input
                          type="text"
                          value={newSlideUrl}
                          onChange={(e) => setNewSlideUrl(e.target.value)}
                          placeholder="https://... (tautan gambar JPG/PNG/WebP)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div className="md:col-span-6">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Keterangan / Caption Slide (Opsional)
                        </label>
                        <input
                          type="text"
                          value={newSlideCaption}
                          onChange={(e) => setNewSlideCaption(e.target.value)}
                          placeholder="Misal: Pembelajaran Interaktif IFP SDN Kota Malang"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAddHeroSlideByUrl}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Tambah Gambar via URL</span>
                      </button>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap">
                        <Upload className="h-3.5 w-3.5 text-emerald-700" />
                        <span>Unggah File Gambar</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadHeroSlideFile}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
                    Batas maksimal {MAX_HERO_SLIDES} gambar slide telah tercapai. Hapus salah satu
                    gambar di bawah untuk menambahkan gambar baru.
                  </p>
                )}

                {/* Slides list */}
                {(cmsForm.hero_slides || []).length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-300 bg-white py-6 text-center text-xs text-slate-500">
                    Belum ada gambar slide. Tambahkan minimal 1 gambar di atas.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(cmsForm.hero_slides || []).map((slide, idx) => (
                      <div
                        key={slide.id}
                        className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center"
                      >
                        <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                          <img
                            src={slide.url}
                            alt={slide.caption || `Slide ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute left-1 top-1 rounded bg-slate-950/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
                            #{idx + 1}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1 space-y-2">
                          <input
                            type="text"
                            value={slide.url.startsWith('data:image/') ? '(Gambar terunggah dari perangkat)' : slide.url}
                            readOnly={slide.url.startsWith('data:image/')}
                            onChange={(e) => handleUpdateHeroSlide(slide.id, { url: e.target.value })}
                            placeholder="URL gambar..."
                            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-800 read-only:text-slate-500 focus:border-blue-600 focus:bg-white focus:outline-none"
                          />
                          <input
                            type="text"
                            value={slide.caption}
                            onChange={(e) =>
                              handleUpdateHeroSlide(slide.id, { caption: e.target.value })
                            }
                            placeholder="Keterangan / caption slide..."
                            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-1 shrink-0 sm:flex-col">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveHeroSlide(idx, -1)}
                              aria-label={`Geser slide ${idx + 1} ke atas`}
                              className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === (cmsForm.hero_slides || []).length - 1}
                              onClick={() => handleMoveHeroSlide(idx, 1)}
                              aria-label={`Geser slide ${idx + 1} ke bawah`}
                              className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveHeroSlide(slide.id)}
                            aria-label={`Hapus slide ${idx + 1}`}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Hero Background URL */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    URL Latar Belakang Hero — Alun-alun Tugu / Balai Kota Malang (bg_url)
                  </label>
                  <button
                    type="button"
                    onClick={() => setCmsForm({ ...cmsForm, bg_url: DEFAULT_HERO_BG })}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    Gunakan Foto Bawaan
                  </button>
                </div>
                <input
                  type="text"
                  value={cmsForm.bg_url}
                  onChange={(e) => setCmsForm({ ...cmsForm, bg_url: e.target.value })}
                  placeholder="https://... (URL gambar Alun-alun Tugu / Balai Kota Malang)"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                  <img
                    src={cmsForm.bg_url || DEFAULT_HERO_BG}
                    alt="Pratinjau latar belakang hero"
                    referrerPolicy="no-referrer"
                    className="h-32 w-full object-cover"
                  />
                </div>
              </div>

              {/* Logo Pemkot URL */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
                <div className="md:col-span-9">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      URL Logo Pemkot Malang (logo_url)
                    </label>
                    <button
                      type="button"
                      onClick={() => setCmsForm({ ...cmsForm, logo_url: DEFAULT_LOGO_URL })}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      Gunakan Logo Bawaan
                    </button>
                  </div>
                  <input
                    type="text"
                    value={cmsForm.logo_url}
                    onChange={(e) => setCmsForm({ ...cmsForm, logo_url: e.target.value })}
                    placeholder="https://... (URL PNG/JPG Logo Pemkot Malang)"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-3 md:col-span-3">
                  <img
                    src={cmsForm.logo_url || DEFAULT_LOGO_URL}
                    alt="Pratinjau logo"
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-lg border border-slate-200 bg-white p-1 object-contain"
                  />
                  <span className="text-xs text-slate-500">Pratinjau Logo</span>
                </div>
              </div>

              {/* LMS URL */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  URL Tautan LMS Digitalisasi (lms_url)
                </label>
                <input
                  type="text"
                  value={cmsForm.lms_url}
                  onChange={(e) => setCmsForm({ ...cmsForm, lms_url: e.target.value })}
                  placeholder="https://lms.dikbud.malangkota.go.id"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Kosongkan jika LMS belum dipublikasikan; pengguna akan melihat pemberitahuan sopan
                  saat mengklik menu LMS Digitalisasi.
                </p>
              </div>

              {/* Admin Credentials */}
              <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Username Admin (admin_user)
                  </label>
                  <input
                    type="text"
                    required
                    value={cmsForm.admin_user}
                    onChange={(e) => setCmsForm({ ...cmsForm, admin_user: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Password Admin (admin_pass)
                  </label>
                  <input
                    type="text"
                    required
                    value={cmsForm.admin_pass}
                    onChange={(e) => setCmsForm({ ...cmsForm, admin_pass: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  <span>{isSubmitting ? 'Menyimpan...' : 'Simpan Pengaturan Tampilan'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 4B: EDIT SEMUA TEKS APLIKASI (KHUSUS ADMIN) */}
          {activeTab === 'texts' && (
            <div data-no-text-edit="true" className="space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Edit Semua Tulisan Aplikasi (Auto-Save Realtime · Khusus Admin)
                    </h2>
                    <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600">
                      Aktifkan Mode Edit Teks Langsung untuk mengklik dan mengubah tulisan mana saja
                      di seluruh halaman tanpa mengubah fungsi fitur apa pun. Setiap perubahan
                      langsung tersimpan otomatis secara realtime ke penyimpanan lokal & Google
                      Spreadsheet tanpa perlu deploy ulang.
                    </p>
                  </div>
                  <div className="flex flex-col items-start gap-2 sm:items-end shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleTextEditMode(!isTextEditMode)}
                      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isTextEditMode
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-blue-700 text-white hover:bg-blue-800'
                      }`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>
                        {isTextEditMode ? 'Matikan Mode Edit Teks' : 'Aktifkan Mode Edit Teks'}
                      </span>
                    </button>
                    <p className="text-[11px] font-medium text-slate-500">
                      {textSaveStatus === 'saving'
                        ? 'Menyimpan perubahan otomatis...'
                        : textSaveStatus === 'saved'
                          ? scriptUrl
                            ? 'Tersimpan otomatis ke Google Spreadsheet'
                            : 'Tersimpan otomatis secara realtime'
                          : textSaveStatus === 'error'
                            ? 'Tersimpan lokal (periksa koneksi Spreadsheet)'
                            : 'Status: Auto-save realtime aktif'}
                    </p>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-5">
                  <p className="text-xs font-semibold text-slate-700">
                    Buka halaman & langsung klik tulisan untuk mengedit secara realtime:
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[
                      { route: 'home' as PageRoute, label: 'Edit Tulisan di Beranda' },
                      { route: 'mpi' as PageRoute, label: 'Edit Tulisan di Katalog MPI' },
                      { route: 'konten' as PageRoute, label: 'Edit Tulisan di Konten Pembelajaran' },
                      { route: 'satpen' as PageRoute, label: 'Edit Tulisan di Login/Portal Satpen' },
                    ].map((target) => (
                      <button
                        key={target.route}
                        type="button"
                        onClick={() => onLaunchTextEditOnRoute(target.route)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap shrink-0"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{target.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Auto-Save untuk Teks Utama */}
                <div className="mt-5 border-t border-slate-100 pt-5">
                  <p className="text-xs font-semibold text-slate-700">
                    Edit Cepat Teks Utama (Langsung Tersimpan Saat Mengetik):
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Judul Utama Aplikasi
                      </label>
                      <input
                        type="text"
                        value={db.settings.app_title}
                        onChange={(e) => void onSaveSettingText('app_title', e.target.value, false)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Subjudul Aplikasi
                      </label>
                      <input
                        type="text"
                        value={db.settings.app_subtitle}
                        onChange={(e) =>
                          void onSaveSettingText('app_subtitle', e.target.value, false)
                        }
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        Judul Seksi Video Beranda
                      </label>
                      <input
                        type="text"
                        value={db.settings.youtube_title}
                        onChange={(e) =>
                          void onSaveSettingText('youtube_title', e.target.value, false)
                        }
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Daftar Perubahan Teks */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Riwayat Teks yang Telah Diubah ({siteTextEntries.length})
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Sunting ulang secara realtime atau kembalikan teks tertentu ke bawaan asli.
                    </p>
                  </div>

                  {siteTextEntries.length > 0 && (
                    <div>
                      {!confirmResetAllTexts ? (
                        <button
                          type="button"
                          onClick={() => setConfirmResetAllTexts(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Reset Semua Teks</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={async () => {
                              await onSaveSiteTexts({}, true);
                              setConfirmResetAllTexts(false);
                              setEditingTextKey(null);
                            }}
                            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap shrink-0"
                          >
                            Ya, Kembalikan Semua
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmResetAllTexts(false)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                          >
                            Batal
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {siteTextEntries.length > 0 && (
                  <div className="relative mt-4">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={textSearch}
                      onChange={(e) => setTextSearch(e.target.value)}
                      placeholder="Cari teks bawaan atau teks hasil edit..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                )}

                <div className="mt-4 divide-y divide-slate-100">
                  {filteredSiteTextEntries.length === 0 ? (
                    <div className="py-10 text-center">
                      <Type className="mx-auto h-8 w-8 text-slate-300" />
                      <p className="mt-2 text-sm font-semibold text-slate-800">
                        {siteTextEntries.length === 0
                          ? 'Belum ada perubahan teks tersimpan'
                          : 'Tidak ditemukan teks yang sesuai pencarian'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Klik salah satu tombol halaman di atas untuk mulai mengedit tulisan secara
                        langsung di layar.
                      </p>
                    </div>
                  ) : (
                    filteredSiteTextEntries.map(([origKey, customVal]) => {
                      const isEditingThis = editingTextKey === origKey;
                      return (
                        <div key={origKey} className="py-4">
                          <p className="text-[11px] text-slate-500">
                            Teks asli: <span className="line-through">{origKey}</span>
                          </p>
                          {isEditingThis ? (
                            <div className="mt-2 space-y-2">
                              <textarea
                                rows={Math.min(5, Math.max(2, Math.ceil(editingTextDraft.length / 70)))}
                                value={editingTextDraft}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditingTextDraft(val);
                                  const trimmed = val.trim();
                                  if (!trimmed) return;
                                  const nextMap = { ...(db.settings.site_texts || {}) };
                                  if (trimmed === origKey) {
                                    delete nextMap[origKey];
                                  } else {
                                    nextMap[origKey] = trimmed;
                                  }
                                  void onSaveSiteTexts(nextMap, false);
                                }}
                                className="w-full rounded-lg border border-blue-400 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingTextKey(null)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Selesai</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                              <p className="text-sm font-semibold text-slate-900">{customVal}</p>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTextKey(origKey);
                                    setEditingTextDraft(customVal);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 whitespace-nowrap shrink-0"
                                >
                                  <Pencil className="h-3 w-3" />
                                  <span>Ubah</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isSubmitting}
                                  onClick={async () => {
                                    const nextMap = { ...(db.settings.site_texts || {}) };
                                    delete nextMap[origKey];
                                    await onSaveSiteTexts(nextMap, true);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>Kembalikan Asli</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: MANAJEMEN USER SATPEN & IMPORT EXCEL */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              {/* Bulk Import Excel Panel */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Import Massal User Satpen via Excel (.xlsx / .csv)
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Unggah data NPSN, Password, Jenjang (KB/TK/SD/SMP/PKBM/SKB), Status
                      (Negeri/Swasta), Kecamatan, Nama Sekolah, dan Kepala Sekolah sekaligus.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={downloadSatpenTemplate}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5 text-blue-700" />
                      <span>Download Template Excel</span>
                    </button>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Unggah File Excel / CSV</span>
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        onChange={handleExcelUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {importPreview.length > 0 && (
                  <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs font-semibold text-emerald-900">
                        Pratinjau Import: {importPreview.length} sekolah siap disimpan
                        {importSkipped > 0 ? ` (${importSkipped} baris tidak lengkap dilewati)` : ''}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setImportPreview([]);
                            setImportSkipped(0);
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmBatchImport}
                          disabled={isSubmitting}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5" />
                          <span>
                            {isSubmitting
                              ? 'Mengimpor...'
                              : `Simpan ${importPreview.length} Akun Satpen`}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 max-h-48 overflow-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                            <th className="px-3 py-2">NPSN</th>
                            <th className="px-3 py-2">Jenjang</th>
                            <th className="px-3 py-2">Status</th>
                            <th className="px-3 py-2">Kecamatan</th>
                            <th className="px-3 py-2">Nama Sekolah</th>
                            <th className="px-3 py-2">Password</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {importPreview.slice(0, 10).map((row) => (
                            <tr key={row.NPSN}>
                              <td className="px-3 py-2 font-mono tabular-nums">{row.NPSN}</td>
                              <td className="px-3 py-2 font-semibold">{row.Jenjang}</td>
                              <td className="px-3 py-2">{row.Status_Sekolah}</td>
                              <td className="px-3 py-2">{row.Kecamatan}</td>
                              <td className="px-3 py-2">{row.Nama_Sekolah}</td>
                              <td className="px-3 py-2 font-mono">{row.Password}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {importPreview.length > 10 && (
                        <p className="border-t border-slate-100 px-3 py-2 text-center text-[11px] text-slate-500">
                          Menampilkan 10 dari {importPreview.length} baris yang akan diimpor.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Add / Edit Single User Form */}
              <form
                onSubmit={handleUserSubmit}
                className="rounded-xl border border-slate-200 bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {editingNpsn
                      ? `Edit Akun Satpen (${editingNpsn})`
                      : 'Tambah Akun Satpen Manual'}
                  </h3>
                  {editingNpsn && (
                    <button
                      type="button"
                      onClick={resetUserForm}
                      className="text-xs font-medium text-slate-500 hover:text-slate-900"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">NPSN *</label>
                    <input
                      type="text"
                      required
                      disabled={Boolean(editingNpsn)}
                      value={uNpsn}
                      onChange={(e) => setUNpsn(e.target.value)}
                      placeholder="20533xxx"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 disabled:bg-slate-100 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Password *
                    </label>
                    <input
                      type="text"
                      required
                      value={uPassword}
                      onChange={(e) => setUPassword(e.target.value)}
                      placeholder="Kata sandi"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Jenjang *
                    </label>
                    <select
                      value={uJenjang}
                      onChange={(e) => setUJenjang(e.target.value as Jenjang)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    >
                      {JENJANG_OPTIONS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Status Sekolah *
                    </label>
                    <select
                      value={uStatus}
                      onChange={(e) => setUStatus(e.target.value as StatusSekolah)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    >
                      {STATUS_SEKOLAH_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Kecamatan *
                    </label>
                    <select
                      value={uKecamatan}
                      onChange={(e) => setUKecamatan(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    >
                      {Array.from(new Set([...KECAMATAN_OPTIONS, uKecamatan].filter(Boolean))).map(
                        (k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Sekolah *
                    </label>
                    <input
                      type="text"
                      required
                      value={uNamaSekolah}
                      onChange={(e) => setUNamaSekolah(e.target.value)}
                      placeholder="KB / TK / SDN / SMPN / PKBM / SKB ..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Kepala Sekolah
                    </label>
                    <input
                      type="text"
                      value={uKepalaSekolah}
                      onChange={(e) => setUKepalaSekolah(e.target.value)}
                      placeholder="Nama Kepala Sekolah"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {isSubmitting
                        ? 'Menyimpan...'
                        : editingNpsn
                          ? 'Perbarui Akun Satpen'
                          : 'Simpan Akun Satpen'}
                    </span>
                  </button>
                </div>
              </form>

              {/* Users List Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Daftar Akun Satpen ({filteredUsers.length} dari {db.usersSatpen.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Cari NPSN / sekolah / kec..."
                        className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <select
                      value={userJenjangFilter}
                      onChange={(e) => setUserJenjangFilter(e.target.value as 'ALL' | Jenjang)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                    >
                      <option value="ALL">Semua Jenjang</option>
                      {JENJANG_OPTIONS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                    <select
                      value={userStatusFilter}
                      onChange={(e) =>
                        setUserStatusFilter(e.target.value as 'ALL' | StatusSekolah)
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                    >
                      <option value="ALL">Semua Status</option>
                      {STATUS_SEKOLAH_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        exportRowsToExcel(
                          filteredUsers.map((u) => ({ ...u })),
                          'Daftar_User_Satpen_MBOIS.xlsx',
                          'Users_Satpen'
                        );
                        onNotify('success', 'Daftar Satpen diekspor ke Excel');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                      <span>Ekspor</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                        <th className="px-4 py-3">NPSN</th>
                        <th className="px-4 py-3">Jenjang & Status</th>
                        <th className="px-4 py-3">Nama Sekolah & Kec.</th>
                        <th className="px-4 py-3">Kepala Sekolah</th>
                        <th className="px-4 py-3">Password</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUsers.map((u) => (
                        <tr key={u.NPSN} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                            {u.NPSN}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-blue-700">{u.Jenjang}</span>
                            <span className="mx-1 text-slate-300">·</span>
                            <span className="text-slate-600">{u.Status_Sekolah}</span>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{u.Nama_Sekolah}</p>
                            <p className="text-slate-500">Kec. {u.Kecamatan}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{u.Nama_Kepala_Sekolah}</td>
                          <td className="px-4 py-3 font-mono text-slate-600">{u.Password}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditUser(u)}
                                aria-label={`Edit ${u.Nama_Sekolah}`}
                                className="rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              {confirmDeleteKey === `user-${u.NPSN}` ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onDeleteUser(u.NPSN);
                                      setConfirmDeleteKey(null);
                                    }}
                                    className="rounded bg-red-600 px-2 py-1 font-semibold text-white"
                                  >
                                    Hapus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="rounded border border-slate-200 px-2 py-1 text-slate-600"
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`user-${u.NPSN}`)}
                                  aria-label={`Hapus ${u.Nama_Sekolah}`}
                                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredUsers.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                            Tidak ada akun Satpen yang ditemukan.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: KONEKSI SPREADSHEET & KODE APPS SCRIPT (Code.gs) */}
          {activeTab === 'script' && (
            <div className="space-y-6">
              {/* URL Configuration */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Konfigurasi URL Google Apps Script (Sinkronisasi 2 Arah)
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Tempel URL Web App deployment (
                  <code className="font-mono">https://script.google.com/macros/s/.../exec</code>)
                  untuk menghubungkan aplikasi secara langsung ke Google Spreadsheet Anda. Jika
                  dikosongkan, aplikasi berjalan dalam mode demo lokal (
                  <code className="font-mono">localStorage</code>).
                </p>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onSaveScriptUrl(urlInput)}
                    disabled={isSyncing}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>Simpan & Sinkronkan</span>
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4 text-xs">
                  {scriptUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setUrlInput('');
                        onSaveScriptUrl('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <span>Beralih ke Mode Demo Lokal</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onResetDemoData}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Data Contoh Lokal</span>
                  </button>
                </div>
              </div>

              {/* Code.gs Copy-Paste Viewer */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Kode Apps Script (Code.gs v2.0) — Siap Tempel
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Auto-buat & auto-migrasi 8 sheet terbaru (Settings dengan pemecahan sel &gt;45rb
                      karakter untuk slide foto & edit teks realtime, Users_Satpen KB–SKB, Tim, MPI,
                      Konten, Data_SOP, Data_Bantuan, dan Tracing_Bantuan) + LockService anti tabrakan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    {copiedCode ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedCode ? 'Berhasil Disalin' : 'Salin Seluruh Kode'}</span>
                  </button>
                </div>

                <div className="max-h-[460px] overflow-auto bg-slate-950 p-5">
                  <pre className="font-mono text-xs leading-relaxed text-slate-200">
                    <code>{APPS_SCRIPT_CODE}</code>
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
