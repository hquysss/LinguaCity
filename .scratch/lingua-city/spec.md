Status: resolved

> 2026-12-01: bố cục đổi sang 6 Địa điểm theo ảnh tham khảo mới; Pharmacy, Market, Restaurant, Bus Station, Post Office, Convenience Store bị bỏ. Xem `docs/adr/0002-bo-cuc-6-dia-diem.md`.

# Lingua City: thành phố 3D học từ vựng tiếng Anh

## Problem Statement

Học sinh lớp 11 (Người học) học từ vựng tiếng Anh theo danh sách khô khan, khó nhớ từ gắn với tình huống thật. Nhóm làm dự án đã có mô hình vật lý "Lingua City" với 12 địa điểm và chu trình L.E.A.R.N cho cuộc thi STEM, diễn ra sau khoảng 1 tháng (từ 2026-12-01). Nhóm cần một bản web mà giám khảo và người học mở ra là khám phá được thành phố, vào từng Địa điểm để học Từ theo chủ đề và tự kiểm tra bằng minigame.

## Solution

Một trang web hiển thị thành phố 3D kiểu mô hình đồ chơi, theo đúng bố cục mô hình. Người học xoay và phóng to thành phố, hoặc điều khiển nhân vật đi dạo. Rê chuột lên toà nhà của một Địa điểm thì toà nhà phát sáng. Bấm vào thì camera bay lại gần và mở bảng học gồm danh sách Từ (có phát âm) và minigame. Mỗi Lượt chơi có 5 câu; đúng từ 4/5 câu trở lên thì Địa điểm nhận Sao. Từ vựng do nhóm tự nhập vào một file bảng tính. Toà nhà ban đầu dựng bằng khối code; khi nhóm tạo model GLB bằng Tripo theo prompt có sẵn thì model thay vào. Trang được đưa lên Vercel và cũng chạy được trên laptop không cần mạng.

## User Stories

### Khám phá thành phố
1. Là Người học, tôi muốn thấy toàn cảnh thành phố ngay khi mở trang, để biết có những Địa điểm nào.
2. Là Người học, tôi muốn kéo chuột để xoay thành phố 360 độ, để nhìn từ mọi phía.
3. Là Người học, tôi muốn cuộn chuột để phóng to, thu nhỏ, để xem chi tiết hoặc toàn cảnh.
4. Là Người học dùng điện thoại, tôi muốn kéo một ngón để xoay và chụm hai ngón để phóng to, để dùng được không cần chuột.
5. Là Người học, tôi muốn camera không chui xuống dưới mặt đất hay bay quá xa, để không bị lạc.
6. Là Người học, tôi muốn thấy bố cục giống mô hình thật (đài phun nước và vòng xuyến ở giữa, công viên có ao và cầu, sân bóng rổ, đường có vạch qua đường), để nhận ra đây là Lingua City.
7. Là Người học, tôi muốn mỗi toà nhà có bảng tên tiếng Anh dễ đọc, để biết đó là Địa điểm nào.
8. Là Người học, tôi muốn thấy xe buýt và ô tô chạy trên đường, để thành phố có sức sống.
9. Là Người học, tôi muốn thấy người đi bộ và cây cối, để thành phố giống thật.
10. Là Người học, tôi muốn toà nhà phát sáng khi rê chuột lên, để biết chỗ nào bấm được.
11. Là Người học, tôi muốn con trỏ đổi thành bàn tay khi rê lên toà nhà, để biết đó là nút bấm.
12. Là Người học, tôi muốn kéo chuột để xoay mà không vô tình mở bài học, để xoay thoải mái.
13. Là Người học, tôi muốn thấy Địa điểm nào đã có Sao ngay trên bản đồ, để biết mình còn nơi nào chưa học.

