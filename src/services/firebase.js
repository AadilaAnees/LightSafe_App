import { initializeApp, getApps } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.apiKey !== "your_api_key_here" &&
  !firebaseConfig.apiKey.includes("your_")
);

let app = null;
let authInstance = null;
let dbInstance = null;

// Per-session fallback UID so two devices without Firebase Auth UID still stay distinct
const sessionFallbackUid =
  "anon_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    authInstance = getAuth(app);
    dbInstance = getFirestore(app);

    signInAnonymously(authInstance).catch((err) =>
      console.warn("[Firebase] Anonymous sign-in warning:", err.message)
    );
  } catch (error) {
    console.warn("[Firebase] Initialization error:", error.message);
  }
} else {
  console.log(
    "[Firebase] EXPO_PUBLIC_FIREBASE_API_KEY is not configured in .env. Running in offline/demo mode."
  );
}

const fallbackAuth = {
  currentUser: { uid: sessionFallbackUid, isAnonymous: true },
  signOut: async () => {},
  onAuthStateChanged: (cb) => {
    if (typeof cb === "function") {
      cb({ uid: sessionFallbackUid, isAnonymous: true });
    }
    return () => {};
  },
};

export const auth = authInstance || fallbackAuth;
export const db = dbInstance;

/** Returns the current user's UID, or a unique per-session fallback UID. */
export const getUID = () => auth?.currentUser?.uid ?? sessionFallbackUid;
