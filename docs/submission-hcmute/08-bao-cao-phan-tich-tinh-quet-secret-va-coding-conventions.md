**BÁO CÁO PHÂN TÍCH TĨNH, QUÉT SECRET VÀ CODING CONVENTION**

Nội dung trích từ Mục 5.3 đến 5.5 và Phụ lục E của [báo cáo tiểu luận](../thesis/BaoCao-TLCN-CIRCLE.docx), cập nhật ngày 31/12/2026.

### 5.3. Tổ chức mã nguồn và quy ước lập trình

CIRCLE được tổ chức theo mô hình monorepo với npm workspaces, nên API, Web và ứng dụng di động của cùng một chức năng được rà soát trong một Pull Request. Các ứng dụng trong apps phụ thuộc vào các gói trong packages và không có chiều ngược lại.

```text
Circle/
├── apps/
│   ├── backend/   NestJS. src/modules (13 module), src/common, prisma
│   ├── web/       Next.js App Router. app, components, hooks, stores, lib
│   └── mobile/    Expo Router. app, modules (native), src
├── packages/
│   ├── types/     entity, DTO, payload của Socket.IO
│   ├── shared/    validators (Zod), calls, locales, theme, planning, utils
│   └── config/    cấu hình TypeScript dùng chung
└── tests/         api, e2e, performance
```

Cả ba ứng dụng cùng dùng @circle/types và @circle/shared. Khi một trường dữ liệu đổi kiểu, TypeScript báo lỗi tại mọi nơi sử dụng ngay ở chặng Typecheck của CI. Zod schema cũng được dùng chung giữa biểu mẫu ở client và ZodValidationPipe ở server.

#### Backend

Backend là một modular monolith gồm 13 module với 198 endpoint HTTP dưới tiền tố /api/v1. Mỗi module tách controller nhận request, service xử lý nghiệp vụ và gateway phát sự kiện Socket.IO nếu có, unit test đặt cạnh tệp được kiểm thử. Mọi request lần lượt qua RateLimitGuard (đếm trên Redis bằng Lua script), JwtAuthGuard và RolesGuard. Ba guard này áp dụng toàn cục, nên endpoint mới luôn yêu cầu đăng nhập trừ khi được gắn @Public().

Khi gửi tin nhắn, ChatService kiểm tra tư cách thành viên, tệp đính kèm và tin được trả lời, lưu bằng Prisma, phát sự kiện chat:message đến room channel:`<id>`, sau đó mới tạo thông báo ở bước bất đồng bộ để không kéo dài thời gian phản hồi. Các thao tác ghi nhiều bảng nằm trong transaction. Module circle-tools dùng mẫu Facade, trong đó CircleToolsService ủy quyền cho service riêng của từng tiện ích.

#### Web và ứng dụng di động

Cả hai ứng dụng chia component theo domain và tách hai loại trạng thái. TanStack Query quản lý dữ liệu từ server, Zustand giữ trạng thái phía client. Khi nhận HTTP 401, lớp gọi API chỉ làm mới token một lần, các request còn lại xếp hàng chờ rồi gửi lại. Riêng ứng dụng di động lưu token bằng expo-secure-store, giữ thao tác lúc mất mạng trong offline-outbox.ts và có ba native module cho những chức năng cần API riêng của Android và iOS.

#### Quy ước lập trình

Web, ứng dụng di động và các gói dùng chung bật TypeScript strict, Backend bật strictNullChecks và noImplicitAny. ESLint chạy với --max-warnings=0 nên một cảnh báo cũng làm dừng pipeline. Tệp của Backend dùng kebab-case kèm hậu tố vai trò, component React dùng PascalCase, sự kiện Socket.IO đặt theo dạng domain:action. Nội dung giao diện lấy từ từ điển vi.ts và en.ts, màu sắc lấy từ design token. Quy ước đầy đủ nằm trong CONTRIBUTING.md và được pre-commit hook hỗ trợ kiểm tra.

### 5.4. Phân tích tĩnh và quét secret

Cả năm chỉ số chất lượng mã nguồn đều đạt cam kết. Kết quả nằm ở Bảng 5.2 và Phụ lục E. Số lỗi lint, secret và lỗ hổng thư viện lấy từ lượt CI 52689679184 của phiên bản 1.2.0 ngày 30/12/2026. Hai chỉ số còn lại lấy từ SonarQube Cloud trên nhánh develop, mã e9fd262e, có cùng mã nguồn với phiên bản 1.2.0.