### Vào học
14. Là Người học, tôi muốn bấm vào toà nhà để camera bay lại gần nó, để cảm giác như bước vào.
15. Là Người học, tôi muốn bảng học mở ra sau khi camera bay tới, để bắt đầu học ngay.
16. Là Người học, tôi muốn đóng bảng học bằng nút X hoặc phím Esc, để quay lại thành phố.
17. Là Người học, tôi muốn camera trở về vị trí cũ khi đóng bảng học, để không mất chỗ đang xem.
18. Là Người học, tôi muốn mở một Địa điểm từ menu danh sách, để vào học được kể cả khi không điều khiển 3D tốt.
19. Là Người học dùng bàn phím, tôi muốn di chuyển trong menu danh sách và mở Địa điểm bằng phím, để không phụ thuộc chuột.
20. Là Người học, tôi muốn thấy tên, chủ đề và Sao của Địa điểm ở đầu bảng học, để biết mình đang ở đâu.
21. Là Người học, tôi muốn thấy 4 bước Locate, Explore, Apply, Resolve trong bảng học và bước nào đã xong, để theo chu trình L.E.A.R.N của dự án.

### Học Từ
22. Là Người học, tôi muốn xem danh sách Từ của Địa điểm gồm từ, phiên âm, nghĩa và câu ví dụ, để hiểu cách dùng.
23. Là Người học, tôi muốn bấm nút loa để nghe từ được đọc, để biết phát âm.
24. Là Người học, tôi muốn nghe cả câu ví dụ, để quen ngữ điệu.
25. Là Người học, tôi muốn nút loa bị ẩn khi máy không có giọng tiếng Anh, để không bấm phải nút không chạy.

### Minigame
26. Là Người học, tôi muốn bắt đầu một Lượt chơi 5 câu từ bảng học, để tự kiểm tra.
27. Là Người học, tôi muốn có câu nghe từ rồi chọn nghĩa tiếng Việt đúng trong 4 lựa chọn, để luyện nghe và nhớ nghĩa.
28. Là Người học, tôi muốn có câu điền từ còn thiếu vào câu ví dụ, chọn 1 trong 4 từ, để luyện cách dùng.
29. Là Người học, tôi muốn mỗi Lượt chơi trộn cả hai kiểu câu, để không nhàm.
30. Là Người học, tôi muốn các câu trong một Lượt chơi không lặp lại Từ, để được hỏi nhiều Từ khác nhau.
31. Là Người học, tôi muốn biết ngay mình đúng hay sai sau mỗi câu, và thấy đáp án đúng khi sai, để học từ lỗi.
32. Là Người học, tôi muốn thấy số câu đúng ở cuối Lượt chơi, để biết kết quả.
33. Là Người học, tôi muốn chơi lại một Lượt mới với câu hỏi xáo trộn khác, để luyện tiếp.
34. Là Người học, tôi muốn nhận Sao khi đúng từ 4/5 câu trở lên, để có mục tiêu rõ ràng.
35. Là Người học, tôi muốn Sao đã nhận không bị mất khi chơi lại kém hơn, để không nản.
36. Là Người học không có giọng tiếng Anh trên máy, tôi muốn câu nghe hiện chữ thay cho âm thanh, để vẫn chơi được.
37. Là Người học, tôi muốn chọn đáp án bằng phím số 1–4, để chơi nhanh trên laptop.

### Tiến độ
38. Là Người học, tôi muốn Sao được giữ lại khi tải lại trang, để không phải học lại.
39. Là Người học, tôi muốn thấy tổng số Sao trên tổng số Địa điểm, để biết tiến độ chung.
40. Là người trình diễn, tôi muốn nút "Chơi lại từ đầu" xoá mọi Sao, để giám khảo xem từ trạng thái mới.
41. Là người trình diễn, tôi muốn được hỏi xác nhận trước khi xoá Sao, để không lỡ tay.
42. Là Người học, tôi muốn trang vẫn chạy khi trình duyệt chặn lưu trữ (ví dụ chế độ ẩn danh), chỉ là tiến độ không được giữ.

