"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { db, auth } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

export default function AddVehicle() {
  const router = useRouter();
  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleName, setVehicleName] = useState('');
  const [vehicleType, setVehicleType] = useState<'Motor' | 'Mobil'>('Motor');
  const [isLoading, setIsLoading] = useState(false);
  const [hud, setHud] = useState<{
    message: string;
    type: 'success' | 'error' | 'loading';
  } | null>(null);

  // KAPASITAS TANGKI
  const [tankCapacity, setTankCapacity] = useState('');

  // KAPASITAS MESIN (STANDAR & BORE UP)
  const [manualCC, setManualCC] = useState('');
  const [isBoreUp, setIsBoreUp] = useState(false);

  // ISTILAH BENGKEL & BLOK MESIN
  const [pistonBore, setPistonBore] = useState('');
  const [baseStroke, setBaseStroke] = useState('');
  const [strokeUp, setStrokeUp] = useState('');
  const [cylinderCount, setCylinderCount] = useState('1');
  const [targetRpm, setTargetRpm] = useState('9000');

  // KOMPONEN RACING TAMBAHAN
  const [klepIn, setKlepIn] = useState('');
  const [klepEx, setKlepEx] = useState('');
  const [throttleBody, setThrottleBody] = useState('');
  const [compressionRatio, setCompressionRatio] = useState('');
  const [camshaft, setCamshaft] = useState('');

  const [resultCC, setResultCC] = useState<number | null>(null);
  const [resultInjector, setResultInjector] = useState<number | null>(null);
  const [resultPistonSpeed, setResultPistonSpeed] = useState<number | null>(null);

  const showHud = (
    message: string,
    type: 'success' | 'error' | 'loading' = 'error'
  ) => {
    setHud({ message, type });
    if (type !== 'loading') setTimeout(() => setHud(null), 2600);
  };

  const handleNumberInput = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    let val = e.target.value.replace(/[^0-9.]/g, '');
    const parts = val.split('.');
    if (parts.length > 2) val = parts[0] + '.' + parts.slice(1).join('');
    setter(val);
  };

  // Matikan mode Bore Up otomatis jika berpindah ke Mobil
  useEffect(() => {
    if (vehicleType === 'Mobil' && isBoreUp) {
      setIsBoreUp(false);
    }
  }, [vehicleType, isBoreUp]);

  // LOGIKA MEKANIK PRO
  useEffect(() => {
    if (!isBoreUp) {
      setResultCC(null);
      setResultInjector(null);
      setResultPistonSpeed(null);
      return;
    }

    const bore = parseFloat(pistonBore);
    const strkBase = parseFloat(baseStroke);
    const strkUp = parseFloat(strokeUp) || 0;
    const totalStroke = strkBase + strkUp;
    const cyl = parseInt(cylinderCount, 10);
    const rpm = parseInt(targetRpm, 10) || 9000;

    if (bore > 0 && totalStroke > 0 && cyl > 0) {
      const pi = Math.PI;
      const volume = ((pi / 4) * Math.pow(bore, 2) * totalStroke * cyl) / 1000;
      setResultCC(volume);

      const pistonSpd = (totalStroke * rpm) / 30000;
      setResultPistonSpeed(pistonSpd);

      const injectorFlow = (volume * rpm) / 10000;
      setResultInjector(injectorFlow);
    } else {
      setResultCC(null);
      setResultInjector(null);
      setResultPistonSpeed(null);
    }
  }, [pistonBore, baseStroke, strokeUp, cylinderCount, targetRpm, isBoreUp]);

  const handleSubmit = async () => {
    if (!plateNumber.trim() || !vehicleName.trim()) {
      showHud("Plat Nomor dan Nama Kendaraan wajib diisi!", "error");
      return;
    }

    const finalCC = isBoreUp ? resultCC : parseFloat(manualCC);

    if (!finalCC || finalCC <= 0) {
      showHud(
        isBoreUp
          ? "Lengkapi ukuran Piston & Stroke untuk hitung CC!"
          : "Kapasitas Mesin (CC) wajib diisi!",
        "error"
      );
      return;
    }

    if (!tankCapacity || parseFloat(tankCapacity) <= 0) {
      showHud("Kapasitas Tangki Bensin wajib diisi!", "error");
      return;
    }

    setIsLoading(true);

    try {
      const finalVehicleName = `${vehicleName.trim()} (${finalCC.toFixed(0)}cc)`;
      const totalStrokeCalculated =
        parseFloat(baseStroke) + (parseFloat(strokeUp) || 0);

      await addDoc(collection(db, "vehicles"), {
        plate: plateNumber.trim().toUpperCase(),
        name: finalVehicleName,
        type: vehicleType,
        tankCapacity: parseFloat(tankCapacity) || 0,
        engineSpecs: {
          isBoreUp,
          calculatedCC: finalCC,
          piston: isBoreUp ? parseFloat(pistonBore) : null,
          strokeOri: isBoreUp ? parseFloat(baseStroke) : null,
          strokeUp: isBoreUp ? parseFloat(strokeUp) || 0 : null,
          totalStroke: isBoreUp ? totalStrokeCalculated : null,
          cylinders: isBoreUp ? parseInt(cylinderCount, 10) : 1,
          maxRpm: isBoreUp ? parseInt(targetRpm, 10) : null,
          pistonSpeed: isBoreUp ? resultPistonSpeed : null,
          injectorFlow: isBoreUp ? resultInjector : null,
          klepIn: isBoreUp && klepIn ? parseFloat(klepIn) : null,
          klepEx: isBoreUp && klepEx ? parseFloat(klepEx) : null,
          throttleBody:
            isBoreUp && throttleBody ? parseFloat(throttleBody) : null,
          compressionRatio:
            isBoreUp && compressionRatio ? compressionRatio : null,
          camshaft: isBoreUp && camshaft ? camshaft : null,
        },
        createdAt: serverTimestamp(),
        userId: auth.currentUser?.uid,
      });

      showHud("Kendaraan berhasil didaftarkan", "success");
      setTimeout(() => router.push('/'), 1300);
    } catch (error) {
      console.error(error);
      showHud("Gagal mendaftarkan kendaraan", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const cylinderOptions = ['1', '2', '4'];
  const cylIndex = Math.max(0, cylinderOptions.indexOf(cylinderCount));
  const isDangerSpeed = resultPistonSpeed !== null && resultPistonSpeed > 21;

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-clip flex justify-center">
      {/* Ambient Background Glow (Berubah Crimson saat Bore Up Aktif) */}
      <div
        className={`fixed top-[-140px] left-1/2 -translate-x-1/2 w-[440px] h-[320px] bg-gradient-to-b ${
          isBoreUp
            ? 'from-rose-500/24 via-red-600/12'
            : 'from-sky-500/18 via-indigo-600/10'
        } to-transparent blur-[100px] pointer-events-none z-0 ios-ambient-float transition-colors duration-700`}
      />

      <main className="w-full max-w-md min-h-screen relative z-10 pb-16 font-sans flex flex-col">
        {/* === iOS DYNAMIC PILL HUD === */}
        {hud && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[500] ios-pill-in pointer-events-none">
            <div className="flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-[#1c1c1f]/90 backdrop-blur-2xl border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_16px_40px_rgba(0,0,0,0.65)]">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center ${
                  hud.type === 'success'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-rose-500/20 text-rose-400'
                }`}
              >
                {hud.type === 'success' ? (
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.8} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.8} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
              </div>
              <span className="text-[13px] font-medium text-white/95 tracking-tight whitespace-nowrap">
                {hud.message}
              </span>
            </div>
          </div>
        )}

        {/* === SECTION 1: STICKY LIQUID GLASS HEADER === */}
        <header className="sticky top-0 z-40 px-5 pt-9 pb-4 bg-[#050507]/72 backdrop-blur-2xl border-b border-white/[0.06]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <Link
                href="/"
                aria-label="Back"
                className="ios-press w-10 h-10 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] flex items-center justify-center shrink-0"
              >
                <svg className="w-4 h-4 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <div>
                <h1 className="text-[19px] font-semibold tracking-tight text-white leading-tight">
                  Register Vehicle
                </h1>
                <p className="text-[11px] font-medium text-white/45 mt-0.5">
                  {isBoreUp ? 'Mode Mekanik Pro Aktif' : 'Profil & Spesifikasi Kendaraan'}
                </p>
              </div>
            </div>

            {isBoreUp && (
              <span className="px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-[10.5px] font-semibold text-rose-300 ios-modal-pop">
                Bore Up
              </span>
            )}
          </div>
        </header>

        <div className="px-5 pt-5 space-y-5 flex-1">
          {/* === SECTION 2: VEHICLE TYPE SLIDING SEGMENTED CONTROL === */}
          <section className="ios-reveal ios-delay-1">
            <div className="relative rounded-full bg-[#15161b]/85 backdrop-blur-xl p-1 border border-white/[0.1] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]">
              <div
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-white/[0.14] border border-white/[0.18] shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_4px_14px_rgba(0,0,0,0.3)] transition-transform duration-[380ms] ease-[cubic-bezier(0.34,1.36,0.64,1)]"
                style={{
                  transform: `translateX(${vehicleType === 'Motor' ? '0%' : '100%'})`,
                }}
              />
              <div className="relative z-10 grid grid-cols-2">
                <button
                  type="button"
                  onClick={() => setVehicleType('Motor')}
                  className={`py-2.5 text-[13px] font-semibold rounded-full flex items-center justify-center gap-2 transition-colors ${
                    vehicleType === 'Motor'
                      ? 'text-white'
                      : 'text-white/45 hover:text-white/75'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Motor
                </button>
                <button
                  type="button"
                  onClick={() => setVehicleType('Mobil')}
                  className={`py-2.5 text-[13px] font-semibold rounded-full flex items-center justify-center gap-2 transition-colors ${
                    vehicleType === 'Mobil'
                      ? 'text-white'
                      : 'text-white/45 hover:text-white/75'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l1.5-4.5A2 2 0 018.4 7h7.2a2 2 0 011.9 1.5L19 13m-14 0h14m-14 0v4a1 1 0 001 1h1a1 1 0 001-1v-1h8v1a1 1 0 001 1h1a1 1 0 001-1v-4" />
                  </svg>
                  Mobil
                </button>
              </div>
            </div>
          </section>

          {/* === SECTION 3: VEHICLE IDENTITY & TANK CARD === */}
          <section className="ios-reveal ios-delay-2 relative rounded-[28px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_18px_40px_rgba(0,0,0,0.45)] p-5 space-y-4 overflow-hidden">
            <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />

            <div>
              <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                Plat Nomor <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                placeholder="B 3254 BXA"
                className="w-full bg-white/[0.05] focus:bg-white/[0.07] px-4 py-3.5 rounded-[18px] text-white outline-none text-[15px] uppercase tracking-[0.18em] font-bold tabular-nums placeholder:text-white/25 placeholder:tracking-normal placeholder:font-normal border border-white/[0.08] focus:border-[#0A84FF]/60 transition-all"
              />
            </div>

            <div>
              <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                Nama Kendaraan (Model) <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={vehicleName}
                onChange={(e) => setVehicleName(e.target.value)}
                placeholder={
                  vehicleType === 'Motor'
                    ? 'Contoh: Honda Kharisma / Vario 150'
                    : 'Contoh: Honda Brio / Toyota Avanza'
                }
                className="w-full bg-white/[0.05] focus:bg-white/[0.07] px-4 py-3.5 rounded-[18px] text-white outline-none text-[14px] font-medium placeholder:text-white/25 border border-white/[0.08] focus:border-[#0A84FF]/60 transition-all"
              />
            </div>

            <div>
              <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                Kapasitas Tangki Bensin <span className="text-rose-400">*</span>
              </label>
              <div className="flex items-center bg-white/[0.05] focus-within:bg-white/[0.07] px-4 py-3.5 rounded-[18px] border border-white/[0.08] focus-within:border-[#0A84FF]/60 transition-all">
                <input
                  type="text"
                  inputMode="decimal"
                  value={tankCapacity}
                  onChange={(e) => handleNumberInput(e, setTankCapacity)}
                  placeholder={vehicleType === 'Motor' ? '4.3' : '42'}
                  className="w-full bg-transparent text-white outline-none text-[15px] font-semibold tabular-nums placeholder:text-white/25"
                />
                <span className="text-[12px] font-semibold text-white/45 ml-2 shrink-0">
                  Liter
                </span>
              </div>
            </div>
          </section>

          {/* === SECTION 4: ENGINE CAPACITY & BORE UP CALCULATOR === */}
          <section
            className={`ios-reveal ios-delay-3 relative rounded-[28px] bg-[#15161b]/84 backdrop-blur-2xl border p-5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_18px_40px_rgba(0,0,0,0.45)] transition-all duration-500 overflow-hidden ${
              isBoreUp
                ? 'border-rose-400/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_18px_48px_rgba(244,63,94,0.14)]'
                : 'border-white/[0.11]'
            }`}
          >
            <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />

            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h2 className="text-[14.5px] font-semibold text-white tracking-tight">
                  Kapasitas Mesin <span className="text-rose-400">*</span>
                </h2>
                <p className="text-[11px] text-white/45 mt-0.5">
                  Wajib diisi untuk keakuratan profil kendaraan.
                </p>
              </div>
            </div>

            {/* Input CC Standar */}
            {!isBoreUp && (
              <div className="flex items-center bg-white/[0.05] focus-within:bg-white/[0.07] px-4 py-3.5 rounded-[18px] border border-white/[0.08] focus-within:border-[#0A84FF]/60 transition-all ios-fade-in">
                <input
                  type="text"
                  inputMode="numeric"
                  value={manualCC}
                  onChange={(e) => handleNumberInput(e, setManualCC)}
                  placeholder={vehicleType === 'Motor' ? '125 / 150 / 250' : '1200 / 1500'}
                  className="w-full bg-transparent text-white font-semibold tabular-nums outline-none text-[16px] placeholder:text-white/25"
                />
                <span className="text-[12px] font-semibold text-white/45 ml-2">
                  CC
                </span>
              </div>
            )}

            {/* Native iOS Switch untuk Mode Bore Up (Khusus Motor) */}
            {vehicleType === 'Motor' && (
              <div
                onClick={() => setIsBoreUp(!isBoreUp)}
                className={`flex items-center justify-between cursor-pointer ${
                  !isBoreUp ? 'mt-5 pt-4 border-t border-white/[0.08]' : 'mt-1'
                }`}
              >
                <div className="pr-3">
                  <p
                    className={`text-[14px] font-semibold transition-colors ${
                      isBoreUp ? 'text-rose-300' : 'text-white/90'
                    }`}
                  >
                    Kalkulator Bore Up
                  </p>
                  <p className="text-[11px] text-white/45 mt-0.5">
                    Hitung CC murni, piston speed & jurnal mekanik pro
                  </p>
                </div>

                {/* iOS Style Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={isBoreUp}
                  className={`w-[51px] h-[31px] rounded-full p-[3px] transition-colors duration-300 shrink-0 flex items-center ${
                    isBoreUp
                      ? 'bg-rose-500 shadow-[0_0_16px_rgba(244,63,94,0.45)]'
                      : 'bg-white/[0.16]'
                  }`}
                >
                  <span
                    className={`w-[25px] h-[25px] bg-white rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                      isBoreUp ? 'translate-x-[20px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            )}

            {/* PANEL KALKULATOR BORE UP */}
            {isBoreUp && vehicleType === 'Motor' && (
              <div className="mt-5 pt-5 border-t border-rose-400/20 space-y-6 ios-fade-in">
                {/* Live Telemetry Glass Dashboard */}
                <div className="rounded-[24px] bg-gradient-to-br from-rose-950/50 via-[#191218]/90 to-[#111116] border border-rose-400/25 p-4 space-y-3.5 relative overflow-hidden">
                  <div className="pointer-events-none absolute -top-8 -right-8 w-28 h-28 bg-rose-500/20 rounded-full blur-2xl" />

                  <div className="flex items-baseline justify-between pb-3 border-b border-white/[0.08] relative z-10">
                    <div>
                      <span className="text-[11px] text-white/55 font-semibold uppercase tracking-wider block">
                        Kapasitas Murni
                      </span>
                      <span className="text-[10px] text-white/35">
                        Total Stroke:{' '}
                        {((parseFloat(baseStroke) || 0) + (parseFloat(strokeUp) || 0)).toFixed(1)}{' '}
                        mm
                      </span>
                    </div>
                    <p className="text-[28px] font-bold text-white tabular-nums tracking-tight leading-none">
                      {resultCC ? resultCC.toFixed(1) : '0.0'}{' '}
                      <span className="text-[13px] font-semibold text-rose-400">
                        CC
                      </span>
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 relative z-10">
                    <div className="rounded-[18px] bg-white/[0.04] border border-white/[0.07] p-3">
                      <span className="text-[10px] text-white/45 font-semibold uppercase tracking-wider block">
                        Piston Speed
                      </span>
                      <p className="text-[18px] font-bold text-white tabular-nums mt-1">
                        {resultPistonSpeed ? resultPistonSpeed.toFixed(1) : '0.0'}{' '}
                        <span className="text-[11px] font-medium text-white/45">
                          m/s
                        </span>
                      </p>
                      {resultPistonSpeed !== null && (
                        <span
                          className={`inline-block mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            isDangerSpeed
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-400/25'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/25'
                          }`}
                        >
                          {isDangerSpeed ? 'Rentan Jebol' : 'Aman Daily'}
                        </span>
                      )}
                    </div>

                    <div className="rounded-[18px] bg-white/[0.04] border border-white/[0.07] p-3">
                      <span className="text-[10px] text-white/45 font-semibold uppercase tracking-wider block">
                        Est. Injektor
                      </span>
                      <p className="text-[18px] font-bold text-white tabular-nums mt-1">
                        {resultInjector ? resultInjector.toFixed(0) : '0'}{' '}
                        <span className="text-[11px] font-medium text-white/45">
                          cc/min
                        </span>
                      </p>
                      <span className="inline-block mt-1.5 text-[10px] font-medium text-white/40 tabular-nums">
                        @ {targetRpm || '9000'} RPM
                      </span>
                    </div>
                  </div>
                </div>

                {/* 1. Dimensi Blok Mesin */}
                <div className="space-y-3.5">
                  <h4 className="text-[11px] font-semibold text-rose-300 uppercase tracking-wider px-1">
                    1. Dimensi Blok Mesin (Wajib)
                  </h4>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-white/45 font-medium ml-1 mb-1.5 block">
                        Piston Akhir (mm)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={pistonBore}
                        onChange={(e) => handleNumberInput(e, setPistonBore)}
                        placeholder="58"
                        className="w-full bg-white/[0.05] px-3.5 py-3 rounded-[16px] text-white outline-none text-[14px] font-semibold tabular-nums placeholder:text-white/25 border border-white/[0.08] focus:border-rose-400/60 transition"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-white/45 font-medium ml-1 mb-1.5 block">
                        Stroke Ori (mm)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={baseStroke}
                        onChange={(e) => handleNumberInput(e, setBaseStroke)}
                        placeholder="57.9"
                        className="w-full bg-white/[0.05] px-3.5 py-3 rounded-[16px] text-white outline-none text-[14px] font-semibold tabular-nums placeholder:text-white/25 border border-white/[0.08] focus:border-rose-400/60 transition"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-white/45 font-medium ml-1 mb-1.5 block">
                        + Stroke Up <span className="text-white/30">(mm)</span>
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={strokeUp}
                        onChange={(e) => handleNumberInput(e, setStrokeUp)}
                        placeholder="0 / 4"
                        className="w-full bg-white/[0.05] px-3.5 py-3 rounded-[16px] text-white outline-none text-[14px] font-semibold tabular-nums placeholder:text-white/25 border border-white/[0.08] focus:border-rose-400/60 transition"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-white/45 font-medium ml-1 mb-1.5 block">
                        Jumlah Silinder
                      </label>
                      <div className="relative rounded-[16px] bg-white/[0.05] p-1 border border-white/[0.08] h-[46px] flex items-center">
                        <div
                          className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-[12px] bg-rose-500 shadow-[0_4px_12px_rgba(244,63,94,0.4)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)]"
                          style={{ transform: `translateX(${cylIndex * 100}%)` }}
                        />
                        <div className="relative z-10 grid grid-cols-3 w-full">
                          {cylinderOptions.map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setCylinderCount(num)}
                              className={`py-1.5 text-[12.5px] font-bold tabular-nums transition-colors ${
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
                  </div>

                  <div>
                    <label className="text-[11px] text-white/45 font-medium ml-1 mb-1.5 block">
                      Max RPM <span className="text-white/30">(Limit ECU/CDI)</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={targetRpm}
                      onChange={(e) => handleNumberInput(e, setTargetRpm)}
                      placeholder="9000"
                      className="w-full bg-white/[0.05] px-3.5 py-3 rounded-[16px] text-white outline-none text-[14px] font-semibold tabular-nums placeholder:text-white/25 border border-white/[0.08] focus:border-rose-400/60 transition"
                    />
                  </div>
                </div>

                {/* 2. Jurnal Spesifikasi Racing */}
                <div className="space-y-3.5 pt-4 border-t border-white/[0.08]">
                  <h4 className="text-[11px] font-semibold text-white/60 uppercase tracking-wider px-1">
                    2. Jurnal Spesifikasi (Opsional)
                  </h4>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-white/45 font-medium ml-1 mb-1.5 block">
                        Klep IN (mm)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={klepIn}
                        onChange={(e) => handleNumberInput(e, setKlepIn)}
                        placeholder="31"
                        className="w-full bg-white/[0.05] px-3.5 py-3 rounded-[16px] text-white outline-none text-[14px] font-medium tabular-nums placeholder:text-white/25 border border-white/[0.08] focus:border-sky-400/50 transition"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-white/45 font-medium ml-1 mb-1.5 block">
                        Klep EX (mm)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={klepEx}
                        onChange={(e) => handleNumberInput(e, setKlepEx)}
                        placeholder="26"
                        className="w-full bg-white/[0.05] px-3.5 py-3 rounded-[16px] text-white outline-none text-[14px] font-medium tabular-nums placeholder:text-white/25 border border-white/[0.08] focus:border-sky-400/50 transition"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-white/45 font-medium ml-1 mb-1.5 block">
                        TB / Karbu (mm)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={throttleBody}
                        onChange={(e) => handleNumberInput(e, setThrottleBody)}
                        placeholder="32"
                        className="w-full bg-white/[0.05] px-3.5 py-3 rounded-[16px] text-white outline-none text-[14px] font-medium tabular-nums placeholder:text-white/25 border border-white/[0.08] focus:border-sky-400/50 transition"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-white/45 font-medium ml-1 mb-1.5 block">
                        Kompresi
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={compressionRatio}
                        onChange={(e) =>
                          handleNumberInput(e, setCompressionRatio)
                        }
                        placeholder="12.5"
                        className="w-full bg-white/[0.05] px-3.5 py-3 rounded-[16px] text-white outline-none text-[14px] font-medium tabular-nums placeholder:text-white/25 border border-white/[0.08] focus:border-sky-400/50 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-white/45 font-medium ml-1 mb-1.5 block">
                      Noken As / Camshaft
                    </label>
                    <input
                      type="text"
                      value={camshaft}
                      onChange={(e) => setCamshaft(e.target.value)}
                      placeholder="Contoh: BRT T1 / Lift 8.5"
                      className="w-full bg-white/[0.05] px-3.5 py-3 rounded-[16px] text-white outline-none text-[14px] font-medium placeholder:text-white/25 border border-white/[0.08] focus:border-sky-400/50 transition"
                    />
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* === SUBMIT BUTTON === */}
          <div className="ios-reveal ios-delay-4 pt-1">
            <button
              onClick={handleSubmit}
              disabled={isLoading}
              type="button"
              className={`ios-press w-full py-4 rounded-full font-semibold text-[15px] tracking-tight flex justify-center items-center gap-2 transition-all ${
                isLoading
                  ? 'bg-white/15 text-white/45 cursor-not-allowed'
                  : isBoreUp
                    ? 'bg-gradient-to-r from-rose-500 to-red-600 hover:brightness-110 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_10px_28px_rgba(244,63,94,0.42)]'
                    : 'bg-[#0A84FF] hover:bg-[#1a8fff] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_10px_28px_rgba(10,132,255,0.42)]'
              }`}
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="3.5" />
                    <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z" />
                  </svg>
                  <span>Mendaftarkan...</span>
                </>
              ) : (
                <span>Daftarkan Kendaraan</span>
              )}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}