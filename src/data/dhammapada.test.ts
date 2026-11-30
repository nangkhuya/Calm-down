import test from 'node:test';
import assert from 'node:assert/strict';
import { DHAMMAPADA_VERSES, getDailyDhammapadaVerse } from './dhammapada.ts';

test('DHAMMAPADA_VERSES entries contain complete authentic source metadata', () => {
  assert.ok(DHAMMAPADA_VERSES.length >= 20);
  for (const verse of DHAMMAPADA_VERSES) {
    assert.ok(verse.number > 0);
    assert.ok(verse.chapterVi.trim().length > 0);
    assert.ok(verse.chapterPali.trim().length > 0);
    assert.ok(verse.verseVi.trim().length > 0);
    assert.ok(verse.reflection.trim().length > 0);
    assert.ok(verse.translator.trim().length > 0);
    assert.ok(verse.sourceRef.includes(`Dhp ${verse.number}`));
  }
});

test('getDailyDhammapadaVerse returns the same verse within a day and changes daily without adjacent repeats', () => {
  const morning = new Date(2026, 10, 30, 7, 15);
  const evening = new Date(2026, 10, 30, 22, 45);
  assert.equal(
    getDailyDhammapadaVerse(morning).number,
    getDailyDhammapadaVerse(evening).number
  );

  let prevNumber: number | null = null;
  for (let offset = 0; offset < 60; offset++) {
    const day = new Date(2026, 10, 30 + offset, 12, 0);
    const current = getDailyDhammapadaVerse(day).number;
    assert.notEqual(current, prevNumber);
    prevNumber = current;
  }

  const count = DHAMMAPADA_VERSES.length;
  const startDay = new Date(Date.UTC(2026, 10, 30));
  const dayNum = Math.floor(startDay.getTime() / 86_400_000);
  const daysToNextCycle = (count - (dayNum % count)) % count;
  const seenInCycle = new Set<number>();
  for (let offset = 0; offset < count; offset++) {
    const day = new Date(2026, 10, 30 + daysToNextCycle + offset, 12, 0);
    seenInCycle.add(getDailyDhammapadaVerse(day).number);
  }
  assert.equal(seenInCycle.size, count);
});
