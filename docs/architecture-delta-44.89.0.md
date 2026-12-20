# SPACE-APP 44.89.0 · Ôn tập kỹ thuật điện

Vào **Companion → Môn học → Kỹ thuật điện**, chọn môn, chọn một hay nhiều phần rồi đặt số câu và thời gian. Hệ thống rút câu ngẫu nhiên, giữ nguyên thứ tự phương án trong tài liệu. Khi tải lại cùng thẻ trong lúc làm bài, người học tiếp tục đúng môn với thời gian còn lại, đáp án, dấu và nét gạch chân đã lưu.

| Môn | Phần | Câu luyện | Tệp trong `apps/vocabulary-test/assets/` |
| --- | ---: | ---: | --- |
| Cung cấp điện | 3 | 62 | `cung-cap-dien.json` |
| Quản lý và lập dự toán công trình điện | 9 | 387 | `quan-ly-du-toan-dien.json` |
| Vận hành hệ thống điện | 3 | 298 | `van-hanh-he-thong-dien.json` |
| Tự động hóa và điều khiển thiết bị điện | 6 | 183 | `tu-dong-hoa-tbd.json` |
| Tổng | 21 | 930 | |

## Phạm vi nội dung

Đáp án dùng để ôn theo đề cương được cung cấp. Chưa thẩm định quy định pháp luật hoặc quy trình vận hành hiện hành. Các phần ôn được sắp xếp theo chủ đề và cấu trúc nguồn. Số câu gốc có thể ngắt quãng.

- Cung cấp điện bỏ câu 30–38 thiếu sơ đồ AB–BC, câu 48 lặp câu 10 và hai công thức ở câu 27–28 cần kiểm tra lại số mũ.
- Quản lý và lập dự toán gộp các bản trùng nhau, giữ câu có đủ dữ kiện, loại các trường hợp có khóa mâu thuẫn và ảnh chụp không có đáp án xác nhận.
- Vận hành bỏ hai câu có đáp án mâu thuẫn, hai câu thiếu đề và năm câu lặp phương án.
- Tự động hóa có hình cho từng lựa chọn ở câu 42–45. Giữ hai câu khác nhau cùng mang số 184 với mã 184a và 184b. Bỏ một câu không có đáp án và ba câu lặp. Bản gốc nhảy từ 70 lên 80.

## Bảo trì

Danh sách ở `apps/companion/index.html` liên kết giá trị `data-bank` với tệp JSON. `apps/vocabulary-test/js/exam.js` chỉ tải bộ đang chọn, giữ tương thích với đề Internet, bộ từ vựng và bài giáo viên giao trong Test. Tài liệu gốc và hội thoại riêng nằm ngoài thư mục ứng dụng.

Mỗi câu có `sourceId` duy nhất, `chapter`, `question`, danh sách `options` A–F và `correctAnswer` hoặc `correctAnswers`. Hình đi kèm dùng `image` và `imageAlt`. Chạy `node --test tests/companion-subjects.test.js tests/vocabulary-test.test.js` để kiểm tra cấu trúc, thao tác làm bài và khả năng tiếp tục phiên. Xem [bản liền trước](architecture-delta-44.88.0.md).
