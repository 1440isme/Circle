**KẾ HOẠCH KIỂM THỬ, TEST CASE, ĐỘ PHỦ VÀ DEFECT**

Nội dung trích từ Chương 6 và Phụ lục F của [báo cáo tiểu luận](../thesis/BaoCao-TLCN-CIRCLE.docx), cập nhật ngày 31/12/2026.

## Chương 6. Kiểm thử phần mềm

### 6.1. Kế hoạch kiểm thử

Kế hoạch kiểm thử bao phủ 33 use case, 35 user story và các yêu cầu phi chức năng đo được ở Bảng 3.5. Nhóm thực hiện theo thứ tự từ quy tắc nghiệp vụ đến thao tác hoàn chỉnh của người sử dụng. Với một tin nhắn, trước tiên nhóm kiểm tra người gửi có thuộc Circle của kênh hay không, sau đó kiểm tra dữ liệu được lưu, sự kiện được phát và nội dung hiển thị trên thiết bị nhận. Ở mỗi bước, nhóm xác định trường hợp hợp lệ, dữ liệu không hợp lệ và tình huống thay đổi trạng thái trong lúc thao tác.

Nhóm sử dụng hai tài khoản cùng Circle để kiểm tra trao đổi thông tin và một tài khoản ngoài Circle để kiểm tra quyền truy cập. Kiểm thử chạy trên máy cục bộ và trên GitHub Actions, với PostgreSQL và Redis riêng, tách biệt với dữ liệu người dùng. Mỗi lần chạy cần ghi nhận phiên bản, cấu hình môi trường, dữ liệu đầu vào, giá trị mong đợi và kết quả thực tế.

Một thay đổi được đưa vào kiểm thử khi có issue, acceptance criteria và qua bước kiểm tra kiểu dữ liệu, lint. Một phiên bản hoàn tất kiểm thử khi 100% test case tự động đạt, mỗi module Backend có độ phủ dòng từ 70% trở lên và không còn defect mức Critical hoặc Blocker.

Hai thành viên cùng viết test case cho chức năng mình phụ trách và kiểm tra chéo qua PR. Trương Công Bình phụ trách thêm độ phủ, kịch bản đo hiệu năng và pipeline. Ninh Thị Mỹ Hạnh phụ trách thêm việc đưa E2E test vào CI và soạn kịch bản thực nghiệm. Danh mục tình huống và kết quả chi tiết nằm ở Phụ lục F.

### 6.2. Các tầng kiểm thử

Nhóm triển khai năm tầng kiểm thử (Bảng 6.1). Số test case được đếm ngày 30/12/2026 trên nhánh main cùng PR số 303, riêng tầng phi chức năng lấy theo số endpoint đã đo.

**Bảng 6.1. Các tầng kiểm thử đã triển khai**

| Tầng | Công cụ | Số test case | Tự động hóa |
| --- | --- | --- | --- |
| Unit | Jest, Node.js test runner | 693 | 100% |
| Integration | Jest, PostgreSQL | 13 | 100% |
| API | Node.js, Socket.IO client | 65 | 100% |
| E2E/UI | Playwright | 24 (48 lượt trên hai cấu hình trình duyệt) | 100% |
| Phi chức năng | k6, Node.js (hiệu năng) | 27 endpoint | Chạy bằng script theo đợt đo |

Tầng Unit gồm 613 test case của Backend, 50 của gói dùng chung, 7 của Web và 23 của ứng dụng di động. Tầng Integration chạy service trên PostgreSQL thật để kiểm tra những điều unit test không thể hiện, như ràng buộc duy nhất, transaction, hai yêu cầu đồng thời và phân trang. Mười ba test case bao phủ việc tạo và tham gia Circle, chuyển quyền, gửi và đọc tin, xóa lịch sử, bình chọn, RSVP theo từng buổi, khôi phục xử lý ảnh và nhiều người cùng vào hoặc rời cuộc gọi. Tầng API gửi request HTTP và sự kiện Socket.IO đến máy chủ đang chạy. Tầng E2E thao tác trên giao diện với cấu hình máy tính và Pixel 7.

### 6.3. Truy vết test case với acceptance criteria

Mỗi acceptance criteria được truy vết đến test case và issue tương ứng (Bảng 6.2). Mỗi use case có một test case cho luồng chính (đuôi A) và một test case cho ngoại lệ hoặc điều kiện biên (đuôi B). Ví dụ, API-10A kiểm tra quyền truy cập sau khi chủ nhóm duyệt, còn API-10B kiểm tra việc từ chối một thành viên tự duyệt thay chủ nhóm. Các API test nằm trong tests/api/acceptance.cjs, riêng cuộc gọi được kiểm tra bằng E2E-19A trong tests/e2e/call-audio.spec.ts.

**Bảng 6.2. Ma trận truy vết user story, acceptance criteria và test case**

| User story | Acceptance criteria | Test case | Issue |
| --- | --- | --- | --- |
| US-01 | AC-01.1 AC-01.2 | API-01A (AC-01.1), API-01B (AC-01.2) Test xác thực OTP trong auth.service.spec.ts | 48 |
| US-02 | AC-02.1 AC-02.2 | API-07A (AC-02.1), API-07B (AC-02.2) Test tạo Circle trong circles.service.spec.ts | 4 |
| US-03 | AC-03.1 AC-03.2 AC-03.3 | API-10A (AC-03.1), API-10B (AC-03.2) Nhóm test joinRequests trong circles.service.spec.ts Test loại thành viên trong circles.service.spec.ts (AC-03.3) | 5 |
| US-04 | AC-04.1 AC-04.2 | API-17A (AC-04.1), API-17B (AC-04.2) Test quyền gửi, trả lời và phát tin trong chat.service.spec.ts | 6 |
| US-05 | AC-05.1 AC-05.2 | API-18A (AC-05.1), API-18B (AC-05.2) read-receipts-verification.spec.ts | 75 |
| US-06 | AC-06.1 AC-06.2 AC-06.3 | API-15A (AC-06.1), API-15B (AC-06.2) Nhóm test create và getByCircle trong moments.service.spec.ts Nhóm test xóa bài trong moments.service.spec.ts (AC-06.3) | 61 |
| US-07 | AC-07.1 AC-07.2 AC-07.3 AC-07.4 AC-07.5 AC-07.6 | E2E-19A (AC-07.1), API-19B (AC-07.2) webrtc-two-users.spec.ts (AC-07.3) notification-events.service.spec.ts (AC-07.4) calls.integration.spec.ts (AC-07.5) call-window.spec.ts (AC-07.6) | 8, 107, 304 |
| US-08 | AC-08.1 AC-08.2 AC-08.3 AC-08.4 | API-21A (AC-08.1), API-21B (AC-08.2) Test tính tỷ lệ và thời hạn trong circle-tools.service.spec.ts Test đổi phiếu và thêm phương án trong cùng tệp (AC-08.3, AC-08.4) | 98 |
| US-09 | AC-09.1 AC-09.2 | API-23A (AC-09.1), API-23B (AC-09.2) Test chuẩn hóa ngày và giao dịch RSVP trong circle-tools.service.spec.ts | 120, 214 |
| US-10 | AC-10.1 AC-10.2 AC-10.3 AC-10.4 | API-20A (AC-10.1), API-20B (AC-10.2) API-25A, API-25B (AC-10.3) Nhóm test Shared Album trong circle-tools.service.spec.ts Test điểm hẹn trong circle-tools-domain.spec.ts (AC-10.4) | 96, 98 |
| US-11 | AC-11.1 AC-11.2 AC-11.3 | API-24A (AC-11.1), API-24B (AC-11.2) API-22A (AC-11.3) Nhóm test Decision Wheel trong circle-tools.service.spec.ts | 96, 98 |
| US-12 | AC-12.1 AC-12.2 AC-12.3 | API-26A (AC-12.1), API-26B (AC-12.2) Nhóm test Anonymous Post trong circle-tools.service.spec.ts Test một cảm xúc mỗi người trong cùng tệp (AC-12.3) | 96 |
| US-13 | AC-13.1 AC-13.2 AC-13.3 | API-27A (AC-13.1), API-27B (AC-13.3) acceptMemberInvitation trong circles.service.spec.ts (AC-13.2) | 128 |
| US-14 | AC-14.1 AC-14.2 | API-29A (AC-14.1), API-29B (AC-14.2) Test phản hồi yêu cầu trong support.service.spec.ts | 135 |
| US-15 | AC-15.1 AC-15.2 AC-15.3 AC-15.4 | API-32A (AC-15.1), API-32B (AC-15.2) API-31B (AC-15.3) moderation.service.spec.ts và admin-session-revocation.spec.ts Test quyết định gỡ trong moderation.service.spec.ts (AC-15.4) | 133, 134 |
| US-16 | AC-16.1 AC-16.2 AC-16.3 AC-16.4 AC-16.5 | API-02A (AC-16.1), API-02B (AC-16.2) API-03A (AC-16.3), API-03B (AC-16.4) Test đăng nhập và đặt lại mật khẩu trong auth.service.spec.ts google-auth.service.spec.ts (AC-16.5) | 3, 48 |
| US-17 | AC-17.1 AC-17.2 | API-05A (AC-17.1), API-05B (AC-17.2) Test thu hồi phiên và phiên không tồn tại trong auth.service.spec.ts | 183 |
| US-18 | AC-18.1 AC-18.2 AC-18.3 AC-18.4 AC-18.5 | API-04A (AC-18.1), API-04B (AC-18.2) API-06A, API-06B (AC-18.3) Test tìm người dùng không lộ email trong auth.service.spec.ts Test trùng handle (AC-18.4), ui-settings-verification.spec.ts (AC-18.5) | 84, 182 |
| US-19 | AC-19.1 AC-19.2 AC-19.3 AC-19.4 AC-19.5 AC-19.6 | API-11A (AC-19.1), API-11B (AC-19.2) API-12A (AC-19.3), API-14A (AC-19.4) API-14B (AC-19.5), API-12B (AC-19.6) Nhóm test transferOwnership và deleteCircle trong circles.service.spec.ts | 5, 75 |
| US-20 | AC-20.1 AC-20.2 | API-13A (AC-20.1), API-13B (AC-20.2) Nhóm test leaveCircle trong circles.service.spec.ts | 5 |
| US-21 | AC-21.1 AC-21.2 AC-21.3 | API-28A (AC-21.1), API-28B (AC-21.2) Test gửi và rút báo cáo trong moderation.service.spec.ts Test rút báo cáo duy nhất trong cùng tệp (AC-21.3) | 134 |
| US-22 | AC-22.1 AC-22.2 AC-22.3 | API-30A (AC-22.1), API-30B (AC-22.2) Test tính chỉ số thống kê trong admin.service.spec.ts admin-growth.spec.ts (AC-22.3) | 133 |
| US-23 | AC-23.1 AC-23.2 AC-23.3 | Test changePassword và setPassword trong auth.service.spec.ts | 107, 247 |
| US-24 | AC-24.1 AC-24.2 AC-24.3 AC-24.4 | API-08A (AC-24.1), API-08B (AC-24.2) Test gửi lời mời và mã mời không hợp lệ trong circles.service.spec.ts | 5, 169 |
| US-25 | AC-25.1 AC-25.2 AC-25.3 AC-25.4 | API-09A (AC-25.1), API-09B (AC-25.2) Test nhập mã hợp lệ và Circle đủ người trong circles.service.spec.ts | 5, 169 |
| US-26 | AC-26.1 AC-26.2 AC-26.3 AC-26.4 | Nhóm test biệt danh, chủ đề và cài đặt giới hạn trong circles.service.spec.ts | 75, 184 |
| US-27 | AC-27.1 AC-27.2 AC-27.3 AC-27.4 | API-16A (AC-27.1), API-16B (AC-27.2) Test thay cảm xúc và gửi lời đáp trong moments.service.spec.ts | 90, 185 |
| US-28 | AC-28.1 AC-28.2 AC-28.3 AC-28.4 | Test sửa, thu hồi và ghim tin trong chat.service.spec.ts | 109, 149 |
| US-29 | AC-29.1 AC-29.2 AC-29.3 | Test tìm kiếm và xóa lịch sử ở phía mình trong chat.service.spec.ts | 109, 232 |
| US-30 | AC-30.1 AC-30.2 AC-30.3 | media-hub.test.cjs (AC-30.1, AC-30.3), circle-tools.service.spec.ts (AC-30.2) | 154 |
| US-31 | AC-31.1 AC-31.2 AC-31.3 AC-31.4 | API-22B (AC-31.1) Nhóm test Live Wheel, loại phương án trúng và giới hạn vòng quay trong circle-tools.service.spec.ts | 96, 249 |
| US-32 | AC-32.1 AC-32.2 AC-32.3 AC-32.4 | circle-tools.service.spec.ts, calendar-reminder.service.spec.ts (AC-32.3) | 101, 214 |
| US-33 | AC-33.1 AC-33.2 AC-33.3 | expense-settlement.spec.ts | 140 |
| US-34 | AC-34.1 AC-34.2 AC-34.3 AC-34.4 | API-31A (AC-34.1) admin-account-status.spec.ts (AC-34.2), admin.service.spec.ts (AC-34.3, AC-34.4) | 133, 238 |
| US-35 | AC-35.1 AC-35.2 AC-35.3 | API-33A (AC-35.1), API-33B (AC-35.2) support.service.spec.ts (AC-35.3) | 135 |

### 6.4. Kết quả kiểm thử

Lượt CI 52689679184 trên nhánh main ngày 30/12/2026, ứng với phiên bản 1.2.0, là lần chạy cuối trước khi hoàn thiện báo cáo. Toàn bộ 696/696 unit test và integration test, 65/65 API test và 48/48 lượt E2E đều đạt, không có test case nào bị bỏ qua. Các chỉ số kiểm thử đều đạt cam kết.

**Bảng 6.3. Kết quả kiểm thử so với cam kết**

| Metric | Cam kết | Kết quả |
| --- | --- | --- |
| Độ phủ dòng lệnh của mô-đun cốt lõi | ≥ 70% | 84,89% toàn Backend, 13/13 module đạt từ 71,28% |
| Tỷ lệ test case được tự động hóa | ≥ 70% | 100% (66/66 tình huống nghiệm thu) |
| Tỷ lệ test pass ở lần chạy CI cuối | 100% | 100% |
| Số defect Critical/Blocker còn tồn | 0 | 0 |

Độ phủ dòng của Backend tăng từ 71,74% ngày 06/12 lên 84,89% ở lần chạy cuối (Bảng F.6).

#### Hiệu năng API

Nhóm đo ba thao tác cốt lõi gồm lấy danh sách Circle, hồ sơ tài khoản và lịch sử tin nhắn tại máy cục bộ. Với 250 tin trong kênh, thời gian phản hồi trung bình là 22,27 ms ở 10 kết nối và 29,78 ms ở 20 kết nối, thấp hơn ngưỡng 80 ms của KPI-03. Kết quả này có được sau khi nhóm phát hiện phiên bản 1.1.2 mất 101,64 ms ở 20 kết nối và tối ưu truy vấn lịch sử tin nhắn. Ngày 29/12/2026, nhóm đo thêm trường hợp 20 kết nối đọc các trang tin khác nhau trong kênh có 3.000 tin. Thời gian trung bình qua ba lượt đo là từ 46,0 đến 47,9 ms, vẫn dưới 80 ms. Trên 27 endpoint GET, cả 2.970 request đều thành công.

#### Độ tin cậy của kênh realtime

Trong phép thử với hai phiên Socket.IO, đầu nhận ghi nhận đúng 200/200 tin và đầu gửi nhận đủ 200 xác nhận, đạt KPI-04. Khi chủ động ngắt kết nối năm lần, đầu nhận lấy lại đủ 50 tin đã bỏ lỡ từ lịch sử, tổng cộng vẫn đủ 200/200 tin. Điều kiện đo và số liệu chi tiết nằm ở Phụ lục F, từ Bảng F.11 đến Bảng F.15.

### 6.5. Quản lý defect

Defect được ghi trên GitHub Issues. Mẫu ghi lỗi của repository gồm mức độ, môi trường, cách tái hiện, kết quả mong đợi và kết quả thực tế. Sau khi sửa, thành viên còn lại kiểm tra lại tình huống phát sinh lỗi và các thao tác liên quan trước khi đóng issue. Đến ngày 30/12/2026, có 23 issue yêu cầu sửa lỗi hoặc khắc phục vấn đề về chất lượng, đếm theo tiêu đề, và 22 issue đã đóng. Trong các issue đang mở, không có defect mức Critical hoặc Blocker. Các lỗi thông báo lặp, phiên đăng nhập bị từ chối và thanh công cụ che nội dung đều có regression test đi kèm. Các lỗi tiêu biểu và thay đổi mã nguồn tương ứng nằm ở Bảng F.2.

#### Lỗi gửi thông báo lặp khi khôi phục tiến trình

Khi tiến trình xử lý khoảnh khắc bị ngắt rồi khởi động lại, dịch vụ thông báo đẩy từng bị gọi hai lần. Nhóm sửa lỗi và viết integration test để kiểm tra riêng ba điều kiện sau khi khởi động lại tiến trình. Khoảnh khắc phải chuyển sang trạng thái sẵn sàng, hộp thư của người nhận chỉ có một bản ghi và dịch vụ gửi thông báo đẩy chỉ được gọi một lần. Nếu chỉ xem giao diện hộp thư, hai lần gọi dịch vụ bên ngoài có thể không được phát hiện.

Bản sửa xử lý riêng từng người nhận theo khóa chống trùng, nên thông báo đã tồn tại không được phát lại. Integration test này chạy với PostgreSQL trong chặng 3 của CI.

#### Lỗi từ chối phiên vừa cấp

Bộ nghiệm thu phát hiện thêm một lỗi ở luồng tài khoản. Khi người dùng kích hoạt tài khoản hoặc đặt lại mật khẩu, máy chủ thu hồi các phiên cũ rồi cấp phiên mới. Thời điểm cấp trong access token chỉ chính xác đến giây. Nếu hai thao tác diễn ra trong cùng một giây, phiên mới bị xem là phiên cũ và yêu cầu tiếp theo nhận HTTP 401. Tài khoản từng bị quản trị viên thu hồi phiên có thể gặp tình trạng này trong tối đa 15 phút.

Nhóm bổ sung thời điểm cấp tính đến mili giây vào access token và tách mốc đổi mật khẩu khỏi mốc thu hồi của quản trị viên. Phiên được cấp trước khi đổi mật khẩu vẫn bị từ chối. Bản sửa nằm trong PR số 298. Thành viên còn lại đã duyệt bản sửa trước khi hợp nhất vào develop, kèm ba unit test và một API test để ngăn lỗi tái diễn.

## Phụ lục F. Hồ sơ kiểm thử

#### Độ phủ dòng theo phân hệ

Nhóm sử dụng tệp index.html của gói backend-coverage-html, mã 17357073246. Với phân hệ có thư mục con, nhóm cộng riêng số dòng đã thực thi và tổng số dòng của các thư mục, sau đó tính tỷ lệ. Cách tính này tránh việc một tệp ngắn có trọng số ngang với một dịch vụ gồm nhiều dòng.

**Bảng F.1. Độ phủ dòng từng phân hệ trên nhánh chính**

| Phân hệ | Dòng đã chạy | Tổng số dòng | Độ phủ |
| --- | --- | --- | --- |
| admin | 261 | 272 | 95,96% |
| auth | 868 | 1044 | 83,14% |
| calls | 262 | 311 | 84,24% |
| chat | 485 | 685 | 70,80% |
| circle-tools | 1867 | 2106 | 88,65% |
| circles | 509 | 595 | 85,55% |
| health | 20 | 24 | 83,33% |
| mail | 39 | 42 | 92,86% |
| moderation | 198 | 209 | 94,74% |
| moments | 216 | 277 | 77,98% |
| notifications | 424 | 507 | 83,63% |
| storage | 491 | 599 | 81,97% |
| support | 89 | 95 | 93,68% |
| Tổng 13 phân hệ | 5.729 | 6.766 | 84,67% |

#### Theo dõi lỗi

Các lỗi tiêu biểu và thay đổi mã nguồn tương ứng được tổng hợp ở Bảng F.2.

**Bảng F.2. Đối chiếu lỗi với thay đổi mã nguồn**

