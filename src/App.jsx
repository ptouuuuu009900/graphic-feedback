import { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { db, auth } from './firebase';
import Dashboard from './components/Dashboard';
import MediaViewer from './components/MediaViewer';
import VideoViewer from './components/VideoViewer';
import Login from './components/Login';

function App() {
  // Lấy role từ localStorage để duy trì trạng thái đăng nhập khi F5 trang
  const [currentRole, setCurrentRole] = useState(() => localStorage.getItem('userRole') || null);
  const [selectedAsset, setSelectedAsset] = useState(null);
  
  const [reviewId] = useState(() => new URLSearchParams(window.location.search).get('reviewId'));
  const [clientAsset, setClientAsset] = useState(null);
  const [loadingClient, setLoadingClient] = useState(!!reviewId);

  useEffect(() => {
    if (!reviewId) return;

    const fetchAssetForClient = async () => {
      try {
        const docRef = doc(db, 'assets', reviewId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setClientAsset({ id: docSnap.id, ...docSnap.data() });
        } else {
          alert("Sản phẩm không tồn tại hoặc đã bị xóa!");
        }
      } catch (error) {
        console.error("Lỗi tải sản phẩm cho khách:", error);
      } finally {
        setLoadingClient(false);
      }
    };

    fetchAssetForClient();
  }, [reviewId]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem('userRole');
      localStorage.removeItem('userEmail');
      setCurrentRole(null);
      setSelectedAsset(null);
    } catch (error) {
      console.error("Lỗi đăng xuất:", error);
    }
  };

  // 1. NẾU ĐANG Ở CHẾ ĐỘ KHÁCH HÀNG MỞ LINK CHIA SẺ
  if (reviewId) {
    if (loadingClient) return <div style={{ textAlign: 'center', padding: '50px', fontSize: '18px' }}>Đang tải dữ liệu dự án cho khách hàng...</div>;
    if (!clientAsset) return <div style={{ textAlign: 'center', padding: '50px', color: 'red', fontSize: '18px' }}>Không tìm thấy tài sản cần review!</div>;

    return (
      <div style={{ fontFamily: 'Arial, sans-serif', background: '#f4f5f7', minHeight: '100vh', paddingBottom: '30px' }}>
        <div style={{ background: '#172b4d', color: 'white', padding: '18px 20px', textAlign: 'center', fontWeight: 'bold', fontSize: '17px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
        KHÁCH HÀNG — Bạn có thể xem và để lại góp ý trực tiếp.
        </div>
        <div style={{ marginTop: '20px' }}>
          {clientAsset.type === 'video' ? (
            <VideoViewer asset={clientAsset} role="client" />
          ) : (
            <MediaViewer asset={clientAsset} role="client" />
          )}
        </div>
      </div>
    );
  }

  // 2. NẾU CHƯA ĐĂNG NHẬP -> HIỂN THỊ TRANG LOGIN
  if (!currentRole) {
    return <Login onLoginSuccess={(role) => setCurrentRole(role)} />;
  }

  // 3. NẾU ĐÃ ĐĂNG NHẬP NỘI BỘ (PM HOẶC ARTIST)
  return (
    <div style={{ fontFamily: 'Arial, sans-serif', background: '#f4f5f7', minHeight: '100vh' }}>
      
      {/* THANH HEADER THAY THẾ CHO NÚT ĐỔI ROLE CŨ (CÓ NÚT ĐĂNG XUẤT) */}
      <div style={{ background: '#172b4d', color: 'white', padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '17px' }}>
        <span>
          <strong>Hệ thống Thu Thập Phản hồi - I8 Studio</strong> — Đang thao tác dưới quyền: <span style={{ color: '#ffab00', textTransform: 'uppercase', fontWeight: 'bold' }}>{currentRole}</span>
        </span>
        
        <button 
          onClick={handleLogout}
          style={{ background: '#de350b', color: 'white', border: 'none', padding: '6px 14px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}
        >
          Đăng xuất
        </button>
      </div>

      {!selectedAsset ? (
        <Dashboard 
          role={currentRole} 
          onSelectAsset={(asset) => setSelectedAsset(asset)} 
        />
      ) : (
        <div>
          <button 
            onClick={() => setSelectedAsset(null)}
            style={{ margin: '20px 20px 0 20px', background: '#42526e', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
          >
            ← Quay lại Dashboard
          </button>

          {selectedAsset.type === 'video' ? (
            <VideoViewer asset={selectedAsset} role={currentRole} />
          ) : (
            <MediaViewer asset={selectedAsset} role={currentRole} />
          )}
        </div>
      )}

    </div>
  );
}

export default App;