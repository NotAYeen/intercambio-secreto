import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDPWDxiR27CgFKicRka5FFLOsk5MNEBfZw',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'intercambio-nav-24dic.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'intercambio-nav-24dic',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'intercambio-nav-24dic.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '511101841459',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:511101841459:web:e1b2d37019dfa6b896b346',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
