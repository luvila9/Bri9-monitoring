// @ts-nocheck
"use client";
import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import { db, auth } from '@/lib/firebase';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';

export default function Agenda() {
  const { lang = 'id' } = useLanguage?.() || { lang: 'id' };

  const [userUid, setUserUid] = useState<string | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);

  const [newTask, setNewTask] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hud, setHud] = useState<{
    message: string;
    type: 'success' | 'error' | 'warning';
  } | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // TAB & TANGGAL
  const [activeTab, setActiveTab] = useState<'routine' | 'specific'>('routine');

  const getLocalYYYYMMDD = (d = new Date()) => {
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().slice(0, 10);
  };

  const todayStr = getLocalYYYYMMDD();
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [showIncompleteAlert, setShowIncompleteAlert] = useState(false);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) setUserUid(user.uid);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!userUid) return;

    const q = query(
      collection(db, "daily_agenda"),
      where("userId", "==", userUid)
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const taskList: any[] = [];
      let incompleteRoutineCount = 0;

      snapshot.forEach((docItem) => {
        const data = docItem.data();
        const taskType = data.type || 'routine';

        if (taskType === 'routine') {
          taskList.push({ id: docItem.id, ...data, type: 'routine' });
          if (data.lastCompletedDate !== todayStr) incompleteRoutineCount++;
        } else if (taskType === 'specific') {
          if (data.targetDate === selectedDate) {
            taskList.push({ id: docItem.id, ...data, type: 'specific' });
          }
        }
      });

      taskList.sort(
        (a, b) => (a.createdAt?.toMillis() || 0) - (b.createdAt?.toMillis() || 0)
      );
      setTasks(taskList);
      setShowIncompleteAlert(incompleteRoutineCount > 0);
    });

    return () => unsub();
  }, [userUid, selectedDate, todayStr]);

  const showHudMessage = (
    message: string,
    type: 'success' | 'error' | 'warning'
  ) => {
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
        isCompleted: false,
        lastCompletedDate: null,
        createdAt: serverTimestamp(),
      });
      setNewTask('');
      showHudMessage(
        lang === 'en' ? "Task added" : "Agenda ditambahkan",
        "success"
      );
    } catch (error) {
      showHudMessage(
        lang === 'en' ? "Failed to add agenda" : "Gagal menambah agenda",
        "error"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTask = async (task: any) => {
    try {
      if (task.type === 'routine') {
        const newDate = task.lastCompletedDate === todayStr ? null : todayStr;
        await updateDoc(doc(db, "daily_agenda", task.id), {
          lastCompletedDate: newDate,
        });
      } else {
        await updateDoc(doc(db, "daily_agenda", task.id), {
          isCompleted: !task.isCompleted,
        });
      }
    } catch (error) {
      showHudMessage(
        lang === 'en' ? "Failed to update" : "Gagal memperbarui agenda",
        "error"
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await deleteDoc(doc(db, "daily_agenda", deleteTargetId));
      showHudMessage(
        lang === 'en' ? "Task deleted" : "Agenda dihapus",
        "success"
      );
    } catch (error) {
      showHudMessage(
        lang === 'en' ? "Failed to delete" : "Gagal menghapus agenda",
        "error"
      );
    } finally {
      setDeleteTargetId(null);
    }
  };

  // Kalkulasi Progress untuk Tab yang Aktif
  const activeTasks = tasks.filter((t) => t.type === activeTab);
  const completedTasks = activeTasks.filter((t) =>
    t.type === 'routine' ? t.lastCompletedDate === todayStr : t.isCompleted
  ).length;
  const totalTasks = activeTasks.length;
  const progressPercent =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
  const isAllDone = totalTasks > 0 && completedTasks === totalTasks;

  // Parameter mini progress ring
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (progressPercent / 100) * ringCircumference;

  const isRoutine = activeTab === 'routine';

  return (
    <div className="relative min-h-screen bg-[#050507] text-white select-none overflow-x-clip flex justify-center">
      {/* Ambient Adaptive Glow */}
      <div
        className={`fixed top-[-140px] left-1/2 -translate-x-1/2 w-[440px] h-[320px] bg-gradient-to-b ${
          isRoutine
            ? 'from-sky-500/20 via-blue-600/10'
            : 'from-fuchsia-500/22 via-purple-600/12'
        } to-transparent blur-[100px] pointer-events-none z-0 ios-ambient-float transition-colors duration-700`}
      />

      <main className="w-full max-w-md min-h-screen relative z-10 pb-36 font-sans">
        {/* === iOS DYNAMIC PILL HUD === */}
        {hud && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[500] ios-pill-in pointer-events-none">
            <div className="flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-[#1c1c1f]/90 backdrop-blur-2xl border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_16px_40px_rgba(0,0,0,0.65)]">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center ${
                  hud.type === 'success'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : hud.type === 'warning'
                      ? 'bg-amber-500/20 text-amber-400'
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

        {/* === iOS GLASS ALERT: DELETE TASK === */}
        {deleteTargetId && (
          <div className="fixed inset-0 z-[600] flex items-center justify-center px-8 bg-black/60 backdrop-blur-md ios-fade-in">
            <div className="w-full max-w-[290px] rounded-[28px] bg-[#1e1e23]/92 backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden text-center ios-modal-pop">
              <div className="px-6 pt-6 pb-5">
                <h4 className="text-[16px] font-semibold text-white tracking-tight mb-1.5">
                  {lang === 'en' ? 'Delete Task?' : 'Hapus Agenda?'}
                </h4>
                <p className="text-[13px] text-white/60 leading-relaxed">
                  {lang === 'en'
                    ? 'This task will be permanently removed from your list.'
                    : 'Agenda ini akan dihapus permanen dari daftar Anda.'}
                </p>
              </div>
              <div className="grid grid-cols-2 border-t border-white/10">
                <button
                  onClick={() => setDeleteTargetId(null)}
                  className="py-3.5 text-[15px] font-medium text-white/75 hover:bg-white/5 active:bg-white/10 transition border-r border-white/10"
                >
                  {lang === 'en' ? 'Cancel' : 'Batal'}
                </button>
                <button
                  onClick={handleConfirmDelete}
                  className="py-3.5 text-[15px] font-semibold text-rose-400 hover:bg-rose-500/10 active:bg-rose-500/20 transition"
                >
                  {lang === 'en' ? 'Delete' : 'Hapus'}
                </button>
              </div>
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
                  {lang === 'en' ? 'Agenda & Routine' : 'Agenda & Rutinitas'}
                </h1>
                <p className="text-[11.5px] font-medium text-white/45 mt-0.5 truncate">
                  {new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}
                </p>
              </div>
            </div>

            <div className="shrink-0 px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[11px] font-semibold text-white/80 tabular-nums">
              {completedTasks}/{totalTasks}
            </div>
          </div>
        </header>

        <div className="px-5 pt-5 space-y-5">
          {/* === REMINDER BANNER (JIKA RUTINITAS BELUM SELESAI) === */}
          {showIncompleteAlert && isRoutine && (
            <section className="ios-reveal">
              <div className="rounded-[24px] bg-amber-500/[0.1] backdrop-blur-2xl border border-amber-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-[14px] bg-amber-500/20 border border-amber-400/25 flex items-center justify-center shrink-0 text-amber-300">
                  <svg className="w-4 h-4 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-[13px] font-semibold text-amber-300 leading-tight mb-0.5">
                    {lang === 'en' ? 'Daily Reminder' : 'Pengingat Rutinitas'}
                  </h4>
                  <p className="text-[12px] text-amber-100/75 leading-relaxed">
                    {lang === 'en'
                      ? 'You still have daily routines waiting to be completed today.'
                      : 'Masih ada rutinitas harian yang belum diselesaikan hari ini.'}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* === SECTION 2: 2-WAY iOS SLIDING SEGMENTED CONTROL === */}
          <section className="ios-reveal ios-delay-1">
            <div className="relative rounded-full bg-[#15161b]/85 backdrop-blur-xl p-1 border border-white/[0.1] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]">
              <div
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full border shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_4px_16px_rgba(0,0,0,0.3)] transition-all duration-[380ms] ease-[cubic-bezier(0.34,1.36,0.64,1)] ${
                  isRoutine
                    ? 'bg-[#0A84FF]/85 border-sky-300/35'
                    : 'bg-fuchsia-600/85 border-fuchsia-300/35'
                }`}
                style={{
                  transform: `translateX(${isRoutine ? '0%' : '100%'})`,
                }}
              />
              <div className="relative z-10 grid grid-cols-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('routine')}
                  className={`py-2.5 text-[12.5px] font-semibold rounded-full transition-colors ${
                    isRoutine ? 'text-white' : 'text-white/45 hover:text-white/80'
                  }`}
                >
                  {lang === 'en' ? 'Daily Routines' : 'Rutinitas Harian'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('specific')}
                  className={`py-2.5 text-[12.5px] font-semibold rounded-full transition-colors ${
                    !isRoutine ? 'text-white' : 'text-white/45 hover:text-white/80'
                  }`}
                >
                  {lang === 'en' ? 'Specific Dates' : 'Tanggal Tertentu'}
                </button>
              </div>
            </div>
          </section>

          {/* === SPECIFIC DATE PICKER === */}
          {!isRoutine && (
            <section className="ios-fade-in">
              <div className="rounded-[22px] bg-[#15161b]/84 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-[12px] bg-fuchsia-500/15 border border-fuchsia-400/25 flex items-center justify-center text-fuchsia-300 shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <span className="text-[13px] font-medium text-white/80 truncate">
                    {lang === 'en' ? 'Date' : 'Tanggal'}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {selectedDate !== todayStr && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(todayStr)}
                      className="ios-press px-2.5 py-1 rounded-full bg-fuchsia-500/15 border border-fuchsia-400/25 text-[11px] font-semibold text-fuchsia-200"
                    >
                      {lang === 'en' ? 'Today' : 'Hari Ini'}
                    </button>
                  )}
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-white/[0.06] border border-white/[0.1] rounded-full px-3 py-1.5 text-fuchsia-300 font-semibold text-[12.5px] tabular-nums outline-none cursor-pointer [color-scheme:dark]"
                  />
                </div>
              </div>
            </section>
          )}

          {/* === SECTION 3: PROGRESS GLASS CARD === */}
          <section className="ios-reveal ios-delay-2">
            <div
              className={`relative rounded-[28px] p-5 border backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_20px_50px_rgba(0,0,0,0.48)] overflow-hidden transition-colors duration-500 ${
                isAllDone
                  ? 'bg-gradient-to-br from-emerald-950/65 via-[#112420]/90 to-[#0e1416] border-emerald-400/30'
                  : isRoutine
                    ? 'bg-gradient-to-br from-[#0f2242]/80 via-[#131a2c]/90 to-[#111218] border-sky-400/25'
                    : 'bg-gradient-to-br from-[#38123f]/75 via-[#211229]/90 to-[#131118] border-fuchsia-400/25'
              }`}
            >
              <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent" />

              <div className="flex items-center justify-between gap-4 mb-4 relative z-10">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50 block">
                    {lang === 'en' ? 'Completion' : 'Pencapaian'}
                  </span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <h2 className="text-[36px] font-bold tracking-tight text-white tabular-nums leading-none">
                      {progressPercent}
                    </h2>
                    <span
                      className={`text-[18px] font-semibold ${
                        isAllDone
                          ? 'text-emerald-400'
                          : isRoutine
                            ? 'text-sky-400'
                            : 'text-fuchsia-400'
                      }`}
                    >
                      %
                    </span>
                  </div>
                  <p className="text-[12px] text-white/55 font-medium mt-1.5 tabular-nums">
                    {isAllDone
                      ? lang === 'en'
                        ? 'All tasks completed!'
                        : 'Semua agenda selesai!'
                      : `${completedTasks} / ${totalTasks} ${
                          lang === 'en' ? 'completed' : 'selesai'
                        }`}
                  </p>
                </div>

                {/* Mini Circular Ring ala Apple Fitness */}
                <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
                    <circle
                      cx="32"
                      cy="32"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth="6"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r={ringRadius}
                      fill="none"
                      stroke={
                        isAllDone
                          ? '#34D399'
                          : isRoutine
                            ? '#38BDF8'
                            : '#E879F9'
                      }
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-700 ease-out"
                    />
                  </svg>
                  <span className="absolute text-white/85">
                    {isAllDone ? (
                      <svg className="w-5 h-5 text-emerald-400 ios-icon-pop" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.8} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    )}
                  </span>
                </div>
              </div>

              {/* Linear Progress Bar */}
              <div className="w-full bg-black/40 rounded-full h-2 overflow-hidden relative z-10">
                <div
                  className={`h-full rounded-full transition-all duration-700 ease-out ${
                    isAllDone
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-300 shadow-[0_0_12px_rgba(52,211,153,0.7)]'
                      : isRoutine
                        ? 'bg-gradient-to-r from-[#0A84FF] to-teal-300 shadow-[0_0_12px_rgba(56,189,248,0.55)]'
                        : 'bg-gradient-to-r from-fuchsia-500 to-pink-400 shadow-[0_0_12px_rgba(232,121,249,0.55)]'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </section>

          {/* === SECTION 4: QUICK ADD GLASS BAR === */}
          <section className="ios-reveal ios-delay-3">
            <form
              onSubmit={handleAddTask}
              className="flex items-center gap-2 p-1.5 pl-4 rounded-full bg-[#15161b]/88 backdrop-blur-2xl border border-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_12px_32px_rgba(0,0,0,0.4)] focus-within:border-white/25 transition-all"
            >
              <input
                type="text"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                placeholder={
                  isRoutine
                    ? lang === 'en'
                      ? "Add a daily routine..."
                      : "Tambah rutinitas harian..."
                    : lang === 'en'
                      ? "Add an agenda for this date..."
                      : "Tambah agenda tanggal ini..."
                }
                className="flex-1 bg-transparent py-2.5 text-[14px] font-medium text-white outline-none placeholder:text-white/30 min-w-0"
              />
              <button
                type="submit"
                disabled={isLoading || !newTask.trim()}
                aria-label="Add Task"
                className={`ios-press w-11 h-11 rounded-full flex items-center justify-center text-white shrink-0 transition-all disabled:opacity-40 ${
                  isRoutine
                    ? 'bg-[#0A84FF] hover:bg-[#1a8fff] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_6px_18px_rgba(10,132,255,0.45)]'
                    : 'bg-fuchsia-600 hover:bg-fuchsia-500 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_6px_18px_rgba(217,70,239,0.45)]'
                }`}
              >
                {isLoading ? (
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="3.5" />
                    <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 5v14M5 12h14" />
                  </svg>
                )}
              </button>
            </form>
          </section>

          {/* === SECTION 5: TASK LIST (iOS REMINDERS GROUPED LIST) === */}
          <section className="ios-reveal ios-delay-4">
            <div className="flex items-center justify-between px-1 mb-3">
              <h3 className="text-[13px] font-semibold text-white/50 tracking-wide">
                {isRoutine
                  ? lang === 'en'
                    ? 'Routine Checklist'
                    : 'Daftar Rutinitas'
                  : lang === 'en'
                    ? 'Scheduled Tasks'
                    : 'Daftar Agenda'}
              </h3>
              <span className="text-[11px] font-medium text-white/35 tabular-nums">
                {activeTasks.length} {lang === 'en' ? 'items' : 'item'}
              </span>
            </div>

            {activeTasks.length === 0 ? (
              <div className="rounded-[26px] bg-[#15161b]/70 backdrop-blur-xl border border-white/[0.08] py-12 px-6 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.08] flex items-center justify-center mb-3 text-white/35">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                </div>
                <p className="text-[13.5px] font-medium text-white/50">
                  {lang === 'en' ? 'No tasks yet' : 'Agenda masih kosong'}
                </p>
                <p className="text-[11.5px] text-white/30 mt-1">
                  {isRoutine
                    ? lang === 'en'
                      ? 'Add habits you want to repeat every day.'
                      : 'Tambahkan kebiasaan yang ingin diulang setiap hari.'
                    : lang === 'en'
                      ? 'Add plans scheduled for this date.'
                      : 'Tambahkan rencana khusus untuk tanggal ini.'}
                </p>
              </div>
            ) : (
              <div className="rounded-[28px] bg-[#15161b]/82 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_40px_rgba(0,0,0,0.4)] divide-y divide-white/[0.06] overflow-hidden">
                {activeTasks.map((task) => {
                  const isDone =
                    task.type === 'routine'
                      ? task.lastCompletedDate === todayStr
                      : task.isCompleted;

                  return (
                    <div
                      key={task.id}
                      className={`flex items-center gap-3.5 px-4 py-3.5 transition-colors duration-300 ${
                        isDone ? 'bg-white/[0.02]' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      {/* iOS Reminders Style Circular Checkbox */}
                      <button
                        type="button"
                        onClick={() => toggleTask(task)}
                        aria-label="Toggle Task"
                        className={`ios-press w-6 h-6 rounded-full flex items-center justify-center shrink-0 border-2 transition-all duration-300 ${
                          isDone
                            ? isRoutine
                              ? 'bg-emerald-400 border-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.45)]'
                              : 'bg-fuchsia-400 border-fuchsia-400 shadow-[0_0_14px_rgba(232,121,249,0.45)]'
                            : isRoutine
                              ? 'border-white/25 hover:border-sky-400'
                              : 'border-white/25 hover:border-fuchsia-400'
                        }`}
                      >
                        {isDone && (
                          <svg
                            className="w-3.5 h-3.5 text-[#050507] ios-icon-pop"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3.5} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>

                      {/* Task Content */}
                      <div
                        onClick={() => toggleTask(task)}
                        className="flex-1 min-w-0 cursor-pointer py-0.5"
                      >
                        <p
                          className={`text-[14.5px] font-medium transition-all duration-300 leading-snug break-words ${
                            isDone
                              ? 'text-white/35 line-through'
                              : 'text-white/95'
                          }`}
                        >
                          {task.text}
                        </p>
                        {task.type === 'routine' && (
                          <span className="inline-block text-[10px] font-medium text-white/35 mt-0.5">
                            {isDone
                              ? lang === 'en'
                                ? 'Done today'
                                : 'Selesai hari ini'
                              : lang === 'en'
                                ? 'Repeats daily'
                                : 'Berulang tiap hari'}
                          </span>
                        )}
                      </div>

                      {/* Delete Button */}
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(task.id)}
                        aria-label={lang === 'en' ? 'Delete' : 'Hapus'}
                        className="ios-press w-7 h-7 rounded-full bg-white/[0.04] hover:bg-rose-500/20 text-white/30 hover:text-rose-400 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <Navbar activeMenu="agenda" />
      </main>
    </div>
  );
}