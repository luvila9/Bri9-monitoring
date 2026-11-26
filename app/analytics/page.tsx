// @ts-nocheck
"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { db, auth } from '@/lib/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useLanguage } from '@/context/LanguageContext';

const CHART_COLORS = [
  '#38BDF8', // Sky
  '#C084FC', // Violet
  '#FBBF24', // Amber
  '#34D399', // Emerald
  '#FB7185', // Rose
  '#818CF8', // Indigo
  '#2DD4BF', // Teal
];

const getMonthName = (monthIndex: number, lang: string) => {
  if (lang === 'en') {
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];
    return months[monthIndex];
  }
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];
  return months[monthIndex];
};

export default function Analytics() {
  const router = useRouter();
  const [userUid, setUserUid] = useState<string | null>(null);
  const { lang = 'id' } = useLanguage?.() || { lang: 'id' };

  const [allTransactions, setAllTransactions] = useState<any[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<any[]>([]);

  const [activeTab, setActiveTab] = useState<'spending' | 'income'>('spending');
  const [categoryData, setCategoryData] = useState<
    { name: string; amount: number; color: string; percentage: number }[]
  >([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [isMonthDropdownOpen, setIsMonthDropdownOpen] = useState(false);

  const [monthlyIncome, setMonthlyIncome] = useState(0);
  const [monthlyExpense, setMonthlyExpense] = useState(0);
  const [currentTotalBalance, setCurrentTotalBalance] = useState(0);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) setUserUid(user.uid);
      else router.push('/login');
    });
    return () => unsubAuth();
  }, [router]);

  useEffect(() => {
    if (!userUid) return;
    const qTx = query(
      collection(db, "transactions"),
      where("userId", "==", userUid)
    );
    const unsubTx = onSnapshot(qTx, (snapshot) => {
      const txList: any[] = [];
      let totBal = 0;

      snapshot.forEach((docItem) => {
        const data = docItem.data();
        txList.push({ id: docItem.id, ...data });

        const amt = Number(data.amount) || 0;
        if (
          data.category === 'Savings' ||
          data.category === 'Investment' ||
          data.category === 'Bonus'
        ) {
          if (data.type === 'expense') totBal += amt;
        } else {
          if (data.type === 'income') totBal += amt;
          else if (data.type === 'expense') totBal -= amt;
        }
      });

      txList.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      setAllTransactions(txList);
      setCurrentTotalBalance(totBal);
    });
    return () => unsubTx();
  }, [userUid]);

  useEffect(() => {
    const monthlyFiltered = allTransactions.filter((tx) => {
      const txDate = new Date(tx.date);
      return (
        txDate.getMonth() === selectedMonth &&
        txDate.getFullYear() === selectedYear
      );
    });

    let mIncome = 0;
    let mExpense = 0;
    const logicalTransactions: any[] = [];

    monthlyFiltered.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      let logicalType = tx.type;
      let isPencairan = false;

      if (
        tx.type === 'expense' &&
        (tx.category === 'Savings' ||
          tx.category === 'Investment' ||
          tx.category === 'Bonus')
      ) {
        logicalType = 'income';
        isPencairan = true;
      }

      if (logicalType === 'income') mIncome += amt;
      else if (logicalType === 'expense') mExpense += amt;

      logicalTransactions.push({
        ...tx,
        logicalType,
        isPencairan,
      });
    });

    setMonthlyIncome(mIncome);
    setMonthlyExpense(mExpense);

    const typeFiltered = logicalTransactions.filter((t) =>
      activeTab === 'spending'
        ? t.logicalType === 'expense'
        : t.logicalType === 'income'
    );
    setFilteredTransactions(typeFiltered);

    let total = 0;
    const grouped: Record<string, number> = {};

    typeFiltered.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      total += amt;

      let catName = tx.category;
      if (tx.isPencairan) {
        catName =
          lang === 'en'
            ? `Withdrawal (${tx.category})`
            : `Pencairan (${tx.category})`;
      }

      grouped[catName] = (grouped[catName] || 0) + amt;
    });

    const catArray = Object.keys(grouped)
      .map((key, index) => ({
        name: key,
        amount: grouped[key],
        percentage: total === 0 ? 0 : (grouped[key] / total) * 100,
        color: CHART_COLORS[index % CHART_COLORS.length],
      }))
      .sort((a, b) => b.amount - a.amount);

    setTotalAmount(total);
    setCategoryData(catArray);
    setSelectedCategory(null);
  }, [allTransactions, activeTab, selectedMonth, selectedYear, lang]);

  const formatRupiah = (angka: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(angka);

  const getIcon = (cat: string, type: string) => {
    const iconClass = "w-[18px] h-[18px]";
    let d = "";
    switch (cat) {
      case 'Investment':
        d = "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6";
        break;
      case 'Bonus':
        d = "M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7";
        break;
      case 'Savings':
        d = "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z";
        break;
      case 'Salary':
        d = "M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z";
        break;
      case 'Allowance':
        d = "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z";
        break;
      case 'Food & Drink':
        d = "M21 15.546c-.523 0-1.046.151-1.5.454a2.704 2.704 0 01-3 0 2.704 2.704 0 00-3 0 2.704 2.704 0 01-3 0 2.704 2.704 0 00-3 0 2.704 2.704 0 01-3 0 2.701 2.701 0 00-1.5-.454M9 6v2m3-2v2m3-2v2M9 3h.01M12 3h.01M15 3h.01M21 21v-7a2 2 0 00-2-2H5a2 2 0 00-2 2v7h18zm-3-9v-2a2 2 0 00-2-2H8a2 2 0 00-2 2v2h12z";
        break;
      case 'Shopping':
        d = "M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z";
        break;
      case 'Bills':
        d = "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z";
        break;
      case 'Fuel':
      case 'Vehicle Maintenance':
        d = "M13 10V3L4 14h7v7l9-11h-7z";
        break;
      case 'Other':
        d = "M8 12h.01M12 12h.01M16 12h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z";
        break;
      default:
        d =
          type === 'income'
            ? "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
            : "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z";
    }
    return (
      <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={d} />
      </svg>
    );
  };

  const cashflowNet = monthlyIncome - monthlyExpense;
  const totalFlow = monthlyIncome + monthlyExpense;
  const incomeRatio = totalFlow > 0 ? (monthlyIncome / totalFlow) * 100 : 50;

  // Parameter SVG Donut Ring
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const activeCatObj = categoryData.find((c) => c.name === selectedCategory);
  const centerLabel = activeCatObj
    ? activeCatObj.name
    : activeTab === 'spending'
      ? lang === 'en'
        ? 'Total Spending'
        : 'Total Pengeluaran'
      : lang === 'en'
        ? 'Total Income'
        : 'Total Pemasukan';
  const centerAmount = activeCatObj ? activeCatObj.amount : totalAmount;
  const centerSub = activeCatObj
    ? `${activeCatObj.percentage.toFixed(1)}%`
    : `${getMonthName(selectedMonth, lang)} ${selectedYear}`;

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-hidden flex justify-center">
      {/* Ambient iOS Depth Glow */}
      <div className="fixed top-[-140px] left-1/2 -translate-x-1/2 w-[440px] h-[320px] bg-gradient-to-b from-sky-500/18 via-violet-600/12 to-transparent blur-[100px] pointer-events-none z-0 ios-ambient-float" />

      <main className="w-full max-w-md min-h-screen relative z-10 pb-36 font-sans">
        {/* === SECTION 1: STICKY LIQUID GLASS HEADER === */}
        <header className="sticky top-0 z-40 px-5 pt-10 pb-4 bg-[#050507]/72 backdrop-blur-2xl border-b border-white/[0.06]">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight text-white leading-tight">
                Analytics
              </h1>
              <p className="text-[11.5px] font-medium text-white/45 mt-0.5">
                {lang === 'en' ? 'Monthly financial overview' : 'Ringkasan keuangan bulanan'}
              </p>
            </div>

            {/* Month & Year Glass Picker */}
            <div className="relative">
              <button
                onClick={() => setIsMonthDropdownOpen(!isMonthDropdownOpen)}
                className="ios-press flex items-center gap-2 bg-white/[0.07] hover:bg-white/[0.12] px-3.5 py-2 rounded-full border border-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] text-[12.5px] font-medium text-white/90"
              >
                <svg className="w-3.5 h-3.5 text-[#3898FF]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="tabular-nums">
                  {getMonthName(selectedMonth, lang).slice(0, 3)} {selectedYear}
                </span>
                <svg
                  className={`w-3.5 h-3.5 text-white/50 transition-transform duration-300 ${
                    isMonthDropdownOpen ? 'rotate-180' : ''
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {isMonthDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsMonthDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-2.5 w-60 rounded-[26px] bg-[#1a1a20]/94 backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.75)] p-3 z-50 ios-modal-pop origin-top-right">
                    {/* Year Switcher */}
                    <div className="flex items-center justify-between px-2 pb-2.5 mb-2.5 border-b border-white/[0.08]">
                      <button
                        onClick={() => setSelectedYear((y) => y - 1)}
                        className="ios-press w-7 h-7 rounded-full bg-white/[0.07] hover:bg-white/[0.14] flex items-center justify-center text-white/80"
                        aria-label="Previous Year"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.3} d="M15 19l-7-7 7-7" />
                        </svg>
                      </button>
                      <span className="text-[13px] font-semibold text-white tabular-nums">
                        {selectedYear}
                      </span>
                      <button
                        onClick={() => setSelectedYear((y) => y + 1)}
                        className="ios-press w-7 h-7 rounded-full bg-white/[0.07] hover:bg-white/[0.14] flex items-center justify-center text-white/80"
                        aria-label="Next Year"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.3} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>

                    {/* 3x4 Month Grid ala iOS Calendar */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {[...Array(12)].map((_, i) => {
                        const isSelected = selectedMonth === i;
                        return (
                          <button
                            key={i}
                            onClick={() => {
                              setSelectedMonth(i);
                              setIsMonthDropdownOpen(false);
                            }}
                            className={`ios-press py-2 rounded-xl text-[12px] font-medium transition-all ${
                              isSelected
                                ? 'bg-[#0A84FF] text-white font-semibold shadow-[0_4px_14px_rgba(10,132,255,0.4)]'
                                : 'bg-white/[0.04] text-white/70 hover:bg-white/[0.1] hover:text-white'
                            }`}
                          >
                            {getMonthName(i, lang).slice(0, 3)}
                          </button>
                        );
                      })}
                    </div>

                    {(selectedMonth !== currentMonth || selectedYear !== currentYear) && (
                      <button
                        onClick={() => {
                          setSelectedMonth(currentMonth);
                          setSelectedYear(currentYear);
                          setIsMonthDropdownOpen(false);
                        }}
                        className="w-full mt-2.5 pt-2 border-t border-white/[0.08] text-[11.5px] font-semibold text-[#3898FF] hover:text-sky-300 transition"
                      >
                        {lang === 'en' ? 'Back to This Month' : 'Kembali ke Bulan Ini'}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <div className="px-5 pt-5 space-y-6">
          {/* === SECTION 2: WALLET & MONTHLY CASHFLOW GLASS CARD === */}
          <section className="ios-reveal ios-delay-1">
            <div className="relative rounded-[28px] bg-gradient-to-br from-[#1b1c23]/92 via-[#14151b]/90 to-[#101116]/92 backdrop-blur-2xl border border-white/[0.13] shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_20px_50px_rgba(0,0,0,0.48)] overflow-hidden">
              <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent" />

              {/* Top Wallet Strip */}
              <div className="px-5 py-3.5 bg-white/[0.03] border-b border-white/[0.07] flex justify-between items-center">
                <span className="text-[12px] text-white/50 font-medium">
                  {lang === 'en' ? 'Active Wallet Balance' : 'Total Saldo Dompet'}
                </span>
                <span className="text-[14px] font-semibold text-white tabular-nums">
                  {formatRupiah(currentTotalBalance)}
                </span>
              </div>

              <div className="p-5 space-y-4">
                {/* Income vs Expense */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[20px] bg-white/[0.04] border border-white/[0.06] p-3.5">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                      <span className="text-[10.5px] font-semibold text-white/50 uppercase tracking-wider">
                        {lang === 'en' ? 'Income' : 'Masuk'}
                      </span>
                    </div>
                    <p className="text-[15px] font-bold text-emerald-400 tabular-nums truncate">
                      +{formatRupiah(monthlyIncome)}
                    </p>
                  </div>

                  <div className="rounded-[20px] bg-white/[0.04] border border-white/[0.06] p-3.5">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185]" />
                      <span className="text-[10.5px] font-semibold text-white/50 uppercase tracking-wider">
                        {lang === 'en' ? 'Expense' : 'Keluar'}
                      </span>
                    </div>
                    <p className="text-[15px] font-bold text-rose-400 tabular-nums truncate">
                      -{formatRupiah(monthlyExpense)}
                    </p>
                  </div>
                </div>

                {/* Ratio Bar */}
                <div className="w-full h-1.5 rounded-full bg-rose-500/35 overflow-hidden flex">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-700 ease-out rounded-full"
                    style={{ width: `${incomeRatio}%` }}
                  />
                </div>

                {/* Net Monthly Cashflow */}
                <div className="flex justify-between items-center pt-1">
                  <div>
                    <span className="text-[12px] font-semibold text-white/75 block">
                      {lang === 'en' ? 'Monthly Cashflow' : 'Arus Kas Bulanan'}
                    </span>
                    {cashflowNet < 0 && (
                      <span className="text-[10.5px] text-white/40 block mt-0.5">
                        {lang === 'en'
                          ? 'Deficit covered by remaining balance'
                          : 'Defisit ditutupi oleh sisa saldo'}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[18px] font-bold tabular-nums tracking-tight ${
                      cashflowNet >= 0 ? 'text-[#3898FF]' : 'text-rose-400'
                    }`}
                  >
                    {cashflowNet > 0 ? '+' : ''}
                    {formatRupiah(cashflowNet)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* === SECTION 3: iOS SLIDING SEGMENTED CONTROL === */}
          <section className="ios-reveal ios-delay-2">
            <div className="relative rounded-full bg-[#15161b]/85 backdrop-blur-xl p-1 border border-white/[0.1] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]">
              {/* Sliding Glass Pill */}
              <div
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-white/[0.14] border border-white/[0.18] shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_4px_14px_rgba(0,0,0,0.3)] transition-transform duration-[380ms] ease-[cubic-bezier(0.34,1.36,0.64,1)]"
                style={{
                  transform: `translateX(${activeTab === 'spending' ? '0%' : '100%'})`,
                }}
              />

              <div className="relative z-10 grid grid-cols-2">
                <button
                  onClick={() => setActiveTab('spending')}
                  className={`py-2.5 text-[13.5px] font-semibold rounded-full transition-colors duration-200 ${
                    activeTab === 'spending' ? 'text-white' : 'text-white/45 hover:text-white/75'
                  }`}
                >
                  {lang === 'en' ? 'Spending' : 'Pengeluaran'}
                </button>
                <button
                  onClick={() => setActiveTab('income')}
                  className={`py-2.5 text-[13.5px] font-semibold rounded-full transition-colors duration-200 ${
                    activeTab === 'income' ? 'text-white' : 'text-white/45 hover:text-white/75'
                  }`}
                >
                  {lang === 'en' ? 'Income' : 'Pemasukan'}
                </button>
              </div>
            </div>
          </section>

          {/* === SECTION 4: INTERACTIVE SVG DONUT CHART & BREAKDOWN === */}
          <section className="ios-reveal ios-delay-3 rounded-[28px] bg-[#15161b]/82 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_18px_40px_rgba(0,0,0,0.42)] p-6">
            <div className="flex flex-col items-center">
              {/* Interactive Ring */}
              <div
                className="relative w-56 h-56 flex items-center justify-center cursor-pointer"
                onClick={() => setSelectedCategory(null)}
              >
                <svg className="w-full h-full -rotate-90" viewBox="0 0 216 216">
                  {/* Track */}
                  <circle
                    cx="108"
                    cy="108"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth="22"
                  />

                  {categoryData.map((cat) => {
                    const segLength = (cat.percentage / 100) * circumference;
                    const gap = categoryData.length > 1 ? 5 : 0;
                    const dashLength = Math.max(segLength - gap, 2);
                    const dashOffset = -((cumulativePercent / 100) * circumference);
                    cumulativePercent += cat.percentage;

                    const isDimmed =
                      selectedCategory !== null && selectedCategory !== cat.name;
                    const isFocused = selectedCategory === cat.name;

                    return (
                      <circle
                        key={cat.name}
                        cx="108"
                        cy="108"
                        r={radius}
                        fill="none"
                        stroke={cat.color}
                        strokeWidth={isFocused ? '26' : '22'}
                        strokeLinecap="round"
                        strokeDasharray={`${dashLength} ${circumference}`}
                        strokeDashoffset={dashOffset}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCategory((prev) =>
                            prev === cat.name ? null : cat.name
                          );
                        }}
                        className="transition-all duration-500 ease-out cursor-pointer"
                        style={{
                          opacity: isDimmed ? 0.25 : 1,
                          filter: isFocused
                            ? `drop-shadow(0 0 10px ${cat.color}88)`
                            : 'none',
                        }}
                      />
                    );
                  })}
                </svg>

                {/* Center Summary */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                  <span className="text-[11px] font-medium text-white/45 truncate max-w-[140px]">
                    {centerLabel}
                  </span>
                  <span className="text-[19px] font-bold text-white tabular-nums tracking-tight mt-0.5">
                    {formatRupiah(centerAmount)}
                  </span>
                  <span
                    className="text-[11px] font-semibold mt-1 px-2.5 py-0.5 rounded-full bg-white/[0.07] text-white/70 tabular-nums"
                    style={
                      activeCatObj
                        ? { color: activeCatObj.color }
                        : undefined
                    }
                  >
                    {centerSub}
                  </span>
                </div>
              </div>

              {/* Category Breakdown List */}
              {categoryData.length === 0 ? (
                <p className="text-[12.5px] text-white/40 mt-5 text-center">
                  {lang === 'en'
                    ? 'No transactions in this period'
                    : 'Belum ada transaksi di bulan ini'}
                </p>
              ) : (
                <div className="w-full mt-6 space-y-2">
                  {categoryData.map((cat) => {
                    const isSelected = selectedCategory === cat.name;
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() =>
                          setSelectedCategory((prev) =>
                            prev === cat.name ? null : cat.name
                          )
                        }
                        className={`ios-press w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[16px] border transition-all text-left ${
                          isSelected
                            ? 'bg-white/[0.1] border-white/20'
                            : 'bg-white/[0.03] border-white/[0.05] hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: cat.color,
                              boxShadow: `0 0 8px ${cat.color}88`,
                            }}
                          />
                          <span className="text-[13px] font-medium text-white/90 truncate">
                            {cat.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-[12.5px] font-semibold text-white tabular-nums">
                            {formatRupiah(cat.amount)}
                          </span>
                          <span className="text-[11px] font-semibold text-white/45 w-10 text-right tabular-nums">
                            {cat.percentage.toFixed(0)}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* === SECTION 5: RECENT TRANSACTIONS (iOS INSET GROUPED LIST) === */}
          <section className="ios-reveal ios-delay-4">
            <div className="flex items-center justify-between px-1 mb-3.5">
              <h3 className="text-[15.5px] font-semibold tracking-tight text-white">
                {lang === 'en' ? 'Transactions' : 'Transaksi'}{' '}
                <span className="text-white/40 font-normal">
                  · {getMonthName(selectedMonth, lang)}
                </span>
              </h3>
              <Link
                href="/history"
                className="text-[12.5px] font-medium text-[#3898FF] hover:text-sky-300 transition"
              >
                {lang === 'en' ? 'See All' : 'Lihat Semua'}
              </Link>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="rounded-[26px] bg-[#15161b]/70 backdrop-blur-xl border border-white/[0.08] py-10 px-6 text-center text-[13px] text-white/45">
                {lang === 'en'
                  ? `No transactions recorded in ${getMonthName(selectedMonth, lang)}.`
                  : `Tidak ada transaksi tercatat pada bulan ${getMonthName(selectedMonth, lang)}.`}
              </div>
            ) : (
              <div className="rounded-[28px] bg-[#15161b]/82 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_40px_rgba(0,0,0,0.4)] divide-y divide-white/[0.06] overflow-hidden">
                {filteredTransactions.slice(0, 5).map((tx) => {
                  let displayName =
                    tx.investmentPlatform ||
                    tx.salarySource ||
                    tx.bonusSource ||
                    tx.savingsGoal ||
                    tx.allowanceType ||
                    tx.note ||
                    tx.category;
                  if (tx.isPencairan) {
                    displayName =
                      lang === 'en'
                        ? `Withdrew from ${displayName}`
                        : `Cairkan dari ${displayName}`;
                  }

                  return (
                    <div
                      key={tx.id}
                      className="flex justify-between items-center px-4 py-3.5 hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 pr-3">
                        <div
                          className={`w-10 h-10 rounded-[14px] border flex items-center justify-center shrink-0 ${
                            tx.logicalType === 'income'
                              ? 'bg-emerald-500/12 border-emerald-400/20 text-emerald-300'
                              : 'bg-white/[0.06] border-white/[0.09] text-white/80'
                          }`}
                        >
                          {getIcon(tx.category, tx.logicalType)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-[14px] text-white capitalize truncate">
                            {displayName}
                          </p>
                          <p className="text-[11px] text-white/45 truncate mt-0.5">
                            {tx.category} ·{' '}
                            {new Date(tx.date).toLocaleDateString(
                              lang === 'en' ? 'en-US' : 'id-ID',
                              { day: 'numeric', month: 'short' }
                            )}
                          </p>
                        </div>
                      </div>

                      <p
                        className={`font-semibold text-[14px] tabular-nums shrink-0 ${
                          tx.logicalType === 'income'
                            ? 'text-emerald-400'
                            : 'text-white/95'
                        }`}
                      >
                        {tx.logicalType === 'income' ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <Navbar activeMenu="analytics" />
      </main>
    </div>
  );
}