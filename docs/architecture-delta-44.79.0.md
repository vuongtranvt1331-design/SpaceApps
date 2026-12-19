# SPACE-APP · 44.79.0

Test nhận đề IELTS Reading và Listening trong một tệp cho mỗi đề. Học viên điền trực tiếp, xem lại từng lần nộp và đồng bộ kết quả của hồ sơ có tên lên Firestore.

## Tạo và giao đề

Đưa [prompt tiếng Việt](AI-PROMPT.md) và ảnh hoặc PDF cho AI có công cụ ghi tệp. Với Listening, gửi cả audio. Yêu cầu AI đối chiếu đáp án và tạo một tệp `.test.json` cho từng đề. Không cần chạy trang soạn bài. Để tự đóng gói và kiểm tra từ thư mục dự án, dùng hai lệnh sau.

```
python tools/pack-test.py source.json practice.test.json
node tools/validate-test.mjs practice.test.json
```

Trình kiểm tra dùng cùng bộ đọc đề và cách chấm với ứng dụng. Nó phát hiện lỗi dữ liệu nhưng không xác định được nội dung bị nhận dạng sai từ hình. Mở thử đề, xem hình và nghe audio trước khi gửi. Tệp tự chấm chứa đáp án nên chỉ thích hợp để luyện tập.

## Làm bài

Học viên mở Test bằng hồ sơ của mình và thả tệp vào. Thời lượng nằm trong đề. Mỗi phần nghe hiển thị cả nhóm câu. Màn hình rộng đặt bài đọc cạnh câu hỏi, điện thoại có nút chuyển giữa hai phần. Học viên nhập một mã mỗi ô ở dạng ghép, dùng Enter hoặc Tab để chuyển ô và bấm số để đánh dấu. Chế độ gạch chân hỗ trợ cả bài đọc và câu hỏi. Các đề trắc nghiệm và tệp nghe cũ tiếp tục hoạt động.

## Kết quả

Mỗi lượt nộp mới của hồ sơ có tên có mã riêng trong Firestore, bộ sưu tập `test_results_v1`. Trang Test hiển thị lịch sử cục bộ và trạng thái gửi. Nếu offline, mở lại Test cùng hồ sơ và trình duyệt khi có mạng. Lượt cũ trước bản này và lượt khách chỉ lưu cục bộ. Xóa dữ liệu trình duyệt có thể làm mất lượt chưa gửi.

Dữ liệu gửi gồm tên hồ sơ, thông tin đề, ngày giờ, giới hạn, thời gian làm, số lần rời và quay lại, điểm, câu trả lời và trạng thái đúng sai. Không gửi nội dung đề, âm thanh, hình hay bảng đáp án. Quy tắc riêng cho phép trình duyệt tạo bản ghi hợp lệ, chặn đọc, sửa và xóa. Chủ dự án xem bằng Firebase Console. Tên hồ sơ chưa được xác thực và kết quả được tính trên thiết bị. Việc rời trang có thể do khóa màn hình hoặc gián đoạn bình thường. Không dùng dữ liệu này làm bằng chứng gian lận.

## Kiểm tra

274/274 kiểm thử đạt. Chromium chạy đề 40 câu trên màn hình 375 và 1366 px, thử gạch chân, lưu nháp, điểm tối đa, làm lại, đồng bộ khi có mạng, nghe đủ bốn phần và chạy độc lập bằng bản HTML. Kiểm tra Firestore bằng bản ghi thử đã dọn sau khi xác minh.
