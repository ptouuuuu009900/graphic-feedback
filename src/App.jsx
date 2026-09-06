import { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';
import Dashboard from './components/Dashboard';
import MediaViewer from './components/MediaViewer';
import VideoViewer from './components/VideoViewer';

function App() {
  const [currentRole, setCurrentRole] = useState('pm'); 
  const [selectedAsset, setSelectedAsset] = useState(null);
  
  // 👉 Khởi tạo reviewId và trạng thái loading trực tiếp ngay từ đầu (tránh gọi setState đồng bộ trong effect)
  const [reviewId] = useState(() => new URLSearchParams(window.location.search).get('reviewId'));
  const [clientAsset, setClientAsset] = useState(null);
  const [loadingClient, setLoadingClient] = useState(!!reviewId); // Chỉ bật loading nếu thực sự có reviewId

  // Chỉ dùng useEffect để thực hiện tác vụ bất đồng bộ (Fetch data từ Firebase)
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
        setLoadingClient(false); // Chỉ tắt loading sau khi fetch xong (bất đồng bộ -> Không bị lỗi)
      }
    };

    fetchAssetForClient();
  }, [reviewId]);

  // 1. NẾU ĐANG Ở CHẾ ĐỘ KHÁCH HÀNG MỞ LINK CHIA SẺ
  if (reviewId) {
    if (loadingClient) return <div style={{ textAlign: 'center', padding: '50px', fontSize: '18px' }}>Đang tải dữ liệu dự án cho khách hàng...</div>;
    if (!clientAsset) return <div style={{ textAlign: 'center', padding: '50px', color: 'red', fontSize: '18px' }}>Không tìm thấy tài sản cần review!</div>;

    return (
      <div style={{ fontFamily: 'Arial, sans-serif', background: '#f4f5f7', minHeight: '100vh', paddingBottom: '30px' }}>
        <div style={{ background: '#0052cc', color: 'white', padding: '12px 20px', textAlign: 'center', fontWeight: 'bold', fontSize: '14px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
        GIAO DIỆN KHÁCH HÀNG REVIEW — Bạn có thể xem và để lại góp ý trực tiếp.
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

  // 2. NẾU Ở CHẾ ĐỘ NỘI BỘ (PM / ARTIST) BÌNH THƯỜNG
  return (
    <div style={{ fontFamily: 'Arial, sans-serif', background: '#f4f5f7', minHeight: '100vh' }}>
      
      {/* THANH ĐỔI VAI TRÒ DEMO */}
      <div style={{ background: '#172b4d', color: 'white', padding: '10px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '14px' }}>
        <span><strong>I8 Studio Feedback System</strong> — Đang thao tác dưới quyền: <span style={{ color: '#ffab00', textTransform: 'uppercase', fontWeight: 'bold' }}>{currentRole}</span></span>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button 
            onClick={() => setCurrentRole('pm')}
            style={{ background: currentRole === 'pm' ? '#0052cc' : '#ffffff20', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
          >
          Giao diện PM
          </button>
          <button 
            onClick={() => setCurrentRole('artist')}
            style={{ background: currentRole === 'artist' ? '#0052cc' : '#ffffff20', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
          >
          Giao diện Artist
          </button>
        </div>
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