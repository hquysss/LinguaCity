# 05: Minigame và Sao

**What to build:** Tab Minigame trong bảng học: một Lượt chơi 5 câu không lặp Từ, trộn kiểu nghe chọn nghĩa và kiểu điền từ vào câu ví dụ, mỗi câu 4 lựa chọn, chọn bằng chuột hoặc phím 1–4. Biết ngay đúng sai và đáp án đúng. Cuối lượt hiện số câu đúng và nút chơi lại. Đúng từ 4/5 thì Địa điểm nhận Sao, không bao giờ mất. Sao lưu trên trình duyệt (vẫn chạy khi bị chặn lưu trữ), hiện trong menu cùng tổng số Sao. Nút Chơi lại từ đầu có hỏi xác nhận rồi xoá mọi Sao. Không có giọng tiếng Anh thì câu nghe hiện chữ.

**Blocked by:** 01 (Danh sách Địa điểm và học Từ từ file CSV)

**Status:** ready-for-agent

- [ ] Test tự động: lượt 5 câu, không lặp Từ, đúng 1 đáp án trong 4, có cả hai kiểu khi dữ liệu cho phép, câu điền từ không lộ đáp án
- [ ] Test tự động: 4/5 đạt Sao, 3/5 không; Sao không mất khi chơi kém hơn; xoá thì mất hết
- [ ] Từ mà câu ví dụ không chứa nguyên văn thì chỉ hỏi kiểu nghe chọn nghĩa
- [ ] Sao còn sau khi tải lại trang; chế độ ẩn danh không lỗi
