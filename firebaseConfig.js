import { initializeApp, getApps, getApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Your web app's Firebase configuration
// const firebaseConfig = {
//   apiKey: "AIzaSyDYvjghcVgSogaDkHhJ-pD_63FLKv-x7C0",
//   authDomain: "ieltsweb-mobile.firebaseapp.com",
//   projectId: "ieltsweb-mobile",
//   storageBucket: "ieltsweb-mobile.firebasestorage.app",
//   messagingSenderId: "109228339858",
//   appId: "1:109228339858:web:6301d06809c5ced389ec4b"
// };

const firebaseConfig = {
  apiKey: "AIzaSyCTlcnM2giVpIovjvCiOecnxCmfmlgNp-4",
  authDomain: "test-64062.firebaseapp.com",
  projectId: "test-64062",
  storageBucket: "test-64062.firebasestorage.app",
  messagingSenderId: "586476874439",
  appId: "1:586476874439:web:73cae7cb4843517af1ece2"
};



// Khởi tạo Firebase App (tránh lỗi khởi tạo trùng lặp khi reload)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Khởi tạo Auth kèm AsyncStorage
const auth = firebaseAuth.initializeAuth(app, {
  persistence: firebaseAuth.getReactNativePersistence(AsyncStorage),
});

const db = getFirestore(app);

export { app, auth, db };