### Đi bộ
43. Là Người học, tôi muốn chuyển sang chế độ đi bộ bằng một nút, để dạo quanh thành phố bằng nhân vật.
44. Là Người học, tôi muốn điều khiển nhân vật bằng WASD hoặc phím mũi tên, để đi trên laptop.
45. Là Người học dùng điện thoại, tôi muốn có cần điều khiển ảo trên màn hình, để đi bằng cảm ứng.
46. Là Người học, tôi muốn camera đi theo sau nhân vật, để luôn thấy mình đang ở đâu.
47. Là Người học, tôi muốn nhân vật không đi xuyên qua nhà, ao hay ra ngoài mép thành phố, để thấy thật.
48. Là Người học, tôi muốn thấy nút "Vào" khi nhân vật đứng trước cửa một Địa điểm, và nhấn E hoặc chạm nút đó để mở bảng học.
49. Là Người học, tôi muốn vẫn bấm được vào toà nhà khi đang ở chế độ đi bộ, để vào học nhanh.
50. Là Người học, tôi muốn quay về chế độ toàn cảnh bằng cùng nút đó.

### Nội dung do nhóm quản lý
51. Là thành viên nhóm, tôi muốn nhập Từ vào một file bảng tính mở được bằng Excel hoặc Google Sheets, để thêm sửa từ mà không cần biết code.
52. Là thành viên nhóm, tôi muốn có sẵn từ mẫu cho cả 12 Địa điểm, để web chạy được ngay khi chưa nhập xong.
53. Là thành viên nhóm, tôi muốn thấy thông báo lỗi dễ hiểu khi file từ vựng sai (thiếu cột, mã Địa điểm không tồn tại, Địa điểm có dưới 5 Từ), kèm số dòng, để tự sửa.
54. Là thành viên nhóm, tôi muốn gõ được tiếng Việt có dấu và ký hiệu phiên âm trong file, để nội dung hiển thị đúng.
55. Là thành viên nhóm, tôi muốn có file hướng dẫn chứa prompt cho từng model (12 toà nhà, xe buýt, ô tô, cây, đài phun nước, người), để tạo model trên Tripo.
56. Là thành viên nhóm, tôi muốn bỏ file GLB vào thư mục model theo tên Địa điểm là toà nhà tự thay, để không phải sửa code.
57. Là thành viên nhóm, tôi muốn Địa điểm nào chưa có GLB (hoặc GLB hỏng) vẫn hiện khối code, để trang không bao giờ trống.

### Trình diễn và triển khai
58. Là giám khảo, tôi muốn mở trang qua một đường link công khai trên điện thoại, để tự trải nghiệm.
59. Là người trình diễn, tôi muốn chạy trang trên laptop không cần mạng, phòng khi wifi ở hội thi yếu.
60. Là Người học trên laptop thông thường, tôi muốn thành phố chạy mượt, để trải nghiệm không giật.
61. Là Người học trên điện thoại tầm trung, tôi muốn trang vẫn dùng được, chấp nhận ít hiệu ứng hơn.
62. Là Người học có trình duyệt không hỗ trợ 3D, tôi muốn thấy menu danh sách Địa điểm và vẫn học được.

## Implementation Decisions

- **Công nghệ:** Vite, JavaScript thuần (ES module), Three.js. Không có máy chủ, không đăng nhập. Triển khai tĩnh lên Vercel; bản build chạy được trên laptop qua một lệnh xem thử cục bộ, không cần mạng (trừ lần cài đặt).
- **Bộ máy học (module sâu, không phụ thuộc DOM hay Three.js):** là seam kiểm thử duy nhất. Giao diện gồm:
  - đọc nội dung CSV từ vựng → danh sách Địa điểm kèm Từ, hoặc danh sách lỗi có số dòng;
  - tạo Lượt chơi cho một Địa điểm (cho phép truyền hàm ngẫu nhiên để test lặp lại được) → 5 câu, trộn kiểu "nghe chọn nghĩa" và "điền từ vào câu", mỗi câu 4 lựa chọn với đúng 1 đáp án;
  - chấm một Lượt chơi → số câu đúng và có đạt Sao hay không;
  - cập nhật tiến độ: cộng Sao (không bao giờ bỏ Sao đã có), xoá toàn bộ.
  Tiến độ là dữ liệu thuần; việc đọc ghi trình duyệt nằm ngoài bộ máy, bọc try/catch.