| Hiện tượng | Cách tái hiện | Mã sửa | Tình trạng |
| --- | --- | --- | --- |
| Không khởi tạo được dịch vụ vòng quay | Khởi động Backend sau khi tách dịch vụ. | 8c59d352 | Đã sửa trong mã |
| Xử lý hai lần khi chạm đổi khung hình | Chạm vào khung hình nhỏ trên di động. | 8a609101 | Đã bỏ thao tác trùng |
| Thẻ cuộc gọi giữ màu của chủ đề cũ | Đổi màu Circle và mở lại tin cuộc gọi. | e9a36bd0 | Đã sửa trong mã |
| Bỏ qua integration test ảnh trên CI | Chạy khi thiếu cơ sở dữ liệu kiểm thử. | PR 295 | Đã sửa, chạy với PostgreSQL ở chặng 3 |
| Thông báo đẩy được gọi lặp | Ngắt sau khi ghi hộp thư và thử lại tác vụ. | PR 295 | Đã phát hành trong 1.2.0 |
| Phiên vừa cấp bị từ chối sau khi kích hoạt hoặc đặt lại mật khẩu | Chạy API-01A và API-03A trên mã e3602e52. | PR 298 | Đã phát hành trong 1.2.0 |

#### Thời gian phản hồi của từng đường dẫn

Nhóm đo thời gian trung bình (TB) và p95 của 27 đường dẫn GET có chung tiền tố /api/v1/, ở mức 10 và 20 kết nối đồng thời. Kết quả ở Bảng F.3 tính bằng mili giây.

**Bảng F.3. Thời gian phản hồi của 27 đường dẫn GET**

| Đường dẫn | TB 10 | p95 10 | TB 20 | p95 20 |
| --- | --- | --- | --- | --- |
| health | 15,46 | 23,02 | 25,78 | 41,55 |
| auth/me | 22,11 | 27,83 | 47,29 | 70,19 |
| auth/sessions | 22,52 | 28,37 | 34,68 | 46,63 |
| circles | 12,94 | 15,74 | 28,56 | 45,54 |
| circles/home-summary | 54,35 | 72,19 | 91,46 | 131,96 |
| circles/id | 54,50 | 79,36 | 85,02 | 125,58 |
| circles/id/members | 41,01 | 53,23 | 103,23 | 140,52 |
| channels/id/messages | 109,19 | 165,60 | 229,07 | 358,17 |
| channels/id/pins | 41,57 | 58,21 | 71,14 | 96,41 |
| moments/feed | 42,87 | 60,08 | 64,99 | 94,99 |
| moments/me | 33,05 | 63,76 | 44,75 | 56,72 |
| moments/circle/id | 34,34 | 48,12 | 66,00 | 77,86 |
| circles/id/calls/history | 34,13 | 46,42 | 59,72 | 84,24 |
| circles/id/calls/active | 42,80 | 162,45 | 57,20 | 67,82 |
| circles/id/albums | 27,96 | 48,50 | 49,27 | 71,37 |
| circles/id/wheels | 35,15 | 46,86 | 64,04 | 91,46 |
| circles/id/wheels/folders | 25,35 | 36,21 | 51,25 | 73,73 |
| circles/id/planning-sheets | 57,13 | 90,75 | 85,12 | 118,98 |
| circles/id/calendar-events | 57,19 | 96,65 | 89,50 | 120,82 |
| circles/id/polls | 53,90 | 84,51 | 86,19 | 115,28 |
| circles/id/anonymous-posts | 31,29 | 50,17 | 49,92 | 66,90 |
| circles/id/live-locations | 35,16 | 55,71 | 53,73 | 85,18 |
| circles/id/meeting-point | 25,46 | 38,94 | 46,91 | 78,61 |
| circles/id/media-hub | 24,96 | 45,15 | 57,96 | 98,26 |
| notifications | 20,99 | 32,98 | 29,45 | 38,25 |
| notifications/unread-count | 17,30 | 22,81 | 32,26 | 43,38 |
| support | 18,88 | 29,32 | 35,56 | 47,46 |

Trong 2.970 yêu cầu ở phiên bản 1.1.2, tất cả phản hồi đều có mã thành công. Giá trị trung bình của 27 đường dẫn là 36,73 ms ở mức 10 kết nối và 64,45 ms ở mức 20 kết nối. Nếu chỉ lấy trung bình toàn bộ đường dẫn, kết quả sẽ che khuất thời gian lấy tin nhắn. Vì vậy, nhóm giữ nguyên ba thao tác đã chọn để kết luận KPI-03.

Ở phép thử phân quyền và dữ liệu đầu vào, mọi yêu cầu đều nhận mã phản hồi đúng dự kiến (Bảng F.4).

**Bảng F.4. Kiểm thử API theo vai trò và dữ liệu đầu vào**

| Nhóm test case | Thao tác | Kết quả |
| --- | --- | --- |
| Quản trị | Phiên, thống kê, tài khoản, Circle, nhật ký, hỗ trợ và kiểm duyệt. | 7/7 trả về HTTP 200. |
| Tạo và tương tác | Gửi hỗ trợ, tạo bình chọn, bỏ phiếu, lập bảng, đăng ẩn danh, tạo lịch. | 6/6 trả về HTTP 201. |
| Ngoài phạm vi quyền | Đọc tin, thành viên, bình chọn, lịch, ảnh, kế hoạch, album, thống kê quản trị và gửi tin. | 9/9 bị từ chối với HTTP 403. |
| Thiếu dữ liệu | Truy vấn tệp thiếu địa chỉ và yêu cầu hồ sơ khi chưa đăng nhập. | HTTP 400 và 401. |

#### Kiểm tra lặp lại ba thao tác cốt lõi

Sau khi kết thúc các bộ kiểm thử tự động, nhóm đo thêm 330 yêu cầu. Lúc này trong kênh đã có thêm các tin của phép thử chuyển tin. Nhóm giữ nguyên cách chia số yêu cầu và số kết nối ở mỗi mức tải.

**Bảng F.5. Thời gian trung bình khi đo lặp lại**

| Chức năng | 10 kết nối | 20 kết nối |
| --- | --- | --- |
| Danh sách Circle | 24,47 ms | 33,99 ms |
| Hồ sơ tài khoản | 52,01 ms | 73,08 ms |
| Lịch sử tin nhắn | 136,00 ms | 159,52 ms |
| Trung bình ba thao tác | 70,83 ms | 88,87 ms |

Trong cả hai lần đo phiên bản 1.1.2, thao tác lấy lịch sử tin nhắn có thời gian phản hồi trung bình cao nhất. Giá trị trung bình chung ở 20 kết nối đều vượt 80 ms. Do số tin trong kênh và tải nền thay đổi, nhóm sử dụng kết quả này để kiểm tra lại kết luận đạt hoặc chưa đạt, không quy mức chênh lệch cho một thay đổi cụ thể của mã nguồn.

#### Đối chiếu độ phủ dòng theo phiên bản

Nhóm cộng số dòng đã thực thi và tổng số dòng của các thư mục con trong từng phân hệ trước khi tính tỷ lệ. Bảng F.6 sử dụng kết quả của lượt 50605100561 trên main và lượt 52689679184 của phiên bản 1.2.0. Độ phủ toàn máy chủ còn bao gồm mã nằm ngoài 13 phân hệ.

