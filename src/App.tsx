/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPortalView } from './components/AdminPortalView';
import { AdminTextEditor, TextSaveStatus } from './components/AdminTextEditor';
import { NewTracingPayload } from './components/AdminTracingBantuan';
import { CatalogView } from './components/CatalogView';
import { HomeView } from './components/HomeView';
import { Navbar } from './components/Navbar';
import { BantuanPayload, SopPayload } from './components/SatpenManualInputs';
import { SatpenPortalView, SatpenProfileUpdate } from './components/SatpenPortalView';
import { ToastContainer } from './components/ToastContainer';
import {
  LOCAL_DB_KEY,
  fetchFromAppsScript,
  generateRecordId,
  getSavedScriptUrl,
  loadLocalDatabase,
  postToAppsScript,
  resetLocalDatabase,
  saveLocalDatabase,
  saveScriptUrl,
} from './services/sheetsApi';
import {
  AppSettings,
  DataBantuanItem,
  DataSOP,
  DatabaseState,
  KondisiBarang,
  KontenMPI,
  KontenPembelajaran,
  PageRoute,
  StatusBarang,
  TimDigitalisasi,
  ToastMessage,
  ToastType,
  TracingBarangBantuan,
  UserSatpen,
} from './types/mbois';
import { formatTimestamp } from './utils/excelHelper';

const SATPEN_SESSION_KEY = 'mbois_satpen_session_npsn';
const ADMIN_SESSION_KEY = 'mbois_admin_session_active';

