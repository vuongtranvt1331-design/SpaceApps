import { mountAccess } from './access.js';
import { demoReport } from './demo.js';

const skills = { listening: 'Nghe', speaking: 'Nói', reading: 'Đọc', writing: 'Viết' };
const support = { independent: 'Tự làm', hint: 'Có gợi ý', guided: 'Có hướng dẫn', unknown: 'Chưa rõ mức hỗ trợ' };
const attendance = {
  on_time: 'Đúng giờ', cancelled: 'Nghỉ buổi', present: 'Có mặt', late: 'Đi muộn', absent: 'Vắng', excused: 'Nghỉ có phép',
  makeup: 'Học bù', unknown: 'Chưa có điểm danh'
};
const focus = ['', 'Thường xuyên cần hỗ trợ', 'Đôi lúc cần nhắc', 'Ổn định', 'Chủ động'];
const milestones = {
  independent: 'Đạt độc lập', supported: 'Đạt khi có hỗ trợ',
  learning: 'Đang luyện tập', planned: 'Sắp học'
};
const get = id => document.getElementById(id);
const view = get('view');
const dialog = get('assessmentDetail');
const tabs = [...document.querySelectorAll('#family [data-view]')];
const ns = 'http://www.w3.org/2000/svg';
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const fmt = value => number.format(value);
const join = (...items) => items.filter(Boolean).join(' · ');
const numeric = Number.isFinite;
const shortDate = date => date?.split('-').reverse().slice(0, 2).join('/');
const fullDate = date => date?.split('-').reverse().join('/');
const lessonName = s => numeric(s.number) ? 'Buổi ' + s.number : 'Buổi học';
const stamp = s => join(lessonName(s), fullDate(s.date), s.slot);
let report, sessions, selected, skill, seriesKey, page;

// Only static markup lives in index.html. Every value from the report is plain text.
function el(tag, cls, ...parts) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const part of parts) {
    if (part == null || part === false || part === '') continue;
    if (part instanceof Node) node.append(part);
    else {
      const text = document.createTextNode('');
      text.textContent = String(part);
      node.append(text);
    }
  }
  return node;
}
const div = (cls, ...parts) => el('div', cls, ...parts);
const span = (cls, ...parts) => el('span', cls, ...parts);
const p = (text, cls = '') => el('p', cls, text);
function svg(tag, attrs) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
function icon(key) {
  const node = svg('svg', { class: 'icon', 'aria-hidden': 'true' });
  node.append(svg('use', { href: '#i-' + (key === 'reading' ? 'book' : key) }));
  return node;
}
function button(cls, action, ...parts) {
  const b = el('button', cls, ...parts);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}
