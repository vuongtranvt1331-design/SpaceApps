# SPACE-APP · 44.80.0

SPACE-APP mở từ biểu tượng đã cài và cho chọn hồ sơ. Test tách bài đọc độc lập, khóa theo hạn, lưu tiến độ trong khi làm và mở lại đúng vị trí.

## Trang chính

Giữ nguyên danh tính, địa chỉ khởi động và phạm vi PWA. Trang gốc chuyển tới danh sách ứng dụng SPACE-APP. Người dùng mới nhập tên đăng nhập hiện có hoặc chọn chế độ khách. Người đã có hồ sơ trên máy có thể tiếp tục ngay, chọn ảnh hồ sơ để đổi tên đăng nhập hoặc đăng xuất. LexicalSpace vẫn ở vị trí 1 và mở bằng `?app=lexical`. Liên kết có mã bộ từ và `lexical.html` giữ đường vào sổ từ.

## Giao nhiều bài

Dùng [prompt AI](AI-PROMPT.md) để tạo một tệp có `mode` bằng `independent`, mỗi phần là một bài. Đặt `deadline` có ngày, giờ và múi giờ, chẳng hạn `2027-01-02T21:00:00+07:00`. Chọn hạn thực tế khi giao. Trường `durationMinutes` ở gốc là số phút mặc định cho từng bài. Từng phần có thể có số phút và hạn riêng sớm hơn. Trình kiểm tra từ chối xuất bản đề quá hạn.

Reading nhiều phần mặc định tách bài nếu chưa có lượt cũ. Listening nhiều phần mặc định làm chung. Đặt `mode` bằng `combined` để có một lượt thi và một đồng hồ cho cả đề. Tệp cũ không có hạn tiếp tục dùng được. Đề trắc nghiệm và bài nghe cũ cũng nhận hạn nộp ở gốc.

## Tiến độ và nộp bài

Mỗi bài có mã, đồng hồ và điểm riêng. Đồng hồ bắt đầu khi chọn bài. Rời bài không dừng đồng hồ. Hết thời lượng hoặc đến hạn, Test chốt đáp án theo mốc đến trước. Sau hạn chỉ được xem lại lượt đã nộp. Nếu trình duyệt đóng hẳn, việc chốt diễn ra khi mở lại Test và thời điểm kết thúc được giới hạn về đúng mốc. Giờ thiết bị và thông tin trong tệp có thể bị thay đổi nên không dùng tính năng này làm bằng chứng chống gian lận.

Trên cùng thiết bị, trình duyệt và hồ sơ, mở lại Test sẽ khôi phục bài đang làm, câu hiện tại, đáp án, gạch chân, vị trí cuộn và mốc nghe. Nút Danh sách bài cho phép chủ động chuyển bài. Tệp và dữ liệu hiển thị được giữ cục bộ trong kho riêng của Test. Nếu bộ nhớ trình duyệt bị giới hạn, giữ tệp để mở lại. Không xóa dữ liệu trang khi còn lượt chưa đồng bộ.

Với hồ sơ có tên, Firestore lưu tiến độ trong `test_progress_v1` theo mã lượt. Ứng dụng gộp các thay đổi nhanh trong khoảng 650 ms và gửi ngay khi rời hoặc nộp bài. Có thể theo dõi điểm tạm, số câu đang làm, đáp án, hạn và số lượt rời, trở lại. Kết quả cuối ở `test_results_v1` có cùng mã. Bản ghi đã nộp không cho sửa. Trình duyệt học viên không thể đọc cơ sở dữ liệu kết quả. Lượt khách chỉ lưu trên thiết bị. Việc khôi phục cần cùng bộ nhớ trình duyệt vì hồ sơ hiện được chọn theo tên, chưa hỗ trợ xác thực để lấy lại đáp án trên máy khác.

## Kiểm tra

279/279 kiểm thử đạt. Đã kiểm tra đường dẫn cài đặt khi ngoại tuyến, đăng nhập, chuyển hồ sơ, bộ bốn bài trên Chromium 375 px và 1366 px, quay lại đúng câu và mốc nghe, khóa khi hết hạn và đối chiếu Firestore bằng dữ liệu thử đã xóa.
