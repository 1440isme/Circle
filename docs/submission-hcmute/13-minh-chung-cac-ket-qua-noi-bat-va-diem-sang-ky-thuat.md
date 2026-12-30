**MINH CHỨNG CHO CÁC KẾT QUẢ NỔI BẬT**

Nội dung trích từ Mục 9.2 và Phụ lục J của [báo cáo tiểu luận](../thesis/BaoCao-TLCN-CIRCLE.docx), cập nhật ngày 31/12/2026.

### 9.2. Đóng góp và kết quả nổi bật

Đóng góp chính của đề tài là cách tổ chức các hoạt động có liên quan trong cùng một Circle, thay cho việc ghép nhiều công cụ rời. Thành viên có thể trao đổi để chọn thời gian, phản hồi theo từng buổi và xem lại ảnh theo album của nhóm. Người dùng cùng tham gia nhiều nhóm vẫn có thể giới hạn phạm vi chia sẻ của từng khoảnh khắc.

Về kỹ thuật, nhóm đã xây dựng cơ chế kiểm tra quyền theo kênh, quản lý phản hồi theo từng lần diễn ra sự kiện và xử lý nền đối với hình ảnh. Phụ lục J đối chiếu các kết quả này với mã nguồn và test case.

## Phụ lục J. Minh chứng kết quả nổi bật

Các kết quả kỹ thuật tiêu biểu của đề tài và minh chứng tương ứng được tổng hợp ở Bảng J.1.

**Bảng J.1. Minh chứng kết quả kỹ thuật của đề tài**

| Nội dung | Cách kiểm chứng | Nguồn đối chiếu |
| --- | --- | --- |
| Giới hạn trao đổi theo Circle | Dùng tài khoản ngoài nhóm và gửi yêu cầu đến kênh đã có. | Test quyền gửi tin trong chat.service.spec.ts. |
| Chia sẻ khoảnh khắc | Chọn nhiều Circle, trong đó có nhóm không hợp lệ. | moments.service.spec.ts |
| Phản hồi lịch lặp | Thay đổi một ngày và kiểm tra các ngày còn lại. | Khóa ghép của CalendarEventRsvp và dịch vụ lịch. |
| Cuộc gọi nhiều thiết bị | Mở tám phiên trong cùng Circle và kiểm tra danh sách tham gia. | call-window.spec.ts và calls.integration.spec.ts. |
| Độ phủ kiểm thử | Tính lại số dòng từ báo cáo HTML của bản phát hành. | Bảng F.6, lượt chạy 52689679184. |

## Phạm vi kê khai

Nhóm chưa có giải thưởng, bài báo, đăng ký quyền tác giả hoặc văn bản xác nhận sử dụng của đơn vị bên ngoài.
