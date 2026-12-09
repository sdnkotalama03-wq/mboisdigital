import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GraduationCap,
  MonitorPlay,
  RefreshCw,
  Repeat,
  School,
  ShieldCheck,
  Youtube,
} from 'lucide-react';
import { DEFAULT_HERO_BG, DEFAULT_HERO_SLIDES, HERO_IFP_ILLUSTRATION } from '../data/seedData';
import { DatabaseState, MAX_HERO_SLIDES, PageRoute } from '../types/mbois';
import { buildYouTubeAutoplayLoopUrl, sanitizeExternalUrl } from '../utils/youtubeHelper';

interface HomeViewProps {
  db: DatabaseState;
  isSyncing: boolean;
  isConnectedToSheets: boolean;
  onSync: () => void;
  onNavigate: (route: PageRoute) => void;
  onLmsUnavailable: () => void;
}

export function HomeView({
  db,
  isSyncing,
  isConnectedToSheets,
  onSync,
  onNavigate,
  onLmsUnavailable,
}: HomeViewProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isSlidePaused, setIsSlidePaused] = useState(false);
  const [brokenSlideIds, setBrokenSlideIds] = useState<Record<string, boolean>>({});

  const { settings, usersSatpen, timDigitalisasi, kontenMpi, kontenPembelajaran } = db;

  const heroSlides = useMemo(
    () =>
      settings.hero_slides && settings.hero_slides.length > 0
        ? settings.hero_slides.slice(0, MAX_HERO_SLIDES)
        : DEFAULT_HERO_SLIDES,
    [settings.hero_slides]
  );

  const slidesSignature = useMemo(
    () => heroSlides.map((s) => `${s.id}:${s.url}`).join('|'),
    [heroSlides]
  );

  useEffect(() => {
    setHeroImgError(false);
  }, [settings.bg_url]);

  useEffect(() => {
    setBrokenSlideIds((prev) => (Object.keys(prev).length === 0 ? prev : {}));
    setActiveSlideIndex((prev) => (prev >= heroSlides.length ? 0 : prev));
  }, [slidesSignature, heroSlides.length]);

  useEffect(() => {
    if (heroSlides.length <= 1 || isSlidePaused) return;
    const timer = window.setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % heroSlides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, isSlidePaused]);

  const currentSlide = heroSlides[activeSlideIndex] || heroSlides[0];
  const goPrevSlide = () =>
    setActiveSlideIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  const goNextSlide = () =>
    setActiveSlideIndex((prev) => (prev + 1) % heroSlides.length);

  const resolvedBg = heroImgError ? DEFAULT_HERO_BG : settings.bg_url || DEFAULT_HERO_BG;
  const rawLms = settings.lms_url?.trim();
  const lmsUrl = rawLms ? sanitizeExternalUrl(rawLms) : '';
  const youtubeEmbedUrl = buildYouTubeAutoplayLoopUrl(settings.youtube_url, true);

  const paudCount = usersSatpen.filter((u) => u.Jenjang === 'KB' || u.Jenjang === 'TK').length;
  const dikdasCount = usersSatpen.filter((u) => u.Jenjang === 'SD' || u.Jenjang === 'SMP').length;
  const pnfCount = usersSatpen.filter((u) => u.Jenjang === 'PKBM' || u.Jenjang === 'SKB').length;

  const latestMpi = [...kontenMpi].reverse().slice(0, 3);
  const latestKonten = [...kontenPembelajaran].reverse().slice(0, 3);

  return (
    <div className="flex flex-col">
      {/* Hero Section with Alun-Alun Tugu / Balai Kota Malang Backdrop */}
      <section className="relative overflow-hidden bg-slate-900">
        <img
          src={resolvedBg}
          alt="Alun-alun Tugu dan Balai Kota Malang"
          referrerPolicy="no-referrer"
          onError={() => setHeroImgError(true)}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Measured high-contrast gradient scrim for WCAG AA legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-900/82 to-slate-900/60"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            {/* Left Column: Title, Subtitle, Primary Actions */}
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-sm font-medium tracking-wide text-amber-300">
                Dinas Pendidikan dan Kebudayaan Kota Malang
              </p>
              <h1
                data-setting-key="app_title"
                className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white text-balance sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]"
              >
                {settings.app_title}
              </h1>
              <p
                data-setting-key="app_subtitle"
                className="mt-4 max-w-2xl text-lg font-medium leading-relaxed text-slate-100 sm:text-xl"
              >
                {settings.app_subtitle}
              </p>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                Pusat database dan katalog digitalisasi pembelajaran jenjang KB, TK, SD, SMP, PKBM,
                dan SKB se-Kota Malang. Terhubung 2 arah untuk pemetaan Tim Digitalisasi, Media
                Pembelajaran Interaktif, SOP, dan inventaris sarana bantuan sekolah.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('mpi')}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <span>Jelajahi Katalog MPI</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('satpen')}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
                >
                  <span>Login Satuan Pendidikan</span>
                </button>
              </div>
            </div>

            {/* Right Column: Auto-Sliding Hero Image Gallery (Max 10 Slides, Admin-Configurable) */}
            <div className="flex flex-col lg:col-span-5">
              <div
                onMouseEnter={() => setIsSlidePaused(true)}
                onMouseLeave={() => setIsSlidePaused(false)}
                onFocus={() => setIsSlidePaused(true)}
                onBlur={() => setIsSlidePaused(false)}
                className="flex h-full flex-col overflow-hidden rounded-2xl border border-white/20 bg-white shadow-xl"
              >
                <div className="group relative aspect-[4/3] w-full flex-1 overflow-hidden bg-slate-900">
                  {heroSlides.map((slide, idx) => {
                    const isActive = idx === activeSlideIndex;
                    const isBroken = Boolean(brokenSlideIds[slide.id]);
                    return (
                      <div
                        key={slide.id}
                        aria-hidden={!isActive}
                        className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                          isActive ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0'
                        }`}
                      >
                        {!isBroken ? (
                          <img
                            src={slide.url || HERO_IFP_ILLUSTRATION}
                            alt={
                              slide.caption ||
                              `Slide ${idx + 1} — Digitalisasi Pembelajaran Kota Malang`
                            }
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenSlideIds((prev) => ({ ...prev, [slide.id]: true }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-amber-50 p-8 text-center">
                            <MonitorPlay className="h-12 w-12 text-blue-700" />
                            <p className="mt-3 font-display text-base font-bold text-slate-900">
                              Kelas Digital IFP Kota Malang
                            </p>
                            <p className="mt-1 text-xs text-slate-600">
                              Gambar slide tidak dapat dimuat
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Subtle Top-Right Slide Counter */}
                  {heroSlides.length > 1 && (
                    <div className="absolute right-3 top-3 z-20 rounded-md bg-slate-950/65 px-2 py-0.5 font-mono text-[11px] font-medium text-white backdrop-blur-xs tabular-nums">
                      {activeSlideIndex + 1} / {heroSlides.length}
                    </div>
                  )}

                  {/* Prev / Next Controls */}
                  {heroSlides.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={goPrevSlide}
                        aria-label="Gambar sebelumnya"
                        className="absolute left-2.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/55 text-white opacity-0 backdrop-blur-xs transition-all hover:bg-slate-950/80 group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={goNextSlide}
                        aria-label="Gambar berikutnya"
                        className="absolute right-2.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/55 text-white opacity-0 backdrop-blur-xs transition-all hover:bg-slate-950/80 group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </>
                  )}

                  {/* Bottom Interactive Slide Indicators */}
                  {heroSlides.length > 1 && (
                    <div
                      aria-label="Navigasi slide gambar"
                      className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-center gap-1.5 bg-gradient-to-t from-slate-950/65 to-transparent px-4 pb-2.5 pt-6"
                    >
                      {heroSlides.map((slide, idx) => (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setActiveSlideIndex(idx)}
                          aria-label={`Tampilkan gambar ${idx + 1}`}
                          aria-current={idx === activeSlideIndex ? 'true' : undefined}
                          className={`h-1.5 rounded-full transition-all ${
                            idx === activeSlideIndex
                              ? 'w-6 bg-white'
                              : 'w-2 bg-white/50 hover:bg-white/80'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-200 bg-white px-5 py-3.5">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {currentSlide?.caption ||
                      'Pemanfaatan Interactive Flat Panel (IFP / PID) di Ruang Kelas'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Sinergi guru dan peserta didik KB · TK · SD · SMP · PKBM · SKB Kota Malang
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Live KPI Strip + Sync Action */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid flex-1 grid-cols-2 gap-6 sm:grid-cols-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Satpen Terdaftar</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {usersSatpen.length}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  KB/TK {paudCount} · SD/SMP {dikdasCount} · PKBM/SKB {pnfCount}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Tim Digitalisasi</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {timDigitalisasi.length}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">Anggota aktif sekolah</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Konten MPI</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {kontenMpi.length}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">Media interaktif publik</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Konten Pembelajaran</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {kontenPembelajaran.length}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">Video, modul, LKPD & IFP</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0">
              <div className="text-xs text-slate-500">
                <span className="font-medium text-slate-700">
                  {isConnectedToSheets ? 'Terhubung API Google Sheets' : 'API Google Sheets'}
                </span>
              </div>
              <button
                type="button"
                onClick={onSync}
                disabled={isSyncing}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Data'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Auto-Playing & Looping YouTube Video Section (Admin-Configurable) */}
      <section className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
                <Youtube className="h-4 w-4 text-red-600" />
                <span>Tayangan Video Beranda</span>
              </div>
              <h2
                data-setting-key="youtube_title"
                className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
              >
                {settings.youtube_title || 'Tayangan Digitalisasi Pembelajaran Kota Malang'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Video resmi dokumentasi, sosialisasi, dan praktik baik digitalisasi pembelajaran
                dengan memanfaatkan Papan Interaktif Digital di lingkungan Dinas Pendidikan dan
                Kebudayaan Kota Malang.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <Repeat className="h-3.5 w-3.5 text-blue-700" />
                  <span>Putar Otomatis & Berulang</span>
                </span>
                {settings.youtube_url && youtubeEmbedUrl && (
                  <a
                    href={sanitizeExternalUrl(settings.youtube_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                  >
                    <span>Buka di YouTube</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              {youtubeEmbedUrl ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-lg">
                  <div className="relative aspect-video w-full">
                    <iframe
                      key={youtubeEmbedUrl}
                      src={youtubeEmbedUrl}
                      title={settings.youtube_title || 'Video YouTube Beranda MBOIS Digital'}
                      className="absolute inset-0 h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />
                  </div>
                </div>
              ) : (
                <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <Youtube className="h-10 w-10 text-slate-300" />
                  <p className="mt-3 font-display text-base font-bold text-slate-800">
                    Link Video YouTube Belum Diatur
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-500">
                    Admin dapat mengisi link YouTube secara manual melalui Panel Admin pada menu
                    Pengaturan Tampilan & Video.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    <span>Atur di Panel Admin</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5 Menu Dashboard Utama */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Menu Utama Portal MBOIS Digital
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Pilih layanan sesuai peran Anda untuk mengakses katalog publik, pelaporan sekolah,
            pembelajaran LMS, atau pengelolaan data dinas.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {/* Card 1: MPI */}
          <button
            type="button"
            onClick={() => onNavigate('mpi')}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 text-left transition-all hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  <MonitorPlay className="h-5 w-5" />
                </span>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {kontenMpi.length} karya
                </span>
              </div>
              <h3 className="mt-5 font-display text-lg font-bold text-slate-900 group-hover:text-blue-700">
                MPI (Media Pembelajaran Interaktif)
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Jelajahi katalog publik media interaktif berbagai jenis aplikasi digital dan bahan
                sentuh Papan Interaktif Digital kiriman guru KB, TK, SD, SMP, PKBM, dan SKB.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700">
              <span>Buka Katalog MPI</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>

          {/* Card 2: Konten Pembelajaran */}
          <button
            type="button"
            onClick={() => onNavigate('konten')}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 text-left transition-all hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <BookOpen className="h-5 w-5" />
                </span>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {kontenPembelajaran.length} konten
                </span>
              </div>
              <h3 className="mt-5 font-display text-lg font-bold text-slate-900 group-hover:text-blue-700">
                Konten Pembelajaran
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Akses repositori video pembelajaran, modul ajar, LKPD digital, bahan tayang IFP,
                dan gim edukasi lengkap dengan fitur ekspor Excel/CSV.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700">
              <span>Lihat Semua Konten</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>

          {/* Card 3: LMS Digitalisasi */}
          {lmsUrl && lmsUrl !== '#' ? (
            <a
              href={lmsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 text-left transition-all hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                    <GraduationCap className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-medium text-emerald-700">Tautan Aktif</span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-slate-900 group-hover:text-blue-700">
                  LMS Digitalisasi
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Masuk ke portal Learning Management System resmi pelatihan dan pendampingan
                  digitalisasi pembelajaran Kota Malang.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700">
                <span>Buka Portal LMS</span>
                <ExternalLink className="h-4 w-4" />
              </span>
            </a>
          ) : (
            <button
              type="button"
              onClick={onLmsUnavailable}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 text-left transition-all hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                    <GraduationCap className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-medium text-slate-500">Dikelola Admin</span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-slate-900 group-hover:text-blue-700">
                  LMS Digitalisasi
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Akses langsung ke Learning Management System Digitalisasi Pembelajaran Kota Malang
                  sesuai tautan resmi dari Dinas.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700">
                <span>Akses LMS Digitalisasi</span>
                <ExternalLink className="h-4 w-4" />
              </span>
            </button>
          )}

          {/* Card 4: Login Satpen */}
          <button
            type="button"
            onClick={() => onNavigate('satpen')}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 text-left transition-all hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:col-span-1 lg:col-span-1"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                  <School className="h-5 w-5" />
                </span>
                <span className="text-xs font-medium text-slate-500">KB – SKB · Negeri/Swasta</span>
              </div>
              <h3 className="mt-5 font-display text-lg font-bold text-slate-900 group-hover:text-blue-700">
                Login Satpen
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Dashboard mandiri sekolah untuk input Tim Digitalisasi, MPI, Konten, serta pencatatan
                manual Data SOP, PID, Laptop, Hardisk Eksternal, dan Bantuan Lainnya.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700">
              <span>Masuk Dashboard Sekolah</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>

          {/* Card 5: Admin */}
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 text-left transition-all hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:col-span-1 lg:col-span-2"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <span className="text-xs font-medium text-slate-500">
                  Tracing Bantuan · CMS · Impor Excel
                </span>
              </div>
              <h3 className="mt-5 font-display text-lg font-bold text-slate-900 group-hover:text-blue-700">
                Menu Admin Dinas Pendidikan
              </h3>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
                Kelola Tracing Barang Bantuan (kondisi & riwayat perubahan status khusus Admin),
                analitik jenjang KB, TK, SD, SMP, PKBM dan SKB sebagai pusat data Digitalisasi
                Pembelajaran.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700">
              <span>Buka Panel Admin</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        </div>
      </section>

      {/* Latest Public Contributions Showcase */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
            {/* Latest MPI */}
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Konten MPI Terbaru
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Media Pembelajaran Interaktif terbaru dari satuan pendidikan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('mpi')}
                  className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Lihat semua
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {latestMpi.length === 0 ? (
                  <p className="py-8 text-sm text-slate-500">Belum ada kiriman MPI.</p>
                ) : (
                  latestMpi.map((item) => (
                    <div key={item.ID} className="flex items-start justify-between gap-4 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500">
                          <span className="font-semibold text-slate-700">{item.Jenjang}</span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span>{item.Jenis_Konten}</span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span>{item.Mapel_Tema}</span>
                        </p>
                        <h3 className="mt-1 text-sm font-semibold text-slate-900">
                          {item.Judul_MPI}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">
                          {item.Nama_Sekolah} — {item.Pembuat}
                        </p>
                      </div>
                      <a
                        href={sanitizeExternalUrl(item.Link_MPI)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700 whitespace-nowrap shrink-0"
                      >
                        <span>Buka</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Latest Konten Pembelajaran */}
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Konten Pembelajaran Terbaru
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Video, modul ajar, LKPD digital, dan bahan tayang IFP
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('konten')}
                  className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Lihat semua
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {latestKonten.length === 0 ? (
                  <p className="py-8 text-sm text-slate-500">
                    Belum ada kiriman konten pembelajaran.
                  </p>
                ) : (
                  latestKonten.map((item) => (
                    <div key={item.ID} className="flex items-start justify-between gap-4 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500">
                          <span className="font-semibold text-slate-700">{item.Jenjang}</span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span>{item.Jenis_Konten}</span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span>{item.Mapel_Tema}</span>
                        </p>
                        <h3 className="mt-1 text-sm font-semibold text-slate-900">
                          {item.Judul_Konten}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">
                          {item.Nama_Sekolah} — {item.Pembuat}
                        </p>
                      </div>
                      <a
                        href={sanitizeExternalUrl(item.Link_Konten)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700 whitespace-nowrap shrink-0"
                      >
                        <span>Buka</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