- **Định nghĩa Địa điểm** (mã, tên tiếng Anh, chủ đề tiếng Việt, biểu tượng, vị trí trên bản đồ, màu toà nhà) cố định trong code, 12 mục: school, hospital, pharmacy, supermarket, market, cafe, restaurant, bus, library, park, post, store. Từ vựng thì nằm trong CSV.
- **File từ vựng:** CSV UTF-8, có dòng tiêu đề, 5 cột `dia_diem, tu, phien_am, nghia, cau_vi_du`. `dia_diem` là mã Địa điểm. Mỗi Địa điểm cần ít nhất 5 Từ, nghĩa không trùng trong cùng Địa điểm. Hỗ trợ ô có dấu phẩy nằm trong ngoặc kép. File nằm trong phần tài nguyên tĩnh, đọc lúc tải trang; có sẵn Từ mẫu mức B1 cho cả 12 Địa điểm.
- **Câu điền từ:** lấy câu ví dụ của Từ, thay từ đó (không phân biệt hoa thường) bằng chỗ trống. Từ nào mà câu ví dụ không chứa nguyên văn từ đó thì chỉ được hỏi kiểu "nghe chọn nghĩa".
- **Phát âm:** giọng đọc có sẵn của trình duyệt (Web Speech API), ưu tiên giọng `en-*`. Không có giọng tiếng Anh thì ẩn nút loa và câu nghe hiện chữ.
- **Cảnh 3D:** mỗi Địa điểm là một đối tượng 3D mang mã của Địa điểm đó. Phát sáng, bấm, camera bay và nút "Vào" chỉ làm việc với đối tượng này, không quan tâm bên trong là khối code hay GLB (ADR-0001). Mặt đất, đường, vạch kẻ, ao, cầu, sân bóng rổ, đài phun nước và bảng tên luôn dựng bằng code (bảng tên vẽ bằng canvas).
- **Thay model:** khi tải, thử nạp GLB theo mã Địa điểm từ thư mục model. Thành công thì thu phóng cho vừa ô đất và đặt đáy lên mặt đất; thất bại thì giữ khối code. Xe, cây, đài phun nước và người cũng thử nạp GLB theo tên cố định, thiếu thì dùng khối code.
- **Prompt model:** một tài liệu hướng dẫn liệt kê prompt cho từng model theo phong cách mô hình đồ chơi low-poly, kèm yêu cầu: GLB, dưới khoảng 3 MB, đáy nằm trên mặt đất, không có chữ.
- **Điều khiển camera:** OrbitControls, giới hạn góc ngửa và khoảng cách. Một cú bấm chỉ tính là chọn khi con trỏ di chuyển ít hơn một ngưỡng nhỏ. Camera bay bằng nội suy vị trí và điểm nhìn, có lưu vị trí cũ để trở về.
- **Xe và người đi bộ:** chạy theo các đường vạch sẵn (vòng lặp điểm), không tránh nhau.
- **Chế độ đi bộ:** nhân vật đơn giản; va chạm bằng hộp bao quanh các toà nhà, ao và mép bản đồ. Camera đi theo. Cần điều khiển ảo hiện khi thiết bị có cảm ứng.
- **Bảng học:** HTML/CSS phủ lên canvas, nằm bên phải trên laptop và trượt từ dưới lên trên điện thoại. Hai tab Từ vựng và Minigame, cùng thanh L.E.A.R.N 4 bước:
  - Locate xong khi mở Địa điểm;
  - Explore xong khi đã xem tab Từ vựng;
  - Apply xong khi chơi hết một Lượt;
  - Resolve xong khi có Sao.
