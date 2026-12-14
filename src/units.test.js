import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { UNITS } from './units.js';
import { PLACES } from './places.js';
import { availableRoundModes, markWords, parseDialogueCsv, parseVocabCsv } from './learning.js';

test('Grade 11 lessons cover all ten units and every QR destination', () => {
  const words = parseVocabCsv(readFileSync(new URL('../public/vocab.csv', import.meta.url), 'utf8')).places;
  const talks = parseDialogueCsv(readFileSync(new URL('../public/dialogues.csv', import.meta.url), 'utf8')).places;
  assert.deepEqual(UNITS.map(u => u.id), [1,2,3,4,5,6,7,8,9,10]);
  for (const { id } of PLACES) {
    const units = UNITS.filter(u => u.place === id);
    assert.ok(units.length);
    for (const row of [...words[id], ...talks[id]]) assert.ok(units.some(u => u.id === row.unit), id);
    for (const unit of units) {
      const vocab = words[id].filter(w => w.unit === unit.id);
      const lines = talks[id].filter(l => l.unit === unit.id);
      assert.ok(unit.choices[unit.answer] && unit.why && unit.task);
      assert.ok(vocab.length >= 8 && lines.length >= 6, unit.title);
      assert.equal(new Set(lines.map(l => l.speaker)).size, 2);
      assert.deepEqual(availableRoundModes(vocab), ['mixed', 'listen', 'fill', 'spell']);
      for (const w of vocab) {
        const image = w.word.toLowerCase().replace(/\s+/g, '-');
        assert.ok(existsSync(new URL(`./vocab/${image}.webp`, import.meta.url)), w.word);
        assert.match(w.ipa, /^\/.+\/$/);
        assert.ok(markWords(w.example, [w]).some(p => p.word), w.word);
      }
      const marked = markWords(lines.map(l => l.line).join(' '), vocab);
      assert.ok(new Set(marked.filter(p => p.word).map(p => p.word)).size >= 3, unit.title);
    }
  }
});
