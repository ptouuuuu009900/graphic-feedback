import { useState, useEffect, useRef } from 'react';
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

const VideoViewer = ({ asset }) => {
  const [feedbacks, setFeedbacks] = useState([]);
  const [showPopup, setShowPopup] = useState(false);
  const [note, setNote] = useState('');
  
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [driveSeconds, setDriveSeconds] = useState(0);
  const [isDriveRunning, setIsDriveRunning] = useState(false);

  const videoRef = useRef(null);
  const iframeRef = useRef(null);

  useEffect(() => {
    if (!asset) return;
    const q = query(collection(db, 'feedbacks'), where("asset_id", "==", asset.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const videoFeedbacks = data.filter(fb => fb.feedback_type === 'Timeline');
      videoFeedbacks.sort((a, b) => a.time_mark - b.time_mark);
      setFeedbacks(videoFeedbacks);
    });
    return () => unsubscribe();
  }, [asset]);

  // Đồng hồ cho YouTube/MP4
  useEffect(() => {
    let interval = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setCurrentTime((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Đồng hồ riêng độc lập cho Google Drive
  useEffect(() => {
    let interval = null;
    if (isDriveRunning) {
      interval = setInterval(() => {
        setDriveSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isDriveRunning]);

  const getEmbedInfo = (url) => {
    if (!url) return { type: 'mp4', src: '' };
    if (url.includes('youtube.com/watch?v=')) {
      const videoId = url.split('v=')[1]?.split('&')[0];
      return { type: 'youtube', src: `https://www.youtube.com/embed/${videoId}?enablejsapi=1` };
    }
    if (url.includes('youtu.be/')) {
      const videoId = url.split('youtu.be/')[1]?.split('?')[0];
      return { type: 'youtube', src: `https://www.youtube.com/embed/${videoId}?enablejsapi=1` };
    }
    if (url.includes('drive.google.com')) {
      let embedUrl = url;
      if (url.includes('/view')) {
        embedUrl = url.replace('/view', '/preview');
      } else if (!url.includes('/preview')) {
        embedUrl = `${url.trim()}/preview`;
      }
      return { type: 'drive', src: embedUrl };
    }
    return { type: 'mp4', src: url };
  };

  const sendYouTubeCommand = (command) => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: command, args: '' }),
        '*'
      );
    }
  };

  const handlePlayAll = () => {
    setIsPlaying(true);
    sendYouTubeCommand('playVideo');
    if (videoRef.current) videoRef.current.play();
  };

  const handlePauseAll = () => {
    setIsPlaying(false);
    sendYouTubeCommand('pauseVideo');
    if (videoRef.current) videoRef.current.pause();
    setShowPopup(true);
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Hàm đánh dấu đã sửa / chưa sửa cho Artist trong VideoViewer
  const toggleResolved = async (feedbackId, currentStatus) => {
    try {
      const fbRef = doc(db, 'feedbacks', feedbackId);
      await updateDoc(fbRef, { is_resolved: !currentStatus });
    } catch (error) {
      alert("Lỗi: " + error.message);
    }
  };

  const handleSaveFeedback = async () => {
    if (!note.trim()) return;
    try {
      await addDoc(collection(db, 'feedbacks'), {
        asset_id: asset.id,
        content: note,
        time_mark: currentTime,
        feedback_type: 'Timeline',
        is_resolved: false,
        created_at: serverTimestamp()
      });
      setShowPopup(false);
      setNote('');
    } catch (error) {
      alert("Lỗi lưu dữ liệu: " + error.message);
    }
  };

  if (!asset) return <div style={{ padding: '20px' }}>Vui lòng chọn một dự án từ Dashboard!</div>;

  const videoInfo = getEmbedInfo(asset.file_url);

  return (
    <div style={{ display: 'flex', gap: '30px', padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      
      {/* CỘT TRÁI: KHU VỰC VIDEO */}
      <div style={{ flex: 7, background: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
        <h2 style={{ margin: '0 0 15px 0', color: '#333' }}>Đang duyệt Video: {asset.title}</h2>
        
        <p style={{ color: '#888', fontStyle: 'italic', marginBottom: '15px' }}>
          {videoInfo.type === 'drive' 
            ? '* Sử dụng cụm nút điều khiển bên dưới để Play/Pause đồng thời video và đồng hồ ghi nhận mốc giây.'
            : '* Sử dụng cụm nút điều khiển bên dưới để Play/Pause đồng thời video và đồng hồ ghi nhận mốc giây.'}
        </p>

        {/* Khung chứa video */}
        <div style={{ position: 'relative', background: 'black', borderRadius: '8px', overflow: 'hidden', aspectRatio: '16/9' }}>
          {videoInfo.type === 'youtube' || videoInfo.type === 'drive' ? (
            <iframe 
              ref={iframeRef}
              src={videoInfo.src} 
              title={asset.title}
              width="100%" 
              height="100%" 
              style={{ border: 'none', display: 'block' }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video 
              ref={videoRef}
              controls 
              style={{ width: '100%', height: '100%', display: 'block' }}
              src={videoInfo.src || "https://www.w3schools.com/html/mov_bbb.mp4"} 
            />
          )}
        </div>

        {/* BẢNG ĐIỀU KHIỂN LINH HOẠT THEO LOẠI LINK */}
        <div style={{ marginTop: '15px', background: '#f8f9fa', padding: '15px', borderRadius: '8px', border: '1px solid #e1e4e8', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          
          {videoInfo.type === 'drive' ? (
            /* Giao diện riêng cho Google Drive */
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#0052cc', background: 'white', padding: '6px 14px', borderRadius: '6px', border: '1px solid #dfe1e6' }}>
                {formatTime(driveSeconds)} ({driveSeconds}s)
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                {!isDriveRunning ? (
                  <button onClick={() => setIsDriveRunning(true)} style={{ background: '#36b37e', color: 'white', border: 'none', padding: '8px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
                    ▶ Chạy đồng hồ
                  </button>
                ) : (
                  <button onClick={() => setIsDriveRunning(false)} style={{ background: '#de350b', color: 'white', border: 'none', padding: '8px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
                    ⏸ Dừng đồng hồ
                  </button>
                )}
                <button onClick={() => { setDriveSeconds(0); setIsDriveRunning(false); }} style={{ background: '#f4f5f7', color: '#42526e', border: 'none', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
                  🔄 Đặt lại
                </button>
                <button onClick={() => { setCurrentTime(driveSeconds); setShowPopup(true); }} style={{ background: '#0052cc', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
                  Viết nhận xét
                </button>
              </div>
            </div>
          ) : (
            /* Giao diện đồng bộ cho YouTube & MP4 */
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#0052cc', background: 'white', padding: '6px 14px', borderRadius: '6px', border: '1px solid #dfe1e6' }}>
                  {formatTime(currentTime)} ({currentTime}s)
                </span>

                {!isPlaying ? (
                  <button onClick={handlePlayAll} style={{ background: '#36b37e', color: 'white', border: 'none', padding: '9px 18px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px' }}>
                    ▶ Phát Video
                  </button>
                ) : (
                  <button onClick={handlePauseAll} style={{ background: '#de350b', color: 'white', border: 'none', padding: '9px 18px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px' }}>
                    ⏸ Dừng lại
                  </button>
                )}
              </div>

              <button onClick={() => { setCurrentTime(0); setIsPlaying(false); }} style={{ background: '#f4f5f7', color: '#42526e', border: 'none', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>
                🔄 Đặt lại từ đầu
              </button>
            </div>
          )}

        </div>

        {/* POPUP NHẬP NỘI DUNG FEEDBACK */}
        {showPopup && (
          <div style={{
            position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            background: 'white', padding: '20px', borderRadius: '10px', boxShadow: '0 10px 30px rgba(0,0,0,0.3)', zIndex: 100, minWidth: '300px',
            display: 'flex', flexDirection: 'column', gap: '12px'
          }}>
            <strong style={{ color: '#0052cc', fontSize: '16px', margin: 0 }}>Ghi chú tại mốc {formatTime(currentTime)}</strong>
            <textarea 
              placeholder="Nhập chi tiết cần sửa ở phân đoạn này..." 
              value={note} 
              onChange={(e) => setNote(e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box', padding: '10px', borderRadius: '6px', border: '2px solid #dfe1e6', resize: 'none', height: '80px', outline: 'none' }} 
              autoFocus
            />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowPopup(false)} style={{ background: '#f4f5f7', border: 'none', padding: '8px 14px', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>Hủy</button>
              <button onClick={handleSaveFeedback} style={{ background: '#0052cc', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>Lưu</button>
            </div>
          </div>
        )}
      </div>

      {/* CỘT PHẢI: LỊCH SỬ FEEDBACK */}
      <div style={{ flex: 3, background: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', height: '70vh', overflowY: 'auto' }}>
        <h3 style={{ margin: '0 0 15px 0', borderBottom: '2px solid #f4f5f7', paddingBottom: '10px' }}>Timeline phản hồi</h3>
        {feedbacks.length === 0 ? (
          <p style={{ color: '#888', fontStyle: 'italic' }}>Chưa có phản hồi nào.</p>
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

export default VideoViewer;