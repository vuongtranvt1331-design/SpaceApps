# SPACE-APP · 44.88.0 · Điểm danh Family

Family hiển thị Đúng giờ và Muộn giờ theo từng buổi, thống kê theo tháng và giữ riêng ca nghỉ.

- Mục Buổi học hiển thị giờ đến theo xác nhận của giáo viên. Khi lọc tháng, các chỉ số chỉ tính những buổi trong tháng đó. Các buổi chưa ghi ngày thuộc nhóm trước bàn giao khi xem tất cả các tháng.
- Mục Tiến bộ vẫn tính chuyên cần theo số buổi tham gia. Mở chi tiết để xem đúng giờ, muộn giờ và các ca thiếu thông tin giờ đến. Lộ trình có số buổi theo từng trạng thái.
- Nguồn ghi “Đi muộn” và “Muộn giờ” đều được hiểu là muộn giờ. Theo quy ước của giáo viên, trạng thái “Có mặt” được tính là “Đúng giờ” trừ khi có ghi chú trực tiếp về việc đi muộn. Bỏ trống điểm danh vẫn là chưa ghi nhận. Buổi nghỉ, bài nộp trễ và giờ trên lịch không tự động được tính là đi muộn. Các tệp đã xuất trước đây cũng áp dụng quy ước này khi mở.
- Giáo viên có thể sửa từng buổi trong công cụ duyệt và xuất lại báo cáo. Các tệp và liên kết của [bản trước](architecture-delta-44.87.0.md) vẫn sử dụng được.

## Kiểm tra

323 kiểm thử Node và 15 kiểm thử Python đạt. Chromium kiểm tra liên kết riêng, các trạng thái giờ đến, bộ lọc tháng, sổ điểm danh và lộ trình trên màn hình máy tính và di động mô phỏng.