function iconButton(name, label, action) {
  const b = button('square ' + name, action, icon(name === 'prev' ? 'next' : name));
  b.title = label;
  b.setAttribute('aria-label', label);
  return b;
}
function card(symbol, title, ...body) {
  return el('section', 'panel panel-' + symbol, el('h2', 'section-title', icon(symbol), title), ...body);
}
function field(title, value) {
  return value && div('field', el('h3', '', title), p(value, 'copy'));
}
function empty(text) {
  return div('empty', icon('book'), p(text));
}
function clearDetail() {
  if (dialog.open) dialog.close();
  dialog.replaceChildren();
}
function byStart(a, b) {
  const date = a.date.localeCompare(b.date);
  if (date) return date;
  const time = slot => slot?.match(/\d{1,2}:\d{2}/)?.[0].padStart(5, '0');
  const first = time(a.slot), second = time(b.slot);
  if (first && second && first !== second) return first.localeCompare(second);
  return (a.number ?? 0) - (b.number ?? 0);
}
function showReport(value) {
  clearDetail();
  view.replaceChildren();
  get('announcement').textContent = '';
  const demo = value == null;
  report = demo ? demoReport() : value;
  sessions = [...report.sessions].sort(byStart);
  selected = sessions.at(-1);
  page = 'lesson';
  skill = Object.keys(skills).find(k => sessions.some(s => s.assessments.some(a => a.skill === k))) || 'listening';
  seriesKey = '';
  get('sampleTag').textContent = demo ? 'Dữ liệu minh họa' : '';
  get('sampleTag').hidden = !demo;
  get('studentName').textContent = report.student.name;
  get('course').textContent = join(report.student.course, report.student.level);
  render();
  window.scrollTo(0, 0);
}
function render() {
  for (const tab of tabs) {
    if (tab.dataset.view === page) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  view.replaceChildren(page === 'lesson' ? lesson() : page === 'progress' ? progress() : roadmap());
  get('announcement').textContent = page === 'lesson' && selected ? stamp(selected)
    : page === 'progress' ? 'Tiến bộ · ' + skills[skill] : page === 'roadmap' ? 'Lộ trình' : 'Chưa có buổi học';
}
function goToSession(s) {
  clearDetail();
  selected = s;
  page = 'lesson';
  render();
  document.querySelector('.switcher').scrollIntoView({ block: 'start' });
  get('sessionPicker')?.focus({ preventScroll: true });
}

function sessionBar(s) {
  const i = sessions.indexOf(s);
  const change = (index, target) => {
    selected = sessions[index];
    render();
    const control = view.querySelector(target);
    (control?.disabled ? get('sessionPicker') : control)?.focus({ preventScroll: true });
  };
  const prev = iconButton('prev', 'Buổi trước', () => change(i - 1, '.prev'));
  const next = iconButton('next', 'Buổi sau', () => change(i + 1, '.next'));
  prev.disabled = i === 0;
  next.disabled = i === sessions.length - 1;
  const select = el('select');
  select.id = 'sessionPicker';
  select.setAttribute('aria-label', 'Chọn buổi học');
  for (let n = sessions.length - 1; n >= 0; n--) {
    const other = sessions[n];
    const option = el('option', '', join(stamp(other), other.topic || other.unit));
    option.value = n;
    option.selected = other === s;
    select.append(option);
  }
  select.addEventListener('change', () => change(Number(select.value), '#sessionPicker'));
  const picker = div('picker', span('', join(lessonName(s), fullDate(s.date))), icon('down'), select);
  const meta = div('attendance', s.slot && span('time', icon('time'), s.slot),
    s.attendance && span('badge ' + s.attendance, attendance[s.attendance]));
  return div('session-bar', div('session-nav', prev, picker, next), meta);
}

function lesson() {
  const s = selected;
  if (!s) return empty('Chưa có báo cáo buổi học nào được công bố.');
  const focusText = join(focus[s.focus], s.focusNote) || 'Chưa ghi nhận';
  const notes = (s.comment || s.focus || s.focusNote || s.next) && card('note', 'Nhận xét của giáo viên',
    s.comment && p(s.comment, 'lead copy'), field('Tập trung', focusText), field('Buổi tới', s.next));
  const results = !!s.assessments.length && card('trend', 'Kết quả trong buổi',
    ...s.assessments.map(a => scoreRow(s, a)), p('Chọn từng kết quả để xem chi tiết.', 'hint'));
  const tasks = (s.previousHomework || s.homework || s.due) && card('tasks', 'Bài tập',
    field('Bài buổi trước', s.previousHomework), field('Bài mới', s.homework),
    s.due && div('deadline', icon('time'), span('copy', 'Hạn nộp · ' + s.due)));
  const blocks = s.blocks.filter(b => b.title || b.detail);
  const content = (blocks.length || s.vocabulary) && card('book', 'Nội dung đã học',
    ...blocks.map((b, i) => div('block', span('index', i + 1),
      div('', b.title && el('h3', '', b.title), b.detail && p(b.detail, 'copy')))),
    field('Từ vựng', s.vocabulary));
  const main = [notes, content].filter(Boolean), side = [results, tasks].filter(Boolean);
  const body = div('lesson-grid', main.length && side.length
    ? div('column left', ...main) : div('column full', ...main, ...side),
    !!(side.length && main.length) && div('column right', ...side));
  return div('lesson', sessionBar(s),
    (s.unit || s.topic) && el('h2', 'topic', s.unit && span('unit', s.unit), s.topic),
    main.length || side.length ? body : !s.unit && !s.topic && empty('Buổi này mới có thông tin về ca học.'));
}

function score(a) {
  if (a.status === 'missing') return a.score === 0 ? '0' : 'Chưa có điểm';
  if (a.status === 'pending') return 'Chờ chấm';
  if (!numeric(a.score)) return a.status === 'practice' ? 'Luyện tập' : 'Chưa có điểm';
  return fmt(a.score) + (a.max > 0 ? '/' + fmt(a.max) : '');
}
function assessmentType(a) {
  if (a.status === 'missing') return a.score === 0 ? 'Quá hạn, chưa làm' : 'Thiếu bài';
  if (a.status === 'pending') return 'Chờ chấm';
  return join(a.status === 'practice' && 'Luyện tập', support[a.support] || support.unknown);
}
function scoreRow(s, a, history = false) {
  const head = history ? (a.label || skills[a.skill]) : skills[a.skill];
  const context = history ? stamp(s) : a.label;
  return button('score-row ' + a.status, () => showDetail(s, a),
    !history && span('skill-icon ' + a.skill, icon(a.skill)),
    span('row-copy', el('strong', '', head), context && span('sub', context),
      a.status !== 'pending' && span('sub condition', assessmentType(a))),
    span('score', score(a)), icon('next'));
}
function showDetail(s, a) {
  const title = el('h2', '', a.label || skills[a.skill]);
  title.id = 'detailTitle';
  const info = [
    field('Nhận xét', a.observation), field('Minh chứng', a.evidence),
    field('Cách sửa', a.correction), field('Kết quả sau đó', a.followUp)
  ].filter(Boolean);
  dialog.replaceChildren(
    div('dialog-bar', span('eyebrow', icon(a.skill), skills[a.skill]), iconButton('close', 'Đóng chi tiết', clearDetail)),
    title, p(stamp(s), 'sub'),
    div('result', el('strong', 'big', score(a)), span('', join(a.level, a.status !== 'pending' && assessmentType(a)))),
    a.status === 'missing' && a.score === 0 ? p('Điểm 0 do quá hạn chưa làm chỉ tính vào bài tập, không tính vào xu hướng năng lực.', 'hint') : '',
    ...info,
    !info.length && a.status === 'graded' ? p('Chưa có nhận xét hoặc minh chứng được công bố.', 'hint') : '',
    page === 'progress' ? button('action', () => goToSession(s), 'Xem buổi học', icon('next')) : ''
  );
  dialog.showModal();
  dialog.scrollTop = 0;
}

// One vote per session, even if that session contains several tasks of the same type.
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
function seriesFor(entries) {
  const groups = new Map();
  for (const { s, a } of entries) {
    if (!wasTaught(s) || ['absent', 'excused'].includes(s.attendance)) continue;
    if (a.status !== 'graded' || a.support !== 'independent' || !a.group?.trim() ||
        !a.level?.trim() || !numeric(a.score) || !numeric(a.max) ||
        a.max <= 0 || a.score < 0 || a.score > a.max) continue;
    const key = JSON.stringify([a.skill, a.group, a.level, a.max]);
    if (!groups.has(key)) groups.set(key, { key, a, bySession: new Map() });
    const group = groups.get(key);
    if (!group.bySession.has(s.id)) group.bySession.set(s.id, { s, items: [] });
    group.bySession.get(s.id).items.push(a);
  }
  return [...groups.values()].map(({ key, a, bySession }) => {
    const points = [...bySession.values()].slice(0, 6).reverse();
    for (const point of points) point.value = mean(point.items.map(item => item.score));
    return { key, a, points };
  }).sort((x, y) => y.points.length - x.points.length);
}

function showPoint({ s, items }) {
  if (items.length === 1) return showDetail(s, items[0]);
  const title = el('h2', '', stamp(s));
  title.id = 'detailTitle';
  dialog.replaceChildren(div('dialog-bar', span('eyebrow', 'Các bài cùng dạng'), iconButton('close', 'Đóng', clearDetail)),
    title, ...items.map(a => scoreRow(s, a)));
  dialog.showModal();
  dialog.scrollTop = 0;
}

function chart({ a, points }) {
  const plot = div('plot');
  const line = svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const coordinates = [];
  const ticks = div('ticks', ...[a.max, a.max / 2, 0].map(v => span('', fmt(v))));
  plot.append(line);
  points.forEach((point, i) => {
    const x = 100 * i / (points.length - 1), y = 100 * (1 - point.value / a.max);
    coordinates.push(x + ',' + y);
    const dot = button('dot', () => showPoint(point), span('value', fmt(point.value)));
    const date = shortDate(point.s.date);
    const label = join(stamp(point.s), fmt(point.value) + '/' + fmt(a.max), 'Xem chi tiết');
    dot.title = label;
    dot.setAttribute('aria-label', label);
    dot.style.left = x + '%';
    dot.style.top = y + '%';
    const axis = span('date', date);
    axis.style.left = x + '%';
    plot.append(dot, axis);
  });
  const path = 'M' + coordinates.join(' L');
  line.append(svg('path', { d: path + ' L100,100 H0 Z', class: 'fill' }),
    svg('path', { d: path, class: 'line', 'vector-effect': 'non-scaling-stroke' }));
  return div('chart', ticks, plot);
}

function trend(groups) {
  const area = card('trend', 'Xu hướng điểm');
  if (!groups.length) {
    area.append(p('Chưa có điểm đủ thông tin để so sánh. Chỉ so các bài đã chấm, tự làm, cùng dạng, mức độ và thang điểm.', 'muted'));
    return area;
  }
  const group = groups.find(g => g.key === seriesKey) || groups[0];
  const { points, a } = group;
  const groupName = item => join(item.label || skills[item.skill], item.level, 'Thang ' + fmt(item.max));
  if (groups.length > 1) {
    const select = el('select', 'series');
    select.setAttribute('aria-label', 'Chọn nhóm bài để so sánh');
    groups.forEach(({ a: item, key, points: list }, index) => {
      const option = el('option', '', (index + 1) + '. ' + join(groupName(item), 'Gần nhất ' + fullDate(list.at(-1).s.date)));
      option.value = key;
      option.selected = key === group.key;
      select.append(option);
    });
    select.addEventListener('change', () => {
      seriesKey = select.value;
      render();
      view.querySelector('.series').focus({ preventScroll: true });
    });
    area.append(select);
  } else area.append(el('h3', 'group-name', groupName(a)));
  const enough = points.length === 6;
  if (enough) {
    const values = points.map(point => point.value);
    const before = mean(values.slice(0, 3)), recent = mean(values.slice(3));
    const delta = Math.round((recent - before) * 100) / 100;
    const text = delta === 0 ? 'Không đổi' : (delta > 0 ? 'Tăng ' : 'Giảm ') + fmt(Math.abs(delta)) + ' điểm';
    area.append(div('means',
      div('', span('sub', '3 ca trước'), el('strong', '', fmt(before) + '/' + fmt(a.max))),
      div('', span('sub', '3 ca gần nhất'), el('strong', '', fmt(recent) + '/' + fmt(a.max))),
      span('badge ' + (delta < 0 ? 'late' : ''), text)));
  } else {
    area.append(p('Có ' + points.length + '/6 ca tự làm cùng điều kiện. Chưa đủ dữ liệu để kết luận xu hướng.', 'notice'));
  }
  if (points.length > 1) area.append(chart(group), p('Chọn một điểm để xem bài làm và nhận xét.', 'hint'));
  const note = 'Chỉ so điểm đã chấm của các bài tự làm cùng dạng, mức độ và thang điểm.' +
    (points.some(point => point.items.length > 1) ? ' Mỗi ca có nhiều bài cùng nhóm được tính bằng điểm trung bình của các bài đó.' : '');
  area.append(p(note, 'hint rule'));
  return area;
}

function progress() {
  const entries = sessions.slice().reverse().flatMap(s => s.assessments.map(a => ({ s, a })));
  const filters = div('skills');
  for (const [key, name] of Object.entries(skills)) {
    const b = button('skill ' + key, () => {
      skill = key;
      seriesKey = '';
      render();
      view.querySelector('.skill[aria-pressed="true"]').focus({ preventScroll: true });
    }, icon(key), name);
    b.setAttribute('aria-pressed', String(key === skill));
    filters.append(b);
  }
  const items = entries.filter(e => e.a.skill === skill);
  if (!items.length) return div('progress', filters, empty(entries.length
    ? 'Chưa có kết quả kỹ năng ' + skills[skill] + ' được công bố.'
    : 'Chưa có điểm theo kỹ năng trong báo cáo này.'));
  const history = card('time', 'Lịch sử · ' + skills[skill],
    ...items.map(({ s, a }) => scoreRow(s, a, true)));
  const withScores = items.some(({ a }) => numeric(a.score) && ['graded', 'practice'].includes(a.status));
  return div('progress', filters, withScores
    ? div('progress-grid', trend(seriesFor(items)), history)
    : div('column full', p('Chưa có điểm đánh giá năng lực cho kỹ năng ' + skills[skill] + '.', 'muted'), history));
}

function milestone(item) {
  const refs = item.sessionIds.map(id => sessions.find(s => s.id === id)).filter(Boolean);
  const links = div('references');
  for (const s of refs) {
    const b = button('jump', () => goToSession(s), join(lessonName(s), shortDate(s.date), s.slot), icon('next'));
    b.title = stamp(s);
    links.append(b);
  }
  return el('li', 'milestone ' + item.status,
    span('marker', icon(item.status === 'independent' ? 'star' : item.status === 'planned' ? 'flag' : 'book')),
    div('mile-content',
      div('mile-meta', span('badge', milestones[item.status]), item.date && span('sub', fullDate(item.date))),
      el('h3', '', item.title), item.detail && p(item.detail, 'copy'), refs.length > 0 && links));
}
const attended = s => ['present', 'on_time', 'late', 'makeup'].includes(s.attendance);
function wasTaught(s) {
  if (s.attendance === 'cancelled') return false;
  return typeof s.taught === 'boolean' ? s.taught : attended(s);
}
function roadmap() {
  const { totalSessions, goal, course, level } = report.student;
  const taught = sessions.filter(wasTaught);
  const count = sessions.filter(attended).length;
  const hasAttendance = sessions.some(s => attended(s) || ['absent', 'excused'].includes(s.attendance));
  const latest = taught.filter(s => s.unit || s.topic).at(-1);
  const total = numeric(totalSessions) && totalSessions > 0;
  const overview = card('map', 'Tiến độ khóa học', field('Khóa học', join(course, level)), field('Mục tiêu', goal));
  if (sessions.length) {
    overview.append(div('tally', el('strong', 'big', String(taught.length)),
      span('', total ? '/ ' + totalSessions + ' buổi đã dạy' : 'buổi đã dạy')));
    if (total) {
      const bar = el('progress');
      bar.max = totalSessions;
      bar.value = taught.length;
      bar.setAttribute('aria-label', 'Số buổi đã dạy');
      overview.append(bar);
      overview.append(p('Số buổi trong báo cáo có thể chưa bao gồm các buổi đã học trước đó.', 'hint'));
    }
    if (latest) overview.append(field('Nội dung gần nhất', join(latest.unit, latest.topic)));
    const summary = join(hasAttendance && 'Có mặt ' + count + ' buổi',
        ...['on_time', 'late', 'makeup', 'excused', 'absent', 'cancelled', 'unknown'].map(key => {
          const n = sessions.filter(s => s.attendance === key).length;
          return n ? attendance[key] + ' ' + n + ' buổi' : '';
        }));
    overview.append(field('Chuyên cần', summary || 'Chưa có điểm danh'),
      p('Dựa trên các ca đã công bố. Số buổi đã dạy và số buổi con có mặt được tính riêng.', 'hint'));
  } else {
    if (total) overview.append(field('Thời lượng', totalSessions + ' buổi'));
    overview.append(p('Chưa có thông tin buổi học.', 'hint'));
  }
  const completed = report.milestones.filter(m => m.status === 'independent');
  const remaining = report.milestones.filter(m => m.status !== 'independent');
  const goals = div('column');
  if (completed.length) goals.append(card('star', 'Thành tựu', el('ul', 'timeline', ...completed.map(milestone))));
  if (remaining.length) goals.append(card('flag', 'Mục tiêu từng chặng', el('ul', 'timeline', ...remaining.map(milestone))));
  if (!report.milestones.length) goals.append(empty('Chưa có mốc học tập nào được công bố.'));
  return div('roadmap', overview, goals);
}

for (const tab of tabs) tab.addEventListener('click', () => {
  page = tab.dataset.view;
  render();
});
get('printReport').addEventListener('click', () => window.print());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) clearDetail();
});
dialog.addEventListener('close', () => { if (!dialog.open) dialog.replaceChildren(); });
mountAccess(document.getElementById('familyAccess'), showReport);
window.SpaceSuite?.ready();
