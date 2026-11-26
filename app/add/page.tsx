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
  onSnapshot,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Tesseract from 'tesseract.js';
import { useLanguage } from '@/context/LanguageContext';

export default function AddTransaction() {
  const router = useRouter();
  const { lang = 'id' } = useLanguage?.() || { lang: 'id' };

  const [userUid, setUserUid] = useState<string | null>(null);

  const [type, setType] = useState<'expense' | 'income' | 'mutasi'>('expense');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Transfer'>('Cash');
  const [mutasiDirection, setMutasiDirection] = useState<'bank_to_cash' | 'cash_to_bank'>('bank_to_cash');

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hud, setHud] = useState<{
    message: string;
    type: 'success' | 'error' | 'loading';
  } | null>(null);

  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<string>('');

  const [senderReceiverName, setSenderReceiverName] = useState('');
  const [senderReceiverBank, setSenderReceiverBank] = useState('');

  const [receiptBase64, setReceiptBase64] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  const expenseCategories = [
    "Food & Drink",
    "Vehicle Maintenance",
    "Fuel",
    "Shopping",
    "Bills",
    "Investment",
    "Savings",
    "Bonus",
    "Other",
  ];
  const incomeCategories = [
    "Salary",
    "Allowance",
    "Bonus",
    "Investment",
    "Savings",
    "Other",
  ];
  const currentCategories = type === 'expense' ? expenseCategories : incomeCategories;

  const [investmentPlatform, setInvestmentPlatform] = useState('');
  const [isInvDropdownOpen, setIsInvDropdownOpen] = useState(false);
  const investmentPlatforms = [
    "Bibit (Reksadana)",
    "Ajaib (Saham)",
    "Stockbit (Saham)",
    "Pluang",
    "Tokocrypto / Indodax",
    "Emas Fisik / Antam",
    "Deposito Bank",
    "Lainnya",
  ];

  const [salarySource, setSalarySource] = useState('');
  const [savingsGoal, setSavingsGoal] = useState('');
  const [savingsTarget, setSavingsTarget] = useState('');

  const [existingSavingsGoals, setExistingSavingsGoals] = useState<
    { name: string; target: number; current: number }[]
  >([]);
  const [currentTotalSavingsBalance, setCurrentTotalSavingsBalance] = useState(0);
  const [currentInvestmentBalance, setCurrentInvestmentBalance] = useState(0);
  const [currentBonusBalance, setCurrentBonusBalance] = useState(0);

  const [isSavingsDropdownOpen, setIsSavingsDropdownOpen] = useState(false);
  const [isNewSavings, setIsNewSavings] = useState(true);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) setUserUid(user.uid);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!userUid) return;
    const qTx = query(
      collection(db, "transactions"),
      where("userId", "==", userUid)
    );
    const unsubTx = onSnapshot(qTx, (snapshot) => {
      const goals: Record<string, { target: number; current: number }> = {};
      let invBal = 0;
      let bonBal = 0;
      let savBal = 0;

      snapshot.forEach((docItem) => {
        const data = docItem.data();
        const amt = Number(data.amount) || 0;

        if (data.category === 'Savings') {
          if (data.type === 'income') savBal += amt;
          else savBal -= amt;

          const goalName =
            data.savingsGoal ||
            (lang === 'en' ? 'General Savings' : 'Tabungan Umum');

          if (!goals[goalName])
            goals[goalName] = { target: data.savingsTarget || 0, current: 0 };
          if (data.type === 'income') goals[goalName].current += amt;
          else goals[goalName].current -= amt;

          if (data.savingsTarget && data.savingsTarget > goals[goalName].target) {
            goals[goalName].target = data.savingsTarget;
          }
        } else if (data.category === 'Investment') {
          if (data.type === 'income') invBal += amt;
          else invBal -= amt;
        } else if (data.category === 'Bonus') {
          if (data.type === 'income') bonBal += amt;
          else bonBal -= amt;
        }
      });

      const goalsArray = Object.entries(goals).map(([name, data]) => ({
        name,
        target: data.target,
        current: data.current,
      }));
      setExistingSavingsGoals(goalsArray);
      setCurrentTotalSavingsBalance(savBal);
      setCurrentInvestmentBalance(invBal);
      setCurrentBonusBalance(bonBal);

      if (goalsArray.length > 0) setIsNewSavings(false);
    });
    return () => unsubTx();
  }, [userUid, lang]);

  useEffect(() => {
    setCategory('');
    setSenderReceiverName('');
    setSenderReceiverBank('');
    setSavingsGoal('');
    setSavingsTarget('');
    setIsDropdownOpen(false);
    setIsInvDropdownOpen(false);
    setIsSavingsDropdownOpen(false);
  }, [type]);

  useEffect(() => {
    if (category !== 'Investment') setInvestmentPlatform('');
    if (category !== 'Salary') setSalarySource('');
    if (category !== 'Savings') {
      setSavingsGoal('');
      setSavingsTarget('');
      setIsSavingsDropdownOpen(false);
      if (existingSavingsGoals.length > 0) setIsNewSavings(false);
      else setIsNewSavings(true);
    }
  }, [category, existingSavingsGoals.length]);

  const showHudMessage = (
    message: string,
    hudType: 'success' | 'error' | 'loading' = 'error'
  ) => {
    setHud({ message, type: hudType });
    if (hudType !== 'loading') setTimeout(() => setHud(null), 2500);
  };

  const formatRupiah = (angka: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(angka);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/\D/g, '');
    setAmount(rawValue.replace(/\B(?=(\d{3})+(?!\d))/g, "."));
  };

  const handleSavingsTargetChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/\D/g, '');
    setSavingsTarget(rawValue.replace(/\B(?=(\d{3})+(?!\d))/g, "."));
  };

  // MESIN PEMBACA OCR (TESSERACT)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    showHudMessage(
      lang === 'en' ? "Scanning receipt..." : "Membaca teks di struk...",
      "loading"
    );

    const reader = new FileReader();
    reader.onloadend = () => {
      const img = new Image();
      img.onload = () => {
        const dbCanvas = document.createElement('canvas');
        const dbMaxWidth = 600;
        const dbScale = dbMaxWidth / img.width;
        dbCanvas.width = dbMaxWidth;
        dbCanvas.height = img.height * dbScale;
        const dbCtx = dbCanvas.getContext('2d');
        dbCtx?.drawImage(img, 0, 0, dbCanvas.width, dbCanvas.height);
        const dbBase64 = dbCanvas.toDataURL('image/jpeg', 0.6);
        setReceiptBase64(dbBase64);

        const ocrCanvas = document.createElement('canvas');
        const ocrMaxWidth = 1200;
        const ocrScale = ocrMaxWidth / img.width;
        ocrCanvas.width = ocrMaxWidth;
        ocrCanvas.height = img.height * ocrScale;
        const ocrCtx = ocrCanvas.getContext('2d');
        ocrCtx?.drawImage(img, 0, 0, ocrCanvas.width, ocrCanvas.height);
        const ocrBase64 = ocrCanvas.toDataURL('image/jpeg', 1.0);

        Tesseract.recognize(ocrBase64, 'ind+eng')
          .then(({ data: { text } }) => {
            const lines = text
              .split('\n')
              .map((l) => l.trim())
              .filter((l) => l.length > 2);

            let extractedAmount = '';
            const amountRegex = /Rp\s*([\d.,]+)/gi;
            let match;
            let maxAmount = 0;
            while ((match = amountRegex.exec(text)) !== null) {
              const numStr = match[1].replace(/[^0-9]/g, '');
              const num = parseInt(numStr, 10);
              if (num > maxAmount) maxAmount = num;
            }
            if (maxAmount > 0) {
              extractedAmount = maxAmount.toString();
            } else {
              const numbers = text.match(/\d{1,3}(?:[.,]\d{3}){1,}/g);
              if (numbers) {
                const maxNum = Math.max(
                  ...numbers.map((n) => Number(n.replace(/[.,]/g, '')))
                );
                if (maxNum > 0) extractedAmount = maxNum.toString();
              }
            }

            let extractedName = '';
            for (let i = 0; i < lines.length; i++) {
              const lineLower = lines[i].toLowerCase();
              if (lineLower.startsWith('ke ') || lineLower === 'ke') {
                let tempName = lines[i].substring(2).trim();
                if (!tempName && i + 1 < lines.length) tempName = lines[i + 1];
                extractedName = tempName.replace(/^[^\w]+/, '');
                break;
              } else if (
                lineLower.includes('penerima') ||
                lineLower.includes('merchant')
              ) {
                let tempName = lines[i]
                  .replace(/.*(penerima|merchant)[\s:]*/i, '')
                  .trim();
                if (!tempName && i + 1 < lines.length) tempName = lines[i + 1];
                extractedName = tempName;
                break;
              }
            }

            if (!extractedName) {
              const cleanLines = lines.filter((l) => {
                const low = l.toLowerCase();
                return (
                  !low.includes(':') &&
                  !low.includes('%') &&
                  !low.includes('4g') &&
                  !low.includes('lte') &&
                  !/^\d+$/.test(l)
                );
              });
              if (cleanLines.length > 0) extractedName = cleanLines[0];
            }

            if (extractedAmount)
              setAmount(extractedAmount.replace(/\B(?=(\d{3})+(?!\d))/g, "."));
            if (extractedName) setSenderReceiverName(extractedName);

            if (extractedAmount || extractedName)
              showHudMessage(
                lang === 'en' ? "Data auto-filled" : "Data struk terdeteksi",
                "success"
              );
            else
              showHudMessage(
                lang === 'en' ? "Could not detect text" : "Teks gagal terdeteksi",
                "error"
              );
            setIsScanning(false);
          })
          .catch(() => {
            showHudMessage(
              lang === 'en' ? "OCR failed" : "Gagal membaca teks gambar",
              "error"
            );
            setIsScanning(false);
          });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const removeFile = () => {
    setReceiptBase64(null);
    setSenderReceiverName('');
    setAmount('');
  };

  const getSelectedBalance = () => {
    if (category === 'Savings') {
      if (savingsGoal) {
        const goal = existingSavingsGoals.find((g) => g.name === savingsGoal);
        return goal ? goal.current : 0;
      }
      return currentTotalSavingsBalance;
    }
    if (category === 'Investment') return currentInvestmentBalance;
    if (category === 'Bonus') return currentBonusBalance;
    return 0;
  };

  const handleSubmit = async () => {
    const parsedAmount = Number(amount.replace(/\./g, ''));
    if (!parsedAmount || parsedAmount <= 0)
      return showHudMessage(
        lang === 'en' ? "Enter a valid amount" : "Masukkan nominal yang valid",
        "error"
      );

    if (type === 'mutasi') {
      setIsLoading(true);
      try {
        const sourceMethod =
          mutasiDirection === 'bank_to_cash' ? 'Transfer' : 'Cash';
        const destMethod =
          mutasiDirection === 'bank_to_cash' ? 'Cash' : 'Transfer';
        const noteText =
          note.trim() ||
          (mutasiDirection === 'bank_to_cash'
            ? lang === 'en'
              ? 'Cash Withdrawal'
              : 'Tarik Tunai ATM/VA'
            : lang === 'en'
              ? 'Cash Deposit'
              : 'Setor Tunai');

        await addDoc(collection(db, "transactions"), {
          type: 'expense',
          amount: parsedAmount,
          category: 'Mutasi',
          note: noteText,
          receiptUrl: null,
          date: new Date().toISOString(),
          createdAt: serverTimestamp(),
          userId: auth.currentUser?.uid,
          paymentMethod: sourceMethod,
        });
        await addDoc(collection(db, "transactions"), {
          type: 'income',
          amount: parsedAmount,
          category: 'Mutasi',
          note: noteText,
          receiptUrl: null,
          date: new Date().toISOString(),
          createdAt: serverTimestamp(),
          userId: auth.currentUser?.uid,
          paymentMethod: destMethod,
        });

        showHudMessage(
          lang === 'en' ? "Mutation successful" : "Mutasi saldo berhasil",
          "success"
        );
        setTimeout(() => router.push('/'), 1300);
      } catch (e) {
        showHudMessage(
          lang === 'en' ? "Failed to save mutation" : "Gagal menyimpan mutasi",
          "error"
        );
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!category)
      return showHudMessage(
        lang === 'en' ? "Category is required" : "Kategori wajib dipilih",
        "error"
      );

    if (type === 'expense') {
      if (category === 'Savings') {
        const maxBal = getSelectedBalance();
        if (parsedAmount > maxBal)
          return showHudMessage(
            lang === 'en'
              ? "Insufficient savings balance"
              : "Saldo tabungan tidak cukup",
            "error"
          );
      } else if (category === 'Investment') {
        if (parsedAmount > currentInvestmentBalance)
          return showHudMessage(
            lang === 'en'
              ? "Insufficient investment balance"
              : "Saldo investasi tidak cukup",
            "error"
          );
      } else if (category === 'Bonus') {
        if (parsedAmount > currentBonusBalance)
          return showHudMessage(
            lang === 'en'
              ? "Insufficient bonus balance"
              : "Saldo bonus tidak cukup",
            "error"
          );
      }
    }

    if (category === 'Investment' && !investmentPlatform && type === 'income')
      return showHudMessage(
        lang === 'en'
          ? "Investment platform is required"
          : "Platform investasi wajib dipilih",
        "error"
      );
    if (
      category === 'Salary' &&
      !salarySource.trim() &&
      !senderReceiverName.trim()
    )
      return showHudMessage(
        lang === 'en'
          ? "Sender / Company is required"
          : "Nama Pengirim / Perusahaan wajib diisi",
        "error"
      );

    if (category === 'Savings') {
      if (!savingsGoal.trim())
        return showHudMessage(
          lang === 'en'
            ? "Savings goal is required"
            : "Tujuan tabungan wajib dipilih/diisi",
          "error"
        );
      if (isNewSavings && !savingsTarget && type === 'income')
        return showHudMessage(
          lang === 'en'
            ? "Savings target is required"
            : "Target tabungan wajib diisi",
          "error"
        );
    }

    if (!note.trim())
      return showHudMessage(
        lang === 'en'
          ? "Description is required"
          : "Deskripsi transaksi wajib diisi",
        "error"
      );

    setIsLoading(true);
    try {
      const extraData: any = {};
      if (category === 'Investment' && type === 'income')
        extraData.investmentPlatform = investmentPlatform;
      if (category === 'Salary')
        extraData.salarySource = salarySource || senderReceiverName;
      if (category === 'Savings') {
        extraData.savingsGoal = savingsGoal;
        if (type === 'income' && savingsTarget)
          extraData.savingsTarget = Number(savingsTarget.replace(/\./g, ''));
      }

      if (type === 'income') {
        if (senderReceiverName.trim())
          extraData.senderName = senderReceiverName.trim();
        if (senderReceiverBank.trim() && paymentMethod === 'Transfer')
          extraData.senderBank = senderReceiverBank.trim();
      } else if (type === 'expense') {
        if (senderReceiverName.trim())
          extraData.receiverName = senderReceiverName.trim();
        if (senderReceiverBank.trim() && paymentMethod === 'Transfer')
          extraData.receiverBank = senderReceiverBank.trim();
      }

      await addDoc(collection(db, "transactions"), {
        type,
        amount: parsedAmount,
        category,
        note,
        receiptUrl: receiptBase64,
        date: new Date().toISOString(),
        createdAt: serverTimestamp(),
        userId: auth.currentUser?.uid,
        paymentMethod,
        ...extraData,
      });

      showHudMessage(
        lang === 'en' ? "Transaction saved" : "Data berhasil disimpan",
        "success"
      );
      setTimeout(() => router.push('/'), 1300);
    } catch (error) {
      showHudMessage(
        lang === 'en' ? "Failed to save data" : "Gagal menyimpan data",
        "error"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const withdrawableGoals = existingSavingsGoals.filter((g) => g.current > 0);
  const typeIndex = type === 'expense' ? 0 : type === 'income' ? 1 : 2;
  const ambientGradient =
    type === 'income'
      ? 'from-emerald-500/20 via-teal-600/10'
      : type === 'mutasi'
        ? 'from-amber-500/20 via-orange-600/10'
        : 'from-rose-500/18 via-blue-600/12';

  const typeAccentText =
    type === 'income'
      ? 'text-emerald-400'
      : type === 'mutasi'
        ? 'text-amber-400'
        : 'text-rose-400';

  const selectedBalance = getSelectedBalance();

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-clip flex justify-center">
      {/* Ambient Dynamic Background Glow */}
      <div
        className={`fixed top-[-140px] left-1/2 -translate-x-1/2 w-[440px] h-[320px] bg-gradient-to-b ${ambientGradient} to-transparent blur-[100px] pointer-events-none z-0 ios-ambient-float transition-colors duration-700`}
      />

      <main className="w-full max-w-md min-h-screen relative z-10 pb-14 font-sans flex flex-col">
        {/* === iOS DYNAMIC PILL HUD === */}
        {hud && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[500] ios-pill-in pointer-events-none">
            <div className="flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-[#1c1c1f]/88 backdrop-blur-2xl border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_16px_40px_rgba(0,0,0,0.65)]">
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
                {lang === 'en' ? 'Add Transaction' : 'Tambah Transaksi'}
              </h1>
              <p className="text-[11px] font-medium text-white/45 mt-0.5">
                {type === 'expense'
                  ? lang === 'en'
                    ? 'Record spending or withdrawal'
                    : 'Catat pengeluaran atau pencairan'
                  : type === 'income'
                    ? lang === 'en'
                      ? 'Record income or savings'
                      : 'Catat pemasukan atau tabungan'
                    : lang === 'en'
                      ? 'Move balance between cash & bank'
                      : 'Pindahkan saldo antara cash & bank'}
              </p>
            </div>
          </div>
        </header>

        <div className="px-5 pt-5 flex-1 flex flex-col gap-6">
          {/* === SECTION 2: 3-WAY iOS SLIDING SEGMENTED CONTROL === */}
          <section className="ios-reveal ios-delay-1">
            <div className="relative rounded-full bg-[#15161b]/85 backdrop-blur-xl p-1 border border-white/[0.1] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]">
              <div
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-full bg-white/[0.14] border border-white/[0.18] shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_4px_14px_rgba(0,0,0,0.3)] transition-transform duration-[380ms] ease-[cubic-bezier(0.34,1.36,0.64,1)]"
                style={{ transform: `translateX(${typeIndex * 100}%)` }}
              />
              <div className="relative z-10 grid grid-cols-3">
                <button
                  type="button"
                  onClick={() => setType('expense')}
                  className={`py-2.5 text-[12.5px] font-semibold rounded-full transition-colors ${
                    type === 'expense'
                      ? 'text-white'
                      : 'text-white/45 hover:text-white/75'
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => setType('income')}
                  className={`py-2.5 text-[12.5px] font-semibold rounded-full transition-colors ${
                    type === 'income'
                      ? 'text-white'
                      : 'text-white/45 hover:text-white/75'
                  }`}
                >
                  Income
                </button>
                <button
                  type="button"
                  onClick={() => setType('mutasi')}
                  className={`py-2.5 text-[12.5px] font-semibold rounded-full transition-colors ${
                    type === 'mutasi'
                      ? 'text-white'
                      : 'text-white/45 hover:text-white/75'
                  }`}
                >
                  {lang === 'en' ? 'Transfer' : 'Tukar Saldo'}
                </button>
              </div>
            </div>
          </section>

          {/* === SECTION 3: HERO AMOUNT INPUT === */}
          <section className="ios-reveal ios-delay-2 flex flex-col items-center justify-center py-3 px-2">
            <span
              className={`text-[11px] font-semibold tracking-[0.14em] uppercase mb-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] ${typeAccentText}`}
            >
              {lang === 'en' ? 'Amount' : 'Nominal'}
            </span>
            <div className="flex items-baseline justify-center gap-2 w-full">
              <span className="text-2xl sm:text-3xl font-semibold text-white/35">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={amount}
                onChange={handleAmountChange}
                placeholder="0"
                className="bg-transparent text-[44px] sm:text-[52px] font-bold text-white w-full max-w-[290px] text-center outline-none placeholder:text-white/15 tracking-tight tabular-nums leading-none"
              />
            </div>
          </section>

          {/* === SECTION 4: LIQUID GLASS FORM CONTAINER === */}
          <section className="ios-reveal ios-delay-3 relative rounded-[30px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_20px_50px_rgba(0,0,0,0.5)] p-5 space-y-5 mt-auto">
            <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />

            {/* MUTASI DIRECTION TOGGLE */}
            {type === 'mutasi' && (
              <div className="relative rounded-[20px] bg-white/[0.05] p-1 border border-white/[0.08]">
                <div
                  className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[16px] bg-white/[0.12] border border-white/[0.15] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)]"
                  style={{
                    transform: `translateX(${mutasiDirection === 'bank_to_cash' ? '0%' : '100%'})`,
                  }}
                />
                <div className="relative z-10 grid grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setMutasiDirection('bank_to_cash')}
                    className={`py-3 rounded-[16px] text-[12px] font-semibold flex flex-col items-center justify-center gap-1 transition-colors ${
                      mutasiDirection === 'bank_to_cash'
                        ? 'text-emerald-300'
                        : 'text-white/45 hover:text-white/75'
                    }`}
                  >
                    <span className="text-lg">🏧</span>
                    {lang === 'en' ? 'Withdraw Cash' : 'Tarik Tunai'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMutasiDirection('cash_to_bank')}
                    className={`py-3 rounded-[16px] text-[12px] font-semibold flex flex-col items-center justify-center gap-1 transition-colors ${
                      mutasiDirection === 'cash_to_bank'
                        ? 'text-sky-300'
                        : 'text-white/45 hover:text-white/75'
                    }`}
                  >
                    <span className="text-lg">🏦</span>
                    {lang === 'en' ? 'Deposit Cash' : 'Setor Tunai'}
                  </button>
                </div>
              </div>
            )}

            {/* PAYMENT METHOD TOGGLE */}
            {type !== 'mutasi' && (
              <div className="relative rounded-[20px] bg-white/[0.05] p-1 border border-white/[0.08]">
                <div
                  className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[16px] bg-white/[0.12] border border-white/[0.15] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)]"
                  style={{
                    transform: `translateX(${paymentMethod === 'Cash' ? '0%' : '100%'})`,
                  }}
                />
                <div className="relative z-10 grid grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Cash')}
                    className={`py-2.5 rounded-[16px] text-[12.5px] font-semibold flex items-center justify-center gap-2 transition-colors ${
                      paymentMethod === 'Cash'
                        ? 'text-emerald-300'
                        : 'text-white/45 hover:text-white/75'
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    {lang === 'en' ? 'Cash' : 'Uang Cash'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Transfer')}
                    className={`py-2.5 rounded-[16px] text-[12.5px] font-semibold flex items-center justify-center gap-2 transition-colors ${
                      paymentMethod === 'Transfer'
                        ? 'text-sky-300'
                        : 'text-white/45 hover:text-white/75'
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                    {lang === 'en' ? 'Transfer / Wallet' : 'Transfer / E-Wallet'}
                  </button>
                </div>
              </div>
            )}

            {/* RECEIPT PHOTO / AUTO-SCAN */}
            {type !== 'mutasi' && (
              <div>
                <div className="flex items-center justify-between mb-2 px-1">
                  <label className="text-[12px] text-white/50 font-medium">
                    {lang === 'en'
                      ? 'Receipt Photo (Auto-Scan)'
                      : 'Foto Struk / Screenshot (Auto-Scan)'}
                  </label>
                  <span className="text-[10px] font-semibold text-sky-400/80 px-2 py-0.5 rounded-full bg-sky-500/10 border border-sky-400/20">
                    OCR
                  </span>
                </div>

                {!receiptBase64 ? (
                  <label
                    className={`ios-press flex flex-col items-center justify-center w-full h-28 rounded-[22px] border border-dashed cursor-pointer transition-all ${
                      isScanning
                        ? 'bg-sky-500/10 border-sky-400/50'
                        : 'bg-white/[0.04] border-white/[0.15] hover:bg-white/[0.07] hover:border-sky-400/40'
                    }`}
                  >
                    {isScanning ? (
                      <div className="flex flex-col items-center gap-2">
                        <svg className="animate-spin h-6 w-6 text-sky-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="3.5" />
                          <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z" />
                        </svg>
                        <p className="text-[12px] text-sky-300 font-medium">
                          {lang === 'en' ? 'Extracting text...' : 'Sedang membaca struk...'}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5">
                        <div className="w-9 h-9 rounded-full bg-white/[0.07] border border-white/[0.1] flex items-center justify-center text-white/70">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                          </svg>
                        </div>
                        <p className="text-[12px] text-white/55 font-medium">
                          {lang === 'en' ? 'Tap to upload receipt' : 'Ketuk untuk upload struk'}
                        </p>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={isScanning}
                      onChange={handleFileChange}
                    />
                  </label>
                ) : (
                  <div className="relative w-full h-40 rounded-[22px] overflow-hidden border border-white/15 shadow-lg">
                    <img
                      src={receiptBase64}
                      alt="Receipt Preview"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25 pointer-events-none" />
                    <button
                      type="button"
                      onClick={removeFile}
                      aria-label="Remove receipt"
                      className="ios-press absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/65 hover:bg-rose-500/90 backdrop-blur-xl border border-white/20 text-white text-[11.5px] font-semibold flex items-center gap-1.5 shadow-lg transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      {lang === 'en' ? 'Remove' : 'Hapus'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* SENDER / RECEIVER & BANK */}
            {type !== 'mutasi' && (
              <div className="space-y-4 ios-fade-in">
                <div>
                  <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                    {type === 'expense'
                      ? lang === 'en'
                        ? 'Receiver / Merchant'
                        : 'Nama Penerima / Toko'
                      : lang === 'en'
                        ? 'Sender / Source'
                        : 'Nama Pengirim / Sumber'}
                  </label>
                  <div className="flex items-center gap-3 bg-white/[0.05] rounded-[18px] px-4 py-3.5 border border-white/[0.08] focus-within:border-[#0A84FF]/60 focus-within:bg-white/[0.07] transition-all">
                    <svg className="w-4 h-4 text-white/40 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <input
                      type="text"
                      value={senderReceiverName}
                      onChange={(e) => setSenderReceiverName(e.target.value)}
                      placeholder={
                        type === 'expense'
                          ? lang === 'en'
                            ? "e.g. PLN / Tokopedia / John"
                            : "Contoh: PLN / Indomaret / Budi"
                          : lang === 'en'
                            ? "e.g. Google Inc / John"
                            : "Contoh: PT. Makmur / Budi"
                      }
                      className="bg-transparent text-white text-[14px] font-medium w-full outline-none placeholder:text-white/25"
                    />
                  </div>
                </div>

                {paymentMethod === 'Transfer' && (
                  <div className="ios-fade-in">
                    <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                      {type === 'expense'
                        ? lang === 'en'
                          ? 'Receiver Bank (Optional)'
                          : 'Bank Penerima (Opsional)'
                        : lang === 'en'
                          ? 'Sender Bank (Optional)'
                          : 'Bank Pengirim (Opsional)'}
                    </label>
                    <div className="flex items-center gap-3 bg-white/[0.05] rounded-[18px] px-4 py-3.5 border border-white/[0.08] focus-within:border-[#0A84FF]/60 focus-within:bg-white/[0.07] transition-all">
                      <svg className="w-4 h-4 text-white/40 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                      </svg>
                      <input
                        type="text"
                        value={senderReceiverBank}
                        onChange={(e) => setSenderReceiverBank(e.target.value)}
                        placeholder="BCA / Mandiri / SeaBank / GoPay"
                        className="bg-transparent text-white text-[14px] font-medium w-full outline-none placeholder:text-white/25"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* CATEGORY DROPDOWN */}
            {type !== 'mutasi' && (
              <div className="relative z-30">
                <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                  {lang === 'en' ? 'Category' : 'Pilih Kategori'}{' '}
                  <span className="text-rose-400">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className={`ios-press w-full bg-white/[0.05] px-4 py-3.5 rounded-[18px] flex justify-between items-center text-[14px] border border-white/[0.08] font-medium transition-all ${
                    category ? 'text-white' : 'text-white/35'
                  }`}
                >
                  <span>
                    {category ||
                      (lang === 'en' ? 'Select Category...' : 'Pilih Kategori...')}
                  </span>
                  <svg
                    className={`w-4 h-4 text-white/45 transition-transform duration-300 ${
                      isDropdownOpen ? 'rotate-180' : ''
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isDropdownOpen && (
                  <div className="absolute z-40 w-full mt-2 rounded-[22px] bg-[#1f2027]/95 backdrop-blur-2xl border border-white/15 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.75)] max-h-56 overflow-y-auto ios-modal-pop origin-top">
                    {currentCategories.map((cat: string, index: number) => (
                      <button
                        type="button"
                        key={index}
                        onClick={() => {
                          setCategory(cat);
                          setIsDropdownOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 text-[13.5px] font-medium flex items-center justify-between transition-colors border-b border-white/[0.06] last:border-0 ${
                          category === cat
                            ? 'bg-[#0A84FF]/15 text-[#5EB0FF]'
                            : 'text-white/85 hover:bg-white/[0.08]'
                        }`}
                      >
                        <span>{cat}</span>
                        {category === cat && <span className="text-xs">✓</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SALDO PENCAIRAN BANNER */}
            {type === 'expense' &&
              ['Savings', 'Investment', 'Bonus'].includes(category) && (
                <div className="ios-fade-in space-y-2">
                  <div className="rounded-[22px] bg-gradient-to-br from-sky-500/15 via-blue-600/10 to-transparent border border-sky-400/25 p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-[14px] bg-sky-500/20 border border-sky-400/25 flex items-center justify-center shrink-0 text-sky-300">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10.5px] text-sky-300/80 font-semibold uppercase tracking-wider truncate">
                          {category === 'Savings'
                            ? savingsGoal
                              ? lang === 'en'
                                ? 'Selected Goal Balance'
                                : 'Saldo Tabungan Terpilih'
                              : lang === 'en'
                                ? 'Total Savings'
                                : 'Total Tabungan'
                            : category === 'Investment'
                              ? lang === 'en'
                                ? 'Total Investment'
                                : 'Total Investasi'
                              : lang === 'en'
                                ? 'Bonus Balance'
                                : 'Saldo Bonus'}
                        </p>
                        <p className="text-[18px] font-bold text-white tabular-nums mt-0.5">
                          {formatRupiah(selectedBalance)}
                        </p>
                      </div>
                    </div>

                    {selectedBalance > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAmount(
                            String(selectedBalance).replace(
                              /\B(?=(\d{3})+(?!\d))/g,
                              "."
                            )
                          )
                        }
                        className="ios-press shrink-0 px-3 py-1.5 rounded-full bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/30 text-[11px] font-semibold text-sky-200 transition"
                      >
                        Max
                      </button>
                    )}
                  </div>

                  <p className="text-[11px] text-white/45 text-center px-2">
                    {lang === 'en'
                      ? 'Withdrawn funds will automatically be added to your Main Balance.'
                      : 'Dana pencairan akan otomatis masuk ke Saldo Utama Anda.'}
                  </p>
                </div>
              )}

            {/* INVESTMENT PLATFORM DROPDOWN */}
            {category === 'Investment' && type === 'income' && (
              <div className="relative z-20 ios-fade-in">
                <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                  {lang === 'en' ? 'Investment Platform' : 'Platform Investasi'}{' '}
                  <span className="text-rose-400">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsInvDropdownOpen(!isInvDropdownOpen)}
                  className={`ios-press w-full bg-sky-500/10 px-4 py-3.5 rounded-[18px] flex justify-between items-center text-[14px] border border-sky-400/25 font-medium transition-all ${
                    investmentPlatform ? 'text-sky-100' : 'text-sky-300/50'
                  }`}
                >
                  <span>
                    {investmentPlatform ||
                      (lang === 'en' ? 'Select Platform...' : 'Pilih Platform...')}
                  </span>
                  <svg
                    className={`w-4 h-4 text-sky-300 transition-transform duration-300 ${
                      isInvDropdownOpen ? 'rotate-180' : ''
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isInvDropdownOpen && (
                  <div className="absolute z-40 w-full mt-2 rounded-[22px] bg-[#182338]/95 backdrop-blur-2xl border border-sky-400/25 overflow-hidden shadow-2xl max-h-52 overflow-y-auto ios-modal-pop origin-top">
                    {investmentPlatforms.map((plat, index) => (
                      <button
                        type="button"
                        key={index}
                        onClick={() => {
                          setInvestmentPlatform(plat);
                          setIsInvDropdownOpen(false);
                        }}
                        className="w-full text-left px-4 py-3 text-[13.5px] font-medium text-sky-100 hover:bg-sky-500/25 transition-colors border-b border-sky-400/10 last:border-0"
                      >
                        {plat}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SALARY SOURCE */}
            {category === 'Salary' && (
              <div className="ios-fade-in">
                <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                  {lang === 'en'
                    ? 'Company / Institution'
                    : 'Nama Perusahaan / Instansi'}{' '}
                  <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={salarySource}
                  onChange={(e) => setSalarySource(e.target.value)}
                  placeholder={
                    lang === 'en'
                      ? "Example: Google Inc"
                      : "Contoh: PT. Sumber Makmur"
                  }
                  className="w-full bg-white/[0.05] text-white placeholder:text-white/25 px-4 py-3.5 rounded-[18px] outline-none border border-white/[0.08] focus:border-emerald-400/50 text-[14px] font-medium transition"
                />
              </div>
            )}

            {/* SAVINGS GOAL & TARGET */}
            {category === 'Savings' && (
              <div className="relative z-20 space-y-4 ios-fade-in">
                <div className="relative">
                  <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                    {type === 'expense'
                      ? lang === 'en'
                        ? 'Withdraw from Goal'
                        : 'Cairkan dari Tabungan'
                      : lang === 'en'
                        ? 'Savings Goal'
                        : 'Tujuan Tabungan'}{' '}
                    <span className="text-rose-400">*</span>
                  </label>

                  {type === 'expense' ? (
                    withdrawableGoals.length > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setIsSavingsDropdownOpen(!isSavingsDropdownOpen)
                          }
                          className={`ios-press w-full bg-white/[0.05] px-4 py-3.5 rounded-[18px] flex justify-between items-center text-[14px] border border-white/[0.08] font-medium transition ${
                            savingsGoal ? 'text-white' : 'text-white/35'
                          }`}
                        >
                          <span className="truncate pr-2">
                            {savingsGoal ||
                              (lang === 'en'
                                ? 'Select Existing Goal...'
                                : 'Pilih Tabungan...')}
                          </span>
                          <svg
                            className={`w-4 h-4 text-white/45 shrink-0 transition-transform duration-300 ${
                              isSavingsDropdownOpen ? 'rotate-180' : ''
                            }`}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>
                        {isSavingsDropdownOpen && (
                          <div className="absolute z-40 w-full mt-2 rounded-[22px] bg-[#1f2027]/95 backdrop-blur-2xl border border-white/15 overflow-hidden shadow-2xl max-h-52 overflow-y-auto ios-modal-pop origin-top">
                            {withdrawableGoals.map((goal, idx) => (
                              <button
                                type="button"
                                key={idx}
                                onClick={() => {
                                  setSavingsGoal(goal.name);
                                  setIsSavingsDropdownOpen(false);
                                }}
                                className="w-full text-left px-4 py-3 text-[13.5px] font-medium text-white/90 hover:bg-white/[0.08] flex items-center justify-between gap-2 border-b border-white/[0.06] last:border-0"
                              >
                                <span className="truncate">{goal.name}</span>
                                <span className="text-[11.5px] text-emerald-300/80 tabular-nums shrink-0">
                                  {formatRupiah(goal.current)}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="rounded-[18px] bg-rose-500/10 border border-rose-400/25 text-rose-300 px-4 py-3.5 text-[13px] text-center">
                        {lang === 'en'
                          ? 'No savings available to withdraw.'
                          : 'Belum ada tabungan yang bisa dicairkan.'}
                      </div>
                    )
                  ) : !isNewSavings && existingSavingsGoals.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setIsSavingsDropdownOpen(!isSavingsDropdownOpen)
                        }
                        className={`ios-press w-full bg-white/[0.05] px-4 py-3.5 rounded-[18px] flex justify-between items-center text-[14px] border border-white/[0.08] font-medium transition ${
                          savingsGoal ? 'text-white' : 'text-white/35'
                        }`}
                      >
                        <span className="truncate pr-2">
                          {savingsGoal ||
                            (lang === 'en'
                              ? 'Select Existing Goal...'
                              : 'Pilih Target Tabungan...')}
                        </span>
                        <svg
                          className={`w-4 h-4 text-white/45 shrink-0 transition-transform duration-300 ${
                            isSavingsDropdownOpen ? 'rotate-180' : ''
                          }`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                      {isSavingsDropdownOpen && (
                        <div className="absolute z-40 w-full mt-2 rounded-[22px] bg-[#1f2027]/95 backdrop-blur-2xl border border-white/15 overflow-hidden shadow-2xl max-h-52 overflow-y-auto ios-modal-pop origin-top">
                          {existingSavingsGoals.map((goal, idx) => (
                            <button
                              type="button"
                              key={idx}
                              onClick={() => {
                                setSavingsGoal(goal.name);
                                setSavingsTarget(
                                  goal.target
                                    .toString()
                                    .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
                                );
                                setIsSavingsDropdownOpen(false);
                              }}
                              className="w-full text-left px-4 py-3 text-[13.5px] font-medium text-white/90 hover:bg-white/[0.08] border-b border-white/[0.06]"
                            >
                              {goal.name}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setSavingsGoal('');
                              setSavingsTarget('');
                              setIsSavingsDropdownOpen(false);
                              setIsNewSavings(true);
                            }}
                            className="w-full text-left px-4 py-3 text-[13.5px] font-semibold text-teal-300 hover:bg-teal-500/15 flex items-center gap-2"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 4v16m8-8H4" />
                            </svg>
                            {lang === 'en' ? 'Create New Goal' : 'Buat Target Baru'}
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={savingsGoal}
                        onChange={(e) => setSavingsGoal(e.target.value)}
                        placeholder={
                          lang === 'en'
                            ? "e.g. Emergency Fund / Car Service"
                            : "Contoh: Dana Darurat / Servis Motor"
                        }
                        className="w-full bg-white/[0.05] text-white placeholder:text-white/25 px-4 py-3.5 rounded-[18px] outline-none border border-white/[0.08] focus:border-teal-400/50 text-[14px] font-medium transition"
                      />
                      {existingSavingsGoals.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewSavings(false);
                            setSavingsGoal('');
                            setSavingsTarget('');
                          }}
                          aria-label="Choose existing goal"
                          className="ios-press shrink-0 w-12 h-[50px] rounded-[18px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-white/60 hover:text-white transition"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {(isNewSavings || existingSavingsGoals.length === 0) &&
                  type === 'income' && (
                    <div className="ios-fade-in">
                      <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                        {lang === 'en'
                          ? 'Target Amount'
                          : 'Target Nominal Tabungan'}{' '}
                        <span className="text-rose-400">*</span>
                      </label>
                      <div className="flex items-center gap-3 bg-white/[0.05] rounded-[18px] px-4 py-3.5 border border-white/[0.08] focus-within:border-teal-400/50 transition">
                        <span className="text-teal-300 font-semibold text-sm">
                          Rp
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={savingsTarget}
                          onChange={handleSavingsTargetChange}
                          placeholder="15.000.000"
                          className="bg-transparent text-white font-semibold tabular-nums w-full outline-none placeholder:text-white/25"
                        />
                      </div>
                      <p className="text-[11px] text-white/40 mt-1.5 ml-1">
                        {lang === 'en'
                          ? 'Progress bar will appear automatically on Dashboard.'
                          : 'Progress bar akan otomatis muncul di halaman Home.'}
                      </p>
                    </div>
                  )}
              </div>
            )}

            {/* TRANSACTION DESCRIPTION */}
            <div>
              <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                {lang === 'en' ? 'Description' : 'Deskripsi Transaksi'}{' '}
                <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  type === 'mutasi'
                    ? lang === 'en'
                      ? "e.g. Cash withdrawal at ATM"
                      : "Contoh: Tarik Tunai ATM BCA"
                    : category === 'Investment'
                      ? lang === 'en'
                        ? "e.g. Buy Stock / Top Up Fund"
                        : "Contoh: Beli Saham BBCA / Top Up Reksadana"
                      : category === 'Savings'
                        ? lang === 'en'
                          ? "e.g. Monthly savings deposit"
                          : "Contoh: Setor Tabungan Bulan Ini"
                        : lang === 'en'
                          ? "e.g. Lunch / Buy Fuel"
                          : "Contoh: Makan Siang / Isi Bensin"
                }
                className="w-full bg-white/[0.05] text-white placeholder:text-white/25 px-4 py-3.5 rounded-[18px] outline-none border border-white/[0.08] focus:border-[#0A84FF]/60 focus:bg-white/[0.07] text-[14px] font-medium transition-all"
              />
            </div>

            {/* SUBMIT BUTTON */}
            <button
              onClick={handleSubmit}
              disabled={isLoading}
              type="button"
              className={`ios-press w-full py-4 rounded-full font-semibold text-[15px] tracking-tight flex items-center justify-center gap-2 transition-all ${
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
                  {lang === 'en' ? 'Save Transaction' : 'Simpan Transaksi'}
                </span>
              )}
            </button>
          </section>
        </div>
      </main>
    </div>
  );
}