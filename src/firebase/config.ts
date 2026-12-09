import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  getFirestore, initializeFirestore,
  persistentLocalCache, persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

const env = import.meta.env;

const firebaseConfig = {
  apiKey:            env.VITE_FIREBASE_API_KEY,
  authDomain:        env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             env.VITE_FIREBASE_APP_ID,
};

/**
 * 必須の設定値が揃っているときだけ Firebase を有効にする。
 * 未設定ならデモモード（localStorage保存・ログインなし）で動く。
 * App.tsx がこの値で分岐するため、未設定時に auth / db が使われることはない。
 */
export const isFirebaseConfigured = Boolean(
  env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID,
);

const app: FirebaseApp | null = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;

function createDb(firebaseApp: FirebaseApp): Firestore {
  try {
    // オフライン対応（IndexedDB永続キャッシュ。複数タブ同時利用にも対応）
    return initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch (err) {
    console.warn('Firestore persistence is unavailable; falling back to memory cache.', err);
    return getFirestore(firebaseApp);
  }
}

export const auth = (app ? getAuth(app) : null) as Auth;
export const db = (app ? createDb(app) : null) as Firestore;
export const googleProvider = new GoogleAuthProvider();
