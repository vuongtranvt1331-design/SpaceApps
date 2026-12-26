import { memoryStatusFor, normalizeRemoteVocabulary, recallLevelFor, timestamp, wordTopics } from './vocabulary.js';
export const DAY_MS = 86400000;
export function calendarDay(value = Date.now()) {
  const d = new Date(value); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function addCalendarDays(now, days) { const d = new Date(now); d.setDate(d.getDate() + days); return d.toISOString(); }
const hasReviewHistory = word => Number(word.reviewCount) > 0 || timestamp(word.lastReviewedAt) > 0;
const hasPendingMasteredReview = word => recallLevelFor(word) === 4 && word.masteredReviewPending !== false;
export const isNewWord = word => !hasReviewHistory(word) && recallLevelFor(word) === null;
export const isDailyPracticeWord = word => {
  const level = recallLevelFor(word);
  return level === null || level === 1 || level === 2;
};
const isScheduledDue = (word, now) => (hasReviewHistory(word) || isNewWord(word)) && timestamp(word.dueDate ?? word.due) <= now;
export const isDue = (word, now = Date.now()) => !word.deleted &&
  (hasPendingMasteredReview(word) || (recallLevelFor(word) === 3 && !hasReviewHistory(word)) || isScheduledDue(word, now));
// SM-2-inspired intervals advance after scheduled successes on distinct calendar days.
export function scheduleReview(record, grade, now = Date.now(), { earlyReview = false, inDueReview = false } = {}) {
  if (![0, 1, 2, 3].includes(grade)) throw new Error('Invalid recall grade.');
  const word = normalizeRemoteVocabulary(record), today = calendarDay(now);
  const previouslyReviewed = hasReviewHistory(word);
  const preserveSchedule = earlyReview || (hasPendingMasteredReview(word) && timestamp(word.dueDate ?? word.due) > now);
  const canGraduate = !word.successfulDays.includes(today) && (!previouslyReviewed || calendarDay(timestamp(word.dueDate)) <= today);
  const quality = [0, 3, 4, 5][grade];
  const easeFactor = Math.max(1.3, word.easeFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  let repetition = word.repetition, interval = word.interval, successfulDays = [...word.successfulDays], dueDate = word.dueDate;
  if (grade === 0) { repetition = 0; interval = 0; dueDate = new Date(now + 10 * 60000).toISOString(); }
  else if (!preserveSchedule || !previouslyReviewed) {
    if (canGraduate) {
      repetition++; successfulDays.push(today);
      interval = repetition === 1 ? 1 : repetition === 2 ? (grade === 1 ? 3 : 6) : Math.max(1, Math.round(Math.max(1, interval) * (grade === 1 ? 1.2 : easeFactor) * (grade === 3 ? 1.3 : 1)));
    } else interval = Math.max(1, interval);
    dueDate = addCalendarDays(now, interval);
  }
  const goodReviewCount = grade === 0 ? 0 : word.goodReviewCount + Number(grade === 2);
  const promoted = grade === 3 || (grade === 2 && goodReviewCount >= 3);
  const autoMastered = grade !== 0 && (word.autoMastered || promoted);
  const masteryOverride = grade === 0 || promoted ? null : word.masteryOverride;
  const memoryStatus = memoryStatusFor({ masteryOverride, autoMastered });
  const recallLevel = memoryStatus === 'mastered' ? 4 : word.memoryStatus === 'mastered' ? 3 : grade + 1;
  const masteredReviewPending = memoryStatus === 'mastered' && word.memoryStatus !== 'mastered' && !inDueReview;
  return { ...word, repetition, interval, easeFactor, successfulDays, dueDate, lastReviewedAt: now, lastGrade: grade,
    reviewCount: word.reviewCount + 1, lapses: word.lapses + (grade === 0 ? 1 : 0),
    goodReviewCount, autoMastered, masteryOverride, memoryStatus, recallLevel, masteredReviewPending };
}
function withinDailyLimit(words, limit, used, isCounted, preferred, comparePriority) {
  if (limit == null) return words;
  let remaining = Math.max(0, limit - used.size);
  const byId = new Map(words.map(word => [word.id, word]));
  const ordered = [...preferred].map(id => byId.get(id)).filter(Boolean).concat(words.filter(word => !preferred.has(word.id)));
  if (comparePriority) ordered.sort(comparePriority);
  const selected = new Set();
  for (const word of ordered) {
    const { id } = word;
    if (isCounted(word)) selected.add(id);
    else if (remaining > 0) { selected.add(id); remaining--; }
  }
  return words.filter(word => selected.has(word.id));
}

function reviewTier(word) {
  const level = recallLevelFor(word);
  return level === 2 || level === 3 ? level : 4;
}
export function shufflePracticeWords(words) {
  const shuffled = [...words];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function countMenuBudgets(words, { ledger, settings = {}, now = Date.now() } = {}) {
  const active = words.filter(word => !word.deleted);
  const practicePool = active.filter(isDailyPracticeWord).length;
  const reviewPool = active.filter(word => !isNewWord(word) && !isDailyPracticeWord(word) && isDue(word, now)).length;
  const learnedCount = Array.isArray(ledger?.dailyNewIds) ? ledger.dailyNewIds.length : 0;
  const reviewedCount = Array.isArray(ledger?.dailyReviewIds) ? ledger.dailyReviewIds.length : 0;
  const practiceRemaining = settings.dailyNewLimit == null
    ? practicePool
    : Math.min(practicePool, Math.max(0, settings.dailyNewLimit - learnedCount));
  const reviewRemaining = settings.dailyReviewLimit == null
    ? reviewPool
    : Math.min(reviewPool, Math.max(0, settings.dailyReviewLimit - reviewedCount));
  return { practiceRemaining, reviewRemaining, practicePool, reviewPool };
}

export function selectPracticeWords(words, { mode = 'learning', topic = 'ALL', repeat = false, now = Date.now(),
  ledger, settings = {}, preferredIds = [], retryIds = [], randomize = false } = {}) {
  const retries = new Set(retryIds);
  const eligible = words.filter(word => !word.deleted && !retries.has(word.id) &&
    (topic === 'ALL' || wordTopics(word).includes(topic)));
  const reviewed = new Set(Array.isArray(ledger?.dailyReviewIds) ? ledger.dailyReviewIds : []);
  const learned = new Set(Array.isArray(ledger?.dailyNewIds) ? ledger.dailyNewIds : []);
  const preferred = new Set(preferredIds);

  if (mode === 'review') {
    const reviews = eligible.filter(word => !isNewWord(word) &&
      (repeat ? (reviewed.has(word.id) || (isDue(word, now) && !isDailyPracticeWord(word)))
        : (!isDailyPracticeWord(word) && isDue(word, now))))
      .sort((a, b) => timestamp(a.dueDate ?? a.due) - timestamp(b.dueDate ?? b.due) || a.id.localeCompare(b.id));
    let nextRetryAt = Infinity;
    const allowedReviews = repeat
      ? reviews.filter(word => reviewed.has(word.id) || settings.dailyReviewLimit == null || reviewed.size < settings.dailyReviewLimit)
      : reviews;
    const readyReviews = allowedReviews.filter(word => {
      const due = timestamp(word.dueDate ?? word.due);
      if (!repeat || word.lastGrade !== 0 || due <= now) return true;
      nextRetryAt = Math.min(nextRetryAt, due);
      return false;
    });
    const selectedReview = withinDailyLimit(randomize ? shufflePracticeWords(readyReviews) : readyReviews,
      settings.dailyReviewLimit, reviewed, word => reviewed.has(word.id), preferred);
    return {
      review: selectedReview,
      fresh: [],
      ...(Number.isFinite(nextRetryAt) && { nextRetryAt }),
      limited: selectedReview.length < readyReviews.length || allowedReviews.length < reviews.length
    };
  }

  // Practice mode (Way B): eligible pool is unmastered words (new + level 1 + level 2).
  // Words remain eligible and cycle until they reach level 3 (Good) or 4 (Easy).
  const pool = eligible.filter(isDailyPracticeWord);
  const byId = new Map(pool.map(word => [word.id, word]));
  const kept = preferredIds.map(id => byId.get(id)).filter(Boolean);
  const keptSet = new Set(kept.map(word => word.id));
  const rest = pool.filter(word => !keptSet.has(word.id));
  const orderedRest = randomize
    ? shufflePracticeWords(rest)
    : rest.sort((a, b) => (reviewTier(a) - reviewTier(b)) || a.id.localeCompare(b.id));
  const ordered = kept.concat(orderedRest);
  const limit = settings.dailyNewLimit;
  const selected = limit == null ? ordered : ordered.slice(0, Math.max(0, limit - learned.size));
  return { review: [], fresh: selected, limited: selected.length < pool.length };
}
