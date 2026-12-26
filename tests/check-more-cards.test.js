import test from 'node:test';
Math.random = () => 0.999999;
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(process.env.LEXICALSPACE_TEST_MODULES || import.meta.url);
const { JSDOM } = require('jsdom');
const { IDBFactory, IDBKeyRange } = require('fake-indexeddb');

async function waitFor(condition) {
  for (let i = 0; i < 160; i++) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  assert.fail('Timed out waiting for the refreshed practice queue.');
}

test('Check for more cards reads newly eligible words from IndexedDB in the active sidebar view', async () => {
  const html = await fs.readFile(new URL('../index.html', import.meta.url), 'utf8');
  const { window } = new JSDOM(html, { url: 'http://localhost:8776/', pretendToBeVisual: true });
  const { document, localStorage, sessionStorage } = window;
  Object.assign(globalThis, { window, document, localStorage, sessionStorage, indexedDB: new IDBFactory(), IDBKeyRange });
  Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
  const storage = await import('../js/core/idb-manager.js');
  const { loadSettings, saveSettings } = await import('../js/core/settings.js');
  const { context } = await import('../js/core/context.js');
  const flash = await import('../js/features/flashcard.js');
  const user = 'More cards learner', otherUser = 'Different learner';
  const $ = id => document.getElementById(id);
  const checkMore = $('btn-session-restart');
  const practiceBadge = () => $('badge-review-count').textContent;
  const reviewBadge = () => $('badge-due-review-count').textContent;
  const queue = () => {
    const state = flash.getSessionState();
    return state.cardQueue.slice(state.queueIndex).filter(item => !item.graded).map(item => item.wordId);
  };
  const change = (id, value) => {
    $(id).value = value;
    $(id).dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  const readMore = async () => {
    checkMore.click();
    assert.equal(checkMore.disabled, true);
    await waitFor(() => !checkMore.disabled);
  };
  const passCard = async grade => {
    await flash.revealCard();
    await flash.gradeRecall(grade);
  };
  const word = (id, patch = {}, username = user) => ({ id, username, patch: { word: id, meaning: 'nghĩa', topic: 'A', ...patch } });
  saveSettings(user, { dailyNewLimit: 1, dailyReviewLimit: 1, autoPronounce: false, soundEffects: false });
  await storage.mutateWords([
    word('first-due', { reviewCount: 1, lastGrade: 2, recallLevel: 3, dueDate: new Date(0).toISOString() }),
    word('first-new')
  ]);
  localStorage.setItem('vocab_user', user);
  await import('../js/features/application.js');

  try {
    await waitFor(() => flash.getSessionState() && !context.profileLoading);
    assert.deepEqual(queue(), ['first-new']);
    await waitFor(() => practiceBadge() === '1' && reviewBadge() === '1');
    await passCard(2); // Good -> graduates from Practice
    assert.deepEqual(queue(), []);
    await waitFor(() => practiceBadge() === '0');
    assert.equal(context.sessionCompleted, true);

    // Raise limits and add new words to IndexedDB, then click Check for more cards.
    change('setting-daily-new-limit', '');
    change('setting-daily-review-limit', '');
    assert.equal(loadSettings(user).dailyNewLimit, null);
    assert.equal(loadSettings(user).dailyReviewLimit, null);
    await storage.mutateWords([
      word('second-due', { reviewCount: 1, lastGrade: 3, recallLevel: 4, topic: 'B', dueDate: new Date(0).toISOString() }),
      word('second-new'),
      word('future-review', { reviewCount: 1, lastGrade: 2, recallLevel: 3, dueDate: new Date(Date.now() + 86_400_000).toISOString() }),
      word('another-profile-word', {}, otherUser)
    ]);
    await readMore();
    await waitFor(() => queue().length === 1 && queue()[0] === 'second-new');
    await waitFor(() => practiceBadge() === '1' && reviewBadge() === '2');

    // Switch to Review via sidebar (opening drawer on mobile viewport).
    $('btn-open-drawer').click();
    $('nav-review').click();
    await waitFor(() => context.reviewMode === 'review' && queue().length === 2);
    assert.ok(queue().includes('first-due') && queue().includes('second-due'));

    // Switching back to Practice restores Practice scope.
    $('btn-open-drawer').click();
    $('nav-practice').click();
    await waitFor(() => context.reviewMode === 'learning' && queue()[0] === 'second-new');
    assert.equal($('nav-practice').getAttribute('aria-current'), 'page');

    // Switching profiles cancels stale Check for more cards reads cleanly.
    const refreshVocabulary = context.refreshVocabulary;
    let finishRead;
    const pendingRead = new Promise(resolve => { finishRead = resolve; });
    context.refreshVocabulary = async username => {
      await pendingRead;
      return refreshVocabulary(username);
    };
    try {
      checkMore.click();
      assert.equal(checkMore.disabled, true);
      await context.activateUser(otherUser);
      assert.equal(checkMore.disabled, false);
      finishRead();
      await pendingRead;
      assert.deepEqual(queue(), ['another-profile-word']);
      await waitFor(() => practiceBadge() === '1');
      assert.equal(flash.getSessionState().username, otherUser);
    } finally {
      finishRead();
      context.refreshVocabulary = refreshVocabulary;
    }
  } finally {
    flash.resetForUser();
    context.clearActivityTimers();
    window.close();
  }
});
