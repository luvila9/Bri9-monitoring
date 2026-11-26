// src/lib/firebase.ts
import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth, initializeAuth, indexedDBLocalPersistence, Auth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyD4wBvhQPWY_9Txzp-XTJ9m246kvQ0wSaM",
  authDomain: "bri9-monitoring.firebaseapp.com",
  projectId: "bri9-monitoring",
  storageBucket: "bri9-monitoring.firebasestorage.app",
  messagingSenderId: "1009034796375",
  appId: "1:1009034796375:web:f7072df239ee7417613212",
  measurementId: "G-1K14D7Q5C0"
};

// MENDETEKSI TIPE DATA SECARA EKSPLISIT UNTUK TYPESCRIPT
let app: FirebaseApp;
let auth: Auth;

if (!getApps().length) {
  app = initializeApp(firebaseConfig);
  
  // MENCEGAH ERROR SAAT PROSES BUILD NEXT.JS (SSR)
  // indexedDB hanya dieksekusi jika berjalan di Browser / HP
  if (typeof window !== "undefined") {
    auth = initializeAuth(app, {
      persistence: indexedDBLocalPersistence
    });
  } else {
    auth = getAuth(app);
  }
} else {
  app = getApp();
  auth = getAuth(app);
}

export const db = getFirestore(app);
export const storage = getStorage(app);
export { auth };