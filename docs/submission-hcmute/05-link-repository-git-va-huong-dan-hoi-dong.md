**LINK REPOSITORY, LỊCH SỬ COMMIT VÀ HƯỚNG DẪN TRUY CẬP CHO HỘI ĐỒNG**

**1. Địa chỉ truy cập**

| Nội dung | Địa chỉ |
| --- | --- |
| Kho mã nguồn (công khai) | https://github.com/1440isme/Circle |
| Lịch sử commit của nhánh phát triển | https://github.com/1440isme/Circle/commits/develop |
| Pull Request đã hợp nhất | https://github.com/1440isme/Circle/pulls?q=is%3Apr+is%3Amerged |
| Lịch sử chạy CI/CD | https://github.com/1440isme/Circle/actions/workflows/ci-cd.yml |
| Bản cài đặt di động 1.1.2 (APK và IPA) | https://github.com/1440isme/Circle/releases/tag/v1.1.2-ios |
| Ứng dụng Web | https://joincircle.live |

Kho mã nguồn ở chế độ công khai. Hội đồng xem mã nguồn, lịch sử commit, PR và kết quả CI mà không cần được cấp quyền.

**2. Tổ chức kho mã nguồn**

| Thư mục | Nội dung |
| --- | --- |
| `apps/backend` | Máy chủ NestJS, Prisma, Socket.IO và phần trao đổi tín hiệu WebRTC. |
| `apps/web` | Ứng dụng Web Next.js và cổng quản trị tại `/admin`. |
| `apps/mobile` | Ứng dụng di động React Native và Expo. |
| `packages` | Kiểu dữ liệu, lược đồ kiểm tra dữ liệu và nội dung song ngữ dùng chung. |
| `tests` | Kiểm thử đầu cuối và đo hiệu năng. |
| `docs` | Đặc tả, thiết kế, hồ sơ nộp và minh chứng. |
| `.github/workflows` | Quy trình kiểm tra, xây dựng và triển khai. |

**3. Lịch sử phát triển**

Số liệu được tổng hợp từ nhánh `develop` và GitHub ngày 31/12/2026.

| Chỉ số | Kết quả |
| --- | --- |
| Số commit trên `develop` | 544, gồm 378 commit không tính commit hợp nhất |
| Commit đầu tiên | Tuần 5 |
| Tuần có commit từ khi khởi tạo kho đến tuần 15 | 11/11, tương ứng 100% |
| Tuần có commit nếu tính cả tuần 4, khi kế hoạch bắt đầu có hạng mục lập trình | 11/12, tương ứng 91,67% |
| PR đã hợp nhất | 141 |
| PR có phê duyệt của người rà soát | 139/141, tương ứng 98,58% |

Kế hoạch của nhóm gồm 15 tuần. Phần việc sau tuần 15 nhằm cải thiện, nâng cấp sản phẩm và phục vụ báo cáo. Kho mã nguồn được khởi tạo ở tuần 5 nên không có commit từ tuần 1 đến tuần 4. Tuần 1 đến tuần 3 là giai đoạn khảo sát, phân tích và thiết kế, không có hạng mục lập trình. Số tuần có commit tính trên mọi nhánh của kho từ xa. Nội dung thực hiện từng tuần được ghi tại [báo cáo tuần](../evidence/weekly-reports/).

Nhánh `main` lưu các phiên bản phát hành, nhánh `develop` tích hợp thay đổi. Mỗi thay đổi có Issue, nhánh riêng và PR. Thông điệp commit theo dạng `<loại>(<phạm vi>): <nội dung> (#<mã Issue>)`.

**4. Chạy hệ thống trên máy cục bộ**

Yêu cầu Node.js từ phiên bản 20, Docker, Docker Compose và Git. Trên Windows nên dùng Git Bash.

```bash
git clone https://github.com/1440isme/Circle.git
cd Circle
npm ci
cp .env.example .env
npm run docker:up
npm run build -w @circle/types
npm run build -w @circle/shared
cd apps/backend
npx prisma generate
npx prisma migrate deploy
cd ../..
npm run dev:backend
```

Trước khi khởi động, điền chuỗi kết nối PostgreSQL, Redis và khóa JWT trong tệp `.env`. Mở cửa sổ lệnh thứ hai để chạy ứng dụng Web:

```bash
npm run dev:web
```

| Thành phần | Địa chỉ cục bộ |
| --- | --- |
| Ứng dụng Web | http://localhost:3000 |
| Cổng quản trị | http://localhost:3000/admin |
| Kiểm tra trạng thái máy chủ | http://localhost:4000/api/v1/health |

**5. Tài khoản dùng để kiểm tra**

Hội đồng có thể tự đăng ký tài khoản tại https://joincircle.live bằng địa chỉ thư điện tử nhận được mã OTP. Để kiểm tra lời mời, trò chuyện và cuộc gọi, cần hai tài khoản trên hai trình duyệt hoặc hai thiết bị.

Kho mã nguồn công khai không chứa tài khoản hoặc mật khẩu mẫu. Tài khoản quản trị phục vụ nghiệm thu được nhóm gửi trực tiếp cho hội đồng khi có yêu cầu.
