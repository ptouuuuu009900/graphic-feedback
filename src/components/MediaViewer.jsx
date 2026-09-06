import { useState, useEffect } from 'react';
import { collection, addDoc, onSnapshot, serverTimestamp, query, where, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

const formatDateTime = (timestamp) => {
  if (!timestamp) return 'Vừa xong';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const MediaViewer = ({ asset, role }) => {
  const [feedbacks, setFeedbacks] = useState([]);
  const [coords, setCoords] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const [note, setNote] = useState('');
  
  // State phục vụ việc tải bản revision mới (v2, v3...)
  const [showRevisionModal, setShowRevisionModal] = useState(false);
  const [newVersionBase64, setNewVersionBase64] = useState('');

  // Lấy danh sách feedback gắn với asset này
  useEffect(() => {
    if (!asset) return;
    const q = query(collection(db, 'feedbacks'), where("asset_id", "==", asset.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setFeedbacks(data);
    });
    return () => unsubscribe();
  }, [asset]);

  // Click vào ảnh để lấy tọa độ phần trăm (%) nhận xét
  const handleImageClick = (e) => {
    if (role === 'artist') return; // Artist chỉ xem và sửa, PM/Khách mới chấm điểm feedback
    const rect = e.target.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setCoords({ x, y });
    setShowPopup(true);
  };

  const handleSaveFeedback = async () => {
    if (!note.trim()) return;
    try {
      await addDoc(collection(db, 'feedbacks'), {
        asset_id: asset.id,
        content: note,
        x_percent: coords.x,
        y_percent: coords.y,
        feedback_type: 'Point',
        is_resolved: false, // Mặc định là chưa giải quyết
        created_at: serverTimestamp()
      });
      setShowPopup(false);
      setNote('');
      setCoords(null);
    } catch (error) {
      alert("Lỗi lưu nhận xét: " + error.message);
    }
  };

  // Artist bấm nút đổi trạng thái Resolved / Unresolved cho từng cmt
  const toggleResolved = async (feedbackId, currentStatus) => {
    try {
      const fbRef = doc(db, 'feedbacks', feedbackId);
      await updateDoc(fbRef, { is_resolved: !currentStatus });
    } catch (error) {
      alert("Lỗi: " + error.message);
    }
  };

  // Artist tải lên bản revision mới
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewVersionBase64(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const submitNewVersion = async () => {
    if (!newVersionBase64) {
      alert("Vui lòng chọn file hình ảnh phiên bản mới!");
      return;
    }
    try {
      const assetRef = doc(db, 'assets', asset.id);
      const nextVersion = `v${(parseInt(asset.version?.replace('v', '') || '1') + 1)}`;
      await updateDoc(assetRef, {
        file_url: newVersionBase64,
        version: nextVersion,
        status: 'Pending' // Đăng bản mới thì đưa về trạng thái chờ duyệt lại
      });
      setShowRevisionModal(false);
      setNewVersionBase64('');
      alert(`Đã cập nhật lên phiên bản ${nextVersion} thành công!`);
    } catch (error) {
      alert("Lỗi cập nhật phiên bản: " + error.message);
    }
  };

  if (!asset) return <div style={{ padding: '20px' }}>Vui lòng chọn một sản phẩm từ Dashboard!</div>;

  return (
    <div style={{ display: 'flex', gap: '30px', padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      
      {/* CỘT TRÁI: KHU VỰC HIỂN THỊ ẢNH & ĐIỂM CHẤM */}
      <div style={{ flex: 7, background: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
          <div>
            <h2 style={{ margin: '0 0 5px 0', color: '#333' }}>Đang duyệt Ảnh: {asset.title}</h2>
            <span style={{ background: '#0052cc', color: 'white', padding: '2px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold' }}>Phiên bản: {asset.version || 'v1'}</span>
          </div>

          {/* Nút dành riêng cho Artist đăng bản sửa mới */}
          {role === 'artist' && (
            <button 
              onClick={() => setShowRevisionModal(true)}
              style={{ background: '#36b37e', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}
            >
              🔄 Tải lên phiên bản mới (Revision)
            </button>
          )}
        </div>

        <p style={{ color: '#888', fontStyle: 'italic', marginBottom: '15px' }}>
          {role === 'artist' ? '* Danh sách góp ý từ PM/Khách hàng.' : '* Bấm trực tiếp vào ảnh để để lại điểm góp ý.'}
        </p>

        {/* Khung chứa ảnh */}
        <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%', cursor: role === 'artist' ? 'default' : 'crosshair' }} onClick={handleImageClick}>
          <img src={asset.file_url} alt={asset.title} style={{ width: '100%', display: 'block', borderRadius: '8px' }} />

          {/* Các ghim đánh dấu tọa độ feedback */}
          {feedbacks.map((fb, index) => (
            fb.feedback_type === 'Point' && (
              <div key={fb.id} style={{
                position: 'absolute', top: `${fb.y_percent}%`, left: `${fb.x_percent}%`,
                transform: 'translate(-50%, -50%)', width: '24px', height: '24px',
                background: fb.is_resolved ? '#36b37e' : '#de350b', color: 'white',
                borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '12px', fontWeight: 'bold', border: '2px solid white', boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
              }}>
                {index + 1}
              </div>
            )
          ))}
        </div>

        {/* POPUP NHẬP GÓP Ý CHO PM */}
        {showPopup && (
          <div style={{
            position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            background: 'white', padding: '20px', borderRadius: '10px', boxShadow: '0 10px 30px rgba(0,0,0,0.3)', zIndex: 100, minWidth: '300px',
            display: 'flex', flexDirection: 'column', gap: '12px'
          }}>
            <strong style={{ color: '#0052cc', fontSize: '16px', margin: 0 }}>Thêm góp ý tại điểm này</strong>
            <textarea 
              placeholder="Nhập nội dung cần sửa..." value={note} onChange={(e) => setNote(e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box', padding: '10px', borderRadius: '6px', border: '2px solid #dfe1e6', resize: 'none', height: '80px', outline: 'none' }} autoFocus
            />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowPopup(false)} style={{ background: '#f4f5f7', border: 'none', padding: '8px 14px', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>Hủy</button>
              <button onClick={handleSaveFeedback} style={{ background: '#0052cc', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>Lưu</button>
            </div>
          </div>
        )}

        {/* MODAL ĐĂNG TẢI PHIÊN BẢN MỚI CHO ARTIST */}
        {showRevisionModal && (
          <div style={{
            position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            background: 'white', padding: '25px', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.3)', zIndex: 100, width: '380px',
            display: 'flex', flexDirection: 'column', gap: '15px'
          }}>
            <h3 style={{ margin: 0, color: '#172b4d' }}>Tải lên phiên bản mới (Revision)</h3>
            <p style={{ margin: 0, fontSize: '13px', color: '#6b778c' }}>Chọn file ảnh bản vá mới từ máy tính của bạn:</p>
            <input type="file" accept="image/*" onChange={handleFileChange} style={{ padding: '8px', border: '1px solid #dfe1e6', borderRadius: '6px' }} />
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
              <button onClick={() => setShowRevisionModal(false)} style={{ background: '#f4f5f7', border: 'none', padding: '8px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>Hủy</button>
              <button onClick={submitNewVersion} style={{ background: '#36b37e', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>Xác nhận up bản mới</button>
            </div>
          </div>
        )}
      </div>

      {/* CỘT PHẢI: DANH SÁCH FEEDBACK & TRẠNG THÁI RESOLVED */}
      <div style={{ flex: 3, background: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', height: '75vh', overflowY: 'auto' }}>
        <h3 style={{ margin: '0 0 15px 0', borderBottom: '2px solid #f4f5f7', paddingBottom: '10px' }}>Danh sách góp ý</h3>
        {feedbacks.length === 0 ? (
          <p style={{ color: '#888', fontStyle: 'italic' }}>Chưa có góp ý nào.</p>
        ) : (
          feedbacks.map((fb, index) => (
            <div key={fb.id} style={{ 
              background: fb.is_resolved ? '#f4f5f7' : '#f0f7ff', 
              padding: '12px', marginBottom: '12px', borderRadius: '8px', 
              borderLeft: `4px solid ${fb.is_resolved ? '#36b37e' : '#de350b'}`,
              opacity: fb.is_resolved ? 0.7 : 1
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontWeight: 'bold', color: '#172b4d', fontSize: '13px' }}>
                <span>#{index + 1} {fb.feedback_type === 'Timeline' ? `Mốc ${fb.time_mark}s` : 'Góp ý ảnh'}</span>
                
                <button 
                  onClick={() => toggleResolved(fb.id, fb.is_resolved)}
                  style={{ 
                    background: fb.is_resolved ? '#36b37e' : 'white', 
                    color: fb.is_resolved ? 'white' : '#42526e', 
                    border: '1px solid #dfe1e6', 
                    padding: '2px 8px', 
                    borderRadius: '4px', 
                    cursor: 'pointer', 
                    fontSize: '11px', 
                    fontWeight: 'bold' 
                  }}>
                  {fb.is_resolved ? 'Đã sửa' : 'Đánh dấu đã sửa'}
                </button>
              </div>

              {/* 👉 THÊM DÒNG HIỂN THỊ THỜI GIAN BÌNH LUẬN NÀY VÀO */}
              <div style={{ fontSize: '11px', color: '#6b778c', marginBottom: '6px' }}>
                {formatDateTime(fb.created_at)}
              </div>

              {/* Nội dung comment */}
              <div style={{ color: '#333', fontSize: '14px', textDecoration: fb.is_resolved ? 'line-through' : 'none' }}>
                {fb.content}
              </div>
            </div>
          ))
        )}
      </div>

    </div>
  );
};

export default MediaViewer;