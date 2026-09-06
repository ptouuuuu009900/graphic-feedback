import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Thông tin kết nối lấy từ Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyC-I2pQqjhC-nA9O89wkX6E8Ym5_I_jTg8",
  authDomain: "graphic-feedback-system.firebaseapp.com",
  projectId: "graphic-feedback-system",
  storageBucket: "graphic-feedback-system.firebasestorage.app",
  messagingSenderId: "461685971690",
  appId: "1:461685971690:web:d9828ef4312123b3011593"
};

// Khởi tạo ứng dụng và xuất database ra để xài
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);