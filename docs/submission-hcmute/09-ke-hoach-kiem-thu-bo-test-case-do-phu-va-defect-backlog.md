# 09. Kế hoạch kiểm thử, ma trận ca và theo dõi lỗi

Phiên bản đối chiếu [e3602e52](https://github.com/1440isme/Circle/tree/e3602e521f95442ca81a2e0b16c3dc80320ca95a). Mã UC theo [danh mục tình huống sử dụng](../requirements/use-cases.md). Mã YC và KT lần lượt thuộc Bảng 3.2 và 6.2 của báo cáo. Một YC có thể liên quan đến nhiều UC. Dấu – chỉ nghiệp vụ chưa tách thành dòng riêng trong 15 yêu cầu tiêu biểu. Mỗi UC có hai tình huống nghiệm thu, A cho luồng chính và B cho ngoại lệ hoặc điều kiện biên.

## 1. Phạm vi, dữ liệu và cách thực hiện

| Tầng | Công cụ | Phạm vi kiểm tra | Minh chứng |
| --- | --- | --- | --- |
| Đơn vị | Jest | Quy tắc nghiệp vụ, dịch vụ và xử lý lỗi. | Nằm trong 56 bộ đã chạy. |
| Bộ điều khiển | Jest | 13 tệp kiểm tra bộ điều khiển, tham số và lời gọi dịch vụ. | Thuộc cùng tập Jest, không cộng thêm. |
| Integration | Jest và PostgreSQL | Khôi phục xử lý ảnh, tạo và tham gia Circle, chuyển quyền, gửi và đọc tin, xóa lịch sử, bình chọn đồng thời, RSVP theo từng buổi. | 10 test case. Một test đạt trên CI của `develop`, chín test bổ sung ngày 28/12/2026 đạt ở lượt CI [52340918410](https://github.com/1440isme/Circle/actions/runs/52340918410) của PR số 303. |
| API qua HTTP | Node.js | 65 tình huống nghiệm thu chạy trên máy chủ, PostgreSQL và Redis thật. | `tests/api/acceptance.cjs`, đạt 65/65 trên CI của `develop` ([lượt 51949456254](https://github.com/1440isme/Circle/actions/runs/51949456254)). |
| Đầu cuối | Playwright | 12 tệp kịch bản về tài khoản, nhóm, trò chuyện, lịch, cuộc gọi và giao diện. | Đạt 34/34 lượt trên hai cấu hình trình duyệt, trên CI của `develop`. |
| Phi chức năng | Node.js và k6 | Đo thời gian phản hồi và tỷ lệ lỗi dưới tải. | Hai lượt đo, tổng cộng 900 yêu cầu. |

Chuẩn bị chủ nhóm, thành viên và người chỉ thuộc Circle khác. Dùng tài khoản quản trị riêng cho UC30–UC33. Tạo nhóm công khai và nhóm cần phê duyệt, hai kênh, hai phiên đăng nhập, lịch lặp và bình chọn có hạn. Mỗi lần thử phải ghi phiên bản, môi trường, vai trò, dữ liệu đầu vào, kết quả quan sát và minh chứng đã loại thông tin nhạy cảm. Khôi phục trạng thái giữa các ca thay đổi quyền.

Thực hiện thao tác theo [luồng UC](../requirements/use-cases.md), đối chiếu kết quả với cột A. Thay đổi điều kiện ghi tại cột B rồi lặp lại và kiểm tra cả trạng thái sau khi tải lại. Với thao tác bị từ chối, kiểm tra thêm dữ liệu không bị thay đổi. Với chức năng thời gian thực, ghi kết quả ở cả hai phiên.

## 2. Danh mục 66 tình huống nghiệm thu

| UC | YC | Ca A | Kết quả mong đợi | Ca B | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| UC01 | YC01 | API-01A | Xác thực đúng OTP để kích hoạt tài khoản. | API-01B | Mã hết hạn không kích hoạt tài khoản. |
| UC02 | – | API-02A | Thông tin hợp lệ tạo phiên cho đúng tài khoản. | API-02B | Sai mật khẩu không tạo phiên. |
| UC03 | – | API-03A | Dùng mã hợp lệ để đặt mật khẩu mới rồi đăng nhập lại. | API-03B | Từ chối mã đã dùng hoặc hết hạn. |
| UC04 | – | API-04A | Đổi tên hiển thị và kiểm tra sau khi tải lại. | API-04B | Từ chối dữ liệu sai định dạng. |
| UC05 | – | API-05A | Thu hồi phiên đã chọn và kiểm tra khi làm mới phiên. | API-05B | Không thu hồi được phiên của người khác. |
| UC06 | – | API-06A | Tìm người phù hợp để gửi lời mời vào nhóm. | API-06B | Không trả thông tin xác thực trong kết quả. |
| UC07 | YC02 | API-07A | Tạo nhóm với người tạo là chủ nhóm và có kênh mặc định. | API-07B | Từ chối tên trống. |
| UC08 | YC02 | API-08A | Tạo mã mời cho đúng nhóm và mở được thông tin lời mời. | API-08B | Người ngoài nhóm không tạo được lời mời. |
| UC09 | YC03 | API-09A | Mã hợp lệ dẫn tới tư cách thành viên hoặc yêu cầu chờ duyệt theo thiết lập. | API-09B | Không tạo hai tư cách thành viên khi gửi lại. |
| UC10 | YC03 | API-10A | Chủ nhóm duyệt yêu cầu và người được duyệt truy cập được nhóm. | API-10B | Thành viên không có quyền không thể duyệt thay. |
| UC11 | – | API-11A | Cập nhật thuộc tính được phép và kiểm tra sau khi mở lại. | API-11B | Người ngoài nhóm không được sửa. |
| UC12 | – | API-12A | Chuyển quyền cho thành viên hợp lệ và chỉ còn một chủ nhóm. | API-12B | Từ chối chuyển cho người ngoài nhóm. |
| UC13 | – | API-13A | Thành viên rời nhóm mất quyền đọc nội dung nội bộ. | API-13B | Chủ nhóm phải xử lý quyền sở hữu trước khi rời. |
| UC14 | – | API-14A | Chủ nhóm giải tán Circle và thành viên không còn truy cập được. | API-14B | Từ chối yêu cầu của thành viên thường. |
| UC15 | YC06 | API-15A | Đăng ảnh vào Circle A và chỉ chia sẻ trong phạm vi đã chọn. | API-15B | Người chỉ thuộc Circle B không thấy ảnh. |
| UC16 | YC06 | API-16A | Thành viên có quyền xem gửi biểu cảm, tải lại thấy trạng thái mới. | API-16B | Từ chối tương tác ngoài phạm vi hiển thị. |
| UC17 | YC04 | API-17A | Gửi tin nhắn và xác nhận thiết bị thứ hai nhận đúng kênh. | API-17B | Từ chối tin trả lời tham chiếu kênh khác. |
| UC18 | YC05 | API-18A | Mở tin, đánh dấu đã đọc và kiểm tra lại ở thiết bị gửi. | API-18B | Mở lại không nhân đôi người đã đọc. |
| UC19 | YC07 | E2E-19A | Hai thành viên tham gia, trao đổi âm thanh và rời cuộc gọi. | API-19B | Người ngoài Circle không được tham gia. |
| UC20 | YC10 | API-20A | Tạo album và tìm lại ảnh theo đúng nhóm. | API-20B | Không đọc album ngoài quyền. |
| UC21 | YC08 | API-21A | Bỏ phiếu hợp lệ và kiểm tra số phiếu ở hai phiên. | API-21B | Không ghi phiếu sau khi đóng. |
| UC22 | YC11 | API-22A | Quay và kiểm tra kết quả thuộc tập lựa chọn. | API-22B | Không cho người ngoài nhóm điều khiển. |
| UC23 | YC09 | API-23A | Xác nhận buổi thứ hai của lịch lặp. | API-23B | Giữ nguyên phản hồi của buổi thứ nhất. |
| UC24 | YC11 | API-24A | Cập nhật nội dung và đọc lại đúng ô của bảng. | API-24B | Không cập nhật ô thuộc bảng khác. |
| UC25 | YC10 | API-25A | Dừng chia sẻ vị trí và kiểm tra ở thiết bị thứ hai. | API-25B | Sau khi dừng, vị trí mới không được phát tiếp. |
| UC26 | YC12 | API-26A | Đăng bài và kiểm tra người đọc không thấy tên tác giả. | API-26B | Người ngoài nhóm không đọc được bài. |
| UC27 | YC13 | API-27A | Đánh dấu thông báo đã đọc và kiểm tra số chưa đọc. | API-27B | Không thay đổi được thông báo của tài khoản khác. |
| UC28 | – | API-28A | Gửi báo cáo hợp lệ và kiểm tra trạng thái xử lý. | API-28B | Không cho người khác rút báo cáo thay. |
| UC29 | YC14 | API-29A | Tạo yêu cầu hỗ trợ và theo dõi trả lời. | API-29B | Người dùng khác không đọc được nội dung. |
| UC30 | – | API-30A | Quản trị viên xem chỉ số thống kê theo dữ liệu kiểm thử. | API-30B | Tài khoản thường không xem được thống kê. |
| UC31 | YC15 | API-31A | Quản trị viên thu hồi phiên của tài khoản được chọn. | API-31B | Phiên bị thu hồi không tiếp tục thao tác quản trị. |
| UC32 | YC15 | API-32A | Ra quyết định và đối chiếu lịch sử xử lý. | API-32B | Không cho phép quyết định trái quyền. |
| UC33 | YC14 | API-33A | Quản trị viên phản hồi và người gửi thấy đúng nội dung. | API-33B | Không gửi phản hồi vào vụ việc không có quyền xử lý. |

### Kết quả chạy tự động ngày 26/12/2026

Tệp `tests/api/acceptance.cjs` kiểm tra 65 tình huống qua HTTP và Socket.IO. Tệp `tests/e2e/call-audio.spec.ts` kiểm tra E2E-19A với hai phiên trình duyệt và số gói âm thanh nhận được. Tổng cộng 66/66 tình huống có kịch bản tự động và đạt trên bản điều chỉnh từ e3602e52. [Kết quả từng mã](../evidence/testing/acceptance-results.csv).

Trên bản e3602e52 chưa sửa, API-01A và API-03A không đạt vì phiên vừa cấp bị từ chối (xem mục 5). Sau khi sửa, toàn bộ tình huống đạt trên GitHub Actions ([lượt 51938827577](https://github.com/1440isme/Circle/actions/runs/51938827577), chặng 3b). Bản sửa và kịch bản nằm trong PR [#298](https://github.com/1440isme/Circle/pull/298), chờ duyệt và chưa được hợp nhất vào `develop`.

## 3. Truy vết kiểm thử tự động

Ngày 23/12/2026, nhóm chạy lại 10 bộ kiểm thử dịch vụ bằng Jest trên bản e3602e52. Cả 342 ca đều đạt. Bảng dưới dẫn đến một phép kiểm tra liên quan cho từng UC. Một phép kiểm tra có thể chỉ xác nhận một phần điều kiện chấp nhận. Chẳng hạn, việc tạo album chưa kiểm tra quyền đọc ảnh của người ngoài nhóm.

Ở đợt kiểm thử ban đầu, 15/32 lượt đạt. Đợt đo lại trên bản sao e3602e52 đã chỉnh sửa ghi nhận 16/16 lượt đạt trên máy tính và 16/16 lượt đạt trên Pixel 7 mô phỏng. Không có ca bị bỏ qua hoặc chạy lại tự động. Hai đợt có thay đổi kịch bản, dữ liệu và trình duyệt, nên chênh lệch kết quả không thể quy toàn bộ cho thay đổi mã sản phẩm.

Môi trường gồm Next.js, NestJS, PostgreSQL và Redis riêng, Chromium headless bản dựng 1260 và thiết bị thu âm, ghi hình mô phỏng. Nhóm tạo dữ liệu độc lập cho từng kịch bản có đăng nhập. Phạm vi kết luận là trình duyệt Web, cần đánh giá ứng dụng cài đặt và chất lượng cuộc gọi trên thiết bị thật riêng.

| UC | Dòng kiểm thử Jest | Kết quả |
| --- | --- | --- |
| UC01 | [TC-AUTH-003: should verify OTP, activate user, and return tokens](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.service.spec.ts#L362) | Đạt |
| UC02 | [should login user with valid credentials and return Dual-token pair](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.service.spec.ts#L231) | Đạt |
| UC03 | [TC-AUTH-006: should reset password, update hash, and revoke existing sessions](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.service.spec.ts#L435) | Đạt |
| UC04 | [TC-AUTH-007: should update user profile display name, avatar, and bio](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.service.spec.ts#L460) | Đạt |
| UC05 | [TC-AUTH-SESSION-003: should revoke a specific remote session](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.service.spec.ts#L849) | Đạt |
| UC06 | [TC-AUTH-HANDLE-004: should search users by handle/displayName and never leak email](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.service.spec.ts#L1073) | Đạt |
| UC07 | [TC-CIRCLE-001: should create Circle, assign creator as OWNER, and create default #general channel](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.service.spec.ts#L97) | Đạt |
| UC08 | [should allow OWNER or ADMIN to create custom invite code with expiry & max uses](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.service.spec.ts#L673) | Đạt |
| UC09 | [should successfully join a Circle using a valid invite code](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.service.spec.ts#L490) | Đạt |
| UC10 | [should allow OWNER to review and approve join request](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.service.spec.ts#L857) | Đạt |
| UC11 | [should allow OWNER to update Circle metadata](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.service.spec.ts#L382) | Đạt |
| UC12 | [should transfer OWNER role to target member and demote previous owner to MEMBER](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.service.spec.ts#L813) | Đạt |
| UC13 | [leaveCircle: should allow regular MEMBER to leave](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.service.spec.ts#L789) | Đạt |
| UC14 | [should allow OWNER to dissolve / delete circle](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.service.spec.ts#L1127) | Đạt |
| UC15 | [should throw ForbiddenException if user is not a member of any of the selected circles](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/moments/moments.service.spec.ts#L72) | Đạt |
| UC16 | [should add reaction if not exists](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/moments/moments.service.spec.ts#L411) | Đạt |
| UC17 | [TC-CHAT-006: should create text message and broadcast via gateway](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/chat/chat.service.spec.ts#L154) | Đạt |
| UC18 | [G3/G4: decouples notifyCircle from sendMessage and strips sensitive sender fields + duplicate receipts](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/chat/chat.service.spec.ts#L689) | Đạt |
| UC19 | [should allow circle member to join active call session](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/calls/calls.service.spec.ts#L160) | Đạt |
| UC20 | [should create an album](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts#L350) | Đạt |
| UC21 | [should vote in poll and calculate percentages](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts#L2233) | Đạt |
| UC22 | [should spin wheel and pick valid option randomly](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts#L539) | Đạt |
| UC23 | [should respond to event RSVP and broadcast socket event](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts#L1506) | Đạt |
| UC24 | [should update cell value and broadcast event](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts#L1909) | Đạt |
| UC25 | [should stop live location sharing](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts#L2133) | Đạt |
| UC26 | [should create anonymous post without author identification](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts#L1062) | Đạt |
| UC27 | [should mark unread notification as read and emit updated count](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/notifications/notifications.service.spec.ts#L167) | Đạt |
| UC28 | [submits reports, validates fingerprint/context, and retries serialization conflicts](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/moderation/moderation.service.spec.ts#L107) | Đạt |
| UC29 | [creates a support case](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/support/support.service.spec.ts#L55) | Đạt |
| UC30 | [computes dashboard metrics with 7-day trend](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/admin/admin.service.spec.ts#L61) | Đạt |
| UC31 | [warns user, revokes sessions, and changes account status](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/admin/admin.service.spec.ts#L156) | Đạt |
| UC32 | [handles decide actions: CLAIM, REQUEST, REMOVE (MESSAGE & MOMENT), SUSPEND, HOLD, RELEASE](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/moderation/moderation.service.spec.ts#L202) | Đạt |
| UC33 | [replies as user and staff (with resolve + notification) and enforces locks](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/support/support.service.spec.ts#L85) | Đạt |

### Kết quả Playwright

Số sau chữ L chỉ dòng khai báo trong tệp tương ứng ở thư mục `tests/e2e`. [Kết quả chi tiết ngày 26/12/2026](../evidence/testing/playwright-results.csv).

| Kịch bản | Máy tính | Pixel 7 | Nội dung |
|---|---|---|---|
| calendar-creation L4 | Đạt | Đạt | Tạo sự kiện và kiểm tra ngày giờ |
| chat-messaging L4 | Đạt | Đạt | Gửi liên tiếp và cuộn đến cuối |
| circle-workspace L4 | Đạt | Đạt | Quản lý Circle |
| core-flow L4 | Đạt | Đạt | Lưu và đọc lại tin |
| core-flow L18 | Đạt | Đạt | Chỉnh sửa hồ sơ |
| read-receipts-verification L4 | Đạt | Đạt | Tên người đã xem tin |
| smoke-core-routes L4 | Đạt | Đạt | Đăng nhập |
| smoke-core-routes L15 | Đạt | Đạt | Đăng ký và tham gia |
| smoke-core-routes L27 | Đạt | Đạt | Bảo vệ trang quản trị |
| ui-settings-verification L5 | Đạt | Đạt | Đổi và lưu giao diện |
| ui-settings-verification L27 | Đạt | Đạt | Màu nhóm và khoảnh khắc |
| ui-ux-full-verification L4 | Đạt | Đạt | Mật khẩu và phiên |
| ux-audit L4 | Đạt | Đạt | Tìm kiếm và bố cục |
| webrtc-call L4 | Đạt | Đạt | Mở và rời phòng thoại |
| webrtc-two-users L6 | Đạt | Đạt | Hai người gọi thoại |
| webrtc-two-users L6 | Đạt | Đạt | Hai người gọi video |
| call-audio L6 | Đạt | Đạt | Hai người gọi thoại, đo gói âm thanh |

## 4. Độ phủ và tiêu chí kết thúc

| Phân hệ | 1.1.2 | Dòng đã chạy / tổng dòng trên PR 295 | PR 295 |
| --- | --- | --- | --- |
| admin | 95,96% | 261 / 272 | 95,96% |
| auth | 83,14% | 868 / 1044 | 83,14% |
| calls | 84,24% | 262 / 311 | 84,24% |
| chat | 70,80% | 494 / 693 | 71,28% |
| circle-tools | 88,65% | 1867 / 2106 | 88,65% |
| circles | 85,55% | 519 / 605 | 85,79% |
| health | 83,33% | 20 / 24 | 83,33% |
| mail | 92,86% | 39 / 42 | 92,86% |
| moderation | 94,74% | 198 / 209 | 94,74% |
| moments | 77,98% | 252 / 277 | 90,97% |
| notifications | 83,63% | 426 / 507 | 84,02% |
| storage | 81,97% | 494 / 600 | 82,33% |
| support | 93,68% | 89 / 95 | 93,68% |

Kiểm thử API hiệu năng nằm tại `tests/performance/api-latency.k6.js`. Độ phủ dòng, tỷ lệ lượt kiểm thử đạt và tỷ lệ ca nghiệm thu được tự động hóa là ba chỉ số riêng. Đếm một test case nghiệm thu khi kịch bản tự động kiểm tra đủ điều kiện của mã đó, tính một lần cho nhiều thiết bị. Số ca Jest và số lượt Playwright không được cộng vào tử số của 66 tình huống. Trên bản điều chỉnh, toàn bộ 602/602 ca Jest của máy chủ đạt. Đánh giá kết thúc sau khi chạy lại các ca chưa đạt và đối chiếu danh sách lỗi với bản bàn giao.

## 5. Theo dõi lỗi

| Hiện tượng | Cách tái hiện | Mã sửa | Tình trạng |
| --- | --- | --- | --- |
| Không khởi tạo được dịch vụ vòng quay | Khởi động Backend sau khi tách dịch vụ. | 8c59d352 | Đã sửa trong mã |
| Xử lý hai lần khi chạm đổi khung hình | Chạm vào khung hình nhỏ trên di động. | 8a609101 | Đã bỏ thao tác trùng |
| Thẻ cuộc gọi giữ màu của chủ đề cũ | Đổi màu Circle và mở lại tin cuộc gọi. | e9a36bd0 | Đã sửa trong mã |
| Bỏ qua kiểm thử tích hợp ảnh trên CI | Chạy khi thiếu cơ sở dữ liệu kiểm thử. | Cấu hình CI | Theo dõi riêng |
| Phiên vừa cấp sau khi kích hoạt hoặc đặt lại mật khẩu bị từ chối | Chạy API-01A và API-03A trên e3602e52. Yêu cầu đầu tiên trả về 401. | PR [#298](https://github.com/1440isme/Circle/pull/298) | Đã hợp nhất, chờ phát hành |
| Ngăn kéo nhóm trên màn hình hẹp tự đóng khi mở ngay sau lúc tải lại trang | Mở ngăn kéo trước khi danh sách Circle tải xong. CI ghi nhận tại [lượt 51940206592](https://github.com/1440isme/Circle/actions/runs/51940206592). | PR [#298](https://github.com/1440isme/Circle/pull/298) | Đã hợp nhất, chờ phát hành |
| Thanh công cụ che tiêu đề bảng kế hoạch và tên album | Mở trang ở bề ngang 1366 px hoặc cấu hình Pixel 7. | `use-floating-toolbar-inset.ts` | Đã sửa, có kịch bản hồi quy `toolbar-overlap.spec.ts`, chờ duyệt |
| Thông báo đẩy được gọi lặp | Ngắt sau khi ghi hộp thư và thử lại tác vụ. | Bản vá thử nghiệm | Đạt trên bản sao |

### Các điểm dừng trong đợt đầu

| Nhóm | Lượt | Hướng xác minh ban đầu |
|---|---:|---|
| Thẻ nhóm, lối vào nhóm và tên hiển thị | 11 | Kiểm tra dữ liệu hai tài khoản, nhóm đã tạo và bộ chọn trước khi kết luận về lịch, tin nhắn hoặc cuộc gọi. |
| Giá trị giao diện | 2 | Đối chiếu giá trị mặc định trong thiết kế với giá trị null nhận được thay cho flat ở dòng 22. |
| Nội dung thiết lập | 1 | Đối chiếu thông báo sau khi đổi mật khẩu tại dòng 82 với ngôn ngữ và trạng thái của tài khoản. |
| Quá thời hạn | 3 | Ghi lại điều hướng và thời điểm trang sẵn sàng trước khi thử lại. |

Khi tái hiện được lỗi sản phẩm, lập phiếu ghi bước tái hiện, kết quả mong đợi và thực tế, mức độ, người xử lý, commit, ca hồi quy và kết quả kiểm tra lại. Chỉ đóng lỗi sau khi kiểm tra lại trên bản sửa.

### Ghi nhận sau điều chỉnh

Nhóm thay bộ chọn cũ bằng tên chức năng đang hiển thị, tách dữ liệu, xác nhận thao tác lưu và kiểm tra phản hồi khi tham gia kênh. Đợt chạy đầy đủ không còn lượt thất bại. Chưa dùng kết quả này để kết luận toàn bộ lỗi sản phẩm đã đóng.
