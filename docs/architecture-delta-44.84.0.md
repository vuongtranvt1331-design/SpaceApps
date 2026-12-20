# SPACE-APP · 44.84.0 · Màn hình làm bài Test

Màn hình Test dành toàn bộ diện tích dưới thanh điều khiển cho bài làm. Hàng số câu nằm cạnh đồng hồ, có bảng chọn khi đề dài và một nút nộp bài. Reading và Listening có hướng dẫn theo mẫu IELTS cho 19 dạng câu hỏi.

## Khi làm bài

- Trên máy tính, Đổi bài, tiêu đề, tiến độ, bộ ba biểu tượng gạch chân, hoàn tác và xóa nét, dãy số câu, đồng hồ và Nộp bài nằm trên một hàng. Tiêu đề ghép số phần và tên bài, ví dụ **Passage 1 – A route through town**. Với đề nhiều phần, bấm tiêu đề để chọn phần khác.
- Trên điện thoại, dãy số và đồng hồ luôn ở cùng hàng. Hàng còn lại cho phép chuyển giữa Bài đọc và Câu hỏi. Khi tiêu đề quá dài, toàn bộ tiêu đề nằm trong bài đọc.
- Màu nền biểu thị câu đã làm, viền đánh dấu câu đang chọn, chấm vàng chỉ câu đã gắn cờ. Có thể cuộn dãy số hoặc mở bảng tất cả câu hỏi khi chiều ngang không đủ. Chọn Passage hoặc Part để đổi phần. Phím Enter và Tab vẫn chuyển ô trả lời.
- Bài đọc dùng hai cột cuộn độc lập. Ở kích thước 1432 × 593, bài mẫu có 539 px chiều cao sử dụng. Bài nghe giữ thanh phát trên vùng trả lời và tận dụng hai cột cho các nhóm câu hỏi trên màn hình rộng.
- Khi làm bài, cảnh báo lưu lỗi và lỗi âm thanh vẫn hiện. Trang kết quả giữ nguyên thông tin điểm và phản hồi. Cách tính giờ, hạn nộp, quy tắc một lần làm, chấm điểm và đồng bộ giữ nguyên.

## Lời dẫn Reading và Listening

- Cách trình bày dựa trên đề mẫu [IELTS Academic Reading](https://ielts.org/cdn/Sample-tests/ielts-academic-reading-sample-tasks-2023.pdf) và [IELTS Listening](https://ielts.org/cdn/Sample-tests/ielts-listening-sample-tasks-2023.pdf). Test đánh số theo nhóm đang làm, kể cả sau khi tách bài. Học viên trả lời trực tiếp trong các ô của đề.
- `paper-view.js` hiển thị nhiệm vụ của nhóm và nhấn mạnh giới hạn. Ưu tiên lời dẫn cụ thể từ tệp, giữ các điều kiện như ONE WORD OR A NUMBER. Khi thiếu hướng dẫn, dùng dạng câu hỏi, mã và giới hạn có trong tệp. Không đặt số từ mặc định. Phần nhận định phân biệt thông tin bài đọc với quan điểm tác giả.
- [Prompt tạo đề](AI-PROMPT.md) hướng dẫn cách chuyển nội dung từ đề giấy sang ô trả lời và cung cấp ví dụ cho từng dạng. `paper-format.js` phân biệt yêu cầu cho dùng lại mã với mặc định tương thích các tệp cũ. `test-tools.js` tách chỉ số của từ trong hướng dẫn bổ sung để giữ nét gạch chân đã lưu trong câu hỏi.

## Phạm vi

Mã giao diện nằm ở `apps/vocabulary-test/`. `test-tools.js` chỉ bố trí dãy số cuộn ở nơi có `.answer-strip`. Companion vẫn dùng bảng số cũ. Bản nháp Listening lưu vị trí của khung trả lời thay cho tọa độ cuộn của cả trang.

## Kiểm thử

307/307 kiểm thử đạt. Đã kiểm tra bằng Chromium trên 7 kích thước với Reading 4 và 40 câu, Listening 40 câu, cùng bài trắc nghiệm. Đã kiểm tra lưu vị trí, chọn phần, bàn phím, gạch chân, đánh dấu, nộp và xem lại. Bộ kiểm thử hướng dẫn bao gồm cả 19 dạng câu hỏi, các dãy mã rời, giới hạn từ và số, quy tắc dùng lại mã và vị trí nét gạch chân.
