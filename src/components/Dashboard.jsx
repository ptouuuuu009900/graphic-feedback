import { useState, useEffect } from 'react';
import { collection, addDoc, onSnapshot, query, orderBy, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';

// Hàm chuyển đổi thời gian chuẩn Việt Nam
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

const Dashboard = ({ role, onSelectAsset }) => {
  const [assets, setAssets] = useState([]);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('image'); // 'image' hoặc 'video'
  const [fileUrl, setFileUrl] = useState(''); // Dùng cho video (link)
  const [imageBase64, setImageBase64] = useState(''); // Dùng cho ảnh (upload từ máy)
  
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    const q = query(collection(db, 'assets'), orderBy('created_at', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAssets(data);
    });
    return () => unsubscribe();
  }, []);

  // Xử lý chuyển đổi file ảnh từ máy thành chuỗi Base64 để lưu thẳng lên Firestore
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImageBase64(reader.result); // Lưu chuỗi base64 của ảnh
      };
      reader.readAsDataURL(file);
    }
  };

  // Đăng tải sản phẩm mới
  const handleCreateAsset = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    // Nếu là ảnh thì bắt buộc phải có ảnh, nếu là video phải có link
    const finalUrl = type === 'image' ? imageBase64 : fileUrl;
    if (!finalUrl) {
      alert(type === 'image' ? "Vui lòng chọn file hình ảnh!" : "Vui lòng dán link video!");
      return;
    }

    try {
      await addDoc(collection(db, 'assets'), {
        title,
        file_url: finalUrl,
        type,
        status: 'Pending',
        version: 'v1',
        created_at: new Date()
      });
      setTitle('');
      setFileUrl('');
      setImageBase64('');
      alert("Đăng tải sản phẩm thành công!");
    } catch (error) {
      alert("Lỗi: " + error.message);
    }
  };

  const handleUpdateStatus = async (id, newStatus, e) => {
    e.stopPropagation();
    try {
      const assetRef = doc(db, 'assets', id);
      await updateDoc(assetRef, { status: newStatus });
    } catch (error) {
      alert("Lỗi cập nhật: " + error.message);
    }
  };

  const handleDeleteAsset = async (id, e) => {
    e.stopPropagation();
    if (window.confirm("Bạn có chắc muốn xóa sản phẩm này không?")) {
      await deleteDoc(doc(db, 'assets', id));
    }
  };

  const filteredAssets = assets.filter(item => {
    if (filterStatus === 'all') return true;
    return item.status === filterStatus;
  });

  const renderStatusBadge = (status) => {
    switch(status) {
      case 'Approved':
        return <span style={{ background: '#36b37e', color: 'white', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold' }}>Đã duyệt</span>;
      case 'Revision':
        return <span style={{ background: '#de350b', color: 'white', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold' }}>Cần sửa</span>;
      default:
        return <span style={{ background: '#ffab00', color: 'white', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold' }}>Chờ duyệt</span>;
    }
  };

  return (
    <div style={{ padding: '30px', maxWidth: '1200px', margin: '0 auto' }}>
      
      {/* FORM ĐĂNG TẢI LINH HOẠT THEO LOẠI */}
      {role === 'artist' && (
        <div style={{ background: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', marginBottom: '30px' }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#172b4d' }}>Đăng tải sản phẩm mới</h3>
          <form onSubmit={handleCreateAsset} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            
            <input 
              type="text" placeholder="Tên dự án/tiêu đề..." value={title} onChange={(e) => setTitle(e.target.value)}
              style={{ flex: 2, padding: '10px', borderRadius: '6px', border: '1px solid #dfe1e6' }}
            />

            <select value={type} onChange={(e) => setType(e.target.value)} style={{ padding: '10px', borderRadius: '6px', border: '1px solid #dfe1e6' }}>
              <option value="image">Hình ảnh</option>
              <option value="video">Video</option>
            </select>

            {/* Thay đổi ô nhập liệu tùy thuộc vào chọn Ảnh hay Video */}
            {type === 'image' ? (
              <input 
                type="file" accept="image/*" onChange={handleImageChange}
                style={{ flex: 3, padding: '6px', borderRadius: '6px', border: '1px solid #dfe1e6', background: '#f8f9fa' }}
              />
            ) : (
              <input 
                type="text" placeholder="Dán link video (MP4, YouTube, Drive)..." value={fileUrl} onChange={(e) => setFileUrl(e.target.value)}
                style={{ flex: 3, padding: '10px', borderRadius: '6px', border: '1px solid #dfe1e6' }}
              />
            )}

            <button type="submit" style={{ background: '#0052cc', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
              Đăng tải
            </button>
          </form>
        </div>
      )}

      {/* THANH LỌC & DANH SÁCH */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ margin: 0, color: '#172b4d' }}>Danh sách sản phẩm cần duyệt</h2>
        
        <div style={{ display: 'flex', gap: '6px', background: 'white', padding: '6px', borderRadius: '8px', boxShadow: '0 2px 6px rgba(0,0,0,0.05)' }}>
          <button onClick={() => setFilterStatus('all')} style={{ background: filterStatus === 'all' ? '#0052cc' : 'transparent', color: filterStatus === 'all' ? 'white' : '#42526e', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>Tất cả</button>
          <button onClick={() => setFilterStatus('Pending')} style={{ background: filterStatus === 'Pending' ? '#ffab00' : 'transparent', color: filterStatus === 'Pending' ? 'white' : '#42526e', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>Chờ duyệt</button>
          <button onClick={() => setFilterStatus('Revision')} style={{ background: filterStatus === 'Revision' ? '#de350b' : 'transparent', color: filterStatus === 'Revision' ? 'white' : '#42526e', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>Cần sửa</button>
          <button onClick={() => setFilterStatus('Approved')} style={{ background: filterStatus === 'Approved' ? '#36b37e' : 'transparent', color: filterStatus === 'Approved' ? 'white' : '#42526e', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>Đã duyệt</button>
        </div>
      </div>

      {filteredAssets.length === 0 ? (
        <p style={{ color: '#888', fontStyle: 'italic', background: 'white', padding: '30px', borderRadius: '8px', textAlign: 'center' }}>Không có sản phẩm nào trong mục này.</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
          {filteredAssets.map((asset) => (
            <div 
              key={asset.id} 
              onClick={() => onSelectAsset(asset)}
              style={{ background: 'white', borderRadius: '10px', overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', cursor: 'pointer', display: 'flex', flexDirection: 'column' }}
            >
              <div style={{ height: '160px', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
                {asset.type === 'video' ? (
                  <div style={{ color: 'white', fontWeight: 'bold' }}>▶ [VIDEO LINK]</div>
                ) : (
                  <img src={asset.file_url} alt={asset.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                )}
                <div style={{ position: 'absolute', top: '10px', left: '10px' }}>
                  {renderStatusBadge(asset.status)}
                </div>
              </div>

              <div style={{ padding: '15px', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
                <div>
                  <h4 style={{ margin: '0 0 5px 0', color: '#172b4d' }}>{asset.title}</h4>
                  <div style={{ fontSize: '12px', color: '#888', display: 'flex', flexDirection: 'column', gap: '2px', marginBottom: '8px' }}>
                    <span>Loại: {asset.type ? asset.type.toUpperCase() : 'IMAGE'} | Phiên bản: {asset.version || 'v1'}</span>
                    <span style={{ color: '#0052cc', fontWeight: '500' }}>
                      Đăng lúc: {formatDateTime(asset.created_at)}
                    </span>
                  </div>
                </div>

                <div style={{ marginTop: '15px', display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid #f4f5f7', paddingTop: '10px' }}>
                  {role === 'pm' && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '4px' }} onClick={(e) => e.stopPropagation()}>
                      <button onClick={(e) => handleUpdateStatus(asset.id, 'Pending', e)} style={{ flex: 1, fontSize: '11px', padding: '4px', background: '#ffab00', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Chờ</button>
                      <button onClick={(e) => handleUpdateStatus(asset.id, 'Revision', e)} style={{ flex: 1, fontSize: '11px', padding: '4px', background: '#de350b', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Sửa</button>
                      <button onClick={(e) => handleUpdateStatus(asset.id, 'Approved', e)} style={{ flex: 1, fontSize: '11px', padding: '4px', background: '#36b37e', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Duyệt</button>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', color: '#0052cc', fontWeight: 'bold' }}>Bấm để xem chi tiết →</span>
                    
                    <div style={{ display: 'flex', gap: '6px' }} onClick={(e) => e.stopPropagation()}>
                      {/* Copy link */}
                      <button 
                        onClick={() => {
                          const shareUrl = `${window.location.origin}/?reviewId=${asset.id}`;
                          navigator.clipboard.writeText(shareUrl);
                          alert(`Đã sao chép link review của "${asset.title}"!`);
                        }}
                        style={{ background: '#0052cc', border: 'none', color: 'white', cursor: 'pointer', fontSize: '11px', padding: '3px 8px', borderRadius: '4px', fontWeight: 'bold' }}
                        title="Copy link"
                      >
                      Copy link
                      </button>

                      {role === 'pm' && (
                        <button onClick={(e) => handleDeleteAsset(asset.id, e)} style={{ background: 'transparent', border: 'none', color: '#de350b', cursor: 'pointer', fontSize: '12px' }}>Xóa</button>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
};

export default Dashboard;