import { useEffect, useState } from 'react';
import { ExternalLink, Menu, Shield, X } from 'lucide-react';
import { DEFAULT_LOGO_URL } from '../data/seedData';
import { AppSettings, PageRoute, UserSatpen } from '../types/mbois';
import { sanitizeExternalUrl } from '../utils/youtubeHelper';

interface NavbarProps {
  settings: AppSettings;
  activeRoute: PageRoute;
  currentSatpen: UserSatpen | null;
  onNavigate: (route: PageRoute) => void;
  onLmsUnavailable: () => void;
}

export function Navbar({
  settings,
  activeRoute,
  currentSatpen,
  onNavigate,
  onLmsUnavailable,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [settings.logo_url]);

  const rawLms = settings.lms_url?.trim();
  const lmsUrl = rawLms ? sanitizeExternalUrl(rawLms) : '';
  const resolvedLogo = logoError ? DEFAULT_LOGO_URL : settings.logo_url || DEFAULT_LOGO_URL;

  const handleNavClick = (route: PageRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  const linkClass = (route: PageRoute) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 ${
      activeRoute === route
        ? 'text-blue-700 border-b-2 border-blue-700'
        : 'text-slate-600 hover:text-slate-900 border-b-2 border-transparent'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand mark (Logo + single-line wordmark) */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
        >
          {resolvedLogo ? (
            <img
              src={resolvedLogo}
              alt="Logo Pemkot Malang"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-10 w-10 shrink-0 object-contain"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white">
              <Shield className="h-5 w-5" />
            </span>
          )}
          <span
            data-setting-key="app_title"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {settings.app_title || 'MBOIS Digital'}
          </span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7"
        >
          <button type="button" onClick={() => handleNavClick('home')} className={linkClass('home')}>
            Beranda
          </button>
          <button type="button" onClick={() => handleNavClick('mpi')} className={linkClass('mpi')}>
            MPI
          </button>
          <button type="button" onClick={() => handleNavClick('konten')} className={linkClass('konten')}>
            Konten Pembelajaran
          </button>
          {lmsUrl ? (
            <a
              href={lmsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-blue-700 whitespace-nowrap shrink-0 pb-0.5 border-b-2 border-transparent"
            >
              <span>LMS Digitalisasi</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={onLmsUnavailable}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-blue-700 whitespace-nowrap shrink-0 pb-0.5 border-b-2 border-transparent"
            >
              <span>LMS Digitalisasi</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          )}
          <button type="button" onClick={() => handleNavClick('admin')} className={linkClass('admin')}>
            Admin
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('satpen')}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            {currentSatpen ? 'Dashboard Satpen' : 'Login Satpen'}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                activeRoute === 'home' ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('mpi')}
              className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                activeRoute === 'mpi' ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              MPI (Media Pembelajaran Interaktif)
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('konten')}
              className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                activeRoute === 'konten' ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Konten Pembelajaran
            </button>
            {lmsUrl ? (
              <a
                href={lmsUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <span>LMS Digitalisasi</span>
                <ExternalLink className="h-4 w-4 text-slate-400" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLmsUnavailable();
                }}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <span>LMS Digitalisasi</span>
                <ExternalLink className="h-4 w-4 text-slate-400" />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                activeRoute === 'admin' ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Admin
            </button>
            <div className="mt-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => handleNavClick('satpen')}
                className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-blue-800"
              >
                {currentSatpen ? `Dashboard ${currentSatpen.Nama_Sekolah}` : 'Login Satpen'}
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
