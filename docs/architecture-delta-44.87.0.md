# SPACE-APP · 44.87.0 · Family

Family nhận liên kết riêng kèm mã mở, không yêu cầu tài khoản LexicalSpace. Giao diện có sổ điểm danh dọc, trạng thái bài cũ, tỷ lệ học từ và nội dung theo chặng.

## Dành cho gia đình

Mở đúng liên kết thầy cô gửi và nhập mã nhận riêng. Khi xem xong, chọn **Khóa**. Trên thiết bị dùng chung, không lưu mã. Trang Family thông thường vẫn mở dữ liệu minh họa và nhận tệp báo cáo. Màn hình nhập mã từ liên kết không đọc báo cáo khác đã lưu trên máy.

**Buổi học** hiển thị các ca theo chiều dọc từ mới tới cũ. Có thể lọc theo tháng và mở từng buổi. Dòng chưa ghi ngày thuộc nhóm trước bàn giao. Buổi nghỉ hiển thị riêng. Một ngày có thể gồm nhiều ca.

**Tiến bộ** hiển thị tỷ lệ hoàn thành bài cũ, chuyên cần, số lượt từ đã học, bốn kỹ năng và mức tập trung. Chạm vào một kết quả để xem chi tiết. Bài chưa giao và bài chưa rõ trạng thái được loại khỏi mẫu tính tỷ lệ. Từ vựng dùng tổng đã học chia cho tổng được giao của những buổi có đủ hai số. Một từ ôn lại ở các buổi khác nhau có thể được tính nhiều lần. Chỉ so nhịp học của hai tuần liên tiếp khi đủ ghi nhận. Ngưỡng xanh từ 80%, vàng từ 50% tới dưới 80%, đỏ dưới 50%. Khi thiếu căn cứ, Family hiển thị chưa ghi nhận.

**Lộ trình** tách số thứ tự buổi của lớp, số ca đã dạy có ngày, số buổi tham gia được xác nhận và số buổi trước bàn giao. Các chặng dựa trên nội dung của buổi học. Giáo viên có thể thêm mục tiêu và thành tựu đã kiểm chứng. Mở điểm trên biểu đồ để tra cứu nhận xét, cách sửa và minh chứng khi có dữ liệu.

## Cập nhật dữ liệu

1. Giữ bảng điểm danh và thư mục đầu ra ở ngoài kho mã. Dùng Python 3.10 trở lên và openpyxl với lệnh `python tools/family-import.py <bang.xlsx> <thu-muc-moi>`. Chức năng `--previous` chỉ bổ sung ca mới và giữ các sửa tay cũ như mô tả ở [bản trước](architecture-delta-44.86.0.md). Để đối chiếu toàn bộ nguồn đã thay đổi, nhập thành một bộ nháp riêng và kiểm tra trước khi phát hành.
2. Công cụ đọc trạng thái ca ở cột F, chuyên cần ở G, BTVN cũ ở H và kết quả ở Q, bài mới và hạn nộp ở O và P. Buổi trước bàn giao có số buổi và xác nhận tham gia được lưu riêng và cộng đúng một lần. Kế hoạch và dòng thiếu căn cứ nằm trong tệp đối chiếu. Chỉ lấy tỷ lệ từ khi M chứa số đã học và được giao ở dạng rõ ràng như “Đã học 16/20 từ”. Không suy điểm từ nhận xét.
3. Mở `tools/family-review.html` trên máy giáo viên. Kiểm tra danh tính, mọi ghi chú, số buổi và kết quả. Mở **Xem trước và duyệt**, lưu riêng mã và xác nhận. Mỗi lần xuất có một mã mới, một tệp và một đường dẫn riêng. Gửi đường dẫn và mã của đúng học viên qua hai kênh khác nhau. Nếu liên kết bị cắt, gửi tệp `.family.json` tương ứng.
4. Đường dẫn mang bản chụp của một báo cáo đã mã hóa ở phần sau dấu #. Bản này không tạo danh bạ công khai, không truy vấn dữ liệu từ tên hồ sơ SPACE-APP và không cần dịch vụ rút gọn bên ngoài. Cần gửi lại liên kết và mã mới khi nội dung thay đổi. Liên kết cũ vẫn có thể mở với mã cũ. Chưa đồng bộ trực tiếp tài khoản LexicalSpace hoặc Google Sheets.

Không đưa tệp điểm danh, bản nháp, đường dẫn riêng hay mã của học viên vào Git.

## Kiểm tra

322 kiểm thử Node và 14 kiểm thử Python đạt. Chromium kiểm tra ba tab, lọc tháng, liên kết riêng, mã sai, đổi báo cáo, tệp dự phòng, khóa, hiển thị trên máy tính và thiết bị di động mô phỏng.
