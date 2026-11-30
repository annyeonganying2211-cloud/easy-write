import React, { useState } from 'react';
import { Feather, BookOpen, ShieldCheck, Cloud, AlertCircle, Globe } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AuthGate: React.FC = () => {
  const { signInWithGoogle, language, setLanguage, t } = useApp();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        setError(null);
      } else {
        setError(err?.message || t('auth.signInError'));
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xl overflow-hidden">
        <div className="p-8 space-y-6 relative">
          {/* Language Switcher Top Right */}
          <div className="absolute top-4 right-4 flex items-center rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 p-0.5 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2 py-1 rounded-md transition-colors ${
                language === 'en'
                  ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('id')}
              className={`px-2 py-1 rounded-md transition-colors ${
                language === 'id'
                  ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              ID
            </button>
          </div>

          {/* Brand Header */}
          <div className="flex flex-col items-center text-center space-y-3 pt-2">
            <div className="w-12 h-12 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center shadow-sm">
              <Feather className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-editorial text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
                easywrite
              </h1>
              <p className="text-xs uppercase tracking-widest text-neutral-400 dark:text-neutral-500 mt-1">
                {t('auth.subtitle')}
              </p>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-xs pt-1">
              {t('auth.desc')}
            </p>
          </div>

          {/* Highlights */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-100 dark:border-neutral-800">
              <Cloud className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div className="text-xs">
                <div className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {t('auth.cloudTitle')}
                </div>
                <div className="text-neutral-500 mt-0.5">{t('auth.cloudDesc')}</div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-100 dark:border-neutral-800">
              <BookOpen className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div className="text-xs">
                <div className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {t('auth.accessTitle')}
                </div>
                <div className="text-neutral-500 mt-0.5">{t('auth.accessDesc')}</div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-100 dark:border-neutral-800">
              <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div className="text-xs">
                <div className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {t('auth.privateTitle')}
                </div>
                <div className="text-neutral-500 mt-0.5">{t('auth.privateDesc')}</div>
              </div>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Google Sign-In CTA */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-60 transition-colors shadow-sm cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.96 3v2.49h3.17c1.86-1.71 2.93-4.23 2.93-7.23 0-.42-.04-.83-.13-1.24z"
              />
              <path
                fill="currentColor"
                d="M12.17 21c2.65 0 4.88-.88 6.5-2.38l-3.17-2.49c-.88.59-2 .94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.38v2.56C5.01 18.82 8.33 21 12.17 21z"
              />
              <path
                fill="currentColor"
                d="M6.66 13.02c-.2-.59-.31-1.22-.31-1.87s.11-1.28.31-1.87V6.72H3.38A8.99 8.99 0 0 0 2.17 11.15c0 1.45.35 2.82.97 4.04l3.52-2.17z"
              />
              <path
                fill="currentColor"
                d="M12.17 5.23c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 2.29 14.82 1.3 12.17 1.3 8.33 1.3 5.01 3.48 3.38 6.72l3.28 2.56c.78-2.32 2.95-4.05 5.51-4.05z"
              />
            </svg>
            <span>{isSigningIn ? t('auth.signingIn') : t('auth.continueGoogle')}</span>
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-400">
            <Globe className="w-3.5 h-3.5" />
            <span>{language === 'en' ? 'English · Bahasa Indonesia' : 'Bahasa Indonesia · English'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
