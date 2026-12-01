# Prompt Tripo cho model GLB

Mỗi toà nhà và vật trong thành phố đang dựng bằng khối code. Bỏ một file GLB đúng tên vào `public/models/` là trang tự thay (ADR-0001); thiếu file hoặc file hỏng thì giữ khối code.

## Cách làm

1. Vào Tripo (web), chọn **Text to 3D** và dán prompt tiếng Anh bên dưới. Muốn sát ảnh mẫu hơn thì dùng **Image to 3D**: cắt riêng toà nhà đó từ `reference/city.webp` rồi tải lên, xoá biển tên và mã QR trước khi cắt.
2. Chọn bản **low-poly**, có màu (texture). Xem trước: đáy phẳng nằm trên mặt đất, mặt tiền (cửa chính) quay về phía trước.
3. **Export → GLB**, dung lượng dưới khoảng **3 MB** (lớn hơn thì giảm số mặt hoặc độ phân giải texture rồi xuất lại).
4. Đổi tên file đúng như cột "Tên file" và chép vào `public/models/`. Chạy `npm run dev` để xem.

Lưu ý:

- **Không có chữ, logo hay mã QR** trên model. Bảng tên do trang tự vẽ và vẫn giữ khi thay model.
- Không cần đúng kích thước: trang tự thu phóng cho vừa ô đất và chiều cao của khối code cũ, rồi đặt đáy lên mặt đất. Nên giữ tỉ lệ dài/rộng/cao gần với cột "Tỉ lệ" để model không bị co nhỏ.
- Model quay sai hướng (mặt tiền không nhìn ra phía trước): thêm số lần quay 90° vào `TURN` trong `src/models.js`, hiện là `TURN = { school: 1, cafe: 3, library: 3 }`.
- Xe, người, cây: một file dùng chung cho tất cả. Riêng ô tô có thể thêm `car-2.glb` … `car-5.glb`; các xe lần lượt nhận từng mẫu.
- Ô tô hiện dùng 5 mẫu của [KayKit City Builder Bits](https://kaylousberg.itch.io/city-builder-bits) (CC0, xem `public/models/KAYKIT-LICENSE.txt`).

## Phong cách chung

Mọi prompt đều đã có sẵn câu phong cách này ở cuối (giống mô hình thành phố đồ chơi trong `reference/city.webp`):

> cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

## 5 toà nhà

Bố cục 6 Địa điểm (ADR-0002): Supermarket, School, Hospital ở hàng sau, Library và Cafe ở hàng trước, Green Park là đảo giữa vòng xuyến. Màu chính lấy từ `src/places.js`. Tỉ lệ là rộng × sâu × cao của khối code. Supermarket chưa có GLB nên đang dùng khối code.

| Địa điểm | Tên file | Màu | Tỉ lệ |
|---|---|---|---|
| School | `school.glb` | vàng `#f2c14e`, mái đỏ | 7.5 × 5 × 5.2 |
| Hospital | `hospital.glb` | trắng / xanh nhạt `#7fb3d5` | 6.5 × 5 × 6 |
| Supermarket | `supermarket.glb` | tường kem, mái hiên sọc đỏ trắng `#d9534f` | 7.5 × 5 × 4 |
| Library | `library.glb` | tường kem, mái xanh `#5b8fd1` | 6.5 × 5 × 4.5 |
| Cafe | `cafe.glb` | vàng cam `#e8963c`, mái nâu | 5.5 × 4.5 × 3.8 |

**`school.glb`**
> A small two-storey school building with yellow walls, a red tiled roof, a clock on the front gable, white window frames, a double front door with steps, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`hospital.glb`**
> A small three-storey hospital building with white and light blue walls, a big red cross on the roof, blue windows, glass entrance door with a small canopy, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`supermarket.glb`**
> A wide single-storey supermarket with cream walls, a red and white striped awning along the front, large glass shop windows and sliding doors, a flat roof, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`library.glb`**
> A small library building with cream walls, a blue roof, white columns at the entrance, front steps, a big open book sign above the door, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`cafe.glb`**
> A small cozy cafe with warm yellow-orange walls, a brown gabled roof, a coffee cup sign, a striped awning, a parasol table with two chairs and a small chalkboard outside, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

## Green Park

Green Park không có file GLB riêng: đảo cỏ tròn giữa vòng xuyến, hàng rào gỗ trắng thấp, bụi cây, hoa và biển tên đều dựng bằng code. Đừng tạo `park.glb` (file đó sẽ thay cả đảo). Chỉ đài phun nước hai tầng màu xanh nhạt ở phía sau đảo có thể thay bằng `fountain.glb` (xem bảng dưới); bấm vào đài phun nước cũng mở Green Park.

## Xe, người, cây, đài phun nước

Đầu xe và mặt người quay về phía trước (cùng hướng mặt tiền toà nhà).

| Model | Tên file | Tỉ lệ |
|---|---|---|
| Xe buýt trường học (vàng) | `bus-school.glb` | 1.4 × 4.4 × 1.7 (dài theo hướng chạy) |
| Xe buýt thành phố (xanh) | `bus-city.glb` | 1.4 × 4.4 × 1.7 |
| Ô tô (mọi ô tô dùng chung) | `car.glb` | 1.1 × 2.2 × 1.1 |
| Người đi bộ (mọi người dùng chung) | `person.glb` | 0.4 × 0.25 × 1.2 |
| Cây (mọi cây dùng chung) | `tree.glb` | 2 × 2 × 2.8 |
| Đài phun nước trong Green Park | `fountain.glb` | 2.9 × 2.9 × 2.4 |
| Nhân vật đi bộ (chỉ khi có chế độ đi bộ) | `player.glb` | như người |

**`bus-school.glb`**
> A yellow school bus with black stripes along the side, rounded front, big windows, black wheels, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`bus-city.glb`**
> A blue city bus with a white roof, long side windows, rounded front, black wheels, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`car.glb`**
> A small rounded hatchback car, light blue body, black wheels, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`person.glb`**
> A small standing student figure in a T-shirt and trousers, arms at the sides, simple face, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`tree.glb`**
> A small round leafy tree with a short brown trunk and a fluffy green crown, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`fountain.glb`**
> A round two-tier light blue fountain with a wide basin of water, a central pillar with a small upper bowl and a splash of water on top, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`player.glb`**
> A cheerful teenage student character with a backpack, standing pose, arms at the sides, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane
