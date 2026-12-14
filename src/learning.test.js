import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { levelFor, availableRoundModes, isCorrect, markWords, parseDialogueCsv, parseVocabCsv, makeRound, scoreRound, recordRound, resetProgress, markLearnStep, learnSteps } from './learning.js';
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

test('shipped sample CSV has every Place with at least 5 Words each', () => {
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

// Deterministic rand (LCG) so Rounds are repeatable.
const seeded = (seed) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const sample = parseVocabCsv(readFileSync(new URL('../public/vocab.csv', import.meta.url), 'utf8')).places;

test('all Places support full practice rounds for listening and filling blanks', () => {
  for (const { id } of PLACES) {
    assert.deepEqual(availableRoundModes(sample[id]), ['mixed', 'listen', 'fill', 'spell']);
    for (const mode of ['listen', 'fill']) {
      const round = makeRound(sample[id], seeded(7), mode);
      assert.equal(round.length, 5);
      assert.equal(new Set(round.map((q) => q.word.word)).size, 5);
      for (const q of round) {
        assert.equal(q.type, mode);
        assert.equal(q.options.length, 4);
        assert.equal(q.options[q.answer], mode === 'listen' ? q.word.meaning : q.word.word);
        if (mode === 'fill') assert.match(q.sentence, /____/);
      }
    }
  }
});

test('fill practice requires five distinct fillable Words', () => {
  const words = sample.cafe.slice(0, 5);
  const duplicate = { ...words[0], meaning: 'nghĩa khác', word: words[0].word.toUpperCase() };
  const nonFillable = { ...sample.cafe[5], example: 'We are ready.' };
  const limited = [...words.slice(0, 4), duplicate, nonFillable];
  assert.deepEqual(availableRoundModes(limited), ['mixed', 'listen', 'spell']);
  assert.deepEqual(makeRound(limited, seeded(7), 'fill'), []);
  assert.deepEqual(availableRoundModes(limited.slice(0, 5)), []);
});

test('Round has 5 questions, no repeated Word, 4 distinct options with exactly one correct', () => {
  for (let s = 1; s <= 50; s++) {
    for (const { id } of PLACES) {
      const words = sample[id];
      const round = makeRound(words, seeded(s));
      assert.equal(round.length, 5);
      assert.equal(new Set(round.map((q) => q.word.word)).size, 5);
      for (const q of round) {
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options.map((o) => o.toLowerCase())).size, 4);
        const right = q.type === 'listen' ? q.word.meaning : q.word.word;
        assert.equal(q.options.filter((o) => o === right).length, 1);
        assert.equal(q.options[q.answer], right);
      }
    }
  }
});

test('Round mixes both types; fill sentence hides the Word; non-verbatim Words are only listen', () => {
  const words = [
    { word: 'Latte', ipa: '', meaning: 'cà phê sữa', example: 'A latte, please. LATTE is my favourite.' },
    { word: 'brew', ipa: '', meaning: 'pha', example: 'I brew tea at home.' },
    { word: 'go', ipa: '', meaning: 'đi', example: 'He went home.' },
    { word: 'buy', ipa: '', meaning: 'mua', example: 'I bought it.' },
    { word: 'eat', ipa: '', meaning: 'ăn', example: 'We ate lunch.' },
    { word: 'see', ipa: '', meaning: 'nhìn', example: 'I saw it.' },
  ];
  for (let s = 1; s <= 100; s++) {
    const round = makeRound(words, seeded(s));
    const types = new Set(round.map((q) => q.type));
    assert.ok(types.has('fill') && types.has('listen'), `seed ${s}: ${[...types]}`);
    for (const q of round.filter((q) => q.type === 'fill')) {
      assert.ok(['Latte', 'brew'].includes(q.word.word));
      assert.ok(!q.sentence.toLowerCase().includes(q.word.word.toLowerCase()), q.sentence);
      assert.match(q.sentence, /____/);
    }
  }
});

test('Round with no fillable Word is all listen', () => {
  const words = ['go/went', 'buy/bought', 'eat/ate', 'see/saw', 'run/ran'].map((p, i) => {
    const [w, past] = p.split('/');
    return { word: w, ipa: '', meaning: `nghĩa ${i}`, example: `I ${past} yesterday.` };
  });
  assert.deepEqual(new Set(makeRound(words, seeded(3)).map((q) => q.type)), new Set(['listen']));
});

