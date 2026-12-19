# SPACE-APP · 44.82.0 · Tools

Thêm Tools ở vị trí thứ tư trên SPACE-APP. Giáo viên có thể mở từng nấc hoặc gọi nhanh, lưu nhiều lớp trên máy và tải lịch sử trả lời. Có bản HTML độc lập.

## Sử dụng trên lớp

1. Mở **Tools** ngay sau Test. Chọn **Lớp mẫu → Thêm lớp**. Nhập tên lớp rồi dán danh sách hoặc nhập tệp văn bản UTF-8. Mỗi dòng là một học sinh. Cũng có thể dùng dấu phẩy hoặc dấu chấm phẩy. Học sinh trùng tên có số riêng.
2. Dùng **Từng nấc** nếu muốn cả lớp theo dõi. Mỗi lượt có một ngôi sao bí mật. Nhấn phím cách hoặc chạm vòng quay để mở một nấc. Ô trống mặc định chuyển sang bạn kế tiếp. **Chuyển lượt** đổi bạn và giữ nguyên số ô đã mở. **Xoay lại** hoặc phím R đặt lại các ô. Trong cài đặt có thể chọn từ 2 đến 10 nấc và tắt tự chuyển.
3. Dùng **Gọi nhanh** để chọn một học sinh từ nhóm đủ điều kiện chỉ sau một lần quay.
4. Chọn **Đã trả lời** để ghi lịch sử, hoặc **Bỏ qua** để giữ bạn đó trong nhóm có thể được gọi. Mặc định mỗi bạn trả lời một lần trong vòng. **Vòng mới** khôi phục cả lớp và giữ lịch sử. Có thể tắt quy tắc không gọi lại trong cài đặt.
5. Mở **Lịch sử** để xem hoặc tải tệp văn bản có thời gian trả lời. Nút bút chì cho phép sửa tên lớp và danh sách. Thay danh sách sẽ đặt lại tiến độ và lịch sử sau khi xác nhận, đổi tên lớp giữ lại dữ liệu.

## Hai bản thử nghiệm và cách chọn tên

Cò Súng Ink dùng sáu nấc và lần lượt chuyển tên. Với thứ tự cố định và tám bạn, lượt đầu chỉ chạm được sáu bạn đầu tiên. Dead Eye Callout có số ô tùy chỉnh, tự chuyển, loại khỏi vòng và nhật ký, nhưng sắp xếp bằng bộ so sánh ngẫu nhiên có thể gây lệch.

Tools giữ nhịp mở từng nấc và khung cảnh miền Tây. Một ngôi sao thay cho hình ảnh và tiếng súng. Khi tự chuyển, thuật toán Fisher–Yates trộn đều nhóm đủ điều kiện trước khi đặt một ô sao ngẫu nhiên độc lập. Nhờ đó mọi bạn có cơ hội ngang nhau trước khi bắt đầu, cả khi sĩ số lớn hơn hoặc nhỏ hơn số ô. Việc tự chỉ định tên, bấm bỏ qua hay chuyển lượt theo ý giáo viên sẽ tác động đến kết quả. Chế độ gọi nhanh chọn trực tiếp từ toàn bộ hàng đợi.

## Kỹ thuật và dữ liệu

- `apps/tools/picker.js` xử lý danh sách và quy tắc chọn. `stage.js` dựng vòng quay bằng Canvas 216 × 216, hỗ trợ giảm chuyển động. `tools.js` quản lý giao diện, hiệu ứng âm thanh và lưu lớp. Logo SVG trong bộ hình của hub, nền WebP trong `apps/tools/assets`.
- Tools lưu trên trình duyệt theo hồ sơ SPACE-APP, với khóa `spacesuite:tools:v1:` ghép tên hồ sơ. Lượt đã chọn được lưu trước khi hoạt ảnh chạy. Tên học sinh chỉ hiện dưới dạng văn bản. Không gửi danh sách lên máy chủ. Hãy tải lịch sử nếu cần giữ bản sao trước khi xóa dữ liệu trình duyệt hay chuyển thiết bị.
- Đóng gói tệp độc lập từ thư mục dự án bằng `node tools/export-tools.mjs ../Tools.html`. Tệp chứa đủ đồ họa, phông chữ và mã chạy ngoại tuyến. Dữ liệu tệp độc lập nằm riêng so với trang web. Một số trình duyệt hạn chế lưu dữ liệu khi mở tệp trực tiếp.
- `tools/build-suite.py` đưa thư mục ứng dụng `apps/tools/` vào bộ nhớ đệm và vẫn loại các tiện ích phát triển tại `tools/`. Các trò chơi và dữ liệu từ vựng duy trì ranh giới hiện có.

## Kiểm thử

296/296 kiểm thử đạt. Đã kiểm tra Chromium tại 11 kích thước, điều hướng từ hub, âm vào và ra, bộ chọn từ khi mở Tools, lần mở đầu tiên ngoại tuyến sau khi cài xong bộ nhớ đệm, danh sách theo lớp, lưu lượt chờ xác nhận, lịch sử, tùy chọn vòng quay và bản HTML độc lập.