**Bảng F.6. Độ phủ dòng của các phân hệ máy chủ trên hai phiên bản**

| Phân hệ | 1.1.2 | Dòng đã chạy / tổng dòng ở 1.2.0 | 1.2.0 |
| --- | --- | --- | --- |
| admin | 95,96% | 261 / 272 | 95,96% |
| auth | 83,14% | 876 / 1052 | 83,27% |
| calls | 84,24% | 320 / 349 | 91,69% |
| chat | 70,80% | 494 / 693 | 71,28% |
| circle-tools | 88,65% | 1861 / 2100 | 88,62% |
| circles | 85,55% | 509 / 589 | 86,42% |
| health | 83,33% | 23 / 26 | 88,46% |
| mail | 92,86% | 39 / 42 | 92,86% |
| moderation | 94,74% | 198 / 209 | 94,74% |
| moments | 77,98% | 252 / 277 | 90,97% |
| notifications | 83,63% | 426 / 507 | 84,02% |
| storage | 81,97% | 492 / 598 | 82,27% |
| support | 93,68% | 89 / 95 | 93,68% |

Cả 13 phân hệ ở phiên bản 1.2.0 đều đạt ngưỡng 70%. Phân hệ trò chuyện có độ phủ thấp nhất với 494/693 dòng (71,28%). Do mã nguồn đã thay đổi giữa hai lần chạy, nhóm đối chiếu đồng thời tỷ lệ và số dòng thực thi.

Phạm vi kiểm thử tự động

Mỗi use case có hai tình huống nghiệm thu, tổng cộng 66 tình huống. Để tính tỷ lệ tự động hóa, nhóm đếm một lần cho mỗi tình huống có kịch bản kiểm tra đủ kết quả mong đợi, không dùng số lượt Jest. Tệp tests/api/acceptance.cjs kiểm tra 65 mã API và tests/e2e/call-audio.spec.ts kiểm tra E2E-19A. Tỷ lệ tự động hóa là 66/66, tương ứng 100%. Kết quả từng mã nằm trong tệp docs/evidence/testing/acceptance-results.csv.

#### Negative test và boundary test theo yêu cầu

Bên cạnh 66 tình huống trên, nhóm xác định thêm các điều kiện ngoại lệ và điều kiện biên cần đối chiếu khi nghiệm thu (Bảng F.7).

**Bảng F.7. Tình huống nghiệm thu bổ sung theo user story**

| Mã | Chức năng | Điều kiện thử | Kết quả mong đợi |
| --- | --- | --- | --- |
| US-01 | Xác thực | Nhập mã OTP đã hết hạn. | Không kích hoạt tài khoản bằng mã cũ. |
| US-02 | Mời vào nhóm | Mở lại liên kết mời khi người dùng đã là thành viên. | Không tạo hai bản ghi thành viên. |
| US-03 | Duyệt yêu cầu | Thành viên không có quyền thực hiện phê duyệt. | Yêu cầu không làm thay đổi danh sách thành viên. |
| US-04 | Trả lời tin | Tham chiếu một tin thuộc kênh khác. | Từ chối gửi, không phát sự kiện đến kênh. |
| US-05 | Đã xem | Một người mở lại cùng tin nhắn. | Danh sách người đọc không lặp tài khoản. |
| US-06 | Khoảnh khắc | Chọn cả nhóm hợp lệ và nhóm không có quyền đăng. | Không để lộ ảnh trong nhóm ngoài quyền. |
| US-07 | Cuộc gọi | Một bên từ chối quyền camera. | Không truyền hình ảnh khi chưa được phép. |
| US-08 | Bình chọn | Gửi lựa chọn sau hạn chót. | Giữ nguyên số phiếu đã chốt. |
| US-09 | Lịch lặp | Thay đổi xác nhận của buổi thứ hai. | Phản hồi buổi đầu không đổi. |
| US-10 | Vị trí | Dừng chia sẻ rồi kiểm tra ở thiết bị còn lại. | Thiết bị còn lại không nhận vị trí mới. |
| US-11 | Kế hoạch | Cập nhật ô của bảng thuộc nhóm ngoài quyền. | Nội dung bảng đích được giữ nguyên. |
| US-12 | Ẩn danh | Người ngoài nhóm mở bài viết. | Không trả nội dung bài viết. |
| US-13 | Thông báo | Chấp nhận lời mời gửi cho một tài khoản khác. | Từ chối và không thêm thành viên. |
| US-14 | Hỗ trợ | Người dùng đọc yêu cầu của tài khoản khác. | Không trả nội dung trao đổi của tài khoản khác. |
| US-15 | Quản trị | Gửi yêu cầu với phiên đã bị thu hồi. | Từ chối thao tác quản trị. |

#### Truy vết từ UC-01 đến UC-17

Mỗi use case ứng với ít nhất một user story và một dòng kiểm thử trong tệp dịch vụ tương ứng, đối chiếu tại mã e3602e52 (Bảng F.8).

**Bảng F.8. Truy vết tài khoản, Circle, khoảnh khắc và nhắn tin**

| Mã | Use case | Yêu cầu | Phân hệ và dòng |
| --- | --- | --- | --- |
| UC-01 | Đăng ký | US-01 | auth · 362 |
| UC-02 | Đăng nhập | US-16 | auth · 231 |
| UC-03 | Khôi phục mật khẩu | US-16 | auth · 435 |
| UC-04 | Quản lý hồ sơ cá nhân | US-18 | auth · 460 |
| UC-05 | Đổi mật khẩu và quản lý phiên | US-17, US-23 | auth · 849 |
| UC-06 | Tìm người dùng | US-18 | auth · 1073 |
| UC-07 | Tạo Circle mới | US-02 | circles · 97 |
| UC-08 | Mời thành viên vào Circle | US-24 | circles · 673 |
| UC-09 | Tham gia Circle | US-03, US-25 | circles · 490 |
| UC-10 | Duyệt yêu cầu và quản lý thành viên | US-03 | circles · 857 |
| UC-11 | Cập nhật thông tin và thiết lập Circle | US-19, US-26 | circles · 382 |
| UC-12 | Chuyển quyền sở hữu Circle | US-19 | circles · 813 |
| UC-13 | Rời khỏi Circle | US-20 | circles · 789 |
| UC-14 | Giải tán Circle | US-19 | circles · 1127 |
| UC-15 | Đăng và xem khoảnh khắc | US-06 | moments · 72 |
| UC-16 | Xem và tương tác khoảnh khắc | US-27 | moments · 411 |
| UC-17 | Nhắn tin nhóm đa phương tiện | US-04 | chat · 154 |

#### Truy vết từ UC-18 đến UC-33

Các use case về tra cứu, cuộc gọi, tiện ích và quản trị được truy vết ở Bảng F.9. Với UC-21, unit test kiểm tra việc bỏ phiếu và tính tỷ lệ, còn điều kiện từ chối phiếu sau khi đóng do API-21B kiểm tra.

