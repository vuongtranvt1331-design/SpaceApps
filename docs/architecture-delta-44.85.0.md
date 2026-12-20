# SPACE-APP · 44.85.0 · Tools · Đua ngựa

Ngựa có nhịp tăng giảm tốc riêng. Bẫy ngã làm ngựa dừng hẳn và chỉ lan sang ngựa chạy sát ở làn liền kề. Thòng lọng khóa ngựa dẫn đầu lúc ném và ghìm gần đứng yên.

## Trong cuộc đua

- Từng ngựa được tạo một nhịp chạy ngẫu nhiên lúc xuất phát. Vận tốc chuyển dần giữa các chặng. Khung nhìn mở rộng khi đoàn đua bị kéo giãn để giữ ngựa cuối cùng trong hình.
- Vòng dây bám theo chuyển động của dây cương. Ngựa bị bắt đứng ghìm chân, đồng hồ chuyển động của nó chạy ở 1,2% tốc độ thường trong thời gian siết. Con vượt lên sau khi ném không bị đổi thành mục tiêu.
- Bẫy ngã chọn một ngựa và chỉ ảnh hưởng đến các ngựa ở làn liền kề có thân còn chồng lên nhau theo chiều chạy tại thời điểm ngã. Khi ngã, quãng đường giữ nguyên. Ngựa đứng dậy rồi tăng tốc trở lại.
- Thời gian ghìm phụ thuộc vào độ dài cuộc đua và quãng đường còn lại. Như các bản trước, bẫy ngừng nhận khi qua 87% thời gian đua. Mọi ngựa trở về nhịp đua cuối trước thời điểm cán đích.
- Vẫn giữ nguyên học sinh được bốc thăm, kết quả lưu trên máy, chế độ giảm chuyển động và chức năng về đích sớm. Các thay đổi nằm trong `apps/tools/race.js` và lời hướng dẫn ở `apps/tools/tools.js`, `apps/tools/index.html`.

## Kiểm thử

311/311 kiểm thử đạt. Đã thử 5 kịch bản đua với 3 và 10 làn, 6, 13 và 20 giây, bẫy tự động và thủ công, đổi kích thước khi đang đua, về đích sớm và khôi phục thứ hạng. Đã kiểm tra thao tác trên máy tính và thiết bị di động mô phỏng bằng Chromium.