**Bảng 5.2. Kết quả phân tích tĩnh và quét secret ở lần build cuối**

| Metric | Công cụ | Cam kết | Kết quả |
| --- | --- | --- | --- |
| Số lỗi lint trên 1.000 dòng mã | ESLint | 0 | 0 |
| Số issue mức Blocker/Critical | SonarQube Cloud | 0 | 0 |
| Tỷ lệ mã trùng lặp | SonarQube Cloud | ≤ 3% | 2,6% |
| Số secret hoặc khóa API lộ trong repository | Gitleaks, script quét của CI | 0 | 0 (375 commit, 1.077 tệp) |
| Số lỗ hổng của thư viện phụ thuộc | npm audit | 0 (NFR-09) | 0 |

### 5.5. Quy trình làm việc với Git

Mỗi công việc được quản lý theo mã yêu cầu. Nhóm tạo nhánh theo loại thay đổi và mã công việc, ghi nội dung commit theo quy ước Conventional Commits và mở PR để thành viên còn lại xem xét. Khi có yêu cầu điều chỉnh, người thực hiện cập nhật trên cùng nhánh để giữ lịch sử trao đổi.

Repository được khởi tạo ở tuần 5. Từ đó đến khi kết thúc kế hoạch ở tuần 15, cả 11/11 tuần đều có commit, tương ứng 100% và vượt ngưỡng 90% của mức 5. Các tuần cải thiện sau kế hoạch cũng đều có commit. Những tuần trước khi có repository dành cho khảo sát, phân tích, thiết kế và chuẩn bị nên không tính vào mẫu số.

## Phụ lục E. Báo cáo chất lượng mã nguồn

#### Phân tích tĩnh

Nhóm phân tích mã nguồn bằng SonarQube Cloud, mã dự án 1440isme_Circle. Bảng E.1 trình bày kết quả ngày 30/12/2026 trên mã e9fd262e của nhánh develop, có cùng mã nguồn với phiên bản 1.2.0. Độ phủ tại đây được tính theo phạm vi phân tích của dự án.

**Bảng E.1. Các chỉ số phân tích mã nguồn**

| Thuộc tính | Giá trị | Ý nghĩa |
| --- | --- | --- |
| blocker_violations | 0 | Vấn đề mức chặn |
| critical_violations | 0 | Vấn đề nghiêm trọng |
| bugs | 0 | Lỗi công cụ nhận diện |
| vulnerabilities | 0 | Điểm yếu công cụ nhận diện |
| duplicated_lines_density | 2,6% | Tỷ lệ dòng trùng |
| coverage | 79,0% | Độ phủ tổng hợp |

#### Kiểm tra thông tin nhạy cảm và thư viện

Trong lượt chạy 50605100561, bước kiểm tra toàn bộ mã nguồn đã duyệt 1.027 tệp và không phát hiện secret theo các quy tắc đang áp dụng. Bước npm audit --omit=dev ghi nhận 1 cảnh báo thấp, 14 trung bình, 12 cao và 3 nghiêm trọng. Nhóm tách kết quả này khỏi số cảnh báo khi cài cả công cụ phát triển.

Ngày 22/12/2026, chặng kiểm tra thư viện của PR số 295 dừng tại mã 6a6e1453. Nhật ký ghi nhận 12 cảnh báo mức cao trong cây phụ thuộc liên quan đến plist. Nhóm chỉ định phiên bản plist 5.0.1 cho simple-plist và cập nhật tệp khóa phiên bản. Tại mã e3602e52, npm audit ghi nhận 0 lỗ hổng ở cả hai lần kiểm tra, gồm toàn bộ thư viện và riêng các thư viện dùng khi vận hành. Ngày 26/12/2026, npm audit báo thêm một cảnh báo mới về domutils. Nhóm nâng css-select lên 7.0.0 tại mã a01a0425 của PR số 298 và kết quả trở lại 0 lỗ hổng. Nhật ký cài đặt vẫn có thông báo về các phiên bản đã ngừng hỗ trợ.

#### Quy ước áp dụng

Quy ước về cấu trúc mã nguồn, đặt tên, lint và rà soát được trình bày ở Mục 5.3 và Mục 5.5.
