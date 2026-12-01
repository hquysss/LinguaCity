# Lingua City: bản thiết kế (chờ duyệt)

Chỗ ghi **(đề xuất)** là mình tự quyết, bạn sửa được.

## Mục đích
Thành phố 3D kiểu đồ chơi, chạy trên web, theo mô hình "Lingua City" trong ảnh. Người học đi khám phá, vào từng địa điểm để học từ vựng tiếng Anh và chơi minigame.
**(đề xuất)** Người học là người Việt: nghĩa và giao diện tiếng Việt, tên địa điểm tiếng Anh.

## Yêu cầu của bạn
- Xoay 360 độ, phóng to, thu nhỏ.
- Xe cộ chạy, cây cối, người đi bộ.
- Rê chuột vào toà nhà thì toà nhà phát sáng.
- Nhấn vào thì camera tiến lại gần và mở giao diện học.
- Điều khiển nhân vật đi quanh thành phố bằng WASD hoặc cảm ứng.
- Mỗi địa điểm là một chủ đề từ vựng.

## Địa điểm

| Địa điểm | Chủ đề |
|---|---|
| School | Trường học |
| Hospital | Sức khỏe, cơ thể, triệu chứng |
| Pharmacy | Thuốc, mua thuốc |
| Supermarket | Thực phẩm |
| Market | Rau củ, giá cả |
| Café | Đồ uống |
| Restaurant | Món ăn |
| Bus Station | Giao thông |
| Library | Sách, học tập |
| Park | Thiên nhiên |
| Post Office | Thư từ |
| Convenience Store **(đề xuất)** | Đồ dùng hằng ngày. Có trong ảnh nhưng không có trong danh sách của bạn |

Bố cục theo ảnh: đài phun nước và vòng xuyến ở giữa, công viên có ao và cầu phía trước, sân bóng rổ chỉ để trang trí.

## Cách dựng

| Cách | Được | Mất |
|---|---|---|
| A. Dựng khối bằng code | Nhẹ, miễn phí | Ít chi tiết hơn ảnh |
| B. Model low-poly có sẵn | Đẹp hơn | Khó tìm đủ bộ khớp phong cách |
| C. Ảnh + vùng bấm | Nhanh nhất | Không xoay, không đi lại được |
| **D. Tạo model bằng Meshy AI (bạn chọn)** | Sát phong cách ảnh | Tốn credit, file nặng hơn, kết quả có thể phải làm lại |

### Phân chia **(đề xuất)**
- **Meshy:** 12 toà nhà, xe buýt, ô tô, cây, đài phun nước, 1 nhân vật (gắn xương để đi bộ).
- **Code:** mặt đất, đường, vạch kẻ, ao, bảng tên. Chữ do Meshy vẽ thường bị méo.
- Người đi bộ dùng lại model nhân vật. Ô tô khác nhau chỉ đổi màu.
- Meshy lỗi hoặc hết credit thì chỗ đó tạm dùng khối dựng bằng code.

### Quy trình mỗi model
1. Cắt đúng toà nhà từ ảnh mô hình, cho Meshy vẽ lại thành ảnh sạch (bỏ mã QR, chữ, vật che).
2. Bạn xem và duyệt ảnh.
3. Tạo model từ ảnh: smart topology `meshy-t2`, texture `meshy-n1`, khoảng 5.000 tam giác, xuất GLB.
4. Nén texture trước khi đưa lên web để điện thoại chạy được.

Làm thử **1 toà (School)** trước. Bạn ưng phong cách rồi mới làm tiếp.

### Chi phí ước tính
Theo bảng giá docs.meshy.ai đọc ngày 2026-12-01: ảnh sạch 12 credit, model 15 credit, gắn xương 5 credit.

| Hạng mục | Credit |
|---|---|
| Thử School | 27 |
| 11 toà còn lại | 297 |
| Xe buýt, ô tô, cây, đài phun nước | 108 |
| Nhân vật + gắn xương | 32 |
| **Tổng, chưa tính làm lại** | **khoảng 464** |

Nên dự phòng khoảng 20%, tức khoảng 560 credit. Máy đã có Meshy CLI 0.8.9 nhưng **chưa đăng nhập**, nên chưa biết số dư.

## Cách chơi **(đề xuất)**
- **Chế độ toàn cảnh** (mặc định): kéo để xoay, cuộn hoặc chụm để phóng to. Giới hạn góc nhìn để không chui xuống đất.
- **Chế độ đi bộ:** bấm nút chuyển. WASD hoặc phím mũi tên, trên điện thoại là cần điều khiển ảo. Camera đi theo nhân vật. Nhân vật không đi xuyên nhà và ao. Đến cửa toà nhà thì hiện nút "Vào" (phím E).
- Trong cả hai chế độ, bấm vào toà nhà đều được. Kéo để xoay không bị tính là bấm.
- Đóng bảng học (nút X hoặc Esc) thì camera về vị trí cũ.
- Có menu danh sách địa điểm, dùng được bằng bàn phím, cho người không điều khiển được 3D.

## Bảng học
Bên phải màn hình, trên điện thoại thì trượt từ dưới lên. Hai tab:
1. **Từ vựng:** khoảng 8 từ mỗi nơi, gồm từ, phiên âm, nghĩa, câu ví dụ, nút nghe.
2. **Minigame:** 5 câu mỗi lượt, nghe từ rồi chọn 1 trong 4 nghĩa. Sai thì hiện đáp án đúng. Cuối lượt có điểm và nút chơi lại.

Đúng từ 4/5 trở lên thì địa điểm được gắn sao. Tiến độ lưu trên trình duyệt.

## Kỹ thuật **(đề xuất)**
- Vite, JavaScript thuần, Three.js. Không có máy chủ, không đăng nhập.
- Phát âm bằng giọng đọc có sẵn của trình duyệt. Nếu máy không có giọng tiếng Anh thì ẩn nút nghe, minigame hiện chữ thay cho đọc.
- Toàn bộ từ vựng nằm trong một file dữ liệu để sửa mà không đụng code.
- Xe và người đi theo đường vạch sẵn, không cần tránh nhau thông minh.
- Chạy mượt trên điện thoại tầm trung.
- Trình duyệt không hỗ trợ 3D thì hiện danh sách địa điểm, vẫn học được.

## Không làm ở bản đầu
Tài khoản, bảng xếp hạng, chơi nhiều người, nhận diện giọng nói, mã QR, trang quản trị từ vựng, chuỗi bài L.E.A.R.N đầy đủ.

## Hỏng nếu
Đẹp nhưng khó bấm vào bài học, hoặc giật trên điện thoại.

## Thứ tự làm
0. Đăng nhập Meshy, tạo thử School, bạn duyệt phong cách.
1. Thành phố tĩnh, xoay và phóng to (thay model vào dần).
2. Phát sáng, bấm, camera tiến gần, bảng từ vựng.
3. Minigame và lưu sao.
4. Xe và người đi bộ.
5. Nhân vật WASD và cảm ứng.

## Người làm tự quyết
Màu sắc, kích thước, hoạt cảnh, nội dung từ vựng cụ thể (bạn nên đọc lại).
