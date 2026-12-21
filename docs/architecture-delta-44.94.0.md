# SPACE-APP 44.94.0 · Logo 8-bit

Ngày 22/12/2026

## Nhận diện

Năm thẻ đầu của SPACE-APP dùng hình WebP trong suốt 640 × 640 ở `apps/arcade/assets/logo/`. Mỗi thẻ vẫn có tên, mô tả và nhãn mở ứng dụng bằng chữ HTML.

| Ứng dụng | Tệp | Hình ảnh |
| --- | --- | --- |
| LexicalSpace | `lexicalspace.webp` | Viền kính xanh và dấu `>/_`. Tên chỉ nằm ở chú thích của thẻ. |
| Companion | `companion.webp` | Compa hình chữ A trên thước đo góc |
| Test | `vocabulary_test.webp` | Bài kiểm tra A+ và bút chì |
| Tools | `tools.webp` | Hộp dụng cụ lớp học, vòng quay chọn tên, bút chì và chuông |
| Family | `family.webp` | Mái nhà, trái tim và sách mở |

Bốn logo từ Companion đến Family giữ chữ trong hình. Logo game và biểu tượng cài đặt chung của SPACE-APP giữ nguyên. Bản Tools ngoại tuyến nhúng trực tiếp cùng tệp `tools.webp`.

## Khởi động và ngoại tuyến

Ba ảnh nhỏ trong `suite/wave/` dùng cùng thiết kế với LexicalSpace, Companion và Test. Cách chọn hai biểu tượng game còn lại giữ nguyên. LexicalSpace cũng dùng ảnh nhỏ ở thanh tiêu đề và màn hình đăng nhập.

`tools/build-suite.py` đưa năm logo vào `CORE`, bỏ các SVG cũ khỏi danh sách tải trước và đưa dấu vân tay của ảnh vào phiên bản bộ nhớ đệm. Service worker ưu tiên ảnh đã cài của phiên bản hiện tại. Các tệp SVG cũ vẫn truy cập được qua đường dẫn trước đây.

## Kiểm tra

Kiểm tra thẻ ứng dụng trên Chromium ở các chiều rộng 320, 390, 768, 1280 và 1366 px. Sau khi ngắt mạng, kiểm tra lại năm thẻ, ba hình trên màn hình tải, biểu tượng bên trong từng ứng dụng và bản HTML độc lập của Tools.
