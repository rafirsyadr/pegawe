import React, { useState } from 'react';
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ArrowLeft, Eye, EyeOff, Layers, Mail, ShieldCheck, X } from 'lucide-react';
import { auth, googleProvider } from '../firebase.js';
import { isRegisteredAdminEmail } from '../services/employeeService';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated?: (user: User) => void;
  onSuccess: (message: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
  onSuccess,
}) => {
  const [view, setView] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [providerHelp, setProviderHelp] = useState(false);

  if (!isOpen) return null;

  const resetMessages = () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setProviderHelp(false);
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    resetMessages();
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!isRegisteredAdminEmail(cred.user.email)) {
        await signOut(auth);
        setErrorMsg(
          'Akses ditolak. Hanya akun Admin HR terdaftar yang diizinkan masuk ke Pegawe.'
        );
        return;
      }
      onAuthenticated?.(cred.user);
      onSuccess('Berhasil masuk sebagai Admin HR dengan Google.');
      onClose();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Jendela masuk Google ditutup sebelum selesai.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk menggunakan Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Masukkan alamat email Admin HR.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Kata sandi minimal 8 karakter.');
      return;
    }
    if (!isRegisteredAdminEmail(cleanEmail)) {
      setErrorMsg(
        'Email tidak terdaftar sebagai Admin HR. Pendaftaran akun baru dinonaktifkan demi keamanan data.'
      );
      return;
    }

    setLoading(true);
    resetMessages();
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      if (!isRegisteredAdminEmail(cred.user.email)) {
        await signOut(auth);
        setErrorMsg('Akses ditolak. Akun ini tidak terdaftar sebagai Admin HR.');
        return;
      }
      onAuthenticated?.(cred.user);
      onSuccess('Berhasil masuk sebagai Admin HR.');
      onClose();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        setProviderHelp(true);
        setErrorMsg('Login Email/Kata Sandi belum diaktifkan pada autentikasi proyek.');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg('Email atau kata sandi Admin tidak sesuai.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Autentikasi gagal.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Masukkan email Admin HR terlebih dahulu.');
      return;
    }
    if (!isRegisteredAdminEmail(cleanEmail)) {
      setErrorMsg('Email tersebut tidak terdaftar sebagai Admin HR.');
      return;
    }

    setLoading(true);
    resetMessages();
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setInfoMsg(
        `Tautan atur ulang kata sandi telah dikirim ke ${cleanEmail}. Periksa kotak masuk atau folder spam Anda.`
      );
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/user-not-found') {
        setErrorMsg('Akun email ini belum pernah masuk menggunakan kata sandi.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim email reset kata sandi.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#4F46E5] text-white flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <h2 id="auth-modal-title" className="text-base font-semibold text-[#0F172A] dark:text-white">
              {view === 'login' ? 'Masuk Admin HR' : 'Lupa Kata Sandi'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog masuk"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-indigo-50/80 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/70 text-[13px] text-indigo-800 dark:text-indigo-200">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
            <p>
              Akses sistem hanya untuk <strong>Admin HR terdaftar</strong>. Karyawan tidak memiliki login.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-[13px] text-rose-700 dark:text-rose-200 space-y-1.5">
              <p>{errorMsg}</p>
              {providerHelp && (
                <p className="text-[13px] text-rose-600 dark:text-rose-300">
                  Aktifkan metode Email/Password pada Firebase Console → Authentication → Sign-in method.
                </p>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[13px] text-emerald-700 dark:text-emerald-200">
              {infoMsg}
            </div>
          )}

          {view === 'login' ? (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-semibold text-[#0F172A] dark:text-slate-100"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Lanjutkan dengan Google Admin</span>
              </button>

              <div className="relative flex items-center">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                <span className="px-3 text-[13px] font-medium text-slate-500 dark:text-slate-300">atau email Admin</span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
              </div>

              <form onSubmit={handleEmailLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Email Admin HR
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@pegawe.com"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="auth-password"
                      className="block text-[13px] font-medium text-slate-700 dark:text-slate-300"
                    >
                      Kata Sandi
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setView('forgot');
                        resetMessages();
                      }}
                      className="text-[13px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="w-full pl-3 pr-10 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  <Mail className="w-4 h-4" />
                  <span>{loading ? 'Memproses...' : 'Masuk Admin'}</span>
                </button>
              </form>
            </>
          ) : (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <p className="text-[13px] text-slate-600 dark:text-slate-300">
                Masukkan email Admin HR terdaftar untuk menerima tautan pengaturan ulang kata sandi.
              </p>
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Email Admin HR
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@pegawe.com"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setView('login');
                    resetMessages();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Kembali</span>
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  <Mail className="w-4 h-4" />
                  <span>{loading ? 'Mengirim...' : 'Kirim Tautan Reset'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
