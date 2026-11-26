// @ts-nocheck
"use client";
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { db, auth } from '@/lib/firebase';
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  addDoc,
  serverTimestamp,
  deleteDoc,
  updateDoc,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Camera } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import AiReminder from '@/components/AiReminder';
import { useLanguage } from '@/context/LanguageContext';

interface VehicleStats {
  kml: string;
  highestOdo: number;
  remainingOil: number;
  hasOilData: boolean;
}

const expenseCategories = [
  "Food & Drink",
  "Vehicle Maintenance",
  "Fuel",
  "Shopping",
  "Bills",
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

export default function Dashboard() {
  const router = useRouter();
  const { lang = 'id' } = useLanguage?.() || { lang: 'id' };

  const [userUid, setUserUid] = useState<string | null>(null);
  const [userName, setUserName] = useState('User');
  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<any[]>([]);

  const [balance, setBalance] = useState(0);
  const [cashBalance, setCashBalance] = useState(0);
  const [transferBalance, setTransferBalance] = useState(0);

  const [investmentBalance, setInvestmentBalance] = useState(0);
  const [bonusBalance, setBonusBalance] = useState(0);
  const [savingsBalance, setSavingsBalance] = useState(0);

  const [showChallengeModal, setShowChallengeModal] = useState(false);
  const [challengeTargetInput, setChallengeTargetInput] = useState('');
  const [dailyChallenge, setDailyChallenge] = useState<{
    target: number;
    date: string;
  } | null>(null);
  const [todaySavings, setTodaySavings] = useState(0);

  const [vehicles, setVehicles] = useState<any[]>([]);
  const [allVehicleStats, setAllVehicleStats] = useState<
    Record<string, VehicleStats>
  >({});

  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const bankAccountsRef = useRef<any[]>([]);

  const [showAddBankModal, setShowAddBankModal] = useState(false);
  const [newBank, setNewBank] = useState({
    bankName: '',
    accountNumber: '',
    accountName: '',
  });
  const [isSavingBank, setIsSavingBank] = useState(false);

  const [activeBankCard, setActiveBankCard] = useState(0);
  const [activeFinanceCard, setActiveFinanceCard] = useState(0);
  const [activeVehicleCard, setActiveVehicleCard] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);

  const [aiAdvice, setAiAdvice] = useState<string>(
    lang === 'en'
      ? "Analyzing your financial data..."
      : "Sedang menganalisis data keuanganmu..."
  );
  const [savingsGoalsList, setSavingsGoalsList] = useState<
    Record<string, { current: number; target: number }>
  >({});
  const [activeSavingsIndex, setActiveSavingsIndex] = useState(0);

  const [currentMonthStats, setCurrentMonthStats] = useState({
    expense: 0,
    income: 0,
    fuel: 0,
    food: 0,
    bal: 0,
  });
  const [hud, setHud] = useState<{
    message: string;
    type: 'success' | 'error' | 'loading';
  } | null>(null);
  const [deleteTargetTxId, setDeleteTargetTxId] = useState<string | null>(null);

  const [autoProcessModal, setAutoProcessModal] = useState<{
    isOpen: boolean;
    bankName: string;
  } | null>(null);
  const [inlineTx, setInlineTx] = useState<{
    type: 'expense' | 'income' | 'mutasi';
    amount: string;
    note: string;
    senderReceiverName: string;
    detectedBank: string;
    mutasiDirection?: 'bank_to_cash' | 'cash_to_bank';
  } | null>(null);
  const [inlineCategory, setInlineCategory] = useState('');
  const [isInlineDropdownOpen, setIsInlineDropdownOpen] = useState(false);
  const [isInlineSaving, setIsInlineSaving] = useState(false);
  const [isInlineTypeOpen, setIsInlineTypeOpen] = useState(false);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingPaymentBank, setPendingPaymentBank] = useState<string | null>(
    null
  );

  // === RUMUS SHORTCUT BANK (MEMAKAI INTENT RESMI ANDROID NATIVE) ===
  const paymentOptions = [
    { name: 'BCA Mobile', scheme: 'intent://#Intent;package=com.bca;end;', icon: '🏦', accent: 'from-blue-500/25 to-blue-700/15 border-blue-400/20' },
    { name: 'blu BCA', scheme: 'intent://#Intent;package=com.bcadigital.blu;end;', icon: '💎', accent: 'from-cyan-400/25 to-sky-600/15 border-cyan-400/20' },
    { name: 'Livin Mandiri', scheme: 'intent://#Intent;package=id.bmri.livin;end;', icon: '🟡', accent: 'from-amber-400/25 to-yellow-600/15 border-amber-400/20' },
    { name: 'GoPay', scheme: 'intent://#Intent;package=com.gojek.app;end;', icon: '🟢', accent: 'from-emerald-500/25 to-green-700/15 border-emerald-400/20' },
    { name: 'ShopeePay', scheme: 'intent://#Intent;package=com.shopee.id;end;', icon: '🟠', accent: 'from-orange-500/25 to-red-600/15 border-orange-400/20' },
    { name: 'DANA', scheme: 'intent://#Intent;package=id.dana;end;', icon: '🔵', accent: 'from-sky-500/25 to-blue-600/15 border-sky-400/20' },
    { name: 'OVO', scheme: 'intent://#Intent;package=ovo.id;end;', icon: '🟣', accent: 'from-violet-500/25 to-purple-700/15 border-violet-400/20' },
    { name: 'SeaBank', scheme: 'intent://#Intent;package=com.bke.seabank;end;', icon: '🌊', accent: 'from-orange-400/25 to-amber-600/15 border-orange-400/20' },
    { name: 'BRImo', scheme: 'intent://#Intent;package=id.co.bri.brimo;end;', icon: '🔵', accent: 'from-blue-600/25 to-indigo-700/15 border-blue-400/20' },
  ];

  const handleOpenBankApp = (bankName: string, scheme: string) => {
    setPendingPaymentBank(bankName);
    setShowPaymentModal(false);

    if (typeof window !== 'undefined') {
      const link = document.createElement('a');
      link.href = scheme;
      link.target = '_system';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const showHudMessage = (
    message: string,
    type: 'success' | 'error' | 'loading' = 'success'
  ) => {
    setHud({ message, type });
    if (type !== 'loading') setTimeout(() => setHud(null), 2600);
  };

  const handleConfirmDeleteTransaction = async () => {
    if (!deleteTargetTxId) return;
    try {
      await deleteDoc(doc(db, "transactions", deleteTargetTxId));
      showHudMessage(
        lang === 'en' ? "Transaction deleted" : "Transaksi berhasil dihapus",
        "success"
      );
    } catch (error: any) {
      showHudMessage(
        lang === 'en' ? "Failed to delete" : "Gagal menghapus transaksi",
        "error"
      );
    } finally {
      setDeleteTargetTxId(null);
    }
  };

  const setupDailyNotifications = async () => {
    try {
      const permStatus = await LocalNotifications.requestPermissions();
      if (permStatus.display === 'granted') {
        await LocalNotifications.cancel({
          notifications: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }],
        });
        await LocalNotifications.schedule({
          notifications: [
            {
              id: 1,
              title: lang === 'en' ? "Good Morning! 🌅" : "Selamat Pagi! 🌅",
              body:
                lang === 'en'
                  ? "Let's plan your expenses today to keep your wallet safe!"
                  : "Yuk rencanakan pengeluaranmu hari ini agar dompet tetap aman!",
              schedule: { on: { hour: 6, minute: 0 } },
            },
            {
              id: 2,
              title: lang === 'en' ? "Lunch Time! 🍽️" : "Waktunya Makan Siang! 🍽️",
              body:
                lang === 'en'
                  ? "Don't forget to record your lunch expenses!"
                  : "Jangan lupa catat pengeluaran makanmu ya!",
              schedule: { on: { hour: 12, minute: 0 } },
            },
            {
              id: 3,
              title: lang === 'en' ? "Afternoon Chill ☕" : "Sore Santai ☕",
              body:
                lang === 'en'
                  ? "Having a snack? Record it so you don't lose track!"
                  : "Lagi jajan sore? Yuk catat pengeluaran recehmu agar tak bocor halus!",
              schedule: { on: { hour: 16, minute: 30 } },
            },
            {
              id: 4,
              title: lang === 'en' ? "Daily Recap 🌙" : "Rekap Keuangan Harian 🌙",
              body:
                lang === 'en'
                  ? "Time to rest! Ensure all transactions today are recorded."
                  : "Waktunya istirahat! Pastikan semua transaksimu hari ini sudah tercatat.",
              schedule: { on: { hour: 20, minute: 0 } },
            },
          ],
        });
      }
    } catch (error: any) {
      console.log("Notifikasi lokal aman di browser.");
    }
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user: any) => {
      if (!user) router.push('/login');
      else {
        setUserUid(user.uid);
        const savedName =
          localStorage.getItem('bri9_username') ||
          user.email?.split('@')[0] ||
          'User';
        setUserName(savedName);
        setNewBank((prev) => ({ ...prev, accountName: savedName }));
        setProfilePic(localStorage.getItem('bri9_profile_pic'));
        if (localStorage.getItem('bri9_notif') !== 'false')
          setupDailyNotifications();
        try {
          await Geolocation.requestPermissions();
          await Camera.requestPermissions();
        } catch (error: any) {}
      }
    });
    return () => unsubAuth();
  }, [router, lang]);

  useEffect(() => {
    if (!userUid) return;

    const unsubUser = onSnapshot(doc(db, "users", userUid), (docSnap: any) => {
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

        if (data.dailyChallenge) {
          const todayString = new Date().toDateString();
          if (data.dailyChallenge.date === todayString) {
            setDailyChallenge(data.dailyChallenge);
          } else {
            setDailyChallenge(null);
          }
        }
      }
    });

    const qTx = query(
      collection(db, "transactions"),
      where("userId", "==", userUid)
    );
    const unsubTx = onSnapshot(qTx, (snapshot: any) => {
      let totBal = 0,
        totInv = 0,
        totBonus = 0,
        totSav = 0,
        totCash = 0,
        totTransfer = 0;
      let fuelExpense = 0,
        foodExpense = 0,
        totalExpense = 0,
        totalIncome = 0;
      let currentDaySavings = 0;

      const txList: any[] = [];
      const goalsTemp: Record<string, { current: number; target: number }> = {};
      const currentMonth = new Date().getMonth();
      const todayString = new Date().toDateString();

      snapshot.forEach((docItem: any) => {
        const data = docItem.data();
        txList.push({ id: docItem.id, ...data });
        const isCurrentMonth = new Date(data.date).getMonth() === currentMonth;

        if (data.category === 'Savings' && data.type === 'income') {
          if (new Date(data.date).toDateString() === todayString) {
            currentDaySavings += data.amount;
          }
        }

        if (data.category === 'Savings') {
          totSav += data.type === 'income' ? data.amount : -data.amount;
          if (data.savingsGoal) {
            if (!goalsTemp[data.savingsGoal])
              goalsTemp[data.savingsGoal] = {
                current: 0,
                target: data.savingsTarget || 5000000,
              };
            goalsTemp[data.savingsGoal].current +=
              data.type === 'income' ? data.amount : -data.amount;
            if (
              data.savingsTarget &&
              data.savingsTarget > goalsTemp[data.savingsGoal].target
            )
              goalsTemp[data.savingsGoal].target = data.savingsTarget;
          }
        } else if (data.category === 'Investment')
          totInv += data.type === 'income' ? data.amount : -data.amount;
        else if (data.category === 'Bonus')
          totBonus += data.type === 'income' ? data.amount : -data.amount;
        else {
          const amt = data.amount;
          const method = data.paymentMethod || 'Transfer';
          if (data.type === 'income') {
            totBal += amt;
            if (method === 'Cash') totCash += amt;
            else totTransfer += amt;
            if (isCurrentMonth) totalIncome += amt;
          } else {
            totBal -= amt;
            if (method === 'Cash') totCash -= amt;
            else totTransfer -= amt;
            if (isCurrentMonth) {
              totalExpense += amt;
              if (data.category === 'Fuel') fuelExpense += amt;
              if (data.category === 'Food & Drink') foodExpense += amt;
            }
          }
        }
      });

      txList.sort(
        (a: any, b: any) =>
          new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      setTransactions(txList);
      setBalance(totBal);
      setCashBalance(totCash);
      setTransferBalance(totTransfer);
      setInvestmentBalance(totInv);
      setBonusBalance(totBonus);
      setSavingsBalance(totSav);
      setSavingsGoalsList(goalsTemp);
      setCurrentMonthStats({
        expense: totalExpense,
        income: totalIncome,
        fuel: fuelExpense,
        food: foodExpense,
        bal: totBal,
      });
      setTodaySavings(currentDaySavings);
    });

    const qVehicles = query(
      collection(db, "vehicles"),
      where("userId", "==", userUid)
    );
    const unsubVehicles = onSnapshot(qVehicles, (snapshot: any) => {
      const vList: any[] = [];
      snapshot.forEach((docItem: any) => vList.push(docItem.data()));
      setVehicles(vList);
    });

    const qLogs = query(
      collection(db, "vehicle_logs"),
      where("userId", "==", userUid)
    );
    const unsubLogs = onSnapshot(qLogs, (snapshot: any) => {
      const statsGroup: Record<
        string,
        { logs: any[]; highestOdo: number; latestOil: any }
      > = {};

      snapshot.forEach((docItem: any) => {
        const data = docItem.data();
        const plate = data.plateNumber;
        const currentOdo = Number(data.odometer) || 0;

        if (!statsGroup[plate])
          statsGroup[plate] = { logs: [], highestOdo: 0, latestOil: null };
        statsGroup[plate].logs.push(data);

        if (currentOdo > statsGroup[plate].highestOdo) {
          statsGroup[plate].highestOdo = currentOdo;
        }

        if (
          data.type === 'oil' &&
          (!statsGroup[plate].latestOil ||
            currentOdo > Number(statsGroup[plate].latestOil.odometer))
        ) {
          statsGroup[plate].latestOil = data;
        }
      });

      const processedStats: Record<string, VehicleStats> = {};
      for (const plate in statsGroup) {
        const group = statsGroup[plate];
        const fuelLogs = group.logs
          .filter((l: any) => l.type === 'fuel')
          .sort(
            (a: any, b: any) =>
              new Date(a.date).getTime() - new Date(b.date).getTime()
          );
        let kml = '0.0';

        if (fuelLogs.length >= 2) {
          const lastLog = fuelLogs[fuelLogs.length - 1];
          const prevLog = fuelLogs
            .slice()
            .reverse()
            .find((l: any) => Number(l.odometer) < Number(lastLog.odometer));
          if (prevLog && Number(lastLog.liters) > 0) {
            kml = (
              (Number(lastLog.odometer) - Number(prevLog.odometer)) /
              Number(lastLog.liters)
            ).toFixed(1);
          }
        }

        let remainingOil = 0;
        let hasOilData = false;
        if (group.latestOil) {
          hasOilData = true;
          remainingOil =
            Number(group.latestOil.oilLimit) -
            (group.highestOdo - Number(group.latestOil.odometer));
        }
        processedStats[plate] = {
          kml,
          highestOdo: group.highestOdo,
          remainingOil,
          hasOilData,
        };
      }
      setAllVehicleStats(processedStats);
    });

    const qBanks = query(
      collection(db, "bank_accounts"),
      where("userId", "==", userUid)
    );
    const unsubBanks = onSnapshot(qBanks, (snapshot: any) => {
      const bList: any[] = [];
      snapshot.forEach((docItem: any) =>
        bList.push({ id: docItem.id, ...docItem.data() })
      );
      bList.sort(
        (a: any, b: any) =>
          (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)
      );
      setBankAccounts(bList);
      bankAccountsRef.current = bList;
    });

    return () => {
      unsubUser();
      unsubTx();
      unsubVehicles();
      unsubLogs();
      unsubBanks();
    };
  }, [userUid]);

  useEffect(() => {
    let advice = "";
    const { expense, income, fuel, food, bal } = currentMonthStats;

    if (lang === 'en') {
      if (expense === 0) {
        advice = "No expenses recorded this month. Keep up the good habit!";
      } else if (income > 0 && expense > income) {
        advice = `Alert! Your expenses this month (${formatRupiah(expense)}) have exceeded your total income. Slow down!`;
      } else if (income > 0 && expense > income * 0.8) {
        advice = `Watch out! Your expenses have reached 80% of this month's income. Hold off on non-essential spending.`;
      } else if (bal < 0) {
        advice = "Alert! Your main balance is negative. Prioritize clearing debts before making other expenses.";
      } else if (expense > 0 && fuel / expense > 0.25) {
        advice = `Fuel costs take up >${Math.round((fuel / expense) * 100)}% of your total expenses. Try to reduce unnecessary mobility.`;
      } else if (expense > 0 && food / expense > 0.35) {
        advice = `Eating out is draining your wallet (>${Math.round((food / expense) * 100)}% of expenses). Try bringing home-cooked meals!`;
      } else {
        advice = `Your finances are healthy! This month you've spent ${formatRupiah(expense)}. Keep recording your transactions regularly.`;
      }
    } else {
      if (expense === 0) {
        advice = "Belum ada pengeluaran yang tercatat bulan ini. Tetap pertahankan kebiasaan hematmu!";
      } else if (income > 0 && expense > income) {
        advice = `Gawat! Pengeluaranmu bulan ini (${formatRupiah(expense)}) sudah melebihi total pemasukanmu. Segera rem pengeluaran!`;
      } else if (income > 0 && expense > income * 0.8) {
        advice = `Hati-hati! Pengeluaranmu sudah menyentuh 80% dari pemasukan bulan ini. Tahan keinginan belanja non-esensial.`;
      } else if (bal < 0) {
        advice = "Gawat! Saldo utamamu minus. Prioritaskan pelunasan tagihan sebelum melakukan pengeluaran lain.";
      } else if (expense > 0 && fuel / expense > 0.25) {
        advice = `Biaya BBM memakan >${Math.round((fuel / expense) * 100)}% dari total pengeluaranmu. Coba kurangi mobilitas yang tidak perlu.`;
      } else if (expense > 0 && food / expense > 0.35) {
        advice = `Wah, jajan dan makan di luar menguras dompetmu (>${Math.round((food / expense) * 100)}% pengeluaran). Sesekali coba bawa bekal yuk!`;
      } else {
        advice = `Keuanganmu sehat! Bulan ini kamu baru menghabiskan ${formatRupiah(expense)}. Terus catat transaksimu secara rutin.`;
      }
    }

    setAiAdvice(advice);
  }, [currentMonthStats, lang]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    import('@capacitor/app').then(({ App }) => {
      const handleDeepLink = (url: string) => {
        if (url.includes('autoText=')) {
          try {
            const autoTextRaw = url.split('autoText=')[1];
            if (autoTextRaw) {
              const autoText = decodeURIComponent(autoTextRaw);
              const lastProcessed = sessionStorage.getItem('bri9_last_notif');
              if (lastProcessed === autoText) return;

              const originalParts = autoText.split(' | ');
              const titleTextOriginal = originalParts[0] || "";
              const bodyTextOriginal = originalParts[1] || autoText;
              const lowerText = autoText.toLowerCase();

              const spamKeywords = [
                'voucher',
                'promo',
                'diskon',
                's.d.',
                's/d',
                'cashback',
                'iphone',
                'tebus',
                'spesial',
                'gratis ongkir',
                'flash sale',
                'klaim',
                'hadiah',
              ];
              if (spamKeywords.some((keyword: string) => lowerText.includes(keyword)))
                return;

              let parsedAmount = '';
              const amountMatch = lowerText.match(
                /(?:Rp|IDR)?\s*(\d{1,3}(?:[.,]\d{3})*)/i
              );
              if (amountMatch && amountMatch[1]) {
                const cleanAmount = amountMatch[1].replace(/[.,]/g, '');
                if (Number(cleanAmount) < 1000) return;
                parsedAmount = cleanAmount.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
              } else {
                return;
              }

              sessionStorage.setItem('bri9_last_notif', autoText);

              let isIncome = false;
              if (
                lowerText.includes('terima') ||
                lowerText.includes('masuk') ||
                lowerText.includes('dari ') ||
                lowerText.includes('refund') ||
                lowerText.includes('ditambahkan') ||
                lowerText.includes('kredit')
              ) {
                isIncome = true;
              }
              if (
                lowerText.includes('transfer ke') ||
                lowerText.includes('bayar') ||
                lowerText.includes('keluar') ||
                lowerText.includes('potongan') ||
                lowerText.includes('debit')
              ) {
                isIncome = false;
              }

              let isMutasi = false;
              let mutasiDir: 'bank_to_cash' | 'cash_to_bank' = 'bank_to_cash';
              if (lowerText.includes('tarik tunai')) {
                isMutasi = true;
                mutasiDir = 'bank_to_cash';
              } else if (lowerText.includes('setor tunai')) {
                isMutasi = true;
                mutasiDir = 'cash_to_bank';
              }

              let finalType: 'expense' | 'income' | 'mutasi' = 'expense';
              if (isMutasi) finalType = 'mutasi';
              else if (isIncome) finalType = 'income';

              const registeredBanks = bankAccountsRef.current;
              let dynamicDetectedBank = null;

              for (const bank of registeredBanks) {
                const bankNameLower = bank.bankName.toLowerCase();
                const accNumber = bank.accountNumber;
                if (
                  lowerText.includes(bankNameLower) ||
                  lowerText.includes(accNumber) ||
                  titleTextOriginal.toLowerCase().includes(bankNameLower)
                ) {
                  dynamicDetectedBank = bank.bankName;
                  if (lowerText.includes('masuk') || lowerText.includes('kredit'))
                    finalType = 'income';
                  break;
                }
              }

              const findBankNameFallback = (textToScan: string) => {
                if (textToScan.includes('seabank')) return 'SeaBank';
                if (textToScan.includes('bca')) return 'BCA';
                if (textToScan.includes('mandiri')) return 'Mandiri';
                if (textToScan.includes('gopay')) return 'GoPay';
                if (textToScan.includes('ovo')) return 'OVO';
                if (textToScan.includes('shopee')) return 'ShopeePay';
                if (textToScan.includes('brimo')) return 'BRImo';
                if (/\bdana\b/.test(textToScan)) return 'DANA';
                return null;
              };

              const detectedBank =
                dynamicDetectedBank ||
                findBankNameFallback(titleTextOriginal.toLowerCase()) ||
                'Bank';

              let rawNameText = bodyTextOriginal
                .replace(/(?:Rp|IDR)?\s*\d{1,3}(?:[.,]\d{3})*(?:,\d{2})?/gi, '')
                .replace(/\b\d{2}\/\d{2}\/\d{2,4}\b/g, '')
                .replace(/\b\d{2}:\d{2}(?::\d{2})?\b/g, '')
                .replace(
                  /berhasil|sukses|sebesar|telah|melakukan|transaksi|pembayaran/gi,
                  ''
                );

              let extractedName = "";
              if (rawNameText.toLowerCase().includes('qris')) {
                extractedName = rawNameText.replace(/.*qris\s*(ke|di)?\s*/i, '').trim();
              } else if (rawNameText.toLowerCase().includes('dari ')) {
                extractedName = rawNameText.replace(/.*dari\s*/i, '').trim();
              } else if (rawNameText.toLowerCase().includes('ke ')) {
                extractedName = rawNameText.replace(/.*ke\s*/i, '').trim();
              } else {
                extractedName = rawNameText
                  .replace(/\s+/g, ' ')
                  .replace(/^[.,-]+\s*|\s*[.,-]+$/g, '')
                  .trim();
              }

              extractedName = extractedName.replace(/^[.,\-:]+\s*/g, '');
              if (extractedName.length > 25)
                extractedName = extractedName.substring(0, 25).trim() + '...';
              if (!extractedName)
                extractedName = lang === 'en' ? "System Transfer" : "Transfer Sistem";

              setAutoProcessModal({ isOpen: true, bankName: detectedBank });

              setTimeout(() => {
                setAutoProcessModal(null);
                setInlineTx({
                  type: finalType,
                  amount: parsedAmount,
                  note: '',
                  senderReceiverName: isMutasi ? detectedBank : extractedName,
                  detectedBank,
                  mutasiDirection: mutasiDir,
                });
                setInlineCategory('');
              }, 1800);
            }
          } catch (e: any) {}
        }
      };

      App.getLaunchUrl().then((launchUrl: any) => {
        if (launchUrl && launchUrl.url) handleDeepLink(launchUrl.url);
      });
      const listenerPromise = App.addListener('appUrlOpen', (data: any) => {
        if (data && data.url) handleDeepLink(data.url);
      });
      return () => {
        listenerPromise.then((handle: any) => handle.remove());
      };
    });
  }, [lang]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && pendingPaymentBank) {
        const bankUsed = pendingPaymentBank;
        setPendingPaymentBank(null);

        setAutoProcessModal({ isOpen: true, bankName: bankUsed });

        setTimeout(() => {
          setAutoProcessModal(null);
          setInlineTx({
            type: 'expense',
            amount: '',
            note: '',
            senderReceiverName: '',
            detectedBank: bankUsed,
          });
          setInlineCategory('');
          showHudMessage(
            lang === 'en'
              ? `Log expense from ${bankUsed}`
              : `Catat pengeluaran dari ${bankUsed}`,
            "success"
          );
        }, 1500);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [pendingPaymentBank, lang]);

  const handleInlineSubmit = async () => {
    if (!inlineTx) return;
    const parsedAmount = Number(inlineTx.amount.replace(/\./g, ''));
    if (!parsedAmount || parsedAmount <= 0)
      return showHudMessage(
        lang === 'en' ? "Enter a valid amount" : "Masukkan nominal yang valid",
        "error"
      );

    if (inlineTx.type === 'mutasi') {
      setIsInlineSaving(true);
      try {
        const sourceMethod =
          inlineTx.mutasiDirection === 'bank_to_cash' ? 'Transfer' : 'Cash';
        const destMethod =
          inlineTx.mutasiDirection === 'bank_to_cash' ? 'Cash' : 'Transfer';
        const noteText =
          inlineTx.note.trim() ||
          (inlineTx.mutasiDirection === 'bank_to_cash'
            ? lang === 'en'
              ? 'Cash Withdrawal'
              : 'Tarik Tunai'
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
        setInlineTx(null);
      } catch (e: any) {
        showHudMessage(
          lang === 'en' ? "Failed to save" : "Gagal menyimpan",
          "error"
        );
      } finally {
        setIsInlineSaving(false);
      }
      return;
    }

    if (!inlineCategory)
      return showHudMessage(
        lang === 'en' ? "Category is required" : "Kategori wajib dipilih",
        "error"
      );
    if (!inlineTx.note.trim())
      return showHudMessage(
        lang === 'en' ? "Description is required" : "Deskripsi wajib diisi",
        "error"
      );

    setIsInlineSaving(true);
    try {
      const extraData =
        inlineTx.type === 'income'
          ? { senderName: inlineTx.senderReceiverName }
          : { receiverName: inlineTx.senderReceiverName };
      await addDoc(collection(db, "transactions"), {
        type: inlineTx.type,
        amount: parsedAmount,
        category: inlineCategory,
        note: inlineTx.note,
        receiptUrl: null,
        date: new Date().toISOString(),
        createdAt: serverTimestamp(),
        userId: auth.currentUser?.uid,
        paymentMethod: 'Transfer',
        ...extraData,
      });
      showHudMessage(
        lang === 'en' ? "Transaction saved" : "Data berhasil disimpan",
        "success"
      );
      setInlineTx(null);
      setInlineCategory('');
    } catch (error: any) {
      showHudMessage(
        lang === 'en' ? "Failed to save" : "Gagal menyimpan data",
        "error"
      );
    } finally {
      setIsInlineSaving(false);
    }
  };

  const handleSaveBank = async () => {
    if (!newBank.bankName || !newBank.accountNumber || !newBank.accountName)
      return showHudMessage(
        lang === 'en' ? "Fill all account details" : "Isi semua data rekening",
        "error"
      );
    setIsSavingBank(true);
    try {
      await addDoc(collection(db, "bank_accounts"), {
        userId: auth.currentUser?.uid,
        bankName: newBank.bankName,
        accountNumber: newBank.accountNumber,
        accountName: newBank.accountName,
        createdAt: serverTimestamp(),
      });
      showHudMessage(
        lang === 'en' ? "Account added" : "Rekening ditambahkan",
        "success"
      );
      setShowAddBankModal(false);
      setNewBank({ bankName: '', accountNumber: '', accountName: userName });
    } catch (e: any) {
      showHudMessage(
        lang === 'en' ? "Failed to save" : "Gagal menyimpan rekening",
        "error"
      );
    } finally {
      setIsSavingBank(false);
    }
  };

  const handleCopyBank = (bank: any) => {
    const textToCopy = `${bank.bankName} ${bank.accountNumber} a.n. ${bank.accountName}`;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(textToCopy);
      showHudMessage(
        lang === 'en' ? "Account copied" : "Nomor rekening disalin",
        "success"
      );
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = textToCopy;
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand('copy');
        showHudMessage(
          lang === 'en' ? "Account copied" : "Nomor rekening disalin",
          "success"
        );
      } catch (err: any) {
        showHudMessage(
          lang === 'en' ? "Failed to copy" : "Gagal menyalin",
          "error"
        );
      }
      document.body.removeChild(textArea);
    }
  };

  const formatRupiah = (angka: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(angka);

  const calculateRank = (wealth: number) => {
    if (wealth < 1000000)
      return {
        name: 'Epic',
        color: 'text-orange-300',
        pill: 'bg-orange-500/15 border-orange-400/25 text-orange-300',
        ring: 'ring-orange-400/50',
        max: 1000000,
      };
    if (wealth < 5000000)
      return {
        name: 'Legend',
        color: 'text-slate-200',
        pill: 'bg-white/10 border-white/20 text-slate-200',
        ring: 'ring-slate-300/50',
        max: 5000000,
      };
    if (wealth < 20000000)
      return {
        name: 'Mythic',
        color: 'text-amber-300',
        pill: 'bg-amber-500/15 border-amber-400/25 text-amber-300',
        ring: 'ring-amber-400/50',
        max: 20000000,
      };
    if (wealth < 50000000)
      return {
        name: 'Immortal',
        color: 'text-teal-300',
        pill: 'bg-teal-500/15 border-teal-400/25 text-teal-300',
        ring: 'ring-teal-400/50',
        max: 50000000,
      };
    return {
      name: 'Mythic Tycoon',
      color: 'text-fuchsia-300',
      pill: 'bg-fuchsia-500/15 border-fuchsia-400/25 text-fuchsia-300',
      ring: 'ring-fuchsia-400/50',
      max: wealth * 1.5,
    };
  };

  const totalWealth = savingsBalance + investmentBalance;
  const userRank = calculateRank(totalWealth);
  const expPercentage = Math.min((totalWealth / userRank.max) * 100, 100);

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
      <svg
        className={iconClass}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d={d} />
      </svg>
    );
  };

  const financeCards = [
    {
      id: 'main',
      bg: 'from-[#1c1d24] via-[#15161c] to-[#101116] border-white/[0.14]',
      glow: 'bg-sky-500/20',
      title: lang === 'en' ? 'Total Balance' : 'Total Saldo',
      amount: balance,
      textColor: 'text-white',
    },
    {
      id: 'invest',
      bg: 'from-[#0f2557] via-[#13214b] to-[#0b132b] border-blue-400/25',
      glow: 'bg-blue-400/25',
      title: lang === 'en' ? 'Investment Portfolio' : 'Portofolio Investasi',
      amount: investmentBalance,
      textColor: 'text-blue-50',
      icon: 'M13 7h8m0 0v8m0-8l-8 8-4-4-6 6',
    },
    {
      id: 'bonus',
      bg: 'from-[#441559] via-[#321247] to-[#1a0b28] border-fuchsia-400/25',
      glow: 'bg-fuchsia-400/25',
      title: lang === 'en' ? 'Bonus Balance' : 'Saldo Bonus',
      amount: bonusBalance,
      textColor: 'text-fuchsia-50',
      icon: 'M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4',
    },
    {
      id: 'savings',
      bg: 'from-[#0d3c3a] via-[#0e2f30] to-[#081d1f] border-emerald-400/25',
      glow: 'bg-emerald-400/25',
      title: lang === 'en' ? 'Total Savings' : 'Total Tabungan',
      amount: savingsBalance,
      textColor: 'text-emerald-50',
      icon: 'M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4',
    },
  ];

  const savingsGradients = [
    "from-[#0e423e] via-[#0f3033] to-[#0a1d21] border-emerald-400/25",
    "from-[#122a5e] via-[#13224a] to-[#0b132b] border-sky-400/25",
    "from-[#47165c] via-[#311245] to-[#1a0b28] border-fuchsia-400/25",
    "from-[#542c0d] via-[#3c1e0c] to-[#1f1008] border-amber-400/25",
  ];
  const vehicleGradients = [
    "from-[#102530] via-[#1c3844] to-[#0e1b22] border-sky-300/20",
    "from-[#42152b] via-[#5c1926] to-[#1e0b12] border-rose-400/25",
    "from-[#161f4d] via-[#1b2b63] to-[#0d132e] border-indigo-400/25",
    "from-[#4a260d] via-[#663612] to-[#211106] border-amber-400/25",
    "from-[#0e382b] via-[#134a3c] to-[#081d18] border-emerald-400/25",
    "from-[#33144a] via-[#4a185e] to-[#190a24] border-fuchsia-400/25",
  ];
  const bankGradients = [
    "from-[#22232b] via-[#181920] to-[#121318] border-white/[0.15]",
    "from-[#15284f] via-[#121f3d] to-[#0c1428] border-sky-400/25",
    "from-[#103830] via-[#0d2a26] to-[#091c1a] border-emerald-400/25",
    "from-[#34184a] via-[#261238] to-[#170b22] border-purple-400/25",
  ];

  const systemAlerts: any[] = [];
  if (balance < 0)
    systemAlerts.push({
      title: lang === 'en' ? "Negative Balance" : "Saldo Minus",
      desc:
        lang === 'en'
          ? "Your main balance is currently below zero."
          : "Saldo utama Anda saat ini berada di bawah nol.",
      type: "warning",
    });
  vehicles.forEach((v: any) => {
    const stats = allVehicleStats[v.plate];
    if (stats && stats.hasOilData && stats.remainingOil <= 500) {
      if (stats.remainingOil < 0)
        systemAlerts.push({
          title: lang === 'en' ? "Oil Overdue" : "Oli Terlambat Ganti",
          desc:
            lang === 'en'
              ? `Oil for ${v.name} (${v.plate}) is overdue by ${Math.abs(stats.remainingOil)} KM.`
              : `Oli ${v.name} (${v.plate}) terlewat ${Math.abs(stats.remainingOil)} KM dari jadwal.`,
          type: "danger",
        });
      else
        systemAlerts.push({
          title: lang === 'en' ? "Oil Change Soon" : "Persiapan Ganti Oli",
          desc:
            lang === 'en'
              ? `${v.name} (${v.plate}) has ${stats.remainingOil} KM remaining.`
              : `${v.name} (${v.plate}) tersisa jarak aman ${stats.remainingOil} KM lagi.`,
          type: "warning",
        });
    }
  });

  const savingsEntries = Object.entries(savingsGoalsList);
  const challengeProgress = dailyChallenge
    ? Math.min((todaySavings / dailyChallenge.target) * 100, 100)
    : 0;
  const isChallengeComplete = challengeProgress >= 100;

  const bankStackHeight = 122 + Math.min(Math.max(bankAccounts.length - 1, 0), 3) * 18;
  const savingsStackHeight = 128 + Math.min(Math.max(savingsEntries.length - 1, 0), 3) * 18;
  const vehicleStackHeight = 166 + Math.min(Math.max(vehicles.length - 1, 0), 3) * 18;

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-hidden flex justify-center">
      {/* Ambient iOS Depth Glow */}
      <div className="fixed top-[-140px] left-1/2 -translate-x-1/2 w-[460px] h-[340px] bg-gradient-to-b from-sky-500/18 via-indigo-600/10 to-transparent blur-[100px] pointer-events-none z-0" />

      <AiReminder />

      <main className="w-full max-w-md min-h-screen relative z-10 pb-36 font-sans">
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

        {/* === iOS GLASS ALERT: DELETE TRANSACTION === */}
        {deleteTargetTxId && (
          <div className="fixed inset-0 z-[600] flex items-center justify-center px-8 bg-black/60 backdrop-blur-md ios-fade-in">
            <div className="w-full max-w-[295px] rounded-[28px] bg-[#1e1e23]/92 backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden text-center">
              <div className="px-6 pt-6 pb-5">
                <h4 className="text-[16px] font-semibold text-white tracking-tight mb-1.5">
                  {lang === 'en' ? 'Delete Transaction?' : 'Hapus Transaksi?'}
                </h4>
                <p className="text-[13px] text-white/60 leading-relaxed">
                  {lang === 'en'
                    ? 'Your balance will be automatically recalculated after deletion.'
                    : 'Saldo Anda akan otomatis dikoreksi kembali setelah dihapus.'}
                </p>
              </div>
              <div className="grid grid-cols-2 border-t border-white/10">
                <button
                  onClick={() => setDeleteTargetTxId(null)}
                  className="py-3.5 text-[15px] font-medium text-white/75 hover:bg-white/5 active:bg-white/10 transition border-r border-white/10"
                >
                  {lang === 'en' ? 'Cancel' : 'Batal'}
                </button>
                <button
                  onClick={handleConfirmDeleteTransaction}
                  className="py-3.5 text-[15px] font-semibold text-rose-400 hover:bg-rose-500/10 active:bg-rose-500/20 transition"
                >
                  {lang === 'en' ? 'Delete' : 'Hapus'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* === MODAL: DAILY MISSION (iOS SHEET) === */}
        {showChallengeModal && (
          <div className="fixed inset-0 z-[350] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md ios-fade-in p-0 sm:p-4">
            <div className="bg-[#18181d]/92 backdrop-blur-2xl w-full max-w-sm rounded-t-[34px] sm:rounded-[32px] p-6 pt-4 border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_24px_60px_rgba(0,0,0,0.75)] relative overflow-hidden">
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-5 sm:hidden" />
              <div className="flex justify-between items-start mb-5">
                <div>
                  <h3 className="text-[18px] font-semibold text-white tracking-tight">
                    {lang === 'en' ? 'Daily Mission' : 'Misi Harian'}
                  </h3>
                  <p className="text-[12.5px] text-white/50 mt-0.5">
                    {lang === 'en'
                      ? 'Set a savings target for today.'
                      : 'Tentukan target tabungan hari ini.'}
                  </p>
                </div>
                <button
                  onClick={() => setShowChallengeModal(false)}
                  className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-white/60 hover:text-white transition"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                    {lang === 'en' ? 'Target Amount' : 'Nominal Target'}
                  </label>
                  <div className="flex items-center gap-3 bg-white/[0.06] rounded-[20px] px-4 py-3.5 border border-white/[0.1] focus-within:border-fuchsia-400/50 transition">
                    <span className="text-fuchsia-300 font-semibold text-base">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="50.000"
                      value={challengeTargetInput}
                      onChange={(e) => {
                        const rawValue = e.target.value.replace(/\D/g, '');
                        setChallengeTargetInput(
                          rawValue.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
                        );
                      }}
                      className="bg-transparent text-white text-2xl font-semibold tabular-nums w-full outline-none placeholder:text-white/25"
                    />
                  </div>
                </div>

                <button
                  onClick={() => {
                    const targetVal = Number(
                      challengeTargetInput.replace(/\./g, '')
                    );
                    if (!targetVal || targetVal <= 0)
                      return showHudMessage(
                        lang === 'en'
                          ? "Enter a valid target"
                          : "Masukkan target yang valid",
                        "error"
                      );
                    if (!userUid) return;
                    updateDoc(doc(db, "users", userUid), {
                      dailyChallenge: {
                        target: targetVal,
                        date: new Date().toDateString(),
                      },
                    }).then(() => {
                      showHudMessage(
                        lang === 'en' ? "Mission activated" : "Misi diaktifkan",
                        "success"
                      );
                      setShowChallengeModal(false);
                      setChallengeTargetInput('');
                    });
                  }}
                  className="w-full py-3.5 rounded-full bg-gradient-to-r from-fuchsia-500 to-purple-500 hover:brightness-110 active:scale-[0.98] text-white font-semibold text-[15px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_10px_28px_rgba(217,70,239,0.35)] transition-all"
                >
                  {lang === 'en' ? "Start Mission" : "Mulai Misi"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* === MODAL: CHOOSE BANK APP (iOS SHEET) === */}
        {showPaymentModal && (
          <div className="fixed inset-0 z-[350] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md ios-fade-in p-0 sm:p-4">
            <div className="bg-[#18181d]/92 backdrop-blur-2xl w-full max-w-sm rounded-t-[34px] sm:rounded-[32px] p-6 pt-4 border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_24px_60px_rgba(0,0,0,0.75)]">
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-5 sm:hidden" />
              <div className="flex justify-between items-center mb-5">
                <h3 className="text-[18px] font-semibold text-white tracking-tight">
                  {lang === 'en' ? 'Choose Bank App' : 'Pilih Aplikasi Bank'}
                </h3>
                <button
                  onClick={() => setShowPaymentModal(false)}
                  className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-white/60 hover:text-white transition"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {paymentOptions.map((opt: any) => (
                  <button
                    key={opt.name}
                    onClick={() => handleOpenBankApp(opt.name, opt.scheme)}
                    className={`flex items-center gap-3 p-3.5 rounded-[20px] bg-gradient-to-br ${opt.accent} border backdrop-blur-md hover:brightness-115 active:scale-95 transition-all text-left`}
                  >
                    <span className="w-9 h-9 rounded-[12px] bg-black/25 flex items-center justify-center text-lg shrink-0">
                      {opt.icon}
                    </span>
                    <span className="text-[13px] font-semibold text-white/95 truncate">
                      {opt.name}
                    </span>
                  </button>
                ))}
              </div>

              <p className="text-[11px] text-white/40 text-center mt-4 leading-relaxed">
                {lang === 'en'
                  ? 'Return to Bri9 after completing payment to log the expense.'
                  : 'Kembali ke Bri9 setelah transaksi selesai untuk mencatat pengeluaran otomatis.'}
              </p>
            </div>
          </div>
        )}

        {/* === MODAL: ADD BANK ACCOUNT (iOS SHEET) === */}
        {showAddBankModal && (
          <div className="fixed inset-0 z-[350] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md ios-fade-in p-0 sm:p-4">
            <div className="bg-[#18181d]/92 backdrop-blur-2xl w-full max-w-sm rounded-t-[34px] sm:rounded-[32px] p-6 pt-4 border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_24px_60px_rgba(0,0,0,0.75)]">
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-5 sm:hidden" />
              <div className="flex justify-between items-center mb-5">
                <h3 className="text-[18px] font-semibold text-white tracking-tight">
                  {lang === 'en' ? 'Add Account' : 'Tambah Rekening'}
                </h3>
                <button
                  onClick={() => setShowAddBankModal(false)}
                  className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-white/60 hover:text-white transition"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                    {lang === 'en' ? 'Bank / E-Wallet Name' : 'Nama Bank / E-Wallet'}
                  </label>
                  <input
                    type="text"
                    value={newBank.bankName}
                    onChange={(e) =>
                      setNewBank({ ...newBank, bankName: e.target.value })
                    }
                    placeholder={
                      lang === 'en'
                        ? "e.g. BCA / SeaBank / GoPay"
                        : "Contoh: BCA / SeaBank / GoPay"
                    }
                    className="w-full bg-white/[0.06] text-white placeholder:text-white/30 px-4 py-3.5 rounded-[18px] outline-none text-[14px] border border-white/[0.08] focus:border-[#0A84FF]/60 transition"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                    {lang === 'en' ? 'Account Number' : 'Nomor Rekening'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newBank.accountNumber}
                    onChange={(e) =>
                      setNewBank({
                        ...newBank,
                        accountNumber: e.target.value.replace(/\D/g, ''),
                      })
                    }
                    placeholder="901379105585"
                    className="w-full bg-white/[0.06] text-white placeholder:text-white/30 px-4 py-3.5 rounded-[18px] outline-none text-[15px] font-semibold tabular-nums tracking-wider border border-white/[0.08] focus:border-[#0A84FF]/60 transition"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                    {lang === 'en' ? 'Account Holder Name' : 'Atas Nama (a.n.)'}
                  </label>
                  <input
                    type="text"
                    value={newBank.accountName}
                    onChange={(e) =>
                      setNewBank({ ...newBank, accountName: e.target.value })
                    }
                    placeholder={userName}
                    className="w-full bg-white/[0.06] text-white placeholder:text-white/30 px-4 py-3.5 rounded-[18px] outline-none text-[14px] uppercase border border-white/[0.08] focus:border-[#0A84FF]/60 transition"
                  />
                </div>

                <button
                  onClick={handleSaveBank}
                  disabled={isSavingBank}
                  className={`w-full py-3.5 rounded-full font-semibold text-[15px] mt-1 transition-all active:scale-[0.98] ${
                    isSavingBank
                      ? 'bg-white/10 text-white/40 cursor-not-allowed'
                      : 'bg-[#0A84FF] hover:bg-[#1a8fff] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_8px_24px_rgba(10,132,255,0.4)]'
                  }`}
                >
                  {isSavingBank
                    ? lang === 'en'
                      ? "Saving..."
                      : "Menyimpan..."
                    : lang === 'en'
                      ? "Save Account"
                      : "Simpan Rekening"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* === MODAL: AUTO-DETECT PROCESSING === */}
        {autoProcessModal && autoProcessModal.isOpen && (
          <div className="fixed inset-0 z-[350] flex items-center justify-center bg-black/70 backdrop-blur-md ios-fade-in">
            <div className="bg-[#1a1a20]/90 backdrop-blur-2xl p-7 rounded-[32px] shadow-[0_24px_60px_rgba(0,0,0,0.75)] flex flex-col items-center justify-center gap-4 w-[250px] border border-white/15">
              <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-400/25 rounded-full flex items-center justify-center">
                <svg className="w-7 h-7 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <p className="text-white/80 font-medium text-center text-[14px] leading-relaxed">
                {lang === 'en' ? 'Detecting transaction from' : 'Mendeteksi transaksi dari'}
                <span className="block font-semibold text-white text-[16px] mt-0.5">
                  {autoProcessModal.bankName}
                </span>
              </p>
            </div>
          </div>
        )}

        {/* === MODAL: INLINE TRANSACTION CONFIRMATION === */}
        {inlineTx && (
          <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-5 ios-fade-in">
            <div className="bg-[#18181d]/94 backdrop-blur-2xl w-full max-w-sm rounded-t-[34px] sm:rounded-[32px] p-6 pt-4 border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_24px_60px_rgba(0,0,0,0.8)] max-h-[92vh] overflow-y-auto">
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-5 sm:hidden" />

              <div className="flex items-center justify-between mb-5">
                <h2 className="text-[19px] font-semibold tracking-tight text-white">
                  {lang === 'en' ? 'Confirm' : 'Konfirmasi'}
                </h2>
                <div className="relative">
                  <button
                    onClick={() => setIsInlineTypeOpen(!isInlineTypeOpen)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-wide border transition active:scale-95 ${
                      inlineTx.type === 'income'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                        : inlineTx.type === 'mutasi'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-400/25'
                          : 'bg-rose-500/15 text-rose-300 border-rose-400/25'
                    }`}
                  >
                    {inlineTx.type}
                    <svg
                      className={`w-3.5 h-3.5 transition-transform ${
                        isInlineTypeOpen ? 'rotate-180' : ''
                      }`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  {isInlineTypeOpen && (
                    <div className="absolute right-0 mt-2 w-36 bg-[#24242b]/95 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-50">
                      <div
                        onClick={() => {
                          setInlineTx({ ...inlineTx, type: 'expense' });
                          setInlineCategory('');
                          setIsInlineTypeOpen(false);
                        }}
                        className="px-4 py-3 text-xs font-semibold text-rose-300 hover:bg-white/10 cursor-pointer border-b border-white/10 flex items-center justify-between"
                      >
                        EXPENSE {inlineTx.type === 'expense' && '✓'}
                      </div>
                      <div
                        onClick={() => {
                          setInlineTx({ ...inlineTx, type: 'income' });
                          setInlineCategory('');
                          setIsInlineTypeOpen(false);
                        }}
                        className="px-4 py-3 text-xs font-semibold text-emerald-300 hover:bg-white/10 cursor-pointer border-b border-white/10 flex items-center justify-between"
                      >
                        INCOME {inlineTx.type === 'income' && '✓'}
                      </div>
                      <div
                        onClick={() => {
                          setInlineTx({ ...inlineTx, type: 'mutasi' });
                          setIsInlineTypeOpen(false);
                        }}
                        className="px-4 py-3 text-xs font-semibold text-amber-300 hover:bg-white/10 cursor-pointer flex items-center justify-between"
                      >
                        MUTASI {inlineTx.type === 'mutasi' && '✓'}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                    {lang === 'en' ? 'Amount' : 'Nominal'}
                  </label>
                  <div className="flex items-center gap-3 bg-white/[0.06] rounded-[20px] px-4 py-3.5 border border-white/[0.08] focus-within:border-[#0A84FF]/60 transition">
                    <span className="text-white/45 font-semibold text-base">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={inlineTx.amount}
                      onChange={(e) => {
                        const rawValue = e.target.value.replace(/\D/g, '');
                        setInlineTx({
                          ...inlineTx,
                          amount: rawValue.replace(/\B(?=(\d{3})+(?!\d))/g, "."),
                        });
                      }}
                      className="bg-transparent text-white text-2xl font-semibold tabular-nums w-full outline-none"
                    />
                  </div>
                </div>

                {inlineTx.type === 'mutasi' && (
                  <div className="grid grid-cols-2 gap-1.5 bg-white/[0.05] rounded-[18px] p-1 border border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() =>
                        setInlineTx({ ...inlineTx, mutasiDirection: 'bank_to_cash' })
                      }
                      className={`py-2.5 rounded-[14px] text-[11.5px] font-semibold transition-all flex flex-col items-center gap-1 ${
                        inlineTx.mutasiDirection === 'bank_to_cash'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/25'
                          : 'text-white/50 hover:text-white/80'
                      }`}
                    >
                      <span className="text-lg">🏧</span>
                      {lang === 'en' ? 'Withdraw Cash' : 'Tarik Tunai'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setInlineTx({ ...inlineTx, mutasiDirection: 'cash_to_bank' })
                      }
                      className={`py-2.5 rounded-[14px] text-[11.5px] font-semibold transition-all flex flex-col items-center gap-1 ${
                        inlineTx.mutasiDirection === 'cash_to_bank'
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-400/25'
                          : 'text-white/50 hover:text-white/80'
                      }`}
                    >
                      <span className="text-lg">🏦</span>
                      {lang === 'en' ? 'Deposit Cash' : 'Setor Tunai'}
                    </button>
                  </div>
                )}

                {inlineTx.type !== 'mutasi' && (
                  <div>
                    <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                      {inlineTx.type === 'income'
                        ? lang === 'en'
                          ? 'Sender Name'
                          : 'Nama Pengirim'
                        : lang === 'en'
                          ? 'Receiver / Merchant'
                          : 'Nama Penerima / Merchant'}
                    </label>
                    <div className="flex items-center gap-3 bg-white/[0.05] rounded-[18px] px-4 py-3.5 border border-white/[0.08]">
                      <svg className="w-4 h-4 text-white/40 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      <input
                        type="text"
                        value={inlineTx.senderReceiverName}
                        onChange={(e) =>
                          setInlineTx({
                            ...inlineTx,
                            senderReceiverName: e.target.value,
                          })
                        }
                        className="bg-transparent text-white text-[14px] font-medium w-full outline-none"
                      />
                    </div>
                  </div>
                )}

                {inlineTx.type !== 'mutasi' && (
                  <div className="relative z-30">
                    <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                      Category <span className="text-rose-400">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setIsInlineDropdownOpen(!isInlineDropdownOpen)
                      }
                      className={`w-full bg-white/[0.06] px-4 py-3.5 rounded-[18px] flex justify-between items-center text-[14px] border border-white/[0.08] font-medium transition ${
                        inlineCategory ? 'text-white' : 'text-white/40'
                      }`}
                    >
                      {inlineCategory ||
                        (lang === 'en'
                          ? 'Select Category...'
                          : 'Pilih Kategori...')}
                      <svg
                        className={`w-4 h-4 text-white/40 transition-transform ${
                          isInlineDropdownOpen ? 'rotate-180' : ''
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    {isInlineDropdownOpen && (
                      <div className="absolute z-40 w-full mt-2 bg-[#24242b]/95 backdrop-blur-2xl border border-white/15 rounded-2xl overflow-hidden shadow-2xl max-h-48 overflow-y-auto">
                        {(inlineTx.type === 'expense'
                          ? expenseCategories
                          : incomeCategories
                        ).map((cat: string, index: number) => (
                          <div
                            key={index}
                            onClick={() => {
                              setInlineCategory(cat);
                              setIsInlineDropdownOpen(false);
                            }}
                            className="px-4 py-3 text-[13.5px] font-medium text-white/85 hover:bg-white/10 hover:text-white cursor-pointer transition border-b border-white/[0.07] last:border-0"
                          >
                            {cat}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="text-[12px] text-white/50 ml-1 mb-1.5 block font-medium">
                    {lang === 'en' ? 'Description' : 'Deskripsi Transaksi'}{' '}
                    <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={inlineTx.note}
                    onChange={(e) =>
                      setInlineTx({ ...inlineTx, note: e.target.value })
                    }
                    placeholder={
                      inlineTx.type === 'mutasi'
                        ? lang === 'en'
                          ? "e.g. Cash withdrawal at ATM"
                          : "Contoh: Tarik tunai di Indomaret"
                        : lang === 'en'
                          ? "e.g. Lunch / Pay Bills"
                          : "Contoh: Beli Nasi Goreng / Bayar Tagihan"
                    }
                    className="w-full bg-white/[0.06] text-white placeholder:text-white/30 px-4 py-3.5 rounded-[18px] outline-none text-[14px] border border-white/[0.08] focus:border-[#0A84FF]/60 transition"
                  />
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    onClick={() => {
                      setInlineTx(null);
                      setInlineCategory('');
                      setIsInlineDropdownOpen(false);
                    }}
                    className="flex-1 bg-white/[0.08] hover:bg-white/[0.12] text-white/80 py-3.5 rounded-full font-medium text-[14px] transition"
                  >
                    {lang === 'en' ? 'Cancel' : 'Batal'}
                  </button>
                  <button
                    onClick={handleInlineSubmit}
                    disabled={isInlineSaving}
                    className={`flex-[1.5] text-white py-3.5 rounded-full font-semibold text-[14px] flex items-center justify-center transition-all active:scale-[0.98] ${
                      isInlineSaving
                        ? 'bg-white/15 cursor-not-allowed'
                        : 'bg-[#0A84FF] hover:bg-[#1a8fff] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_8px_24px_rgba(10,132,255,0.4)]'
                    }`}
                  >
                    {isInlineSaving ? (
                      <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z" />
                      </svg>
                    ) : lang === 'en' ? (
                      'Save Data'
                    ) : (
                      'Simpan Data'
                    )}
                  </button>
                </div>

                <p className="text-[11px] text-white/40 text-center">
                  {lang === 'en'
                    ? 'Recorded automatically to'
                    : 'Tercatat otomatis ke saldo'}{' '}
                  {inlineTx.detectedBank || 'Transfer'}.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* === SECTION 1: STICKY LIQUID GLASS PROFILE HEADER === */}
        <header className="sticky top-0 z-40 px-5 pt-9 pb-4 bg-[#050507]/72 backdrop-blur-2xl border-b border-white/[0.06]">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-full overflow-hidden ring-2 ${userRank.ring} shrink-0 shadow-[0_6px_20px_rgba(0,0,0,0.45)]`}
            >
              <img
                src={
                  profilePic ||
                  `https://ui-avatars.com/api/?name=${userName}&background=1c1c22&color=fff`
                }
                className="w-full h-full object-cover"
                alt="Profile"
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <h1 className="text-[15.5px] font-semibold tracking-tight text-white capitalize truncate">
                  {userName}
                </h1>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${userRank.pill}`}
                >
                  {userRank.name}
                </span>
              </div>

              <div className="w-full bg-white/[0.08] rounded-full h-1.5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0A84FF] via-sky-400 to-emerald-400 transition-all duration-1000 ease-out"
                  style={{ width: `${expPercentage}%` }}
                />
              </div>
              <p className="text-[10px] text-white/40 mt-1 text-right tabular-nums">
                Next: {formatRupiah(userRank.max)}
              </p>
            </div>

            {/* Glass Notification Bell */}
            <div className="relative shrink-0">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                aria-label="Notifications"
                className="w-10 h-10 rounded-full bg-white/[0.07] hover:bg-white/[0.12] active:scale-95 border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] flex items-center justify-center transition-all relative"
              >
                <svg className="w-5 h-5 text-white/85" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
                {systemAlerts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 ring-2 ring-[#050507]" />
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-3 w-72 rounded-[26px] bg-[#1a1a20]/94 backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.75)] p-4 z-50 ios-fade-in">
                  <div className="flex justify-between items-center mb-3 pb-2.5 border-b border-white/[0.08]">
                    <h4 className="text-[13.5px] font-semibold text-white">
                      {lang === 'en' ? 'Notifications' : 'Notifikasi'}
                    </h4>
                    <span className="text-[10.5px] bg-white/[0.08] text-white/70 px-2.5 py-0.5 rounded-full font-medium">
                      {systemAlerts.length}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {systemAlerts.length > 0 ? (
                      systemAlerts.map((alert: any, i: number) => (
                        <div
                          key={i}
                          className="flex gap-3 items-start border-b border-white/[0.06] pb-3 last:border-0 last:pb-0"
                        >
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                              alert.type === 'danger'
                                ? 'bg-rose-500/20 text-rose-400'
                                : 'bg-amber-500/20 text-amber-400'
                            }`}
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                          </div>
                          <div>
                            <p className="text-[13px] font-semibold text-white mb-0.5">
                              {alert.title}
                            </p>
                            <p className="text-[11.5px] text-white/55 leading-relaxed">
                              {alert.desc}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-[12px] text-white/45 text-center py-4">
                        {lang === 'en'
                          ? 'All clear. No new alerts.'
                          : 'Sistem aman. Tidak ada peringatan.'}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="pt-5 space-y-7">
          {/* === SECTION 2: APPLE INTELLIGENCE INSIGHT + JOURNAL === */}
          <section className="px-5">
            <div className="relative">
              <div className="absolute -inset-[1px] rounded-[26px] bg-gradient-to-r from-sky-400/35 via-indigo-500/30 to-fuchsia-500/35 blur-[5px] opacity-55 pointer-events-none" />
              <div className="relative rounded-[25px] bg-[#141419]/88 backdrop-blur-2xl border border-white/[0.13] shadow-[inset_0_1px_1px_rgba(255,255,255,0.18)] p-4 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 mb-1.5">
                    <svg className="w-3.5 h-3.5 text-sky-400" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2L14.4 8.6L21 11L14.4 13.4L12 20L9.6 13.4L3 11L9.6 8.6L12 2Z" />
                    </svg>
                    <span className="text-[11px] font-semibold tracking-wide bg-gradient-to-r from-sky-300 via-indigo-300 to-fuchsia-300 bg-clip-text text-transparent">
                      AI Insight
                    </span>
                  </div>
                  <p className="text-[12.5px] text-white/80 leading-relaxed">
                    {aiAdvice}
                  </p>
                </div>

                <Link
                  href="/journal"
                  className="shrink-0 w-[68px] h-[68px] rounded-[20px] bg-white/[0.07] hover:bg-white/[0.12] active:scale-95 border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] flex flex-col items-center justify-center gap-1 transition-all"
                >
                  <svg className="w-5 h-5 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                  <span className="text-[10.5px] font-semibold text-white/85">
                    {lang === 'en' ? 'Journal' : 'Jurnal'}
                  </span>
                </Link>
              </div>
            </div>
          </section>

          {/* === SECTION 3: APPLE WALLET BALANCE CAROUSEL === */}
          <section>
            <div className="flex gap-3.5 overflow-x-auto px-5 snap-x snap-mandatory hide-scrollbar pb-2">
              {financeCards.map((card: any, index: number) => (
                <div
                  key={card.id}
                  onClick={() => setActiveFinanceCard(index)}
                  className={`relative w-[86vw] max-w-[360px] snap-center rounded-[28px] p-5 bg-gradient-to-br ${card.bg} border shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_18px_40px_rgba(0,0,0,0.45)] flex justify-between items-center shrink-0 overflow-hidden transition-transform`}
                >
                  <div className={`pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full blur-3xl ${card.glow}`} />
                  <div className="pointer-events-none absolute top-0 inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent" />

                  <div className="flex-1 min-w-0 pr-3 relative z-10">
                    <p className="text-[12px] font-medium text-white/60 flex items-center gap-1.5 truncate">
                      {card.icon && (
                        <svg className="w-3.5 h-3.5 shrink-0 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={card.icon} />
                        </svg>
                      )}
                      <span>{card.title}</span>
                    </p>
                    <h2
                      className={`text-[26px] font-bold tracking-tight tabular-nums leading-tight ${card.textColor} mt-1.5`}
                    >
                      {formatRupiah(card.amount)}
                    </h2>
                    {card.id === 'main' && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-3">
                        <span className="text-[10.5px] bg-white/[0.08] border border-white/[0.08] px-2.5 py-1 rounded-full text-white/80 font-medium tabular-nums">
                          Cash · {formatRupiah(cashBalance)}
                        </span>
                        <span className="text-[10.5px] bg-white/[0.08] border border-white/[0.08] px-2.5 py-1 rounded-full text-white/80 font-medium tabular-nums">
                          {lang === 'en' ? 'Bank' : 'Saldo'} · {formatRupiah(transferBalance)}
                        </span>
                      </div>
                    )}
                  </div>

                  <Link
                    href="/add"
                    aria-label="Add Transaction"
                    className="relative z-10 w-12 h-12 rounded-full bg-white text-[#050507] flex items-center justify-center shrink-0 shadow-[0_8px_24px_rgba(255,255,255,0.22)] hover:scale-105 active:scale-95 transition-transform"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M12 5v14M5 12h14" />
                    </svg>
                  </Link>
                </div>
              ))}
            </div>

            {/* Subtle iOS Page Dots */}
            <div className="flex justify-center gap-1.5 mt-2">
              {financeCards.map((c, idx) => (
                <button
                  key={c.id}
                  onClick={() => setActiveFinanceCard(idx)}
                  aria-label={`Card ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    activeFinanceCard === idx
                      ? 'w-5 bg-white/85'
                      : 'w-1.5 bg-white/25'
                  }`}
                />
              ))}
            </div>
          </section>

          {/* === SECTION 4: iOS CONTROL CENTER QUICK ACTIONS === */}
          <section className="px-5">
            <div className="grid grid-cols-3 gap-2.5">
              <button
                onClick={() => setShowPaymentModal(true)}
                className="rounded-[24px] bg-[#15171c]/85 hover:bg-[#1c1f26] active:scale-95 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] py-4 px-2 flex flex-col items-center justify-center gap-2 transition-all"
              >
                <div className="w-10 h-10 rounded-[14px] bg-emerald-500/18 border border-emerald-400/25 flex items-center justify-center text-emerald-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm14 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                  </svg>
                </div>
                <span className="text-[11.5px] font-semibold text-white/90 tracking-tight truncate">
                  {lang === 'en' ? 'Pay / QRIS' : 'Bayar / QRIS'}
                </span>
              </button>

              <Link
                href="/smart-odo"
                className="rounded-[24px] bg-[#15171c]/85 hover:bg-[#1c1f26] active:scale-95 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] py-4 px-2 flex flex-col items-center justify-center gap-2 transition-all"
              >
                <div className="w-10 h-10 rounded-[14px] bg-sky-500/18 border border-sky-400/25 flex items-center justify-center text-sky-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <span className="text-[11.5px] font-semibold text-white/90 tracking-tight truncate">
                  Smart Odo
                </span>
              </Link>

              <Link
                href="/add-vehicle"
                className="rounded-[24px] bg-[#15171c]/85 hover:bg-[#1c1f26] active:scale-95 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] py-4 px-2 flex flex-col items-center justify-center gap-2 transition-all"
              >
                <div className="w-10 h-10 rounded-[14px] bg-rose-500/18 border border-rose-400/25 flex items-center justify-center text-rose-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <span className="text-[11.5px] font-semibold text-white/90 tracking-tight truncate">
                  Bore Up
                </span>
              </Link>
            </div>
          </section>

          {/* === SECTION 5: DAILY MISSION WIDGET === */}
          <section className="px-5">
            <div
              className={`rounded-[26px] p-5 border backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_16px_36px_rgba(0,0,0,0.4)] relative overflow-hidden transition-colors ${
                isChallengeComplete
                  ? 'bg-gradient-to-br from-emerald-900/55 via-teal-950/70 to-[#111518] border-emerald-400/30'
                  : 'bg-gradient-to-br from-fuchsia-950/55 via-[#1c1329]/80 to-[#141419] border-fuchsia-400/20'
              }`}
            >
              <div className="flex justify-between items-center mb-3 relative z-10">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center ${
                      isChallengeComplete
                        ? 'bg-emerald-400/20 text-emerald-300'
                        : 'bg-fuchsia-500/20 text-fuchsia-300'
                    }`}
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </span>
                  <h3 className="text-[14px] font-semibold text-white tracking-tight">
                    {lang === 'en' ? 'Daily Mission' : 'Misi Harian'}
                  </h3>
                </div>

                {!dailyChallenge ? (
                  <button
                    onClick={() => setShowChallengeModal(true)}
                    className="text-[11.5px] bg-white/12 hover:bg-white/20 active:scale-95 text-white px-3.5 py-1.5 rounded-full font-semibold border border-white/15 transition-all"
                  >
                    {lang === 'en' ? 'Set Target' : 'Atur Target'}
                  </button>
                ) : (
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full tabular-nums ${
                      isChallengeComplete
                        ? 'bg-emerald-400/20 text-emerald-300'
                        : 'bg-fuchsia-400/20 text-fuchsia-200'
                    }`}
                  >
                    {challengeProgress.toFixed(0)}%
                  </span>
                )}
              </div>

              {dailyChallenge ? (
                <div className="relative z-10">
                  <div className="flex justify-between items-baseline mb-2.5">
                    <p className="text-[22px] font-bold tracking-tight tabular-nums text-white">
                      {formatRupiah(todaySavings)}
                    </p>
                    <p className="text-[12px] text-white/45 font-medium tabular-nums">
                      / {formatRupiah(dailyChallenge.target)}
                    </p>
                  </div>

                  <div className="w-full bg-black/40 rounded-full h-2 overflow-hidden mb-2">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ease-out ${
                        isChallengeComplete
                          ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.75)]'
                          : 'bg-gradient-to-r from-fuchsia-400 to-purple-400'
                      }`}
                      style={{ width: `${challengeProgress}%` }}
                    />
                  </div>

                  <p
                    className={`text-[11.5px] font-medium ${
                      isChallengeComplete ? 'text-emerald-300' : 'text-white/50'
                    }`}
                  >
                    {isChallengeComplete
                      ? lang === 'en'
                        ? 'Mission accomplished! Great work today.'
                        : 'Misi selesai! Kerja bagus hari ini.'
                      : lang === 'en'
                        ? 'Keep saving to hit your daily target.'
                        : 'Terus menabung untuk menyelesaikan target hari ini.'}
                  </p>
                </div>
              ) : (
                <p className="text-[12.5px] text-white/55 leading-relaxed relative z-10">
                  {lang === 'en'
                    ? 'No active savings mission yet. Set a small daily goal to build consistency.'
                    : 'Belum ada misi tabungan hari ini. Pasang target harian kecil agar makin konsisten.'}
                </p>
              )}
            </div>
          </section>

          {/* === SECTION 6: PERSONAL ACCOUNTS (APPLE WALLET STACK) === */}
          <section className="px-5">
            <div className="flex justify-between items-center mb-3.5 px-1">
              <h3 className="text-[16px] font-semibold tracking-tight text-white">
                {lang === 'en' ? 'Personal Accounts' : 'Rekening Pribadi'}
              </h3>
              <button
                onClick={() => setShowAddBankModal(true)}
                className="text-[12.5px] text-[#3898FF] hover:text-sky-300 font-medium flex items-center gap-1 transition"
              >
                <span>+ {lang === 'en' ? 'Add' : 'Tambah'}</span>
              </button>
            </div>

            {bankAccounts.length === 0 ? (
              <div className="w-full rounded-[24px] bg-[#16161a]/70 backdrop-blur-xl p-6 border border-white/[0.08] flex items-center justify-center gap-2.5 text-white/45 text-[13px]">
                <svg className="w-5 h-5 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
                {lang === 'en'
                  ? 'No saved accounts yet'
                  : 'Belum ada rekening tersimpan'}
              </div>
            ) : (
              <div
                className="relative w-full"
                style={{ height: `${bankStackHeight}px` }}
              >
                {bankAccounts.map((bank: any, index: number) => {
                  const offset =
                    (index - activeBankCard + bankAccounts.length) %
                    bankAccounts.length;
                  const clampedOffset = Math.min(offset, 3);
                  const scale = 1 - clampedOffset * 0.045;
                  const translateY = clampedOffset * 18;
                  const zIndex = 20 - offset;
                  const brightness = 1 - clampedOffset * 0.14;

                  return (
                    <div
                      key={bank.id}
                      onClick={() => setActiveBankCard(index)}
                      className={`absolute top-0 left-0 right-0 h-[116px] w-full bg-gradient-to-br ${bankGradients[index % bankGradients.length]} rounded-[26px] p-5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_16px_36px_rgba(0,0,0,0.5)] border cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] flex justify-between items-center overflow-hidden`}
                      style={{
                        zIndex,
                        transform: `scale(${scale}) translateY(${translateY}px)`,
                        filter: `brightness(${brightness})`,
                      }}
                    >
                      <div className="pointer-events-none absolute top-0 inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent" />
                      <div className="flex flex-col min-w-0 flex-1 pr-3 relative z-10">
                        <span className="text-[11px] text-white/55 font-semibold uppercase tracking-wider mb-1">
                          {bank.bankName}
                        </span>
                        <p className="text-[19px] font-bold text-white tracking-widest tabular-nums truncate">
                          {bank.accountNumber}
                        </p>
                        <p className="text-[10.5px] text-white/45 font-medium truncate uppercase mt-1">
                          {bank.accountName}
                        </p>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyBank(bank);
                        }}
                        aria-label="Copy Account"
                        className="w-10 h-10 rounded-full bg-white/[0.1] hover:bg-white/[0.2] active:scale-90 text-white/90 flex items-center justify-center shrink-0 transition border border-white/15 relative z-10"
                      >
                        <svg className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* === SECTION 7: SAVINGS TARGETS === */}
          {savingsEntries.length > 0 && (
            <section className="px-5">
              <div className="flex justify-between items-center mb-3.5 px-1">
                <h3 className="text-[16px] font-semibold tracking-tight text-white">
                  {lang === 'en' ? 'Savings Targets' : 'Target Tabungan'}
                </h3>
                <span className="text-[11px] font-medium bg-white/[0.08] text-white/70 px-2.5 py-0.5 rounded-full">
                  {savingsEntries.length} {lang === 'en' ? 'Goals' : 'Target'}
                </span>
              </div>

              <div
                className="relative w-full"
                style={{ height: `${savingsStackHeight}px` }}
              >
                {savingsEntries.map(
                  ([goalName, data]: [string, any], index: number) => {
                    const offset =
                      (index - activeSavingsIndex + savingsEntries.length) %
                      savingsEntries.length;
                    const clampedOffset = Math.min(offset, 3);
                    const scale = 1 - clampedOffset * 0.045;
                    const translateY = clampedOffset * 18;
                    const zIndex = 20 - offset;
                    const brightness = 1 - clampedOffset * 0.14;
                    const percentage = Math.min(
                      (data.current / data.target) * 100,
                      100
                    );

                    return (
                      <div
                        key={goalName}
                        onClick={() => setActiveSavingsIndex(index)}
                        className={`absolute top-0 left-0 right-0 h-[122px] w-full bg-gradient-to-br ${savingsGradients[index % savingsGradients.length]} rounded-[26px] p-5 border shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_16px_36px_rgba(0,0,0,0.5)] cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col justify-center`}
                        style={{
                          zIndex,
                          transform: `scale(${scale}) translateY(${translateY}px)`,
                          filter: `brightness(${brightness})`,
                        }}
                      >
                        <div className="flex justify-between items-center mb-2.5">
                          <p className="text-[15px] font-semibold text-white truncate pr-2 capitalize">
                            {goalName}
                          </p>
                          <span className="text-[11.5px] font-semibold bg-white/15 text-white px-2.5 py-0.5 rounded-full tabular-nums">
                            {percentage.toFixed(0)}%
                          </span>
                        </div>
                        <div className="w-full bg-black/35 rounded-full h-2 overflow-hidden mb-2">
                          <div
                            className="bg-white h-full rounded-full transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(255,255,255,0.6)]"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                        <p className="text-[11.5px] text-white/85 text-right font-medium tabular-nums">
                          {formatRupiah(data.current)}{" "}
                          <span className="text-white/45">
                            / {formatRupiah(data.target)}
                          </span>
                        </p>
                      </div>
                    );
                  }
                )}
              </div>
            </section>
          )}

          {/* === SECTION 8: YOUR VEHICLES === */}
          <section className="px-5">
            <div className="flex justify-between items-center mb-3.5 px-1">
              <h3 className="text-[16px] font-semibold tracking-tight text-white">
                {lang === 'en' ? 'Your Vehicles' : 'Kendaraan Anda'}
              </h3>
              <Link
                href="/add-vehicle"
                className="text-[12.5px] text-[#3898FF] hover:text-sky-300 font-medium transition"
              >
                + {lang === 'en' ? 'New' : 'Baru'}
              </Link>
            </div>

            {vehicles.length === 0 ? (
              <div className="w-full h-[140px] rounded-[26px] bg-[#16161a]/70 backdrop-blur-xl p-6 flex flex-col items-center justify-center text-white/45 text-[13px] border border-white/[0.08]">
                <svg className="w-7 h-7 mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                {lang === 'en' ? 'No vehicles yet' : 'Belum ada kendaraan'}
              </div>
            ) : (
              <div
                className="relative w-full"
                style={{ height: `${vehicleStackHeight}px` }}
              >
                {vehicles.map((v: any, index: number) => {
                  const offset =
                    (index - activeVehicleCard + vehicles.length) %
                    vehicles.length;
                  const clampedOffset = Math.min(offset, 3);
                  const stats = allVehicleStats[v.plate] || {
                    kml: '0.0',
                    highestOdo: 0,
                    remainingOil: 0,
                    hasOilData: false,
                  };
                  const scale = 1 - clampedOffset * 0.045;
                  const translateY = clampedOffset * 18;
                  const zIndex = 20 - offset;
                  const brightness = 1 - clampedOffset * 0.14;

                  return (
                    <div
                      key={v.plate}
                      onClick={() => setActiveVehicleCard(index)}
                      className={`absolute top-0 left-0 right-0 h-[160px] w-full bg-gradient-to-br ${vehicleGradients[index % vehicleGradients.length]} rounded-[28px] p-5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_18px_40px_rgba(0,0,0,0.5)] border cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col justify-between overflow-hidden`}
                      style={{
                        zIndex,
                        transform: `scale(${scale}) translateY(${translateY}px)`,
                        filter: `brightness(${brightness})`,
                      }}
                    >
                      <div className="pointer-events-none absolute top-0 inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent" />

                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-white text-[14.5px] leading-tight">
                            {v.name}
                          </p>
                          <p className="text-[11px] text-white/55 tabular-nums mt-0.5">
                            {stats.highestOdo.toLocaleString('id-ID')} KM
                          </p>
                        </div>
                        <Link
                          href={`/vehicle?plate=${v.plate}`}
                          onClick={(e) => e.stopPropagation()}
                          className="bg-white/15 hover:bg-white/25 backdrop-blur-md px-3 py-1.5 rounded-full text-[11px] font-semibold text-white border border-white/15 transition z-30 relative"
                        >
                          + Update
                        </Link>
                      </div>

                      <div>
                        <p className="text-[22px] font-bold text-white tracking-widest mb-2 tabular-nums">
                          {v.plate}
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] bg-black/28 border border-white/10 px-2.5 py-1 rounded-full text-white/85 flex items-center gap-1.5 tabular-nums">
                            <svg className="w-3 h-3 text-sky-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                            {stats.kml} km/L
                          </span>
                          <span
                            className={`text-[11px] bg-black/28 border border-white/10 px-2.5 py-1 rounded-full flex items-center gap-1.5 tabular-nums ${
                              stats.hasOilData && stats.remainingOil <= 500
                                ? 'text-rose-300 font-semibold border-rose-400/30'
                                : 'text-white/85'
                            }`}
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                            </svg>
                            {stats.hasOilData
                              ? `${stats.remainingOil.toLocaleString('id-ID')} km left`
                              : 'No Data'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* === SECTION 9: RECENT TRANSACTIONS (iOS INSET GROUPED LIST) === */}
          <section className="px-5">
            <div className="flex justify-between items-center mb-3.5 px-1">
              <h3 className="text-[16px] font-semibold tracking-tight text-white">
                {lang === 'en' ? 'Recent Transactions' : 'Transaksi Terakhir'}
              </h3>
              <Link
                href="/history"
                className="text-[12.5px] text-[#3898FF] hover:text-sky-300 font-medium transition"
              >
                {lang === 'en' ? 'See All' : 'Lihat Semua'}
              </Link>
            </div>

            {transactions.length === 0 ? (
              <div className="rounded-[26px] bg-[#16161a]/70 backdrop-blur-xl border border-white/[0.08] py-10 px-6 text-center text-[13px] text-white/45">
                {lang === 'en'
                  ? 'No transactions recorded yet.'
                  : 'Belum ada transaksi yang tercatat.'}
              </div>
            ) : (
              <div className="rounded-[28px] bg-[#15161b]/82 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_40px_rgba(0,0,0,0.4)] divide-y divide-white/[0.06] overflow-hidden">
                {transactions.slice(0, 5).map((tx: any) => {
                  const txDate = new Date(tx.date);
                  const timeString = txDate.toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const dateString = txDate.toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                  });

                  let titleText =
                    tx.note ||
                    (tx.type === 'income'
                      ? lang === 'en'
                        ? 'Income'
                        : 'Dana Masuk'
                      : lang === 'en'
                        ? 'Expense'
                        : 'Pengeluaran');
                  if (tx.category === 'Savings' && tx.type === 'expense') {
                    titleText =
                      tx.note ||
                      (lang === 'en'
                        ? 'Savings Withdrawal'
                        : 'Pencairan Tabungan');
                  }

                  let subText = tx.category;
                  if (tx.senderName)
                    subText = `${lang === 'en' ? 'From' : 'Dari'}: ${tx.senderName} · ${tx.category}`;
                  if (tx.receiverName)
                    subText = `${lang === 'en' ? 'To' : 'Ke'}: ${tx.receiverName} · ${tx.category}`;
                  if (tx.investmentPlatform)
                    subText = `${subText} (${tx.investmentPlatform})`;
                  subText = `${subText} · ${
                    tx.paymentMethod === 'Cash'
                      ? 'Cash'
                      : lang === 'en'
                        ? 'Bank'
                        : 'Saldo'
                  }`;

                  return (
                    <div
                      key={tx.id}
                      className="flex justify-between items-center px-4 py-3.5 hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex items-center gap-3.5 flex-1 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-[14px] border flex items-center justify-center shrink-0 ${
                            tx.type === 'income'
                              ? 'bg-emerald-500/12 border-emerald-400/20 text-emerald-300'
                              : 'bg-white/[0.06] border-white/[0.09] text-white/80'
                          }`}
                        >
                          {getIcon(tx.category, tx.type)}
                        </div>
                        <div className="flex flex-col min-w-0 pr-2">
                          <p className="font-medium text-[14px] text-white capitalize truncate">
                            {titleText}
                          </p>
                          <p className="text-[11px] text-white/45 truncate mt-0.5">
                            {subText}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 pl-1">
                        <div className="text-right">
                          <p
                            className={`font-semibold text-[14px] tabular-nums tracking-tight ${
                              tx.type === 'income'
                                ? 'text-emerald-400'
                                : 'text-white/95'
                            }`}
                          >
                            {tx.type === 'expense' ? '-' : '+'}
                            {formatRupiah(tx.amount)}
                          </p>
                          <p className="text-[10px] text-white/35 mt-0.5 tabular-nums">
                            {dateString} · {timeString}
                          </p>
                        </div>

                        <button
                          onClick={() => setDeleteTargetTxId(tx.id)}
                          aria-label={lang === 'en' ? 'Delete' : 'Hapus'}
                          className="w-7 h-7 rounded-full bg-white/[0.04] hover:bg-rose-500/20 text-white/30 hover:text-rose-400 active:scale-90 flex items-center justify-center transition-all"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <Navbar activeMenu="home" />

        <style jsx global>{`
          .hide-scrollbar::-webkit-scrollbar {
            display: none;
          }
          .hide-scrollbar {
            -ms-overflow-style: none;
            scrollbar-width: none;
          }
          @keyframes iosPillIn {
            0% {
              opacity: 0;
              transform: translate(-50%, -14px) scale(0.92);
            }
            100% {
              opacity: 1;
              transform: translate(-50%, 0) scale(1);
            }
          }
          @keyframes iosFadeIn {
            from {
              opacity: 0;
            }
            to {
              opacity: 1;
            }
          }
          .ios-pill-in {
            animation: iosPillIn 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          }
          .ios-fade-in {
            animation: iosFadeIn 0.2s ease-out forwards;
          }
        `}</style>
      </main>
    </div>
  );
}