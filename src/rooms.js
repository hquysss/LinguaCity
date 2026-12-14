import { $, esc, icon } from './dom.js';
import { owl } from './buddy.js';
import { revealText } from './effects.js';

// Positions are percentages of the rendered room, identical in both lighting setups.
export const rooms = {
  school: { title: 'Lớp học', items: [
    [38, 24, 'blackboard', 'bảng đen'], [81, 39, 'globe', 'quả địa cầu'],
    [24, 57, 'desk', 'bàn học'], [47, 70, 'chair', 'ghế tựa'],
  ] },
  hospital: { title: 'Phòng bệnh', items: [
    [22, 51, 'pillow', 'gối'], [37, 62, 'hospital bed', 'giường bệnh'],
    [59, 50, 'heart monitor', 'máy theo dõi nhịp tim'], [82, 56, 'medicine', 'thuốc'],
  ] },
  library: { title: 'Phòng đọc', items: [
    [21, 62, 'armchair', 'ghế bành'], [38, 54, 'stack of books', 'chồng sách'],
    [60, 47, 'desk lamp', 'đèn bàn'], [80, 33, 'bookshelf', 'giá sách'],
  ] },
  cafe: { title: 'Quán cà phê', items: [
    [22, 38, 'coffee machine', 'máy pha cà phê'], [36, 70, 'stool', 'ghế đẩu'],
    [48, 50, 'pastry', 'bánh ngọt'], [71, 59, 'mug', 'cốc có quai'],
  ] },
  supermarket: { title: 'Siêu thị', items: [
    [18, 59, 'apple', 'quả táo'], [33, 61, 'orange', 'quả cam'],
    [50, 36, 'shelf', 'kệ hàng'], [77, 47, 'cash register', 'máy tính tiền'],
  ] },
  park: { title: 'Nhà kính', items: [
    [15, 27, 'tree', 'cây xanh'], [25, 53, 'flower', 'bông hoa'],
    [50, 60, 'bench', 'ghế dài'], [83, 78, 'flowerpot', 'chậu cây'],
  ] },
};

export function setupRooms({ say, stopSpeaking, setLighting }) {
  const dialog = $('room');
  const stage = $('room-scene');
  const opener = $('room-open');
  let id;
  let night = false;
  try { night = localStorage.getItem('lc-night') === 'true'; } catch {}

  function updateRoom() {
    if (!id) return;
    const url = `${import.meta.env.BASE_URL}rooms/${id}${night ? '-night' : ''}.webp`;
    $('room-photo').src = url;
    $('room-thumb').src = url;
  }
  function updateLighting() {
    document.body.classList.toggle('night', night);
    setLighting(night);
    updateRoom();
    for (const button of document.querySelectorAll('.day-toggle')) {
      button.innerHTML = icon(night ? 'sun' : 'moon');
      button.title = night ? 'Chuyển sang ban ngày' : 'Chuyển sang ban đêm';
      button.setAttribute('aria-label', button.title);
    }
  }
  for (const button of document.querySelectorAll('.day-toggle')) {
    button.onclick = () => {
      night = !night;
      try { localStorage.setItem('lc-night', night); } catch {}
      updateLighting();
    };
  }
  updateLighting();

  opener.onclick = () => {
    stopSpeaking();
    dialog.showModal();
  };
  $('room-close').onclick = () => {
    stopSpeaking();
    dialog.close();
  };
  dialog.addEventListener('cancel', stopSpeaking);
  stage.onclick = event => {
    const pin = event.target.closest('[data-item]');
    if (!pin) return;
    for (const button of stage.querySelectorAll('[data-item]')) button.setAttribute('aria-pressed', pin === button);
    const [, , word, meaning] = rooms[id].items[pin.dataset.item];
    $('room-word').innerHTML = `<strong lang="en">${esc(word)}</strong> · ${esc(meaning)}`;
    revealText($('room-word'));
    say(word);
  };

  return placeId => {
    id = placeId;
    const { title, items } = rooms[id];
    $('room-label').textContent = title;
    $('room-name').textContent = title;
    opener.setAttribute('aria-label', `Khám phá ${title.toLowerCase()}`);
    $('room-word').textContent = 'Chọn một số để học tên đồ vật cùng Cú Bơ!';
    stage.innerHTML = `<img id="room-photo" width="1056" height="596" alt="${title}">
      ${items.map(([x, y, word], i) => `<button type="button" data-item="${i}" style="left:${x}%;top:${y}%"
        aria-pressed="false" aria-label="${i + 1}. ${esc(word)}">${i + 1}</button>`).join('')}`;
    $('room-guide').innerHTML = owl();
    updateRoom();
  };
}
