import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBAjO6a8BqGSKGn7zTq_2j2pBPPiyRE1d8",
  authDomain: "docai-hub-4c118.firebaseapp.com",
  projectId: "docai-hub-4c118",
  storageBucket: "docai-hub-4c118.firebasestorage.app",
  messagingSenderId: "233861120414",
  appId: "1:233861120414:web:cf0a7d961ec776279e168f",
  measurementId: "G-0PE0L3G44V",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export default app;
export const db = getFirestore(app);
