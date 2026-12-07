// Firebase initialization for ShetiSutra Web App
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyBAG-Hj8rSBzv5a-BlMnXtdn1LkRl8cpJw",
  authDomain: "shetisutra-8e901.firebaseapp.com",
  projectId: "shetisutra-8e901",
  storageBucket: "shetisutra-8e901.firebasestorage.app",
  messagingSenderId: "686189848621",
  appId: "1:686189848621:web:a23326c9aa0af272c6f0a4",
  measurementId: "G-5H0WE9HXZG",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

let analyticsInstance = null;
if (typeof window !== "undefined") {
  isSupported()
    .then((supported) => {
      if (supported) {
        analyticsInstance = getAnalytics(app);
      }
    })
    .catch(() => undefined);
}

export { app, analyticsInstance, firebaseConfig };
