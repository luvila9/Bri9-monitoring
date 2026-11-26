// @ts-nocheck
"use client";
import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { db, auth } from '@/lib/firebase';
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Link from 'next/link';

// === IMPORT MESIN BAHASA ===
import { useLanguage } from '@/context/LanguageContext';

export default function Agenda() {
  const { lang = 'id' } = useLanguage?.() || { lang: 'id' };
  
  const [userUid, setUserUid] = useState<string | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  
  const [newTask, setNewTask] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hud, setHud] = useState<{ message: string, type: 'success' | 'error' | 'warning' } | null>(null);

  // === FITUR BARU: TAB & TANGGAL ===
  const [activeTab, setActiveTab] = useState<'routine' | 'specific'>('routine');
  
  // Helper untuk mendapatkan YYYY-MM-DD waktu lokal
  const getLocalYYYYMMDD = (d = new Date()) => {
     const offset = d.getTimezoneOffset() * 60000;
     return (new Date(d.getTime() - offset)).toISOString().slice(0, 10);
  };
  
  const todayStr = getLocalYYYYMMDD();
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [showIncompleteAlert, setShowIncompleteAlert] = useState(false);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => { if (user) setUserUid(user.uid); });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!userUid) return;

    const q = query(collection(db, "daily_agenda"), where("userId", "==", userUid));

    const unsub = onSnapshot(q, (snapshot) => {
      const taskList: any[] = [];
      let incompleteRoutineCount = 0;

      snapshot.forEach(doc => {
         const data = doc.data();
         const taskType = data.type || 'routine'; // Kompatibilitas data lama
         
         if (taskType === 'routine') {
            taskList.push({ id: doc.id, ...data, type: 'routine' });
            // Cek apakah rutinitas hari ini belum dikerjakan
            if (data.lastCompletedDate !== todayStr) incompleteRoutineCount++;
         } else if (taskType === 'specific') {
            // Hanya tampilkan agenda spesifik untuk tanggal yang dipilih
            if (data.targetDate === selectedDate) {
               taskList.push({ id: doc.id, ...data, type: 'specific' });
            }
         }
      });

      // Urutkan berdasarkan waktu dibuat
      taskList.sort((a, b) => (a.createdAt?.toMillis() || 0) - (b.createdAt?.toMillis() || 0));
      setTasks(taskList);

      // Trigger Notifikasi jika ada rutinitas harian yang belum selesai
      if (incompleteRoutineCount > 0) {
         setShowIncompleteAlert(true);
      } else {
         setShowIncompleteAlert(false);
      }
    });

    return () => unsub();
  }, [userUid, selectedDate, todayStr]);

  const showHudMessage = (message: string, type: 'success' | 'error' | 'warning') => {
    setHud({ message, type });
    setTimeout(() => setHud(null), 2500);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim() || !userUid) return;
    
    setIsLoading(true);
    try {
      await addDoc(collection(db, "daily_agenda"), {
        userId: userUid,
        text: newTask.trim(),
        type: activeTab,
        targetDate: activeTab === 'specific' ? selectedDate : null,
        isCompleted: false, // Untuk specific
        lastCompletedDate: null, // Untuk routine
        createdAt: serverTimestamp()
      });
      setNewTask('');
      showHudMessage(lang === 'en' ? "Task Added" : "Agenda Ditambahkan", "success");
    } catch (error) {
      showHudMessage(lang === 'en' ? "Failed to add agenda" : "Gagal menambah agenda", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTask = async (task: any) => {
    try {
      if (task.type === 'routine') {
         // Jika hari ini sudah dicentang, maka uncheck (null). Jika belum, centang (todayStr).
         const newDate = task.lastCompletedDate === todayStr ? null : todayStr;
         await updateDoc(doc(db, "daily_agenda", task.id), { lastCompletedDate: newDate });
      } else {
         await updateDoc(doc(db, "daily_agenda", task.id), { isCompleted: !task.isCompleted });
      }
    } catch (error) {
      showHudMessage(lang === 'en' ? "Failed to update" : "Gagal mengupdate agenda", "error");
    }
  };

  const deleteTask = async (id: string) => {
    if(window.confirm(lang === 'en' ? "Delete this task?" : "Hapus agenda ini?")) {
        try {
        await deleteDoc(doc(db, "daily_agenda", id));
        } catch (error) {
        showHudMessage(lang === 'en' ? "Failed to delete" : "Gagal menghapus agenda", "error");
        }
    }
  };

  // Kalkulasi Progress untuk Tab yang Aktif
  const activeTasks = tasks.filter(t => t.type === activeTab);
  const completedTasks = activeTasks.filter(t => t.type === 'routine' ? t.lastCompletedDate === todayStr : t.isCompleted).length;
  const totalTasks = activeTasks.length;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return (
    <div className="bg-black min-h-screen w-full flex justify-center font-sans">
       <main className="w-full max-w-md min-h-screen bg-black text-white p-6 pb-32 relative overflow-hidden">
         
         {hud && (
           <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none bg-black/40 backdrop-blur-[2px] transition-all duration-300">
              <div className="bg-[#1c1c1e]/80 backdrop-blur-xl border border-white/10 p-8 rounded-[2.5rem] shadow-2xl flex flex-col items-center justify-center gap-4 animate-in zoom-in-90 fade-in duration-300 min-w-[160px]">
                 <div className={`w-16 h-16 rounded-full flex items-center justify-center ${hud.type === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                    {hud.type === 'success' ? <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7"/></svg> : <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12"/></svg>}
                 </div>
                 <p className="text-white font-semibold text-sm text-center tracking-wide">{hud.message}</p>
              </div>
           </div>
         )}

         <header className="flex items-center mb-6 pt-2 relative z-10">
           <Link href="/">
             <button className="w-11 h-11 bg-[#1c1c1e] rounded-full flex items-center justify-center border border-gray-800 mr-4 hover:bg-gray-800 transition shadow-md">
               <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
             </button>
           </Link>
           <div>
             <h1 className="text-xl font-bold tracking-wide">
                {lang === 'en' ? 'Agenda & Routine' : 'Agenda & Rutinitas'}
             </h1>
             <p className="text-[11px] text-gray-500 font-medium">
                {new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
             </p>
           </div>
         </header>

         {/* === NOTIFIKASI IN-APP JIKA RUTINITAS BELUM SELESAI === */}
         {showIncompleteAlert && activeTab === 'routine' && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 mb-6 flex items-start gap-3 animate-in slide-in-from-top-4 fade-in duration-500">
               <div className="bg-amber-500/20 p-2 rounded-full shrink-0">
                  <svg className="w-5 h-5 text-amber-400 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
               </div>
               <div>
                  <h4 className="text-amber-400 font-bold text-sm mb-0.5">{lang === 'en' ? 'Reminder!' : 'Pengingat!'}</h4>
                  <p className="text-xs text-amber-200/80 leading-relaxed">
                     {lang === 'en' ? 'You have daily routines that are not completed today. Don\'t forget to do them!' : 'Ada rutinitas harian yang belum Anda selesaikan hari ini. Jangan sampai terlewat!'}
                  </p>
               </div>
            </div>
         )}

         {/* === TAB SWITCHER === */}
         <div className="flex bg-[#1c1c1e] rounded-full p-1.5 mb-6 border border-white/5 shadow-inner w-full relative z-10">
            <button onClick={() => setActiveTab('routine')} className={`flex-1 py-3 rounded-full text-[12px] font-bold transition-all ${activeTab === 'routine' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30 scale-[1.02]' : 'text-gray-400 hover:text-white'}`}>
               {lang === 'en' ? 'Daily Routines' : 'Rutinitas Harian'}
            </button>
            <button onClick={() => setActiveTab('specific')} className={`flex-1 py-3 rounded-full text-[12px] font-bold transition-all ${activeTab === 'specific' ? 'bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-500/30 scale-[1.02]' : 'text-gray-400 hover:text-white'}`}>
               {lang === 'en' ? 'Specific Dates' : 'Tanggal Tertentu'}
            </button>
         </div>

         {/* === KONTROL TANGGAL UNTUK AGENDA SPESIFIK === */}
         {activeTab === 'specific' && (
            <div className="mb-6 flex items-center justify-between bg-[#1c1c1e] p-2 pr-4 rounded-2xl border border-white/5 animate-in fade-in duration-300">
               <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-fuchsia-500/20 rounded-xl flex items-center justify-center text-fuchsia-400">
                     <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                  </div>
                  <span className="text-sm font-bold text-gray-200">{lang === 'en' ? 'Select Date' : 'Pilih Tanggal'}:</span>
               </div>
               <input 
                  type="date" 
                  value={selectedDate} 
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-fuchsia-400 font-bold outline-none text-sm cursor-pointer [&::-webkit-calendar-picker-indicator]:filter-[invert(1)]"
               />
            </div>
         )}

         {/* DASHBOARD PROGRESS */}
         <div className={`bg-gradient-to-br rounded-[2rem] p-6 border shadow-2xl mb-8 relative overflow-hidden transition-colors duration-500 ${activeTab === 'routine' ? 'from-[#0f172a] to-[#1e293b] border-blue-500/20' : 'from-[#2e0f27] to-[#1f0a1c] border-fuchsia-500/20'}`}>
            <div className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none ${activeTab === 'routine' ? 'bg-blue-500/10' : 'bg-fuchsia-500/10'}`}></div>
            
            <div className="flex justify-between items-end mb-4 relative z-10">
               <div>
                  <p className="text-[11px] text-gray-400 font-bold tracking-widest uppercase mb-1">
                    {lang === 'en' ? 'Completion' : 'Pencapaian'}
                  </p>
                  <h2 className="text-4xl font-black text-white leading-none">
                     {progressPercent}<span className={`text-2xl ${activeTab === 'routine' ? 'text-blue-500' : 'text-fuchsia-500'}`}>%</span>
                  </h2>
               </div>
               <p className="text-xs font-bold text-gray-500">
                  {completedTasks} / {totalTasks} {lang === 'en' ? 'Tasks' : 'Selesai'}
               </p>
            </div>

            <div className="w-full bg-black/50 rounded-full h-3 overflow-hidden border border-white/5 relative z-10">
               <div 
                 className={`h-full transition-all duration-1000 ease-out ${activeTab === 'routine' ? 'bg-gradient-to-r from-blue-600 to-teal-400 shadow-[0_0_15px_rgba(59,130,246,0.6)]' : 'bg-gradient-to-r from-fuchsia-600 to-pink-400 shadow-[0_0_15px_rgba(217,70,239,0.6)]'}`} 
                 style={{ width: `${progressPercent}%` }}
               ></div>
            </div>
         </div>

         {/* INPUT AGENDA BARU */}
         <form onSubmit={handleAddTask} className="flex gap-3 mb-8 relative z-10">
            <input 
               type="text" 
               value={newTask}
               onChange={(e) => setNewTask(e.target.value)}
               placeholder={activeTab === 'routine' ? (lang === 'en' ? "e.g., Morning Run..." : "e.g., Lari Pagi...") : (lang === 'en' ? "e.g., Team Meeting..." : "e.g., Rapat Tim...")}
               className={`flex-1 bg-[#1c1c1e] border border-gray-800 rounded-2xl px-5 py-4 text-sm font-medium text-white outline-none transition-colors placeholder-gray-600 shadow-inner ${activeTab === 'routine' ? 'focus:border-blue-500/50' : 'focus:border-fuchsia-500/50'}`}
            />
            <button 
               type="submit" 
               disabled={isLoading || !newTask.trim()}
               className={`w-14 h-[54px] rounded-2xl flex items-center justify-center text-white font-bold transition-all disabled:opacity-50 ${activeTab === 'routine' ? 'bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30' : 'bg-fuchsia-600 hover:bg-fuchsia-500 shadow-lg shadow-fuchsia-600/30'}`}
            >
               {isLoading ? (
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
               ) : (
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
               )}
            </button>
         </form>

         {/* LIST AGENDA */}
         <div className="flex flex-col gap-3 relative z-10">
            {activeTasks.length === 0 ? (
               <div className="flex flex-col items-center justify-center py-10 opacity-40">
                  <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
                  <p className="text-sm font-medium">{lang === 'en' ? "List is empty." : "Agenda masih kosong."}</p>
               </div>
            ) : (
               activeTasks.map(task => {
                  // Cek status selesai berdasarkan tipe
                  const isDone = task.type === 'routine' ? task.lastCompletedDate === todayStr : task.isCompleted;

                  return (
                     <div key={task.id} className={`flex items-center gap-4 bg-[#1c1c1e] p-4 rounded-[1.2rem] border transition-all duration-300 shadow-sm ${isDone ? (activeTab === 'routine' ? 'border-teal-500/30 bg-[#1c1c1e]/60' : 'border-fuchsia-500/30 bg-[#1c1c1e]/60') : 'border-white/5'}`}>
                        
                        {/* Custom Checkbox */}
                        <button 
                           onClick={() => toggleTask(task)}
                           className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors duration-300 ${isDone ? (activeTab === 'routine' ? 'bg-teal-500 border-teal-500 shadow-[0_0_15px_rgba(20,184,166,0.4)]' : 'bg-fuchsia-500 border-fuchsia-500 shadow-[0_0_15px_rgba(217,70,239,0.4)]') : (activeTab === 'routine' ? 'border-gray-600 hover:border-blue-400' : 'border-gray-600 hover:border-fuchsia-400')}`}
                        >
                           {isDone && <svg className="w-4 h-4 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M5 13l4 4L19 7" /></svg>}
                        </button>

                        {/* Task Text */}
                        <div className="flex-1 min-w-0 pr-2 flex flex-col justify-center">
                           <p className={`text-[15px] font-semibold transition-all duration-300 truncate ${isDone ? 'text-gray-500 line-through' : 'text-white'}`}>
                              {task.text}
                           </p>
                           {task.type === 'routine' && (
                              <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mt-0.5">
                                 {lang === 'en' ? 'Daily Routine' : 'Rutinitas Tiap Hari'}
                              </p>
                           )}
                        </div>

                        {/* Delete Button */}
                        <button 
                           onClick={() => deleteTask(task.id)}
                           className="w-8 h-8 flex items-center justify-center rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-colors shrink-0"
                        >
                           <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>

                     </div>
                  );
               })
            )}
         </div>

         <Navbar activeMenu="agenda" />
       </main>
    </div>
  );
}