test('fill matches the Word as a whole word only, any case; multi-word Words work', () => {
  const words = [
    { word: 'pen', ipa: '', meaning: 'bút', example: 'Please open the door.' }, // "pen" inside "open": not fillable
    { word: 'Traffic light', ipa: '', meaning: 'đèn giao thông', example: 'Stop at the traffic light, then go.' },
    { word: 'go', ipa: '', meaning: 'đi', example: 'He went home.' },
    { word: 'buy', ipa: '', meaning: 'mua', example: 'I bought it.' },
    { word: 'eat', ipa: '', meaning: 'ăn', example: 'We ate lunch.' },
  ];
  for (let s = 1; s <= 50; s++) {
    for (const q of makeRound(words, seeded(s)).filter((q) => q.type === 'fill')) {
      assert.equal(q.word.word, 'Traffic light');
      assert.equal(q.sentence, 'Stop at the ____, then go.');
    }
  }
  const pens = ['pen', 'cap', 'ink', 'nib', 'pad'].map((w, i) => ({ word: w, ipa: '', meaning: `n${i}`, example: `Open ${w}s and ${w}cil.` }));
  assert.deepEqual(new Set(makeRound(pens, seeded(2)).map((q) => q.type)), new Set(['listen']));
});

test('spell Round: 5 distinct Words to type, typed text checked loosely', () => {
  for (let s = 1; s <= 20; s++) {
    for (const { id } of PLACES) {
      const round = makeRound(sample[id], seeded(s), 'spell');
      assert.equal(round.length, 5);
      assert.equal(new Set(round.map((q) => q.word.word)).size, 5);
      for (const q of round) {
        assert.equal(q.type, 'spell');
        assert.deepEqual(q.options, []);
        assert.ok(isCorrect(q, q.word.word));
      }
    }
  }
  const q = { type: 'spell', word: { word: 'X-ray' }, options: [], answer: 'X-ray' };
  for (const typed of ['X-ray', 'x-ray', ' x ray ', 'XRAY']) assert.ok(isCorrect(q, typed), typed);
  for (const typed of ['x-rays', 'xay', '', undefined, 0]) assert.ok(!isCorrect(q, typed), String(typed));
  const fresh = { type: 'spell', word: { word: 'fresh air' }, options: [], answer: 'fresh air' };
  assert.ok(isCorrect(fresh, 'Fresh  Air'));
  assert.deepEqual(scoreRound([q, q, fresh, fresh, q], ['x-ray', 'X ray', 'fresh air', 'fresh', 'xray']), { correct: 4, star: true });
});

const fakeRound = Array.from({ length: 5 }, () => ({ answer: 2 }));
test('4/5 correct earns a Star, 3/5 does not', () => {
  assert.deepEqual(scoreRound(fakeRound, [2, 2, 2, 2, 0]), { correct: 4, star: true });
  assert.deepEqual(scoreRound(fakeRound, [2, 2, 2, 1, 0]), { correct: 3, star: false });
  assert.deepEqual(scoreRound(fakeRound, [2, 2, 2, 2, 2]), { correct: 5, star: true });
});

test('Star is kept after a worse Round; reset clears all Stars', () => {
  let p = resetProgress();
  assert.deepEqual(p.stars, []);
  p = recordRound(p, 'cafe', { correct: 5, star: true });
  p = recordRound(p, 'park', { correct: 4, star: true });
  p = recordRound(p, 'cafe', { correct: 1, star: false });
  p = recordRound(p, 'cafe', { correct: 4, star: true });
  assert.deepEqual(p.stars, ['cafe', 'park']);
  assert.deepEqual(resetProgress().stars, []);
});

test('recordRound does not mutate the old progress', () => {
  const before = resetProgress();
  recordRound(before, 'cafe', { correct: 5, star: true });
  assert.deepEqual(before.stars, []);
});

// --- L.E.A.R.N
const done = (steps) => steps.filter((s) => s.done).map((s) => s.id);

test('L.E.A.R.N: opening a Place completes Locate only, for that Place', () => {
  const learn = markLearnStep({}, 'cafe', 'locate');
  assert.deepEqual(learnSteps(learn, 'cafe', resetProgress()).map((s) => s.id), ['locate', 'explore', 'apply', 'resolve']);
  assert.deepEqual(done(learnSteps(learn, 'cafe', resetProgress())), ['locate']);
  assert.deepEqual(done(learnSteps(learn, 'school', resetProgress())), []);
});

