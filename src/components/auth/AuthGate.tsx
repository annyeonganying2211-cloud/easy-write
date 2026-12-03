import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { fetchAuthConfigApi, AuthConfigInfo } from '../../utils/api';
import {
  Feather,
  Database,
  ShieldCheck,
  FileJson,
  Sun,
  Moon,
  Globe,
  AlertCircle,
} from 'lucide-react';

export const AuthGate: React.FC = () => {
  const { signInWithGoogle, theme, toggleTheme, language, setLanguage, t } = useApp();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfigInfo | null>(null);

  useEffect(() => {
    let active = true;
    void fetchAuthConfigApi().then((cfg) => {
      if (active) setAuthConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setErrorMessage(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setErrorMessage(err?.message || t('auth.signInError'));
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex flex-col justify-between antialiased">
      {/* Top Bar Controls */}
      <header className="w-full max-w-5xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center shadow-xs">
            <Feather className="w-4 h-4" />
          </div>
          <span className="font-editorial text-xl font-bold tracking-tight">easywrite</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'id' : 'en')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title={language === 'en' ? t('header.switchToId') : t('header.switchToEn')}
          >
            <Globe className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span className="font-mono uppercase text-[11px]">{language.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title={theme === 'light' ? t('nav.darkMode') : t('nav.lightMode')}
            aria-label={theme === 'light' ? t('nav.darkMode') : t('nav.lightMode')}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Sign-In Content */}
      <main className="flex-1 flex items-center justify-center px-6 py-8">
        <div className="w-full max-w-md bg-white dark:bg-neutral-900 border border-neutral-200/90 dark:border-neutral-800 rounded-2xl shadow-sm p-7 sm:p-8 space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-12 h-12 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center mx-auto shadow-xs">
              <Feather className="w-6 h-6" />
            </div>
            <h1 className="font-editorial text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
              easywrite
            </h1>
            <p className="text-xs font-medium uppercase tracking-wider text-amber-700 dark:text-amber-400">
              {t('auth.subtitle')}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed pt-1">
              {t('auth.desc')}
            </p>
          </div>

          {/* Core Guarantees */}
          <div className="space-y-3 pt-1">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/70 dark:border-neutral-800">
              <Database className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('auth.cloudTitle')}
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
                  {t('auth.cloudDesc')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/70 dark:border-neutral-800">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('auth.accessTitle')}
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
                  {t('auth.accessDesc')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/70 dark:border-neutral-800">
              <FileJson className="w-4 h-4 text-neutral-700 dark:text-neutral-300 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('auth.privateTitle')}
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
                  {t('auth.privateDesc')}
                </p>
              </div>
            </div>
          </div>

          {authConfig && !authConfig.configured && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2.5 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold">
                  {language === 'id'
                    ? 'Konfigurasi Google OAuth Belum Diatur'
                    : 'Google OAuth Not Configured Yet'}
                </div>
                <p className="mt-0.5 opacity-90">
                  {language === 'id'
                    ? 'Atur GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di environment variables server, lalu daftarkan Redirect URI berikut di Google Cloud Console:'
                    : 'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server environment variables, and register this Redirect URI in Google Cloud Console:'}
                </p>
                <code className="block mt-1.5 px-2 py-1 rounded bg-white/80 dark:bg-neutral-900/80 font-mono text-[10px] break-all border border-amber-200/80 dark:border-amber-800/60">
                  {authConfig.redirectUri}
                </code>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-60 transition-colors shadow-xs"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.97 3l3.18 2.47c1.86-1.71 2.93-4.23 2.93-7.23 0-.69-.06-1.36-.18-2.01z"
              />
              <path
                fill="currentColor"
                d="M12.17 21c2.65 0 4.88-.88 6.51-2.38l-3.18-2.47c-.88.59-2 .94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.38v2.54C5 18.81 8.33 21 12.17 21z"
              />
              <path
                fill="currentColor"
                d="M6.66 13.04a5.9 5.9 0 0 1 0-3.79V6.71H3.38a9.83 9.83 0 0 0 0 8.87l3.28-2.54z"
              />
              <path
                fill="currentColor"
                d="M12.17 5.2c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 2.26 14.82 1.29 12.17 1.29 8.33 1.29 5 3.48 3.38 6.71l3.28 2.54c.78-2.32 2.95-4.05 5.51-4.05z"
              />
            </svg>
            <span>{isSigningIn ? t('auth.signingIn') : t('auth.continueGoogle')}</span>
          </button>
        </div>
      </main>

      <footer className="py-4 text-center text-[11px] text-neutral-400 dark:text-neutral-500">
        easywrite · Cloudflare D1 &amp; ImageKit
      </footer>
    </div>
  );
};
