# 🎬 Video Studio AI — Quản lý kênh & tạo video hoạt hình 2D bằng Gemini

Web app chạy hoàn toàn trên trình duyệt: quản lý nhiều kênh (YouTube, TikTok, Facebook, Instagram), và với mỗi video đi theo quy trình 5 bước dùng **Gemini API (Google AI Studio)**:

1. **Nghiên cứu thị trường** — Gemini + Google Search phân tích xu hướng ngách, đối thủ, insight khán giả, khoảng trống cơ hội, kèm nguồn tham khảo và 10 đề tài đề xuất.
2. **Kịch bản** — viết theo đề tài đã chọn, dựa trên kết quả nghiên cứu; sửa tay hoặc nhờ AI chỉnh ("hook gây sốc hơn", "rút còn 30 giây"…).
3. **Storyboard** — Gemini chia cảnh thành JSON: bối cảnh, màu, nhân vật (biểu cảm, hành động, vị trí), đạo cụ emoji, chữ trên hình, chuyển cảnh, máy quay. Mọi trường đều sửa được.
   - Giọng đọc: Gemini TTS (30 giọng có sẵn).
   - Ảnh nền: Gemini image model (tuỳ chọn — không có ảnh thì bộ dựng tự vẽ bối cảnh vector).
4. **Video 2D** — bộ dựng canvas tự vẽ nhân vật hoạt hình (chớp mắt, nhép miệng theo lời, vẫy tay, nhảy, đi, chỉ…), 8 bối cảnh động, chuyển cảnh, zoom/pan/rung máy, phụ đề. Xuất **MP4/WebM** có tiếng + phụ đề **.srt**. Hỗ trợ 16:9 và 9:16.
5. **Đăng tải** — 10 tiêu đề, mô tả SEO, thẻ, chữ + ảnh thumbnail AI, bình luận ghim.

Nút **⚡ Tự động toàn bộ** chạy liền các bước 1 → 4 (nghiên cứu → chọn đề tài → kịch bản → storyboard → giọng đọc).

Trang Tổng quan có bảng Kanban theo trạng thái sản xuất và lịch đăng sắp tới.

## Chạy

```bash
npm install
npm run dev        # mở http://localhost:5173
npm run build      # xuất web tĩnh vào dist/ (đưa lên GitHub Pages, Netlify, Vercel… đều được)
```

1. Lấy API key miễn phí tại <https://aistudio.google.com/apikey>.
2. Vào **Cài đặt** → dán key → **Kiểm tra** (danh sách model khả dụng sẽ hiện ra để chọn).
3. Thêm kênh → **Video mới** → bắt đầu từ bước 1.

Chưa có key? Bấm **Tải dự án mẫu** ở Tổng quan để thử bộ dựng video 2D.

## Lưu ý

- Dữ liệu (kênh, video, ảnh, giọng đọc) lưu trong IndexedDB của trình duyệt. Dùng **Cài đặt → Sao lưu JSON** để chuyển máy.
- API key lưu trong `localStorage` của trình duyệt và chỉ được gửi tới `generativelanguage.googleapis.com`. Đừng dùng app này trên máy dùng chung.
- Xuất video ghi theo thời gian thực (video 60 giây mất ~60 giây) — giữ tab mở và hiển thị khi đang xuất. Nên dùng Chrome/Edge.
- Model mặc định: `gemini-2.5-flash` (viết), `gemini-2.5-flash-preview-tts` (giọng), `gemini-2.5-flash-image` (ảnh). Đổi trong Cài đặt nếu tài khoản của bạn có model mới hơn.

## Cấu trúc

```
src/lib/gemini.ts    gọi Gemini API: text, JSON schema, Google Search, TTS → WAV, ảnh, danh sách model
src/lib/ai.ts        prompt và các bước: nghiên cứu, đề tài, kịch bản, storyboard, giọng, ảnh, gói đăng tải
src/lib/engine.ts    bộ dựng hoạt hình 2D trên canvas + xuất SRT
src/lib/exporter.ts  ghi canvas + âm thanh thành MP4/WebM (MediaRecorder)
src/lib/store.tsx    trạng thái app, lưu IndexedDB
src/pages/           Tổng quan, Kênh, Studio video (5 bước), Cài đặt
```
