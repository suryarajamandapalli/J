// js/firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, RecaptchaVerifier, signInWithPhoneNumber, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-analytics.js";
import { initializeFirestore, doc, setDoc, getDoc, updateDoc, collection, addDoc, query, where, getDocs, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCEsi8xbDV76EXdvuUV-jo7v8efVgHHY-0",
    authDomain: "justify-auth.firebaseapp.com",
    projectId: "justify-auth",
    storageBucket: "justify-auth.firebasestorage.app",
    messagingSenderId: "437028094746",
    appId: "1:437028094746:web:cb52cded96a48a176c22a3",
    measurementId: "G-0X3PPVHB60"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// FORCED LONG POLLING + Custom Database ID 'justify'
const db = initializeFirestore(app, {
    experimentalForceLongPolling: true,
    useFetchStreams: false
}, "justify");

const googleProvider = new GoogleAuthProvider();
const analytics = getAnalytics(app);

// Export to window for non-module scripts if needed
window.fbAuth = {
    auth,
    db,
    doc,
    setDoc,
    getDoc,
    updateDoc,
    collection,
    addDoc,
    query,
    where,
    getDocs,
    orderBy,
    limit,
    googleProvider,
    RecaptchaVerifier,
    signInWithPhoneNumber,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    sendEmailVerification,
    onAuthStateChanged,
    signOut
};
