**BẢNG PHÂN CÔNG CÔNG VIỆC THEO TỪNG THÀNH VIÊN**

**1. Cách phân công**

Nhóm chia việc theo phân hệ. Mỗi phân hệ có một thành viên phụ trách chính từ cơ sở dữ liệu, máy chủ đến giao diện Web và di động. Thành viên còn lại rà soát mã nguồn trước khi hợp nhất. Các phần dùng chung như xác thực, giao diện và thông báo có đóng góp của cả hai thành viên.

Mỗi thay đổi được thực hiện trên một nhánh riêng và gửi vào `develop` qua Pull Request (PR). Tính đến ngày 26/12/2026, kho mã nguồn có 132 PR đã hợp nhất, trong đó 130 PR có phê duyệt của người rà soát.

**2. Phân công theo phân hệ**

| Phân hệ | Phụ trách chính | Phối hợp | Mã nguồn hoặc tài liệu |
| --- | --- | --- | --- |
| Khảo sát, đặc tả yêu cầu | Ninh Thị Mỹ Hạnh | Trương Công Bình | [SRS](../requirements/SRS.md), [33 tình huống sử dụng](../requirements/use-cases.md) |
| Kiến trúc và thiết kế giao diện | Trương Công Bình | Ninh Thị Mỹ Hạnh | [SDD](../architecture/SDD.md), [quy chuẩn giao diện](../design.md) |
| Hạ tầng, Docker và CI/CD | Trương Công Bình | Ninh Thị Mỹ Hạnh | [Quy trình GitHub Actions](../../.github/workflows/), [cấu hình triển khai](../../docker-compose.prod.yml) |
| Tài khoản và xác thực | Trương Công Bình | Ninh Thị Mỹ Hạnh | [auth](../../apps/backend/src/modules/auth/), [mail](../../apps/backend/src/modules/mail/) |
| Circle, thành viên và lời mời | Ninh Thị Mỹ Hạnh | Trương Công Bình | [circles](../../apps/backend/src/modules/circles/) |
| Nhắn tin thời gian thực | Trương Công Bình | Ninh Thị Mỹ Hạnh | [chat](../../apps/backend/src/modules/chat/) |
| Lưu trữ ảnh, video và tệp | Trương Công Bình | Ninh Thị Mỹ Hạnh | [storage](../../apps/backend/src/modules/storage/) |
| Khoảnh khắc | Ninh Thị Mỹ Hạnh | Trương Công Bình | [moments](../../apps/backend/src/modules/moments/) |
| Gọi thoại và video | Trương Công Bình | Ninh Thị Mỹ Hạnh | [calls](../../apps/backend/src/modules/calls/) |
| Album, lịch, vòng quay, bài viết ẩn danh | Ninh Thị Mỹ Hạnh | Trương Công Bình | [circle-tools](../../apps/backend/src/modules/circle-tools/) |
| Bảng kế hoạch, vị trí, bình chọn | Trương Công Bình | Ninh Thị Mỹ Hạnh | [circle-tools](../../apps/backend/src/modules/circle-tools/) |
| Thông báo | Trương Công Bình | Ninh Thị Mỹ Hạnh | [notifications](../../apps/backend/src/modules/notifications/) |
| Quản trị, kiểm duyệt và hỗ trợ | Trương Công Bình | Ninh Thị Mỹ Hạnh | [admin](../../apps/backend/src/modules/admin/), [moderation](../../apps/backend/src/modules/moderation/), [support](../../apps/backend/src/modules/support/) |
| Kiểm thử và hiệu năng | Cả hai thành viên | – | [Kiểm thử đầu cuối](../../tests/e2e/), [đo hiệu năng](../../tests/performance/) |
| Thực nghiệm người dùng, báo cáo | Cả hai thành viên | – | [Kịch bản thực nghiệm](../evidence/user-experiment/README.md) |

**3. Kết quả thực hiện của từng thành viên**

