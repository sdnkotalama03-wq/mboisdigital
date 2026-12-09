import { FormEvent, useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  FileText,
  HardDrive,
  KeyRound,
  Laptop,
  LogOut,
  MapPin,
  Monitor,
  MonitorPlay,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  School,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  DatabaseState,
  JENIS_KONTEN_OPTIONS,
  JENIS_MPI_OPTIONS,
  JENJANG_OPTIONS,
  Jenjang,
  KECAMATAN_OPTIONS,
  KontenMPI,
  KontenPembelajaran,
  STATUS_SEKOLAH_OPTIONS,
  StatusSekolah,
  TimDigitalisasi,
  UserSatpen,
} from '../types/mbois';
import { sanitizeExternalUrl } from '../utils/youtubeHelper';
import {
  BantuanPayload,
  ManualInputTab,
  SatpenManualInputs,
  SopPayload,
} from './SatpenManualInputs';

export interface SatpenProfileUpdate {
  Jenjang: Jenjang;
  Status_Sekolah: StatusSekolah;
  Kecamatan: string;
  Nama_Sekolah?: string;
  Nama_Kepala_Sekolah?: string;
}

interface SatpenPortalViewProps {
  db: DatabaseState;
  currentSatpen: UserSatpen | null;
  isConnectedToSheets: boolean;
  isSyncing: boolean;
  isSubmitting: boolean;
  onLogin: (user: UserSatpen, profilePatch: SatpenProfileUpdate) => Promise<void>;
  onUpdateSatpenProfile: (patch: SatpenProfileUpdate) => Promise<boolean>;
  onLogout: () => void;
  onSync: () => void;
  onAddTim: (
    data: Omit<TimDigitalisasi, 'ID' | 'Timestamp' | 'NPSN' | 'Nama_Sekolah' | 'Jenjang'>
  ) => Promise<boolean>;
  onDeleteTim: (id: string) => Promise<void>;
  onAddMpi: (
    data: Omit<KontenMPI, 'ID' | 'Timestamp' | 'NPSN' | 'Nama_Sekolah' | 'Jenjang'>
  ) => Promise<boolean>;
  onDeleteMpi: (id: string) => Promise<void>;
  onAddKonten: (
    data: Omit<KontenPembelajaran, 'ID' | 'Timestamp' | 'NPSN' | 'Nama_Sekolah' | 'Jenjang'>
  ) => Promise<boolean>;
  onDeleteKonten: (id: string) => Promise<void>;
  onSaveSop: (data: SopPayload, editId?: string) => Promise<boolean>;
  onDeleteSop: (id: string) => Promise<void>;
  onSaveBantuan: (data: BantuanPayload, editId?: string) => Promise<boolean>;
  onDeleteBantuan: (id: string) => Promise<void>;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, message?: string) => void;
}

type SatpenTab = 'tim' | 'mpi' | 'konten' | ManualInputTab;

