import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowRight,
  Building2,
  FileText,
  Palette,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import studioDeskImage from '../assets/images/sign_in_studio_desk_1795601011473.jpg';
import { auth, googleProvider } from '../lib/firebase';

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : 'Unable to authenticate right now.';

  if (code === 'auth/unauthorized-domain') {
    return `This domain is not authorized for Firebase Authentication. Add "${window.location.hostname}" in Firebase Console (Authentication → Settings → Authorized domains), then try again.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in provider is disabled in Firebase Authentication. Enable Google and/or Email/Password in Firebase Console (Authentication → Sign-in method).';
  }
  if (code === 'auth/configuration-not-found') {
    return 'Firebase Authentication is not configured for this project. Set it up in Firebase Console before signing in.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Switch to Sign In to access your profile.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a password with at least 6 characters.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Incorrect email address or password.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  return msg;
}

export const AuthScreen: React.FC = () => {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const cleanEmail = email.trim();
      if (mode === 'signup') {
        const cleanName = fullName.trim();
        if (!cleanName) {
          setError('Please enter your full name.');
          setLoading(false);
          return;
        }
        const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(credential.user, { displayName: cleanName });
        await credential.user.reload();
        sendEmailVerification(credential.user).catch(() => {});
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setError('Enter your email address first so we can send a reset link.');
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice(`Password reset link sent to ${email.trim()}.`);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect Google account right now.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(formatAuthError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <header className="w-full max-w-[1440px] mx-auto px-6 lg:px-12 py-5 flex items-center justify-between gap-8 border-b border-slate-200/80 bg-white">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Vellum
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#profiles" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Company Profiles
          </a>
          <a href="#branding" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Custom Branding
          </a>
          <a href="#team" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Team Access
          </a>
          <a href="#documents" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Invoices &amp; Quotes
          </a>
        </nav>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
              setNotice(null);
            }}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
              setNotice(null);
            }}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            Sign Up
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 lg:px-12 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-8 lg:p-12">
          <div>
            <p className="text-xs font-medium text-slate-500 tracking-wide">
              South African Invoice &amp; Quotation Studio
            </p>
            <h1 className="mt-4 font-display text-3xl lg:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
              Branded invoices and quotations for modern companies.
            </h1>
            <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
              Sign up in seconds with your email to create your company profile, upload your logo, configure ZAR VAT &amp; EFT details, and invite team members to control invoices.
            </p>

            {/* Sign Up / Sign In Form Card */}
            <div className="mt-8 p-6 bg-slate-50 border border-slate-200/90 rounded-xl space-y-5">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-3.5">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Thabo Mokoena"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.co.za"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Password *
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={handlePasswordReset}
                        disabled={loading}
                        className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <span>
                    {loading
                      ? mode === 'signup'
                        ? 'Creating Profile...'
                        : 'Signing in...'
                      : mode === 'signup'
                        ? 'Sign Up & Create Profile'
                        : 'Sign In'}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200" />
                <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-slate-400 font-medium">
                  or
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M21.35 11.1H12v2.98h5.35c-.23 1.48-1.69 4.35-5.35 4.35-3.22 0-5.85-2.66-5.85-5.93S8.78 6.57 12 6.57c1.83 0 3.06.78 3.76 1.45l2.56-2.46C16.68 4.03 14.55 3.1 12 3.1 7.03 3.1 3 7.13 3 12.1s4.03 9 9 9c5.2 0 8.65-3.65 8.65-8.8 0-.59-.06-1.04-.15-1.2z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              {notice && (
                <p className="text-xs text-emerald-700 font-medium" role="status">
                  {notice}
                </p>
              )}

              {error && (
                <p className="text-xs text-rose-700 leading-relaxed" role="alert">
                  {error}
                </p>
              )}
            </div>
          </div>

          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div id="profiles" className="flex items-start gap-3">
              <Building2 className="w-4 h-4 text-slate-700 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Multiple Company Profiles</h2>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Store VAT/CIPC details, EFT bank instructions, ZAR defaults, and custom logos.
                </p>
              </div>
            </div>
            <div id="branding" className="flex items-start gap-3">
              <Palette className="w-4 h-4 text-slate-700 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Live Branding Controls</h2>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Adjust brand hex colors, template layouts, typography, and header alignment live.
                </p>
              </div>
            </div>
            <div id="team" className="flex items-start gap-3">
              <UserPlus className="w-4 h-4 text-slate-700 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Add Invoice Controllers</h2>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Authorize team members by email to create, send, and manage invoices.
                </p>
              </div>
            </div>
            <div id="documents" className="flex items-start gap-3">
              <FileText className="w-4 h-4 text-slate-700 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Quote-to-Invoice PDFs</h2>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Draft itemized quotations, convert to invoices in one click, and export PDFs.
                </p>
              </div>
            </div>
            <div className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-500 pt-1">
              <ShieldCheck className="w-4 h-4 text-slate-600 shrink-0" />
              <span>Protected with per-company access control and isolated client records.</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[380px] relative">
          {!imgError ? (
            <img
              src={studioDeskImage}
              alt="Minimalist architectural stationery desk with cotton paper and fountain pen"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-slate-900 text-white">
              <span className="font-display text-2xl font-semibold">Vellum Studio</span>
              <p className="mt-2 text-sm text-slate-300">Precision invoicing and branded quotations</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 p-6 lg:p-8 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white">
            <p className="text-xs font-mono text-slate-200 tabular-nums">
              INV-1042 · QUO-0318 · R 48,750.00 ZAR
            </p>
            <p className="mt-1 text-sm font-medium text-white max-w-md">
              Every invoice and quotation reflects your exact logo, brand colors, and South African EFT terms.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
