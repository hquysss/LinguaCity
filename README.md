# Lingua City

Thành phố 3D trên web giúp học sinh lớp 11 học Tiếng Anh (chương trình **Tiếng Anh 11 Global Success**) thông qua việc khám phá từng **Địa điểm** trên sa bàn.

- **Bản trực tuyến:** https://lingualcity.vercel.app
- **Công nghệ:** Vite, Three.js, JavaScript thuần (không cần máy chủ, có thể build và chạy ngoại tuyến khi trình diễn).

---

## Tính năng chính

### 1. Sa bàn 3D Lingua City & Khám phá
- **6 Địa điểm** bố trí quanh vòng xuyến trung tâm **Green Park** (hàng sau: Supermarket, School, Hospital; hàng trước: Library, Cafe), dựng theo phong cách sa bàn thủ công với nhân vật vải nỉ, cây bìa cắt lớp, xe cộ, người đi bộ, mây trôi, khinh khí cầu và chim bay.
- **Chuyển đổi Ngày / Đêm:** bật tắt ánh sáng ngày và đêm đồng bộ cả thành phố 3D lẫn không gian bên trong từng phòng học.
- **Hai cách di chuyển:**
  - Xoay, thu phóng bản đồ 3D và bấm trực tiếp vào Địa điểm (hoặc chọn trong danh sách).
  - **Chế độ đi bộ:** điều khiển nhân vật bằng phím `WASD` / mũi tên (hoặc joystick cảm ứng trên điện thoại), đi tới cửa Địa điểm để mở bài học.
- **Mở thẳng bài học từ mã QR:** hỗ trợ tham số `?place=<ma_dia_diem>` (ví dụ `/?place=hospital`) để quét mã QR dán trên mô hình sa bàn thật và vào thẳng Địa điểm tương ứng.

### 2. Nội dung Tiếng Anh 11 (Global Success — 10 Unit)

| Địa điểm | Mã (`?place=`) | Phòng tương tác | Chủ đề | Unit |
| --- | --- | --- | --- | --- |
| 🏫 School | `school` | Lớp học | Hướng nghiệp và xã hội | Unit 7, Unit 9 |
| 🏥 Hospital | `hospital` | Phòng bệnh | Sống khỏe | Unit 1 |
| 🛒 Supermarket | `supermarket` | Siêu thị | Sống tự lập | Unit 8 |
| 📚 Library | `library` | Phòng đọc | Đô thị và di sản | Unit 3, Unit 6 |
| ☕ Cafe | `cafe` | Quán cà phê | Thế hệ và ASEAN | Unit 2, Unit 4 |
| 🌳 Green Park | `park` | Nhà kính | Khí hậu và hệ sinh thái | Unit 5, Unit 10 |

Tại mỗi Địa điểm, người học có thể:
- **Phòng học tương tác:** khám phá đồ vật trong từng phòng (Lớp học, Phòng bệnh, Phòng đọc, Quán cà phê, Siêu thị, Nhà kính) ở cả chế độ ban ngày và ban đêm, bấm vào từng đồ vật để xem nghĩa và nghe phát âm.
- **Từ vựng:** 80 Từ vựng kèm **ảnh minh hoạ riêng**, phiên âm IPA, nghĩa tiếng Việt, câu ví dụ và giọng đọc tiếng Anh (ưu tiên bản thu âm sẵn trong `public/speech/`, tự động dự phòng bằng Web Speech API).
- **Hội thoại:** đọc và nghe từng câu hoặc toàn bộ đoạn Hội thoại (phân biệt giọng hai vai nói), tự động làm nổi bật các Từ vựng xuất hiện trong câu.
- **Luyện tập theo Unit:** bài tập ngữ pháp trắc nghiệm có giải thích và gợi ý hoạt động thực hành cho từng Unit.
- **Minigame, Cú Bơ & Chu trình L.E.A.R.N:**
  - Mỗi **Lượt chơi** gồm 5 câu với 4 kiểu: kết hợp (nghe chọn nghĩa + điền từ), chỉ nghe chọn nghĩa, chỉ điền từ vào câu, và nghe rồi gõ lại từ.
  - Trả lời đúng từ **4/5 câu** trở lên sẽ nhận **Sao** cho Địa điểm (lưu trên trình duyệt và không bị mất ở các lượt sau), đồng thời nhận **XP** mở rương thưởng và lên cấp cùng linh vật **Cú Bơ**.
  - Theo dõi tiến độ qua 4 bước **L.E.A.R.N** trên web: **Locate** (mở Địa điểm) → **Explore** (xem Từ) → **Apply** (hoàn thành một Lượt chơi) → **Resolve** (nhận Sao).

