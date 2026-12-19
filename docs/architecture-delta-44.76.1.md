# SPACE-APP · 44.76.1 hotfix

Cả chín ứng dụng phát âm mở từ SPACE-APP và âm thoát khi quay về. LexicalSpace, Companion và Test dùng chung âm lượng và chế độ tắt tiếng của SPACE-APP.

## Khi chuyển ứng dụng

Dùng cùng hai âm game-open.mp3 và menu-exit.mp3. Việc chọn chủ đề chỉ áp dụng cho ứng dụng có sử dụng bộ từ. Các trang học chỉ phát âm thoát khi người học chọn liên kết trở về SPACE-APP. Màn hình chờ vẫn im lặng.

Hai tệp âm thanh dùng chung được lưu cùng giao diện để dùng ngoại tuyến. Nếu âm lượng bằng 0, người dùng tắt tiếng hoặc trình duyệt từ chối phát, việc chuyển trang vẫn hoạt động.

## Kiểm tra

15/15 kiểm thử điều hướng và giao diện đạt. Chromium phát trọn hai âm trên cả chín ứng dụng, bao gồm thử ngoại tuyến với LexicalSpace, Companion và Test. Đã thử âm lượng 0, chế độ tắt tiếng và lỗi tải tệp. Toàn bộ dự án đạt 257/258. Kiểm thử deck-links.test.js hết thời gian ở dòng 77 cả trên bản trước b44c334.
