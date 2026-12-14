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
// Split CSV text into body rows of trimmed values in `columns` order, or a line-1 error when the header lacks one.
function readTable(text, columns) {
  const [header, ...body] = splitCsv(text.replace(/^﻿/, ''));
  const names = (header?.cells ?? []).map((c) => c.trim().toLowerCase());
  const missing = columns.filter((c) => !names.includes(c));
  if (missing.length) {
    return { rows: [], error: { line: 1, message: `Dòng tiêu đề thiếu cột: ${missing.join(', ')}. Cần đủ ${columns.length} cột: ${columns.join(', ')}.` } };
  }
  const unitIndex = names.indexOf('unit');
  const idx = columns.map((c) => names.indexOf(c));
  return { rows: body.map(({ cells, line }) => ({ line, unit: cells[unitIndex]?.trim(), values: idx.map((i) => (cells[i] ?? '').trim()) })) };
}

export function parseVocabCsv(text) {
  const places = {};
  const errors = [];
  const { rows, error } = readTable(text, COLUMNS);
  if (error) return { places, errors: [error] };
  const seenMeaning = new Map();
  const firstLine = {};
  for (const { line, unit, values: [placeId, word, ipa, meaning, example] } of rows) {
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
    (places[placeId] ??= []).push({ word, ipa, meaning, example, ...(unit && { unit: Number(unit) }) });
  }
  for (const [placeId, words] of Object.entries(places)) {
    if (words.length < MIN_WORDS) {
      errors.push({ line: firstLine[placeId], message: `Địa điểm ${placeId} chỉ có ${words.length} Từ, cần ít nhất ${MIN_WORDS}.` });
    }
  }
  errors.sort((a, b) => a.line - b.line);
  return { places, errors };
}

// --- Dialogues: one short conversation per Place, in row order. A Place without rows just has none.
const DIALOGUE_COLUMNS = ['dia_diem', 'vai', 'cau', 'nghia'];

/**
 * Parse dialogue CSV text (columns dia_diem, vai, cau, nghia).
 * @returns {{ places: Record<string, {speaker, line, meaning}[]>, errors: {line: number, message: string}[] }}
 */
export function parseDialogueCsv(text) {
  const places = {};
  const errors = [];
  const { rows, error } = readTable(text, DIALOGUE_COLUMNS);
  if (error) return { places, errors: [error] };
  for (const { line, unit, values: [placeId, speaker, sentence, meaning] } of rows) {
    if (!PLACE_IDS.includes(placeId)) {
      errors.push({ line, message: `Mã Địa điểm "${placeId}" không tồn tại. Mã hợp lệ: ${PLACE_IDS.join(', ')}.` });
      continue;
    }
    const empty = [['vai', speaker], ['cau', sentence], ['nghia', meaning]].filter(([, v]) => !v).map(([c]) => c);
    if (empty.length) {
      errors.push({ line, message: `Thiếu nội dung ở cột: ${empty.join(', ')}.` });
      continue;
    }
    (places[placeId] ??= []).push({ speaker, line: sentence, meaning, ...(unit && { unit: Number(unit) }) });
  }
  return { places, errors };
}

/**
 * Split `text` into pieces, marking where a Word of `words` appears as a whole word (any case).
 * Longer Words win ("expiry date" before "date"). @returns {{text: string, word?: object}[]}
 */
