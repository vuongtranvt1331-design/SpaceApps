# SPACE-APP · 44.76.2 hotfix

Khôi phục nhập bộ từ qua liên kết trong LexicalSpace. Chia sẻ liên kết và mã sáu số từ cùng một bộ từ, xem trước và xác nhận theo tài khoản.

## Cách chia sẻ

Trong Thư viện, chọn một chủ đề rồi chọn Chia sẻ bộ từ → Sao chép liên kết. Mã và liên kết dùng chung thời hạn 72 giờ. Người nhận mở liên kết, chọn tài khoản nếu cần, kiểm tra số từ và chủ đề rồi xác nhận nhập. Có thể hủy trước khi lưu. Từ đã có vẫn giữ lịch ôn.

## Tương thích

Liên kết mới mang mã sáu số cùng mã định danh bộ từ. Nếu mã sáu số được cấp lại, liên kết cũ không thể mở nhầm bộ từ. Các liên kết kiểu cũ chỉ mở được nếu máy chủ còn cho phép đọc bộ từ đó. Nếu thấy thông báo liên kết không hợp lệ hoặc hết hạn, hãy xin liên kết mới.

Nhập bằng liên kết mặc định giữ chủ đề của người gửi. Nhập trực tiếp bằng mã vẫn mặc định dùng keywords. Cả hai đều cho phép chọn chủ đề khác. Không thay đổi quy tắc Firestore hay cấu trúc dữ liệu.

## Kiểm tra

259/259 kiểm thử đạt. Chromium trên máy tính và màn hình 375 px với bộ từ mẫu và Firestore mô phỏng đã kiểm tra đăng nhập, xem trước, xác nhận, hủy, chống nhập trùng, sao chép liên kết và chặn liên kết đã hết hạn.
