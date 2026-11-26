"use client";
import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { db, auth } from '@/lib/firebase';
import {
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  doc,
  deleteDoc,
  setDoc,
} from 'firebase/firestore';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { useLanguage } from '@/context/LanguageContext';

export default function Settings() {
  const router = useRouter();
  const { t, lang, toggleLanguage } = useLanguage();

  const [userUid, setUserUid] = useState<string | null>(null);
  const [userName, setUserName] = useState('User');
  const [userEmail, setUserEmail] = useState('');
  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [notif, setNotif] = useState(true);
  const [hud, setHud] = useState<{
    message: string;
    type: 'success' | 'error' | 'loading';
  } | null>(null);

  // Edit Name Sheet
  const [isEditNameOpen, setIsEditNameOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');

  const [vehicles, setVehicles] = useState<any[]>([]);
  const [isManageVehiclesOpen, setIsManageVehiclesOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    vehicleId: string;
    plateName: string;
  } | null>(null);

  // HARGA BBM PERTAMINA
  const [isManageFuelOpen, setIsManageFuelOpen] = useState(false);
  const [fuelPrices, setFuelPrices] = useState({
    Pertalite: 10000,
    Biosolar: 6800,
    Pertamax: 16250,
    'Pertamax Green 95': 17000,
    'Pertamax Turbo': 19300,
    Dexlite: 19700,
    'Pertamina Dex': 21150,
  });

  useEffect(() => {
    const savedNotif = localStorage.getItem('bri9_notif');
    if (savedNotif !== null) setNotif(savedNotif === 'true');

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserUid(user.uid);
        setUserEmail(user.email || '');

        const unsubUser = onSnapshot(doc(db, "users", user.uid), (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.name) {
              setUserName(data.name);
              localStorage.setItem('bri9_username', data.name);
            }
            if (data.profilePic) {
              setProfilePic(data.profilePic);
              localStorage.setItem('bri9_profile_pic', data.profilePic);
            }
            if (data.fuelPrices) {
              setFuelPrices(data.fuelPrices);
            }
          }
        });
        return () => unsubUser();
      } else {
        router.push('/login');
      }
    });
    return () => unsubAuth();
  }, [router]);

  useEffect(() => {
    if (!userUid) return;
    const qVehicles = query(
      collection(db, "vehicles"),
      where("userId", "==", userUid)
    );
    const unsub = onSnapshot(qVehicles, (snapshot) => {
      const vList: any[] = [];
      snapshot.forEach((docItem) =>
        vList.push({ id: docItem.id, ...docItem.data() })
      );
      setVehicles(vList);
    });
    return () => unsub();
  }, [userUid]);

  const showHud = (
    message: string,
    type: 'success' | 'error' | 'loading' = 'success'
  ) => {
    setHud({ message, type });
    if (type !== 'loading') {
      setTimeout(() => setHud(null), 2500);
    }
  };

  const openNameEditor = () => {
    setNameInput(userName);
    setIsEditNameOpen(true);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || !userUid) return;
    const cleanName = nameInput.trim();
    setUserName(cleanName);
    localStorage.setItem('bri9_username', cleanName);
    setIsEditNameOpen(false);
    try {
      await setDoc(doc(db, "users", userUid), { name: cleanName }, { merge: true });
      showHud("Nama berhasil diperbarui", "success");
    } catch (error) {
      showHud("Gagal menyimpan ke server", "error");
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userUid) return;

    showHud("Memproses foto...", "loading");

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 400;
        const MAX_HEIGHT = 400;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, width, height);

        const base64String = canvas.toDataURL("image/jpeg", 0.7);

        try {
          await setDoc(
            doc(db, "users", userUid),
            { profilePic: base64String },
            { merge: true }
          );

          setProfilePic(base64String);
          localStorage.setItem('bri9_profile_pic', base64String);

          showHud("Foto profil diperbarui", "success");
        } catch (error) {
          showHud("Gagal menyimpan foto", "error");
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleExportData = async () => {
    if (!userUid) return;
    showHud("Menyiapkan Excel...", "loading");

    try {
      const qTx = query(
        collection(db, "transactions"),
        where("userId", "==", userUid)
      );
      const querySnapshot = await getDocs(qTx);
      const txList: any[] = [];
      querySnapshot.forEach((docItem) => txList.push(docItem.data()));

      if (txList.length === 0)
        return showHud("Belum ada data untuk diekspor", "error");

      const excelData = txList
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .map((row, index) => ({
          No: index + 1,
          Tanggal: new Date(row.date).toLocaleDateString('id-ID'),
          "Tipe Transaksi": row.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
          Kategori: row.category,
          "Metode Bayar": row.paymentMethod || "Tunai/Lainnya",
          Catatan:
            row.note ||
            row.investmentPlatform ||
            row.salarySource ||
            row.allowanceType ||
            row.bonusSource ||
            row.savingsGoal ||
            "-",
          "Nominal (Rp)": row.amount,
        }));

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      worksheet['!cols'] = [
        { wch: 5 },
        { wch: 15 },
        { wch: 18 },
        { wch: 20 },
        { wch: 18 },
        { wch: 35 },
        { wch: 15 },
      ];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Laporan Keuangan");

      const fileName = `Laporan_Keuangan_Bri9_${new Date()
        .toLocaleDateString('id-ID')
        .replace(/\//g, '-')}.xlsx`;
      XLSX.writeFile(workbook, fileName);

      showHud("Laporan Excel diunduh", "success");
    } catch (error) {
      showHud("Gagal mengunduh laporan", "error");
    }
  };

  const executeDeleteVehicle = async () => {
    if (!confirmDialog) return;
    setConfirmDialog(null);
    showHud("Menghapus kendaraan...", "loading");
    try {
      await deleteDoc(doc(db, "vehicles", confirmDialog.vehicleId));
      showHud("Kendaraan dihapus", "success");
    } catch (error) {
      showHud("Gagal menghapus kendaraan", "error");
    }
  };

  const handleSaveFuelPrices = async () => {
    if (!userUid) return;
    showHud("Menyimpan harga BBM...", "loading");
    try {
      await setDoc(doc(db, "users", userUid), { fuelPrices }, { merge: true });
      setIsManageFuelOpen(false);
      showHud("Harga BBM diperbarui", "success");
    } catch (error) {
      showHud("Gagal menyimpan harga BBM", "error");
    }
  };

  const formatThousand = (val: number) =>
    (val || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  const handleFuelPriceChange = (key: string, value: string) => {
    const num = Number(value.replace(/[^0-9]/g, ''));
    setFuelPrices((prev) => ({ ...prev, [key]: num }));
  };

  const handleLogout = async () => {
    showHud("Signing out...", "loading");
    setTimeout(async () => {
      await signOut(auth);
      router.push('/login');
    }, 1200);
  };

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-clip flex justify-center">
      {/* Ambient iOS Depth Glow */}
      <div className="fixed top-[-140px] left-1/2 -translate-x-1/2 w-[440px] h-[320px] bg-gradient-to-b from-[#0A84FF]/18 via-indigo-600/10 to-transparent blur-[100px] pointer-events-none z-0 ios-ambient-float" />

      <main className="w-full max-w-md min-h-screen relative z-10 pb-36 font-sans">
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
                {hud.type === 'success' && (
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.8} d="M5 13l4 4L19 7" />
                  </svg>
                )}
                {hud.type === 'error' && (
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.8} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
                {hud.type === 'loading' && (
                  <svg className="animate-spin w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="3.5" />
                    <path className="opacity-85" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z" />
                  </svg>
                )}
              </div>
              <span className="text-[13px] font-medium text-white/95 tracking-tight whitespace-nowrap">
                {hud.message}
              </span>
            </div>
          </div>
        )}

        {/* === iOS SHEET: EDIT NAME === */}
        {isEditNameOpen && (
          <div className="fixed inset-0 z-[350] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md ios-fade-in p-0 sm:p-4">
            <form
              onSubmit={handleSaveName}
              className="ios-sheet-up bg-[#18181d]/94 backdrop-blur-2xl w-full max-w-sm rounded-t-[34px] sm:rounded-[32px] p-6 pt-4 border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_24px_60px_rgba(0,0,0,0.8)]"
            >
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-5 sm:hidden" />
              <h3 className="text-[18px] font-semibold text-white tracking-tight mb-1">
                {lang === 'en' ? 'Edit Display Name' : 'Ubah Nama Profil'}
              </h3>
              <p className="text-[12px] text-white/45 mb-4">
                {lang === 'en'
                  ? 'This name appears on your dashboard and AI Coach.'
                  : 'Nama ini akan tampil di dashboard dan sapaan AI.'}
              </p>

              <input
                type="text"
                autoFocus
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={userName}
                className="w-full bg-white/[0.06] text-white placeholder:text-white/30 px-4 py-3.5 rounded-[18px] outline-none text-[14.5px] font-medium border border-white/[0.1] focus:border-[#0A84FF]/65 transition mb-4"
              />

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsEditNameOpen(false)}
                  className="flex-1 bg-white/[0.08] hover:bg-white/[0.12] text-white/80 py-3.5 rounded-full font-medium text-[14px] transition"
                >
                  {t('cancel') || 'Batal'}
                </button>
                <button
                  type="submit"
                  className="ios-press flex-[1.4] bg-[#0A84FF] hover:bg-[#1a8fff] text-white py-3.5 rounded-full font-semibold text-[14px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_8px_24px_rgba(10,132,255,0.4)] transition"
                >
                  {lang === 'en' ? 'Save' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* === iOS ALERT: CONFIRM DELETE VEHICLE === */}
        {confirmDialog && (
          <div className="fixed inset-0 z-[600] flex items-center justify-center px-8 bg-black/65 backdrop-blur-md ios-fade-in">
            <div className="ios-modal-pop w-full max-w-[295px] rounded-[28px] bg-[#1e1e23]/94 backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.8)] overflow-hidden text-center">
              <div className="px-6 pt-6 pb-5">
                <h3 className="text-[16px] font-semibold text-white tracking-tight mb-1.5">
                  {t('delete_vehicle') || 'Hapus Kendaraan?'}
                </h3>
                <p className="text-[12.5px] text-white/60 leading-relaxed">
                  Hapus{' '}
                  <span className="text-white font-semibold">
                    {confirmDialog.plateName}
                  </span>
                  ? Riwayat servis & BBM sebelumnya tetap aman.
                </p>
              </div>
              <div className="grid grid-cols-2 border-t border-white/10">
                <button
                  onClick={() => setConfirmDialog(null)}
                  className="py-3.5 text-[15px] font-medium text-white/75 hover:bg-white/5 active:bg-white/10 transition border-r border-white/10"
                >
                  {t('cancel') || 'Batal'}
                </button>
                <button
                  onClick={executeDeleteVehicle}
                  className="py-3.5 text-[15px] font-semibold text-rose-400 hover:bg-rose-500/10 active:bg-rose-500/20 transition"
                >
                  {t('yes_delete') || 'Hapus'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* === iOS SHEET: MANAGE FUEL PRICES === */}
        {isManageFuelOpen && (
          <div className="fixed inset-0 z-[300] bg-black/75 backdrop-blur-md flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4 ios-fade-in">
            <div className="ios-sheet-up bg-[#16171c]/95 backdrop-blur-2xl w-full max-w-md rounded-t-[34px] sm:rounded-[32px] p-6 pt-4 border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_24px_60px_rgba(0,0,0,0.85)] max-h-[88vh] flex flex-col">
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 sm:hidden shrink-0" />

              <div className="flex justify-between items-center mb-2 shrink-0">
                <h2 className="text-[19px] font-semibold text-white tracking-tight">
                  Update Harga BBM
                </h2>
                <button
                  onClick={() => setIsManageFuelOpen(false)}
                  aria-label="Close"
                  className="ios-press w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-white/65 hover:text-white transition"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <p className="text-[12px] text-white/45 mb-4 shrink-0">
                Sesuaikan harga BBM per liter dengan harga SPBU saat ini.
              </p>

              <div className="space-y-3 overflow-y-auto hide-scrollbar pr-0.5 flex-1 pb-2">
                {Object.keys(fuelPrices).map((fuel) => (
                  <div
                    key={fuel}
                    className="rounded-[20px] bg-white/[0.04] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <label className="text-[13.5px] font-medium text-white/85 truncate">
                      {fuel}
                    </label>
                    <div className="flex items-center bg-white/[0.06] focus-within:bg-white/[0.1] px-3 py-2 rounded-[14px] border border-white/[0.08] focus-within:border-[#0A84FF]/60 w-36 shrink-0 transition">
                      <span className="text-white/40 text-[12px] font-semibold mr-1.5">
                        Rp
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formatThousand(
                          fuelPrices[fuel as keyof typeof fuelPrices]
                        )}
                        onChange={(e) =>
                          handleFuelPriceChange(fuel, e.target.value)
                        }
                        className="w-full bg-transparent text-white font-semibold tabular-nums outline-none text-[13.5px] text-right"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={handleSaveFuelPrices}
                type="button"
                className="ios-press w-full bg-[#0A84FF] hover:bg-[#1a8fff] text-white font-semibold text-[15px] py-3.5 rounded-full mt-4 shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_10px_28px_rgba(10,132,255,0.42)] transition"
              >
                Simpan Harga Baru
              </button>
            </div>
          </div>
        )}

        {/* === iOS SHEET: MANAGE VEHICLES === */}
        {isManageVehiclesOpen && (
          <div className="fixed inset-0 z-[300] bg-black/75 backdrop-blur-md flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4 ios-fade-in">
            <div className="ios-sheet-up bg-[#16171c]/95 backdrop-blur-2xl w-full max-w-md rounded-t-[34px] sm:rounded-[32px] p-6 pt-4 border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_24px_60px_rgba(0,0,0,0.85)] max-h-[82vh] flex flex-col">
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 sm:hidden shrink-0" />

              <div className="flex justify-between items-center mb-5 shrink-0">
                <h2 className="text-[19px] font-semibold text-white tracking-tight">
                  {t('manage_vehicle') || 'Kelola Kendaraan'}
                </h2>
                <button
                  onClick={() => setIsManageVehiclesOpen(false)}
                  aria-label="Close"
                  className="ios-press w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-white/65 hover:text-white transition"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-3 overflow-y-auto hide-scrollbar flex-1">
                {vehicles.length === 0 ? (
                  <div className="text-center py-10">
                    <p className="text-white/45 text-[13px]">
                      {t('no_vehicle') || 'Belum ada kendaraan terdaftar'}
                    </p>
                  </div>
                ) : (
                  vehicles.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-[22px] bg-white/[0.04] border border-white/[0.08] p-4 flex justify-between items-center gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-white font-bold text-[16px] tracking-wider tabular-nums truncate">
                          {v.plate}
                        </p>
                        <p className="text-white/50 text-[12.5px] truncate mt-0.5">
                          {v.name} · {v.type}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDialog({
                            isOpen: true,
                            vehicleId: v.id,
                            plateName: v.plate,
                          })
                        }
                        aria-label="Delete vehicle"
                        className="ios-press w-10 h-10 rounded-full bg-rose-500/12 hover:bg-rose-500/25 border border-rose-400/20 flex items-center justify-center text-rose-400 shrink-0 transition"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* === SECTION 1: STICKY LIQUID GLASS HEADER === */}
        <header className="sticky top-0 z-40 px-5 pt-10 pb-4 bg-[#050507]/72 backdrop-blur-2xl border-b border-white/[0.06]">
          <h1 className="text-[22px] font-semibold tracking-tight text-white text-center">
            {t('settings')}
          </h1>
        </header>

        <div className="px-5 pt-6 space-y-6">
          {/* === SECTION 2: PROFILE HERO === */}
          <section className="ios-reveal ios-delay-1 flex flex-col items-center justify-center pt-1 pb-2">
            <div className="relative mb-3.5">
              <div className="w-24 h-24 rounded-full bg-[#15161b] overflow-hidden ring-2 ring-white/15 shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
                <img
                  src={
                    profilePic ||
                    `https://ui-avatars.com/api/?name=${userName}&background=1c1c22&color=fff`
                  }
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              </div>
              <label
                aria-label="Change avatar"
                className="ios-press absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#0A84FF] hover:bg-[#1a8fff] flex items-center justify-center cursor-pointer shadow-[0_6px_18px_rgba(10,132,255,0.45)] border-2 border-[#050507]"
              >
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                />
              </label>
            </div>

            <button
              type="button"
              onClick={openNameEditor}
              className="ios-press inline-flex items-center gap-1.5 group"
            >
              <h2 className="text-[20px] font-semibold tracking-tight text-white capitalize group-hover:text-[#3898FF] transition-colors">
                {userName}
              </h2>
              <svg className="w-3.5 h-3.5 text-white/40 group-hover:text-[#3898FF] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
            <p className="text-[12px] text-white/45 mt-0.5">{userEmail}</p>
          </section>

          {/* === SECTION 3: DATA & REPORTS (INSET GROUPED LIST) === */}
          <section className="ios-reveal ios-delay-2">
            <h3 className="text-[12px] font-semibold text-white/45 uppercase tracking-wider mb-2.5 px-2">
              {t('data_report') || 'Data & Laporan'}
            </h3>

            <div className="rounded-[26px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_40px_rgba(0,0,0,0.4)] divide-y divide-white/[0.06] overflow-hidden">
              <button
                type="button"
                onClick={handleExportData}
                className="w-full flex justify-between items-center px-4 py-3.5 hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-[12px] bg-sky-500/15 border border-sky-400/25 flex items-center justify-center text-sky-400 shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                  </div>
                  <span className="text-[14px] font-medium text-white/90">
                    {t('export_excel') || 'Export ke Excel'}
                  </span>
                </div>
                <svg className="w-4 h-4 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 5l7 7-7 7" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setIsManageVehiclesOpen(true)}
                className="w-full flex justify-between items-center px-4 py-3.5 hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-[12px] bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-400 shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <span className="text-[14px] font-medium text-white/90">
                    {t('manage_vehicle') || 'Kelola Kendaraan'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-white/40 tabular-nums">
                    {vehicles.length}
                  </span>
                  <svg className="w-4 h-4 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsManageFuelOpen(true)}
                className="w-full flex justify-between items-center px-4 py-3.5 hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-[12px] bg-rose-500/15 border border-rose-400/25 flex items-center justify-center text-rose-400 shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <span className="text-[14px] font-medium text-white/90">
                    Update Harga BBM Dasar
                  </span>
                </div>
                <svg className="w-4 h-4 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </section>

          {/* === SECTION 4: PREFERENCES (INSET GROUPED LIST) === */}
          <section className="ios-reveal ios-delay-3">
            <h3 className="text-[12px] font-semibold text-white/45 uppercase tracking-wider mb-2.5 px-2">
              {t('preferences') || 'Preferensi'}
            </h3>

            <div className="rounded-[26px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_40px_rgba(0,0,0,0.4)] divide-y divide-white/[0.06] overflow-hidden">
              <button
                type="button"
                onClick={toggleLanguage}
                className="w-full flex justify-between items-center px-4 py-3.5 hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-[12px] bg-orange-500/15 border border-orange-400/25 flex items-center justify-center text-orange-400 shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
                    </svg>
                  </div>
                  <span className="text-[14px] font-medium text-white/90">
                    {t('language') || 'Bahasa'}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-sky-300 bg-[#0A84FF]/15 px-3 py-1 rounded-full border border-sky-400/25 uppercase">
                  {lang}
                </span>
              </button>

              <div
                onClick={() => {
                  const nextNotif = !notif;
                  setNotif(nextNotif);
                  localStorage.setItem('bri9_notif', String(nextNotif));
                }}
                className="flex justify-between items-center px-4 py-3.5 hover:bg-white/[0.04] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-[12px] bg-purple-500/15 border border-purple-400/25 flex items-center justify-center text-purple-400 shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                  </div>
                  <span className="text-[14px] font-medium text-white/90">
                    {t('push_notif') || 'Notifikasi'}
                  </span>
                </div>

                {/* Native iOS Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={notif}
                  className={`w-[51px] h-[31px] rounded-full p-[3px] transition-colors duration-300 shrink-0 flex items-center ${
                    notif
                      ? 'bg-[#0A84FF] shadow-[0_0_14px_rgba(10,132,255,0.4)]'
                      : 'bg-white/[0.16]'
                  }`}
                >
                  <span
                    className={`w-[25px] h-[25px] bg-white rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                      notif ? 'translate-x-[20px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  showHud("Link ganti password dikirim ke email", "success")
                }
                className="w-full flex justify-between items-center px-4 py-3.5 hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-[12px] bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-400 shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <span className="text-[14px] font-medium text-white/90">
                    {t('change_pass') || 'Ganti Password'}
                  </span>
                </div>
                <svg className="w-4 h-4 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </section>

          {/* === SECTION 5: ACCOUNT ACTIONS === */}
          <section className="ios-reveal ios-delay-4 space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                showHud("Hubungi Support untuk mereset akun", "error")
              }
              className="ios-press w-full py-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-white/65 hover:text-white font-semibold text-[14px] border border-white/[0.09] transition"
            >
              {t('reset_data') || 'Reset Data'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="ios-press w-full py-3.5 rounded-full bg-rose-500/12 hover:bg-rose-500/22 text-rose-400 font-semibold text-[14px] border border-rose-400/25 transition"
            >
              {t('sign_out') || 'Keluar'}
            </button>
          </section>
        </div>

        <Navbar activeMenu="settings" />
      </main>
    </div>
  );
}