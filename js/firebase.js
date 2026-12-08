
// Firebase modular SDK setup
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js";

export const firebaseConfig = {
  apiKey: "AIzaSyDtw0sUr2zoRGNNWU8OXrTt1CTULHuGLCs",
  authDomain: "sys-dashdeck-2026.firebaseapp.com",
  projectId: "sys-dashdeck-2026",
  storageBucket: "sys-dashdeck-2026.firebasestorage.app",
  messagingSenderId: "849016425684",
  appId: "1:849016425684:web:81a8d5422baaa65a667f41"
};

export const firebaseConfigured = true;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app);

export { app, auth, db, functions };
