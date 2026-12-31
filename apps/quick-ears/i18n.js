// Only translate interface labels. Student text and lesson content stay untouched.
(() => {
  let language = 'en';
  try {
    const saved = localStorage.getItem('lexical_ui_language');
    if (saved === 'vi' || saved === 'zh') language = saved;
  } catch {}
  const messages = {
    'Listening practice': ['Luyện nghe', '听力练习'],
    'Practice history': ['Lịch sử luyện tập', '练习记录'],
    'Settings': ['Cài đặt', '设置'],
    'Back to SPACE-APP': ['Về SPACE-APP', '返回 SPACE-APP'],
    'Back to menu': ['Về menu', '返回菜单'],
    'Student profile:': ['Học viên', '学生'],
    'No practice history recorded yet for this profile.': ['Học viên này chưa có lịch sử luyện tập.', '此学生还没有练习记录。'],
    'Practice attempts': ['Các lượt luyện tập', '练习记录'],
    'Dictation Practice menu': ['Menu luyện nghe', '听写菜单'],
    'Choose a lesson': ['Chọn bài nghe', '选择课程'],
    'Topic': ['Chủ đề', '主题'],
    'IELTS collection': ['Bộ đề IELTS', '雅思题集'],
    'Test': ['Đề thi', '试卷'],
    'Lesson': ['Bài nghe', '课程'],
    'Main menu': ['Menu chính', '主菜单'],
    'Continue': ['Tiếp tục', '继续'],
    'Done': ['Xong', '完成'],
    'Open Lesson': ['Bắt đầu', '开始练习'],
    'Retry': ['Thử lại', '重试'],
    'Listen to the sentence and type what you hear.': ['Nghe và gõ lại câu vừa nghe.', '请听录音并输入听到的句子。'],
    'Listen to the sentence': ['Nghe câu này', '播放本句'],
    'Your answer': ['Câu trả lời', '你的答案'],
    'Press Ctrl on its own to replay': ['Nhấn riêng phím Ctrl để nghe lại', '单按 Ctrl 键重听'],
    'Replay': ['Nghe lại', '重听'],
    'Playback speed': ['Tốc độ nghe', '播放速度'],
    '0.8×': ['0,8×', '0.8×'],
    '0.85×': ['0,85×', '0.85×'],
    '0.9×': ['0,9×', '0.9×'],
    'Check': ['Kiểm tra', '检查'],
    'Next sentence': ['Câu tiếp', '下一句'],
    'View results': ['Xem kết quả', '查看成绩'],
    'Skip': ['Bỏ qua', '跳过'],
    'Pause': ['Tạm dừng', '暂停'],
    'Results': ['Kết quả', '成绩'],
    'Try again': ['Làm lại', '重新练习'],
    'Choose another lesson': ['Chọn bài khác', '选择其他课程'],
    'Lesson volume': ['Âm lượng bài nghe', '录音音量'],
    'Show full answer': ['Hiện toàn bộ đáp án', '显示完整答案'],
    'Original lesson · DailyDictation': ['Bài gốc · DailyDictation', '原课程 · DailyDictation'],
    'English Conversations': ['Hội thoại tiếng Anh', '英语对话'],
    'Short Stories': ['Truyện ngắn', '短篇故事'],
    'Spelling Names': ['Đánh vần tên', '拼写姓名'],
    'Numbers': ['Số đếm', '数字'],
    'IELTS Listening': ['Luyện nghe IELTS', '雅思听力'],
    'TOEFL Listening': ['Luyện nghe TOEFL', '托福听力'],
    'Other IELTS lessons': ['Các bài IELTS khác', '其他雅思课程'],
    'Correct!': ['Chính xác!', '正确！'],
    'Sentence': ['Câu', '第'],
    'Sentences': ['Câu', '句子'],
    'Lesson results': ['Kết quả bài nghe', '练习成绩'],
    'Continue from sentence': ['Tiếp tục từ câu', '继续练习，从第'],
    'Extra word': ['Thừa từ', '多余的词'],
    'Translating…': ['Đang dịch…', '正在翻译…'],
    'Translation temporarily unavailable.': ['Tạm thời chưa có bản dịch.', '翻译暂不可用。'],
    'Loading lesson…': ['Đang tải bài nghe…', '正在加载课程…'],
    'This lesson is unavailable.': ['Bài nghe này hiện không khả dụng.', '此课程暂不可用。'],
    'Couldn’t load the lesson list.': ['Không tải được danh sách bài nghe.', '无法加载课程列表。'],
    'Couldn’t load the lesson. Check your connection or choose another lesson.': ['Không tải được bài nghe. Kiểm tra mạng hoặc chọn bài khác.', '无法加载课程。请检查网络或选择其他课程。'],
    'Audio couldn’t play. Press Replay to try again.': ['Nhấn Nghe lại để phát âm thanh.', '请按“重听”播放录音。'],
    'Audio unavailable. Try Replay or open the original lesson.': ['Không tải được âm thanh. Hãy nhấn Nghe lại hoặc mở bài gốc.', '录音暂不可用。请重听或打开原课程。'],
    'Could not save progress. Check storage or reopen the latest saved run.': ['Không lưu được tiến độ. Kiểm tra bộ nhớ hoặc mở lại lần lưu gần nhất.', '无法保存进度。请检查存储空间或重新打开最近一次练习。'],
    'Start again from sentence 1? The new attempt will replace the progress shown for this lesson.': ['Làm lại từ câu 1? Tiến độ hiển thị sẽ được thay bằng lượt mới.', '从第一句重新开始吗？显示的进度将更新为新一轮练习。'],
    'This lesson has changed and the saved position cannot be restored. Start again from sentence 1?': ['Bài nghe đã thay đổi nên không khôi phục được vị trí cũ. Làm lại từ câu 1?', '课程已更改，无法恢复进度。要从第一句重新开始吗？'],
    'Saved progress kept.': ['Đã giữ nguyên tiến độ cũ.', '已保留原有进度。'],
    'Open in the local app': ['Mở trên máy', '在本地应用中打开'],
    'current': ['đang dùng', '当前'],
    'In progress': ['Đang làm', '进行中'],
    'Completed': ['Hoàn thành', '已完成'],
    'Not started': ['Chưa làm', '未开始'],
    'Recent': ['Gần đây', '最近'],
    'Within 3 tries': ['Đúng trong 3 lần', '三次内答对'],
    'After 3 tries': ['Đúng sau 3 lần', '三次后答对'],
    'Counted correct': ['Được tính đúng', '计为正确'],
    'Needed practice': ['Cần luyện thêm', '需多练习'],
    'First-try': ['Đúng lần đầu', '首次答对'],
    'Replayed or corrected': ['Nghe lại hoặc sửa', '重听或改正'],
    'Skipped': ['Đã bỏ qua', '已跳过'],
    'Remaining': ['Còn lại', '剩余'],
    'Progress': ['Tiến độ', '进度']
  };
  const t = source => language === 'en' ? source : messages[source]?.[language === 'vi' ? 0 : 1] ?? source;
  window.DictationUI = { t, language };
  document.documentElement.lang = language === 'zh' ? 'zh-Hans' : language;
  document.title = 'Dictation Practice | ' + t('Listening practice');
  const root = document.querySelector('main');
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    const key = node.data.trim();
    if (key) node.data = node.data.replace(key, t(key));
  }
  for (const el of root.querySelectorAll('[aria-label],[title]')) {
    for (const key of ['aria-label','title']) if (el.hasAttribute(key)) el.setAttribute(key,t(el.getAttribute(key)));
  }
})();
