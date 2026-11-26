// @ts-nocheck
"use client";
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { db, auth } from '@/lib/firebase';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { Geolocation } from '@capacitor/geolocation';
import { registerPlugin } from '@capacitor/core';
import { useLanguage } from '@/context/LanguageContext';

const BackgroundGeolocation: any = registerPlugin('BackgroundGeolocation');

export default function SmartOdo() {
  const router = useRouter();
  const { lang = 'id' } = useLanguage?.() || { lang: 'id' };

  const [hud, setHud] = useState<{
    message: string;
    type: 'success' | 'error' | 'loading';
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [vehicles, setVehicles] = useState<any[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [isVehicleDropdownOpen, setIsVehicleDropdownOpen] = useState(false);

  const [distanceKM, setDistanceKM] = useState('');
  const [note, setNote] = useState('');

  const [isTracking, setIsTracking] = useState(false);
  const [displayDistance, setDisplayDistance] = useState("0.00");
  const liveDistanceRef = useRef(0);
  const lastPosRef = useRef<{ lat: number; lon: number } | null>(null);
  const watchIdRef = useRef<string | null>(null);

  const [speedMs, setSpeedMs] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const [avgSpeedFinal, setAvgSpeedFinal] = useState("0.0");

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const q = query(
          collection(db, "vehicles"),
          where("userId", "==", user.uid)
        );
        const snap = await getDocs(q);
        const vList: any[] = [];
        snap.forEach((docItem) => vList.push(docItem.data()));
        setVehicles(vList);
        if (vList.length > 0) setSelectedVehicle(vList[0].plate);
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    const trackingState = localStorage.getItem('bri9_isTracking');
    if (trackingState === 'true') {
      setIsTracking(true);
      const savedDist = localStorage.getItem('bri9_liveDistance') || "0.00";
      setDisplayDistance(savedDist);
      liveDistanceRef.current = parseFloat(savedDist);
      const savedWatcherId = localStorage.getItem('bri9_watcherId');
      if (savedWatcherId) watchIdRef.current = savedWatcherId;

      resumeTracking();
    }
  }, []);

  const showHud = (
    message: string,
    type: 'success' | 'error' | 'loading' = 'error'
  ) => {
    setHud({ message, type });
    if (type !== 'loading') setTimeout(() => setHud(null), 2600);
  };

  const getDistanceFromLatLonInKm = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const resumeTracking = async () => {
    try {
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
      });
      lastPosRef.current = {
        lat: position.coords.latitude,
        lon: position.coords.longitude,
      };

      const watcherId = await BackgroundGeolocation.addWatcher(
        {
          backgroundMessage:
            lang === 'en'
              ? "Resuming distance tracking..."
              : "Melanjutkan pelacakan jarak...",
          backgroundTitle:
            lang === 'en' ? "Bri9 Smart Odo Active" : "Bri9 Smart Odo Aktif",
          requestPermissions: true,
          stale: false,
          distanceFilter: 10,
        },
        (location: any, error: any) => {
          if (error) return;
          if (location && lastPosRef.current) {
            const currentSpeedMs =
              location.speed && location.speed > 0 ? location.speed : 0;
            setSpeedMs(currentSpeedMs);
            setSpeedKmh(currentSpeedMs * 3.6);

            const dist = getDistanceFromLatLonInKm(
              lastPosRef.current.lat,
              lastPosRef.current.lon,
              location.latitude,
              location.longitude
            );
            if (dist > 0.01) {
              liveDistanceRef.current += dist;
              const newDistString = liveDistanceRef.current.toFixed(2);
              setDisplayDistance(newDistString);
              localStorage.setItem('bri9_liveDistance', newDistString);
              lastPosRef.current = {
                lat: location.latitude,
                lon: location.longitude,
              };
            }
          }
        }
      );
      watchIdRef.current = watcherId;
      localStorage.setItem('bri9_watcherId', watcherId);
    } catch (err) {
      console.log("Gagal menyambung ulang sensor GPS", err);
    }
  };

  const startTracking = async () => {
    try {
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
      });
      lastPosRef.current = {
        lat: position.coords.latitude,
        lon: position.coords.longitude,
      };

      setIsTracking(true);
      liveDistanceRef.current = 0;
      setDisplayDistance("0.00");

      startTimeRef.current = Date.now();
      localStorage.setItem('bri9_startTime', startTimeRef.current.toString());
      localStorage.setItem('bri9_isTracking', 'true');
      localStorage.setItem('bri9_liveDistance', '0.00');

      const watcherId = await BackgroundGeolocation.addWatcher(
        {
          backgroundMessage:
            lang === 'en'
              ? "Recording your travel distance."
              : "Sedang merekam jarak perjalanan Anda.",
          backgroundTitle:
            lang === 'en' ? "Bri9 Smart Odo Active" : "Bri9 Smart Odo Aktif",
          requestPermissions: true,
          stale: false,
          distanceFilter: 10,
        },
        (location: any, error: any) => {
          if (error) return;
          if (location && lastPosRef.current) {
            const currentSpeedMs =
              location.speed && location.speed > 0 ? location.speed : 0;
            setSpeedMs(currentSpeedMs);
            setSpeedKmh(currentSpeedMs * 3.6);

            const dist = getDistanceFromLatLonInKm(
              lastPosRef.current.lat,
              lastPosRef.current.lon,
              location.latitude,
              location.longitude
            );
            if (dist > 0.01) {
              liveDistanceRef.current += dist;
              const newDistString = liveDistanceRef.current.toFixed(2);
              setDisplayDistance(newDistString);
              localStorage.setItem('bri9_liveDistance', newDistString);
              lastPosRef.current = {
                lat: location.latitude,
                lon: location.longitude,
              };
            }
          }
        }
      );

      watchIdRef.current = watcherId;
      localStorage.setItem('bri9_watcherId', watcherId);
      showHud(
        lang === 'en' ? "GPS tracking started" : "Lacak GPS berjalan",
        "success"
      );
    } catch (error) {
      setIsTracking(false);
      localStorage.removeItem('bri9_isTracking');
      showHud(
        lang === 'en' ? "Failed to start GPS" : "Gagal menyalakan GPS",
        "error"
      );
    }
  };

  const stopTracking = async () => {
    try {
      if (watchIdRef.current !== null) {
        await BackgroundGeolocation.removeWatcher({ id: watchIdRef.current });
      }
    } catch (err) {
      console.warn("Sensor mungkin mati tertutup sistem", err);
    } finally {
      watchIdRef.current = null;
      setIsTracking(false);
      localStorage.removeItem('bri9_isTracking');
      localStorage.removeItem('bri9_liveDistance');
      localStorage.removeItem('bri9_watcherId');

      setSpeedKmh(0);
      setSpeedMs(0);

      const finalDist = liveDistanceRef.current.toFixed(2);
      setDistanceKM(finalDist);

      let finalAvg = 0;
      const storedStart = localStorage.getItem('bri9_startTime');
      const startT =
        startTimeRef.current || (storedStart ? parseInt(storedStart, 10) : Date.now());
      const durationHours = (Date.now() - startT) / (1000 * 60 * 60);

      if (durationHours > 0 && liveDistanceRef.current > 0) {
        finalAvg = liveDistanceRef.current / durationHours;
      }
      setAvgSpeedFinal(finalAvg.toFixed(1));
      localStorage.removeItem('bri9_startTime');

      showHud(
        lang === 'en'
          ? `Distance: ${finalDist} KM · Avg ${finalAvg.toFixed(1)} km/h`
          : `Jarak: ${finalDist} KM · Avg ${finalAvg.toFixed(1)} km/j`,
        "success"
      );
    }
  };

  const handleSubmit = async () => {
    if (!distanceKM.trim() || Number(distanceKM) <= 0)
      return showHud(
        lang === 'en' ? "Distance (KM) is required" : "Jarak tempuh (KM) wajib diisi",
        "error"
      );
    if (!selectedVehicle)
      return showHud(
        lang === 'en' ? "Select a vehicle first" : "Pilih kendaraan terlebih dahulu",
        "error"
      );
    if (!note.trim())
      return showHud(
        lang === 'en' ? "Trip destination is required" : "Tujuan perjalanan wajib diisi",
        "error"
      );
    if (isTracking)
      return showHud(
        lang === 'en' ? "Stop GPS before saving" : "Matikan GPS sebelum menyimpan",
        "error"
      );

    setIsLoading(true);
    try {
      const dist = parseFloat(distanceKM.replace(',', '.'));
      const logQ = query(
        collection(db, "vehicle_logs"),
        where("userId", "==", auth.currentUser?.uid)
      );
      const logSnap = await getDocs(logQ);
      let currentOdo = 0;
      logSnap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.plateNumber === selectedVehicle && d.odometer > currentOdo)
          currentOdo = d.odometer;
      });
      const newOdo = currentOdo + dist;

      await addDoc(collection(db, "vehicle_logs"), {
        plateNumber: selectedVehicle,
        userId: auth.currentUser?.uid,
        type: 'trip',
        odometer: newOdo,
        distanceAdded: dist,
        avgSpeedKmh: avgSpeedFinal,
        date: new Date().toISOString(),
        createdAt: serverTimestamp(),
        note: `Rute: ${note}`,
      });

      showHud(
        lang === 'en' ? "Distance saved" : "Jarak berhasil ditambahkan",
        "success"
      );
      setTimeout(() => router.push('/'), 1300);
    } catch (error) {
      showHud(
        lang === 'en' ? "Failed to save data" : "Gagal menyimpan data",
        "error"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const activeVehicle = vehicles.find((v) => v.plate === selectedVehicle);

  const maxSpeed = 160;
  const currentSpeed = Math.min(Math.max(speedKmh, 0), maxSpeed);
  const needleAngle = (currentSpeed / maxSpeed) * 270 - 135;

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-clip flex justify-center">
      {/* Ambient Depth Glow */}
      <div
        className={`fixed top-[-140px] left-1/2 -translate-x-1/2 w-[440px] h-[320px] bg-gradient-to-b ${
          isTracking
            ? 'from-rose-500/22 via-blue-600/12'
            : 'from-[#0A84FF]/20 via-indigo-600/10'
        } to-transparent blur-[100px] pointer-events-none z-0 ios-ambient-float transition-colors duration-700`}
      />

      <main className="w-full max-w-md min-h-screen relative z-10 pb-14 font-sans flex flex-col">
        {/* === iOS DYNAMIC PILL HUD === */}
        {hud && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[500] ios-pill-in pointer-events-none">
            <div className="flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-[#1c1c1f]/90 backdrop-blur-2xl border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_16px_40px_rgba(0,0,0,0.65)]">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center ${
                  hud.type === 'success'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : hud.type === 'loading'
                      ? 'bg-sky-500/20 text-sky-400'
                      : 'bg-rose-500/20 text-rose-400'
                }`}
              >
                {hud.type === 'success' ? (
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.8} d="M5 13l4 4L19 7" />
                  </svg>
                ) : hud.type === 'loading' ? (
                  <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="3.5" />
                    <path className="opacity-85" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z" />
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
                  Smart Odo
                </h1>
                <p className="text-[11px] font-medium text-white/45 mt-0.5 truncate">
                  {lang === 'en'
                    ? 'GPS Trip & Speedometer'
                    : 'Pelacak Jarak & Speedometer GPS'}
                </p>
              </div>
            </div>

            {isTracking && (
              <div className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/15 border border-rose-400/30 text-[10.5px] font-semibold text-rose-300 ios-modal-pop">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-400" />
                </span>
                LIVE GPS
              </div>
            )}
          </div>
        </header>

        <div className="px-5 pt-5 space-y-5 flex-1 flex flex-col">
          {/* === SECTION 2: LIQUID GLASS SPEEDOMETER & TELEMETRY CARD === */}
          <section className="ios-reveal ios-delay-1 relative rounded-[30px] bg-gradient-to-br from-[#122038]/85 via-[#141720]/92 to-[#0e1015]/95 backdrop-blur-2xl border border-white/[0.13] shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_20px_50px_rgba(0,0,0,0.52)] p-6 flex flex-col items-center overflow-hidden">
            <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent" />
            <div className="pointer-events-none absolute -top-12 -left-12 w-36 h-36 bg-sky-500/15 rounded-full blur-3xl" />

            {/* ANALOG + DIGITAL GLASS SPEEDOMETER */}
            <div className="relative w-64 h-64 mt-1 flex items-center justify-center rounded-full bg-gradient-to-b from-[#1a1c24]/95 to-[#090a0d]/95 border border-white/[0.14] shadow-[inset_0_2px_18px_rgba(0,0,0,0.85),0_14px_34px_rgba(0,0,0,0.65)]">
              {/* TICK MARKS */}
              {[...Array(17)].map((_, i) => {
                const speedVal = i * 10;
                const angle = (speedVal / 160) * 270 - 135;
                const isMajor = speedVal % 20 === 0;

                return (
                  <div
                    key={i}
                    className="absolute inset-0 flex flex-col items-center pointer-events-none"
                    style={{ transform: `rotate(${angle}deg)` }}
                  >
                    <div
                      className={`rounded-full mt-2.5 transition-all ${
                        isMajor
                          ? 'w-1 h-3.5 bg-white/75'
                          : 'w-0.5 h-2 bg-white/25'
                      }`}
                    />
                    {isMajor && (
                      <span
                        className="mt-1 text-[10.5px] font-bold text-white/50 tabular-nums"
                        style={{ transform: `rotate(${-angle}deg)` }}
                      >
                        {speedVal}
                      </span>
                    )}
                  </div>
                );
              })}

              {/* DIGITAL SPEED CENTER */}
              <div className="absolute flex flex-col items-center justify-center top-1/4 translate-y-2 z-20 pointer-events-none">
                <span className="text-[54px] font-bold text-white leading-none tracking-tight tabular-nums drop-shadow-[0_0_18px_rgba(56,189,248,0.28)]">
                  {speedKmh.toFixed(0)}
                </span>
                <span className="text-[9.5px] font-semibold text-sky-400 tracking-[0.2em] uppercase mt-1">
                  KM/H
                </span>
              </div>

              {/* TRIP METER CAPSULE */}
              <div className="absolute bottom-8 bg-white/[0.07] backdrop-blur-xl px-4 py-1.5 rounded-full border border-white/[0.12] shadow-inner z-10 flex items-center justify-center">
                <span className="text-[11px] font-semibold text-white/55 tracking-wider tabular-nums">
                  TRIP{' '}
                  <span className="text-white font-bold ml-1.5">
                    {displayDistance}
                  </span>{' '}
                  <span className="text-[10px] text-white/40">KM</span>
                </span>
              </div>

              {/* NEEDLE */}
              <div
                className="absolute bottom-1/2 left-1/2 w-1.5 origin-bottom rounded-t-full z-30 transition-transform ease-out pointer-events-none"
                style={{
                  height: '38%',
                  transform: `translateX(-50%) rotate(${needleAngle}deg)`,
                  backgroundColor: '#fb7185',
                  boxShadow: '0 0 14px rgba(251,113,133,0.9)',
                  transitionDuration: '500ms',
                }}
              >
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3 h-14 bg-rose-400 blur-[7px] opacity-80" />
              </div>

              {/* NEEDLE HUB */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-gradient-to-br from-white/30 to-[#14151a] rounded-full border border-white/25 z-40 shadow-[0_4px_12px_rgba(0,0,0,0.8)]" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 bg-rose-400 rounded-full z-50 shadow-[0_0_10px_rgba(251,113,133,0.9)]" />
            </div>

            {/* M / SEC & KM / H METRICS */}
            <div className="grid grid-cols-2 gap-3 w-full mt-6 z-10">
              <div className="rounded-[20px] bg-white/[0.04] border border-white/[0.07] py-3 px-3 flex flex-col items-center justify-center">
                <p className="text-[20px] font-bold text-sky-400 tabular-nums leading-tight">
                  {speedMs.toFixed(1)}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-white/45 uppercase mt-0.5">
                  {lang === 'en' ? 'M / Sec' : 'M / Detik'}
                </p>
              </div>
              <div className="rounded-[20px] bg-white/[0.04] border border-white/[0.07] py-3 px-3 flex flex-col items-center justify-center">
                <p className="text-[20px] font-bold text-white tabular-nums leading-tight">
                  {speedKmh.toFixed(1)}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-white/45 uppercase mt-0.5">
                  {lang === 'en' ? 'KM / H' : 'KM / Jam'}
                </p>
              </div>
            </div>

            {/* TRACKING CONTROL BUTTON */}
            <div className="mt-4 w-full z-10">
              {isTracking ? (
                <button
                  type="button"
                  onClick={stopTracking}
                  className="ios-press w-full bg-rose-500/18 hover:bg-rose-500/28 text-rose-300 py-3.5 rounded-full font-semibold text-[14.5px] border border-rose-400/30 flex items-center justify-center gap-2.5 shadow-[0_8px_24px_rgba(244,63,94,0.2)] transition-all"
                >
                  <span className="flex h-2.5 w-2.5 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-400" />
                  </span>
                  {lang === 'en' ? 'End Trip' : 'Akhiri Perjalanan'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startTracking}
                  className="ios-press w-full bg-[#0A84FF] hover:bg-[#1a8fff] text-white py-3.5 rounded-full font-semibold text-[14.5px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_10px_28px_rgba(10,132,255,0.42)] flex items-center justify-center gap-2 transition-all"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {lang === 'en' ? 'Start Engine (Track)' : 'Start Mesin (Lacak)'}
                </button>
              )}
            </div>
          </section>

          {/* === SECTION 3: TRIP LOG FORM GLASS CARD === */}
          <section className="ios-reveal ios-delay-2 relative rounded-[28px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_18px_40px_rgba(0,0,0,0.45)] p-5 space-y-4 mt-auto">
            <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />

            <div className="flex gap-3">
              <div className="w-28 shrink-0">
                <label className="text-[11px] text-white/50 font-medium ml-1 mb-1.5 block">
                  {lang === 'en' ? 'Distance (KM)' : 'Jarak (KM)'}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={distanceKM}
                  onChange={(e) => setDistanceKM(e.target.value)}
                  placeholder="0.0"
                  className="w-full bg-white/[0.05] focus:bg-white/[0.08] text-white placeholder:text-white/25 px-3.5 py-3.5 rounded-[18px] outline-none border border-white/[0.08] focus:border-[#0A84FF]/60 text-[15px] font-bold tabular-nums transition-all"
                />
              </div>

              <div className="flex-1 min-w-0 relative z-20">
                <label className="text-[11px] text-white/50 font-medium ml-1 mb-1.5 block">
                  {lang === 'en' ? 'Vehicle' : 'Kendaraan'}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setIsVehicleDropdownOpen(!isVehicleDropdownOpen)
                  }
                  className="ios-press w-full bg-white/[0.05] hover:bg-white/[0.08] text-white px-4 py-3.5 rounded-[18px] flex justify-between items-center text-[13.5px] border border-white/[0.08] font-medium transition-all"
                >
                  <span className="truncate pr-2 tabular-nums">
                    {activeVehicle
                      ? activeVehicle.plate
                      : lang === 'en'
                        ? 'Select Vehicle'
                        : 'Pilih Kendaraan'}
                  </span>
                  <svg
                    className={`w-4 h-4 text-white/45 shrink-0 transition-transform duration-300 ${
                      isVehicleDropdownOpen ? 'rotate-180' : ''
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isVehicleDropdownOpen && vehicles.length > 0 && (
                  <div className="absolute bottom-full mb-2 z-30 w-full rounded-[20px] bg-[#1f2027]/95 backdrop-blur-2xl border border-white/15 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.75)] max-h-48 overflow-y-auto ios-modal-pop origin-bottom">
                    {vehicles.map((v: any) => (
                      <button
                        type="button"
                        key={v.plate}
                        onClick={() => {
                          setSelectedVehicle(v.plate);
                          setIsVehicleDropdownOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 text-[13px] font-medium flex items-center justify-between gap-2 transition-colors border-b border-white/[0.06] last:border-0 ${
                          selectedVehicle === v.plate
                            ? 'bg-[#0A84FF]/15 text-[#5EB0FF]'
                            : 'text-white/85 hover:bg-white/[0.08]'
                        }`}
                      >
                        <span className="truncate">
                          {v.name} ({v.plate})
                        </span>
                        {selectedVehicle === v.plate && (
                          <span className="text-xs shrink-0">✓</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="text-[11px] text-white/50 font-medium ml-1 mb-1.5 block">
                {lang === 'en' ? 'Trip Destination' : 'Tujuan Perjalanan'}
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? "e.g. Going to the office"
                    : "Contoh: Pergi ke kantor / Kampus"
                }
                className="w-full bg-white/[0.05] focus:bg-white/[0.08] text-white placeholder:text-white/25 px-4 py-3.5 rounded-[18px] outline-none border border-white/[0.08] focus:border-[#0A84FF]/60 text-[14px] font-medium transition-all"
              />
            </div>

            <button
              onClick={handleSubmit}
              disabled={isLoading}
              type="button"
              className={`ios-press w-full py-3.5 rounded-full font-semibold text-[15px] tracking-tight mt-1 flex items-center justify-center gap-2 transition-all ${
                isLoading
                  ? 'bg-white/15 text-white/45 cursor-not-allowed'
                  : 'bg-[#0A84FF] hover:bg-[#1a8fff] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_10px_28px_rgba(10,132,255,0.42)]'
              }`}
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="3.5" />
                    <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z" />
                  </svg>
                  <span>{lang === 'en' ? 'Saving...' : 'Menyimpan...'}</span>
                </>
              ) : (
                <span>
                  {lang === 'en' ? 'Save Distance' : 'Simpan Jarak'}
                </span>
              )}
            </button>
          </section>
        </div>
      </main>
    </div>
  );
}