**Bảng F.9. Truy vết tra cứu, cuộc gọi, tiện ích và quản trị**

| Mã | Use case | Yêu cầu | Phân hệ và dòng |
| --- | --- | --- | --- |
| UC-18 | Quản lý và tra cứu tin nhắn | US-05, US-28, US-29 | chat · 689 |
| UC-19 | Gọi thoại, video nhóm | US-07 | calls · 160 |
| UC-20 | Quản lý kho lưu trữ | US-10, US-30 | circle-tools · 350 |
| UC-21 | Tạo và tham gia bình chọn | US-08 | circle-tools · 2233 |
| UC-22 | Tạo và tham gia vòng quay | US-11, US-31 | circle-tools · 539 |
| UC-23 | Quản lý lịch sự kiện và phản hồi | US-09, US-32 | circle-tools · 1506 |
| UC-24 | Quản lý bảng kế hoạch | US-11, US-33 | circle-tools · 1909 |
| UC-25 | Chia sẻ vị trí trực tiếp | US-10 | circle-tools · 2133 |
| UC-26 | Gửi bài viết ẩn danh | US-12 | circle-tools · 1062 |
| UC-27 | Quản lý thông báo | US-13 | notifications · 167 |
| UC-28 | Báo cáo vi phạm | US-21 | moderation · 107 |
| UC-29 | Gửi và theo dõi yêu cầu hỗ trợ | US-14 | support · 55 |
| UC-30 | Xem thống kê tăng trưởng | US-22 | admin · 61 |
| UC-31 | Quản lý người dùng và Circle | US-15, US-34 | admin · 156 |
| UC-32 | Kiểm duyệt báo cáo và xem nhật ký | US-15 | moderation · 202 |
| UC-33 | Phản hồi yêu cầu hỗ trợ | US-35 | support · 85 |

#### Kết quả theo cấu hình trình duyệt

Nhóm chạy kiểm thử trình duyệt bằng Chromium, cấu hình máy tính và Pixel 7 mô phỏng. Mỗi kịch bản có dữ liệu riêng trên PostgreSQL và Redis. Cuộc gọi sử dụng nguồn phát thử của trình duyệt. Ở lượt CI 52689679184 ngày 30/12/2026, cả 24 kịch bản đều đạt trên hai cấu hình và không có test case chạy lại tự động (Bảng F.10).

**Bảng F.10. Kết quả kiểm thử trình duyệt theo kịch bản**

| Kịch bản | Máy tính | Pixel 7 | Nội dung đối chiếu |
| --- | --- | --- | --- |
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
| toolbar-overlap L14 | Đạt | Đạt | Thanh công cụ không che nội dung |
| call-window L24 | Đạt | Đạt | Thu nhỏ cuộc gọi, nhắn tin và chuyển trang |
| call-window L79 | Đạt | Đạt | Cửa sổ gọi luôn nổi |
| call-window L109 | Đạt | Đạt | Bố cục cuộc gọi hai và ba người |
| call-window L149 | Đạt | Đạt | Tám người trong một cuộc gọi |
| call-relay L6 | Đạt | Đạt | Gọi khi chỉ dùng được TURN |
| session-end L4 | Đạt | Đạt | Đóng kết nối khi đăng xuất |

#### Diễn biến độ phủ dòng

Ngày 06/12/2026, báo cáo độ phủ ghi nhận 3.771/5.256 dòng được thực thi, tương ứng 71,74%. Đến ngày 20/12, tổng số dòng cần kiểm thử tăng thêm 1.901 dòng, trong khi số dòng được thực thi tăng 2.226 dòng. Độ phủ tăng 12,05 điểm phần trăm. Do mã nguồn thay đổi giữa hai lần đo, chênh lệch này phản ánh cả phần chức năng bổ sung và phần kiểm thử được cập nhật.

#### Thử nghiệm thời gian phản hồi

Theo biên bản ngày 06/12, nhóm đo tại máy cục bộ trên đường dẫn /api/v1/auth/me. p95 là mốc thời gian mà khoảng 95% yêu cầu hoàn tất trong khoảng đó. Kết quả nằm ở Bảng F.11.

**Bảng F.11. Kết quả đo độ trễ theo tải ngày 06/12/2026**

| Điều kiện | Kết nối | Yêu cầu | TB (ms) | p95 (ms) | Lỗi |
| --- | --- | --- | --- | --- | --- |
| Khởi động | 20 | 400 | 30,94 | 84,18 | 0 |
| Ổn định | 10 | 500 | 9,43 | 22,74 | 0 |

Ở lượt đầu, giá trị trung bình là 30,94 ms và p95 vượt 80 ms. Phép đo này thực hiện trên một đường dẫn. Kết luận về KPI-03 dựa trên ba thao tác lấy danh sách Circle, hồ sơ và lịch sử tin nhắn ở Bảng F.12.

#### Đo lại trên phiên bản 1.1.2

Ngày 21/12/2026, nhóm tạo môi trường thử nghiệm độc lập từ mã a70d2edf, sử dụng PostgreSQL 16 và Redis 7 trên Docker. Nhóm chuẩn bị ba tài khoản người dùng, trong đó hai tài khoản thuộc cùng một Circle và một tài khoản nằm ngoài nhóm. Tài khoản quản trị được tạo riêng. Toàn bộ dữ liệu này phục vụ kiểm thử kỹ thuật.

Nhóm đo từ khi ứng dụng kiểm thử bắt đầu gửi yêu cầu HTTP đến khi đọc xong nội dung phản hồi. Mỗi đường dẫn được gọi thử một lần trước khi đo, sau đó thực hiện 50 yêu cầu với 10 kết nối đồng thời và 60 yêu cầu với 20 kết nối đồng thời. Mỗi kết nối gửi yêu cầu tiếp theo khi đã nhận phản hồi của yêu cầu trước.

Trong lần chạy liên tục ban đầu, máy chủ trả về HTTP 429 khi số yêu cầu vượt giới hạn. Nhóm giữ nguyên cấu hình giới hạn, chia các đường dẫn thành từng đợt và chờ 62 giây giữa các đợt. Kết quả của lần vượt giới hạn được ghi nhận riêng với phép đo thời gian xử lý yêu cầu hợp lệ. Thời gian phản hồi của ba thao tác cốt lõi nằm ở Bảng F.12.

**Bảng F.12. Thời gian phản hồi trung bình của ba thao tác cốt lõi**

| Thao tác | 10 kết nối | 20 kết nối |
| --- | --- | --- |
| Lấy danh sách Circle | 12,94 ms | 28,56 ms |
| Lấy hồ sơ tài khoản | 22,11 ms | 47,29 ms |
| Lấy lịch sử tin nhắn | 109,19 ms | 229,07 ms |
| Trung bình ba thao tác | 48,08 ms | 101,64 ms |

