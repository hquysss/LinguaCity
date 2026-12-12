# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Lingua City: thành phố 3D (Vite + Three.js, JS thuần, không có máy chủ) để học sinh lớp 11 học từ vựng tiếng Anh theo Địa điểm. Spec và ticket nằm ở `.scratch/lingua-city/`.

## Commands

- `npm install` — cài đặt (node_modules không commit, kể cả trong worktree).
- `npm run dev` — chạy thử, tự tải lại.
- `npm test` — test của bộ máy học (`node --test`). Chạy một file: `node --test src/learning.test.js`; một ca: thêm `--test-name-pattern "<tên>"`.
- `npm run build` rồi `npm run preview` — bản build ở http://localhost:4173, chạy không cần mạng (dự phòng khi trình diễn).
- `vercel deploy --prod --yes` — đưa lên https://lingualcity.vercel.app (CLI đã đăng nhập, project `lingualcity`).

## Architecture

- **Bộ máy học** (`src/learning.js`): module thuần, không đụng DOM hay Three.js — đọc CSV từ vựng, tạo Lượt chơi, chấm điểm, cập nhật Sao. Đây là chỗ duy nhất có test tự động; phần 3D và giao diện kiểm tra bằng tay trên trình duyệt.
- **Từ vựng** nằm ở `public/vocab.csv` (5 cột `dia_diem,tu,phien_am,nghia,cau_vi_du`, mỗi Địa điểm ≥ 5 Từ), nhóm dự án tự sửa bằng Excel. **Hội thoại** nằm ở `public/dialogues.csv` (4 cột `dia_diem,vai,cau,nghia`, mỗi dòng một câu, theo thứ tự), cũng sửa bằng Excel. Định nghĩa 6 Địa điểm (mã, tên, chủ đề, màu, vị trí) nằm trong `src/places.js`; bố cục: vòng xuyến ở giữa là Green Park, 3 toà phía sau, 2 toà phía trước (ADR-0002).
- **Toà nhà** là một Object3D mang mã Địa điểm; phát sáng, bấm, camera bay chỉ làm việc với đối tượng đó, các toà nhà được dựng trực tiếp trong `src/city.js`.

## Agent skills

### Issue tracker

Issues are local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
