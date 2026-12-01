# 01: Danh sách Địa điểm và học Từ từ file CSV

**What to build:** Mở trang thấy menu 12 Địa điểm (dùng được bằng bàn phím). Chọn một Địa điểm thì mở bảng học, tab Từ vựng hiện từ, phiên âm, nghĩa, câu ví dụ và nút loa đọc từ và câu. Từ vựng đọc từ file CSV 5 cột (dia_diem, tu, phien_am, nghia, cau_vi_du) có sẵn Từ mẫu mức B1 cho cả 12 Địa điểm. CSV sai thì hiện lỗi dễ hiểu kèm số dòng. Đây là lát đầu tiên của bộ máy học (xem spec).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] CSV mẫu có đủ 12 Địa điểm, mỗi nơi ít nhất 5 Từ B1
- [ ] Lỗi CSV (thiếu cột, mã Địa điểm lạ, dưới 5 Từ, nghĩa trùng) báo đúng số dòng; ô có dấu phẩy trong ngoặc kép đọc đúng
- [ ] Menu mở được bảng học; đóng bằng X hoặc Esc
- [ ] Nút loa dùng giọng en-*, ẩn khi máy không có giọng tiếng Anh
- [ ] Test tự động bằng node --test cho phần đọc CSV đều đạt
- [ ] Bảng học bên phải trên laptop, trượt từ dưới lên trên điện thoại
