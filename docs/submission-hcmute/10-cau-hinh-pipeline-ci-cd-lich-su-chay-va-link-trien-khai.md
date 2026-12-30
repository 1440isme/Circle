**CẤU HÌNH PIPELINE, LỊCH SỬ TRIỂN KHAI VÀ MÔI TRƯỜNG**

Nội dung trích từ Chương 7 và Phụ lục G của [báo cáo tiểu luận](../thesis/BaoCao-TLCN-CIRCLE.docx), cập nhật ngày 31/12/2026.

## Chương 7. Triển khai CI/CD và vận hành

### 7.1. Pipeline CI/CD

Nhóm sử dụng GitHub Actions để kiểm tra thay đổi khi mở PR và khi cập nhật các nhánh được cấu hình. Pipeline gồm sáu chặng chính và chặng 3b, khai báo trong tệp ci-cd.yml (Hình 7.1). Sau khi kiểm tra tính toàn vẹn, bốn chặng 2, 3, 3b và 5 chạy song song. Cách chia chặng dựa trên mô hình quy trình triển khai của Humble và Farley [13].

**Bảng 7.1. Các chặng của pipeline**

| STT | Chặng | Công cụ | Điều kiện qua chặng |
| --- | --- | --- | --- |
| 1 | Integrity & Secrets | Script kiểm tra của dự án | Liên kết tài liệu hợp lệ, không có secret trong mã nguồn. |
| 2 | Typecheck & Lint | TypeScript, ESLint | 0 lỗi kiểu, 0 lỗi và 0 cảnh báo lint. |
| 3 | Unit & Integration Tests | Jest, Node.js test runner, PostgreSQL | 100% test pass, lưu báo cáo độ phủ. |
| 3b | API Acceptance & E2E | Node.js, Socket.IO, Playwright | 100% test pass với PostgreSQL và Redis riêng. |
| 4 | Production Build | npm, Next.js | Chặng 2, 3 và 3b đạt, build thành công. |
| 5 | Security Audit | npm audit | 0 lỗ hổng ở mọi mức trong thư viện phụ thuộc. |
| 6 | Deploy to VPS | SSH, Docker Compose | Chặng 4 và 5 đạt, chỉ chạy trên main, container ở trạng thái healthy. |

Hai phần của hệ thống được triển khai theo hai cách. Vercel theo dõi repository, tự xây dựng và triển khai Web khi có commit mới. Đối với máy chủ, chặng 6 kết nối VPS qua SSH, sao lưu cơ sở dữ liệu, giữ lại image đang chạy rồi mới dựng phiên bản mới bằng Docker Compose. Vì vậy, việc chặng xây dựng hoàn tất mới xác nhận mã nguồn biên dịch được. Để xác định phiên bản đã phục vụ người dùng, nhóm kiểm tra trạng thái triển khai của từng phần. Production Build chỉ bắt đầu khi các chặng kiểm tra đều đạt.

### 7.2. Số liệu vận hành pipeline

Nhóm tổng hợp các lượt chạy của riêng tệp ci-cd.yml từ ngày 06/12 đến ngày 30/12/2026. Mỗi mã lượt chạy được tính một lần. Các quy trình kiểm tra tài liệu, nhật ký AI và phân tích SonarQube Cloud độc lập được loại khỏi mẫu thống kê. Số liệu gồm cả các lượt chạy của PR số 298, 302, 303, 305, 307, 308 và 309.

**Bảng 7.2. Số liệu vận hành pipeline**

| Metric | Cam kết | Kết quả |
| --- | --- | --- |
| Số chặng của pipeline | ≥ 6 | 6 chặng chính và chặng 3b |
| Tỷ lệ lượt chạy thành công | ≥ 90% | 93,90% (200/213 lượt) |
| Số lần triển khai tự động | ≥ 10 | 147 (Web, trên Vercel) và 1 (API, trên VPS) |
| Thời gian từ commit đến khi lên staging | ≤ 15 phút | Trung vị 2,4 phút, tối đa 14,0 phút (Web, 24 lần hợp nhất vào develop). API mất 9 phút 52 giây |
| Giám sát sau triển khai | Monitoring và cảnh báo | Endpoint /api/v1/health và quy trình uptime.yml. Lượt chạy theo lịch 52753455531 trên nhánh main thành công |

### 7.3. Quản lý secret, phiên bản và rollback

Nhóm tách cấu hình môi trường khỏi mã nguồn. Các giá trị dùng để kết nối máy chủ được cung cấp qua cơ chế quản lý secret của GitHub Actions. Tệp cấu hình mẫu chỉ mô tả tên biến và cách thiết lập. Khi bàn giao môi trường, người quản lý cấp quyền riêng cho người phụ trách.

Đối với phiên bản 1.1.2, nhóm đối chiếu mã a70d2edf trên main với PR số 287. Từ PR số 305, việc sao lưu và rollback được viết thành script. Script backup-database.sh kiểm tra bản sao lưu trước khi lưu và giữ năm bản gần nhất. Script rollback.sh đưa máy chủ về image chạy trước đó, giữ nguyên dữ liệu hiện tại hoặc khôi phục dữ liệu từ một bản sao lưu.

Ngày 29/12/2026, nhóm diễn tập trên bản sao cục bộ của môi trường vận hành với 76 tài khoản thử nghiệm. Việc quay về phiên bản 1.1.2 mất 6 giây khi giữ dữ liệu hiện tại và 7 giây khi khôi phục cả dữ liệu, chưa tính thời gian dựng image. Sau khi rollback, người vận hành vẫn cần kiểm tra đăng nhập, truy cập nhóm và gửi tin trên hai thiết bị.

### 7.4. Giám sát sau triển khai

