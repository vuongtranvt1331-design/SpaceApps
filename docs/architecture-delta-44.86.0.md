# SPACE-APP · 44.86.0 · Family

Family nằm sau Tools trong SPACE-APP. Phụ huynh có thể xem từng buổi, mở chi tiết mỗi điểm, theo dõi bốn kỹ năng và các mục tiêu trong khóa học.

## Báo cáo cho phụ huynh

- Mở Family và chọn **Mở báo cáo**. Chọn hoặc thả tệp `.family.json` rồi nhập mã do giáo viên cung cấp. Trang ban đầu hiển thị ví dụ có nhãn minh họa.
- **Buổi học** có điểm danh, nội dung, nhận xét, quan sát về tập trung, bài cũ và bài mới, hạn nộp và kế hoạch tiếp theo. Chọn đầu điểm để xem lỗi, cách sửa, minh chứng và lần kiểm tra lại khi giáo viên có ghi nhận.
- **Tiến bộ** có Nghe, Nói, Đọc và Viết. Chỉ so sánh bài đã chấm, tự làm cùng nhóm, trình độ và thang điểm. Bài thiếu, có gợi ý, ca nghỉ hoặc vắng nằm ngoài biểu đồ. Mỗi ca có một điểm trung bình cho mỗi nhóm. Khi đủ sáu ca, so sánh ba ca gần nhất với ba ca trước đó.
- **Lộ trình** tách số ca đã dạy khỏi số ca con có mặt. Chỉ xác nhận mốc con tự làm được khi có ít nhất hai ca làm minh chứng.
- Ứng dụng xử lý tệp trong trình duyệt. Nếu chọn ghi nhớ, máy lưu tệp đã mã hóa. Cần nhập lại mã để xem sau khi khóa, rời trang hoặc ngừng hoạt động mười phút. Có thể xóa tệp đã ghi nhớ.

## Quy trình riêng của giáo viên

1. Trên máy giáo viên, mở `tools/family-review.html` từ bản sao cục bộ của dự án để tạo hoặc chỉnh sửa bản nháp của một học viên. Công cụ cần `tools/family-review.js` và `apps/family/packet.js`.
2. Để lấy dữ liệu từ bảng điểm danh, cài Python 3.10 trở lên và openpyxl. Chạy `python tools/family-import.py <bang.xlsx> <thu-muc-moi>`. Đặt bảng nguồn và thư mục đích ngoài kho Git. Công cụ chỉ đọc bảng, kiểm tra tiêu đề B5 đến S5, bỏ tab tổng hợp, lấy tên ở B3 và khóa học ở F3. Chỉ nhập các ca đã dạy hoặc nghỉ có ngày hợp lệ từ hàng 6 đến 205. Hai cột cuối dành cho nội bộ được bỏ qua. Xem `kiem-tra.json` để đối chiếu các dòng cần kiểm tra.
3. Mở từng `.draft.json`, xác nhận đúng học viên và đọc lại toàn bộ nội dung tự do. Bổ sung điểm theo kỹ năng, nhận xét, mức hỗ trợ, mốc học tập nếu có căn cứ. Phần nhập không suy đoán điểm hoặc độ tập trung từ lời nhận xét. Giữ các bản nháp chưa mã hóa trong thư mục riêng.
4. Dùng **Xem trước và duyệt**, xác nhận đúng học viên, lưu mã mới và tải tệp đã mã hóa. Chỉ gửi tệp của một học viên cho đúng người nhận và gửi mã qua kênh riêng. Mỗi lần xuất lại cần mã mới. Tệp đã gửi không tự cập nhật hoặc thu hồi.
5. Sau mỗi buổi, cập nhật bản nháp đã lưu rồi xuất lại. Có thể dùng `--previous <thu-muc-nhap-cu>` để bổ sung ca mới cùng học viên và khóa học. Ca đã có cùng ngày và khung giờ giữ nguyên bản nháp cũ. Đối chiếu thủ công nếu tên, khung giờ hoặc nội dung cũ thay đổi.

Dữ liệu minh họa tách biệt với bản được mở khóa. Tên hồ sơ SPACE-APP không cấp quyền đọc báo cáo. Chưa đồng bộ với Google Sheets, Test hay LexicalSpace. Không đưa bảng nguồn, bản nháp, báo cáo riêng, mã hoặc thư mục xuất vào kho mã.

## Kiểm thử

318/318 kiểm thử Node đạt. Kiểm thử nhập liệu Python đạt. Chromium kiểm tra đường vào từ SPACE-APP, ba tab, biểu đồ, trở về Hub, duyệt bản nháp, mở bằng mã, khóa và xóa bản lưu trên máy.

Chạy `node --test tests/*.test.js` và `python -B -X utf8 tests/family_import_test.py`. Sau khi sửa, chạy `python -X utf8 tools/build-suite.py` để cập nhật phiên bản tài nguyên và bộ nhớ đệm.
