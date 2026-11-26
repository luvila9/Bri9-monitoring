// @ts-nocheck
"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';

export default function BoreUpCalculator() {
  const { lang = 'id' } = useLanguage?.() || { lang: 'id' };

  const [pistonBore, setPistonBore] = useState('');
  const [stroke, setStroke] = useState('');
  const [cylinderCount, setCylinderCount] = useState('1');
  const [resultCC, setResultCC] = useState<number | null>(null);

  const cylinderOptions = ['1', '2', '3', '4'];
  const cylIndex = Math.max(0, cylinderOptions.indexOf(cylinderCount));

  // Mencegah input selain angka dan desimal
  const handleNumberInput = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    let val = e.target.value.replace(/[^0-9.]/g, '');
    const parts = val.split('.');
    if (parts.length > 2) val = parts[0] + '.' + parts.slice(1).join('');
    setter(val);
  };

  useEffect(() => {
    const bore = parseFloat(pistonBore);
    const strk = parseFloat(stroke);
    const cyl = parseInt(cylinderCount, 10);

    if (bore > 0 && strk > 0 && cyl > 0) {
      // RUMUS MEKANIKA: Volume = (Pi / 4) * (D^2) * S * N / 1000
      const volume = ((Math.PI / 4) * Math.pow(bore, 2) * strk * cyl) / 1000;
      setResultCC(volume);
    } else {
      setResultCC(null);
    }
  }, [pistonBore, stroke, cylinderCount]);

  const handleReset = () => {
    setPistonBore('');
    setStroke('');
    setCylinderCount('1');
    setResultCC(null);
  };

  const hasInput = pistonBore !== '' || stroke !== '' || cylinderCount !== '1';

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-clip flex justify-center">
      {/* Ambient Crimson Garage Glow */}
      <div
        className={`fixed top-[-140px] left-1/2 -translate-x-1/2 w-[440px] h-[320px] bg-gradient-to-b ${
          resultCC
            ? 'from-rose-500/28 via-red-600/14'
            : 'from-rose-500/14 via-red-600/8'
        } to-transparent blur-[100px] pointer-events-none z-0 ios-ambient-float transition-colors duration-700`}
      />

      <main className="w-full max-w-md min-h-screen relative z-10 pb-16 font-sans flex flex-col">
        {/* === SECTION 1: STICKY LIQUID GLASS HEADER === */}
        <header className="sticky top-0 z-40 px-5 pt-9 pb-4 bg-[#050507]/72 backdrop-blur-2xl border-b border-white/[0.06]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <Link
                href="/"
                aria-label="Back"
                className="ios-press w-10 h-10 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] flex items-center justify-center shrink-0"
              >
                <svg className="w-4 h-4 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <div className="min-w-0">
                <h1 className="text-[19px] font-semibold tracking-tight text-white leading-tight truncate">
                  Engine Build
                </h1>
                <p className="text-[11px] font-medium text-rose-300/75 mt-0.5 truncate">
                  {lang === 'en' ? 'Bore Up & CC Calculator' : 'Kalkulator Bore Up & CC'}
                </p>
              </div>
            </div>

            {hasInput && (
              <button
                type="button"
                onClick={handleReset}
                className="ios-press ios-modal-pop px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.12] text-[11.5px] font-medium text-white/75 hover:text-white transition-colors shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </header>

        <div className="px-5 pt-5 space-y-5 flex-1">
          {/* === SECTION 2: TELEMETRY RESULT GLASS CARD === */}
          <section className="ios-reveal ios-delay-1">
            <div
              className={`relative rounded-[30px] p-7 border backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_20px_50px_rgba(0,0,0,0.5)] flex flex-col items-center justify-center min-h-[224px] overflow-hidden transition-all duration-500 ${
                resultCC
                  ? 'bg-gradient-to-br from-rose-950/60 via-[#1a1218]/92 to-[#101015] border-rose-400/30'
                  : 'bg-gradient-to-br from-[#191a21]/90 via-[#13141a]/92 to-[#0e0f14] border-white/[0.11]'
              }`}
            >
              {/* Top Specular Glass Reflection */}
              <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent" />
              <div
                className={`pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-3xl transition-opacity duration-500 ${
                  resultCC ? 'bg-rose-500/25 opacity-100' : 'bg-white/10 opacity-40'
                }`}
              />

              <p className="text-[10.5px] text-white/45 font-semibold tracking-[0.22em] uppercase mb-2.5 relative z-10">
                {lang === 'en' ? 'Total Displacement' : 'Total Kapasitas Mesin'}
              </p>

              <div className="flex items-baseline gap-2 relative z-10">
                <span className="text-[64px] sm:text-[72px] font-bold tracking-tight tabular-nums bg-gradient-to-b from-white via-white/95 to-white/60 bg-clip-text text-transparent leading-none">
                  {resultCC ? resultCC.toFixed(1) : '0.0'}
                </span>
                <span className="text-[20px] font-bold text-rose-400 tracking-tight">
                  CC
                </span>
              </div>

              {resultCC ? (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2 relative z-10 ios-modal-pop">
                  <span className="px-3.5 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-[11px] text-rose-300 font-semibold tracking-wide">
                    READY TO RACE 🏁
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/[0.06] border border-white/[0.1] text-[11px] text-white/70 font-medium tabular-nums">
                    {pistonBore} × {stroke} mm · {cylinderCount} Cyl
                  </span>
                </div>
              ) : (
                <p className="mt-4 text-[12px] text-white/35 font-medium relative z-10">
                  {lang === 'en'
                    ? 'Enter bore & stroke to calculate'
                    : 'Masukkan ukuran piston & stroke'}
                </p>
              )}
            </div>
          </section>

          {/* === SECTION 3: ENGINE SPECIFICATIONS GLASS FORM === */}
          <section className="ios-reveal ios-delay-2 relative rounded-[28px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_18px_40px_rgba(0,0,0,0.45)] p-5 space-y-5 overflow-hidden">
            <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />

            {/* Card Header */}
            <div className="flex items-center gap-3.5 pb-4 border-b border-white/[0.07]">
              <div className="w-10 h-10 rounded-[14px] bg-rose-500/15 border border-rose-400/25 flex items-center justify-center text-rose-400 shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div>
                <h2 className="text-[14.5px] font-semibold text-white tracking-tight">
                  {lang === 'en' ? 'Engine Specifications' : 'Spesifikasi Mesin'}
                </h2>
                <p className="text-[11px] text-white/45 mt-0.5">
                  {lang === 'en'
                    ? 'Input measurements in millimeters (mm)'
                    : 'Masukkan ukuran dalam satuan milimeter (mm)'}
                </p>
              </div>
            </div>

            {/* Bore & Stroke Inputs */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="text-[11.5px] text-white/50 font-medium ml-1 mb-1.5 block">
                  Piston (Bore)
                </label>
                <div className="flex items-center bg-white/[0.05] focus-within:bg-white/[0.07] px-3.5 py-3.5 rounded-[18px] border border-white/[0.08] focus-within:border-rose-400/60 transition-all">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={pistonBore}
                    onChange={(e) => handleNumberInput(e, setPistonBore)}
                    placeholder="53.5"
                    className="w-full bg-transparent text-white font-semibold tabular-nums outline-none text-[16px] placeholder:text-white/25"
                  />
                  <span className="text-white/40 text-[11.5px] font-semibold ml-1.5 shrink-0">
                    mm
                  </span>
                </div>
              </div>

              <div>
                <label className="text-[11.5px] text-white/50 font-medium ml-1 mb-1.5 block">
                  {lang === 'en' ? 'Stroke' : 'Langkah (Stroke)'}
                </label>
                <div className="flex items-center bg-white/[0.05] focus-within:bg-white/[0.07] px-3.5 py-3.5 rounded-[18px] border border-white/[0.08] focus-within:border-rose-400/60 transition-all">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={stroke}
                    onChange={(e) => handleNumberInput(e, setStroke)}
                    placeholder="55.2"
                    className="w-full bg-transparent text-white font-semibold tabular-nums outline-none text-[16px] placeholder:text-white/25"
                  />
                  <span className="text-white/40 text-[11.5px] font-semibold ml-1.5 shrink-0">
                    mm
                  </span>
                </div>
              </div>
            </div>

            {/* 4-Way iOS Sliding Cylinder Selector */}
            <div>
              <label className="text-[11.5px] text-white/50 font-medium ml-1 mb-2 block">
                {lang === 'en' ? 'Number of Cylinders' : 'Jumlah Silinder'}
              </label>
              <div className="relative rounded-full bg-white/[0.05] p-1 border border-white/[0.08]">
                <div
                  className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/4)] rounded-full bg-gradient-to-r from-rose-500 to-red-600 shadow-[inset_0_1px_1px_rgba(255,255,255,0.3),0_4px_14px_rgba(244,63,94,0.42)] transition-transform duration-[360ms] ease-[cubic-bezier(0.34,1.36,0.64,1)]"
                  style={{ transform: `translateX(${cylIndex * 100}%)` }}
                />
                <div className="relative z-10 grid grid-cols-4">
                  {cylinderOptions.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setCylinderCount(num)}
                      className={`py-2.5 rounded-full text-[13.5px] font-bold tabular-nums transition-colors ${
                        cylinderCount === num
                          ? 'text-white'
                          : 'text-white/45 hover:text-white/80'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* === FOOTER FORMULA NOTE === */}
          <p className="ios-reveal ios-delay-3 text-[11px] text-white/35 text-center leading-relaxed px-4">
            {lang === 'en'
              ? 'Uses standard mechanical displacement formula (π/4 × Bore² × Stroke × Cylinders) for pure combustion chamber volume.'
              : 'Menggunakan rumus standar teknik mesin (π/4 × Bore² × Stroke × Silinder) untuk menghitung kapasitas murni ruang bakar.'}
          </p>
        </div>
      </main>
    </div>
  );
}