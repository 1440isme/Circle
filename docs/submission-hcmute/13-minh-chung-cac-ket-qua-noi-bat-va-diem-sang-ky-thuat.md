**MINH CHỨNG CHO CÁC KẾT QUẢ NỔI BẬT**

**Phạm vi kê khai (26/12/2026):** Nhóm chưa có giải thưởng, bài báo, đăng ký quyền tác giả hoặc văn bản xác nhận sử dụng của đơn vị bên ngoài. Tài liệu này chỉ trình bày kết quả kỹ thuật có thể kiểm tra lại.

**1. Kết quả kỹ thuật và cách kiểm chứng**

| Kết quả | Nội dung | Cách kiểm chứng |
| --- | --- | --- |
| Giới hạn nội dung theo Circle | Máy chủ kiểm tra tư cách thành viên trước khi trả nội dung. Người ngoài nhóm bị từ chối khi đọc khoảnh khắc, album, bài ẩn danh và khi tham gia cuộc gọi. | Các tình huống API-15B, API-16B, API-19B, API-20B, API-26B trong `tests/api/acceptance.cjs`. |
| Phản hồi theo từng buổi của lịch lặp | Khóa duy nhất gồm sự kiện, người dùng và ngày diễn ra. Thay đổi buổi thứ hai không ghi đè buổi thứ nhất. | API-23A và API-23B, mô hình `CalendarEventRsvp`. |
| Bài viết ẩn danh | Bảng `AnonymousPost` không có trường tác giả. Kết quả trả về không chứa mã hoặc tên người đăng. | API-26A, tệp `schema.prisma`. |
| Cuộc gọi nhóm qua WebRTC | Hai trình duyệt thiết lập kết nối, trao đổi gói âm thanh hai chiều và cập nhật danh sách khi một bên rời phòng. | `tests/e2e/call-audio.spec.ts`, `webrtc-two-users.spec.ts`. |
| Khôi phục xử lý ảnh khi tiến trình dừng giữa chừng | Tác vụ tiếp tục sau khi khởi động lại, hộp thư chỉ có một bản ghi và thông báo đẩy chỉ gọi một lần. | `moment-processing.integration.spec.ts` chạy với PostgreSQL. |

**2. Giới hạn của các kết quả**

- Cuộc gọi được kiểm tra với hai trình duyệt trên cùng một máy và nguồn âm thanh giả lập. Ngày 20/12/2026, nhóm thử thủ công cuộc gọi giữa iPhone 17 Pro Max và Xiaomi Redmi Note 15 Pro qua mạng 5G, có bật máy chủ TURN, và ghi nhận hoạt động bình thường. Nhóm chưa đo chất lượng cuộc gọi và chưa ghi lại kết nối có đi qua TURN hay không.
- Dịch vụ Coturn đã có trong cấu hình triển khai ở chế độ tùy chọn. Tài liệu này không khẳng định dịch vụ đang phục vụ người dùng.
- Kết quả kiểm thử tự động không thay cho nghiệm thu trên thiết bị thật.

**3. Hồ sơ bổ sung nếu có**

Nếu có đơn vị sử dụng sản phẩm, hồ sơ cần nêu tên đơn vị, người đại diện, thời gian sử dụng, phiên bản và phạm vi sử dụng, kèm bản có chữ ký. Chỉ đưa nội dung vào mục này sau khi nhận được văn bản gốc.
