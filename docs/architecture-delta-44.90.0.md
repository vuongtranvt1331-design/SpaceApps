# SPACE-APP 44.90.0 · Luyện nghe và cài đặt

## Luyện nghe

Mở **Dictation Practice → Luyện nghe**, chọn bài và nhấn **Bắt đầu**. Từng câu mới tự phát, con trỏ nằm trong ô trả lời. Dùng **Ctrl** hoặc **Nghe lại** để phát từ đầu. Nếu trình duyệt chặn tự phát, nút này cho phép học viên chủ động phát câu hiện tại.

| Trạng thái | Enter | Các nút còn lại |
| --- | --- | --- |
| Đang nhập hoặc trả lời sai | Kiểm tra, giữ nguyên câu nếu chưa đúng | Nghe lại, Bỏ qua |
| Đã đúng | Sang câu tiếp theo hoặc xem kết quả ở cuối chặng | Nghe lại |
| Đang tạm dừng | Điều khiển mục đang chọn trong hộp thoại | Tiếp tục, Menu chính |

Giữ Enter không chuyển liên tiếp nhiều câu. Khi đang chọn chữ bằng bộ gõ, phím Enter dành cho bộ gõ. Lúc mở lại câu đã trả lời đúng, học viên đọc lại bản dịch và tiếp tục từ đó. Bài làm, lịch sử cũ và quy tắc tính kết quả vẫn dùng dữ liệu trên thiết bị theo từng hồ sơ.

## Cài đặt

- Trong **SPACE-APP → Cài đặt**, hàng cờ đầu chọn tiếng Việt, tiếng Anh hoặc tiếng Trung giản thể cho giao diện SPACE-APP, LexicalSpace và Dictation Practice. Hàng thứ hai chọn thư viện tiếng Anh, tiếng Pháp hoặc tiếng Trung của LexicalSpace cho lần mở tiếp theo. Bài nghe giữ nguyên nội dung tiếng Anh.
- Âm lượng hiệu ứng có một thanh kéo từ 0 đến 100%. Mức 0 tắt tiếng hiệu ứng. Thiết bị chưa đặt mức âm lượng dùng mức 100%. Các mức đã lưu và lựa chọn tắt tiếng trước đây vẫn được tôn trọng.
- Trong Dictation Practice, thanh **Âm lượng bài nghe** điều chỉnh riêng giọng đọc. Học viên có thể tắt âm thanh nút bấm và vẫn nghe rõ bài. Tạm dừng để chỉnh âm lượng khi đang luyện tập.

## Bảo trì

Hai hàng cờ nằm trong `apps/arcade/` và dùng các khóa hiện có `lexical_ui_language`, `lexical_learning_language`. Dictation Practice dùng `i18n.js` cho nhãn giao diện, `practice.js` cho trạng thái câu và `history.js` cho lịch sử. Âm lượng bài nghe lưu trong `quick_ears_settings`. Hiệu ứng dùng `SpaceEffects` và hai khóa tương thích `arcade_sound_volume`, `arcade_sound_muted`. Các bài nghe và âm thanh vẫn tải khi cần.
