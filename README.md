# Từ số 0 đến HSK2 (Chuẩn HSK 3.0)

Ứng dụng web tĩnh tự học tiếng Trung từ số 0 đến HSK 2 dành cho người Việt, không cần framework hay bước build phức tạp khi triển khai.

## Tính năng chính
- **Phát âm & Biến điệu:** 23 thanh mẫu, 35 vận mẫu, 4 thanh điệu + thanh nhẹ, tự động hiển thị & chú thích biến điệu của `不` (`bú`), `一` (`yí` / `yì`) và hai thanh 3 liền nhau tại 118 vị trí trong bài.
- **29 bài học tình huống (500 từ chuẩn HSK 3.0):** 300 từ HSK 1 + 200 từ HSK 2, 100% từ vựng đều có **âm Hán Việt** chuẩn xác, hội thoại song ngữ, ngữ pháp thực hành và bài tập cuối bài.
- **Giọng đọc song song 2 tầng:** Hỗ trợ cả giọng đọc nội bộ của trình duyệt (`zh-CN`) và giọng đọc từ điển Online chuẩn Bắc Kinh dự phòng, tùy chỉnh tốc độ `0.6x / 0.8x / 1.0x`.
- **Chấm phát âm qua Micro:** Nhận diện giọng nói tiếng Trung qua Web Speech API, đối chiếu cả chữ Hán lẫn âm đồng âm và tô màu từng chữ đúng/sai.
- **Tập viết chữ Hán (Điền tự cách):** Tích hợp dữ liệu nét của toàn bộ 371 chữ Hán xuất hiện trong khóa học, có hướng dẫn thứ tự nét và tự viết chấm lỗi.
- **Ôn tập ngắt quãng (Hộp thẻ Leitner):** Chu kỳ 1 – 3 – 7 – 14 – 30 ngày, lưu tiến độ ngay trên trình duyệt kèm tính năng xuất/nhập mã chuyển máy.
- **Thi thử HSK 2 (55 phút · 60 câu · 300 điểm):** Đồng hồ đếm ngược 55 phút, bám sát cấu trúc HSK 3.0 gồm Nghe (25 câu), Đọc (25 câu) và Viết (10 câu: 5 câu cấu tạo chữ Hán + 5 câu điền chữ Hán theo Pinyin).

## Chạy thử trên máy
Trong thư mục `public`:
```bash
python3 -m http.server 8123
```
hoặc nếu có Node.js:
```bash
npx serve .
```
Sau đó mở `http://localhost:8123` trên trình duyệt.

## Đưa lên Vercel
- Triển khai thư mục `public` trực tiếp lên Vercel (`Framework Preset: Other`).
- Hoặc dùng dòng lệnh trong thư mục `public`: `npx vercel --prod`.

## Chỉnh sửa nội dung bài học
Sửa `src/a.txt` (HSK 1) và `src/b.txt` (HSK 2), sau đó chạy `python3 build.py` ở thư mục gốc để sinh lại `public/data/lessons.json`.

## Giấy phép thành phần
- Hanzi Writer (MIT License) và dữ liệu nét chữ (Arphic Public License): xem thư mục `vendor/`.