test('L.E.A.R.N: Explore and Apply add up; Resolve follows the Star and goes on reset', () => {
  let learn = markLearnStep({}, 'cafe', 'locate');
  learn = markLearnStep(learn, 'cafe', 'apply');
  learn = markLearnStep(learn, 'cafe', 'explore');
  learn = markLearnStep(learn, 'cafe', 'explore');
  assert.deepEqual(done(learnSteps(learn, 'cafe', resetProgress())), ['locate', 'explore', 'apply']);
  const starred = recordRound(resetProgress(), 'cafe', { correct: 4, star: true });
  assert.deepEqual(done(learnSteps({}, 'cafe', starred)), ['resolve']); // Star from an earlier visit
  assert.deepEqual(done(learnSteps(learn, 'cafe', starred)), ['locate', 'explore', 'apply', 'resolve']);
  assert.deepEqual(done(learnSteps(learn, 'cafe', resetProgress())), ['locate', 'explore', 'apply']);
});

// --- Dialogues
const DHEADER = 'dia_diem,vai,cau,nghia';

test('shipped dialogue CSV parses with a conversation for every Place', () => {
  const { places, errors } = parseDialogueCsv(readFileSync(new URL('../public/dialogues.csv', import.meta.url), 'utf8'));
  assert.deepEqual(errors, []);
  for (const { id } of PLACES) {
    assert.ok(places[id]?.length >= 4, `${id} has too short a dialogue`);
    assert.ok(new Set(places[id].map((l) => l.speaker)).size >= 2, `${id} needs two speakers`);
  }
});

test('dialogue lines keep row order and quoted commas', () => {
  const csv = [DHEADER, 'cafe,Barista,"Hi, what can I get you?","Chào, bạn dùng gì?"', 'cafe,Customer,A latte please.,Cho mình ly latte.'].join('\n');
  const { places, errors } = parseDialogueCsv(csv);
  assert.deepEqual(errors, []);
  assert.deepEqual(places.cafe, [
    { speaker: 'Barista', line: 'Hi, what can I get you?', meaning: 'Chào, bạn dùng gì?' },
    { speaker: 'Customer', line: 'A latte please.', meaning: 'Cho mình ly latte.' },
  ]);
});

test('dialogue errors: missing column, unknown Place, empty cell, each with its line', () => {
  assert.equal(parseDialogueCsv('dia_diem,vai,cau\ncafe,A,Hi.').errors[0].line, 1);
  const { errors } = parseDialogueCsv([DHEADER, 'bakery,A,Hi.,Chào.', 'cafe,A,,Chào.', 'cafe,A,Hi.,Chào.'].join('\n'));
  assert.deepEqual(errors.map((e) => e.line), [2, 3]);
  assert.match(errors[0].message, /bakery/);
  assert.match(errors[1].message, /cau/);
});

test('markWords marks whole Words in any case, longest first', () => {
  const words = [{ word: 'date' }, { word: 'expiry date' }, { word: 'pen' }];
  const pieces = markWords('Check the Expiry Date, then open the pen.', words);
  assert.deepEqual(pieces.map((p) => [p.text, p.word?.word]), [
    ['Check the ', undefined], ['Expiry Date', 'expiry date'], [', then open the ', undefined], ['pen', 'pen'], ['.', undefined],
  ]);
  assert.deepEqual(markWords('No words here.', []), [{ text: 'No words here.' }]);
});

test('completed rounds add XP independently of stars, including old saves', () => {
  const old = { stars: ['park'] };
  const first = recordRound(old, 'park', { correct: 4, star: true });
  assert.equal(first.xp, 40);
  assert.equal(levelFor(first.xp), 1);
  const next = recordRound(first, 'park', { correct: 1, star: false });
  assert.equal(next.xp, 50);
  assert.equal(levelFor(next.xp), 2);
  assert.deepEqual(next.stars, ['park']);
  assert.equal(recordRound(next, 'cafe', { correct: 0, star: false }).xp, 50);
  assert.equal(levelFor(recordRound(next, 'park', { correct: 5, star: true }).xp), 3);
  assert.equal(resetProgress().xp, 0);
});
