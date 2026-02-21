// Import Firebase Core
import { initializeApp } from "firebase/app";

// Import Firebase Services yang akan dipakai
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Konfigurasi Firebase kamu
const firebaseConfig = {
  apiKey: "AIzaSyDXx6N5045s1IkHd3MQQfmuPv64gfV---o",
  authDomain: "kurir-app-2.firebaseapp.com",
  projectId: "kurir-app-2",
  storageBucket: "kurir-app-2.firebasestorage.app",
  messagingSenderId: "691736709084",
  appId: "1:691736709084:web:2dbfce05829a2e5f4a3119",
  measurementId: "G-G7HV3BNY0W"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// ✅ EXPORT services supaya bisa dipakai di halaman lain
export const auth = getAuth(app);
export const firestore = getFirestore(app);
export const storage = getStorage(app);