export default function App() {
  const [route, setRoute] = useState<PageRoute>('home');
  const [scriptUrl, setScriptUrl] = useState<string>(() => getSavedScriptUrl());
  const [db, setDb] = useState<DatabaseState>(() => loadLocalDatabase());
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [satpenNpsn, setSatpenNpsn] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(SATPEN_SESSION_KEY);
    } catch {
      return null;
    }
  });

  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isTextEditMode, setIsTextEditMode] = useState(false);
  const [textSaveStatus, setTextSaveStatus] = useState<TextSaveStatus>('idle');

  const pendingPatchRef = useRef<Partial<AppSettings>>({});
  const saveDebounceRef = useRef<number | null>(null);
  const isRemotePushingRef = useRef(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastType, title: string, message?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const currentSatpen: UserSatpen | null = satpenNpsn
    ? db.usersSatpen.find((u) => u.NPSN.trim() === satpenNpsn.trim()) || null
    : null;

  // Update browser document title dynamically when CMS title changes
  useEffect(() => {
    if (db.settings.app_title) {
      document.title = `${db.settings.app_title} — Dinas Pendidikan dan Kebudayaan Kota Malang`;
    }
  }, [db.settings.app_title]);

  // Initial sync if APPS_SCRIPT_URL is configured
  const handleSync = useCallback(
    async (overrideUrl?: string, silent = false) => {
      const targetUrl = (overrideUrl !== undefined ? overrideUrl : scriptUrl).trim();
      if (!targetUrl) {
        const local = loadLocalDatabase();
        setDb(local);
        if (!silent) {
          notify(
            'info',
            'Data demo lokal dimuat ulang',
            'Hubungkan URL Google Apps Script di Menu Admin untuk sinkronisasi Spreadsheet.'
          );
        }
        return;
      }

      setIsSyncing(true);
      try {
        const remoteDb = await fetchFromAppsScript(targetUrl);
        setDb(remoteDb);
        if (!silent) {
          notify(
            'success',
            'Sinkronisasi berhasil',
            'Seluruh sheet Google Spreadsheet telah diperbarui.'
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal terhubung ke Google Apps Script.';
        notify('error', 'Sinkronisasi gagal', msg);
      } finally {
        setIsSyncing(false);
      }
    },
    [scriptUrl, notify]
  );

  useEffect(() => {
    if (scriptUrl) {
      void handleSync(scriptUrl, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Realtime cross-tab sync via browser storage event
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === LOCAL_DB_KEY && e.newValue) {
        setDb(loadLocalDatabase());
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Realtime background sync with Google Spreadsheet (tanpa perlu re-deploy)
  useEffect(() => {
    if (!scriptUrl) return;

    const tryBackgroundSync = () => {
      if (
        document.visibilityState !== 'visible' ||
        isTextEditMode ||
        isSubmitting ||
        isRemotePushingRef.current ||
        Object.keys(pendingPatchRef.current).length > 0
      ) {
        return;
      }
      void handleSync(scriptUrl, true);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tryBackgroundSync();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(tryBackgroundSync, 25000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [scriptUrl, isTextEditMode, isSubmitting, handleSync]);

  const updateDbLocally = useCallback((updater: (prev: DatabaseState) => DatabaseState) => {
    setDb((prev) => {
      const next = updater(prev);
      saveLocalDatabase(next);
      return next;
    });
  }, []);

  const handleNavigate = (nextRoute: PageRoute) => {
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLmsUnavailable = () => {
    notify(
      'info',
      'Tautan LMS sedang disiapkan',
      'Tautan LMS Digitalisasi belum diisi oleh Admin Dinas Pendidikan dan Kebudayaan Kota Malang.'
    );
  };

  // Satpen Auth (persists Jenjang KB-SKB, Status Negeri/Swasta, Kecamatan selected at login)
  const handleSatpenLogin = async (user: UserSatpen, profilePatch: SatpenProfileUpdate) => {
    const updatedUser: UserSatpen = {
      ...user,
      Jenjang: profilePatch.Jenjang,
      Status_Sekolah: profilePatch.Status_Sekolah,
      Kecamatan: profilePatch.Kecamatan,
      Updated_At: formatTimestamp(),
    };

    const profileChanged =
      user.Jenjang !== updatedUser.Jenjang ||
      user.Status_Sekolah !== updatedUser.Status_Sekolah ||
      user.Kecamatan !== updatedUser.Kecamatan;

    if (profileChanged) {
      setIsSubmitting(true);
      try {
        if (scriptUrl) {
          await postToAppsScript(scriptUrl, 'upsertUserSatpen', updatedUser);
        }
        updateDbLocally((prev) => ({
          ...prev,
          usersSatpen: prev.usersSatpen.map((u) =>
            u.NPSN.trim() === updatedUser.NPSN.trim() ? updatedUser : u
          ),
        }));
      } catch (err) {
        notify(
          'warning',
          'Login berhasil, namun sinkron profil tertunda',
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setIsSubmitting(false);
      }
    }

    setSatpenNpsn(updatedUser.NPSN);
    try {
      sessionStorage.setItem(SATPEN_SESSION_KEY, updatedUser.NPSN);
    } catch {
      // Ignore storage restrictions
    }
    notify(
      'success',
      `Selamat datang, ${updatedUser.Nama_Sekolah}`,
      `${updatedUser.Jenjang} ${updatedUser.Status_Sekolah} · Kec. ${updatedUser.Kecamatan}`
    );
  };

  const handleUpdateSatpenProfile = async (patch: SatpenProfileUpdate): Promise<boolean> => {
    if (!currentSatpen) return false;
    const updatedUser: UserSatpen = {
      ...currentSatpen,
      Jenjang: patch.Jenjang,
      Status_Sekolah: patch.Status_Sekolah,
      Kecamatan: patch.Kecamatan,
      Nama_Sekolah: patch.Nama_Sekolah || currentSatpen.Nama_Sekolah,
      Nama_Kepala_Sekolah: patch.Nama_Kepala_Sekolah || currentSatpen.Nama_Kepala_Sekolah,
      Updated_At: formatTimestamp(),
    };
    setIsSubmitting(true);
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'upsertUserSatpen', updatedUser);
      }
      updateDbLocally((prev) => ({
        ...prev,
        usersSatpen: prev.usersSatpen.map((u) =>
          u.NPSN.trim() === updatedUser.NPSN.trim() ? updatedUser : u
        ),
      }));
      notify(
        'success',
        'Profil Satpen diperbarui',
        `${updatedUser.Jenjang} ${updatedUser.Status_Sekolah} · Kec. ${updatedUser.Kecamatan}`
      );
      return true;
    } catch (err) {
      notify('error', 'Gagal memperbarui profil', err instanceof Error ? err.message : undefined);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSatpenLogout = () => {
    setSatpenNpsn(null);
    try {
      sessionStorage.removeItem(SATPEN_SESSION_KEY);
    } catch {
      // Ignore
    }
    notify('info', 'Anda telah keluar dari Dashboard Satpen');
  };

  // Admin Auth
  const handleAdminLogin = () => {
    setIsAdminLoggedIn(true);
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    } catch {
      // Ignore
    }
    notify('success', 'Login Admin berhasil', 'Selamat datang di Panel Admin MBOIS Digital.');
  };

  const handleAdminLogout = () => {
    setIsAdminLoggedIn(false);
    setIsTextEditMode(false);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore
    }
    notify('info', 'Sesi Admin diakhiri');
  };

  const flushPendingSettingsPatch = useCallback(async () => {
    if (saveDebounceRef.current !== null) {
      window.clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }

    const patch = pendingPatchRef.current;
    if (Object.keys(patch).length === 0) return;
    pendingPatchRef.current = {};

    if (!scriptUrl) {
      setTextSaveStatus('saved');
      return;
    }

    isRemotePushingRef.current = true;
    setTextSaveStatus('saving');
    try {
      await postToAppsScript(scriptUrl, 'updateSettings', patch);
      setTextSaveStatus('saved');
    } catch (err) {
      setTextSaveStatus('error');
      notify(
        'warning',
        'Tersimpan lokal, sinkron Spreadsheet tertunda',
        err instanceof Error
          ? `${err.message} Pastikan kode Code.gs v2.0 sudah ditempel & di-deploy.`
          : 'Pastikan URL & kode Code.gs terbaru sudah aktif.'
      );
    } finally {
      isRemotePushingRef.current = false;
      // Jika ada perubahan baru yang masuk saat request berlangsung, segera kirim lagi
      if (Object.keys(pendingPatchRef.current).length > 0) {
        saveDebounceRef.current = window.setTimeout(() => {
          void flushPendingSettingsPatch();
        }, 300);
      }
    }
  }, [scriptUrl, notify]);

  const scheduleRealtimeSettingsPatch = useCallback(
    (patch: Partial<AppSettings>, immediate = false) => {
      if (!isAdminLoggedIn) return;

      // 1. Simpan instan ke state + localStorage (0ms realtime)
      updateDbLocally((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
        },
      }));

      // 2. Jika belum terhubung Spreadsheet, langsung tandai tersimpan
      if (!scriptUrl) {
        setTextSaveStatus('saved');
        return;
      }

      // 3. Gabungkan patch & kirim otomatis ke Google Spreadsheet (debounced / langsung)
      pendingPatchRef.current = {
        ...pendingPatchRef.current,
        ...patch,
      };
      setTextSaveStatus('saving');

      if (saveDebounceRef.current !== null) {
        window.clearTimeout(saveDebounceRef.current);
        saveDebounceRef.current = null;
      }

      if (immediate) {
        void flushPendingSettingsPatch();
      } else {
        saveDebounceRef.current = window.setTimeout(() => {
          void flushPendingSettingsPatch();
        }, 450);
      }
    },
    [isAdminLoggedIn, scriptUrl, updateDbLocally, flushPendingSettingsPatch]
  );

  // Flush sisa sinkronisasi teks jika user keluar/reload tab
  useEffect(() => {
    const handlePageHide = () => {
      if (Object.keys(pendingPatchRef.current).length > 0) {
        void flushPendingSettingsPatch();
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      if (saveDebounceRef.current !== null) {
        window.clearTimeout(saveDebounceRef.current);
      }
    };
  }, [flushPendingSettingsPatch]);

  const handleToggleTextEditMode = useCallback(
    (next: boolean) => {
      if (!isAdminLoggedIn) {
        setIsTextEditMode(false);
        return;
      }
      if (!next) {
        void flushPendingSettingsPatch();
      }
      setIsTextEditMode(next);
      if (next) {
        notify(
          'info',
          'Mode Edit Teks Aktif',
          'Klik tulisan mana saja di halaman. Setiap perubahan langsung tersimpan otomatis secara realtime.'
        );
      }
    },
    [isAdminLoggedIn, flushPendingSettingsPatch, notify]
  );

  const handleLaunchTextEditOnRoute = (targetRoute: PageRoute) => {
    if (!isAdminLoggedIn) return;
    setRoute(targetRoute);
    setIsTextEditMode(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify(
      'info',
      'Mode Edit Teks Aktif',
      'Klik langsung tulisan mana saja di halaman ini. Perubahan tersimpan otomatis secara realtime.'
    );
  };

  // 2-Way Mutations
  const handleSaveScriptUrl = async (newUrl: string) => {
    const cleaned = newUrl.trim();
    saveScriptUrl(cleaned);
    setScriptUrl(cleaned);
    if (!cleaned) {
      notify(
        'info',
        'Mode Demo Lokal aktif',
        'URL Apps Script dikosongkan. Menggunakan penyimpanan lokal.'
      );
      return;
    }
    await handleSync(cleaned, false);
  };

  const handleResetDemoData = () => {
    const fresh = resetLocalDatabase();
    setDb(fresh);
    notify(
      'success',
      'Data contoh lokal dipulihkan',
      'Seluruh data sampel KB, TK, SD, SMP, PKBM, SKB dan Tracing telah direset.'
    );
  };

  const handleSaveSettings = async (newSettings: AppSettings) => {
    if (!isAdminLoggedIn) {
      notify('error', 'Akses ditolak', 'Hanya Admin yang dapat mengubah pengaturan tampilan.');
      return;
    }
    // Optimistic local save agar tampilan langsung tersimpan
    updateDbLocally((prev) => ({
      ...prev,
      settings: {
        ...newSettings,
        site_texts: newSettings.site_texts ?? prev.settings.site_texts ?? {},
      },
    }));

    if (!scriptUrl) {
      notify(
        'success',
        'Pengaturan tampilan & video disimpan',
        'Perubahan tersimpan otomatis di penyimpanan lokal.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await postToAppsScript(scriptUrl, 'updateSettings', newSettings);
      notify(
        'success',
        'Pengaturan tampilan & video disimpan',
        'Tersimpan realtime ke sheet Settings Google Spreadsheet.'
      );
    } catch (err) {
      notify(
        'warning',
        'Tersimpan lokal, gagal sinkron Spreadsheet',
        err instanceof Error
          ? `${err.message} Pastikan kode Code.gs v2.0 sudah ditempel & di-deploy.`
          : undefined
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveSiteTexts = useCallback(
    async (nextTexts: Record<string, string>, immediate = false) => {
      if (!isAdminLoggedIn) {
        notify('error', 'Akses ditolak', 'Edit teks aplikasi hanya dapat dilakukan oleh Admin.');
        return;
      }
      scheduleRealtimeSettingsPatch({ site_texts: nextTexts }, immediate);
    },
    [isAdminLoggedIn, notify, scheduleRealtimeSettingsPatch]
  );

  const handleSaveSettingText = useCallback(
    async (
      key: 'app_title' | 'app_subtitle' | 'youtube_title',
      value: string,
      immediate = false
    ) => {
      if (!isAdminLoggedIn) {
        notify('error', 'Akses ditolak', 'Edit teks aplikasi hanya dapat dilakukan oleh Admin.');
        return;
      }
      scheduleRealtimeSettingsPatch({ [key]: value }, immediate);
    },
    [isAdminLoggedIn, notify, scheduleRealtimeSettingsPatch]
  );

  const handleUpsertUser = async (user: UserSatpen): Promise<boolean> => {
    if (!isAdminLoggedIn) return false;
    setIsSubmitting(true);
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'upsertUserSatpen', user);
      }
      updateDbLocally((prev) => {
        const exists = prev.usersSatpen.some((u) => u.NPSN.trim() === user.NPSN.trim());
        const usersSatpen = exists
          ? prev.usersSatpen.map((u) => (u.NPSN.trim() === user.NPSN.trim() ? user : u))
          : [...prev.usersSatpen, user];
        return { ...prev, usersSatpen };
      });
      notify('success', 'Akun Satpen tersimpan', `${user.Nama_Sekolah} (${user.NPSN})`);
      return true;
    } catch (err) {
      notify('error', 'Gagal menyimpan akun Satpen', err instanceof Error ? err.message : undefined);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (npsn: string) => {
    if (!isAdminLoggedIn) return;
    setIsSubmitting(true);
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'deleteUserSatpen', { NPSN: npsn });
      }
      updateDbLocally((prev) => ({
        ...prev,
        usersSatpen: prev.usersSatpen.filter((u) => u.NPSN.trim() !== npsn.trim()),
      }));
      notify('success', 'Akun Satpen dihapus', `NPSN ${npsn} telah dihapus dari daftar.`);
    } catch (err) {
      notify('error', 'Gagal menghapus akun Satpen', err instanceof Error ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBatchImportUsers = async (users: UserSatpen[]): Promise<boolean> => {
    if (!isAdminLoggedIn) return false;
    setIsSubmitting(true);
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'batchImportUsers', { users });
      }
      updateDbLocally((prev) => {
        const map = new Map<string, UserSatpen>();
        prev.usersSatpen.forEach((u) => map.set(u.NPSN.trim(), u));
        users.forEach((u) => map.set(u.NPSN.trim(), u));
        return { ...prev, usersSatpen: Array.from(map.values()) };
      });
      notify(
        'success',
        `${users.length} akun Satpen berhasil diimpor`,
        scriptUrl ? 'Tersimpan otomatis ke sheet Users_Satpen.' : 'Tersimpan ke database lokal.'
      );
      return true;
    } catch (err) {
      notify('error', 'Gagal mengimpor Excel', err instanceof Error ? err.message : undefined);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddTim = async (
    data: Omit<TimDigitalisasi, 'ID' | 'Timestamp' | 'NPSN' | 'Nama_Sekolah' | 'Jenjang'>
  ): Promise<boolean> => {
    if (!currentSatpen) return false;
    setIsSubmitting(true);
    const record: TimDigitalisasi = {
      ID: generateRecordId('TIM'),
      Timestamp: formatTimestamp(),
      NPSN: currentSatpen.NPSN,
      Nama_Sekolah: currentSatpen.Nama_Sekolah,
      Jenjang: currentSatpen.Jenjang,
      ...data,
    };
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'addTimDigitalisasi', record);
      }
      updateDbLocally((prev) => ({
        ...prev,
        timDigitalisasi: [...prev.timDigitalisasi, record],
      }));
      notify('success', 'Anggota Tim Digitalisasi tersimpan', record.Nama_Anggota);
      return true;
    } catch (err) {
      notify('error', 'Gagal mengirim Tim Digitalisasi', err instanceof Error ? err.message : undefined);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTim = async (id: string) => {
    setIsSubmitting(true);
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'deleteTimDigitalisasi', { ID: id });
      }
      updateDbLocally((prev) => ({
        ...prev,
        timDigitalisasi: prev.timDigitalisasi.filter((t) => t.ID !== id),
      }));
      notify('success', 'Data Tim Digitalisasi dihapus');
    } catch (err) {
      notify('error', 'Gagal menghapus data', err instanceof Error ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddMpi = async (
    data: Omit<KontenMPI, 'ID' | 'Timestamp' | 'NPSN' | 'Nama_Sekolah' | 'Jenjang'>
  ): Promise<boolean> => {
    if (!currentSatpen) return false;
    setIsSubmitting(true);
    const record: KontenMPI = {
      ID: generateRecordId('MPI'),
      Timestamp: formatTimestamp(),
      NPSN: currentSatpen.NPSN,
      Nama_Sekolah: currentSatpen.Nama_Sekolah,
      Jenjang: currentSatpen.Jenjang,
      ...data,
    };
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'addKontenMpi', record);
      }
      updateDbLocally((prev) => ({
        ...prev,
        kontenMpi: [...prev.kontenMpi, record],
      }));
      notify(
        'success',
        'Konten MPI berhasil dikirim',
        'Karya langsung tayang di Dashboard Sekolah dan Katalog Publik MPI.'
      );
      return true;
    } catch (err) {
      notify('error', 'Gagal mengirim Konten MPI', err instanceof Error ? err.message : undefined);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteMpi = async (id: string) => {
    setIsSubmitting(true);
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'deleteKontenMpi', { ID: id });
      }
      updateDbLocally((prev) => ({
        ...prev,
        kontenMpi: prev.kontenMpi.filter((m) => m.ID !== id),
      }));
      notify('success', 'Konten MPI dihapus');
    } catch (err) {
      notify('error', 'Gagal menghapus Konten MPI', err instanceof Error ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddKonten = async (
    data: Omit<KontenPembelajaran, 'ID' | 'Timestamp' | 'NPSN' | 'Nama_Sekolah' | 'Jenjang'>
  ): Promise<boolean> => {
    if (!currentSatpen) return false;
    setIsSubmitting(true);
    const record: KontenPembelajaran = {
      ID: generateRecordId('KPB'),
      Timestamp: formatTimestamp(),
      NPSN: currentSatpen.NPSN,
      Nama_Sekolah: currentSatpen.Nama_Sekolah,
      Jenjang: currentSatpen.Jenjang,
      ...data,
    };
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'addKontenPembelajaran', record);
      }
      updateDbLocally((prev) => ({
        ...prev,
        kontenPembelajaran: [...prev.kontenPembelajaran, record],
      }));
      notify(
        'success',
        'Konten Pembelajaran berhasil dikirim',
        'Konten langsung tampil di Dashboard Sekolah dan Katalog Publik.'
      );
      return true;
    } catch (err) {
      notify(
        'error',
        'Gagal mengirim Konten Pembelajaran',
        err instanceof Error ? err.message : undefined
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteKonten = async (id: string) => {
    setIsSubmitting(true);
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'deleteKontenPembelajaran', { ID: id });
      }
      updateDbLocally((prev) => ({
        ...prev,
        kontenPembelajaran: prev.kontenPembelajaran.filter((k) => k.ID !== id),
      }));
      notify('success', 'Konten Pembelajaran dihapus');
    } catch (err) {
      notify('error', 'Gagal menghapus konten', err instanceof Error ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Manual Data SOP CRUD
  const handleSaveSop = async (data: SopPayload, editId?: string): Promise<boolean> => {
    if (!currentSatpen) return false;
    setIsSubmitting(true);
    const record: DataSOP = {
      ID: editId || generateRecordId('SOP'),
      Timestamp: formatTimestamp(),
      NPSN: currentSatpen.NPSN,
      Nama_Sekolah: currentSatpen.Nama_Sekolah,
      Jenjang: currentSatpen.Jenjang,
      Status_Sekolah: currentSatpen.Status_Sekolah,
      Kecamatan: currentSatpen.Kecamatan,
      ...data,
    };
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'upsertDataSop', record);
      }
      updateDbLocally((prev) => {
        const exists = prev.dataSop.some((s) => s.ID === record.ID);
        return {
          ...prev,
          dataSop: exists
            ? prev.dataSop.map((s) => (s.ID === record.ID ? record : s))
            : [...prev.dataSop, record],
        };
      });
      notify('success', editId ? 'Data SOP diperbarui' : 'Data SOP tersimpan', record.Judul_SOP);
      return true;
    } catch (err) {
      notify('error', 'Gagal menyimpan Data SOP', err instanceof Error ? err.message : undefined);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSop = async (id: string) => {
    setIsSubmitting(true);
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'deleteDataSop', { ID: id });
      }
      updateDbLocally((prev) => ({
        ...prev,
        dataSop: prev.dataSop.filter((s) => s.ID !== id),
      }));
      notify('success', 'Data SOP dihapus');
    } catch (err) {
      notify('error', 'Gagal menghapus Data SOP', err instanceof Error ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Manual Data Bantuan CRUD (PID, Laptop, Hardisk Eksternal, Bantuan Lainnya)
  // Automatically registers newly added items into Admin's Tracing Barang Bantuan list
  const handleSaveBantuan = async (data: BantuanPayload, editId?: string): Promise<boolean> => {
    if (!currentSatpen) return false;
    setIsSubmitting(true);
    const now = formatTimestamp();
    const record: DataBantuanItem = {
      ID: editId || generateRecordId('BNT'),
      Timestamp: now,
      NPSN: currentSatpen.NPSN,
      Nama_Sekolah: currentSatpen.Nama_Sekolah,
      Jenjang: currentSatpen.Jenjang,
      Status_Sekolah: currentSatpen.Status_Sekolah,
      Kecamatan: currentSatpen.Kecamatan,
      ...data,
    };

    const existingLinkedTracing = db.tracingBantuan.find((t) => t.Bantuan_ID === record.ID);
    const newTracing: TracingBarangBantuan | null = !existingLinkedTracing
      ? {
          ID: generateRecordId('TRC'),
          Bantuan_ID: record.ID,
          Kode_Inventaris: `INV-${record.Kategori.slice(0, 3).toUpperCase()}-${record.Tahun_Perolehan}-${record.ID.slice(-4)}`,
          Kategori: record.Kategori,
          Nama_Barang: record.Nama_Barang,
          Merek_Tipe: record.Merek_Tipe,
          Nomor_Seri: record.Nomor_Seri,
          Jumlah_Unit: record.Jumlah_Unit,
          NPSN: record.NPSN,
          Nama_Sekolah: record.Nama_Sekolah,
          Jenjang: record.Jenjang,
          Status_Sekolah: record.Status_Sekolah,
          Kecamatan: record.Kecamatan,
          Tahun_Bantuan: record.Tahun_Perolehan,
          Kondisi_Barang: 'Baik',
          Status_Barang: 'Diterima Sekolah',
          Catatan_Admin: `Tercatat otomatis dari input manual ${record.Nama_Sekolah}. Menunggu verifikasi Admin.`,
          Updated_At: now,
          Updated_By: 'sistem-input-satpen',
          Riwayat_Perubahan: [
            {
              timestamp: now,
              kondisi_lama: '-',
              kondisi_baru: 'Baik',
              status_lama: '-',
              status_baru: 'Diterima Sekolah',
              catatan: `Entri awal dari input manual sekolah (${record.Sumber_Bantuan}).`,
              admin: 'sistem-input-satpen',
            },
          ],
        }
      : null;

    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'upsertDataBantuan', record);
        if (newTracing) {
          await postToAppsScript(scriptUrl, 'upsertTracingBantuan', newTracing);
        }
      }
      updateDbLocally((prev) => {
        const exists = prev.dataBantuan.some((b) => b.ID === record.ID);
        const dataBantuan = exists
          ? prev.dataBantuan.map((b) => (b.ID === record.ID ? record : b))
          : [...prev.dataBantuan, record];

        let tracingBantuan = prev.tracingBantuan;
        if (newTracing) {
          tracingBantuan = [...prev.tracingBantuan, newTracing];
        } else if (existingLinkedTracing) {
          tracingBantuan = prev.tracingBantuan.map((t) =>
            t.Bantuan_ID === record.ID
              ? {
                  ...t,
                  Nama_Barang: record.Nama_Barang,
                  Merek_Tipe: record.Merek_Tipe,
                  Nomor_Seri: record.Nomor_Seri,
                  Jumlah_Unit: record.Jumlah_Unit,
                  Tahun_Bantuan: record.Tahun_Perolehan,
                  Nama_Sekolah: record.Nama_Sekolah,
                  Jenjang: record.Jenjang,
                  Status_Sekolah: record.Status_Sekolah,
                  Kecamatan: record.Kecamatan,
                }
              : t
          );
        }
        return { ...prev, dataBantuan, tracingBantuan };
      });
      notify(
        'success',
        editId ? `Data ${record.Kategori} diperbarui` : `Data ${record.Kategori} tersimpan`,
        record.Nama_Barang
      );
      return true;
    } catch (err) {
      notify(
        'error',
        `Gagal menyimpan data ${record.Kategori}`,
        err instanceof Error ? err.message : undefined
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteBantuan = async (id: string) => {
    setIsSubmitting(true);
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'deleteDataBantuan', { ID: id });
      }
      updateDbLocally((prev) => ({
        ...prev,
        dataBantuan: prev.dataBantuan.filter((b) => b.ID !== id),
      }));
      notify('success', 'Data bantuan dihapus');
    } catch (err) {
      notify('error', 'Gagal menghapus data bantuan', err instanceof Error ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  // STRICT ADMIN-ONLY: Tracing Barang Bantuan CRUD & Status/Condition Change Log
  const handleAddTracing = async (payload: NewTracingPayload): Promise<boolean> => {
    if (!isAdminLoggedIn) {
      notify('error', 'Akses ditolak', 'Hanya Admin yang dapat menambahkan data Tracing.');
      return false;
    }
    setIsSubmitting(true);
    const now = formatTimestamp();
    const adminName = db.settings.admin_user || 'admin';
    const record: TracingBarangBantuan = {
      ID: generateRecordId('TRC'),
      Bantuan_ID: '',
      ...payload,
      Updated_At: now,
      Updated_By: adminName,
      Riwayat_Perubahan: [
        {
          timestamp: now,
          kondisi_lama: '-',
          kondisi_baru: payload.Kondisi_Barang,
          status_lama: '-',
          status_baru: payload.Status_Barang,
          catatan: payload.Catatan_Admin,
          admin: adminName,
        },
      ],
    };
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'upsertTracingBantuan', record);
      }
      updateDbLocally((prev) => ({
        ...prev,
        tracingBantuan: [...prev.tracingBantuan, record],
      }));
      notify('success', 'Data Tracing barang ditambahkan', record.Nama_Barang);
      return true;
    } catch (err) {
      notify('error', 'Gagal menambah Tracing', err instanceof Error ? err.message : undefined);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateTracingStatus = async (
    id: string,
    kondisiBaru: KondisiBarang,
    statusBaru: StatusBarang,
    catatan: string
  ): Promise<boolean> => {
    if (!isAdminLoggedIn) {
      notify(
        'error',
        'Akses ditolak',
        'Perubahan kondisi dan status barang hanya dapat dilakukan oleh Admin.'
      );
      return false;
    }
    const existing = db.tracingBantuan.find((t) => t.ID === id);
    if (!existing) return false;

    setIsSubmitting(true);
    const now = formatTimestamp();
    const adminName = db.settings.admin_user || 'admin';
    const updated: TracingBarangBantuan = {
      ...existing,
      Kondisi_Barang: kondisiBaru,
      Status_Barang: statusBaru,
      Catatan_Admin: catatan,
      Updated_At: now,
      Updated_By: adminName,
      Riwayat_Perubahan: [
        ...existing.Riwayat_Perubahan,
        {
          timestamp: now,
          kondisi_lama: existing.Kondisi_Barang,
          kondisi_baru: kondisiBaru,
          status_lama: existing.Status_Barang,
          status_baru: statusBaru,
          catatan,
          admin: adminName,
        },
      ],
    };

    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'upsertTracingBantuan', updated);
      }
      updateDbLocally((prev) => ({
        ...prev,
        tracingBantuan: prev.tracingBantuan.map((t) => (t.ID === id ? updated : t)),
      }));
      notify(
        'success',
        'Kondisi & status barang diperbarui',
        `${updated.Nama_Barang}: ${kondisiBaru} · ${statusBaru}`
      );
      return true;
    } catch (err) {
      notify(
        'error',
        'Gagal memperbarui status barang',
        err instanceof Error ? err.message : undefined
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTracing = async (id: string) => {
    if (!isAdminLoggedIn) {
      notify('error', 'Akses ditolak', 'Hanya Admin yang dapat menghapus data Tracing.');
      return;
    }
    setIsSubmitting(true);
    try {
      if (scriptUrl) {
        await postToAppsScript(scriptUrl, 'deleteTracingBantuan', { ID: id });
      }
      updateDbLocally((prev) => ({
        ...prev,
        tracingBantuan: prev.tracingBantuan.filter((t) => t.ID !== id),
      }));
      notify('success', 'Data Tracing barang bantuan dihapus');
    } catch (err) {
      notify('error', 'Gagal menghapus Tracing', err instanceof Error ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div id="mbois-app-root" className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar
        settings={db.settings}
        activeRoute={route}
        currentSatpen={currentSatpen}
        onNavigate={handleNavigate}
        onLmsUnavailable={handleLmsUnavailable}
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomeView
            db={db}
            isSyncing={isSyncing}
            isConnectedToSheets={Boolean(scriptUrl)}
            onSync={() => void handleSync()}
            onNavigate={handleNavigate}
            onLmsUnavailable={handleLmsUnavailable}
          />
        )}

        {route === 'mpi' && (
          <CatalogView
            mode="mpi"
            mpiItems={db.kontenMpi}
            isSyncing={isSyncing}
            onSync={() => void handleSync()}
            onNotify={notify}
          />
        )}

        {route === 'konten' && (
          <CatalogView
            mode="konten"
            kontenItems={db.kontenPembelajaran}
            isSyncing={isSyncing}
            onSync={() => void handleSync()}
            onNotify={notify}
          />
        )}

        {route === 'satpen' && (
          <SatpenPortalView
            db={db}
            currentSatpen={currentSatpen}
            isConnectedToSheets={Boolean(scriptUrl)}
            isSyncing={isSyncing}
            isSubmitting={isSubmitting}
            onLogin={handleSatpenLogin}
            onUpdateSatpenProfile={handleUpdateSatpenProfile}
            onLogout={handleSatpenLogout}
            onSync={() => void handleSync()}
            onAddTim={handleAddTim}
            onDeleteTim={handleDeleteTim}
            onAddMpi={handleAddMpi}
            onDeleteMpi={handleDeleteMpi}
            onAddKonten={handleAddKonten}
            onDeleteKonten={handleDeleteKonten}
            onSaveSop={handleSaveSop}
            onDeleteSop={handleDeleteSop}
            onSaveBantuan={handleSaveBantuan}
            onDeleteBantuan={handleDeleteBantuan}
            onNotify={notify}
          />
        )}

        {route === 'admin' && (
          <AdminPortalView
            db={db}
            isAdminLoggedIn={isAdminLoggedIn}
            isTextEditMode={isTextEditMode}
            textSaveStatus={textSaveStatus}
            scriptUrl={scriptUrl}
            isSyncing={isSyncing}
            isSubmitting={isSubmitting}
            onAdminLogin={handleAdminLogin}
            onAdminLogout={handleAdminLogout}
            onToggleTextEditMode={handleToggleTextEditMode}
            onLaunchTextEditOnRoute={handleLaunchTextEditOnRoute}
            onSaveSiteTexts={handleSaveSiteTexts}
            onSaveSettingText={handleSaveSettingText}
            onSync={() => void handleSync()}
            onSaveScriptUrl={handleSaveScriptUrl}
            onResetDemoData={handleResetDemoData}
            onSaveSettings={handleSaveSettings}
            onUpsertUser={handleUpsertUser}
            onDeleteUser={handleDeleteUser}
            onBatchImportUsers={handleBatchImportUsers}
            onDeleteTim={handleDeleteTim}
            onDeleteMpi={handleDeleteMpi}
            onDeleteKonten={handleDeleteKonten}
            onDeleteSop={handleDeleteSop}
            onDeleteBantuan={handleDeleteBantuan}
            onAddTracing={handleAddTracing}
            onUpdateTracingStatus={handleUpdateTracingStatus}
            onDeleteTracing={handleDeleteTracing}
            onNotify={notify}
          />
        )}
      </main>

      {/* Clean Institutional Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <p className="font-semibold text-slate-800">
              {db.settings.app_title} — Dinas Pendidikan dan Kebudayaan Kota Malang
            </p>
            <p data-setting-key="app_subtitle" className="mt-0.5">
              {db.settings.app_subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('mpi')}
              className="hover:text-slate-900"
            >
              Katalog MPI
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('konten')}
              className="hover:text-slate-900"
            >
              Konten Pembelajaran
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('satpen')}
              className="hover:text-slate-900"
            >
              Portal Satpen
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="hover:text-slate-900"
            >
              Admin Dinas
            </button>
          </div>
        </div>
        <div className="border-t border-slate-100 bg-slate-50">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
            <p>
              © {new Date().getFullYear()} Dinas Pendidikan dan Kebudayaan Kota Malang
            </p>
            <p className="font-medium text-slate-700">
              PIC: Lutvi Awan Amin
            </p>
          </div>
        </div>
      </footer>

      <AdminTextEditor
        rootId="mbois-app-root"
        isAdminLoggedIn={isAdminLoggedIn}
        isTextEditMode={isTextEditMode}
        onToggleTextEditMode={handleToggleTextEditMode}
        siteTexts={db.settings.site_texts || {}}
        onSaveSiteTexts={handleSaveSiteTexts}
        onSaveSettingText={handleSaveSettingText}
        onFlushPendingSave={flushPendingSettingsPatch}
        textSaveStatus={textSaveStatus}
        isConnectedToSheets={Boolean(scriptUrl)}
        currentRoute={route}
        onNavigate={handleNavigate}
        isSubmitting={isSubmitting}
      />

      <div data-no-text-edit="true">
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    </div>
  );
}
