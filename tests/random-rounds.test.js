import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import { shufflePracticeWords } from '../js/core/srs.js';

const require = createRequire(process.env.LEXICALSPACE_TEST_MODULES || import.meta.url);
const { JSDOM } = require('jsdom');
const { IDBFactory, IDBKeyRange } = require('fake-indexeddb');

test('rounds shuffle once, preserve resume, cycle misses in Practice and replay due cards in Review', async () => {
  const html = await fs.readFile(new URL('../index.html', import.meta.url), 'utf8');
  const { window } = new JSDOM(html, { url: 'http://localhost:8787/', pretendToBeVisual: true });
  const realNow = Date.now;
  const originalRandom = Math.random;
  let seed = 121;
  Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage,
    sessionStorage: window.sessionStorage, indexedDB: new IDBFactory(), IDBKeyRange });
  Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
  const storage = await import('../js/core/idb-manager.js');
  const { context } = await import('../js/core/context.js');
  const { saveSettings } = await import('../js/core/settings.js');
  const flash = await import('../js/features/flashcard.js');
  const $ = id => document.getElementById(id);
  const user = 'Random rounds';
  const records = ['one', 'two', 'three', 'four'].map((id, i) => ({ id, username: user,
    patch: { word: id, meaning: id, topic: 'Round', ...(i > 1 ? { reviewCount: 1 } : {}) } }));
  saveSettings(user, { dailyNewLimit: 4, dailyReviewLimit: 3, autoPronounce: false });
  await storage.mutateWords(records);
  localStorage.setItem('vocab_user', user);
  await import('../js/features/application.js');
  async function until(check) {
    for (let i = 0; i < 200; i++) {
      if (check()) return;
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    assert.fail('Round state did not update.');
  }
  const state = () => flash.getSessionState();
  const ids = () => state().cardQueue.map(item => item.wordId);
  const gradeCard = async grade => { await flash.revealCard(); await flash.gradeRecall(grade); };
  try {
    await until(() => state() && !context.profileLoading);
    assert.equal(new Set(ids()).size, 4);
    assert.deepEqual(new Set(ids()), new Set(records.map(record => record.id)));
    const original = ids();
    await gradeCard(0); // Again cycles first card to the end
    assert.equal(state().queueIndex, 1);
    assert.deepEqual(ids(), [...original, original[0]]);
    const resumed = state();
    flash.resetForUser();
    await flash.startNewSession({ restore: true });
    assert.deepEqual(ids(), resumed.cardQueue.map(item => item.wordId));
    assert.equal(state().queueIndex, 1);

    // Finish all 4 remaining pending cards with Good (level 3) to graduate them.
    while (state().queueIndex < state().cardQueue.length) await gradeCard(2);
    assert.equal(state().completedAttempts, 5);
    assert.equal(state().pendingMisses.length, 0);
    assert.equal(context.sessionCompleted, true);
    const ledger = await storage.idbGet('metadata', state().ledgerKey);
    assert.equal(ledger.completedAttempts, 5);
    assert.equal(ledger.dailyNewIds.length, 4);
    assert.equal(ledger.dailyReviewIds.length, 0);

    // Review mode replays due level 3-4 cards without consuming extra review slots.
    const reviewUser = 'Unlimited due replay';
    saveSettings(reviewUser, { dailyNewLimit: 0, dailyReviewLimit: 1, autoPronounce: false });
    await storage.mutateWords([
      { id: 'blue', username: reviewUser, patch: { word: 'blue', meaning: 'xanh', reviewCount: 1, lastGrade: 3 } },
      { id: 'later', username: reviewUser, patch: { word: 'later', meaning: 'sau',
        reviewCount: 1, lastGrade: 3, masteredReviewPending: false, dueDate: new Date(Date.now() + 7 * 86400000).toISOString() } }
    ]);
    await context.activateUser(reviewUser);
    context.reviewMode = 'review';
    await flash.startNewSession();
    assert.deepEqual(ids(), ['blue']);
    for (let round = 0; round < 4; round++) {
      await gradeCard(2);
      assert.equal(context.sessionCompleted, true);
      assert.equal($('btn-session-continue').hidden, false);
      const doneId = state().sessionId;
      await context.refreshVocabulary(reviewUser);
      assert.equal(state().sessionId, doneId);
      $('btn-session-continue').click();
      await until(() => state().sessionId !== doneId);
      assert.deepEqual(ids(), ['blue']);
    }
    const reviewLedger = await storage.idbGet('metadata', state().ledgerKey);
    assert.deepEqual(reviewLedger.dailyReviewIds, ['blue']);
    assert.equal(reviewLedger.completedAttempts, 4);

    // Reopening the app starts a fresh shuffled round without resetting ledger or word history.
    const reloadUser = 'Fresh round after app entry';
    saveSettings(reloadUser, { dailyNewLimit: null, dailyReviewLimit: null, autoPronounce: false });
    await storage.mutateWords(['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].map(id => ({
      id, username: reloadUser, patch: { word: id, meaning: id }
    })));
    await context.activateUser(reloadUser);
    await gradeCard(0);
    await flash.revealCard();
    const unfinished = state();
    const beforeWords = await storage.readUserWords(reloadUser);
    const beforeLedger = await storage.idbGet('metadata', unfinished.ledgerKey);
    flash.resetForUser();
    await context.loadIndexedDBWordsData();
    assert.notEqual(state().sessionId, unfinished.sessionId);
    assert.equal(state().queueIndex, 0);
    assert.equal(new Set(ids()).size, ids().length);
    assert.ok(state().cardQueue.every(item => !item.graded && !item.revealed));
    assert.deepEqual(await storage.readUserWords(reloadUser), beforeWords);
    assert.deepEqual(await storage.idbGet('metadata', unfinished.ledgerKey), beforeLedger);
    const newRound = state();
    await context.refreshVocabulary(reloadUser);
    assert.deepEqual(state(), newRound, 'background refresh must not restart the round');
    await gradeCard(0);
    assert.equal(state().queueIndex, 1, 'the restarted session must remain writable');
  } finally {
    flash.resetForUser();
    context.clearActivityTimers();
    window.close();
    Math.random = originalRandom;
    Date.now = realNow;
  }
});

test('shuffle preserves every item exactly once without changing the source', () => {
  const random = Math.random;
  try {
    Math.random = () => 0;
    const source = ['a', 'b', 'c', 'd'];
    assert.deepEqual(shufflePracticeWords(source), ['b', 'c', 'd', 'a']);
    assert.deepEqual(source, ['a', 'b', 'c', 'd']);
  } finally { Math.random = random; }
});
