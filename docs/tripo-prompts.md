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
- Model quay sai hướng (mặt tiền không nhìn ra phía trước): thêm số lần quay 90° vào `TURN` trong `src/models.js`, ví dụ `TURN = { school: 1 }`.
- Xe, người, cây: một file dùng chung cho tất cả. Riêng ô tô có thể thêm `car-2.glb` … `car-5.glb`; các xe lần lượt nhận từng mẫu.
- Ô tô hiện dùng 5 mẫu của [KayKit City Builder Bits](https://kaylousberg.itch.io/city-builder-bits) (CC0, xem `public/models/KAYKIT-LICENSE.txt`).

## Phong cách chung

Mọi prompt đều đã có sẵn câu phong cách này ở cuối (giống mô hình thành phố đồ chơi trong `reference/city.webp`):

> cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

## 12 toà nhà

Màu chính lấy từ `src/places.js`. Tỉ lệ là rộng × sâu × cao của khối code.

| Địa điểm | Tên file | Màu | Tỉ lệ |
|---|---|---|---|
| School | `school.glb` | `#f4a259` | 7 × 4.5 × 4.5 |
| Hospital | `hospital.glb` | `#e76f6f` | 6 × 4.5 × 6 |
| Pharmacy | `pharmacy.glb` | `#5fb8a6` | 5 × 4 × 3.5 |
| Supermarket | `supermarket.glb` | `#6c9bd2` | 7 × 5 × 4 |
| Market | `market.glb` | `#e9c46a` | 6 × 4 × 3 |
| Cafe | `cafe.glb` | `#a47551` | 4.5 × 4 × 3.5 |
| Restaurant | `restaurant.glb` | `#d1495b` | 5.5 × 4.5 × 4 |
| Bus Station | `bus.glb` | `#f2c14e` | 7 × 3.5 × 3 (có mái che phía trước, sâu thêm ~3) |
| Library | `library.glb` | `#8e7cc3` | 6 × 4.5 × 4.5 |
| Park | `park.glb` | `#6ab04c` | 3 × 3 × 2.6 |
| Post Office | `post.glb` | `#e07a5f` | 4.5 × 4 × 4 |
| Store | `store.glb` | `#ef8fb0` | 4.5 × 4 × 3.5 |

**`school.glb`**
> A small two-storey school building with a clock on the front gable, red tiled roof, light orange (#f4a259) walls, white window frames, a double front door with steps, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`hospital.glb`**
> A small three-storey hospital building with coral red (#e76f6f) and white walls, a big red cross on the roof, blue windows, glass entrance door with a small canopy, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`pharmacy.glb`**
> A small single-storey pharmacy shop with teal green (#5fb8a6) walls, a green cross sign on the roof, a green and white striped awning over the shop window, glass door, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`supermarket.glb`**
> A wide supermarket building with soft blue (#6c9bd2) walls, a shopping cart shape on top of the roof, a red and white striped awning, large glass shop windows and sliding doors, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`market.glb`**
> An open market stall building with warm yellow (#e9c46a) wooden walls and roof, a red and white striped awning, wooden crates of colorful fruit and vegetables on the front counter, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`cafe.glb`**
> A small cozy cafe with coffee brown (#a47551) walls and a gabled roof, a coffee cup shape above the door, a brown and cream striped awning, a tiny table with two chairs and a parasol in front, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`restaurant.glb`**
> A small restaurant with crimson red (#d1495b) and cream walls, a gabled roof with a chef hat shape on top, a red and white striped awning, warm windows, a small outdoor table, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`bus.glb`**
> A small bus station: a long low waiting building with golden yellow (#f2c14e) and blue walls, a flat roof canopy extending forward on two thin pillars, a bench under the canopy, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`library.glb`**
> A small library building with lavender purple (#8e7cc3) walls, white columns at the entrance, front steps, a big open book shape above the door, a blue roof, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`park.glb`**
> A small park gazebo with a leaf green (#6ab04c) pyramid roof, four white posts, a wooden floor, a small bench inside, a few bushes around it, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`post.glb`**
> A small post office with terracotta orange (#e07a5f) and light pink walls, a blue roof, an envelope shape above the door, a red mailbox beside the entrance, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`store.glb`**
> A small convenience store with pink (#ef8fb0) and white walls, a blue flat roof, a red and white striped awning, big glass shop windows, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

## Xe, người, cây, đài phun nước

Đầu xe và mặt người quay về phía trước (cùng hướng mặt tiền toà nhà).

| Model | Tên file | Tỉ lệ |
|---|---|---|
| Xe buýt trường học (vàng) | `bus-school.glb` | 1.4 × 4.4 × 1.7 (dài theo hướng chạy) |
| Xe buýt thành phố (xanh) | `bus-city.glb` | 1.4 × 4.4 × 1.7 |
| Ô tô (mọi ô tô dùng chung) | `car.glb` | 1.1 × 2.2 × 1.1 |
| Người đi bộ (mọi người dùng chung) | `person.glb` | 0.4 × 0.25 × 1.2 |
| Cây (mọi cây dùng chung) | `tree.glb` | 2 × 2 × 2.8 |
| Đài phun nước giữa vòng xuyến | `fountain.glb` | 3.4 × 3.4 × 2.5 |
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
> A round stone fountain with a wide basin of blue water, a central pillar with a small upper bowl and a splash of water on top, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane

**`player.glb`**
> A cheerful teenage student character with a backpack, standing pose, arms at the sides, cute toy diorama style, low-poly, soft rounded edges, bright pastel colors, clean simple shapes, flat base sitting on the ground, no text, no letters, no logos, no QR codes, isolated object, no ground plane
