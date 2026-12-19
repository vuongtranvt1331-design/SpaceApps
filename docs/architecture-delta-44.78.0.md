# SPACE-APP · 44.78.0

Test dùng thời lượng theo tệp đề, lưu từng lần nộp trên thiết bị và đếm lượt rời bài, quay lại. Companion vẫn cho chọn thời gian.

## Giáo viên

Trong [công cụ tạo bài nghe](../teacher/listening.html), đặt thời gian từ 1 đến 180 phút cho cả đề. Khi học viên mở HTML hoặc JSON trong Test, đồng hồ lấy thời lượng từ tệp. Với đề trắc nghiệm JSON, đặt trường `durationMinutes` cùng cấp với `questions`. Tệp cũ thiếu thời lượng dùng 30 phút cho Listening và 15 phút cho trắc nghiệm.

## Học viên

Mở lại đúng tệp bằng cùng hồ sơ và trình duyệt để tiếp tục bài chưa nộp. Đồng hồ vẫn chạy khi rời trang. Khi trình duyệt tạm dừng hoặc đóng hẳn, Test kiểm tra lại hạn nộp lúc mở lại. Nếu quá hạn, kết quả lấy mốc hết giờ.

Mỗi lần nộp có một mục trong lịch sử, gồm tên bài, kết quả, ngày giờ nộp, thời gian đã làm, thời lượng đề và lượt rời, quay lại. Làm lại tạo lượt mới. Mở xem bài nghe đã nộp giữ nguyên lịch sử. Lịch sử lưu theo hồ sơ trong trình duyệt, không gửi lên máy chủ. Dữ liệu có thể mất nếu xóa dữ liệu trang hoặc dùng cửa sổ riêng tư.

## Lượt rời bài

Test ghi nhận khi trang bị ẩn, chuyển trang hoặc học viên chọn Đổi bài khi đang làm. Mỗi lần quay lại bài đang làm tính một lượt trở lại. Nhiều sự kiện trùng nhau chỉ tính một lần. Test không biết nội dung ứng dụng khác. Các con số chỉ mang tính tham khảo vì trình duyệt có thể bị đóng đột ngột hoặc dữ liệu trên máy có thể bị thay đổi.

## Kiểm tra

266/266 kiểm thử đạt. Chromium thử xuất đề JSON và HTML, mở lại đúng tệp, khôi phục đáp án, lưu lịch sử, tách hồ sơ, tải kết quả và kiểm tra bố cục 375 px và 1280 px.
