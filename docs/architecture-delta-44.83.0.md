# SPACE-APP · 44.83.0 · Tools

Tools có thêm chế độ Cò súng nhìn chính diện, Đua ngựa 1.000 m, logo pixel art mới và âm thanh ngoại tuyến. Cả bốn chế độ dùng chung danh sách và lịch sử của từng lớp.

## Dùng trên lớp

Mở **Tools** ngay sau Test, chọn **Lớp mẫu → Thêm lớp** rồi dán danh sách, mỗi bạn một dòng. Có thể nhập tệp văn bản UTF-8. Các lớp đã tạo từ phiên bản trước vẫn dùng được.

- **Cò súng** mở ổ sang trái để nạp, xoay rồi đóng lại. Dùng **Nạp lại** hoặc phím R để đặt lại các nấc. Nhấn **Bóp cò** hoặc phím cách để đi một nấc. Tiếng tách báo chuyển lượt nếu đang bật chuyển tự động. Khi có hiệu lệnh, mời học sinh trên bảng tên trả lời.
- **Đua ngựa** bốc thăm tối đa 10 bạn từ nhóm còn lượt. Cài đặt cho phép chọn số làn, thời gian 6, 13 hoặc 20 giây và hiệu ứng. Chọn **Xuất phát**, mời bạn về nhất trả lời rồi mở bảng xếp hạng nếu cần xem thời gian từng làn. Thòng lọng và bẫy ngã chỉ thay đổi chuyển động. Nút **Về đích** rút ngắn thời gian chờ.
- **Vòng sao** giữ cách mở từng nấc của bản trước. **Gọi nhanh** chọn một bạn từ toàn bộ nhóm còn lượt.

Chọn **Đã trả lời** để ghi lịch sử, hoặc **Bỏ qua** để giữ bạn đó trong nhóm còn lượt. **Vòng mới** giữ lịch sử. Hãy tải tệp lịch sử trước khi chuyển thiết bị hoặc xóa dữ liệu trình duyệt.

## Hoạt ảnh và dữ liệu

- `apps/tools/picker.js` điều phối việc chọn học sinh. Với n bạn còn lượt và k làn, sau khi trộn đều mỗi bạn có xác suất k/n được vào lượt đua và 1/k về nhất khi đã vào lượt. Giáo viên có thể trộn lại danh sách trước khi đua.
- `tools.js` lưu kết quả trước hoạt ảnh theo từng hồ sơ trình duyệt. `race.js` trả cả thứ hạng và thời gian ngay khi khởi động, cho phép phục hồi kết quả khi tải lại. Danh sách học sinh lưu trên thiết bị.
- `revolver.js` vẽ riêng bàn tay, ổ quay, nòng, cò và hiệu ứng trên Canvas. `effects.js` phát từng đoạn từ `assets/western.wav` theo nhịp của hoạt ảnh và tôn trọng âm lượng SPACE-APP. Xem [nguồn bản thu](../apps/tools/assets/credits.md).
- `tools/build-suite.py` đưa mã, logo WebP và âm thanh vào bộ nhớ đệm. Chạy `node tools/export-tools.mjs ../Tools-Western.html` để tạo bản độc lập gồm cả phông chữ, hình ảnh và âm thanh. Dữ liệu bản này tách riêng khỏi trang web. Khả năng lưu khi mở tệp trực tiếp tùy trình duyệt.

## Kiểm thử

299/299 kiểm thử đạt. Đã kiểm tra bản HTML ngoại tuyến ở 13 kích thước, điều hướng qua SPACE-APP, bộ nhớ đệm, âm lượng, giảm chuyển động, thao tác bốn chế độ với lớp 15 bạn, lưu thứ hạng khi tải lại và phục hồi kết quả trên di động.
