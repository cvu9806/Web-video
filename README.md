# 🎬 Video Studio AI — Quản lý kênh & tạo video hoạt hình 2D bằng Gemini

Web app chạy hoàn toàn trên trình duyệt: quản lý nhiều kênh (YouTube, TikTok, Facebook, Instagram), và với mỗi video đi theo quy trình 5 bước dùng **Gemini API (Google AI Studio)**:

1. **Nghiên cứu thị trường** — Gemini + Google Search phân tích xu hướng ngách, đối thủ, insight khán giả, khoảng trống cơ hội, kèm nguồn tham khảo và 10 đề tài đề xuất.
2. **Kịch bản** — viết theo đề tài đã chọn, dựa trên kết quả nghiên cứu; sửa tay hoặc nhờ AI chỉnh ("hook gây sốc hơn", "rút còn 30 giây"…).
3. **Storyboard** — Gemini chia cảnh thành JSON: bối cảnh, màu, nhân vật (biểu cảm, hành động, vị trí), đạo cụ emoji, chữ trên hình, chuyển cảnh, máy quay. Mọi trường đều sửa được.
   - Giọng đọc: Gemini TTS (30 giọng có sẵn).
   - Ảnh nền: Gemini image model (tuỳ chọn — không có ảnh thì bộ dựng tự vẽ bối cảnh vector).
4. **Video 2D** — bộ dựng canvas tự vẽ nhân vật hoạt hình (chớp mắt, nhép miệng theo lời, vẫy tay, nhảy, đi, chỉ…), 8 bối cảnh động, chuyển cảnh, zoom/pan/rung máy, phụ đề. Xuất **MP4/WebM** có tiếng + phụ đề **.srt**. Hỗ trợ 16:9 và 9:16.
5. **Đăng tải** — 10 tiêu đề, mô tả SEO, thẻ, chữ + ảnh thumbnail AI, bình luận ghim.

### 🔬 Bóc tách video mẫu → tạo video cùng phong cách

Mục **Phong cách mẫu**: đưa vào link YouTube (cả Shorts) hoặc file video. Gemini xem video và bóc tách:
hook (câu mở, kỹ thuật, số giây), cấu trúc theo mốc thời gian, nhịp cắt cảnh, tốc độ nói, giọng văn, câu cửa miệng, CTA,
bảng màu, thiết kế nhân vật, kiểu chữ/phụ đề, chuyển cảnh, máy quay, giọng đọc/nhạc/SFX, kỹ thuật giữ chân,
phân rã từng cảnh, lời thoại, điểm mạnh, điểm cần làm tốt hơn và **công thức** làm video cùng phong cách.

Phong cách được lưu vào thư viện, có ảnh xem trước dựng bằng chính bộ dựng 2D. Từ đó:
- **Video mới theo phong cách**: tự lấy khung hình, độ dài, bảng màu, nhân vật, kiểu phụ đề, giọng đọc gợi ý.
- Hoặc đặt làm **phong cách mặc định cho kênh**, hay chọn phong cách cho từng video.
- Nghiên cứu, kịch bản, storyboard, gói đăng tải đều bám theo phong cách — với nội dung mới, không sao chép lời thoại của video mẫu.

Cách gửi video: file ≤14 MB gửi thẳng; file lớn hơn tải lên Gemini Files API; nếu không tải được thì tự cắt 12–48 khung hình
để phân tích (khi đó không có âm thanh — trang chi tiết sẽ ghi rõ). Link YouTube phải là video công khai.

### Hoàn thiện khác

- **Chấm điểm kịch bản** (0–10 theo hook, giữ chân, giá trị, khán giả, đúng phong cách, độ dài, CTA) kèm bản cải tiến;
  nút **♻️ Tự cải tiến** lặp chấm → sửa tới khi đạt ≥ 8.5 (tối đa 3 vòng).
- **Giao diện video**: 4 kiểu phụ đề (hộp nền, chữ viền, karaoke tô từng từ, chữ to nảy kiểu Shorts), màu chữ/nhấn/tiêu đề, cỡ chữ, giọng đọc riêng cho video.
- **Nhạc nền**: tải file nhạc của bạn, tự lặp, tự hạ âm khi có giọng đọc, nhỏ dần ở cuối.
- Xuất MP4 (H.264) khi trình duyệt hỗ trợ, ngược lại WebM có ghi thời lượng để tua được.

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

### Đưa lên web (GitHub Pages)

Repo có sẵn workflow `.github/workflows/pages.yml`. Vào **Settings → Pages → Source: GitHub Actions**, rồi merge vào `main`
(hoặc chạy workflow thủ công) — web sẽ có địa chỉ `https://<tên-tài-khoản>.github.io/<repo>/`.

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
src/lib/exporter.ts  ghi canvas + giọng đọc + nhạc nền thành MP4/WebM (MediaRecorder)
src/lib/videoInput.ts chuẩn bị video mẫu: YouTube, gửi thẳng, Files API, cắt khung hình
src/lib/store.tsx    trạng thái app, lưu IndexedDB
src/pages/           Tổng quan, Kênh, Phong cách mẫu, Studio video (5 bước), Cài đặt
```