Ở mức 10 kết nối, giá trị trung bình chung đạt yêu cầu nhưng riêng thao tác lấy tin nhắn mất 109,19 ms. Khi tăng lên 20 kết nối, trung bình ba thao tác vượt ngưỡng 80 ms. Từ kết quả này, nhóm xác định luồng lấy tin nhắn cần được ưu tiên kiểm tra. Do một số lượt đo chạy cùng thời điểm với kiểm thử tự động trên cùng máy, cần giữ cố định tải nền khi so sánh các phương án tối ưu. Bảng F.5 trình bày kết quả đo lặp lại.

#### Kiểm tra việc gửi, nhận và xác nhận tin nhắn

Nhóm mở hai kết nối Socket.IO bằng hai tài khoản thuộc cùng Circle. Người gửi tạo lần lượt 200 tin nhắn qua API. Sau khi nhận sự kiện chat:message, ứng dụng kiểm thử ở đầu nhận gửi sự kiện chat:read kèm mã tin. Đầu gửi ghi nhận sự kiện chat:user-read và đối chiếu mã với kết quả API trả về.

Kết quả ghi nhận 200 mã tin khác nhau ở đầu gửi, 200 mã trùng khớp ở đầu nhận và 200 xác nhận quay về đầu gửi. Tỷ lệ đối chiếu thành công là 200/200, đạt 100%. Trong phép thử này, ứng dụng nhận tự động xác nhận sau khi nhận sự kiện. Kết quả phản ánh việc truyền dữ liệu qua hai phiên, không biểu thị thời gian một người đọc nội dung.

#### Integration test và kiểm tra sau khi sửa

Nhóm cấu hình cơ sở dữ liệu thử nghiệm để chạy integration test xử lý khoảnh khắc. Kịch bản chủ động ngắt tiến trình sau khi ghi thông báo, sau đó khởi tạo lại tiến trình và tiếp tục xử lý. Cơ sở dữ liệu chỉ có một thông báo, trong khi hàm gửi thông báo đẩy được gọi hai lần.

Khi xử lý theo lô, thao tác ghi loại bỏ bản ghi trùng nhưng bước phát thông báo vẫn duyệt danh sách đầu vào. Nhóm thử điều chỉnh để những thông báo cần khôi phục sau gián đoạn được xử lý riêng theo khóa chống trùng của từng người nhận. Nếu thông báo đã tồn tại, dịch vụ trả về bản ghi cũ trước khi thực hiện thao tác phát. Sau điều chỉnh, toàn bộ test case đều đạt (Bảng F.13).

**Bảng F.13. Kết quả kiểm thử Backend trước và sau điều chỉnh**

| Môi trường | Đạt | Lỗi | Bỏ qua | Phủ dòng |
| --- | --- | --- | --- | --- |
| CI trên main, 20/12 | 596 | 0 | 1 | 83,79% |
| Cục bộ, mã phát hành | 596 | 1 | 0 | 84,35% |
| Cục bộ, bản sao đã sửa | 597 | 0 | 0 | 84,35% |

Cùng mức độ phủ 84,35%, hai lần chạy tại máy cục bộ cho kết quả khác nhau. Chính việc kiểm tra số lần gọi hàm gửi thông báo giúp phát hiện sai sót mà phép đếm số bản ghi trong cơ sở dữ liệu chưa thể hiện. Bản vá sau đó được rà soát và hợp nhất vào develop qua PR số 295.

#### Kiểm tra trên Web và thiết bị di động

Nhóm chạy các bộ kiểm thử của gói dùng chung, Web và ứng dụng di động. Kết quả tương ứng là 31/31, 5/5 và 23/23 test case đạt. Quá trình xây dựng Web, Backend và kiểm tra kiểu dữ liệu của ứng dụng di động đều thành công.

Trên Chromium, nhóm mở 15 đường dẫn ở kích thước 1.366 × 830 và 15 lượt tương ứng theo cấu hình Pixel 7. Cả 30 lượt đều trả về trang, không ghi nhận lỗi JavaScript chưa xử lý hoặc chiều rộng tài liệu vượt khung nhìn. Khi chưa có phiên quản trị, đường dẫn /admin chuyển về trang đăng nhập quản trị. Ở màn hình vị trí, ứng dụng hiển thị thông báo khi trình duyệt chưa được cấp quyền. Phép thử giao diện Web trên màn hình hẹp được thống kê riêng với kiểm thử mã ứng dụng di động.

#### Kiểm tra bản điều chỉnh trên nhánh develop

Ngày 21/12/2026, nhóm tạo bản sao từ mã 25401b00 trên nhánh develop. Mã nguồn này khác mã a70d2edf trên nhánh chính nên số trường hợp kiểm thử giữa hai bản có khác biệt. Nhóm sử dụng Node.js 24.14.0, NestJS 11.2.14, Next.js 16.5.3, React 19.2.3 và Expo 58.1.4. Các phép kiểm tra trên bản sao này đều đạt (Bảng F.14).

**Bảng F.14. Kiểm tra sau khi điều chỉnh trên nhánh develop**

| Thành phần | Nội dung | Kết quả |
| --- | --- | --- |
| Máy chủ | Jest và PostgreSQL | 56 bộ, 570 test case đạt. Độ phủ dòng đạt 83,77%. |
| Gói dùng chung | Quy tắc xử lý dữ liệu | 31/31 test case đạt. |
| Web | Chia sẻ bình chọn và đồng bộ Circle | 7/7 test case đạt. Bản dựng Next.js thành công. |
| Ứng dụng di động | Xử lý ảnh, tải tệp, kết nối và xác thực | 23/23 test case đạt. Kiểm tra kiểu thành công. |
| Trình duyệt | 15 đường dẫn ở hai kích thước và 6 trang quản trị | 30 lượt mở trang và 6 lượt mở trang quản trị đều thành công. |
| Phân quyền | Thiếu phiên, sai dữ liệu hoặc thiếu quyền | Một phản hồi 401, một phản hồi 400 và chín phản hồi 403 đúng dự kiến. |

Ở lần đầu, nhóm chuẩn bị 50 tin nhắn trong kênh. Sau khi gửi thêm 200 tin, nhóm đo lại ba thao tác chính để xem thời gian phản hồi khi lịch sử tăng lên 250 tin. Mỗi thao tác được thực hiện 50 lần ở mức 10 kết nối và 60 lần ở mức 20 kết nối. Kết quả ở Bảng F.15 tính bằng mili giây.

**Bảng F.15. Thời gian phản hồi trên bản điều chỉnh theo số tin trong kênh**

| Thao tác | 50 tin, 10 kết nối | 50 tin, 20 kết nối | 250 tin, 10 kết nối | 250 tin, 20 kết nối |
| --- | --- | --- | --- | --- |
| Danh sách Circle | 11,85 | 20,27 | 15,57 | 18,52 |
| Hồ sơ tài khoản | 24,53 | 34,04 | 17,21 | 23,35 |
| Lịch sử tin nhắn | 36,84 | 47,69 | 34,03 | 47,45 |
| Trung bình | 24,41 | 34,00 | 22,27 | 29,78 |

