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

          {/* Official-style Sign in with Google CTA */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-medium rounded-xl bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-700/80 disabled:opacity-60 transition-colors shadow-xs cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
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