- **Giao diện:** chữ giao diện tiếng Việt, tên Địa điểm và Từ tiếng Anh. Phong cách tươi sáng giống mô hình.
- **Hiệu năng:** giới hạn tỉ lệ điểm ảnh trên điện thoại, dùng chung hình khối và vật liệu, bóng đổ chỉ bật trên máy đủ mạnh.

## Testing Decisions

- Test tốt chỉ kiểm tra hành vi nhìn từ bên ngoài của bộ máy học (đưa vào CSV hoặc tiến độ, nhận ra Địa điểm, Lượt chơi, điểm, tiến độ mới), không kiểm tra hàm nội bộ.
- **Bộ máy học** có test tự động bằng trình chạy test có sẵn của Node (`node --test`), không thêm thư viện. Các ca cần có:
  - CSV mẫu đi kèm đọc ra đủ 12 Địa điểm, mỗi nơi ít nhất 5 Từ;
  - CSV lỗi (thiếu cột, mã Địa điểm lạ, dưới 5 Từ, nghĩa trùng, ô có dấu phẩy trong ngoặc kép) cho lỗi đúng số dòng, hoặc đọc đúng;
  - Lượt chơi có 5 câu, không lặp Từ, mỗi câu đúng 1 đáp án trong 4 lựa chọn, có cả hai kiểu câu khi dữ liệu cho phép, và câu điền từ không lộ đáp án;
  - chấm 4/5 thì đạt Sao, 3/5 thì không;
  - Sao không bị mất khi chơi lại kém hơn; xoá thì mất hết.
- **Phần 3D và giao diện:** kiểm tra bằng tay trên trình duyệt (agent tự mở bản chạy thử, thao tác và chụp màn hình). Danh sách kiểm: xoay, phóng to, phát sáng, bấm khác kéo, camera bay và trở về, bảng học, phát âm, minigame, Sao trên bản đồ, nút chơi lại, đi bộ và va chạm, cần điều khiển ở kích thước điện thoại, thay một GLB thử và GLB hỏng.
- Chưa có test nào trong repo; đây là bộ test đầu tiên.

## Out of Scope

- Tài khoản, đăng nhập, bảng xếp hạng, chơi nhiều người.
- Bước Network của L.E.A.R.N.
- Nhận diện giọng nói, chấm phát âm.
- Quét mã QR từ mô hình thật.
- Trang quản trị từ vựng (nhóm sửa trực tiếp file CSV).
- Sao mờ dần, nhắc ôn tập theo ngày.
- Gọi Meshy hay Tripo từ code. Nhóm tự tạo model ngoài dự án.
- Tối ưu cho máy rất yếu ngoài mức "vẫn dùng được".

## Further Notes

- Hạn chót: cuộc thi STEM khoảng 1 tháng sau 2026-12-01. Thứ tự ưu tiên: thành phố tĩnh xoay được → phát sáng, bấm, bảng học → minigame và Sao → xe, người → đi bộ. Nếu trễ thì cắt từ cuối danh sách.
- Ảnh mô hình gốc để tham khảo bố cục nằm trong thư mục `reference/`.
- Bối cảnh: Meshy chặn tạo model trên gói miễn phí, nên dự án dựng khối bằng code trước (ADR-0001). Theo điều khoản Tripo, nội dung tạo trên gói miễn phí thuộc quyền Tripo; nhóm chấp nhận vì chỉ dùng cho cuộc thi.
- Thuật ngữ theo `GLOSSARY.md`: Người học, Địa điểm (Place), Từ (Word), Lượt chơi (Round), Sao (Star).
- Bản thiết kế ban đầu (`docs/superpowers/specs/2026-12-01-lingua-city-design.md`) đã được spec này thay thế ở những chỗ khác nhau: từ vựng B1 nhập qua CSV, 2 kiểu câu, thanh L.E.A.R.N, chế độ đi bộ có trong phạm vi.
