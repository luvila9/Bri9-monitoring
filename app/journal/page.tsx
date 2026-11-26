// @ts-nocheck
"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { db, auth } from '@/lib/firebase';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  serverTimestamp,
  orderBy,
  deleteDoc,
  doc,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Navbar from '@/components/Navbar';
import { useLanguage } from '@/context/LanguageContext';

export default function JournalAI() {
  const { lang = 'id' } = useLanguage?.() || { lang: 'id' };

  const [userUid, setUserUid] = useState<string | null>(null);
  const [userName, setUserName] = useState('Ubaidullah');
  const [activities, setActivities] = useState<any[]>([]);
  const [newActivity, setNewActivity] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [hud, setHud] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [aiInsight, setAiInsight] = useState('');
  const [isAiThinking, setIsAiThinking] = useState(false);

  const defaultInsightEn = `Hello ${userName}. Tell me about your day, your coding hurdles, or ask for a focus playlist.`;
  const defaultInsightId = `Halo ${userName}. Ceritakan progres harimu, kendala coding, atau minta rekomendasi lagu untuk fokus.`;

  const quickPrompts =
    lang === 'en'
      ? ['Coding focus playlist', 'Stuck on a bug', 'Reflect on today']
      : ['Lagu buat ngoding', 'Lagi stuck bug', 'Refleksi hari ini'];

  useEffect(() => {
    setAiInsight(lang === 'en' ? defaultInsightEn : defaultInsightId);
  }, [lang, userName]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserUid(user.uid);
        const savedName =
          localStorage.getItem('bri9_username') || user.email?.split('@')[0] || 'Ubaidullah';
        setUserName(savedName);
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!userUid) return;
    const qLogs = query(
      collection(db, 'life_journal'),
      where('userId', '==', userUid),
      orderBy('createdAt', 'desc')
    );
    const unsubLogs = onSnapshot(
      qLogs,
      (snapshot) => {
        const logsList: any[] = [];
        snapshot.forEach((docItem) => logsList.push({ id: docItem.id, ...docItem.data() }));
        setActivities(logsList);
      },
      (err) => {
        console.error('Firestore Journal Error:', err);
      }
    );
    return () => unsubLogs();
  }, [userUid]);

  const fetchAiInsight = async (text: string) => {
    setIsAiThinking(true);
    try {
      const res = await fetch('https://bri9-monitoring.vercel.app/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, userName, lang }),
      });

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(`HTTP ${res.status} - Respons bukan JSON`);
      }

      if (!res.ok) {
        throw new Error(data.error || data.message || data.insight || `Server error (HTTP ${res.status})`);
      }

      if (data.insight) {
        setAiInsight(data.insight.replace(/\*/g, '').trim());
      } else {
        setAiInsight(
          lang === 'en'
            ? 'AI returned an empty response.'
            : 'AI belum menghasilkan jawaban saat ini.'
        );
      }
    } catch (e: any) {
      console.error('AI Fetch Error:', e);
      setAiInsight(
        lang === 'en'
          ? `AI notice: ${e?.message || 'Connection lost'}`
          : `Gangguan AI: ${e?.message || 'Koneksi terputus'}`
      );
    } finally {
      setIsAiThinking(false);
    }
  };

  const showHud = (message: string, type: 'success' | 'error') => {
    setHud({ message, type });
    setTimeout(() => setHud(null), 2600);
  };

  const handleSaveActivity = async () => {
    if (!newActivity.trim()) {
      return showHud(
        lang === 'en' ? 'Write your activity first' : 'Tuliskan aktivitasmu dulu',
        'error'
      );
    }

    setIsSaving(true);
    const textToAnalyze = newActivity.trim();

    try {
      await addDoc(collection(db, 'life_journal'), {
        userId: auth.currentUser?.uid,
        text: textToAnalyze,
        createdAt: serverTimestamp(),
      });
      showHud(lang === 'en' ? 'Journal saved' : 'Jurnal tersimpan', 'success');
      setNewActivity('');
      fetchAiInsight(textToAnalyze);
    } catch (e) {
      showHud(lang === 'en' ? 'Failed to save' : 'Gagal menyimpan', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await deleteDoc(doc(db, 'life_journal', deleteTargetId));
      showHud(lang === 'en' ? 'Journal deleted' : 'Jurnal dihapus', 'success');
    } catch (e) {
      showHud(lang === 'en' ? 'Failed to delete' : 'Gagal menghapus', 'error');
    } finally {
      setDeleteTargetId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] text-white select-none flex justify-center relative overflow-x-hidden">
      {/* Subtle Ambient Background Light (iOS Wallpaper Depth) */}
      <div className="fixed top-[-120px] left-1/2 -translate-x-1/2 w-[420px] h-[320px] bg-gradient-to-b from-blue-600/20 via-purple-600/10 to-transparent blur-[90px] pointer-events-none z-0" />

      <main className="w-full max-w-md min-h-screen relative z-10 pb-36 font-sans">
        {/* === iOS DYNAMIC PILL HUD === */}
        {hud && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[500] ios-pill-in pointer-events-none">
            <div className="flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-[#1c1c1e]/85 backdrop-blur-2xl border border-white/15 shadow-[0_12px_40px_rgba(0,0,0,0.65)]">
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

        {/* === iOS GLASS DELETE CONFIRMATION MODAL === */}
        {deleteTargetId && (
          <div className="fixed inset-0 z-[600] flex items-center justify-center px-8 bg-black/60 backdrop-blur-md ios-fade-in">
            <div className="w-full max-w-[290px] rounded-[28px] bg-[#1e1e22]/90 backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden text-center">
              <div className="px-6 pt-6 pb-5">
                <h4 className="text-[16px] font-semibold text-white tracking-tight mb-1.5">
                  {lang === 'en' ? 'Delete Journal?' : 'Hapus Catatan?'}
                </h4>
                <p className="text-[13px] text-white/60 leading-relaxed">
                  {lang === 'en'
                    ? 'This entry will be permanently removed from your timeline.'
                    : 'Catatan ini akan dihapus permanen dari riwayat jurnalmu.'}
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
        <header className="sticky top-0 z-40 px-5 pt-10 pb-4 bg-[#050507]/70 backdrop-blur-2xl border-b border-white/[0.06]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <Link href="/">
                <button
                  aria-label="Back"
                  className="w-10 h-10 rounded-full bg-white/[0.07] hover:bg-white/[0.12] active:scale-95 border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] flex items-center justify-center transition-all"
                >
                  <svg className="w-4 h-4 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
              </Link>
              <div>
                <h1 className="text-[20px] font-semibold tracking-tight text-white leading-tight">
                  Daily Journal
                </h1>
                <p className="text-[11px] font-medium text-white/45 tracking-wide">
                  Bri9 Intelligence
                </p>
              </div>
            </div>

            <div className="px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <span className="text-[11px] font-medium text-white/75">AI Ready</span>
            </div>
          </div>
        </header>

        <div className="px-5 pt-5 space-y-6">
          {/* === SECTION 2: APPLE INTELLIGENCE GLASS CARD === */}
          <section className="relative group">
            {/* Soft Iridescent Glow Behind Card */}
            <div
              className={`absolute -inset-[1px] rounded-[28px] bg-gradient-to-br from-sky-400/50 via-violet-500/45 to-fuchsia-500/45 blur-[6px] transition-opacity duration-700 pointer-events-none ${
                isAiThinking ? 'opacity-85 animate-pulse' : 'opacity-40'
              }`}
            />

            <div className="relative rounded-[27px] bg-[#141418]/85 backdrop-blur-2xl border border-white/[0.14] shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_20px_50px_rgba(0,0,0,0.45)] p-5 overflow-hidden">
              {/* Top Specular Glass Reflection */}
              <div className="absolute top-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />

              <div className="flex items-center justify-between mb-3.5">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/[0.07] border border-white/[0.1]">
                  <svg className="w-3.5 h-3.5 text-sky-400" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2L14.4 8.6L21 11L14.4 13.4L12 20L9.6 13.4L3 11L9.6 8.6L12 2Z" />
                  </svg>
                  <span className="text-[11px] font-semibold tracking-wide bg-gradient-to-r from-sky-300 via-indigo-300 to-fuchsia-300 bg-clip-text text-transparent">
                    AI Coach
                  </span>
                </div>

                {isAiThinking && (
                  <span className="text-[11px] font-medium text-sky-300/80 animate-pulse">
                    {lang === 'en' ? 'Thinking...' : 'Menyusun...'}
                  </span>
                )}
              </div>

              {isAiThinking ? (
                <div className="space-y-2.5 py-1">
                  <div className="h-3 w-11/12 rounded-full bg-white/10 ios-shimmer" />
                  <div className="h-3 w-4/5 rounded-full bg-white/10 ios-shimmer" />
                  <div className="h-3 w-3/5 rounded-full bg-white/10 ios-shimmer" />
                </div>
              ) : (
                <p className="text-[14px] leading-[1.6] text-white/88 font-normal whitespace-pre-wrap tracking-[-0.01em]">
                  {aiInsight}
                </p>
              )}
            </div>
          </section>

          {/* === SECTION 3: iOS JOURNAL COMPOSER === */}
          <section className="rounded-[28px] bg-[#16161a]/80 backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_40px_rgba(0,0,0,0.4)] p-4">
            <div className="flex items-center justify-between px-1 mb-2.5">
              <label className="text-[12px] font-semibold text-white/55 tracking-wide">
                {lang === 'en' ? 'New Entry' : 'Catatan Baru'}
              </label>
              <span className="text-[11px] text-white/30">
                {newActivity.length > 0 ? `${newActivity.length}` : ''}
              </span>
            </div>

            <textarea
              value={newActivity}
              onChange={(e) => setNewActivity(e.target.value)}
              rows={3}
              placeholder={
                lang === 'en'
                  ? 'Write what is on your mind today...'
                  : 'Tulis apa yang sedang kamu pikirkan hari ini...'
              }
              className="w-full bg-white/[0.04] focus:bg-white/[0.06] text-white placeholder:text-white/30 px-4 py-3.5 rounded-[20px] outline-none border border-white/[0.06] focus:border-sky-400/40 text-[14.5px] leading-relaxed transition-all resize-none"
            />

            {/* Quick Prompt Pills */}
            <div className="flex flex-wrap gap-1.5 mt-3 mb-3.5">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setNewActivity(prompt)}
                  className="px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] active:scale-95 border border-white/[0.08] text-[11.5px] font-medium text-white/70 transition-all"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <button
              onClick={handleSaveActivity}
              disabled={isSaving}
              className={`w-full py-3.5 rounded-full font-semibold text-[14.5px] tracking-tight flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                isSaving
                  ? 'bg-white/10 text-white/40 cursor-not-allowed'
                  : 'bg-[#0A84FF] hover:bg-[#1a8fff] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_8px_24px_rgba(10,132,255,0.38)]'
              }`}
            >
              {isSaving ? (
                <span>{lang === 'en' ? 'Saving...' : 'Menyimpan...'}</span>
              ) : (
                <>
                  <span>{lang === 'en' ? 'Send to AI' : 'Kirim ke AI'}</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 12h14M13 5l7 7-7 7" />
                  </svg>
                </>
              )}
            </button>
          </section>

          {/* === SECTION 4: iOS JOURNAL HISTORY LIST === */}
          <section className="pt-1">
            <div className="flex items-center justify-between px-1 mb-3.5">
              <h3 className="text-[13px] font-semibold text-white/50 tracking-wide">
                {lang === 'en' ? 'Recent Entries' : 'Riwayat Jurnal'}
              </h3>
              <span className="text-[11px] font-medium text-white/35 px-2.5 py-0.5 rounded-full bg-white/[0.05]">
                {activities.length}
              </span>
            </div>

            {activities.length === 0 ? (
              <div className="rounded-[26px] bg-[#16161a]/60 backdrop-blur-xl border border-white/[0.07] py-12 px-6 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.08] flex items-center justify-center mb-3 text-white/35">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.6}
                      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                    />
                  </svg>
                </div>
                <p className="text-[13.5px] font-medium text-white/50">
                  {lang === 'en' ? 'No journal entries yet' : 'Belum ada catatan jurnal'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activities.map((act) => {
                  const dateObj = act.createdAt ? act.createdAt.toDate() : new Date();
                  const timeString = dateObj.toLocaleTimeString(lang === 'en' ? 'en-US' : 'id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const dateString = dateObj.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                  });

                  return (
                    <article
                      key={act.id}
                      className="rounded-[24px] bg-[#16161a]/75 hover:bg-[#1b1b20]/85 backdrop-blur-xl border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] p-4 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0A84FF]" />
                          <span className="text-[11.5px] font-medium text-white/45">
                            {dateString} · {timeString}
                          </span>
                        </div>

                        <button
                          onClick={() => setDeleteTargetId(act.id)}
                          aria-label={lang === 'en' ? 'Delete Journal' : 'Hapus Jurnal'}
                          className="w-7 h-7 rounded-full bg-white/[0.04] hover:bg-rose-500/20 text-white/35 hover:text-rose-400 active:scale-90 flex items-center justify-center transition-all"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      </div>

                      <p className="text-[14px] text-white/88 leading-relaxed whitespace-pre-wrap">
                        {act.text}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <Navbar activeMenu="home" />
      </main>

      <style jsx global>{`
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
        @keyframes iosShimmer {
          0% {
            opacity: 0.35;
          }
          50% {
            opacity: 0.75;
          }
          100% {
            opacity: 0.35;
          }
        }
        .ios-pill-in {
          animation: iosPillIn 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .ios-fade-in {
          animation: iosFadeIn 0.2s ease-out forwards;
        }
        .ios-shimmer {
          animation: iosShimmer 1.4s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}