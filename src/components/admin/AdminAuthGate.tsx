import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  MailCheck,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  ADMIN_SESSION_STORAGE_KEY,
  requestAdminPasswordReset,
  signInKananaAdmin,
  type AdminSessionData,
  type AdminSignInErrorCode,
} from '../../lib/supabase';
import type { SiteLang } from '../../context/SiteDataContext';

export interface AdminAuthGateProps {
  language: SiteLang;
  brandLogo?: string;
  companyName: string;
  isRestoringSession: boolean;
  onAuthenticated: (session: AdminSessionData) => void;
  onSwitchLanguage: (targetLang: SiteLang) => void;
}

type AuthGateMode = 'signin' | 'forgot';

function mapSignInError(code: AdminSignInErrorCode | undefined, language: SiteLang): string {
  const isAr = language === 'ar';
  switch (code) {
    case 'not_in_admin_users':
      return isAr
        ? 'هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.'
        : 'This account is not authorized for admin access.';
    case 'network_error':
      return isAr
        ? 'تعذر الاتصال بخدمة المصادقة. يرجى المحاولة مرة أخرى.'
        : 'Unable to reach authentication service. Please try again.';
    case 'invalid_credentials':
    default:
      return isAr
        ? 'اسم المستخدم أو كلمة المرور غير صحيحة.'
        : 'Invalid username, email, or password.';
  }
}

function mapResetError(rawError: string | undefined, language: SiteLang): string {
  const isAr = language === 'ar';
  const normalized = (rawError ?? '').trim().toLowerCase();

  if (normalized.includes('valid admin email') || normalized.includes('invalid email')) {
    return isAr
      ? 'يرجى إدخال اسم مستخدم أو بريد إلكتروني صحيح.'
      : 'Please enter a valid admin email or username.';
  }
  if (normalized.includes('not configured')) {
    return isAr
      ? 'خدمة المصادقة غير مهيأة حالياً.'
      : 'Authentication service is not configured.';
  }
  if (
    normalized.includes('rate limit') ||
    normalized.includes('too many') ||
    normalized.includes('only request this after') ||
    normalized.includes('security purposes')
  ) {
    return isAr
      ? 'تم إرسال طلبات كثيرة خلال وقت قصير. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.'
      : 'Too many reset requests. Please wait a moment and try again.';
  }
  if (normalized.includes('network') || normalized.includes('fetch')) {
    return isAr
      ? 'تعذر الاتصال بخدمة المصادقة. يرجى المحاولة مرة أخرى.'
      : 'Unable to reach authentication service. Please try again.';
  }
  return isAr
    ? 'تعذر إرسال رابط استعادة كلمة المرور. يرجى المحاولة مرة أخرى.'
    : 'Unable to send password reset instructions. Please try again.';
}

