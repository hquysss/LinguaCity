// The city base, in scene units: x runs left→right, z runs back→front (towards the default camera).
export const MAP = { width: 40, depth: 36 };

// The roundabout at the centre: the park island inside r0, the ring road from r0 to r1.
export const RING = { r0: 5.85, r1: 9.55 };

// The 6 Places of Lingua City (ADR-0002). `pos` is the centre of the Place's building plot on the map:
// back row (supermarket, school, hospital), front row (library, cafe), and Green Park as the roundabout island.
export const PLACES = [
  { id: 'school', name: 'School', topic: 'Trường học', icon: '🏫', color: '#f2c14e', pos: { x: 0, z: -14.25 } },
  { id: 'hospital', name: 'Hospital', topic: 'Sức khỏe', icon: '🏥', color: '#7fb3d5', pos: { x: 13, z: -13.9 } },
  { id: 'supermarket', name: 'Supermarket', topic: 'Mua sắm thực phẩm', icon: '🛒', color: '#d9534f', pos: { x: -13, z: -13.9 } },
  { id: 'library', name: 'Library', topic: 'Sách và đọc', icon: '📚', color: '#5b8fd1', pos: { x: -12.5, z: 7.9 } },
  { id: 'cafe', name: 'Cafe', topic: 'Đồ uống', icon: '☕', color: '#e8963c', pos: { x: 12.5, z: 7.9 } },
  { id: 'park', name: 'Green Park', topic: 'Thiên nhiên và giải trí', icon: '🌳', color: '#6ab04c', pos: { x: 0, z: 0 } },
];

// Printed QR codes use the stable id, independent of the label and menu order.
export function placeFromSearch(search) {
  const id = new URLSearchParams(search).get('place');
  return PLACES.find(place => place.id === id);
}
