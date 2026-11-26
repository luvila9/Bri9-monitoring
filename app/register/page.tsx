"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { auth } from '@/lib/firebase';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
} from 'firebase/auth';

export default function Register() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      // 1. Daftarkan user baru
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      // 2. Kirim email verifikasi
      await sendEmailVerification(userCredential.user);

      // Simpan nama ke memori lokal
      localStorage.setItem('bri9_username', name);

      // 3. Tampilkan pesan sukses dan arahkan ke login
      setSuccessMsg(
        "Akun berhasil dibuat! Silakan cek Kotak Masuk atau Spam email Anda untuk link verifikasi."
      );

      setTimeout(() => {
        router.push('/login');
      }, 3000);
    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        setErrorMsg("Email sudah terdaftar. Silakan login.");
      } else if (error.code === 'auth/weak-password') {
        setErrorMsg("Password terlalu lemah (minimal 6 karakter).");
      } else {
        setErrorMsg("Gagal mendaftar. Pastikan format email benar.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-clip flex justify-center items-center px-5 py-10 font-sans">
      {/* Ambient iOS Depth Glows */}
      <div className="fixed top-[-120px] left-1/2 -translate-x-1/2 w-[420px] h-[300px] bg-gradient-to-b from-cyan-500/20 via-[#0A84FF]/12 to-transparent blur-[100px] pointer-events-none z-0 ios-ambient-float" />
      <div className="fixed bottom-[-120px] left-1/2 -translate-x-1/2 w-[380px] h-[260px] bg-gradient-to-t from-indigo-600/14 via-purple-600/8 to-transparent blur-[100px] pointer-events-none z-0" />

      <main className="relative z-10 w-full max-w-sm mx-auto flex flex-col">
        {/* Back Button */}
        <div className="ios-reveal ios-delay-1 mb-7">
          <Link
            href="/login"
            aria-label="Back to Login"
            className="ios-press inline-flex w-10 h-10 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] items-center justify-center text-white/90"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </Link>
        </div>

        {/* Title Header */}
        <div className="ios-reveal ios-delay-1 mb-7">
          <h1 className="text-[28px] font-semibold tracking-tight text-white leading-tight">
            Create Account
          </h1>
          <p className="text-[13.5px] text-white/50 mt-1.5 font-normal">
            Join Bri9 monitoring today.
          </p>
        </div>

        {/* Glass Register Form */}
        <form
          onSubmit={handleRegister}
          className="ios-reveal ios-delay-2 relative rounded-[30px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.12] shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_24px_60px_rgba(0,0,0,0.55)] p-5 space-y-3.5 overflow-hidden"
        >
          <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />

          {/* Full Name Input */}
          <div className="flex items-center gap-3 bg-white/[0.05] focus-within:bg-white/[0.08] px-4 py-3.5 rounded-[18px] border border-white/[0.08] focus-within:border-[#0A84FF]/65 transition-all">
            <svg
              className="w-4 h-4 text-white/40 shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
              />
            </svg>
            <input
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full bg-transparent text-white outline-none text-[14px] font-medium placeholder:text-white/30"
            />
          </div>

          {/* Email Input */}
          <div className="flex items-center gap-3 bg-white/[0.05] focus-within:bg-white/[0.08] px-4 py-3.5 rounded-[18px] border border-white/[0.08] focus-within:border-[#0A84FF]/65 transition-all">
            <svg
              className="w-4 h-4 text-white/40 shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full bg-transparent text-white outline-none text-[14px] font-medium placeholder:text-white/30"
            />
          </div>

          {/* Password Input */}
          <div className="flex items-center gap-3 bg-white/[0.05] focus-within:bg-white/[0.08] px-4 py-3.5 rounded-[18px] border border-white/[0.08] focus-within:border-[#0A84FF]/65 transition-all">
            <svg
              className="w-4 h-4 text-white/40 shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Password (min. 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full bg-transparent text-white outline-none text-[14px] font-medium placeholder:text-white/30"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="text-white/40 hover:text-white/80 transition shrink-0 p-0.5"
            >
              {showPassword ? (
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                  />
                </svg>
              ) : (
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
              )}
            </button>
          </div>

          {/* Error & Success Banners */}
          {errorMsg && (
            <div className="ios-modal-pop rounded-[18px] bg-rose-500/12 border border-rose-400/25 px-4 py-3">
              <p className="text-[12px] leading-relaxed text-rose-300 text-center font-medium">
                {errorMsg}
              </p>
            </div>
          )}

          {successMsg && (
            <div className="ios-modal-pop rounded-[18px] bg-emerald-500/12 border border-emerald-400/25 px-4 py-3">
              <p className="text-[12px] leading-relaxed text-emerald-300 text-center font-medium">
                {successMsg}
              </p>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className={`ios-press w-full py-3.5 rounded-full font-semibold text-[15px] tracking-tight mt-1.5 flex items-center justify-center gap-2 transition-all ${
              isLoading
                ? 'bg-white/15 text-white/45 cursor-not-allowed'
                : 'bg-[#0A84FF] hover:bg-[#1a8fff] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_10px_28px_rgba(10,132,255,0.42)]'
            }`}
          >
            {isLoading ? (
              <>
                <svg
                  className="animate-spin h-4 w-4 text-white"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    strokeWidth="3.5"
                  />
                  <path
                    className="opacity-80"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z"
                  />
                </svg>
                <span>Creating account...</span>
              </>
            ) : (
              <span>Sign Up</span>
            )}
          </button>
        </form>

        {/* Footer Terms */}
        <p className="ios-reveal ios-delay-3 text-[11.5px] text-white/40 text-center mt-7 leading-relaxed px-4">
          By signing up, you agree to our Terms and Privacy Policy.
        </p>
      </main>
    </div>
  );
}