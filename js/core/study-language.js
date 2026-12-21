// A page owns one study library for its lifetime, including pending async writes.
// Switching the library in LexicalSpace settings reloads this page.
export const studyLanguageKey = 'lexical_learning_language';
function readStudyLanguage() {
  if (globalThis.document?.documentElement?.dataset.suiteModule !== 'lexical') return 'en';
  try {
    const saved = localStorage.getItem(studyLanguageKey);
    return ['fr', 'zh'].includes(saved) ? saved : 'en';
  } catch { return 'en'; }
}
export const studyLanguage = readStudyLanguage();
export const englishStudy = studyLanguage === 'en';
export const chineseStudy = studyLanguage === 'zh';
export const studyName = { en: 'English', fr: 'French', zh: 'Mandarin Chinese' }[studyLanguage];
export const studyLocale = { en: 'en-GB', fr: 'fr-FR', zh: 'zh-CN' }[studyLanguage];
export const studyStorageKey = key => englishStudy ? key : `lexical:${studyLanguage}:${key}`;
