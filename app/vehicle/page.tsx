// @ts-nocheck
"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { db, auth } from '@/lib/firebase';
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  getDocs,
  onSnapshot,
  orderBy,
  doc,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

type OilViscosity = '10W-30' | '10W-40' | '20W-50' | 'Full Synthetic';

const oilData: Record<OilViscosity, { limit: number; desc: string }> = {
  '10W-30': {
    limit: 3000,
    desc: 'Optimal for modern daily engines (esp. Honda). Change every 3,000 KM.',
  },
  '10W-40': {
    limit: 3000,
    desc: 'Standard semi-synthetic for daily use. Change every 3,000 KM.',
  },
  '20W-50': {
    limit: 2000,
    desc: 'Thicker mineral oil for older engines. Change every 2,000 KM.',
  },
  'Full Synthetic': {
    limit: 4000,
    desc: 'Maximum protection for sport/touring. Change every 4,000 KM.',
  },
};

export default function UpdateVehicle() {
  const router = useRouter();

  const [type, setType] = useState<'fuel' | 'oil'>('fuel');
  const [isLoading, setIsLoading] = useState(false);
  const [hud, setHud] = useState<{
    message: string;
    type: 'success' | 'error' | 'loading';
  } | null>(null);

  const [plateNumber, setPlateNumber] = useState('');
  const [odometer, setOdometer] = useState('');

  const [liters, setLiters] = useState('');
  const [fuelPrice, setFuelPrice] = useState('');
  const [fuelType, setFuelType] = useState('Pertalite');

  const fuelOptions = [
    'Pertalite',
    'Biosolar',
    'Pertamax',
    'Pertamax Green 95',
    'Pertamax Turbo',
    'Dexlite',
    'Pertamina Dex',
  ];

  // HARGA BBM USER
  const [userFuelPrices, setUserFuelPrices] = useState<Record<string, number>>({
    Pertalite: 10000,
    Biosolar: 6800,
    Pertamax: 16250,
    'Pertamax Green 95': 17000,
    'Pertamax Turbo': 19300,
    Dexlite: 19700,
    'Pertamina Dex': 21150,
  });

  const [isFullTank, setIsFullTank] = useState(false);

  const [oilViscosity, setOilViscosity] = useState<OilViscosity>('10W-40');
  const [oilPrice, setOilPrice] = useState('');
  const oilOptions: OilViscosity[] = [
    '10W-30',
    '10W-40',
    '20W-50',
    'Full Synthetic',
  ];

  const [paymentMethod, setPaymentMethod] = useState<'Transfer' | 'Cash'>('Transfer');
  const [vehicleInfo, setVehicleInfo] = useState<any>(null);
  const [tripHistory, setTripHistory] = useState<any[]>([]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        const unsubUser = onSnapshot(doc(db, "users", user.uid), (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.fuelPrices) {
              setUserFuelPrices(data.fuelPrices);
            }
          }
        });
        return () => unsubUser();
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get('plate');
    if (p) {
      setPlateNumber(p);
      fetchVehicleInfo(p);
      fetchLatestOdometer(p);
    }
  }, []);

  useEffect(() => {
    if (!plateNumber) return;

    const qLogs = query(
      collection(db, "vehicle_logs"),
      where("plateNumber", "==", plateNumber),
      where("type", "==", "trip"),
      orderBy("date", "desc")
    );

    const unsub = onSnapshot(qLogs, (snap) => {
      const logs: any[] = [];
      snap.forEach((docItem) => logs.push({ id: docItem.id, ...docItem.data() }));
      setTripHistory(logs);
    });

    return () => unsub();
  }, [plateNumber]);

  const fetchVehicleInfo = async (plate: string) => {
    try {
      const q = query(collection(db, "vehicles"), where("plate", "==", plate));
      const snap = await getDocs(q);
      if (!snap.empty) setVehicleInfo(snap.docs[0].data());
    } catch (error) {
      console.log("Gagal memuat detail kendaraan.");
    }
  };

  const fetchLatestOdometer = async (plate: string) => {
    try {
      const q = query(
        collection(db, "vehicle_logs"),
        where("plateNumber", "==", plate)
      );
      const snap = await getDocs(q);

      let maxOdo = 0;
      snap.forEach((docItem) => {
        const data = docItem.data();
        if (data.odometer && data.odometer > maxOdo) {
          maxOdo = data.odometer;
        }
      });

      if (maxOdo > 0) {
        setOdometer(formatThousand(maxOdo.toString()));
      }
    } catch (error) {
      console.log("Gagal memuat odometer terakhir:", error);
    }
  };

  const showHud = (
    message: string,
    hudType: 'success' | 'error' | 'loading' = 'error'
  ) => {
    setHud({ message, type: hudType });
    if (hudType !== 'loading') setTimeout(() => setHud(null), 2600);
  };

  const formatThousand = (val: string) =>
    val.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  const handleOdometer = (e: any) =>
    setOdometer(formatThousand(e.target.value));

  // AUTO-CALCULATE DARI LITER KE HARGA
  const handleLiters = (e: any) => {
    let val = e.target.value.replace(/[^0-9.]/g, '');
    const parts = val.split('.');
    if (parts.length > 2) val = parts[0] + '.' + parts.slice(1).join('');
    setLiters(val);

    if (val) {
      const parsedLiters = parseFloat(val);
      const pricePerLiter = userFuelPrices[fuelType] || 0;
      const calculatedPrice = Math.round(parsedLiters * pricePerLiter);
      setFuelPrice(formatThousand(calculatedPrice.toString()));
    } else {
      setFuelPrice('');
    }
  };

  // AUTO-CALCULATE DARI HARGA KE LITER
  const handleFuelPrice = (e: any) => {
    const formatted = formatThousand(e.target.value);
    setFuelPrice(formatted);

    const rawPrice = Number(formatted.replace(/\./g, ''));
    if (rawPrice > 0) {
      const pricePerLiter = userFuelPrices[fuelType] || 0;
      if (pricePerLiter > 0) {
        const calculatedLiters = (rawPrice / pricePerLiter).toFixed(2);
        setLiters(calculatedLiters);
      }
    } else {
      setLiters('');
    }
  };

  // RE-CALCULATE JIKA JENIS BBM DIGANTI
  const handleFuelTypeChange = (newFuel: string) => {
    setFuelType(newFuel);
    if (liters) {
      const parsedLiters = parseFloat(liters);
      const pricePerLiter = userFuelPrices[newFuel] || 0;
      const calculatedPrice = Math.round(parsedLiters * pricePerLiter);
      setFuelPrice(formatThousand(calculatedPrice.toString()));
    }
  };

  const handleOilPrice = (e: any) =>
    setOilPrice(formatThousand(e.target.value));

  const handleSubmit = async () => {
    const parseNum = (val: string) => Number(val.replace(/\./g, ''));
    const parsedOdo = parseNum(odometer);
    const parsedFuelPrice = parseNum(fuelPrice);
    const parsedOilPrice = parseNum(oilPrice);

    if (!plateNumber.trim())
      return showHud(
        "Plat nomor tidak ditemukan. Kembali ke Dashboard.",
        "error"
      );
    if (!parsedOdo || parsedOdo <= 0)
      return showHud("Masukkan angka Odometer yang valid.", "error");

    if (type === 'fuel') {
      if (!liters || Number(liters) <= 0)
        return showHud("Masukkan jumlah liter yang diisi.", "error");
      if (!parsedFuelPrice || parsedFuelPrice <= 0)
        return showHud("Masukkan total harga BBM.", "error");
    }

    if (type === 'oil') {
      if (!parsedOilPrice || parsedOilPrice <= 0)
        return showHud("Masukkan biaya ganti oli.", "error");
    }

    setIsLoading(true);

    try {
      await addDoc(collection(db, "vehicle_logs"), {
        type,
        plateNumber: plateNumber.trim().toUpperCase(),
        odometer: parsedOdo,
        liters: type === 'fuel' ? Number(liters) : null,
        fuelType: type === 'fuel' ? fuelType : null,
        price: type === 'fuel' ? parsedFuelPrice : parsedOilPrice,
        isFullTank: type === 'fuel' ? isFullTank : null,
        fuelEfficiency: null,
        oilViscosity: type === 'oil' ? oilViscosity : null,
        oilLimit: type === 'oil' ? oilData[oilViscosity].limit : null,
        date: new Date().toISOString(),
        createdAt: serverTimestamp(),
        userId: auth.currentUser?.uid,
      });

      if (type === 'fuel') {
        await addDoc(collection(db, "transactions"), {
          type: 'expense',
          amount: parsedFuelPrice,
          category: 'Fuel',
          note: `${fuelType} - ${liters}L (${plateNumber.trim().toUpperCase()})`,
          receiptUrl: null,
          date: new Date().toISOString(),
          createdAt: serverTimestamp(),
          userId: auth.currentUser?.uid,
          paymentMethod,
        });
      } else if (type === 'oil') {
        await addDoc(collection(db, "transactions"), {
          type: 'expense',
          amount: parsedOilPrice,
          category: 'Vehicle Maintenance',
          note: `Ganti Oli ${oilViscosity} (${plateNumber.trim().toUpperCase()})`,
          receiptUrl: null,
          date: new Date().toISOString(),
          createdAt: serverTimestamp(),
          userId: auth.currentUser?.uid,
          paymentMethod,
        });
      }

      showHud("Data kendaraan diperbarui", "success");
      setTimeout(() => router.push('/'), 1300);
    } catch (error) {
      console.error("Error saving vehicle data:", error);
      showHud("Gagal menyimpan data. Periksa koneksi.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const specs = vehicleInfo?.engineSpecs;
  const isFuel = type === 'fuel';

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-clip flex justify-center">
      {/* Ambient Adaptive Glow */}
      <div
        className={`fixed top-[-140px] left-1/2 -translate-x-1/2 w-[440px] h-[320px] bg-gradient-to-b ${
          isFuel
            ? 'from-rose-500/20 via-red-600/10'
            : 'from-sky-500/22 via-blue-600/12'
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
                  Update Vehicle
                </h1>
                <p className="text-[11px] font-medium text-white/45 mt-0.5 truncate">
                  {vehicleInfo?.name || 'Log BBM & Servis Berkala'}
                </p>
              </div>
            </div>

            {plateNumber && (
              <span className="shrink-0 px-3 py-1 rounded-full bg-white/[0.07] border border-white/[0.12] text-[11px] font-bold text-white/90 tracking-widest tabular-nums">
                {plateNumber}
              </span>
            )}
          </div>
        </header>

        <div className="px-5 pt-5 space-y-5 flex-1">
          {/* === ENGINE SPECS / BORE UP INFO === */}
          {specs?.calculatedCC &&
            (specs.isBoreUp ? (
              <section className="ios-reveal space-y-3.5">
                <div className="relative rounded-[26px] bg-gradient-to-br from-rose-950/60 via-[#1a1218]/92 to-[#111116] backdrop-blur-2xl border border-rose-400/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_16px_38px_rgba(0,0,0,0.45)] p-4 overflow-hidden">
                  <div className="flex items-start gap-3 relative z-10">
                    <div className="w-9 h-9 rounded-[13px] bg-rose-500/20 border border-rose-400/25 flex items-center justify-center text-rose-300 shrink-0">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[13.5px] font-semibold text-rose-300 leading-tight">
                        Peringatan Mesin Modifikasi
                      </h3>
                      <p className="text-[11.5px] text-white/65 mt-1 leading-relaxed">
                        Kapasitas tercatat{' '}
                        <span className="text-white font-semibold tabular-nums">
                          {specs.calculatedCC.toFixed(0)}cc
                        </span>
                        . Gunakan BBM beroktan sesuai dan jaga debit injektor di{' '}
                        <span className="text-white font-semibold tabular-nums">
                          {specs.injectorFlow?.toFixed(0)} cc/min
                        </span>
                        .
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-[26px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.14)] p-4">
                  <h3 className="text-[11px] font-semibold text-white/50 uppercase tracking-wider border-b border-white/[0.07] pb-2.5 mb-3.5">
                    Jurnal Spesifikasi Mesin
                  </h3>

                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <p className="text-[10.5px] text-white/40 font-medium">
                        Piston / Bore
                      </p>
                      <p className="text-[14px] font-semibold text-white tabular-nums mt-0.5">
                        {specs.piston ? `${specs.piston} mm` : '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10.5px] text-white/40 font-medium">
                        Total Stroke
                      </p>
                      <p className="text-[14px] font-semibold text-white tabular-nums mt-0.5">
                        {specs.totalStroke ? `${specs.totalStroke} mm` : '-'}
                      </p>
                      {specs.strokeUp > 0 && (
                        <p className="text-[10px] text-rose-300 font-medium tabular-nums mt-0.5">
                          +{specs.strokeUp} mm stroke up
                        </p>
                      )}
                    </div>

                    {(specs.klepIn || specs.klepEx) && (
                      <div>
                        <p className="text-[10.5px] text-white/40 font-medium">
                          Klep (IN / EX)
                        </p>
                        <p className="text-[14px] font-semibold text-white tabular-nums mt-0.5">
                          {specs.klepIn || '-'} / {specs.klepEx || '-'} mm
                        </p>
                      </div>
                    )}
                    {specs.throttleBody && (
                      <div>
                        <p className="text-[10.5px] text-white/40 font-medium">
                          TB / Karburator
                        </p>
                        <p className="text-[14px] font-semibold text-white tabular-nums mt-0.5">
                          {specs.throttleBody} mm
                        </p>
                      </div>
                    )}
                    {specs.compressionRatio && (
                      <div>
                        <p className="text-[10.5px] text-white/40 font-medium">
                          Rasio Kompresi
                        </p>
                        <p className="text-[14px] font-semibold text-white tabular-nums mt-0.5">
                          {specs.compressionRatio} : 1
                        </p>
                      </div>
                    )}
                    {specs.camshaft && (
                      <div className="col-span-2">
                        <p className="text-[10.5px] text-white/40 font-medium">
                          Noken As / Camshaft
                        </p>
                        <p className="text-[14px] font-semibold text-white mt-0.5">
                          {specs.camshaft}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            ) : (
              <section className="ios-reveal">
                <div className="rounded-[26px] bg-gradient-to-br from-sky-950/55 via-[#131926]/90 to-[#101218] backdrop-blur-2xl border border-sky-400/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.14)] p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-[13px] bg-sky-500/20 border border-sky-400/25 flex items-center justify-center text-sky-300 shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-[13.5px] font-semibold text-sky-300 leading-tight">
                      Info Spesifikasi Mesin
                    </h3>
                    <p className="text-[11.5px] text-white/65 mt-1 leading-relaxed">
                      Kendaraan standar pabrik berkapasitas{' '}
                      <span className="text-white font-semibold tabular-nums">
                        {specs.calculatedCC.toFixed(0)}cc
                      </span>
                      . Gunakan jenis BBM sesuai rekomendasi pabrikan.
                    </p>
                  </div>
                </div>
              </section>
            ))}

          {/* === SECTION 2: 2-WAY SLIDING MODE SWITCHER === */}
          <section className="ios-reveal ios-delay-1">
            <div className="relative rounded-full bg-[#15161b]/85 backdrop-blur-xl p-1 border border-white/[0.1] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]">
              <div
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full border shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_4px_16px_rgba(0,0,0,0.3)] transition-all duration-[380ms] ease-[cubic-bezier(0.34,1.36,0.64,1)] ${
                  isFuel
                    ? 'bg-gradient-to-r from-rose-500/90 to-red-600/90 border-rose-300/35'
                    : 'bg-gradient-to-r from-[#0A84FF]/90 to-sky-500/90 border-sky-300/35'
                }`}
                style={{
                  transform: `translateX(${isFuel ? '0%' : '100%'})`,
                }}
              />
              <div className="relative z-10 grid grid-cols-2">
                <button
                  type="button"
                  onClick={() => setType('fuel')}
                  className={`py-2.5 text-[13px] font-semibold rounded-full transition-colors ${
                    isFuel ? 'text-white' : 'text-white/45 hover:text-white/80'
                  }`}
                >
                  ⛽ Fuel Refill
                </button>
                <button
                  type="button"
                  onClick={() => setType('oil')}
                  className={`py-2.5 text-[13px] font-semibold rounded-full transition-colors ${
                    !isFuel ? 'text-white' : 'text-white/45 hover:text-white/80'
                  }`}
                >
                  🛢️ Oil Change
                </button>
              </div>
            </div>
          </section>

          {/* === SECTION 3: ODOMETER HERO GLASS CARD === */}
          <section className="ios-reveal ios-delay-2 relative rounded-[28px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_18px_40px_rgba(0,0,0,0.45)] p-5 flex flex-col gap-3 overflow-hidden">
            <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />

            <div className="flex justify-between items-center gap-2">
              <label className="text-[12px] text-white/50 font-medium">
                Current Odometer
              </label>
              <button
                type="button"
                onClick={() =>
                  showHud("Fitur Scan AI sedang dikembangkan", "error")
                }
                className="ios-press bg-sky-500/12 hover:bg-sky-500/20 text-sky-300 px-3 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 border border-sky-400/25 transition"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Scan AI
              </button>
            </div>

            <div className="flex items-baseline justify-center gap-2 py-2">
              <input
                type="text"
                inputMode="numeric"
                value={odometer}
                onChange={handleOdometer}
                placeholder="0"
                className="bg-transparent text-[44px] sm:text-[50px] font-bold text-white w-full max-w-[260px] text-center outline-none placeholder:text-white/15 tracking-tight tabular-nums leading-none"
              />
              <span className="text-[16px] font-semibold text-white/40">
                KM
              </span>
            </div>

            <p className="text-[11px] text-white/40 text-center">
              Angka odometer terakhir otomatis terisi jika tersedia.
            </p>
          </section>

          {/* === SECTION 4A: FUEL REFILL CARD === */}
          {isFuel && (
            <section className="ios-reveal ios-delay-3 relative rounded-[28px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_18px_40px_rgba(0,0,0,0.45)] p-5 space-y-5 overflow-hidden">
              <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />

              <div>
                <div className="flex justify-between items-center mb-2 px-1">
                  <label className="text-[12px] text-white/50 font-medium">
                    Jenis Bahan Bakar
                  </label>
                  <span className="text-[11px] text-white/45 font-medium tabular-nums">
                    Rp {(userFuelPrices[fuelType] || 0).toLocaleString('id-ID')}/L
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {fuelOptions.map((f) => {
                    const active = fuelType === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => handleFuelTypeChange(f)}
                        className={`ios-press px-3 py-2 rounded-full text-[11.5px] font-semibold border transition-all ${
                          active
                            ? 'bg-white text-[#050507] border-white shadow-[0_4px_14px_rgba(255,255,255,0.2)]'
                            : 'bg-white/[0.04] text-white/60 border-white/[0.08] hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        {f}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                    Liter Terisi
                  </label>
                  <div className="flex items-center bg-white/[0.05] focus-within:bg-white/[0.07] px-3.5 py-3.5 rounded-[18px] border border-white/[0.08] focus-within:border-[#0A84FF]/60 transition-all">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={liters}
                      onChange={handleLiters}
                      placeholder="3.5"
                      className="w-full bg-transparent text-white font-semibold tabular-nums outline-none text-[15px] placeholder:text-white/25"
                    />
                    <span className="text-white/40 text-[12px] font-semibold ml-1.5">
                      L
                    </span>
                  </div>
                </div>

                <div>
                  <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                    Harga Total
                  </label>
                  <div className="flex items-center bg-white/[0.05] focus-within:bg-white/[0.07] px-3.5 py-3.5 rounded-[18px] border border-white/[0.08] focus-within:border-[#0A84FF]/60 transition-all">
                    <span className="text-white/40 text-[12px] font-semibold mr-1.5">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={fuelPrice}
                      onChange={handleFuelPrice}
                      placeholder="35.000"
                      className="w-full bg-transparent text-white font-semibold tabular-nums outline-none text-[15px] placeholder:text-white/25"
                    />
                  </div>
                </div>
              </div>

              {/* Full Tank iOS Switch Row */}
              <div
                onClick={() => setIsFullTank(!isFullTank)}
                className="flex items-center justify-between bg-white/[0.04] hover:bg-white/[0.06] px-4 py-3.5 rounded-[20px] border border-white/[0.07] cursor-pointer transition-colors"
              >
                <div className="pr-3">
                  <h3
                    className={`text-[13.5px] font-semibold transition-colors ${
                      isFullTank ? 'text-emerald-300' : 'text-white/90'
                    }`}
                  >
                    ⛽ Isi Full Tank
                  </h3>
                  <p className="text-[11px] text-white/45 mt-0.5">
                    Aktifkan untuk kalkulasi KM/L lebih akurat
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isFullTank}
                  className={`w-[51px] h-[31px] rounded-full p-[3px] transition-colors duration-300 shrink-0 flex items-center ${
                    isFullTank
                      ? 'bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.45)]'
                      : 'bg-white/[0.16]'
                  }`}
                >
                  <span
                    className={`w-[25px] h-[25px] bg-white rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                      isFullTank ? 'translate-x-[20px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </section>
          )}

          {/* === SECTION 4B: OIL CHANGE CARD === */}
          {!isFuel && (
            <section className="ios-reveal ios-delay-3 relative rounded-[28px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_18px_40px_rgba(0,0,0,0.45)] p-5 space-y-5 overflow-hidden">
              <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />

              <div>
                <label className="text-[12px] text-white/50 ml-1 mb-2.5 block font-medium">
                  Kekentalan Oli (Viscosity)
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {oilOptions.map((o) => {
                    const active = oilViscosity === o;
                    return (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setOilViscosity(o)}
                        className={`ios-press py-3 rounded-[18px] text-[12.5px] font-semibold border transition-all ${
                          active
                            ? 'bg-sky-500/18 border-sky-400/40 text-sky-200 shadow-[0_4px_14px_rgba(56,189,248,0.18)]'
                            : 'bg-white/[0.04] border-white/[0.08] text-white/60 hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        {o}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[20px] bg-sky-500/10 border border-sky-400/25 p-4 space-y-1">
                <p className="text-[10px] text-sky-300/80 uppercase tracking-wider font-semibold">
                  Target Optimal Pergantian
                </p>
                <p className="text-[18px] font-bold text-white tabular-nums">
                  {oilData[oilViscosity].limit.toLocaleString('id-ID')} KM
                </p>
                <p className="text-[11.5px] text-white/55 leading-relaxed pt-0.5">
                  {oilData[oilViscosity].desc}
                </p>
              </div>

              <div>
                <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                  Total Biaya Bengkel
                </label>
                <div className="flex items-center bg-white/[0.05] focus-within:bg-white/[0.07] px-4 py-3.5 rounded-[18px] border border-white/[0.08] focus-within:border-[#0A84FF]/60 transition-all">
                  <span className="text-white/40 text-[12px] font-semibold mr-2">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={oilPrice}
                    onChange={handleOilPrice}
                    placeholder="65.000"
                    className="w-full bg-transparent text-white font-semibold tabular-nums outline-none text-[15px] placeholder:text-white/25"
                  />
                </div>
              </div>
            </section>
          )}

          {/* === SECTION 5: PAYMENT METHOD & SUBMIT === */}
          <section className="ios-reveal ios-delay-4 relative rounded-[28px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_18px_40px_rgba(0,0,0,0.45)] p-5 space-y-4">
            <label className="text-[12px] text-white/50 ml-1 block font-medium">
              Metode Pembayaran
            </label>

            <div className="relative rounded-full bg-white/[0.05] p-1 border border-white/[0.08]">
              <div
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full border shadow-sm transition-all duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)] ${
                  paymentMethod === 'Cash'
                    ? 'bg-emerald-500/25 border-emerald-400/35'
                    : 'bg-[#0A84FF]/25 border-sky-400/35'
                }`}
                style={{
                  transform: `translateX(${paymentMethod === 'Cash' ? '0%' : '100%'})`,
                }}
              />
              <div className="relative z-10 grid grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('Cash')}
                  className={`py-2.5 rounded-full text-[12.5px] font-semibold transition-colors ${
                    paymentMethod === 'Cash'
                      ? 'text-emerald-300'
                      : 'text-white/45 hover:text-white/80'
                  }`}
                >
                  💵 Cash
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('Transfer')}
                  className={`py-2.5 rounded-full text-[12.5px] font-semibold transition-colors ${
                    paymentMethod === 'Transfer'
                      ? 'text-sky-300'
                      : 'text-white/45 hover:text-white/80'
                  }`}
                >
                  💳 Saldo
                </button>
              </div>
            </div>

            <p className="text-[11px] text-white/40 text-center">
              Otomatis memotong{' '}
              {paymentMethod === 'Transfer' ? 'Saldo Rekening' : 'Uang Tunai (Cash)'}{' '}
              Anda.
            </p>

            <button
              onClick={handleSubmit}
              disabled={isLoading}
              type="button"
              className={`ios-press w-full py-3.5 rounded-full font-semibold text-[15px] tracking-tight flex items-center justify-center gap-2 transition-all ${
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
                  <span>Menyimpan...</span>
                </>
              ) : (
                <span>Save Vehicle Data</span>
              )}
            </button>
          </section>

          {/* === SECTION 6: TRIP HISTORY === */}
          <section className="ios-reveal ios-delay-5 pt-1">
            <div className="flex items-center justify-between px-1 mb-3">
              <h3 className="text-[12.5px] font-semibold text-white/50 uppercase tracking-wider">
                Riwayat Perjalanan
              </h3>
              <span className="text-[11px] font-medium text-white/35 tabular-nums">
                {tripHistory.length} trip
              </span>
            </div>

            {tripHistory.length === 0 ? (
              <div className="rounded-[26px] bg-[#15161b]/70 backdrop-blur-xl border border-white/[0.08] p-6 text-center">
                <p className="text-[13px] text-white/40">
                  Belum ada riwayat perjalanan terekam.
                </p>
              </div>
            ) : (
              <div className="rounded-[28px] bg-[#15161b]/82 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_40px_rgba(0,0,0,0.4)] divide-y divide-white/[0.06] overflow-hidden">
                {tripHistory.map((trip) => {
                  const dateObj = new Date(trip.date);
                  const jam = dateObj.toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const tanggal = dateObj.toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  });

                  const noteTitle = trip.note
                    ? trip.note.replace('Rute: ', '')
                    : 'Perjalanan Tanpa Nama';

                  return (
                    <div
                      key={trip.id}
                      className="px-4 py-3.5 hover:bg-white/[0.03] transition-colors space-y-2"
                    >
                      <div className="flex justify-between items-start gap-3">
                        <h4 className="font-semibold text-white text-[14px] leading-snug">
                          {noteTitle}
                        </h4>
                        <span className="text-[11.5px] font-semibold bg-sky-500/15 text-sky-300 px-2.5 py-1 rounded-full shrink-0 border border-sky-400/25 tabular-nums">
                          {trip.distanceAdded} KM
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-[11px] text-white/45">
                        <div className="flex items-center gap-1.5 tabular-nums">
                          <svg className="w-3.5 h-3.5 text-white/35" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {jam} · {tanggal}
                        </div>
                        <div className="font-medium tabular-nums">
                          Avg:{' '}
                          <span className="text-white/85 font-semibold">
                            {trip.avgSpeedKmh || "0.0"}
                          </span>{' '}
                          km/h
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}