Các PR dưới đây là những thay đổi tiêu biểu do từng thành viên tạo. Danh sách đầy đủ nằm tại [trang Pull Request của kho mã nguồn](https://github.com/1440isme/Circle/pulls?q=is%3Apr+is%3Amerged).

**3.1. Trương Công Bình – 23110184 (tài khoản GitHub 1440isme)**

| Nội dung thực hiện | Kết quả | Minh chứng |
| --- | --- | --- |
| Khởi tạo kho mã nguồn, cơ sở dữ liệu và sơ đồ kiến trúc | Kho mã gồm máy chủ, Web, di động và gói dùng chung. | PR [#31](https://github.com/1440isme/Circle/pull/31), [#33](https://github.com/1440isme/Circle/pull/33), [#34](https://github.com/1440isme/Circle/pull/34) |
| Đăng ký, đăng nhập, OTP và quản lý phiên | Người dùng xác thực trên Web và di động. | PR [#35](https://github.com/1440isme/Circle/pull/35), [#49](https://github.com/1440isme/Circle/pull/49), [#77](https://github.com/1440isme/Circle/pull/77), [#256](https://github.com/1440isme/Circle/pull/256) |
| Nhắn tin theo kênh | Gửi, trả lời, sửa, thu hồi, ghim, tìm kiếm và trạng thái đã xem. | PR [#63](https://github.com/1440isme/Circle/pull/63), [#76](https://github.com/1440isme/Circle/pull/76), [#104](https://github.com/1440isme/Circle/pull/104), [#112](https://github.com/1440isme/Circle/pull/112), [#192](https://github.com/1440isme/Circle/pull/192) |
| Gọi thoại và video | Trao đổi tín hiệu qua Socket.IO, truyền dữ liệu bằng WebRTC và Coturn. | PR [#81](https://github.com/1440isme/Circle/pull/81), [#114](https://github.com/1440isme/Circle/pull/114) |
| Bảng kế hoạch, vị trí trực tiếp và bình chọn | Dữ liệu được đồng bộ giữa các thành viên. | PR [#99](https://github.com/1440isme/Circle/pull/99), [#121](https://github.com/1440isme/Circle/pull/121), [#254](https://github.com/1440isme/Circle/pull/254), [#255](https://github.com/1440isme/Circle/pull/255) |
| Thông báo, cổng quản trị, kiểm duyệt và hỗ trợ | Trung tâm thông báo, thông báo đẩy trên Web và trang `/admin`. | PR [#132](https://github.com/1440isme/Circle/pull/132), [#136](https://github.com/1440isme/Circle/pull/136), [#283](https://github.com/1440isme/Circle/pull/283) |
| CI/CD, kiểm thử và đo hiệu năng | Quy trình sáu chặng, độ phủ máy chủ trên 70% và kịch bản k6. | PR [#180](https://github.com/1440isme/Circle/pull/180), [#181](https://github.com/1440isme/Circle/pull/181), [#233](https://github.com/1440isme/Circle/pull/233), [#270](https://github.com/1440isme/Circle/pull/270) |

**3.2. Ninh Thị Mỹ Hạnh – 23110210 (tài khoản GitHub BH-bonnie)**

| Nội dung thực hiện | Kết quả | Minh chứng |
| --- | --- | --- |
| Đặc tả yêu cầu và kế hoạch phân công | Tài liệu SRS, tình huống sử dụng, quy tắc nghiệp vụ và từ điển dữ liệu. | PR [#27](https://github.com/1440isme/Circle/pull/27), [#37](https://github.com/1440isme/Circle/pull/37), [#39](https://github.com/1440isme/Circle/pull/39) |
| Circle, thành viên, lời mời và phân quyền | Tạo nhóm, duyệt yêu cầu tham gia, biệt danh, chuyển quyền và giải tán nhóm. | PR [#59](https://github.com/1440isme/Circle/pull/59), [#60](https://github.com/1440isme/Circle/pull/60), [#67](https://github.com/1440isme/Circle/pull/67), [#170](https://github.com/1440isme/Circle/pull/170) |
| Hồ sơ cá nhân | Xem và chỉnh sửa hồ sơ trên Web và di động. | PR [#66](https://github.com/1440isme/Circle/pull/66) |
| Khoảnh khắc | Chụp hai camera, chọn Circle được xem, biểu cảm và lịch lưu trữ. | PR [#62](https://github.com/1440isme/Circle/pull/62), [#79](https://github.com/1440isme/Circle/pull/79), [#91](https://github.com/1440isme/Circle/pull/91), [#95](https://github.com/1440isme/Circle/pull/95), [#262](https://github.com/1440isme/Circle/pull/262) |
| Album, lịch nhóm, vòng quay và bài viết ẩn danh | Tạo sự kiện lặp, phản hồi từng buổi và vòng quay theo thời gian thực. | PR [#97](https://github.com/1440isme/Circle/pull/97), [#127](https://github.com/1440isme/Circle/pull/127), [#131](https://github.com/1440isme/Circle/pull/131), [#161](https://github.com/1440isme/Circle/pull/161), [#168](https://github.com/1440isme/Circle/pull/168) |
| Chia chi phí và trang chính của Circle trên di động | Tính phần chi phí theo người tham dự, tổng hợp hoạt động của nhóm. | PR [#141](https://github.com/1440isme/Circle/pull/141), [#172](https://github.com/1440isme/Circle/pull/172), [#174](https://github.com/1440isme/Circle/pull/174) |
| Rà soát hệ thống và sửa lỗi | Tách dịch vụ tiện ích, sửa lỗi lịch, vòng quay, camera và giao diện. | PR [#276](https://github.com/1440isme/Circle/pull/276), [#279](https://github.com/1440isme/Circle/pull/279), [#284](https://github.com/1440isme/Circle/pull/284) |

**4. Phần việc đang tiếp tục**

Đến ngày 26/12/2026, nhóm còn thực nghiệm hai vòng với người dùng, hợp nhất PR [#295](https://github.com/1440isme/Circle/pull/295) và [#298](https://github.com/1440isme/Circle/pull/298) và xác nhận lượt triển khai tự động đầu tiên lên VPS. Kết quả của các phần này được cập nhật khi có hồ sơ đối chiếu.
