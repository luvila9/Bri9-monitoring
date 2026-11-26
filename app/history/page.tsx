// @ts-nocheck
"use client";
import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '@/components/Navbar';
import { db, auth } from '@/lib/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useLanguage } from '@/context/LanguageContext';

export default function History() {
  const { lang = 'id' } = useLanguage?.() || { lang: 'id' };

  const [transactions, setTransactions] = useState<any[]>([]);
  const [userUid, setUserUid] = useState<string | null>(null);
  const [totalBalance, setTotalBalance] = useState(0);

  // STATE PENCARIAN
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const generateMonths = (currentLang: string) => {
    const result = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      let label = "";
      if (i === 0) label = currentLang === 'en' ? "This Month" : "Bulan Ini";
      else if (i === 1) label = currentLang === 'en' ? "Last Month" : "Bulan Lalu";
      else
        label = d.toLocaleDateString(currentLang === 'en' ? 'en-US' : 'id-ID', {
          month: 'short',
          year: 'numeric',
        });
      result.push({ key, label, year: d.getFullYear(), month: d.getMonth() });
    }
    return result;
  };

  const availableMonths = useMemo(() => generateMonths(lang), [lang]);
  const [activeMonthKey, setActiveMonthKey] = useState<string>('');

  useEffect(() => {
    if (availableMonths.length > 0 && !activeMonthKey) {
      setActiveMonthKey(availableMonths[availableMonths.length - 1].key);
    }
  }, [availableMonths, activeMonthKey]);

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
      const txList: any[] = [];
      let currentBalance = 0;

      snapshot.forEach((docItem) => {
        const data = docItem.data();
        txList.push({ id: docItem.id, ...data });

        const amt = Number(data.amount) || 0;
        if (
          data.category === 'Savings' ||
          data.category === 'Investment' ||
          data.category === 'Bonus'
        ) {
          if (data.type === 'expense') currentBalance += amt;
        } else {
          if (data.type === 'income') currentBalance += amt;
          else if (data.type === 'expense') currentBalance -= amt;
        }
      });

      txList.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      setTransactions(txList);
      setTotalBalance(currentBalance);
    });
    return () => unsubTx();
  }, [userUid]);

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

  const { groupedData, summary, totalCount } = useMemo(() => {
    const selectedMonthObj = availableMonths.find((m) => m.key === activeMonthKey);
    if (!selectedMonthObj)
      return { groupedData: {}, summary: { income: 0, expense: 0 }, totalCount: 0 };

    const filtered = transactions.filter((tx) => {
      const d = new Date(tx.date);
      const isMatchMonth =
        d.getMonth() === selectedMonthObj.month &&
        d.getFullYear() === selectedMonthObj.year;

      let isMatchSearch = true;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        isMatchSearch =
          (tx.note && tx.note.toLowerCase().includes(q)) ||
          (tx.category && tx.category.toLowerCase().includes(q)) ||
          (tx.senderName && tx.senderName.toLowerCase().includes(q)) ||
          (tx.receiverName && tx.receiverName.toLowerCase().includes(q));
      }

      return isMatchMonth && isMatchSearch;
    });

    const groups: Record<string, { dateObj: Date; total: number; txs: any[] }> = {};
    let totalIncome = 0;
    let totalExpense = 0;

    filtered.forEach((tx) => {
      const d = new Date(tx.date);
      const dateStr = d.toISOString().split('T')[0];
      const amt = Number(tx.amount) || 0;

      if (!groups[dateStr]) {
        groups[dateStr] = { dateObj: d, total: 0, txs: [] };
      }

      let logicalType = tx.type;
      if (
        tx.type === 'expense' &&
        (tx.category === 'Savings' ||
          tx.category === 'Investment' ||
          tx.category === 'Bonus')
      ) {
        logicalType = 'income';
      }

      groups[dateStr].txs.push({ ...tx, logicalType });

      if (logicalType === 'income') {
        groups[dateStr].total += amt;
        totalIncome += amt;
      } else {
        groups[dateStr].total -= amt;
        totalExpense += amt;
      }
    });

    return {
      groupedData: groups,
      summary: { income: totalIncome, expense: totalExpense },
      totalCount: filtered.length,
    };
  }, [transactions, activeMonthKey, availableMonths, searchQuery]);

  const sortedDateKeys = Object.keys(groupedData).sort(
    (a, b) => new Date(b).getTime() - new Date(a).getTime()
  );

  const totalFlow = summary.income + summary.expense;
  const incomeRatio = totalFlow > 0 ? (summary.income / totalFlow) * 100 : 50;

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-clip flex justify-center">
      {/* Ambient iOS Depth Glow */}
      <div className="fixed top-[-140px] left-1/2 -translate-x-1/2 w-[440px] h-[320px] bg-gradient-to-b from-sky-500/18 via-blue-600/10 to-transparent blur-[100px] pointer-events-none z-0 ios-ambient-float" />

      <main className="w-full max-w-md min-h-screen relative z-10 pb-36 font-sans">
        {/* === SECTION 1: STICKY LIQUID GLASS HEADER === */}
        <header className="sticky top-0 z-40 px-5 pt-10 pb-4 bg-[#050507]/72 backdrop-blur-2xl border-b border-white/[0.06]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight text-white leading-tight">
                {lang === 'en' ? 'Transactions' : 'Riwayat Transaksi'}
              </h1>
              <p className="text-[11.5px] font-medium text-white/45 mt-0.5 tabular-nums">
                {totalCount} {lang === 'en' ? 'records found' : 'transaksi tercatat'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsSearchOpen((prev) => {
                  if (prev) setSearchQuery('');
                  return !prev;
                });
              }}
              aria-label="Toggle Search"
              className={`ios-press w-10 h-10 rounded-full border shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] flex items-center justify-center transition-all ${
                isSearchOpen
                  ? 'bg-[#0A84FF] border-sky-300/40 text-white'
                  : 'bg-white/[0.07] hover:bg-white/[0.12] border-white/[0.12] text-white/85'
              }`}
            >
              {isSearchOpen ? (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.3} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              )}
            </button>
          </div>

          {/* Expandable iOS Search Pill */}
          {isSearchOpen && (
            <div className="mt-3.5 ios-fade-in">
              <div className="flex items-center gap-2.5 bg-white/[0.07] focus-within:bg-white/[0.1] px-4 py-2.5 rounded-full border border-white/[0.12] focus-within:border-[#0A84FF]/60 transition-all">
                <svg className="w-4 h-4 text-white/40 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  autoFocus
                  placeholder={
                    lang === 'en'
                      ? "Search name, bank, or category..."
                      : "Cari nama, bank, atau kategori..."
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-transparent border-none outline-none text-[13.5px] text-white w-full placeholder:text-white/35"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="w-5 h-5 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white/80 text-[10px]"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          )}
        </header>

        <div className="pt-5 space-y-5">
          {/* === SECTION 2: WALLET & MONTHLY SUMMARY GLASS CARD === */}
          <section className="px-5 ios-reveal ios-delay-1">
            <div className="relative rounded-[28px] bg-gradient-to-br from-[#1b1c23]/92 via-[#14151b]/90 to-[#101116]/92 backdrop-blur-2xl border border-white/[0.13] shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_20px_50px_rgba(0,0,0,0.48)] p-5 overflow-hidden">
              <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent" />

              <div className="flex items-center gap-3.5 pb-4 mb-4 border-b border-white/[0.08]">
                <div className="w-11 h-11 rounded-[15px] bg-[#0A84FF]/18 border border-sky-400/25 flex items-center justify-center shrink-0 text-sky-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-[11.5px] text-white/50 font-medium">
                    {lang === 'en' ? 'Total Active Balance' : 'Total Saldo Dompet'}
                  </p>
                  <p
                    className={`text-[22px] font-bold tracking-tight tabular-nums leading-tight mt-0.5 ${
                      totalBalance >= 0 ? 'text-white' : 'text-rose-400'
                    }`}
                  >
                    {formatRupiah(totalBalance)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3.5">
                <div className="rounded-[18px] bg-white/[0.04] border border-white/[0.06] px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                    <span className="text-[10px] text-white/45 font-semibold uppercase tracking-wider">
                      {lang === 'en' ? 'Income' : 'Masuk'}
                    </span>
                  </div>
                  <p className="text-[14px] font-bold text-emerald-400 tabular-nums truncate">
                    +{formatRupiah(summary.income)}
                  </p>
                </div>

                <div className="rounded-[18px] bg-white/[0.04] border border-white/[0.06] px-3.5 py-2.5">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185]" />
                    <span className="text-[10px] text-white/45 font-semibold uppercase tracking-wider">
                      {lang === 'en' ? 'Expense' : 'Keluar'}
                    </span>
                  </div>
                  <p className="text-[14px] font-bold text-rose-400 tabular-nums truncate">
                    -{formatRupiah(summary.expense)}
                  </p>
                </div>
              </div>

              {/* Ratio Bar */}
              <div className="w-full h-1.5 rounded-full bg-rose-500/35 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-700 ease-out"
                  style={{ width: `${incomeRatio}%` }}
                />
              </div>
            </div>
          </section>

          {/* === SECTION 3: HORIZONTAL iOS MONTH PILLS === */}
          <section className="ios-reveal ios-delay-2">
            <div className="flex gap-2 overflow-x-auto hide-scrollbar px-5 pb-1">
              {availableMonths.map((m) => {
                const isActive = activeMonthKey === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => {
                      setActiveMonthKey(m.key);
                      setSearchQuery('');
                    }}
                    className={`ios-press px-4 py-2 rounded-full text-[12.5px] font-semibold whitespace-nowrap border transition-all ${
                      isActive
                        ? 'bg-[#0A84FF] border-sky-300/40 text-white shadow-[0_6px_18px_rgba(10,132,255,0.38)]'
                        : 'bg-[#15161b]/80 border-white/[0.09] text-white/55 hover:text-white/85 hover:bg-white/[0.08]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* === SECTION 4: TRANSACTION LIST GROUPED BY DAY === */}
          <section className="px-5 space-y-4 ios-reveal ios-delay-3">
            {sortedDateKeys.length === 0 ? (
              <div className="rounded-[28px] bg-[#15161b]/70 backdrop-blur-xl border border-white/[0.08] py-14 px-6 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.08] flex items-center justify-center mb-3 text-white/35">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <p className="text-[13.5px] font-medium text-white/55">
                  {lang === 'en'
                    ? 'No transactions recorded.'
                    : 'Tidak ada transaksi tercatat.'}
                </p>
              </div>
            ) : (
              sortedDateKeys.map((dateKey) => {
                const group = groupedData[dateKey];
                const dateObj = group.dateObj;
                const isToday =
                  new Date().toDateString() === dateObj.toDateString();

                const dayName = isToday
                  ? lang === 'en'
                    ? 'Today'
                    : 'Hari Ini'
                  : dateObj.toLocaleDateString(
                      lang === 'en' ? 'en-US' : 'id-ID',
                      { weekday: 'long' }
                    );
                const dayNumber = dateObj.toLocaleDateString(
                  lang === 'en' ? 'en-US' : 'id-ID',
                  { day: '2-digit' }
                );
                const monthYear = dateObj.toLocaleDateString(
                  lang === 'en' ? 'en-US' : 'id-ID',
                  { month: 'short', year: 'numeric' }
                );

                return (
                  <div
                    key={dateKey}
                    className="rounded-[28px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_40px_rgba(0,0,0,0.42)] overflow-hidden"
                  >
                    {/* DAY HEADER */}
                    <div className="px-4 py-3.5 bg-white/[0.025] border-b border-white/[0.07] flex justify-between items-center gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-[13px] bg-white/[0.07] border border-white/[0.1] flex items-center justify-center shrink-0">
                          <span className="text-[17px] font-bold text-white tabular-nums leading-none">
                            {dayNumber}
                          </span>
                        </div>
                        <div>
                          <span className="text-[13.5px] font-semibold text-white block leading-tight">
                            {dayName}
                          </span>
                          <span className="text-[11px] font-medium text-white/40 block mt-0.5">
                            {monthYear}
                          </span>
                        </div>
                      </div>

                      <p
                        className={`font-semibold text-[13.5px] tabular-nums tracking-tight shrink-0 ${
                          group.total >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {group.total > 0 ? '+' : ''}
                        {formatRupiah(group.total)}
                      </p>
                    </div>

                    {/* TRANSACTIONS LIST */}
                    <div className="divide-y divide-white/[0.06]">
                      {group.txs.map((tx) => {
                        const txDateObj = new Date(tx.date);
                        const timeStr = txDateObj.toLocaleTimeString(
                          lang === 'en' ? 'en-US' : 'id-ID',
                          { hour: '2-digit', minute: '2-digit' }
                        );

                        let titleText = tx.note;
                        if (!titleText) {
                          if (tx.logicalType === 'income' && tx.senderName)
                            titleText = `${
                              lang === 'en' ? 'Income from' : 'Dana Masuk dari'
                            } ${tx.senderName}`;
                          else if (
                            tx.logicalType === 'expense' &&
                            tx.receiverName
                          )
                            titleText = `${
                              lang === 'en' ? 'Payment to' : 'Pembayaran ke'
                            } ${tx.receiverName}`;
                          else if (tx.category === 'Mutasi')
                            titleText =
                              lang === 'en'
                                ? 'Balance Mutation'
                                : 'Mutasi Saldo';
                          else
                            titleText =
                              tx.logicalType === 'income'
                                ? lang === 'en'
                                  ? 'Income'
                                  : 'Dana Masuk'
                                : lang === 'en'
                                  ? 'Expense'
                                  : 'Pengeluaran';
                        }

                        if (tx.type === 'expense' && tx.logicalType === 'income') {
                          titleText =
                            tx.note ||
                            (lang === 'en'
                              ? 'Savings Withdrawal'
                              : 'Pencairan Tabungan');
                        }

                        let subText =
                          tx.paymentMethod === 'Cash'
                            ? 'Cash'
                            : lang === 'en'
                              ? 'Digital'
                              : 'Saldo';
                        if (tx.senderName && tx.note)
                          subText = `${lang === 'en' ? 'From' : 'Dari'}: ${tx.senderName} · ${subText}`;
                        else if (tx.receiverName && tx.note)
                          subText = `${lang === 'en' ? 'To' : 'Ke'}: ${tx.receiverName} · ${subText}`;
                        else subText = `${tx.category} · ${subText}`;

                        if (tx.investmentPlatform)
                          subText += ` (${tx.investmentPlatform})`;

                        const isIncome = tx.logicalType === 'income';

                        return (
                          <div
                            key={tx.id}
                            className="flex justify-between items-center gap-3 px-4 py-3.5 hover:bg-white/[0.03] transition-colors"
                          >
                            <div className="flex items-center gap-3.5 flex-1 min-w-0">
                              {/* Squircle Icon + Micro Badge */}
                              <div className="relative shrink-0">
                                <div
                                  className={`w-10 h-10 rounded-[14px] border flex items-center justify-center ${
                                    isIncome
                                      ? 'bg-emerald-500/12 border-emerald-400/25 text-emerald-300'
                                      : 'bg-white/[0.06] border-white/[0.09] text-white/80'
                                  }`}
                                >
                                  {getIcon(tx.category, tx.logicalType)}
                                </div>
                                <span
                                  className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-[#15161b] ${
                                    isIncome ? 'bg-emerald-400' : 'bg-rose-400'
                                  }`}
                                >
                                  <svg
                                    className="w-2.5 h-2.5 text-[#050507]"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="3.5"
                                    viewBox="0 0 24 24"
                                  >
                                    {isIncome ? (
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                                    ) : (
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
                                    )}
                                  </svg>
                                </span>
                              </div>

                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-[14px] text-white capitalize truncate leading-snug">
                                  {titleText}
                                </p>
                                <p className="text-[11px] text-white/45 truncate mt-0.5">
                                  {subText}
                                </p>
                              </div>
                            </div>

                            <div className="shrink-0 text-right">
                              <p
                                className={`font-semibold text-[14px] tabular-nums whitespace-nowrap ${
                                  isIncome ? 'text-emerald-400' : 'text-white/95'
                                }`}
                              >
                                {isIncome ? '+' : '-'}
                                {formatRupiah(tx.amount)}
                              </p>
                              <p className="text-[10px] text-white/35 mt-0.5 tabular-nums">
                                {timeStr}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>

        <Navbar activeMenu="history" />
      </main>
    </div>
  );
}