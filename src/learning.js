// Bộ máy học: pure logic, no DOM / Three.js.
import { PLACES } from './places.js';

const COLUMNS = ['dia_diem', 'tu', 'phien_am', 'nghia', 'cau_vi_du'];
export const MIN_WORDS = 5;
const PLACE_IDS = PLACES.map((p) => p.id);

// RFC 4180-ish: quoted cells may hold commas, newlines and "" escapes.
// Returns rows as { cells, line } where line is the 1-based line the row starts on.
function splitCsv(text) {
  const rows = [];
  let cells = [], cell = '', quoted = false, line = 1, rowLine = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else { if (c === '\n') line++; cell += c; }
    } else if (c === '"') quoted = true;
    else if (c === ',') { cells.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      cells.push(cell);
      rows.push({ cells, line: rowLine });
      cells = []; cell = ''; line++; rowLine = line;
    } else cell += c;
  }
  cells.push(cell);
  rows.push({ cells, line: rowLine });
  return rows.filter((r) => r.cells.some((c) => c.trim() !== ''));
}

/**
 * Parse vocabulary CSV text.
 * @returns {{ places: Record<string, {word, ipa, meaning, example}[]>, errors: {line: number, message: string}[] }}
 */
export function parseVocabCsv(text) {
  const [header, ...body] = splitCsv(text.replace(/^﻿/, ''));
  const places = {};
  const errors = [];
  const names = (header?.cells ?? []).map((c) => c.trim().toLowerCase());
  const missing = COLUMNS.filter((c) => !names.includes(c));
  if (missing.length) {
    errors.push({ line: 1, message: `Dòng tiêu đề thiếu cột: ${missing.join(', ')}. Cần đủ 5 cột: ${COLUMNS.join(', ')}.` });
    return { places, errors };
  }
  const idx = COLUMNS.map((c) => names.indexOf(c));
  const seenMeaning = new Map();
  const firstLine = {};
  for (const { cells, line } of body) {
    const [placeId, word, ipa, meaning, example] = idx.map((i) => (cells[i] ?? '').trim());
    if (!PLACE_IDS.includes(placeId)) {
      errors.push({ line, message: `Mã Địa điểm "${placeId}" không tồn tại. Mã hợp lệ: ${PLACE_IDS.join(', ')}.` });
      continue;
    }
    // phien_am may be left blank; the rest is needed to learn and quiz a Word.
    const empty = [['tu', word], ['nghia', meaning], ['cau_vi_du', example]].filter(([, v]) => !v).map(([c]) => c);
    if (empty.length) {
      errors.push({ line, message: `Thiếu nội dung ở cột: ${empty.join(', ')}.` });
      continue;
    }
    firstLine[placeId] ??= line;
    const key =`${placeId}|${meaning.toLowerCase()}`;
    if (seenMeaning.has(key)) {
      errors.push({ line, message: `Nghĩa "${meaning}" bị trùng với dòng ${seenMeaning.get(key)} trong Địa điểm ${placeId}.` });
      continue;
    }
    seenMeaning.set(key, line);
    (places[placeId] ??= []).push({ word, ipa, meaning, example });
  }
  for (const [placeId, words] of Object.entries(places)) {
    if (words.length < MIN_WORDS) {
      errors.push({ line: firstLine[placeId], message: `Địa điểm ${placeId} chỉ có ${words.length} Từ, cần ít nhất ${MIN_WORDS}.` });
    }
  }
  errors.sort((a, b) => a.line - b.line);
  return { places, errors };
}
