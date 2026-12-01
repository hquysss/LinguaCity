// The city base, in scene units: x runs left→right, z runs back→front (towards the default camera).
export const MAP = { width: 50, depth: 38 };

// The 12 Places of Lingua City. `pos` is the centre of the Place's building plot on the map,
// laid out like the physical model (reference/city.webp): back row, middle row around the
// roundabout, front row with basketball court and park.
export const PLACES = [
  { id: 'school', name: 'School', topic: 'Trường học', icon: '🏫', color: '#f4a259', pos: { x: -18, z: -12 } },
  { id: 'hospital', name: 'Hospital', topic: 'Sức khỏe', icon: '🏥', color: '#e76f6f', pos: { x: -9, z: -12 } },
  { id: 'pharmacy', name: 'Pharmacy', topic: 'Thuốc men', icon: '💊', color: '#5fb8a6', pos: { x: -1, z: -12 } },
  { id: 'supermarket', name: 'Supermarket', topic: 'Mua sắm thực phẩm', icon: '🛒', color: '#6c9bd2', pos: { x: 8, z: -12 } },
  { id: 'market', name: 'Market', topic: 'Chợ và mặc cả', icon: '🧺', color: '#e9c46a', pos: { x: 18, z: -12 } },
  { id: 'cafe', name: 'Cafe', topic: 'Đồ uống', icon: '☕', color: '#a47551', pos: { x: -9, z: 0 } },
  { id: 'restaurant', name: 'Restaurant', topic: 'Ăn uống', icon: '🍽️', color: '#d1495b', pos: { x: 18, z: 0 } },
  { id: 'bus', name: 'Bus Station', topic: 'Giao thông', icon: '🚌', color: '#f2c14e', pos: { x: -18, z: 0 } },
  { id: 'library', name: 'Library', topic: 'Sách và đọc', icon: '📚', color: '#8e7cc3', pos: { x: 9, z: 0 } },
  { id: 'park', name: 'Park', topic: 'Thiên nhiên và giải trí', icon: '🌳', color: '#6ab04c', pos: { x: 4, z: 15 } },
  { id: 'post', name: 'Post Office', topic: 'Thư từ và gửi hàng', icon: '📮', color: '#e07a5f', pos: { x: 14.5, z: 12 } },
  { id: 'store', name: 'Store', topic: 'Quần áo và mua sắm', icon: '🛍️', color: '#ef8fb0', pos: { x: 21, z: 12 } },
];
