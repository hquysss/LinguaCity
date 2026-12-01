# 03: Thành phố 3D tĩnh

**What to build:** Mở trang thấy thành phố 3D kiểu mô hình đồ chơi theo bố cục ảnh tham khảo: 12 toà nhà khối code mang màu và bảng tên tiếng Anh, đường có vạch qua đường, vòng xuyến với đài phun nước, công viên có ao và cầu, sân bóng rổ. Kéo để xoay 360 độ, cuộn hoặc chụm để phóng to, camera không chui xuống đất hay bay quá xa. Mỗi toà nhà là một đối tượng 3D gắn mã Địa điểm (ADR-0001). Trình duyệt không hỗ trợ 3D thì chỉ hiện menu.

**Blocked by:** 01 (Danh sách Địa điểm và học Từ từ file CSV)

**Status:** ready-for-agent

- [ ] Đủ 12 toà nhà, bố cục nhận ra được so với ảnh mô hình
- [ ] Xoay, phóng to bằng chuột và cảm ứng; có giới hạn góc và khoảng cách
- [ ] Mượt trên laptop thông thường, dùng được trên điện thoại (giới hạn tỉ lệ điểm ảnh)
- [ ] Không có WebGL thì menu vẫn học được