export function SatpenPortalView({
  db,
  currentSatpen,
  isConnectedToSheets,
  isSyncing,
  isSubmitting,
  onLogin,
  onUpdateSatpenProfile,
  onLogout,
  onSync,
  onAddTim,
  onDeleteTim,
  onAddMpi,
  onDeleteMpi,
  onAddKonten,
  onDeleteKonten,
  onSaveSop,
  onDeleteSop,
  onSaveBantuan,
  onDeleteBantuan,
  onNotify,
}: SatpenPortalViewProps) {
  // Login form state (includes Jenjang KB-SKB, Status Negeri/Swasta, Kecamatan)
  const [npsnInput, setNpsnInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginJenjang, setLoginJenjang] = useState<Jenjang>('SD');
  const [loginStatus, setLoginStatus] = useState<StatusSekolah>('Negeri');
  const [loginKecamatan, setLoginKecamatan] = useState<string>(KECAMATAN_OPTIONS[0]);
  const [loginError, setLoginError] = useState('');

  // Authenticated profile inline editor
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editJenjang, setEditJenjang] = useState<Jenjang>('SD');
  const [editStatus, setEditStatus] = useState<StatusSekolah>('Negeri');
  const [editKecamatan, setEditKecamatan] = useState<string>(KECAMATAN_OPTIONS[0]);
  const [editNamaSekolah, setEditNamaSekolah] = useState('');
  const [editKepalaSekolah, setEditKepalaSekolah] = useState('');

  const [activeTab, setActiveTab] = useState<SatpenTab>('tim');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form 1: Tim Digitalisasi
  const [timNama, setTimNama] = useState('');
  const [timPeran, setTimPeran] = useState('');
  const [timNip, setTimNip] = useState('');
  const [timHp, setTimHp] = useState('');

  // Form 2: Konten MPI
  const [mpiJudul, setMpiJudul] = useState('');
  const [mpiJenis, setMpiJenis] = useState<string>(JENIS_MPI_OPTIONS[0]);
  const [mpiMapel, setMpiMapel] = useState('');
  const [mpiPembuat, setMpiPembuat] = useState('');
  const [mpiLink, setMpiLink] = useState('');
  const [mpiDeskripsi, setMpiDeskripsi] = useState('');

  // Form 3: Konten Pembelajaran
  const [kJudul, setKJudul] = useState('');
  const [kJenis, setKJenis] = useState<string>(JENIS_KONTEN_OPTIONS[0]);
  const [kMapel, setKMapel] = useState('');
  const [kPembuat, setKPembuat] = useState('');
  const [kLink, setKLink] = useState('');
  const [kDeskripsi, setKDeskripsi] = useState('');

  const schoolTim = useMemo(() => {
    if (!currentSatpen) return [];
    return db.timDigitalisasi
      .filter((t) => t.NPSN.trim() === currentSatpen.NPSN.trim())
      .reverse();
  }, [db.timDigitalisasi, currentSatpen]);

  const schoolMpi = useMemo(() => {
    if (!currentSatpen) return [];
    return db.kontenMpi
      .filter((m) => m.NPSN.trim() === currentSatpen.NPSN.trim())
      .reverse();
  }, [db.kontenMpi, currentSatpen]);

  const schoolKonten = useMemo(() => {
    if (!currentSatpen) return [];
    return db.kontenPembelajaran
      .filter((k) => k.NPSN.trim() === currentSatpen.NPSN.trim())
      .reverse();
  }, [db.kontenPembelajaran, currentSatpen]);

  const schoolSop = useMemo(() => {
    if (!currentSatpen) return [];
    return db.dataSop
      .filter((s) => s.NPSN.trim() === currentSatpen.NPSN.trim())
      .reverse();
  }, [db.dataSop, currentSatpen]);

  const schoolBantuan = useMemo(() => {
    if (!currentSatpen) return [];
    return db.dataBantuan
      .filter((b) => b.NPSN.trim() === currentSatpen.NPSN.trim())
      .reverse();
  }, [db.dataBantuan, currentSatpen]);

  const pidCount = schoolBantuan.filter((b) => b.Kategori === 'PID').length;
  const laptopCount = schoolBantuan.filter((b) => b.Kategori === 'Laptop').length;
  const hardiskCount = schoolBantuan.filter((b) => b.Kategori === 'Hardisk Eksternal').length;
  const lainnyaCount = schoolBantuan.filter((b) => b.Kategori === 'Bantuan Lainnya').length;

  const handleNpsnChange = (val: string) => {
    setNpsnInput(val);
    const matched = db.usersSatpen.find((u) => u.NPSN.trim() === val.trim());
    if (matched) {
      setLoginJenjang(matched.Jenjang);
      setLoginStatus(matched.Status_Sekolah);
      setLoginKecamatan(matched.Kecamatan || KECAMATAN_OPTIONS[0]);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const npsn = npsnInput.trim();
    const pass = passwordInput;
    if (!npsn || !pass) {
      setLoginError('Masukkan NPSN dan kata sandi terlebih dahulu.');
      return;
    }
    if (!loginKecamatan.trim()) {
      setLoginError('Pilih atau isi Kecamatan satuan pendidikan terlebih dahulu.');
      return;
    }
    const found = db.usersSatpen.find(
      (u) => u.NPSN.trim() === npsn && u.Password === pass
    );
    if (!found) {
      setLoginError('NPSN atau kata sandi tidak cocok. Periksa kembali akun dari Admin Dinas.');
      return;
    }
    await onLogin(found, {
      Jenjang: loginJenjang,
      Status_Sekolah: loginStatus,
      Kecamatan: loginKecamatan.trim(),
    });
    setPasswordInput('');
  };

  const openProfileEditor = () => {
    if (!currentSatpen) return;
    setEditJenjang(currentSatpen.Jenjang);
    setEditStatus(currentSatpen.Status_Sekolah);
    setEditKecamatan(currentSatpen.Kecamatan || KECAMATAN_OPTIONS[0]);
    setEditNamaSekolah(currentSatpen.Nama_Sekolah);
    setEditKepalaSekolah(currentSatpen.Nama_Kepala_Sekolah);
    setIsEditingProfile(true);
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editNamaSekolah.trim() || !editKecamatan.trim()) {
      onNotify('warning', 'Lengkapi data profil', 'Nama Sekolah dan Kecamatan wajib diisi.');
      return;
    }
    const ok = await onUpdateSatpenProfile({
      Jenjang: editJenjang,
      Status_Sekolah: editStatus,
      Kecamatan: editKecamatan.trim(),
      Nama_Sekolah: editNamaSekolah.trim(),
      Nama_Kepala_Sekolah: editKepalaSekolah.trim() || '-',
    });
    if (ok) {
      setIsEditingProfile(false);
    }
  };

  const handleTimSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!timNama.trim() || !timPeran.trim()) {
      onNotify('warning', 'Lengkapi data wajib', 'Nama Anggota dan Peran/Jabatan wajib diisi.');
      return;
    }
    const ok = await onAddTim({
      Nama_Anggota: timNama.trim(),
      Peran: timPeran.trim(),
      NIP_NUPTK: timNip.trim() || '-',
      No_HP: timHp.trim() || '-',
    });
    if (ok) {
      setTimNama('');
      setTimPeran('');
      setTimNip('');
      setTimHp('');
    }
  };

  const handleMpiSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!mpiJudul.trim() || !mpiMapel.trim() || !mpiPembuat.trim() || !mpiLink.trim()) {
      onNotify(
        'warning',
        'Lengkapi data wajib MPI',
        'Judul MPI, Mapel/Tema, Nama Pembuat, dan Link MPI wajib diisi.'
      );
      return;
    }
    const formattedLink = sanitizeExternalUrl(mpiLink.trim());
    if (formattedLink === '#') {
      onNotify('warning', 'Link MPI tidak valid', 'Masukkan alamat URL yang valid (https://...).');
      return;
    }

    const ok = await onAddMpi({
      Judul_MPI: mpiJudul.trim(),
      Jenis_Konten: mpiJenis,
      Mapel_Tema: mpiMapel.trim(),
      Pembuat: mpiPembuat.trim(),
      Link_MPI: formattedLink,
      Deskripsi: mpiDeskripsi.trim(),
    });
    if (ok) {
      setMpiJudul('');
      setMpiMapel('');
      setMpiPembuat('');
      setMpiLink('');
      setMpiDeskripsi('');
    }
  };

  const handleKontenSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!kJudul.trim() || !kMapel.trim() || !kPembuat.trim() || !kLink.trim()) {
      onNotify(
        'warning',
        'Lengkapi data wajib Konten',
        'Judul Konten, Mapel/Tema, Nama Pembuat, dan Link Konten wajib diisi.'
      );
      return;
    }
    const formattedLink = sanitizeExternalUrl(kLink.trim());
    if (formattedLink === '#') {
      onNotify('warning', 'Link Konten tidak valid', 'Masukkan alamat URL yang valid (https://...).');
      return;
    }

    const ok = await onAddKonten({
      Judul_Konten: kJudul.trim(),
      Jenis_Konten: kJenis,
      Mapel_Tema: kMapel.trim(),
      Pembuat: kPembuat.trim(),
      Link_Konten: formattedLink,
      Deskripsi: kDeskripsi.trim(),
    });
    if (ok) {
      setKJudul('');
      setKMapel('');
      setKPembuat('');
      setKLink('');
      setKDeskripsi('');
    }
  };

  // Unauthenticated View: Login Satpen
  if (!currentSatpen) {
    const sampleUsers = JENJANG_OPTIONS.map((lvl) =>
      db.usersSatpen.find((u) => u.Jenjang === lvl)
    ).filter((u): u is UserSatpen => Boolean(u));

    const kecamatanOptionsList = Array.from(
      new Set([...KECAMATAN_OPTIONS, loginKecamatan].filter(Boolean))
    );

    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Login Card with Jenjang (KB-SKB), Status Negeri/Swasta, Kecamatan */}
          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs lg:col-span-7">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <School className="h-5 w-5" />
              </span>
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Login Satuan Pendidikan
                </h1>
                <p className="text-xs text-slate-500">
                  Masuk dan lengkapi identitas jenjang, status sekolah, serta kecamatan Anda
                </p>
              </div>
            </div>

            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    NPSN Sekolah *
                  </label>
                  <input
                    type="text"
                    value={npsnInput}
                    onChange={(e) => handleNpsnChange(e.target.value)}
                    placeholder="Contoh: 20533812"
                    required
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Kata Sandi *
                  </label>
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Masukkan kata sandi akun"
                    required
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Jenjang, Status Sekolah, Kecamatan */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
                <p className="text-xs font-semibold text-slate-800">
                  Identitas Satuan Pendidikan (Tersimpan Otomatis Saat Login)
                </p>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Pembagian Jenjang *
                    </label>
                    <select
                      value={loginJenjang}
                      onChange={(e) => setLoginJenjang(e.target.value as Jenjang)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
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
                      value={loginStatus}
                      onChange={(e) => setLoginStatus(e.target.value as StatusSekolah)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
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
                      value={loginKecamatan}
                      onChange={(e) => setLoginKecamatan(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      {kecamatanOptionsList.map((kec) => (
                        <option key={kec} value={kec}>
                          {kec}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {loginError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <KeyRound className="h-4 w-4" />
                <span>{isSubmitting ? 'Memproses...' : 'Masuk ke Dashboard Satpen'}</span>
              </button>
            </form>
          </div>

          {/* Info & Quick Demo Access */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 lg:col-span-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Layanan Dashboard Sekolah
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Melayani seluruh jenjang KB, TK, SD, SMP, PKBM, dan SKB Negeri/Swasta se-Kota Malang
                untuk pelaporan data digitalisasi dan inventaris bantuan:
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-700">
                <li className="border-b border-slate-100 pb-2">
                  <span className="font-semibold text-slate-900">
                    01. Tim Digitalisasi, MPI & Konten Pembelajaran
                  </span>
                  <span className="block text-slate-500">
                    Pendataan anggota tim serta publikasi karya interaktif & perangkat ajar.
                  </span>
                </li>
                <li>
                  <span className="font-semibold text-slate-900">
                    02. Input Manual SOP & Sarana Bantuan
                  </span>
                  <span className="block text-slate-500">
                    Pencatatan manual Data SOP, PID, Data Laptop, Data Hardisk Eksternal, dan
                    Bantuan Lainnya.
                  </span>
                </li>
              </ul>
            </div>

            {!isConnectedToSheets && sampleUsers.length > 0 && (
              <div className="mt-5 border-t border-slate-200 pt-4">
                <p className="text-xs font-semibold text-slate-800">
                  Akun Contoh Mode Demo (klik untuk mengisi):
                </p>
                <div className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {sampleUsers.map((u) => (
                    <button
                      key={u.NPSN}
                      type="button"
                      onClick={() => {
                        setNpsnInput(u.NPSN);
                        setPasswordInput(u.Password);
                        setLoginJenjang(u.Jenjang);
                        setLoginStatus(u.Status_Sekolah);
                        setLoginKecamatan(u.Kecamatan || KECAMATAN_OPTIONS[0]);
                        setLoginError('');
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition-colors hover:border-blue-300 hover:bg-blue-50/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {u.Jenjang} · {u.Nama_Sekolah}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {u.Status_Sekolah} · Kec. {u.Kecamatan}
                        </p>
                      </div>
                      <span className="ml-2 font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                        {u.NPSN} / {u.Password}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const navGroupDigital: Array<{ id: SatpenTab; label: string; count: number; icon: typeof Users }> =
    [
      { id: 'tim', label: 'Tim Digitalisasi', count: schoolTim.length, icon: Users },
      { id: 'mpi', label: 'Konten MPI', count: schoolMpi.length, icon: MonitorPlay },
      { id: 'konten', label: 'Konten Pembelajaran', count: schoolKonten.length, icon: BookOpen },
    ];

  const navGroupManual: Array<{ id: SatpenTab; label: string; count: number; icon: typeof FileText }> =
    [
      { id: 'sop', label: 'Data SOP', count: schoolSop.length, icon: FileText },
      { id: 'pid', label: 'Data PID', count: pidCount, icon: Monitor },
      { id: 'laptop', label: 'Data Laptop', count: laptopCount, icon: Laptop },
      { id: 'hardisk', label: 'Data Hardisk Eksternal', count: hardiskCount, icon: HardDrive },
      { id: 'bantuan_lainnya', label: 'Bantuan Lainnya', count: lainnyaCount, icon: Package },
    ];

  const isManualTab = (tab: SatpenTab): tab is ManualInputTab =>
    ['sop', 'pid', 'laptop', 'hardisk', 'bantuan_lainnya'].includes(tab);

  // Authenticated School Dashboard
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Kartu Identitas Satpen */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold text-blue-700">
              Dashboard Mandiri Satuan Pendidikan · Jenjang {currentSatpen.Jenjang} ·{' '}
              {currentSatpen.Status_Sekolah}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {currentSatpen.Nama_Sekolah}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <span>
                NPSN:{' '}
                <strong className="font-mono font-semibold text-slate-900 tabular-nums">
                  {currentSatpen.NPSN}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                Kecamatan:{' '}
                <strong className="font-semibold text-slate-900">{currentSatpen.Kecamatan}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Kepala Sekolah:{' '}
                <strong className="font-semibold text-slate-900">
                  {currentSatpen.Nama_Kepala_Sekolah}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openProfileEditor}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Pencil className="h-3.5 w-3.5 text-blue-700" />
              <span>Edit Profil Satpen</span>
            </button>
            <button
              type="button"
              onClick={onSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>Sinkronkan</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Inline Edit Profile Drawer */}
        {isEditingProfile && (
          <form
            onSubmit={handleProfileSave}
            className="mt-5 rounded-xl border border-blue-200 bg-blue-50/40 p-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-900">
                Perbarui Identitas Satuan Pendidikan
              </p>
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                aria-label="Tutup edit profil"
                className="rounded p-1 text-slate-500 hover:bg-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Jenjang *</label>
                <select
                  value={editJenjang}
                  onChange={(e) => setEditJenjang(e.target.value as Jenjang)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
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
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as StatusSekolah)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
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
                  value={editKecamatan}
                  onChange={(e) => setEditKecamatan(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {Array.from(new Set([...KECAMATAN_OPTIONS, editKecamatan].filter(Boolean))).map(
                    (kec) => (
                      <option key={kec} value={kec}>
                        {kec}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Sekolah *
                </label>
                <input
                  type="text"
                  required
                  value={editNamaSekolah}
                  onChange={(e) => setEditNamaSekolah(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={editKepalaSekolah}
                  onChange={(e) => setEditKepalaSekolah(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Simpan Profil</span>
              </button>
            </div>
          </form>
        )}

        {/* School Stats Row */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-5">
          <div>
            <p className="text-xs font-medium text-slate-500">Tim Digitalisasi</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {schoolTim.length}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Konten MPI</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {schoolMpi.length}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Konten Pembelajaran</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {schoolKonten.length}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Dokumen SOP</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {schoolSop.length}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Aset & Bantuan</p>
            <p className="mt-1 font-display text-2xl font-bold text-blue-700 tabular-nums">
              {schoolBantuan.length}
            </p>
          </div>
        </div>
      </section>

      {/* Main Workspace: Sidebar + Content Viewport */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <nav
            aria-label="Menu Dashboard Satpen"
            className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-4"
          >
            <div>
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Digitalisasi & Konten
              </p>
              <div className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
                {navGroupDigital.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-blue-100' : 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Input Data Manual & Bantuan
              </p>
              <div className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
                {navGroupManual.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-blue-100' : 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>
        </aside>

        <div className="min-w-0 lg:col-span-9">
          {/* Tab 1: Tim Digitalisasi */}
          {activeTab === 'tim' && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <form
                onSubmit={handleTimSubmit}
                className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5"
              >
                <h2 className="font-display text-base font-bold text-slate-900">
                  Tambah Anggota Tim Digitalisasi
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Jumlah kiriman tidak dibatasi. Data otomatis tersimpan ke database pusat.
                </p>

                <div className="mt-5 space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Anggota *
                    </label>
                    <input
                      type="text"
                      required
                      value={timNama}
                      onChange={(e) => setTimNama(e.target.value)}
                      placeholder="Nama lengkap beserta gelar"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Peran / Jabatan di Tim *
                    </label>
                    <input
                      type="text"
                      required
                      value={timPeran}
                      onChange={(e) => setTimPeran(e.target.value)}
                      placeholder="Misal: Ketua Tim, Operator IFP, Kurator Konten"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      NIP / NUPTK
                    </label>
                    <input
                      type="text"
                      value={timNip}
                      onChange={(e) => setTimNip(e.target.value)}
                      placeholder="Nomor NIP atau NUPTK"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nomor HP / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={timHp}
                      onChange={(e) => setTimHp(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isSubmitting ? 'Menyimpan...' : 'Kirim Data Tim Digitalisasi'}</span>
                  </button>
                </div>
              </form>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Daftar Tim Digitalisasi {currentSatpen.Nama_Sekolah}
                  </h3>
                </div>
                {schoolTim.length === 0 ? (
                  <p className="px-5 py-12 text-center text-sm text-slate-500">
                    Belum ada anggota Tim Digitalisasi yang dikirim oleh sekolah Anda.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[500px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="px-4 py-3">Nama & Peran</th>
                          <th className="px-4 py-3">NIP / NUPTK</th>
                          <th className="px-4 py-3">No HP</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {schoolTim.map((row) => (
                          <tr key={row.ID}>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-900">{row.Nama_Anggota}</p>
                              <p className="text-xs text-slate-500">{row.Peran}</p>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums">
                              {row.NIP_NUPTK}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums">
                              {row.No_HP}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {confirmDeleteId === row.ID ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onDeleteTim(row.ID);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="rounded bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                                  >
                                    Hapus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(row.ID)}
                                  aria-label={`Hapus ${row.Nama_Anggota}`}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Konten MPI */}
          {activeTab === 'mpi' && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <form
                onSubmit={handleMpiSubmit}
                className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5"
              >
                <h2 className="font-display text-base font-bold text-slate-900">
                  Kirim Konten MPI Baru
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Karya MPI langsung tayang di katalog publik dan tersimpan di database pusat.
                </p>

                <div className="mt-5 space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Judul MPI *
                    </label>
                    <input
                      type="text"
                      required
                      value={mpiJudul}
                      onChange={(e) => setMpiJudul(e.target.value)}
                      placeholder="Contoh: Simulasi Siklus Air Interaktif"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Jenis / Platform *
                      </label>
                      <select
                        value={mpiJenis}
                        onChange={(e) => setMpiJenis(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                      >
                        {JENIS_MPI_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Mapel / Tema *
                      </label>
                      <input
                        type="text"
                        required
                        value={mpiMapel}
                        onChange={(e) => setMpiMapel(e.target.value)}
                        placeholder="Misal: IPAS Kelas 5"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Pembuat (Guru) *
                    </label>
                    <input
                      type="text"
                      required
                      value={mpiPembuat}
                      onChange={(e) => setMpiPembuat(e.target.value)}
                      placeholder="Nama guru penyusun MPI"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Link MPI *
                    </label>
                    <input
                      type="text"
                      required
                      value={mpiLink}
                      onChange={(e) => setMpiLink(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Deskripsi Singkat
                    </label>
                    <textarea
                      rows={3}
                      value={mpiDeskripsi}
                      onChange={(e) => setMpiDeskripsi(e.target.value)}
                      placeholder="Jelaskan cara penggunaan di IFP atau tujuan pembelajaran..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isSubmitting ? 'Menyimpan...' : 'Kirim Konten MPI'}</span>
                  </button>
                </div>
              </form>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Daftar Konten MPI Milik Sekolah ({schoolMpi.length})
                  </h3>
                </div>
                {schoolMpi.length === 0 ? (
                  <p className="px-5 py-12 text-center text-sm text-slate-500">
                    Belum ada Konten MPI yang dikirim oleh sekolah Anda.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {schoolMpi.map((item) => (
                      <div
                        key={item.ID}
                        className="flex items-start justify-between gap-4 px-5 py-4"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">
                            <span className="font-semibold text-blue-700">{item.Jenis_Konten}</span>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span>{item.Mapel_Tema}</span>
                          </p>
                          <h4 className="mt-1 text-sm font-semibold text-slate-900">
                            {item.Judul_MPI}
                          </h4>
                          <p className="mt-0.5 text-xs text-slate-600">
                            Pembuat: {item.Pembuat} · {item.Timestamp.slice(0, 10)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={sanitizeExternalUrl(item.Link_MPI)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <span>Buka</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          {confirmDeleteId === item.ID ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteMpi(item.ID);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded border border-slate-200 px-2 py-1.5 text-xs text-slate-600"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.ID)}
                              aria-label={`Hapus ${item.Judul_MPI}`}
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
          )}

          {/* Tab 3: Konten Pembelajaran */}
          {activeTab === 'konten' && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <form
                onSubmit={handleKontenSubmit}
                className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5"
              >
                <h2 className="font-display text-base font-bold text-slate-900">
                  Kirim Konten Pembelajaran Baru
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Bagikan video, modul ajar, LKPD digital, bahan tayang IFP, atau gim edukasi.
                </p>

                <div className="mt-5 space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Judul Konten *
                    </label>
                    <input
                      type="text"
                      required
                      value={kJudul}
                      onChange={(e) => setKJudul(e.target.value)}
                      placeholder="Contoh: Modul Ajar Berdiferensiasi IPAS"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Jenis Konten *
                      </label>
                      <select
                        value={kJenis}
                        onChange={(e) => setKJenis(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                      >
                        {JENIS_KONTEN_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Mapel / Tema *
                      </label>
                      <input
                        type="text"
                        required
                        value={kMapel}
                        onChange={(e) => setKMapel(e.target.value)}
                        placeholder="Misal: Bahasa Indonesia"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Pembuat (Guru) *
                    </label>
                    <input
                      type="text"
                      required
                      value={kPembuat}
                      onChange={(e) => setKPembuat(e.target.value)}
                      placeholder="Nama guru penyusun konten"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Link Konten *
                    </label>
                    <input
                      type="text"
                      required
                      value={kLink}
                      onChange={(e) => setKLink(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Deskripsi Singkat
                    </label>
                    <textarea
                      rows={3}
                      value={kDeskripsi}
                      onChange={(e) => setKDeskripsi(e.target.value)}
                      placeholder="Ringkasan materi dan sasaran kelas..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isSubmitting ? 'Menyimpan...' : 'Kirim Konten Pembelajaran'}</span>
                  </button>
                </div>
              </form>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Daftar Konten Pembelajaran Milik Sekolah ({schoolKonten.length})
                  </h3>
                </div>
                {schoolKonten.length === 0 ? (
                  <p className="px-5 py-12 text-center text-sm text-slate-500">
                    Belum ada Konten Pembelajaran yang dikirim oleh sekolah Anda.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {schoolKonten.map((item) => (
                      <div
                        key={item.ID}
                        className="flex items-start justify-between gap-4 px-5 py-4"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">
                            <span className="font-semibold text-emerald-700">
                              {item.Jenis_Konten}
                            </span>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span>{item.Mapel_Tema}</span>
                          </p>
                          <h4 className="mt-1 text-sm font-semibold text-slate-900">
                            {item.Judul_Konten}
                          </h4>
                          <p className="mt-0.5 text-xs text-slate-600">
                            Pembuat: {item.Pembuat} · {item.Timestamp.slice(0, 10)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={sanitizeExternalUrl(item.Link_Konten)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <span>Buka</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          {confirmDeleteId === item.ID ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteKonten(item.ID);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded border border-slate-200 px-2 py-1.5 text-xs text-slate-600"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.ID)}
                              aria-label={`Hapus ${item.Judul_Konten}`}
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
          )}

          {/* Tabs 4-8: Input Manual SOP, PID, Data Laptop, Data Hardisk Eksternal, Bantuan Lainnya */}
          {isManualTab(activeTab) && (
            <SatpenManualInputs
              key={activeTab}
              activeTab={activeTab}
              currentSatpen={currentSatpen}
              schoolSop={schoolSop}
              schoolBantuan={schoolBantuan}
              isSubmitting={isSubmitting}
              onSaveSop={onSaveSop}
              onDeleteSop={onDeleteSop}
              onSaveBantuan={onSaveBantuan}
              onDeleteBantuan={onDeleteBantuan}
              onNotify={onNotify}
            />
          )}
        </div>
      </div>
    </div>
  );
}