export function markWords(text, words) {
  const sorted = distinctWords(words).sort((a, b) => b.word.length - a.word.length);
  if (!sorted.length) return [{ text }];
  const re = new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${sorted.map((w) => escRe(w.word)).join('|')})(?![\p{L}\p{N}])`, 'giu');
  const pieces = [];
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) pieces.push({ text: text.slice(at, m.index) });
    pieces.push({ text: m[0], word: sorted.find((w) => w.word.toLowerCase() === m[0].toLowerCase()) });
    at = m.index + m[0].length;
  }
  if (at < text.length) pieces.push({ text: text.slice(at) });
  return pieces;
}

// --- Minigame
export const ROUND_SIZE = 5;
export const STAR_THRESHOLD = 4;
const OPTIONS = 4;

function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// The Word as a whole word, any case ("pen" not inside "open"); spaces in multi-word Words stay literal.
const wordRe = (w) => new RegExp(String.raw`(?<![\p{L}\p{N}])` + escRe(w.word) + String.raw`(?![\p{L}\p{N}])`, 'giu');
const canFill = (w) => wordRe(w).test(w.example);
const distinctWords = (words) => [...new Map(words.map((w) => [w.word.toLowerCase(), w])).values()];
const fillWords = (words) => distinctWords(words.filter(canFill));

export function availableRoundModes(words) {
  if (distinctWords(words).length < ROUND_SIZE) return [];
  return fillWords(words).length >= ROUND_SIZE ? ['mixed', 'listen', 'fill', 'spell'] : ['mixed', 'listen', 'spell'];
}

// Spelling is checked loosely: case, spaces, hyphens and apostrophes do not count ("X-ray" = "x ray").
const spelling = (s) => s.normalize('NFC').toLowerCase().replace(/[\s\-‐‑'’]+/g, '');

/** Whether `pick` answers question `q`: an option index, or the typed text for a 'spell' question. */
export function isCorrect(q, pick) {
  if (q.type === 'spell') return typeof pick === 'string' && spelling(pick) === spelling(q.word.word);
  return pick === q.answer;
}

function question(type, w, words, rand) {
  if (type === 'spell') return { type, word: w, options: [], answer: w.word };
  const key = type === 'listen' ? 'meaning' : 'word';
  const right = w[key];
  const seen = new Set([right.toLowerCase()]);
  const wrong = [];
  for (const o of shuffle(words, rand)) {
    const v = o[key];
    if (wrong.length >= OPTIONS - 1) break;
    if (o.word.toLowerCase() === w.word.toLowerCase() || seen.has(v.toLowerCase())) continue;
    seen.add(v.toLowerCase());
    wrong.push(v);
  }
  const options = shuffle([right, ...wrong], rand);
  const q = { type, word: w, options, answer: options.indexOf(right) };
  if (type === 'fill') q.sentence = w.example.replace(wordRe(w), '____');
  return q;
}

/**
 * Build a Round: ROUND_SIZE questions on distinct Words of one Place.
 * type 'listen' → options are meanings; type 'fill' → options are Words, `sentence` has the Word blanked;
 * type 'spell' → no options, the Learner types the Word they hear (`answer` is the Word, check with isCorrect).
 * Only Words whose example contains the Word as a whole word get 'fill'. 'mixed' mixes 'listen' and 'fill'.
 * @param {{word, ipa, meaning, example}[]} words  @param {() => number} rand
 * @param {'mixed'|'listen'|'fill'|'spell'} mode
 * @returns {{type: 'listen'|'fill'|'spell', word, options: string[], answer: number|string, sentence?: string}[]}
 */
export function makeRound(words, rand = Math.random, mode = 'mixed') {
  const pool = mode === 'fill' ? fillWords(words) : distinctWords(words);
  if (pool.length < ROUND_SIZE) return [];
  const picked = shuffle(pool, rand).slice(0, ROUND_SIZE);
  if (mode !== 'mixed') return picked.map((w) => question(mode, w, words, rand));

  // Guarantee one fillable Word in the Round when the Place has any.
  if (!picked.some(canFill)) {
    const extra = words.find(canFill);
    if (extra) {
      const match = picked.findIndex((w) => w.word.toLowerCase() === extra.word.toLowerCase());
      picked[Math.max(0, match)] = extra;
    }
  }
  let fills = Math.ceil(picked.filter(canFill).length / 2);
  return shuffle(picked.map((w) => question(canFill(w) && fills-- > 0 ? 'fill' : 'listen', w, words, rand)), rand);
}

/** @param {{type?, answer}[]} round  @param {(number|string)[]} picks  option index (or typed text for 'spell') per question */
export function scoreRound(round, picks) {
  const correct = round.filter((q, i) => isCorrect(q, picks[i])).length;
  return { correct, star: correct >= STAR_THRESHOLD };
}

// Stars are permanent per place. Each completed round also contributes XP.
export const XP_PER_ANSWER = 10;
export const XP_PER_LEVEL = 50;
export const levelFor = xp => Math.floor(xp / XP_PER_LEVEL) + 1;
export const resetProgress = () => ({ stars: [], xp: 0 });

/** Add a Star when the Round earned one; a Star is never removed. Returns new progress. */
export function recordRound(progress, placeId, result) {
  const addStar = result.star && !progress.stars.includes(placeId);
  return {
    ...progress,
    stars: addStar ? [...progress.stars, placeId] : progress.stars,
    xp: (progress.xp ?? 0) + result.correct * XP_PER_ANSWER,
  };
}

// --- L.E.A.R.N steps. Learn state is plain data { [placeId]: stepId[] } for Locate/Explore/Apply;
// Resolve is never stored, it is read from progress so it follows the Star (and reset).
export const LEARN_STEPS = [
  { id: 'locate', label: 'Locate' },
  { id: 'explore', label: 'Explore' },
  { id: 'apply', label: 'Apply' },
  { id: 'resolve', label: 'Resolve' },
];

/** Mark a step done for a Place. Returns new learn state. */
export function markLearnStep(learn, placeId, step) {
  const have = learn[placeId] ?? [];
  if (have.includes(step)) return learn;
  return { ...learn, [placeId]: [...have, step] };
}

/** The 4 steps of a Place, in order, with done flags. */
export function learnSteps(learn, placeId, progress) {
  const have = learn[placeId] ?? [];
  return LEARN_STEPS.map((s) => ({
    ...s,
    done: s.id === 'resolve' ? progress.stars.includes(placeId) : have.includes(s.id),
  }));
}
