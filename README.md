# Từ số 0 đến HSK 3 (Chuẩn HSK 3.0)

Ứng dụng web tĩnh tự học tiếng Trung từ số 0 đến HSK 3 dành cho người Việt, triển khai trực tiếp tại **https://totrang99.vercel.app**.

## Tính năng chính
- **Giai đoạn 0 — Pinyin, Biến điệu & 30 Bộ thủ cốt lõi:** 23 thanh mẫu, 35 vận mẫu, 4 thanh điệu + thanh nhẹ, 3 quy tắc biến điệu (`不`, `一`, hai thanh 3 liền nhau tại 231 vị trí trong khóa học), bảng 30 bộ thủ chữ Hán quan trọng nhất kèm mẹo hình ảnh và trắc nghiệm nhận diện.
- **49 bài học 5 bước (1.000 từ chuẩn HSK 3.0):**
  - Chặng 1 — HSK 1: 17 bài (300 từ)
  - Chặng 2 — HSK 2: 12 bài (+200 từ = 500 từ)
  - Chặng 3 — HSK 3: 20 bài (+500 từ = 1.000 từ)
  - Luồng 5 bước chuẩn Input → Output: **1. Flashcard Từ mới** (thẻ lật 3 lớp có gợi ý bộ thủ & âm Hán Việt) → **2. Ngữ pháp** → **3. Luyện Nghe** → **4. Đọc hiểu & Phát âm** (tự động ẩn Pinyin ở HSK 3 để rèn đọc mặt chữ + chấm phát âm micro) → **5. Luyện Viết** (bút thuận, ghép bộ thủ, xếp câu & điền chữ Hán).
- **10 Cột mốc Mini-test:** Cứ sau mỗi ~5 bài có 1 bài kiểm tra tổng hợp 15 câu (Nghe – Đọc – Viết) để khóa chắc từng chặng.
- **Tập viết chữ Hán (Điền tự cách):** Tích hợp dữ liệu thứ tự nét cho 727 chữ Hán trong toàn khóa học (`data/strokes/s0.json..s15.json`).
- **Ôn tập ngắt quãng (Hộp thẻ Leitner & Sổ tay Cô giáo AI):** Chu kỳ 1 – 3 – 7 – 14 – 30 ngày cho cả 1.000 từ vựng HSK lẫn các câu sửa lỗi lưu từ Cô giáo AI.
- **Gia sư Cô giáo AI Gemini (Streaming SSE):** Hỏi đáp ngay trên từng từ vựng/ngữ pháp trong bài học, luyện đặt câu cuối bài (Bước 5) có AI chấm sửa trực tiếp, và 5 tình huống đóng vai giao tiếp kèm chấm điểm phản xạ cuối phiên.
- **Chuỗi ngày học (Streak), Sao lưu gộp thông minh & PWA:** Theo dõi mục tiêu ngày + lịch học 7 ngày, xuất/nhập tệp `.json` đồng bộ đa thiết bị không mất dữ liệu và cài thành ứng dụng (PWA) học ngoại tuyến trên điện thoại/máy tính.
- **Phòng Thi thử HSK 2 & HSK 3 (Thang 300 điểm):** Hỗ trợ đề HSK 3 đầy đủ (80 câu · 85 phút · không Pinyin), đề HSK 3 rút gọn (40 câu · 45 phút) và đề HSK 2 chuẩn 3.0 (60 câu · 55 phút).

## Chạy thử trên máy
Trong thư mục `public`:
```bash
python3 -m http.server 8126
```
Sau đó mở `http://localhost:8126` trên trình duyệt.

## Chỉnh sửa nội dung bài học
Sửa `src/a.txt` (HSK 1), `src/b.txt` (HSK 2) và `src/c.txt` (HSK 3), sau đó chạy `python3 build.py` và `python3 build_strokes.py` ở thư mục gốc để sinh lại `public/data/lessons.json` và `public/data/strokes/s0..s15.json`.

## Giấy phép thành phần
- Hanzi Writer (MIT License) và dữ liệu nét chữ (Arphic Public License): xem thư mục `vendor/`.
