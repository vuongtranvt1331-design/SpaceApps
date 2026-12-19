# SPACE-APP · 44.81.0

Test gom kết quả theo bộ đề và hồ sơ, tính 0 cho bài chưa làm khi đến hạn, khóa bài đã nộp kể cả khi nhận lại tệp và cho xem đáp án. Thời gian Reading theo số câu, Listening theo audio.

## Mỗi bộ đề có một báo cáo

Nút **Tải kết quả cả bộ** tạo một tệp HTML mở và in ngoại tuyến. Tệp có danh sách tất cả các bài, điểm, ngày giờ, thời gian làm, số lần rời và quay lại, kèm từng câu trả lời và đáp án của các bài đã nộp. Không đính kèm audio và không tiết lộ đáp án của phần đang làm. Tệp đã tải là bản chụp tại thời điểm xuất.

Điểm tạm tính dựa trên số câu đúng trong các bài đã nộp. Khi tới hạn, bài chưa làm tính 0 nhưng không tăng số bài đã nộp. Ví dụ với bốn bài mười câu, làm đúng 24 câu trong ba bài đạt 8/10. Đến hạn, nếu còn thiếu bài cuối thì điểm tổng kết là 6/10 (24/40). Lịch sử cũ giữ mọi lượt, mỗi bài dùng lượt nộp gần nhất để tính điểm. Bài đã bắt đầu tự nộp theo câu trả lời đã lưu khi hết giờ hoặc tới hạn, tùy mốc nào đến trước.

## Đồng hồ và giới hạn lượt

Reading dùng đồng hồ chung cho từng bài, bằng hai phút nhân số câu. Listening đọc thời lượng thực của audio trước khi bật đồng hồ, cộng một phút và làm tròn lên thành phút nguyên. Đề gộp cộng thời lượng trước khi làm tròn, đề tách tính riêng từng bài. Giữ đồng hồ của lượt đang làm từ phiên bản cũ.

Nhập lại đề đã có mở bộ cũ. Ứng dụng đối chiếu hồ sơ, kỹ năng, mã đề và nội dung câu hỏi, bỏ qua tên tệp, định dạng JSON và trường thời lượng. Bài đã nộp cho xem đáp án. Gỡ khỏi danh sách giữ nguyên lịch sử và bản nháp. Để giao một bộ mới cùng nội dung, dùng mã đề mới. Companion vẫn cho ôn lại.

## Lưu trữ

Hồ sơ có tên cần kết nối để kiểm tra lượt mới. Firestore lưu dấu nộp trong `test_receipts_v1` dưới dạng cờ chỉ ghi. Sau khi đồng bộ, cùng hồ sơ trên trình duyệt mới không thể đặt lại cờ để làm lại. Khôi phục bài và xem đáp án cần dùng bộ nhớ trên thiết bị đã làm. Khách và bản HTML độc lập lưu cục bộ. Hồ sơ theo tên chưa xác thực danh tính. Cơ chế này hạn chế làm lại trong ứng dụng, không bảo vệ nội dung gốc của đề do người dùng giữ.

`test_packs_v1` lưu một bản tổng hợp cho từng hồ sơ và bộ đề, liên kết mã lượt với `test_results_v1` và `test_progress_v1`. Trình duyệt không được đọc hoặc xóa các bản ghi này. Bản tổng hợp chứa `scoresAtCutoff` tính trước theo từng hạn với giả định không có thêm câu trả lời. Khi đóng ứng dụng, việc cập nhật các trường tổng kết và tự nộp bản nháp diễn ra khi mở lại Test. Các thay đổi chờ gửi được thử lại khi có mạng.

## Kiểm tra

286/286 kiểm thử đạt. Đã kiểm tra Chromium ở 375 px và 1366 px, bản ngoại tuyến, gỡ rồi nhập lại tệp đổi tên, khôi phục bài đang làm, chấm tự động, khóa lượt đã nộp và tệp báo cáo. Đã thử Firestore với hai trình duyệt cùng hồ sơ, xác nhận không cho bắt đầu lại sau khi đồng bộ và xóa các bản ghi thử.