Trong hai lần đo, trung bình của cả ba thao tác đều dưới 80 ms. Các kết nối cùng truy cập một nhóm và cùng đọc một trang tin nhắn. Khi nhiều người đọc ở các vị trí khác nhau, hệ thống phải thực hiện các truy vấn riêng. Do đó, nhóm chỉ kết luận đối với điều kiện đã đo.

Khi mở trang tổng hợp, mỗi kết nối cần lấy sự kiện, bình chọn, cuộc gọi, vị trí và thông báo. Ở 20 kết nối, thời gian phản hồi trung bình của đường dẫn này là 101,22 ms. Nhóm cho phép các yêu cầu cùng tài khoản, cùng danh sách Circle và cùng ngày dùng chung phần đọc dữ liệu đang thực hiện. Sau khi điều chỉnh, kết quả đo riêng là 32,09 ms ở 10 kết nối và 39,24 ms ở 20 kết nối. Nhóm kiểm tra thêm hai tài khoản cùng tham gia một Circle để bảo đảm số thông báo chưa đọc được truy vấn riêng cho từng người.

Sau khi kiểm tra riêng từng thao tác, nhóm chạy lại 27 đường dẫn. Trong 2.970 yêu cầu, nhóm không ghi nhận phản hồi lỗi. Thời gian trung bình ở mức 10 và 20 kết nối lần lượt là 23,57 ms và 38,07 ms. Đường dẫn có giá trị trung bình cao nhất là lịch sử cuộc gọi với 75,76 ms ở 20 kết nối. p95 của thao tác này là 108,64 ms. Kết quả đạt chỉ tiêu trung bình vẫn có thể đi kèm một số lượt chờ lâu hơn 80 ms.

Nhóm kiểm tra mã Web và ứng dụng di động bằng ESLint, đồng thời xuất thành công hai gói JavaScript cho Android và iOS. Cả hai lần kiểm tra mã đều không ghi nhận lỗi hoặc cảnh báo. Riêng thư viện hiệu ứng kính, camera kép và cuộc gọi được phép nạp đồng bộ tại vị trí kiểm tra khả năng hỗ trợ của thiết bị.

#### Kiểm tra khôi phục tin nhắn sau khi mất kết nối

Nhóm chia 200 tin thành năm đợt. Trong mỗi đợt, bên nhận ngắt kết nối sau tin thứ 10. Bên gửi tiếp tục gửi 10 tin, sau đó bên nhận kết nối lại, tham gia kênh và truy vấn 30 tin gần nhất. Chương trình đối chiếu mã của từng tin đã bỏ lỡ trước khi gửi xác nhận đã đọc.

Bên nhận ghi nhận 150 tin trực tiếp và tìm lại đủ 50 tin trong lịch sử. Tổng cộng có 200 mã khác nhau và bên gửi nhận đủ 200 xác nhận. Trong trường hợp này, việc lấy lại tin phụ thuộc vào thao tác đọc lịch sử của ứng dụng. Thử nghiệm mô phỏng việc ngắt phiên Socket.IO tại máy cục bộ.

Kết quả kiểm thử trên trình duyệt

Ở lần đầu, nhóm ghi nhận 15/32 lượt đạt. Một số kịch bản tìm tên thành viên cũ hoặc dùng chung tài khoản nên bị giới hạn đăng nhập. Nhóm tách dữ liệu theo kịch bản, đối chiếu lại giao diện và chờ máy chủ xác nhận đã vào kênh trước khi gửi tin. Khi chạy lại trên bản điều chỉnh từ e3602e52, cả 16 kịch bản đều đạt trên từng cấu hình trình duyệt. Kịch bản call-audio được bổ sung sau đó, nâng số kịch bản lên 17. Kịch bản thứ 18, kiểm tra thanh công cụ che nội dung, được bổ sung ngày 27/12/2026. Sáu kịch bản về cuộc gọi và đăng xuất được bổ sung ở PR số 305, nâng tổng số lên 24.

Nghiệm thu tự động 66 tình huống

Ngày 26/12/2026, nhóm chạy bộ nghiệm thu theo 66 test case nghiệm thu. Có 65 tình huống gửi yêu cầu HTTP và nhận sự kiện Socket.IO từ máy chủ đang chạy với PostgreSQL và Redis riêng. E2E-19A chạy bằng hai trình duyệt và yêu cầu số gói âm thanh gửi, nhận ở mỗi phía đều tăng trong lúc gọi.

Trên mã e3602e52, API-01A và API-03A không đạt vì phiên vừa cấp bị từ chối. Sau khi sửa lỗi, nhóm chạy lại toàn bộ và ghi nhận 66/66 tình huống đạt. Kết quả giữ nguyên ở các lần chạy lặp lại. Jest phía máy chủ đạt 602/602 test case, gồm ba regression test mới. Playwright đạt 17/17 kịch bản trên cấu hình máy tính và 17/17 trên cấu hình Pixel 7.

Khi chạy gộp hai cấu hình trình duyệt, ba lượt bị dừng do vượt giới hạn 600 yêu cầu mỗi phút từ cùng một địa chỉ. Nhóm giữ nguyên giới hạn và chạy riêng từng cấu hình. Bộ nghiệm thu và Playwright sau đó đạt toàn bộ trên GitHub Actions của PR số 298 (lượt 51938827577). Trên mã 1ed010aa của develop ngày 27/12/2026, lượt 52122433616 tiếp tục đạt 65/65 tình huống API và 36/36 lượt Playwright, gồm 18 kịch bản trên mỗi cấu hình. Trên mã 5165865e của main ngày 30/12/2026, lượt 52689679184 đạt 65/65 tình huống API và 48/48 lượt Playwright.

#### Kết quả CI của PR số 295

Tại mã e3602e52 của PR số 295, integration test xử lý khoảnh khắc đã chạy với PostgreSQL. Cả 599 test case máy chủ trong 57 bộ kiểm thử đều đạt. Độ phủ dòng là 6.057/7.176 (84,40%). Gói dùng chung có 31 test case đạt, Web có 7 và di động có 23. Tổng cộng 660/660 lượt kiểm thử ở chặng 3 thành công. Tệp ci-cd.yml không gọi Playwright trong lượt chạy này. Bảng F.6 đối chiếu độ phủ của 13 phân hệ trên hai phiên bản. Khi chạy lại riêng 10 bộ kiểm thử dịch vụ, nhóm ghi nhận 342/342 test case đạt. Các test case này có thể trùng với tập test case trên CI nên nhóm không cộng hai kết quả.

## Danh mục 66 tình huống nghiệm thu

[Kết quả từng mã](../evidence/testing/acceptance-results.csv) và [kết quả Playwright](../evidence/testing/playwright-results.csv).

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

## Dòng kiểm thử Jest theo use case

Các liên kết trỏ đến mã nguồn tại commit `e3602e52`.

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
