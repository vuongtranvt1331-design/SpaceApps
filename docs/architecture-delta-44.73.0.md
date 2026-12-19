# SpaceApps · 44.73.0

SpaceApps mở thẳng vào LexicalSpace. Từ thanh bên chọn Arcade Hub để mở Companion, Test hoặc trò chơi.

## Khởi động và ngoại tuyến

Trang gốc hiển thị trực tiếp sổ từ. Đường dẫn lexical.html cũ vẫn mở sổ từ. Ba màn hình chờ LexicalSpace, Arcade Hub và Grammar Space dùng logo Arcade cùng năm biểu tượng chạy dạng sóng. Chế độ giảm chuyển động dừng hiệu ứng. Mỗi lượt chọn hai ứng dụng phụ rồi trộn với LexicalSpace, Companion và Test.

CSS bố cục, phông Plus Jakarta Sans và bộ biểu tượng Phosphor đã được đóng gói cùng ứng dụng. Không cần kết nối tới máy chủ giao diện để hiển thị sổ từ. Khi thêm lớp Tailwind hay biểu tượng Phosphor, chạy \`npm ci\`, \`python -m pip install fonttools brotli\` và \`python tools/compile-ui.py\` trước khi chạy \`python tools/build-suite.py\` rồi kiểm thử. Tài nguyên đã có trong kho nên không cần cài các công cụ này chỉ để mở ứng dụng.

## Chuyển địa chỉ

Hai đường dẫn GitHub Pages có cùng tên miền. Hồ sơ và IndexedDB trên cùng trình duyệt và cùng vùng lưu trữ dùng lại khóa hiện có. Phạm vi service worker và tên cache tách riêng theo đường dẫn. Không xóa kho dữ liệu. Lần đầu mở SpaceApps cần mạng để tải ứng dụng.