Điểm kiểm tra GET /api/v1/health truy vấn PostgreSQL và Redis, trả mã HTTP 503 khi một trong hai dịch vụ ngừng hoạt động. Docker dùng đường dẫn riêng /api/v1/health/live, nên máy chủ không bị khởi động lại khi Redis gián đoạn và tự kết nối lại khi Redis hoạt động trở lại. Hai thay đổi này có từ phiên bản 1.2.0. Tệp uptime.yml kiểm tra Web, cơ sở dữ liệu và Redis mỗi 15 phút, mở Issue khi có sự cố và đóng lại khi dịch vụ phục hồi. Lượt chạy theo lịch ngày 30/12/2026 trên nhánh main (mã 52753455531) ghi nhận cả ba thành phần đều hoạt động.

Sau khi cập nhật phiên bản, nhóm cần đối chiếu thời điểm khởi động, kết quả truy vấn dữ liệu và khả năng cập nhật tin nhắn giữa hai phiên. Đối với cuộc gọi, cần kiểm tra thêm kết nối qua mạng di động và mạng Wi-Fi để phát hiện lỗi chuyển tiếp mà đường dẫn kiểm tra trạng thái chưa phản ánh. Để hỗ trợ việc này, máy chủ ghi lại số kết nối đi qua TURN, độ trễ và tỷ lệ mất gói của từng cuộc gọi, không kèm tên thành viên.

#### Đối chiếu trạng thái dịch vụ với thao tác thực tế

Trong lần kiểm tra ngày 21/12/2026 ở môi trường cục bộ, đường dẫn kiểm tra trả về trạng thái ok, PostgreSQL và Redis đều ở trạng thái up. Sau khi tạo yêu cầu hỗ trợ bằng tài khoản thành viên, nhóm đăng nhập bằng tài khoản quản trị và kiểm tra lại số yêu cầu cần phản hồi. Nội dung ở trang tổng quan và danh sách hỗ trợ thống nhất như Hình 5.6 và Hình 5.7.

Khi kiểm tra việc vận hành, nhóm phân biệt ba tình huống. Nếu cơ sở dữ liệu không phản hồi, cần kiểm tra kết nối và tình trạng dịch vụ trước khi cho phép ghi dữ liệu. Nếu Redis không hoạt động, cần kiểm tra lại việc cập nhật trạng thái giữa các phiên. Nếu các dịch vụ đều phản hồi nhưng số yêu cầu hỗ trợ không thay đổi, cần đối chiếu quyền truy cập, điều kiện lọc và thời điểm tải lại dữ liệu.

## Phụ lục G. Hồ sơ CI/CD và triển khai

Tệp .github/workflows/ci-cd.yml xác định quan hệ giữa các chặng. Trên nhánh main, quy trình đã chạy sáu lượt, trong đó hai lượt cuối thuộc phiên bản 1.2.0 (Bảng G.1).

**Bảng G.1. Lịch sử chạy quy trình trên nhánh chính**

| Ngày | Commit | Mã lượt chạy | Thời lượng | Bước SSH |
| --- | --- | --- | --- | --- |
| 06/12/26 | 40c8df7d | 47664108840 | 4 phút 45 giây | Bỏ qua |
| 08/12/26 | c8a71c31 | 48092081375 | 4 phút 17 giây | Bỏ qua |
| 15/12/26 | c0640f2e | 49579052020 | 4 phút 53 giây | Bỏ qua |
| 20/12/26 | a70d2edf | 50605100561 | 4 phút 33 giây | Bỏ qua |
| 30/12/26 | e787759a | 52683326589 | 7 phút 45 giây | Dừng sớm, chưa dựng lại máy chủ |
| 30/12/26 | 5165865e | 52689679184 | 9 phút 53 giây | Hoàn tất |

Thời lượng tính từ thời điểm tạo lượt chạy đến lần cập nhật cuối. Trong bốn lượt đầu, bước kiểm tra cấu hình hoàn tất và bước triển khai qua SSH không thực thi. Lịch sử triển khai Web nằm trong tệp docs/evidence/cicd/vercel-deployments.csv, gồm mã commit, thời điểm, trạng thái và liên kết Vercel. Ở lượt thứ năm, bước SSH kết thúc sớm sau khi sao lưu. Lượt thứ sáu ghi nhận API sẵn sàng lúc 12 giờ 59 phút 09 giây ngày 30/12/2026.

#### Địa chỉ đối chiếu

Ứng dụng Web – https://joincircle.live

Cổng quản trị – https://joincircle.live/admin

Kiểm tra dịch vụ – https://api.joincircle.live/api/v1/health

PR số 295 – https://github.com/1440isme/Circle/pull/295

PR số 298 – https://github.com/1440isme/Circle/pull/298 (lượt 51938827577)

PR số 305 – https://github.com/1440isme/Circle/pull/305 (sau khi hợp nhất, lượt 52626295382)

PR số 307 – https://github.com/1440isme/Circle/pull/307 (phát hành 1.2.0, lượt 52683326589)

PR số 308 – https://github.com/1440isme/Circle/pull/308 (sửa chặng triển khai, lượt 52689679184)

#### Đối chiếu các lượt chạy trên PR

Lượt 51008683127 (6a6e1453) dừng ở chặng 5 do cảnh báo thư viện. Trên GitHub Actions, công việc số 157479319419 ghi nhận lỗi ban đầu. Các công việc số 157486349713 và 157486349860 lần lượt ghi nhận kết quả kiểm tra thư viện và kiểm thử sau khi sửa.

Lượt 51010767438 (e3602e52) chạy từ 15 giờ 27 phút 52 giây đến 15 giờ 33 phút 23 giây theo giờ Việt Nam. Trong 5 phút 31 giây, quy trình hoàn tất kiểm thử, xây dựng và kiểm tra thư viện.
