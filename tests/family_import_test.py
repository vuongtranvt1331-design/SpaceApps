"""Exercise the read-only attendance importer with disposable synthetic sheets."""

import json
import runpy
import subprocess
import sys
import tempfile
import unittest
from datetime import date, datetime, time
from pathlib import Path

import openpyxl


TOOL = Path(__file__).resolve().parents[1] / 'tools' / 'family-import.py'
importer = runpy.run_path(str(TOOL))
read_book = importer['read_book']
HEADERS = (
    'Ngày học', 'Buổi lớp', 'Ca', 'Giờ học', 'Trạng thái', 'Điểm danh',
    'BTVN cũ', 'Nội dung buổi học', 'Block 1', 'Block 2', 'Block 3',
    'Từ mới', 'Nhận xét và lý do', 'Bài tập giao về nhà', 'Hạn nộp',
    'Kết quả bài cũ', 'Nguồn đối chiếu', 'Ghi chú và tài liệu'
)


class FamilyImportTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.source = self.root / 'sample.xlsx'
        self.book = openpyxl.Workbook()
        self.addCleanup(self.book.close)
        self.book.active.title = 'Tổng hợp'
        self.book.active['B6'] = 'STAFF-ONLY-SUMMARY'
        self.tab = self.add_learner('Học viên mẫu A')

    def add_learner(self, name):
        sheet = self.book.create_sheet()
        sheet['B3'], sheet['F3'] = name, '36B, A2'
        sheet['I3'], sheet['N3'] = 'STAFF-ONLY-PROFILE', 'STAFF-ONLY-LINK'
        for col, label in enumerate(HEADERS, 2):
            sheet.cell(5, col, label)
        return sheet

    def lesson(self, row, *, tab=None, **fields):
        values = {'B': date(2026, 12, 3), 'D': 1, 'F': 'Đã dạy', 'G': 'Đúng giờ'}
        for column, value in {**values, **fields}.items():
            (tab or self.tab)[column + str(row)] = value

    def read(self):
        self.book.save(self.source)
        return read_book(self.source)

    def run_import(self, target, *args, ok=True):
        self.book.save(self.source)
        result = subprocess.run(
            [sys.executable, '-B', '-X', 'utf8', str(TOOL), self.source, target, *args],
            capture_output=True, text=True, encoding='utf8', check=False)
        self.assertEqual(result.returncode == 0, ok, result.stderr)
        return result

    def test_two_slots_keep_old_and_new_work_separate_without_inventing_marks(self):
        self.lesson(6, C=3, E=time(9, 15), H='Thiếu', I='Unit 4 · Listening',
                    J='Nghe 8/10', L='Sửa lỗi', M='12/15 từ', N='Luyện tiếp',
                    O='Làm bài 2', P=datetime(2026, 12, 9, 19, 30), Q='Đúng 7/10')
        self.lesson(7, B='03/12/2026', D=2, E='16:00', G='Có mặt', H='Chưa nộp')
        reports, issues = self.read()
        self.assertEqual(issues, [])
        self.assertEqual(len(reports), 1)
        report = reports[0]
        self.assertEqual(report['format'], 'space-family-v1')
        self.assertEqual(report['student']['totalSessions'], 36)
        first, second = report['sessions']
        self.assertNotEqual(first['id'], second['id'])
        self.assertEqual([first['date'], second['date']], ['2026-12-03'] * 2)
        self.assertEqual([first['slot'], second['slot']], ['Ca 1 · 09:15', 'Ca 2 · 16:00'])
        self.assertEqual([first['attendance'], second['attendance']], ['on_time', 'on_time'])
        self.assertEqual(first['unit'], 'Unit 4')
        self.assertEqual(first['previousHomework'], 'Thiếu\nĐúng 7/10')
        self.assertEqual(second['previousHomework'], 'Chưa nộp')
        self.assertEqual(first['homework'], 'Làm bài 2')
        self.assertEqual(first['due'], '09/12/2026 19:30')
        self.assertEqual(first['blocks'], [{'title':'Block 1','detail':'Nghe 8/10'},
                                           {'title':'Block 3','detail':'Sửa lỗi'}])
        self.assertEqual(first['assessments'], [])
        self.assertIsNone(first['focus'])
        self.assertIsNone(second['number'])

    def test_arrival_policy_uses_attendance_and_explicit_lateness_not_late_work(self):
        self.lesson(6, G='Có mặt', N='Con nộp bài muộn.')
        self.lesson(7, D=2, G='Có mặt', N='Học viên vào muộn 5 phút.')
        self.lesson(8, D=3, G='Có mặt', S='Đi muộn 15 phút. STAFF-ONLY')
        self.lesson(9, D=4, G='Có mặt', N='Hôm nay con không đi muộn.')
        reports, issues = self.read()
        self.assertEqual(issues, [])
        self.assertEqual([s['attendance'] for s in reports[0]['sessions']],
                         ['on_time', 'late', 'late', 'on_time'])
        self.assertNotIn('STAFF-ONLY', json.dumps(reports))

    def test_sessions_taught_and_attendance_are_distinct(self):
        cases = [
            ('Đã dạy', 'Đi muộn', 'late', True), ('Đã dạy', 'Muộn giờ', 'late', True),
            ('Đã dạy', 'Vắng', 'absent', True),
            ('Đã dạy', 'Chưa rõ', 'unknown', True), ('Đã dạy', None, 'unknown', True),
            ('Nghỉ', None, 'cancelled', False), ('Nghỉ', 'Có phép', 'excused', False),
            ('Nghỉ', 'Vắng', 'absent', False)]
        for i, (state, attendance, _, _) in enumerate(cases, 1):
            self.lesson(5 + i, D=i, F=state, G=attendance)
        reports, issues = self.read()
        self.assertEqual(issues, [])
        self.assertEqual([(s['attendance'], s['taught']) for s in reports[0]['sessions']],
                         [(a, b) for _, _, a, b in cases])

    def test_prior_attendance_keeps_only_confirmed_records_and_excludes_plans(self):
        self.lesson(6, B=None, C=1.0, F='Trước bàn giao', H='Đủ', N='STAFF-ONLY-PRIOR')
        self.lesson(7, B=None, C=2, F='Trước bàn giao', G='Đi muộn', H='Thiếu')
        self.lesson(8, B=None, C=3, F='Trước bàn giao', G='Có mặt', H='Chưa giao')
        self.lesson(9, B=None, C=4, F='Trước bàn giao', G='Vắng')
        self.lesson(10, B=None, C=5, F='Trước bàn giao', G=None)
        self.lesson(11, C=4.0, F='Đã dạy')
        self.lesson(12, C=5, F='Kế hoạch', I='PLAN-ONLY', M='5/5 từ')
        reports, issues = self.read()
        report, = reports
        self.assertEqual(report['student']['priorSessions'], 3)
        self.assertEqual(report['student']['priorRecords'], [
            {'number': 1, 'attendance': 'on_time', 'homeworkStatus': 'complete'},
            {'number': 2, 'attendance': 'late', 'homeworkStatus': 'missing'},
            {'number': 3, 'attendance': 'on_time', 'homeworkStatus': 'not_assigned'},
        ])
        self.assertEqual([s['number'] for s in report['sessions']], [4])
        self.assertEqual([issue['row'] for issue in issues], [9, 10, 12])
        self.assertNotIn('STAFF-ONLY-PRIOR', json.dumps(report))
        self.assertNotIn('PLAN-ONLY', json.dumps(report))

    def test_duplicate_prior_numbers_fail_within_and_across_handover(self):
        self.lesson(6, B=None, C=1, F='Trước bàn giao')
        self.lesson(7, B=None, C=1, F='Trước bàn giao')
        with self.assertRaisesRegex(ValueError, 'trùng buổi trước bàn giao'):
            self.read()
        self.lesson(7, C=1)
        with self.assertRaisesRegex(ValueError, 'trùng hai giai đoạn'):
            self.read()

    def test_integral_excel_floats_are_valid_lesson_numbers_but_fractions_are_flagged(self):
        # openpyxl can serialize 4.0 as 4. Exercise the float path directly too.
        self.assertEqual(importer['number'](4.0), 4)
        self.assertIsNone(importer['number'](4.5))
        self.lesson(6, C=4.0)
        self.lesson(7, C=4.5, D=2)
        reports, issues = self.read()
        self.assertEqual([s['number'] for s in reports[0]['sessions']], [4, None])
        self.assertEqual([issue['row'] for issue in issues], [7])

    def test_homework_status_comes_only_from_the_explicit_old_homework_column(self):
        cases = [(' HOÀN THÀNH ', 'complete'), ('Đủ', 'complete'), ('Một phần', 'partial'),
                 ('Thiếu', 'missing'), ('Chưa nộp', 'not_submitted'),
                 ('Chưa hoàn thành', 'incomplete'), ('Không giao', 'not_assigned'),
                 ('Chưa giao', 'not_assigned'), ('Xem ghi chú', 'unknown'), (None, 'unknown')]
        for i, (old, _) in enumerate(cases, 1):
            self.lesson(5 + i, D=i, H=old, O='Chưa nộp', Q='Đủ')
        reports, issues = self.read()
        self.assertEqual(issues, [])
        self.assertEqual([s['homeworkStatus'] for s in reports[0]['sessions']],
                         [status for _, status in cases])

    def test_vocabulary_counts_require_explicit_learned_words_and_preserve_zero(self):
        cases = [('Đã học: 16 / 20 từ mới.', (16, 20)), ('0/20 từ', (0, 20)),
                 ('20/20 từ', (20, 20)), ('21/20 từ', (None, None)), ('0/0 từ', (None, None)),
                 ('Nhớ 8/10 từ', (None, None)), ('Giao 12/20 từ', (None, None)),
                 ('15/12', (None, None)), ('8/10', (None, None)), (None, (None, None))]
        for i, (vocab, _) in enumerate(cases, 1):
            self.lesson(5 + i, D=i, M=vocab, N='Đã học 4/5 từ', O='10/15 từ', Q='8/10')
        reports, issues = self.read()
        self.assertEqual(issues, [])
        sessions = reports[0]['sessions']
        self.assertEqual([(s['wordsLearned'], s['wordsAssigned']) for s in sessions],
                         [counts for _, counts in cases])
        self.assertTrue(all(s['assessments'] == [] for s in sessions))

    def test_previous_legacy_draft_receives_only_missing_progress_fields(self):
        self.lesson(6, B=None, C=1, F='Trước bàn giao', H='Đủ')
        self.lesson(7, C=2, H='Thiếu', M='12/15 từ')
        self.lesson(8, C=3, D=2, H='Đủ', M='10/10 từ')
        original = self.root / 'legacy'
        self.run_import(original)
        path = original / 'HV01.draft.json'
        old = json.loads(path.read_text(encoding='utf8'))
        for key in ('priorSessions', 'priorRecords', 'dailyWordGoal'):
            del old['student'][key]
        for key in ('homeworkStatus', 'wordsAssigned', 'wordsLearned'):
            del old['sessions'][0][key]
        old['sessions'][1].update(wordsAssigned=20, wordsLearned=0, homeworkStatus='partial')
        path.write_text(json.dumps(old), encoding='utf8')
        target = self.root / 'updated'
        self.run_import(target, '--previous', original)
        new = json.loads((target / path.name).read_text(encoding='utf8'))
        self.assertEqual(new['student']['priorSessions'], 1)
        self.assertEqual(new['student']['priorRecords'][0]['number'], 1)
        self.assertIsNone(new['student']['dailyWordGoal'])
        self.assertEqual(new['sessions'][0], dict(old['sessions'][0], homeworkStatus='missing',
                                                 wordsAssigned=15, wordsLearned=12))
        self.assertEqual(new['sessions'][1], old['sessions'][1])

    def test_invalid_dates_unconfirmed_states_and_out_of_range_rows_are_flagged(self):
        self.lesson(6, B='2026-12-04')
        self.lesson(7, B=None)
        self.lesson(8, B='31/02/2026')
        self.lesson(9, F='Kế hoạch')
        self.lesson(10, F='Trước bàn giao')
        self.lesson(11, F=None)
        self.lesson(12, N='#REF!')
        self.lesson(205, B='01-12-2026')
        self.lesson(206, B='2026-12-05')
        reports, issues = self.read()
        self.assertEqual([s['date'] for s in reports[0]['sessions']], ['2026-12-01', '2026-12-04'])
        self.assertEqual([r['row'] for r in issues], [7, 8, 9, 10, 11, 12, 206])

    def test_unknown_attendance_and_non_numeric_session_need_review(self):
        self.lesson(6, C='?', G='Chờ xác nhận')
        reports, issues = self.read()
        record, = reports[0]['sessions']
        self.assertIsNone(record['number'])
        self.assertEqual(record['attendance'], 'unknown')
        self.assertEqual([r['row'] for r in issues], [6, 6])

    def test_drafts_exclude_staff_columns_contacts_and_other_students(self):
        other = self.add_learner('Học viên mẫu B')
        self.lesson(6, tab=other, I='Chủ đề riêng B')
        self.lesson(6, R='STAFF-ONLY-R', S='STAFF-ONLY-S', I='Học cùng Học viên mẫu B',
                    J='Học viên mẫu B', K='Học phí nội bộ', N='https://example.invalid/p private@example.invalid')
        reports, issues = self.read()
        self.assertEqual(len(reports), 2)
        self.assertEqual(issues, [])
        self.assertNotIn('STAFF-ONLY', json.dumps(reports))
        text = json.dumps(reports[0], ensure_ascii=False)
        for forbidden in ['Học viên mẫu B', 'Chủ đề riêng B', 'nội bộ', 'example.invalid']:
            self.assertNotIn(forbidden, text)

    def test_ambiguous_slots_duplicate_learners_and_shifted_columns_fail_closed(self):
        self.lesson(6)
        self.lesson(7, B='03/12/2026')
        with self.assertRaisesRegex(ValueError, 'trùng ngày'):
            self.read()
        self.tab['D7'] = 2
        self.add_learner('  HỌC VIÊN MẪU A ')
        with self.assertRaisesRegex(ValueError, 'trùng tên'):
            self.read()
        self.tab['J5'] = 'Cột khác'
        with self.assertRaisesRegex(ValueError, 'B5:S5'):
            self.read()

    def test_previous_draft_keeps_manual_edits_and_appends_only_new_sessions(self):
        self.lesson(6, N='Nhận xét lần đầu')
        original = self.root / 'first'
        self.run_import(original)
        path = original / 'HV01.draft.json'
        old = json.loads(path.read_text(encoding='utf8'))
        session = old['sessions'][0]
        session['comment'] = 'Thầy đã sửa nhận xét'
        session['assessments'] = [{'skill':'reading', 'score':8, 'max':10, 'status':'graded'}]
        old['milestones'] = [{'title':'Đọc bảng', 'status':'supported', 'sessionIds':[session['id']]}]
        path.write_text(json.dumps(old), encoding='utf8')
        self.tab['N6'] = 'Nguồn đã thay đổi'
        self.lesson(7, D=2)
        target = self.root / 'second'
        self.run_import(target, '--previous', original)
        new = json.loads((target / path.name).read_text(encoding='utf8'))
        self.assertEqual(new['student'], old['student'])
        self.assertEqual(new['milestones'], old['milestones'])
        self.assertEqual(len(new['sessions']), 2)
        self.assertEqual(new['sessions'][0], session)
        self.assertEqual(new['sessions'][1]['slot'], 'Ca 2')
        self.assertEqual(json.loads(path.read_text(encoding='utf8')), old)
        self.tab['F3'] = '18B, B1'
        self.run_import(self.root / 'mismatch', '--previous', original, ok=False)
        self.assertFalse((self.root / 'mismatch').exists())

    def test_rejects_checkout_and_existing_output_before_writing(self):
        self.lesson(6)
        folder = self.root / 'worktree'
        (folder / '.git').mkdir(parents=True)
        self.run_import(folder / 'private', ok=False)
        self.assertFalse((folder / 'private').exists())
        self.run_import(self.root, ok=False)
        self.assertEqual(list(self.root.glob('*.json')), [])


if __name__ == '__main__':
    unittest.main()
