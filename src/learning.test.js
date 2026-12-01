import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseVocabCsv } from './learning.js';
import { PLACES } from './places.js';

const HEADER = 'dia_diem,tu,phien_am,nghia,cau_vi_du';
const rows = (place, n, start = 0) =>
  Array.from({ length: n }, (_, i) => `${place},word${start + i},/w/,nghĩa ${start + i},I say word${start + i}.`);

test('valid CSV gives Words per Place, quoted commas kept', () => {
  const csv = [HEADER, ...rows('cafe', 4), 'cafe,latte,/ˈlɑːteɪ/,"cà phê sữa, kiểu Ý","A latte, please."'].join('\n');
  const { places, errors } = parseVocabCsv(csv);
  assert.deepEqual(errors, []);
  assert.equal(places.cafe.length, 5);
  assert.deepEqual(places.cafe[4], {
    word: 'latte', ipa: '/ˈlɑːteɪ/', meaning: 'cà phê sữa, kiểu Ý', example: 'A latte, please.',
  });
});

test('shipped sample CSV has all 12 Places with at least 5 Words each', () => {
  const csv = readFileSync(new URL('../public/vocab.csv', import.meta.url), 'utf8');
  const { places, errors } = parseVocabCsv(csv);
  assert.deepEqual(errors, []);
  for (const { id } of PLACES) assert.ok(places[id]?.length >= 5, `${id} has too few Words`);
});

test('missing column is reported on line 1', () => {
  const csv = ['dia_diem,tu,phien_am,nghia', 'cafe,tea,/tiː/,trà'].join('\n');
  const { errors } = parseVocabCsv(csv);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 1);
  assert.match(errors[0].message, /cau_vi_du/);
});

test('unknown Place id is reported with its line', () => {
  const csv = [HEADER, ...rows('cafe', 5), 'bakery,bread,/bred/,bánh mì,I buy bread.'].join('\n');
  const { errors } = parseVocabCsv(csv);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 7);
  assert.match(errors[0].message, /bakery/);
});

test('duplicate meaning in one Place is reported on the second line', () => {
  const csv = [HEADER, ...rows('cafe', 5), 'cafe,brew,/bruː/,Nghĩa 2,I brew tea.'].join('\n');
  const { errors } = parseVocabCsv(csv);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 7);
  assert.match(errors[0].message, /dòng 4/);
});

test('Place with under 5 Words is reported at its first line', () => {
  const csv = [HEADER, ...rows('cafe', 5), ...rows('park', 4)].join('\n');
  const { errors } = parseVocabCsv(csv);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 7);
  assert.match(errors[0].message, /park/);
});

test('row with an empty or missing cell is reported with its line', () => {
  const csv = [HEADER, ...rows('cafe', 5), 'cafe,mocha,/ˈmɒkə/', ...rows('cafe', 1, 9)].join('\n');
  const { errors } = parseVocabCsv(csv);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 7);
});
