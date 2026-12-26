import test from 'node:test';
Math.random = () => 0.999999;
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(process.env.LEXICALSPACE_TEST_MODULES || import.meta.url);
const { JSDOM } = require('jsdom');
const { IDBFactory, IDBKeyRange } = require('fake-indexeddb');

async function waitFor(condition) {
  for (let i = 0; i < 200; i++) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  assert.fail('Timed out waiting for practice state.');
}

test('Way B Practice cycles Again/Hard within daily limit, updates sidebar badges, and separates Review', async () => {
  const html = await fs.readFile(new URL('../index.html', import.meta.url), 'utf8');
  const { window } = new JSDOM(html, { url: 'http://localhost:8776/', pretendToBeVisual: true });
  const { document, localStorage, sessionStorage } = window;
  Object.assign(globalThis, { window, document, localStorage, sessionStorage, indexedDB: new IDBFactory(), IDBKeyRange });
  Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
  const storage = await import('../js/core/idb-manager.js');
  const { loadSettings, saveSettings } = await import('../js/core/settings.js');
  const { context } = await import('../js/core/context.js');
  const $ = id => document.getElementById(id);
  const practiceBadge = () => $('badge-review-count').textContent;
  const reviewBadge = () => $('badge-due-review-count').textContent;
  const libraryBadge = () => $('badge-library-count').textContent;
  const pendingIds = state => state.cardQueue.slice(state.queueIndex).filter(item => !item.graded).map(item => item.wordId);
  const change = (id, value) => {
    $(id).value = value;
    $(id).dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  const pass = async grade => { await flash.revealCard(); await flash.gradeRecall(grade); };

  const user = 'WayBLearner144';
  saveSettings(user, { dailyNewLimit: null, dailyReviewLimit: 1, autoPronounce: false, soundEffects: false });
  await storage.mutateWords([
    ...Array.from({ length: 144 }, (_, i) => ({
      username: user,
      id: `p_${String(i + 1).padStart(3, '0')}`,
      patch: { word: `word${i + 1}`, meaning: `nghia ${i + 1}`, topic: 'Main' }
    })),
    { username: user, id: 'due_1', patch: { word: 'review1', meaning: 'on 1', topic: 'Main', reviewCount: 1, lastGrade: 2, recallLevel: 3, dueDate: new Date(0).toISOString() } },
    { username: user, id: 'due_2', patch: { word: 'review2', meaning: 'on 2', topic: 'Main', reviewCount: 1, lastGrade: 3, recallLevel: 4, dueDate: new Date(0).toISOString() } }
  ]);
  localStorage.setItem('vocab_user', user);
  await import('../js/features/application.js');
  const flash = await import('../js/features/flashcard.js');

  try {
    await waitFor(() => flash.getSessionState() && !context.profileLoading);
    // Sidebar has Practice, Review, and Library with exact independent badges.
    assert.equal(libraryBadge(), '146');
    await waitFor(() => practiceBadge() === '144' && reviewBadge() === '1');
    assert.equal($('card-num-front').textContent, '1 / 144');
    assert.equal($('btn-fc-fav'), null);
    assert.equal($('btn-mode-learning'), null);
    assert.equal($('btn-mode-review'), null);
    assert.equal($('btn-bottom-fav'), null);
    assert.equal($('recall-answer-input').tagName, 'TEXTAREA');
    assert.equal($('recall-answer-input').rows, 2);

    // Study 2 words first (1 Again, 1 Hard), then set limit to 10 via Escape (no blur).
    const firstId = pendingIds(flash.getSessionState())[0];
    await pass(0); // Again -> cycles to end, does NOT consume slot
    const secondId = pendingIds(flash.getSessionState())[0];
    await pass(1); // Hard -> cycles to end, does NOT consume slot
    await waitFor(() => practiceBadge() === '144');

    $('btn-settings').click();
    $('setting-daily-new-limit').focus();
    $('setting-daily-new-limit').value = '10';
    $('setting-daily-new-limit').dispatchEvent(new window.Event('input', { bubbles: true }));
    $('modal-settings').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await waitFor(() => pendingIds(flash.getSessionState()).length === 10 && practiceBadge() === '10');
    assert.equal(loadSettings(user).dailyNewLimit, 10);
    assert.equal($('card-num-front').textContent, '1 / 10');
    assert.equal(libraryBadge(), '146');

    // Grading 2 more words as Again/Hard keeps the remaining count at 10 and cycles them back inside the 10-word cap.
    const wA = pendingIds(flash.getSessionState())[0];
    await pass(0);
    const wB = pendingIds(flash.getSessionState())[0];
    await pass(1);
    assert.equal(pendingIds(flash.getSessionState()).length, 10);
    assert.ok(pendingIds(flash.getSessionState()).includes(wA));
    assert.ok(pendingIds(flash.getSessionState()).includes(wB));
    assert.equal(practiceBadge(), '10');
    assert.equal($('card-num-front').textContent, '1 / 10');

    // Grading 3 words as Good/Easy removes them from Practice -> count drops 10 -> 7!
    await pass(2); // Good
    await pass(3); // Easy
    await pass(2); // Good
    await waitFor(() => practiceBadge() === '7');
    assert.equal(pendingIds(flash.getSessionState()).length, 7);
    assert.equal($('card-num-front').textContent, '4 / 10');
    const ledger = await storage.idbGet('metadata', flash.getSessionState().ledgerKey);
    assert.equal(ledger.dailyNewIds.length, 3);
    assert.ok(!ledger.dailyNewIds.includes(firstId) && !ledger.dailyNewIds.includes(secondId));

    // Raising limit to 15 immediately expands Practice from 7 -> 12 remaining.
    $('btn-settings').click();
    $('setting-daily-new-limit').focus();
    $('setting-daily-new-limit').value = '15';
    $('setting-daily-new-limit').dispatchEvent(new window.Event('input', { bubbles: true }));
    $('setting-daily-new-limit').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await waitFor(() => practiceBadge() === '12' && pendingIds(flash.getSessionState()).length === 12);
    $('btn-close-settings').click();

    // Clearing limit immediately shows ALL remaining unmastered words (144 - 3 = 141).
    change('setting-daily-new-limit', '');
    await waitFor(() => practiceBadge() === '141' && pendingIds(flash.getSessionState()).length === 141);

    // Adding a brand-new word immediately increases Practice count (141 -> 142) and Library (146 -> 147).
    await storage.mutateWords([{ username: user, id: 'p_new', patch: { word: 'brandnew', meaning: 'mới tinh', topic: 'Main' } }]);
    await context.refreshVocabulary(user);
    await waitFor(() => practiceBadge() === '142' && libraryBadge() === '147');

    // Separate Review navigation from sidebar uses dailyReviewLimit=1 independently of Practice.
    $('btn-open-drawer').click();
    $('nav-review').click();
    await waitFor(() => context.reviewMode === 'review' &&
      $('nav-review').getAttribute('aria-current') === 'page' &&
      flash.getSessionState()?.cardQueue.every(item => item.wordId.startsWith('due_')));
    assert.equal(pendingIds(flash.getSessionState()).length, 1);
    assert.equal(reviewBadge(), '1');
    await pass(2);
    await waitFor(() => reviewBadge() === '0');
    assert.equal($('empty-state-title').textContent, 'Practice complete');
    assert.equal($('btn-session-continue').hidden, false);

    // Clearing review limit immediately reveals the 2 remaining due review cards (due_2 + promoted Easy word).
    change('setting-daily-review-limit', '');
    await waitFor(() => reviewBadge() === '2' && pendingIds(flash.getSessionState()).length === 2);
  } finally {
    flash.resetForUser();
    context.clearActivityTimers();
    window.close();
  }
});