const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  language,
  brandLogo,
  companyName,
  isRestoringSession,
  onAuthenticated,
  onSwitchLanguage,
}) => {
  const isRtl = language === 'ar';
  const [mode, setMode] = useState<AuthGateMode>('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [resetIdentifier, setResetIdentifier] = useState('');
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const pageTitle = isRtl
    ? `تسجيل دخول الإدارة | ${companyName}`
    : `Admin Sign In | ${companyName}`;
  const neutralIdentifierPlaceholder = isRtl
    ? 'اسم المستخدم أو البريد الإلكتروني'
    : 'username / email';

  const handleSignInSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!identifier.trim() || !password) {
      setErrorMessage(
        isRtl
          ? 'يرجى إدخال اسم المستخدم أو البريد الإلكتروني وكلمة المرور.'
          : 'Please enter your username/email and password.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signInKananaAdmin(identifier, password);
      if (!result.session) {
        setErrorMessage(mapSignInError(result.errorCode, language));
        return;
      }

      try {
        window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(result.session));
      } catch {
        // Session remains active in memory even if sessionStorage is restricted.
      }
      onAuthenticated(result.session);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenForgot = () => {
    setMode('forgot');
    setErrorMessage(null);
    setResetError(null);
    setResetSuccess(null);
    setResetIdentifier(identifier);
  };

  const handleBackToSignIn = () => {
    setMode('signin');
    setResetError(null);
    setResetSuccess(null);
  };

  const handleResetSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setResetError(null);
    setResetSuccess(null);

    if (!resetIdentifier.trim()) {
      setResetError(
        isRtl
          ? 'يرجى إدخال اسم المستخدم أو البريد الإلكتروني المسجل.'
          : 'Please enter your registered username or email.',
      );
      return;
    }

    setIsSendingReset(true);
    try {
      const redirectTo = `${window.location.origin}/${language}/admin`;
      const result = await requestAdminPasswordReset(resetIdentifier, redirectTo);
      if (!result.ok) {
        setResetError(mapResetError(result.error, language));
        return;
      }
      setResetSuccess(
        isRtl
          ? 'تم إرسال رابط استعادة كلمة المرور إلى البريد الإلكتروني المسجل.'
          : 'Password reset instructions have been sent to your registered email.',
      );
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <div
      data-testid="admin-auth-gate"
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#14181F] text-white flex flex-col justify-between p-4 sm:p-6 relative overflow-hidden"
    >
      <Helmet>
        <html lang={language} dir={isRtl ? 'rtl' : 'ltr'} />
        <title>{pageTitle}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      {/* Ambient Industrial Slate & Terracotta Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 ltr:-right-32 rtl:-left-32 w-96 h-96 rounded-full bg-terracotta-600/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 ltr:-left-32 rtl:-right-32 w-96 h-96 rounded-full bg-terracotta-500/10 blur-3xl"
      />

      {/* Top Bar Controls */}
      <header className="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between gap-4 py-2">
        <Link
          to={`/${language}`}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-medium text-gray-200 transition-colors"
        >
          <BackIcon size={16} />
          <span>{isRtl ? 'العودة للموقع' : 'Back to Website'}</span>
        </Link>

        <button
          type="button"
          onClick={() => onSwitchLanguage(isRtl ? 'en' : 'ar')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-medium text-gray-200 transition-colors"
        >
          <Globe size={15} className="text-terracotta-400" />
          <span>{isRtl ? 'English' : 'العربية'}</span>
        </button>
      </header>

      {/* Centered Auth Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-md bg-[#1C222B]/95 backdrop-blur-md border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-terracotta-600 via-terracotta-500 to-terracotta-600" />

          <div className="p-6 sm:p-8 space-y-6">
            {/* Brand Header */}
            <div className="flex flex-col items-center text-center space-y-3">
              {brandLogo && (
                <div className="bg-white/95 px-3.5 py-2 rounded-xl shadow-sm">
                  <img
                    src={brandLogo}
                    alt={companyName}
                    className="h-10 w-auto object-contain"
                  />
                </div>
              )}
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-terracotta-600/15 border border-terracotta-500/30 text-terracotta-300 text-xs font-semibold">
                <ShieldCheck size={14} />
                <span>{isRtl ? 'مركز إدارة كنانة رووف' : 'Kanana Roof Admin Command'}</span>
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  {mode === 'forgot'
                    ? isRtl
                      ? 'استعادة كلمة المرور'
                      : 'Reset Admin Password'
                    : isRtl
                      ? 'تسجيل دخول المسؤول'
                      : 'Administrator Sign In'}
                </h1>
                <p className="text-xs sm:text-sm text-gray-400 mt-1">
                  {mode === 'forgot'
                    ? isRtl
                      ? 'أدخل اسم المستخدم أو البريد الإلكتروني المسجل لإرسال رابط الاستعادة.'
                      : 'Enter your registered admin username or email to receive a reset link.'
                    : isRtl
                      ? 'دخول محصور على مسؤولي النظام المعتمدين.'
                      : 'Restricted access for authorized Kanana Roof administrators.'}
                </p>
              </div>
            </div>

            {isRestoringSession ? (
              <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                <Loader2 size={28} className="animate-spin text-terracotta-400" />
                <p className="text-sm font-medium text-gray-300">
                  {isRtl ? 'جاري التحقق من جلسة الإدارة...' : 'Verifying admin session...'}
                </p>
              </div>
            ) : mode === 'signin' ? (
              <form onSubmit={handleSignInSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-identifier"
                    className="block text-xs font-semibold text-gray-300 mb-1.5"
                  >
                    {isRtl ? 'اسم المستخدم أو البريد الإلكتروني' : 'Username or Email'}
                  </label>
                  <div className="relative">
                    <User
                      size={16}
                      className="absolute top-1/2 -translate-y-1/2 ltr:left-3.5 rtl:right-3.5 text-gray-400 pointer-events-none"
                    />
                    <input
                      id="admin-identifier"
                      type="text"
                      autoComplete="username"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={neutralIdentifierPlaceholder}
                      className="w-full bg-[#14181F] border border-white/15 focus:border-terracotta-500 focus:outline-none rounded-xl py-2.5 ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 text-sm text-white placeholder:text-gray-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="admin-password"
                      className="block text-xs font-semibold text-gray-300"
                    >
                      {isRtl ? 'كلمة المرور' : 'Password'}
                    </label>
                    <button
                      type="button"
                      onClick={handleOpenForgot}
                      className="text-xs font-medium text-terracotta-400 hover:text-terracotta-300 transition-colors"
                    >
                      {isRtl ? 'نسيت كلمة المرور؟' : 'Forgot Password?'}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="absolute top-1/2 -translate-y-1/2 ltr:left-3.5 rtl:right-3.5 text-gray-400 pointer-events-none"
                    />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-[#14181F] border border-white/15 focus:border-terracotta-500 focus:outline-none rounded-xl py-2.5 ltr:pl-10 ltr:pr-11 rtl:pr-10 rtl:pl-11 text-sm text-white placeholder:text-gray-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? isRtl
                            ? 'إخفاء الحروف'
                            : 'Hide input'
                          : isRtl
                            ? 'إظهار الحروف'
                            : 'Reveal input'
                      }
                      className="absolute top-1/2 -translate-y-1/2 ltr:right-3 rtl:left-3 text-gray-400 hover:text-gray-200 p-1 rounded-md transition-colors"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs sm:text-sm text-rose-200"
                  >
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-terracotta-600/20 transition-all text-sm cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>{isRtl ? 'جاري التحقق...' : 'Signing In...'}</span>
                    </>
                  ) : (
                    <span>{isRtl ? 'تسجيل الدخول' : 'Sign In'}</span>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-reset-identifier"
                    className="block text-xs font-semibold text-gray-300 mb-1.5"
                  >
                    {isRtl ? 'اسم المستخدم أو البريد الإلكتروني' : 'Username or Email'}
                  </label>
                  <div className="relative">
                    <KeyRound
                      size={16}
                      className="absolute top-1/2 -translate-y-1/2 ltr:left-3.5 rtl:right-3.5 text-gray-400 pointer-events-none"
                    />
                    <input
                      id="admin-reset-identifier"
                      type="text"
                      autoComplete="username"
                      required
                      value={resetIdentifier}
                      onChange={(e) => setResetIdentifier(e.target.value)}
                      placeholder={neutralIdentifierPlaceholder}
                      className="w-full bg-[#14181F] border border-white/15 focus:border-terracotta-500 focus:outline-none rounded-xl py-2.5 ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 text-sm text-white placeholder:text-gray-500 transition-colors"
                    />
                  </div>
                </div>

                {resetError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs sm:text-sm text-rose-200"
                  >
                    {resetError}
                  </div>
                )}

                {resetSuccess && (
                  <div
                    role="status"
                    className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-200 flex items-start gap-2"
                  >
                    <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-400" />
                    <span>{resetSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSendingReset}
                  className="w-full inline-flex items-center justify-center gap-2 bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-terracotta-600/20 transition-all text-sm cursor-pointer"
                >
                  {isSendingReset ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>{isRtl ? 'جاري الإرسال...' : 'Sending...'}</span>
                    </>
                  ) : (
                    <>
                      <MailCheck size={16} />
                      <span>{isRtl ? 'إرسال رابط الاستعادة' : 'Send Reset Link'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleBackToSignIn}
                  className="w-full inline-flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 font-medium py-2.5 px-4 rounded-xl transition-colors text-xs sm:text-sm cursor-pointer"
                >
                  <BackIcon size={15} />
                  <span>{isRtl ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className="relative z-10 text-center text-xs text-gray-500 py-2">
        {companyName} &middot; {isRtl ? 'بوابة الإدارة المؤمّنة' : 'Protected Admin Portal'}
      </footer>
    </div>
  );
};

export default AdminAuthGate;
