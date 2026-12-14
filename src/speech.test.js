import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseVocabCsv, parseDialogueCsv } from './learning.js';
import { rooms } from './rooms.js';
import { clipFor, englishVoices } from './speech.js';

const asset = name => readFileSync(new URL(`../public/${name}`, import.meta.url));

test('all bundled words, examples, room items and dialogue roles have audio', () => {
  function check(text, role) {
    const path = clipFor(text, role);
    assert.ok(path, text);
    const bytes = asset(path);
    assert.ok(bytes.length > 1000 && bytes.toString('ascii', 0, 3) === 'ID3', path);
  }
  const words = parseVocabCsv(asset('vocab.csv').toString()).places;
  for (const { word, example } of Object.values(words).flat()) {
    check(word);
    check(example);
  }
  for (const { items } of Object.values(rooms)) {
    for (const [, , word] of items) check(word);
  }
  const dialogue = parseDialogueCsv(asset('dialogues.csv').toString()).places;
  for (const lines of Object.values(dialogue)) {
    const speakers = new Map();
    for (const { unit, speaker, line } of lines) {
      if (!speakers.has(unit)) speakers.set(unit, new Set());
      const roles = speakers.get(unit);
      roles.add(speaker);
      check(line, [...roles].indexOf(speaker) % 2);
    }
  }
});

test('edited text cannot accidentally play an old clip', () => {
  assert.equal(clipFor('a previously unseen phrase'), undefined);
  assert.equal(clipFor('constructor'), undefined);
  assert.equal(clipFor('toString'), undefined);
});

test('fallback selects a natural English voice, preferring British pronunciation', () => {
  const uk = { lang: 'en_GB', name: 'English Enhanced' };
  const us = { lang: 'en-US', name: 'English Natural' };
  const basic = { lang: 'en-GB', name: 'Basic' };
  const vi = { lang: 'vi-VN', name: 'Vietnamese Natural', default: true };
  assert.deepEqual(englishVoices([vi, basic, us, uk]), [uk, us, basic]);
  assert.deepEqual(englishVoices([vi]), []);
});