### 3. Lingua FM & Hiệu ứng âm thanh
- Trình phát **Lingua FM** tích hợp sẵn 3 bản nhạc nền (*Nắng đầu phố*, *Cà phê chiều*, *Mây lững lờ*), tự động đổi nhạc theo Địa điểm, chỉnh âm lượng và bật/tắt hiệu ứng âm thanh.
- Tự động giảm nhỏ nhạc nền khi phát âm tiếng Anh.

---

## Cài đặt và chạy dự án

Yêu cầu **Node.js** (khuyến nghị bản LTS trở lên).

```bash
# Cài đặt thư viện
npm install

# Chạy môi trường phát triển (tự tải lại khi sửa mã)
npm run dev

# Chạy bộ kiểm thử tự động (node --test)
npm test

# Đóng gói bản sản xuất và xem thử ngoại tuyến tại http://localhost:4173
npm run build
npm run preview
```

Triển khai lên Vercel (nếu đã đăng nhập Vercel CLI):

```bash
vercel deploy --prod --yes
```

---

## Chỉnh sửa dữ liệu Từ vựng và Hội thoại

Nội dung học được lưu dưới dạng CSV trong thư mục `public/`, có thể mở và chỉnh sửa trực tiếp bằng Excel hoặc Google Sheets (lưu định dạng UTF-8 CSV):

- **`public/vocab.csv`** — các cột: `dia_diem,tu,phien_am,nghia,cau_vi_du,unit`
  - Mỗi Địa điểm cần ít nhất **5 Từ**, nghĩa trong cùng một Địa điểm không trùng nhau (`phien_am` và `unit` có thể để trống).
- **`public/dialogues.csv`** — các cột: `dia_diem,vai,cau,nghia,unit`
  - Mỗi dòng là một lời thoại theo đúng thứ tự xuất hiện.

Mã `dia_diem` hợp lệ: `school`, `hospital`, `supermarket`, `library`, `cafe`, `park`. Nếu file CSV thiếu cột, sai mã Địa điểm hoặc thiếu nội dung, ứng dụng sẽ hiển thị thông báo kèm số dòng lỗi ngay trên giao diện.

---

## Cấu trúc thư mục

```text
├── public/
│   ├── vocab.csv            # Dữ liệu Từ vựng theo Địa điểm & Unit
│   ├── dialogues.csv        # Dữ liệu Hội thoại theo Địa điểm & Unit
│   ├── music/               # Nhạc nền cho Lingua FM
│   ├── rooms/               # Ảnh phòng tương tác (ngày & đêm) cho 6 Địa điểm
│   ├── speech/              # Bản thu âm giọng đọc tiếng Anh
│   ├── buddy.svg            # Linh vật Cú Bơ và rương thưởng XP
│   └── lingua-city.svg      # Logo tiêu đề
├── src/
│   ├── main.js              # Điểm khởi chạy, điều phối giao diện, phát âm và cảnh 3D
│   ├── learning.js          # Bộ máy học thuần JS (đọc CSV, tạo Lượt chơi, chấm điểm, Sao, XP)
│   ├── places.js            # Định nghĩa 6 Địa điểm, bố cục và đọc tham số QR (?place=)
│   ├── units.js             # Nội dung luyện tập 10 Unit Tiếng Anh 11 Global Success
│   ├── vocab/               # Ảnh minh hoạ cho 80 Từ vựng
│   ├── rooms.js             # Phòng học tương tác và chuyển đổi ngày/đêm
│   ├── buddy.js             # Linh vật Cú Bơ, cấp độ và rương thưởng XP
│   ├── speech.js            # Phát âm tiếng Anh (âm thanh thu sẵn + Web Speech API)
│   ├── city.js              # Dựng 6 Địa điểm và cảnh 3D chính
│   ├── streets.js           # Đường phố, vòng xuyến và địa hình
│   ├── figures.js           # Nhân vật vải nỉ
│   ├── foliage.js           # Cây bìa cắt lớp
│   ├── vehicles.js          # Phương tiện giao thông
│   ├── traffic.js           # Chuyển động xe cộ và người đi bộ
│   ├── sky.js               # Mây, khinh khí cầu và chim bay
│   ├── walk.js              # Chế độ đi bộ, va chạm và camera bám theo
│   ├── interaction.js       # Tương tác chọn Địa điểm và bay camera
│   ├── lesson.js            # Giao diện bài học
│   ├── minigame.js          # Giao diện Minigame
│   ├── dialogue.js          # Giao diện Hội thoại
│   ├── learnbar.js          # Thanh chu trình L.E.A.R.N
│   ├── progress.js          # Lưu tiến độ Sao, XP & L.E.A.R.N trên localStorage
│   ├── radio.js / audio.js  # Lingua FM và hiệu ứng âm thanh
│   └── *.test.js            # Kiểm thử đơn vị (node --test)
├── docs/                    # Tài liệu kiến trúc (ADR) và ghi chú thiết kế
├── GLOSSARY.md              # Thuật ngữ chuẩn của dự án
└── index.html               # Trang HTML gốc
```
