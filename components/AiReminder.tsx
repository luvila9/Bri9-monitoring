// @ts-nocheck
"use client";
import React, { useState, useEffect } from 'react';
import { db, auth } from '@/lib/firebase';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';

export default function AiReminder() {
  const { lang = 'id' } = useLanguage?.() || { lang: 'id' };

  const [showNotif, setShowNotif] = useState(false);
  const [userName, setUserName] = useState('User');
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) return;
      try {
        const storedName =
          localStorage.getItem('bri9_username') || user.email?.split('@')[0] || 'User';
        setUserName(storedName);

        const q = query(
          collection(db, 'life_journal'),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc'),
          limit(1)
        );
        const snapshot = await getDocs(q);

        let hasJournalToday = false;
        if (!snapshot.empty) {
          const lastDoc = snapshot.docs[0].data();
          if (lastDoc.createdAt) {
            const lastDate = lastDoc.createdAt.toDate();
            if (lastDate.toDateString() === new Date().toDateString()) {
              hasJournalToday = true;
            }
          }
        }

        if (!hasJournalToday) {
          setShowNotif(true);
        }
      } catch (err) {
        console.error('AiReminder Firestore Error:', err);
      }
    });
    return () => unsub();
  }, []);

  if (!showNotif || !isVisible) return null;

  const aiMessage =
    lang === 'en'
      ? `Hi ${userName}, take a quick break and log how your day is going.`
      : `Hai ${userName}, yuk rehat sejenak dan catat harimu di jurnal.`;

  return (
    <div className="fixed top-4 left-4 right-4 max-w-md mx-auto z-[500]">
      <div className="relative rounded-[26px] bg-[#1a1a1f]/82 backdrop-blur-2xl border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_20px_50px_rgba(0,0,0,0.65)] p-3.5 flex items-center gap-3">
        {/* Squircle Icon ala iOS App Icon */}
        <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-600 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] flex items-center justify-center shrink-0">
          <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L14.4 8.6L21 11L14.4 13.4L12 20L9.6 13.4L3 11L9.6 8.6L12 2Z" />
          </svg>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <span className="text-[12px] font-semibold text-white tracking-tight">
              Bri9 Coach
            </span>
            <span className="text-[10.5px] text-white/40">now</span>
          </div>
          <p className="text-[12.5px] text-white/75 leading-snug line-clamp-2">
            {aiMessage}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Link href="/journal">
            <button className="px-3.5 py-2 rounded-full bg-[#0A84FF] hover:bg-[#1a8fff] active:scale-95 text-white text-[12px] font-semibold transition-all shadow-[0_4px_14px_rgba(10,132,255,0.4)]">
              {lang === 'en' ? 'Open' : 'Tulis'}
            </button>
          </Link>
          <button
            onClick={() => setIsVisible(false)}
            aria-label="Dismiss"
            className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white/60 hover:text-white flex items-center justify-center transition"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}