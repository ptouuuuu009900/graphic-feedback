import { useState } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../firebase";

export default function Login({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      alert("Vui lòng nhập đầy đủ email và mật khẩu!");
      return;
    }

    setLoading(true);
    try {
      const q = query(
        collection(db, "users"), 
        where("email", "==", email),
        where("password", "==", password)
      );
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const userData = querySnapshot.docs[0].data();
        const userRole = userData.role;

        if (userRole === "pm" || userRole === "artist") {
          localStorage.setItem("userRole", userRole);
          localStorage.setItem("userEmail", email);
          onLoginSuccess(userRole);
        } else {
          alert("Tài khoản này chưa được phân quyền PM hoặc Artist hợp lệ!");
        }
      } else {
        alert("Sai email hoặc mật khẩu!");
      }
    } catch (error) {
      console.error("Lỗi đăng nhập:", error);
      alert("Đăng nhập thất bại!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "#f4f5f7", fontFamily: "Arial, sans-serif" }}>
      {/* Tăng width từ 350px lên 480px, tăng padding lên 40px cho to bự */}
      <form onSubmit={handleLogin} style={{ background: "white", padding: "40px", borderRadius: "14px", boxShadow: "0 6px 24px rgba(0,0,0,0.12)", width: "480px", display: "flex", flexDirection: "column", gap: "20px" }}>
        
        {/* Tiêu đề bự hơn, căn giữa chuẩn chỉnh */}
        <h2 style={{ textAlign: "center", color: "#172b4d", margin: "0 0 10px 0", fontSize: "22px", lineHeight: "1.4" }}>
          Đăng nhập Hệ thống Thu Thập Phản hồi - I8 Studio
        </h2>
        
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <label style={{ fontSize: "14px", fontWeight: "bold", color: "#42526e" }}>Email</label>
          <input 
            type="email" 
            placeholder="Ví dụ: abc@gmail.com" 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            required 
            // Tăng padding ô input cho dày dặn, dễ nhìn
            style={{ padding: "12px 14px", borderRadius: "8px", border: "1px solid #dfe1e6", outline: "none", fontSize: "15px" }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <label style={{ fontSize: "14px", fontWeight: "bold", color: "#42526e" }}>Mật khẩu</label>
          <input 
            type="password" 
            placeholder="Mật khẩu..." 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            required 
            style={{ padding: "12px 14px", borderRadius: "8px", border: "1px solid #dfe1e6", outline: "none", fontSize: "15px" }}
          />
        </div>

        <button 
          type="submit" 
          disabled={loading}
          // Tăng padding nút bấm cho bự, dễ click
          style={{ background: "#0052cc", color: "white", border: "none", padding: "14px", borderRadius: "8px", cursor: "pointer", fontWeight: "bold", fontSize: "16px", marginTop: "10px" }}
        >
          {loading ? "Đang kiểm tra..." : "Đăng nhập"}
        </button>
      </form>
    </div>
  );
}