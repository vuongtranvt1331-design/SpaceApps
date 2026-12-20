"""Convert one local attendance export to private, separate, unapproved drafts.

Requires Python 3.10+ and openpyxl. No cloud calls. Never writes inside a Git
checkout. Only the public report fields are transferred; human review is still
required for every class and any learner references in free text.
"""
import argparse
import json
import re
import unicodedata
from collections import Counter
from datetime import date, datetime, time
from pathlib import Path
from uuid import uuid4

import openpyxl


HEADERS = (
    'Ngày học', 'Buổi lớp', 'Ca', 'Giờ học', 'Trạng thái', 'Điểm danh',
    'BTVN cũ', 'Nội dung buổi học', 'Block 1', 'Block 2', 'Block 3',
    'Từ mới', 'Nhận xét và lý do', 'Bài tập giao về nhà', 'Hạn nộp',
    'Kết quả bài cũ', 'Nguồn đối chiếu', 'Ghi chú và tài liệu'
)
ATTENDANCE = {'Đúng giờ':'on_time', 'Có mặt':'on_time', 'Đi muộn':'late', 'Muộn giờ':'late',
              'Vắng':'absent', 'Có phép':'excused', 'Chưa rõ':'unknown', '':'unknown'}
PUBLIC_TEXT = ('topic', 'vocabulary', 'comment', 'homework', 'due', 'previousHomework')
HOMEWORK = {
    'đủ':'complete', 'hoàn thành':'complete', 'thiếu':'missing',
    'chưa nộp':'not_submitted', 'chưa hoàn thành':'incomplete',
    'một phần':'partial', 'không giao':'not_assigned', 'chưa giao':'not_assigned'
}


def clean(value):
    if value is None:
        return ''
    if isinstance(value, datetime):
        return value.strftime('%d/%m/%Y %H:%M' if value.time() != time.min else '%d/%m/%Y')
    if isinstance(value, time):
        return value.strftime('%H:%M')
    if isinstance(value, date):
        return value.strftime('%d/%m/%Y')
    return unicodedata.normalize('NFC', str(value)).strip()


