**CẤU HÌNH PIPELINE CI/CD, LỊCH SỬ CHẠY VÀ MÔI TRƯỜNG TRIỂN KHAI**

**1. Cấu hình pipeline**

Quy trình được định nghĩa tại [`.github/workflows/ci-cd.yml`](../../.github/workflows/ci-cd.yml) và chạy khi có thay đổi trên PR hoặc trên các nhánh được cấu hình.

| STT | Chặng | Nội dung | Điều kiện |
| --- | --- | --- | --- |
| 1 | Kiểm tra ban đầu | Kiểm tra liên kết tài liệu và quét bí mật trong tệp được Git theo dõi. | Luôn chạy |
| 2 | Kiểm tra kiểu và quy ước | TypeScript và ESLint. | Sau chặng 1 |
| 3 | Kiểm thử | Jest cho gói dùng chung và máy chủ, lưu báo cáo độ phủ. | Sau chặng 1 |
| 4 | Xây dựng | Biên dịch máy chủ, Web và gói dùng chung. | Sau chặng 2 và 3 |
| 5 | Kiểm tra thư viện | `npm audit`. | Sau chặng 1 |
| 6 | Triển khai | Kết nối SSH và chạy Docker Compose trên máy chủ. | Chỉ trên `main`, sau chặng 4 và 5 |

PR [#298](https://github.com/1440isme/Circle/pull/298) bổ sung chặng 3b chạy song song với chặng 3. Chặng này khởi động PostgreSQL, Redis, máy chủ và Web với dữ liệu tạm, sau đó chạy 65 tình huống nghiệm thu API và 34 lượt Playwright. Chặng 4 chỉ bắt đầu khi chặng 3b đạt. [Lượt 51938827577](https://github.com/1440isme/Circle/actions/runs/51938827577) đã đạt cả năm chặng kiểm tra và chặng 3b. PR đã hợp nhất vào `develop`. Bảng trên liệt kê sáu chặng chính, chưa tách riêng chặng 3b.

Ứng dụng Web được triển khai riêng trên Vercel. Vercel tự xây dựng và triển khai khi có commit mới, không đi qua chặng 6. Chặng 6 chỉ áp dụng cho các dịch vụ trên VPS.

**2. Lịch sử chạy**

Số liệu lấy từ GitHub Actions ngày 26/12/2026, chỉ tính quy trình `ci-cd.yml`. Quy trình có lượt chạy đầu tiên ngày 06/12/2026. Bảng dưới gồm cả các lượt của PR số 298.

| Chỉ số | Kết quả |
| --- | --- |
| Tổng số lượt chạy | 191 |
| Thành công | 182, tương ứng 95,29% |
| Thất bại | 9 |
| Riêng kỳ 06/12 đến 20/12/2026 | 172/176, tương ứng 97,73% |
| Thời gian chạy trung vị của lượt thành công, đến ngày 23/12 | 4,4 phút |

**Triển khai Web trên Vercel**

Số liệu lấy từ trạng thái Vercel gắn với commit trên GitHub, từ ngày 06/12 đến ngày 23/12/2026. [Danh sách từng lượt](../evidence/cicd/vercel-deployments.csv).

| Chỉ số | Kết quả |
| --- | --- |
| Lượt triển khai hoàn tất | 147, gồm 4 lượt cho mã trên `main`, còn lại là bản xem trước của `develop` và các nhánh PR |
| Bỏ qua vì không ảnh hưởng đến Web | 11 |
| Đã hủy, lỗi | 7 và 2 |
| Từ lúc hợp nhất vào `develop` đến khi bản xem trước sẵn sàng | Trung vị 2,4 phút, tối đa 14,0 phút (24 lần) |
| Từ lúc hợp nhất vào `main` đến khi triển khai hoàn tất | 105,0, 27,2, 2,6 và 2,5 phút theo thứ tự thời gian |

**Các lượt chạy GitHub Actions trên nhánh main**

| Mã lượt chạy | Thời điểm (UTC) | Commit | Kết quả | Bước triển khai qua SSH |
| --- | --- | --- | --- | --- |
| [47664108840](https://github.com/1440isme/Circle/actions/runs/47664108840) | 06/12/2026 14:59 | 40c8df7d | Thành công | Bỏ qua |
| [48092081375](https://github.com/1440isme/Circle/actions/runs/48092081375) | 08/12/2026 15:19 | c8a71c31 | Thành công | Bỏ qua |
| [49579052020](https://github.com/1440isme/Circle/actions/runs/49579052020) | 15/12/2026 15:40 | c0640f2e | Thành công | Bỏ qua |
| [50605100561](https://github.com/1440isme/Circle/actions/runs/50605100561) | 20/12/2026 09:02 | a70d2edf | Thành công | Bỏ qua |

Ở cả bốn lượt, cấu hình truy cập máy chủ chưa đầy đủ nên bước SSH không thực thi. Vì vậy, máy chủ API chưa có lượt triển khai tự động nào. Thời gian chạy ở trên là thời gian kiểm tra và xây dựng, không phải thời gian từ commit đến khi API sẵn sàng. Cấu hình truy cập máy chủ, gồm cả `VPS_KNOWN_HOSTS`, được bổ sung sau lượt chạy cuối cùng. Triển khai tự động lên VPS sẽ được xác nhận ở lần phát hành tiếp theo.

**3. Môi trường công khai**

| Dịch vụ | Địa chỉ | Kiểm tra ngày 26/12/2026 |
| --- | --- | --- |
| Ứng dụng Web | https://joincircle.live | HTTP 200 |
| Cổng quản trị | https://joincircle.live/admin | Yêu cầu đăng nhập bằng tài khoản quản trị |
| Kiểm tra trạng thái máy chủ | https://api.joincircle.live/api/v1/health | Trạng thái ok, PostgreSQL và Redis hoạt động |
| Bản cài di động | https://github.com/1440isme/Circle/releases | Phiên bản 1.1.2 |

Máy chủ hiện hành được khởi động ngày 20/12/2026 theo thời gian hoạt động mà đường dẫn kiểm tra trả về. Lần khởi động này không đi qua chặng 6 của pipeline.

**4. Khôi phục và giám sát**

- **Khôi phục phiên bản:** xác định commit ổn định gần nhất, sao lưu cơ sở dữ liệu, kiểm tra tính tương thích của các bước di trú, chuyển mã nguồn về commit đó rồi dựng lại bằng `docker-compose.prod.yml`. Quy trình này chưa được diễn tập có biên bản.
- **Kiểm tra sức khỏe:** các container có cấu hình healthcheck và tự khởi động lại. Đường dẫn `/api/v1/health` kiểm tra PostgreSQL và Redis.
- **Cảnh báo:** tệp [`uptime.yml`](../../.github/workflows/uptime.yml) kiểm tra Web và API theo lịch, mở Issue khi có sự cố. Cơ chế chỉ bắt đầu hoạt động sau khi tệp được hợp nhất vào nhánh mặc định. Hiện chưa có nhật ký cảnh báo.
