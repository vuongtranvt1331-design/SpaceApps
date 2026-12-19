# SPACE-APP · 44.77.0

Trang chọn SPACE-APP và cả chín ứng dụng hiện cùng logo và năm biểu tượng Wave ngay khi mở. Tài nguyên của từng ứng dụng tải ở phía sau.

## Mở ứng dụng

Các trang nạp giao diện chờ trước các tệp CSS và JavaScript của ứng dụng. Khi mở từ danh sách, Wave duy trì thứ tự và nhịp chuyển động của năm biểu tượng trong lần chuyển trang đó. Trình duyệt có thể tắt chuyển động theo cài đặt của người dùng.

## Khi nào có thể thao tác

Mỗi ứng dụng báo sẵn sàng sau khi khởi tạo dữ liệu cần thiết. Trang chờ các ảnh đầu tiên và tín hiệu của ứng dụng, sau đó trả quyền điều khiển. Dictation Practice đợi danh sách bài nghe. Space Dominators đợi tài nguyên của trò chơi rồi mới chạy phần giới thiệu khi mở từ trang chọn.

Màn hình chờ dùng các tệp đã lưu theo phiên bản của ứng dụng. Tài nguyên lớn của trò chơi vẫn được tải theo nhu cầu. Nếu một ảnh bị lỗi, ứng dụng vẫn có thể mở. Cơ chế dự phòng nhả màn hình sau tám giây khi khởi động gặp sự cố.

## Kiểm tra

263/263 kiểm thử đạt. Chromium hiển thị Wave ở cả 10 trang khi trì hoãn CSS và giữ đúng thứ tự biểu tượng khi mở cả chín ứng dụng từ trang chọn. Đã thử giảm chuyển động, lỗi tải ảnh và mở lại ngoại tuyến với trang chọn, LexicalSpace, Grammar, Companion và Test.