def day(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    for fmt in ('%Y-%m-%d','%d/%m/%Y','%d-%m-%Y'):
        try:
            return datetime.strptime(clean(value), fmt).date()
        except ValueError:
            pass
    return None


def number(value):
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    s = clean(value)
    return int(s) if s.isdecimal() and 0 < int(s) <= 10000 else None


def safe_text(value):
    # Drop links, contact details and obvious staff-only material even in free text.
    s = clean(value)
    if re.search(r'(?i)(?:học phí|lương|chấm công|mật khẩu|thù lao|nội bộ|rate giáo viên)', s):
        return ''
    return re.sub(r'(?i)https?://\S+|www\.\S+|\S+@\S+\.\S+|(?<!\d)(?:\+84|0)(?:[ .-]?\d){9,10}(?!\d)',
                  '[đã ẩn]', s)


def arrival(row):
    raw=clean(row[5])
    if raw=='Có mặt':
        # Use direct arrival observations, never a late homework submission,
        # a speculative reminder, or the class schedule. Keep staff notes local.
        pattern=(r'(?i)(?:^|[.!?\n;])\s*(?:(?:hôm nay|buổi này)[, ]+)?'
                 r'(?:(?:học viên|học sinh|con|em|bạn)\s+)?'
                 r'(?:đi(?: học)?|vào(?: lớp)?|đến(?: lớp)?|tới(?: lớp)?)\s+(?:muộn|trễ)(?=$|[\s,.!;:])')
        if any(re.search(pattern,clean(row[i])) for i in (12,17) if i<len(row)):
            return 'late'
    return ATTENDANCE.get(raw,'unknown')


def make_session(row, when):
    (_, seq, shift, start, status, present, old, topic, first, second, third, vocab,
     feedback, homework, due, result) = row[:16]
    taught = clean(status) == 'Đã dạy'
    attendance = arrival(row)
    if not taught and not clean(present) in ('Vắng','Có phép'):
        attendance = 'cancelled'
    topic = safe_text(topic)
    unit = re.search(r'(?i)\bUnit\s*[0-9]{1,3}[a-z]?\b', topic)
    when_slot = ' · '.join(s for s in [
        ('Ca '+clean(shift)) if number(shift) else safe_text(shift),
        safe_text(start)] if s)
    blocks = [{'title':'Block '+str(i), 'detail':safe_text(value)}
              for i, value in enumerate((first,second,third), 1) if safe_text(value)]
    previous = '\n'.join(t for t in (safe_text(old),safe_text(result)) if t)
    # Only explicit counts for learned words in column M. Test scores, dates,
    # vocabulary recall and assignment prose do not measure learning progress.
    words = re.fullmatch(r'(?i)(?:đã học\s*:?\s*)?(\d{1,5})\s*/\s*(\d{1,5})\s*từ(?: mới)?[.!]?',clean(vocab))
    learned,assigned = (map(int,words.groups()) if words and
                        0 <= int(words[1]) <= int(words[2]) <= 10000 and int(words[2]) else (None,None))
    return dict(id='s-'+uuid4().hex,date=when.isoformat(),slot=when_slot,
                number=number(seq),attendance=attendance,taught=taught,
                topic=topic,unit=unit.group(0) if unit else '',blocks=blocks,
                comment=safe_text(feedback),vocabulary=safe_text(vocab),
                previousHomework=previous,homework=safe_text(homework),due=safe_text(due),
                homeworkStatus=HOMEWORK.get(clean(old).casefold(),'unknown'),
                wordsLearned=learned,wordsAssigned=assigned,
                next='',focus=None,focusNote='',assessments=[])


def read_book(path):
    book = openpyxl.load_workbook(path,read_only=True,data_only=True,keep_links=False)
    try:
        students, issues, seen = [], [], set()
        for sheet in book.worksheets:
            if clean(sheet.title).casefold() == 'tổng hợp':
                continue
            rows = sheet.iter_rows(min_row=3,min_col=2,max_col=19,values_only=True)
            profile = next(rows,())
            next(rows,None)
            if tuple(map(clean,next(rows,()))) != HEADERS:
                raise ValueError('Có tab khác mẫu B5:S5. Cần đối chiếu tiêu đề trước khi nhập.')
            name = clean(profile[0])
            if not name or name.casefold() in seen:
                raise ValueError('Thiếu hoặc trùng tên ở B3. Cần đối chiếu từng học viên.')
            seen.add(name.casefold())
            course = safe_text(profile[4])
            count = re.match(r'^(\d{1,4})[Bb]\b',course)
            student = dict(id='HV-'+uuid4().hex[:10].upper(),name=name,course=course,
                           level='',goal='',totalSessions=number(count[1]) if count else None,
                           priorSessions=0,priorRecords=[],dailyWordGoal=None)
            records, slots = [], {}
            for index, row in enumerate(rows,6):
                if not any(clean(cell) for cell in row[:16]):
                    continue
                label = lambda msg: issues.append(dict(tab=len(students)+1,row=index,reason=msg))
                if index>205:
                    label('Ngoài phạm vi công thức tổng hợp, cần kiểm tra riêng')
                    continue
                state=clean(row[4])
                if state=='Trước bàn giao':
                    seq=number(row[1])
                    attendance=arrival(row)
                    if seq and attendance in ('present','late','on_time','makeup'):
                        if any(s['number']==seq for s in student['priorRecords']):
                            raise ValueError(f'Tab {len(students)+1}, hàng {index} trùng buổi trước bàn giao.')
                        student['priorRecords'].append(dict(number=seq,attendance=attendance,
                            homeworkStatus=HOMEWORK.get(clean(row[6]).casefold(),'unknown')))
                        student['priorSessions']+=1
                    else:
                        label('Trước bàn giao')
                    continue
                if state not in ('Đã dạy','Nghỉ'):
                    label(state if state in ('Kế hoạch','Trước bàn giao') else 'Chưa xác định trạng thái')
                    continue
                when = day(row[0])
                if not when:
                    label('Thiếu ngày hoặc sai định dạng')
                    continue
                if any(str(c).startswith(('#REF!','#N/A','#DIV/0!','#VALUE!')) for c in row[:16]):
                    label('Lỗi trong ô nguồn')
                    continue
                item = make_session(row,when)
                key=(item['date'],item['slot'])
                if key in slots:
                    raise ValueError(f'Tab {len(students)+1}, hàng {slots[key]} và {index} trùng ngày và ca. Cần kiểm tra nguồn.')
                slots[key]=index
                if clean(row[5]) not in ATTENDANCE:
                    label('Đã nhập ca, cần xác minh điểm danh')
                if clean(row[1]) and item['number'] is None:
                    label('Đã nhập ca, cần xác minh số buổi')
                records.append(item)
            if {s['number'] for s in records if s['taught']} & {s['number'] for s in student['priorRecords']}:
                raise ValueError(f'Tab {len(students)+1} có số buổi trùng hai giai đoạn. Cần đối chiếu trước khi nhập.')
            students.append(dict(format='space-family-v1',student=student,
                                 sessions=sorted(records,key=lambda s:s['date']),milestones=[]))
        if not students:
            raise ValueError('Không có tab học viên.')
        # Do not include another pupil's full name in a recipient’s draft.
        for report in students:
            others=[r['student']['name'] for r in students if r is not report]
            for s in report['sessions']:
                for other in others:
                    for field in PUBLIC_TEXT:
                        s[field]=re.sub(re.escape(other),'[bạn học]',s[field],flags=re.I)
                    for block in s['blocks']:
                        block['detail']=re.sub(re.escape(other),'[bạn học]',block['detail'],flags=re.I)
        return students,issues
    finally:
        book.close()


def reconcile(students,previous):
    # Preserve edits from the last teacher-reviewed draft. Changed source text is
    # never silently substituted for approved wording, even on repeat exports.
    existing={}
    for file in previous.glob('*.draft.json'):
        data=json.loads(file.read_text('utf-8-sig'))
        key=(data['student']['name'],data['student']['course'])
        if key in existing or data.get('format')!='space-family-v1':
            raise ValueError('Nháp cũ bị trùng hoặc không đúng mẫu.')
        existing[key]=data
    if not existing:
        raise ValueError('Không có bản nháp cũ để ghép.')
    updated=[]
    for r in students:
        key=(r['student']['name'],r['student']['course'])
        if key not in existing:
            raise ValueError('Không xác nhận được học viên và khóa tương ứng trong nháp cũ. Cần kiểm tra thủ công.')
        old=existing[key]
        for k in ('priorRecords','priorSessions','dailyWordGoal'):
            old['student'].setdefault(k,r['student'][k])
        by_slot={(s['date'],s['slot']):s for s in r['sessions']}
        for s in old['sessions']:
            imported=by_slot.get((s['date'],s['slot']))
            if imported:
                for k in ('wordsLearned','wordsAssigned','homeworkStatus'):
                    s.setdefault(k,imported[k])
        slots={(s['date'],s['slot']) for s in old['sessions']}
        old['sessions'].extend(s for s in r['sessions'] if (s['date'],s['slot']) not in slots)
        updated.append(old)
    return updated


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--previous',type=Path,help='Chỉ bổ sung ca mới vào bộ nháp cũ đã đối chiếu.')
    args=parser.parse_args()
    target=args.output.resolve()
    if any((q/'.git').exists() for q in (target,*target.parents)):
        parser.error('Hãy chọn một thư mục riêng ngoài kho mã.')
    if target.exists():
        parser.error('Thư mục đích đã tồn tại. Hãy chọn tên mới để giữ bản cũ.')
    try:
        students,issues=read_book(args.source)
        if args.previous:
            students=reconcile(students,args.previous)
    except ValueError as err:
        parser.error(str(err))
    target.mkdir(mode=0o700,parents=True)
    for i,r in enumerate(students,1):
        file=target/f'HV{i:02d}.draft.json'
        file.write_text(json.dumps(r,ensure_ascii=False,indent=2),encoding='utf8')
    (target/'kiem-tra.json').write_text(json.dumps(issues,ensure_ascii=False,indent=2),encoding='utf8')
    print('Hồ sơ',len(students),'· Trước bàn giao',sum(r['student']['priorSessions'] or 0 for r in students),
          '· Ca đã dạy',sum(s['taught'] for r in students for s in r['sessions']),
          '· Ca nghỉ',sum(not s['taught'] for r in students for s in r['sessions']),
          '· Cần đối chiếu',len(issues),dict(Counter(x['reason'] for x in issues)))


if __name__=='__main__':
    main()
