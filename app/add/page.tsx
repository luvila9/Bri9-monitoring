// @ts-nocheck
"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { db, auth } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, query, where, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Tesseract from 'tesseract.js';

// === IMPORT MESIN BAHASA ===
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
  const [hud, setHud] = useState<{ message: string, type: 'success' | 'error' | 'loading' } | null>(null);
  
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<string>('');

  const [senderReceiverName, setSenderReceiverName] = useState('');
  const [senderReceiverBank, setSenderReceiverBank] = useState('');

  const [receiptBase64, setReceiptBase64] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  // Kategori sudah menyertakan Tabungan, Investasi, Bonus di bagian Pengeluaran (sebagai fitur Pencairan)
  const expenseCategories = ["Food & Drink", "Vehicle Maintenance", "Fuel", "Shopping", "Bills", "Investment", "Savings", "Bonus", "Other"];
  const incomeCategories = ["Salary", "Allowance", "Bonus", "Investment", "Savings", "Other"];
  const currentCategories = type === 'expense' ? expenseCategories : incomeCategories;

  const [investmentPlatform, setInvestmentPlatform] = useState('');
  const [isInvDropdownOpen, setIsInvDropdownOpen] = useState(false);
  const investmentPlatforms = ["Bibit (Reksadana)", "Ajaib (Saham)", "Stockbit (Saham)", "Pluang", "Tokocrypto / Indodax", "Emas Fisik / Antam", "Deposito Bank", "Lainnya"];

  const [salarySource, setSalarySource] = useState('');
  
  const [savingsGoal, setSavingsGoal] = useState('');
  const [savingsTarget, setSavingsTarget] = useState('');
  
  // STATE BARU: Untuk melacak saldo spesifik saat ini
  const [existingSavingsGoals, setExistingSavingsGoals] = useState<{name: string, target: number, current: number}[]>([]);
  const [currentTotalSavingsBalance, setCurrentTotalSavingsBalance] = useState(0);
  const [currentInvestmentBalance, setCurrentInvestmentBalance] = useState(0);
  const [currentBonusBalance, setCurrentBonusBalance] = useState(0);

  const [isSavingsDropdownOpen, setIsSavingsDropdownOpen] = useState(false);
  const [isNewSavings, setIsNewSavings] = useState(true);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => { if (user) setUserUid(user.uid); });
    return () => unsubAuth();
  }, []);

  // MENDENGARKAN SELURUH TRANSAKSI UNTUK MENGHITUNG SALDO REAL-TIME TABUNGAN/INVESTASI
  useEffect(() => {
    if (!userUid) return;
    const qTx = query(collection(db, "transactions"), where("userId", "==", userUid));
    const unsubTx = onSnapshot(qTx, (snapshot) => {
       const goals: Record<string, {target: number, current: number}> = {};
       let invBal = 0;
       let bonBal = 0;
       let savBal = 0; // Melacak TOTAL tabungan

       snapshot.forEach(doc => {
           const data = doc.data();
           const amt = Number(data.amount) || 0;
           
           if (data.category === 'Savings') {
               if (data.type === 'income') savBal += amt; else savBal -= amt;
               
               // JIKA TABUNGAN TIDAK PUNYA NAMA TUJUAN (MISAL DARI DAILY CHALLENGE), MASUKKAN KE "TABUNGAN UMUM"
               const goalName = data.savingsGoal || (lang === 'en' ? 'General Savings' : 'Tabungan Umum');

               if (!goals[goalName]) goals[goalName] = { target: data.savingsTarget || 0, current: 0 };
               if (data.type === 'income') goals[goalName].current += amt;
               else goals[goalName].current -= amt;

               if (data.savingsTarget && data.savingsTarget > goals[goalName].target) {
                   goals[goalName].target = data.savingsTarget;
               }
           } else if (data.category === 'Investment') {
               if (data.type === 'income') invBal += amt; else invBal -= amt;
           } else if (data.category === 'Bonus') {
               if (data.type === 'income') bonBal += amt; else bonBal -= amt;
           }
       });

       const goalsArray = Object.entries(goals).map(([name, data]) => ({name, target: data.target, current: data.current}));
       setExistingSavingsGoals(goalsArray);
       setCurrentTotalSavingsBalance(savBal);
       setCurrentInvestmentBalance(invBal);
       setCurrentBonusBalance(bonBal);

       if (goalsArray.length > 0) setIsNewSavings(false); 
    });
    return () => unsubTx();
  }, [userUid, lang]);

  // RESET FIELD KETIKA BERPINDAH TAB PENGELUARAN/PEMASUKAN
  useEffect(() => { 
    setCategory(''); 
    setSenderReceiverName('');
    setSenderReceiverBank('');
    setSavingsGoal(''); 
    setSavingsTarget('');
  }, [type]);

  useEffect(() => {
    if (category !== 'Investment') setInvestmentPlatform('');
    if (category !== 'Salary') setSalarySource('');
    if (category !== 'Savings') {
      setSavingsGoal(''); setSavingsTarget(''); setIsSavingsDropdownOpen(false);
      if (existingSavingsGoals.length > 0) setIsNewSavings(false); 
      else setIsNewSavings(true);
    }
  }, [category, existingSavingsGoals.length]);

  const showHudMessage = (message: string, type: 'success' | 'error' | 'loading' = 'error') => {
    setHud({ message, type });
    if (type !== 'loading') setTimeout(() => setHud(null), 2500);
  };

  const formatRupiah = (angka: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka);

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
    showHudMessage(lang === 'en' ? "Scanning receipt..." : "Membaca teks di struk...", "loading");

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

        Tesseract.recognize(ocrBase64, 'ind+eng').then(({ data: { text } }) => {
          const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 2);
          
          let extractedAmount = '';
          const amountRegex = /Rp\s*([\d.,]+)/gi;
          let match; let maxAmount = 0;
          while ((match = amountRegex.exec(text)) !== null) {
              const numStr = match[1].replace(/[^0-9]/g, ''); 
              const num = parseInt(numStr, 10);
              if (num > maxAmount) maxAmount = num; 
          }
          if (maxAmount > 0) { extractedAmount = maxAmount.toString(); } 
          else {
             const numbers = text.match(/\d{1,3}(?:[.,]\d{3}){1,}/g);
             if (numbers) {
                const maxNum = Math.max(...numbers.map(n => Number(n.replace(/[.,]/g, ''))));
                if (maxNum > 0) extractedAmount = maxNum.toString();
             }
          }

          let extractedName = '';
          for (let i = 0; i < lines.length; i++) {
              const lineLower = lines[i].toLowerCase();
              if (lineLower.startsWith('ke ') || lineLower === 'ke') {
                  let tempName = lines[i].substring(2).trim();
                  if (!tempName && i + 1 < lines.length) tempName = lines[i+1];
                  extractedName = tempName.replace(/^[^\w]+/, ''); 
                  break;
              } else if (lineLower.includes('penerima') || lineLower.includes('merchant')) {
                  let tempName = lines[i].replace(/.*(penerima|merchant)[\s:]*/i, '').trim();
                  if (!tempName && i + 1 < lines.length) tempName = lines[i+1];
                  extractedName = tempName;
                  break;
              }
          }

          if (!extractedName) {
             const cleanLines = lines.filter(l => {
                 const low = l.toLowerCase();
                 return !low.includes(':') && !low.includes('%') && !low.includes('4g') && !low.includes('lte') && !/^\d+$/.test(l);
             });
             if (cleanLines.length > 0) extractedName = cleanLines[0];
          }

          if (extractedAmount) setAmount(extractedAmount.replace(/\B(?=(\d{3})+(?!\d))/g, "."));
          if (extractedName) setSenderReceiverName(extractedName);
          
          if (extractedAmount || extractedName) showHudMessage(lang === 'en' ? "Data auto-filled!" : "Data Terdeteksi!", "success");
          else showHudMessage(lang === 'en' ? "Could not detect text" : "Teks gagal terdeteksi", "error");
          setIsScanning(false);
        }).catch(err => {
          showHudMessage(lang === 'en' ? "OCR Failed" : "Gagal membaca teks gambar", "error");
          setIsScanning(false);
        });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const removeFile = () => {
    setReceiptBase64(null); setSenderReceiverName(''); setAmount('');
  };

  // MENGAMBIL SALDO SAAT INI UNTUK DITAMPILKAN
  const getSelectedBalance = () => {
     if (category === 'Savings') {
        if (savingsGoal) {
            const goal = existingSavingsGoals.find(g => g.name === savingsGoal);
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
    if (!parsedAmount || parsedAmount <= 0) return showHudMessage(lang === 'en' ? "Enter a valid amount" : "Masukkan nominal yang valid", "error");
    
    if (type === 'mutasi') {
        setIsLoading(true);
        try {
            const sourceMethod = mutasiDirection === 'bank_to_cash' ? 'Transfer' : 'Cash';
            const destMethod = mutasiDirection === 'bank_to_cash' ? 'Cash' : 'Transfer';
            const noteText = note.trim() || (mutasiDirection === 'bank_to_cash' ? (lang === 'en' ? 'Cash Withdrawal' : 'Tarik Tunai ATM/VA') : (lang === 'en' ? 'Cash Deposit' : 'Setor Tunai'));

            await addDoc(collection(db, "transactions"), { type: 'expense', amount: parsedAmount, category: 'Mutasi', note: noteText, receiptUrl: null, date: new Date().toISOString(), createdAt: serverTimestamp(), userId: auth.currentUser?.uid, paymentMethod: sourceMethod });
            await addDoc(collection(db, "transactions"), { type: 'income', amount: parsedAmount, category: 'Mutasi', note: noteText, receiptUrl: null, date: new Date().toISOString(), createdAt: serverTimestamp(), userId: auth.currentUser?.uid, paymentMethod: destMethod });

            showHudMessage(lang === 'en' ? "Mutation Successful!" : "Mutasi Saldo Berhasil!", "success"); setTimeout(() => router.push('/'), 1500);
        } catch (e) { showHudMessage(lang === 'en' ? "Failed to save mutation." : "Gagal menyimpan mutasi.", "error"); } finally { setIsLoading(false); }
        return;
    }

    if (!category) return showHudMessage(lang === 'en' ? "Category is required!" : "Kategori transaksi wajib dipilih!", "error");
    
    // === VALIDASI ANTI-JEBOL SAAT PENCAIRAN TABUNGAN/INVESTASI ===
    if (type === 'expense') {
       if (category === 'Savings') {
          const maxBal = getSelectedBalance();
          if (parsedAmount > maxBal) return showHudMessage(lang === 'en' ? "Insufficient savings balance!" : "Saldo tabungan tidak cukup!", "error");
       } else if (category === 'Investment') {
          if (parsedAmount > currentInvestmentBalance) return showHudMessage(lang === 'en' ? "Insufficient investment balance!" : "Saldo investasi tidak cukup!", "error");
       } else if (category === 'Bonus') {
          if (parsedAmount > currentBonusBalance) return showHudMessage(lang === 'en' ? "Insufficient bonus balance!" : "Saldo bonus tidak cukup!", "error");
       }
    }

    if (category === 'Investment' && !investmentPlatform && type === 'income') return showHudMessage(lang === 'en' ? "Investment platform is required!" : "Platform investasi wajib dipilih!", "error");
    if (category === 'Salary' && !salarySource.trim() && !senderReceiverName.trim()) return showHudMessage(lang === 'en' ? "Sender Name/Company is required!" : "Nama Pengirim/Perusahaan wajib diisi!", "error");
    
    if (category === 'Savings') {
       if (!savingsGoal.trim()) return showHudMessage(lang === 'en' ? "Savings goal is required!" : "Tujuan Tabungan wajib dipilih/diisi!", "error");
       if (isNewSavings && !savingsTarget && type === 'income') return showHudMessage(lang === 'en' ? "Savings target is required!" : "Target Tabungan wajib diisi!", "error");
    }
    
    if (!note.trim()) return showHudMessage(lang === 'en' ? "Description is required!" : "Deskripsi transaksi wajib diisi!", "error");

    setIsLoading(true);
    try {
      const extraData: any = {};
      if (category === 'Investment' && type === 'income') extraData.investmentPlatform = investmentPlatform;
      if (category === 'Salary') extraData.salarySource = salarySource || senderReceiverName;
      if (category === 'Savings') {
          extraData.savingsGoal = savingsGoal;
          if (type === 'income' && savingsTarget) extraData.savingsTarget = Number(savingsTarget.replace(/\./g, ''));
      }

      if (type === 'income') {
          if (senderReceiverName.trim()) extraData.senderName = senderReceiverName.trim();
          if (senderReceiverBank.trim() && paymentMethod === 'Transfer') extraData.senderBank = senderReceiverBank.trim();
      } else if (type === 'expense') {
          if (senderReceiverName.trim()) extraData.receiverName = senderReceiverName.trim();
          if (senderReceiverBank.trim() && paymentMethod === 'Transfer') extraData.receiverBank = senderReceiverBank.trim();
      }

      await addDoc(collection(db, "transactions"), {
        type: type, 
        amount: parsedAmount, 
        category: category, 
        note: note, 
        receiptUrl: receiptBase64,
        date: new Date().toISOString(), 
        createdAt: serverTimestamp(), 
        userId: auth.currentUser?.uid, 
        paymentMethod: paymentMethod, 
        ...extraData 
      });

      showHudMessage(lang === 'en' ? "Data saved successfully!" : "Data berhasil disimpan!", "success");
      setTimeout(() => router.push('/'), 1500);
    } catch (error) { 
        showHudMessage(lang === 'en' ? "Failed to save data." : "Gagal menyimpan data.", "error"); 
    } finally { 
        setIsLoading(false); 
    }
  };

  // FILTER TABUNGAN YANG BISA DICAIRKAN (YANG SALDONYA DI ATAS 0)
  const withdrawableGoals = existingSavingsGoals.filter(g => g.current > 0);

  return (
    <main className="min-h-screen bg-black text-white font-sans p-6 pb-24 relative flex flex-col">
      
      {hud && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none bg-black/40 backdrop-blur-[2px] transition-all duration-300">
           <div className="bg-[#1c1c1e]/80 backdrop-blur-xl border border-white/10 p-8 rounded-[2.5rem] shadow-2xl flex flex-col items-center justify-center gap-4 animate-in zoom-in-90 fade-in duration-300 min-w-[160px] max-w-[200px]">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center ${hud.type === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                 {hud.type === 'success' ? <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7"/></svg> : hud.type === 'loading' ? <svg className="animate-spin h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> : <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12"/></svg>}
              </div>
              <p className="text-white font-semibold text-sm text-center tracking-wide">{hud.message}</p>
           </div>
        </div>
      )}

      <header className="flex items-center mb-10 pt-2">
        <Link href="/"><button className="w-11 h-11 bg-[#1c1c1e] rounded-full flex items-center justify-center border border-gray-800 mr-4 hover:bg-gray-800 transition"><svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button></Link>
        <h1 className="text-xl font-medium tracking-wide">{lang === 'en' ? 'Add Transaction' : 'Tambah Transaksi'}</h1>
      </header>

      <div className="flex bg-[#1c1c1e] rounded-full p-1.5 mb-10 border border-white/5 shadow-inner mx-auto w-full max-w-[320px]">
        <button onClick={() => setType('expense')} className={`flex-1 py-3 rounded-full text-[12px] font-bold transition-all ${type === 'expense' ? 'bg-white text-black shadow-lg scale-[1.02]' : 'text-gray-400 hover:text-white'}`}>Expense</button>
        <button onClick={() => setType('income')} className={`flex-1 py-3 rounded-full text-[12px] font-bold transition-all ${type === 'income' ? 'bg-white text-black shadow-lg scale-[1.02]' : 'text-gray-400 hover:text-white'}`}>Income</button>
        <button onClick={() => setType('mutasi')} className={`flex-1 py-3 rounded-full text-[12px] font-bold transition-all ${type === 'mutasi' ? 'bg-white text-black shadow-lg scale-[1.02]' : 'text-gray-400 hover:text-white'}`}>{lang === 'en' ? 'Transfer' : 'Tukar Saldo'}</button>
      </div>

      <div className="flex flex-col flex-1 gap-7 animate-in fade-in duration-300">
        
        <div className="flex flex-col items-center justify-center py-2 relative">
          <p className="text-blue-400 text-sm mb-3 font-semibold tracking-widest uppercase">{lang === 'en' ? 'Amount' : 'Nominal'}</p>
          <div className="flex items-center gap-3 relative z-20">
            <span className="text-4xl font-semibold text-gray-500">Rp</span>
            <input type="text" inputMode="numeric" value={amount} onChange={handleAmountChange} placeholder="0" className="bg-transparent text-[4rem] font-bold text-white w-full text-center outline-none placeholder-gray-800 tracking-tight appearance-none"/>
          </div>
        </div>

        <div className="bg-[#1c1c1e] rounded-[2.5rem] p-6 border border-white/5 flex flex-col gap-5 shadow-2xl mt-auto relative z-30">
          
          {type === 'mutasi' && (
             <div className="flex bg-[#262629] rounded-2xl p-1 border border-white/5">
                <button type="button" onClick={() => setMutasiDirection('bank_to_cash')} className={`flex-1 py-3 rounded-xl text-[11px] font-bold transition-all flex flex-col items-center justify-center gap-1 ${mutasiDirection === 'bank_to_cash' ? 'bg-emerald-500/10 text-emerald-400 shadow-sm border border-emerald-500/20' : 'text-gray-500 hover:text-gray-300'}`}>
                   <span className="text-xl mb-1">🏧</span> {lang === 'en' ? 'Withdraw Cash' : 'Tarik Tunai (Ke Cash)'}
                </button>
                <button type="button" onClick={() => setMutasiDirection('cash_to_bank')} className={`flex-1 py-3 rounded-xl text-[11px] font-bold transition-all flex flex-col items-center justify-center gap-1 ${mutasiDirection === 'cash_to_bank' ? 'bg-blue-500/10 text-blue-400 shadow-sm border border-blue-500/20' : 'text-gray-500 hover:text-gray-300'}`}>
                   <span className="text-xl mb-1">🏦</span> {lang === 'en' ? 'Deposit Cash' : 'Setor Tunai (Ke Bank)'}
                </button>
             </div>
          )}

          {type !== 'mutasi' && (
             <div className="flex bg-[#262629] rounded-2xl p-1 border border-white/5">
                <button type="button" onClick={() => setPaymentMethod('Cash')} className={`flex-1 py-3 rounded-xl text-[13px] font-bold transition-all flex items-center justify-center gap-2 ${paymentMethod === 'Cash' ? 'bg-emerald-500/10 text-emerald-400 shadow-sm border border-emerald-500/20' : 'text-gray-500 hover:text-gray-300'}`}>
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/></svg> {lang === 'en' ? 'Cash' : 'Uang Cash'}
                </button>
                <button type="button" onClick={() => setPaymentMethod('Transfer')} className={`flex-1 py-3 rounded-xl text-[13px] font-bold transition-all flex items-center justify-center gap-2 ${paymentMethod === 'Transfer' ? 'bg-blue-500/10 text-blue-400 shadow-sm border border-blue-500/20' : 'text-gray-500 hover:text-gray-300'}`}>
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"/></svg> {lang === 'en' ? 'Transfer / Wallet' : 'Transfer / E-Wallet'}
                </button>
             </div>
          )}

          {/* === FORM UPLOAD STRUK/INVOICE & AUTO-SCAN === */}
          {type !== 'mutasi' && (
             <div>
               <label className="text-xs text-gray-500 ml-1 mb-2 block font-medium">
                  {lang === 'en' ? 'Receipt Photo / Screenshot (Auto-Scan)' : 'Foto Struk / Screenshot (Auto-Scan)'}
               </label>
               {!receiptBase64 ? (
                 <label className={`flex flex-col items-center justify-center w-full h-28 bg-[#262629] border-2 border-dashed ${isScanning ? 'border-blue-500 opacity-70' : 'border-gray-600'} rounded-2xl cursor-pointer hover:border-blue-500 hover:bg-[#2a2a2d] transition-colors`}>
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                       {isScanning ? (
                         <>
                            <svg className="animate-spin h-7 w-7 mb-2 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                            <p className="text-xs text-blue-400 font-medium">{lang === 'en' ? 'Extracting text...' : 'Sedang membaca teks...'}</p>
                         </>
                       ) : (
                         <>
                            <svg className="w-7 h-7 mb-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                            <p className="text-xs text-gray-500 font-medium">{lang === 'en' ? 'Tap to upload image' : 'Ketuk untuk upload gambar'}</p>
                         </>
                       )}
                    </div>
                    <input type="file" accept="image/*" className="hidden" disabled={isScanning} onChange={handleFileChange} />
                 </label>
               ) : (
                 <div className="relative w-full h-40 rounded-2xl overflow-hidden border border-white/10 group shadow-md">
                    <img src={receiptBase64} alt="Receipt Preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                       <button type="button" onClick={removeFile} className="bg-red-500 text-white p-3 rounded-full shadow-xl hover:bg-red-600 transition-transform hover:scale-110">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                       </button>
                    </div>
                 </div>
               )}
             </div>
          )}

          {/* === FORM PENGIRIM / PENERIMA === */}
          {type !== 'mutasi' && (
            <div className="flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200 pt-2">
               <div>
                 <label className="text-xs text-gray-500 ml-1 mb-2 block font-medium">
                    {type === 'expense' 
                      ? (lang === 'en' ? 'Receiver / Merchant Name' : 'Nama Penerima / Toko') 
                      : (lang === 'en' ? 'Sender / Source Name' : 'Nama Pengirim / Sumber')
                    }
                 </label>
                 <div className="flex items-center gap-3 bg-[#262629] rounded-2xl p-4 border border-transparent focus-within:border-gray-500 transition-colors">
                    <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                    <input type="text" value={senderReceiverName} onChange={(e) => setSenderReceiverName(e.target.value)} placeholder={type === 'expense' ? (lang === 'en' ? "e.g., PLN / Tokopedia / John" : "e.g., PLN / Indomaret / Budi") : (lang === 'en' ? "e.g., Google Inc / John" : "e.g., PT. Makmur / Budi")} className="bg-transparent text-white font-medium w-full outline-none placeholder-gray-500"/>
                 </div>
               </div>

               {paymentMethod === 'Transfer' && (
                  <div>
                    <label className="text-xs text-gray-500 ml-1 mb-2 block font-medium">
                       {type === 'expense' 
                         ? (lang === 'en' ? 'Receiver Bank (Optional)' : 'Bank Penerima (Opsional)') 
                         : (lang === 'en' ? 'Sender Bank (Optional)' : 'Bank Pengirim (Opsional)')
                       }
                    </label>
                    <div className="flex items-center gap-3 bg-[#262629] rounded-2xl p-4 border border-transparent focus-within:border-gray-500 transition-colors">
                       <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3-3v8a3 3 0 003 3z" /></svg>
                       <input type="text" value={senderReceiverBank} onChange={(e) => setSenderReceiverBank(e.target.value)} placeholder="e.g., BCA / Mandiri / GoPay" className="bg-transparent text-white font-medium w-full outline-none placeholder-gray-500"/>
                    </div>
                  </div>
               )}
            </div>
          )}

          {type !== 'mutasi' && (
             <div className="relative z-30 pt-2">
               <label className="text-xs text-gray-500 ml-1 mb-2 block font-medium">{lang === 'en' ? 'Select Category' : 'Pilih Kategori'} <span className="text-red-500">*</span></label>
               <button type="button" onClick={() => setIsDropdownOpen(!isDropdownOpen)} className={`w-full bg-[#262629] p-4 rounded-2xl flex justify-between items-center text-[15px] border border-transparent focus:border-gray-600 transition-colors font-medium ${category ? 'text-white' : 'text-gray-500'}`}>
                 {category || (lang === 'en' ? 'Select Category...' : 'Pilih Kategori...')} <svg className={`w-4 h-4 text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
               </button>
               {isDropdownOpen && (
                 <div className="absolute z-40 w-full mt-2 bg-[#2a2a2d] border border-gray-700/50 rounded-2xl overflow-hidden shadow-2xl max-h-48 overflow-y-auto">
                   {currentCategories.map((cat: string, index: number) => (
                     <div key={index} onClick={() => { setCategory(cat); setIsDropdownOpen(false); }} className="p-4 text-[14px] font-medium text-gray-200 hover:bg-[#38383c] hover:text-white cursor-pointer transition-colors border-b border-gray-700/50 last:border-0">{cat}</div>
                   ))}
                 </div>
               )}
             </div>
          )}

          {/* ==================================================== */}
          {/* TAMPILAN SALDO SAAT PENCAIRAN TABUNGAN / INVESTASI   */}
          {/* ==================================================== */}
          {(type === 'expense' && ['Savings', 'Investment', 'Bonus'].includes(category)) && (
            <div className="animate-in fade-in zoom-in-95 duration-200">
              <div className="bg-blue-500/10 border border-blue-500/30 p-4 rounded-2xl mt-1 mb-2 flex items-center gap-4">
                 <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
                 </div>
                 <div>
                    <p className="text-[10px] text-blue-300/80 font-bold uppercase tracking-wider mb-0.5">
                       {category === 'Savings' ? (savingsGoal ? (lang === 'en' ? 'Selected Goal Balance' : 'Saldo Tabungan Terpilih') : (lang === 'en' ? 'Total Savings Available' : 'Total Saldo Tabungan')) : category === 'Investment' ? (lang === 'en' ? 'Total Investment' : 'Total Portofolio') : (lang === 'en' ? 'Bonus Balance' : 'Saldo Bonus')}
                    </p>
                    <p className="text-xl font-bold text-blue-400">
                       {formatRupiah(getSelectedBalance())}
                    </p>
                 </div>
              </div>
              <p className="text-[10.5px] text-gray-400 mt-2 text-center font-medium bg-[#262629] p-2 rounded-lg">
                💡 {lang === 'en' ? 'This amount will be moved to your Main Balance.' : 'Uang ini akan otomatis dicairkan & masuk ke Saldo Utama Anda.'}
              </p>
            </div>
          )}

          {category === 'Investment' && type === 'income' && (
             <div className="relative z-20 mt-[-10px] animate-in fade-in slide-in-from-top-2 duration-200">
               <label className="text-xs text-gray-500 ml-1 mb-2 block font-medium">{lang === 'en' ? 'Investment Platform' : 'Platform Investasi'} <span className="text-red-500">*</span></label>
               <button type="button" onClick={() => setIsInvDropdownOpen(!isInvDropdownOpen)} className={`w-full bg-blue-900/20 p-4 rounded-2xl flex justify-between items-center text-[15px] border border-blue-500/20 transition-colors font-medium ${investmentPlatform ? 'text-blue-100' : 'text-blue-400/50'}`}>
                 {investmentPlatform || (lang === 'en' ? 'Select Platform...' : 'Pilih Platform...')} <svg className={`w-4 h-4 text-blue-400 transition-transform ${isInvDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
               </button>
               {isInvDropdownOpen && (
                 <div className="absolute z-40 w-full mt-2 bg-[#1c2c4c] border border-blue-500/30 rounded-2xl overflow-hidden shadow-2xl max-h-48 overflow-y-auto">
                   {investmentPlatforms.map((plat, index) => (
                     <div key={index} onClick={() => { setInvestmentPlatform(plat); setIsInvDropdownOpen(false); }} className="p-4 text-[14px] font-medium text-blue-100 hover:bg-blue-600/50 hover:text-white cursor-pointer transition-colors border-b border-blue-500/20 last:border-0">{plat}</div>
                   ))}
                 </div>
               )}
             </div>
          )}

          {category === 'Salary' && (
             <div className="relative z-20 mt-[-10px] animate-in fade-in slide-in-from-top-2 duration-200">
               <label className="text-xs text-gray-500 ml-1 mb-2 block font-medium">{lang === 'en' ? 'Company / Institution Name' : 'Nama Perusahaan / Instansi'} <span className="text-red-500">*</span></label>
               <input type="text" value={salarySource} onChange={(e) => setSalarySource(e.target.value)} placeholder={lang === 'en' ? "Example: Google Inc" : "Contoh: PT. Sumber Makmur"} className="w-full bg-[#262629] text-white p-4 rounded-2xl outline-none border border-transparent focus:border-green-500/50 text-[15px] font-medium transition-colors" />
             </div>
          )}

          {/* ==================================================== */}
          {/* TABUNGAN: INPUT VS DROPDOWN (LOGIKA PENCAIRAN DIKUNCI) */}
          {/* ==================================================== */}
          {category === 'Savings' && (
             <div className="relative z-20 mt-[-10px] animate-in fade-in slide-in-from-top-2 duration-200 flex flex-col gap-5">
               <div className="relative">
                 <label className="text-xs text-gray-500 ml-1 mb-2 block font-medium">
                    {type === 'expense' ? (lang === 'en' ? 'Withdraw from Goal' : 'Cairkan dari Tabungan') : (lang === 'en' ? 'Savings Goal' : 'Tujuan Tabungan')}
                    <span className="text-red-500">*</span>
                 </label>
                 
                 {type === 'expense' ? (
                    // JIKA SEDANG PENCAIRAN (EXPENSE), HANYA TAMPILKAN TABUNGAN YANG ADA UANGNYA!
                    withdrawableGoals.length > 0 ? (
                       <>
                         <button type="button" onClick={() => setIsSavingsDropdownOpen(!isSavingsDropdownOpen)} className={`w-full bg-[#262629] p-4 rounded-2xl flex justify-between items-center text-[15px] border border-transparent focus:border-teal-500/50 transition-colors font-medium ${savingsGoal ? 'text-white' : 'text-gray-500'}`}>
                           {savingsGoal || (lang === 'en' ? 'Select Existing Goal...' : 'Pilih Tabungan yang Akan Dicairkan...')} <svg className={`w-4 h-4 text-gray-400 transition-transform ${isSavingsDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                         </button>
                         {isSavingsDropdownOpen && (
                           <div className="absolute z-40 w-full mt-2 bg-[#2a2a2d] border border-gray-700/50 rounded-2xl overflow-hidden shadow-2xl max-h-48 overflow-y-auto">
                             {withdrawableGoals.map((goal, idx) => (
                               <div key={idx} onClick={() => { 
                                   setSavingsGoal(goal.name); 
                                   setIsSavingsDropdownOpen(false); 
                               }} className="p-4 text-[14px] font-medium text-gray-200 hover:bg-[#38383c] hover:text-white cursor-pointer transition-colors border-b border-gray-700/50">
                                 {goal.name} <span className="text-xs text-gray-500 ml-1">(Sisa: {formatRupiah(goal.current)})</span>
                               </div>
                             ))}
                           </div>
                         )}
                       </>
                    ) : (
                       <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-2xl text-sm text-center">
                          {lang === 'en' ? 'No savings available to withdraw.' : 'Belum ada tabungan yang bisa dicairkan.'}
                       </div>
                    )
                 ) : (
                    // JIKA SEDANG MENABUNG (INCOME), BISA MEMILIH ATAU MEMBUAT BARU
                    !isNewSavings && existingSavingsGoals.length > 0 ? (
                       <>
                         <button type="button" onClick={() => setIsSavingsDropdownOpen(!isSavingsDropdownOpen)} className={`w-full bg-[#262629] p-4 rounded-2xl flex justify-between items-center text-[15px] border border-transparent focus:border-teal-500/50 transition-colors font-medium ${savingsGoal ? 'text-white' : 'text-gray-500'}`}>
                           {savingsGoal || (lang === 'en' ? 'Select Existing Goal...' : 'Pilih Target yang Sudah Ada...')} <svg className={`w-4 h-4 text-gray-400 transition-transform ${isSavingsDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                         </button>
                         {isSavingsDropdownOpen && (
                           <div className="absolute z-40 w-full mt-2 bg-[#2a2a2d] border border-gray-700/50 rounded-2xl overflow-hidden shadow-2xl max-h-48 overflow-y-auto">
                             {existingSavingsGoals.map((goal, idx) => (
                               <div key={idx} onClick={() => { 
                                   setSavingsGoal(goal.name); 
                                   setSavingsTarget(goal.target.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")); 
                                   setIsSavingsDropdownOpen(false); 
                               }} className="p-4 text-[14px] font-medium text-gray-200 hover:bg-[#38383c] hover:text-white cursor-pointer transition-colors border-b border-gray-700/50">
                                 {goal.name}
                               </div>
                             ))}
                             <div onClick={() => { setSavingsGoal(''); setSavingsTarget(''); setIsSavingsDropdownOpen(false); setIsNewSavings(true); }} className="p-4 text-[14px] font-bold text-teal-400 hover:bg-[#38383c] hover:text-teal-300 cursor-pointer transition-colors flex items-center gap-2">
                               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"/></svg> {lang === 'en' ? 'Create New Goal' : 'Buat Target Baru'}
                             </div>
                           </div>
                         )}
                       </>
                    ) : (
                       <div className="flex items-center gap-2">
                         <input type="text" value={savingsGoal} onChange={(e) => setSavingsGoal(e.target.value)} placeholder={lang === 'en' ? "Example: Emergency Fund / Car Service" : "Contoh: Dana Darurat / Servis Motor"} className="w-full bg-[#262629] text-white p-4 rounded-2xl outline-none border border-transparent focus:border-teal-500/50 text-[15px] font-medium transition-colors" />
                         
                         {existingSavingsGoals.length > 0 && (
                            <button type="button" onClick={() => { setIsNewSavings(false); setSavingsGoal(''); setSavingsTarget(''); }} className="shrink-0 bg-[#262629] w-14 h-[54px] rounded-2xl flex items-center justify-center text-gray-400 hover:text-white border border-transparent transition-colors">
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
                            </button>
                         )}
                       </div>
                    )
                 )}
               </div>
               
               {/* KOLOM NOMINAL TARGET (HANYA MUNCUL JIKA MENABUNG / INCOME) */}
               {((isNewSavings || existingSavingsGoals.length === 0) && type === 'income') && (
                 <div className="animate-in fade-in zoom-in-95 duration-200">
                   <label className="text-xs text-gray-500 ml-1 mb-2 block font-medium">{lang === 'en' ? 'Target Amount' : 'Target Nominal Tabungan'} <span className="text-red-500">*</span></label>
                   <div className="flex items-center gap-3 bg-[#262629] rounded-2xl p-4 border border-transparent focus-within:border-teal-500/50 transition-colors">
                      <span className="text-gray-400 font-semibold">Rp</span>
                      <input type="text" inputMode="numeric" value={savingsTarget} onChange={handleSavingsTargetChange} placeholder={lang === 'en' ? "Example: 15.000.000" : "Contoh: 15.000.000"} className="bg-transparent text-white font-bold w-full outline-none" />
                   </div>
                   <p className="text-[10px] text-gray-500 mt-2 ml-1">{lang === 'en' ? 'The system will generate a progress bar on the Dashboard.' : 'Sistem akan membuatkan persentase progress bar di Dashboard.'}</p>
                 </div>
               )}
             </div>
          )}

          <div>
            <label className="text-xs text-gray-500 ml-1 mb-2 block font-medium">{lang === 'en' ? 'Transaction Description' : 'Deskripsi Transaksi'} <span className="text-red-500">*</span></label>
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === 'mutasi' ? (lang === 'en' ? "e.g., Cash withdrawal at ATM" : "e.g., Tarik Tunai ATM BCA") : category === 'Investment' ? (lang === 'en' ? "e.g., Buy Apple Stock" : "e.g., Beli Saham BBCA / Top Up Reksadana") : category === 'Savings' ? (lang === 'en' ? "e.g., This Month's Deposit" : "e.g., Setor Tabungan Bulan Ini") : (lang === 'en' ? "e.g., Lunch / Buy Fuel" : "e.g., Uang Makan / Beli Bensin")} className="w-full bg-[#262629] text-white p-4 rounded-2xl outline-none border border-transparent focus:border-gray-500 text-[15px] font-medium placeholder-gray-500"/>
          </div>

          <button onClick={handleSubmit} disabled={isLoading} type="button" className={`w-full bg-blue-600 text-white font-bold text-[16px] py-4 rounded-2xl mt-3 transition-all shadow-[0_0_20px_rgba(37,99,235,0.3)] flex items-center justify-center ${isLoading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-blue-500 hover:scale-[1.02]'}`}>
            {isLoading ? <svg className="animate-spin h-5 w-5 mr-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> : (lang === 'en' ? "Save Transaction" : "Simpan Transaksi")}
          </button>
        </div>
      </div>
    </main>
  );
}