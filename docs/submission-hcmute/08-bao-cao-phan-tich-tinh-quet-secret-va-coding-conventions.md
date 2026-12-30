**BÁO CÁO PHÂN TÍCH TĨNH, QUÉT BÍ MẬT VÀ QUY ƯỚC LẬP TRÌNH**

**1. Phân tích tĩnh mã nguồn**

Dự án dùng TypeScript, ESLint và SonarQube Cloud. Bảng dưới lấy từ [trang dự án công khai](https://sonarcloud.io/project/overview?id=1440isme_Circle), lần phân tích ngày 20/12/2026 trên nhánh `develop` tại commit `42eeb994`, đọc lại ngày 26/12/2026.

| Chỉ số | Ngưỡng | Kết quả |
| --- | --- | --- |
| Số dòng mã được phân tích | – | 164.406 |
| Vấn đề Blocker và Critical | 0 | 0 và 0 |
| Bug, lỗ hổng, điểm cần rà soát bảo mật | 0 | 0, 0 và 0 |
| Xếp hạng tin cậy, bảo mật, bảo trì | A | A, A, A |
| Tỷ lệ mã trùng lặp | ≤ 3% | 2,9% |
| Độ phủ tổng hợp | Theo dõi | 79,3% |

Kết quả chỉ áp dụng cho phạm vi khai báo trong `sonar-project.properties`. SonarQube Cloud không đánh giá lỗ hổng của thư viện bên thứ ba.

Lint và kiểm tra kiểu chạy ở chặng 2 của pipeline. Lượt chạy trên `main` ngày 20/12/2026 hoàn thành không có lỗi.

**2. Quét bí mật**

| Phép quét | Phạm vi | Kết quả |
| --- | --- | --- |
| `scripts/check-secrets.sh --all` trong CI | 1.027 tệp được Git theo dõi ở phiên bản 1.1.2 | 0 phát hiện |
| Gitleaks 8.21.2, ngày 26/12/2026 | 375 commit trên các nhánh đã công bố | 2 cảnh báo, sau khi đọc mã đều là báo nhầm |

Hai cảnh báo của Gitleaks gồm khóa dự án công khai `1440isme_Circle` trong `sonar-project.properties` (commit `e72c5fc2`) và chuỗi giả `assertion-b64` trong tệp kiểm thử `attestation-headers.test.cjs` (commit `80a01462`). Không có thông tin xác thực thật trong hai vị trí này.

Lệnh tái hiện là `gitleaks git . --log-opts="--remotes=origin" --redact`. Giá trị cấu hình được đặt trong biến môi trường của máy chủ và GitHub Actions Secrets. Kho mã nguồn chỉ chứa tệp mẫu `.env.example`.

**3. Thư viện bên thứ ba**

| Phiên bản | Lệnh | Kết quả |
| --- | --- | --- |
| 1.1.2 (`a70d2edf`) | `npm audit --omit=dev` | 30 cảnh báo, trong đó 3 Critical và 12 High |
| PR số 295 (`e3602e52`), ngày 22/12/2026 | `npm audit` | 0 lỗ hổng |
| PR số 298 (`a01a0425`), ngày 26/12/2026 | `npm audit` | 0 lỗ hổng |

PR số 295 và 298 đã hợp nhất vào `develop`. Phiên bản đang phát hành vẫn còn các cảnh báo ở dòng đầu cho đến khi `develop` được phát hành lên `main`. Ngày 26/12/2026 có thêm cảnh báo mới về `domutils`, một thư viện gián tiếp của ứng dụng di động. PR số 298 nâng `css-select` lên 7.0.0 để loại phiên bản bị ảnh hưởng.

**4. Quy ước lập trình**

Quy ước đầy đủ nằm tại [`docs/principles/coding-conventions.md`](../principles/coding-conventions.md) và [`agentic/CONVENTIONS.md`](../../agentic/CONVENTIONS.md).

- **Đặt tên:** tệp dùng kebab-case, thành phần React dùng PascalCase, hàm và biến dùng camelCase, hằng số dùng UPPER_SNAKE_CASE.
- **Phân tầng máy chủ:** bộ điều khiển tiếp nhận yêu cầu, dịch vụ xử lý nghiệp vụ, truy cập dữ liệu qua Prisma. Dữ liệu đầu vào kiểm tra bằng Zod.
- **Giao diện:** văn bản lấy từ từ điển tiếng Việt và tiếng Anh, màu sắc lấy từ bộ giá trị thiết kế dùng chung.
- **Git:** nhánh theo dạng `<type>/<issue-id>-<slug>`, commit theo Conventional Commits, mỗi thay đổi đi qua PR do thành viên còn lại duyệt.

**5. Nợ kỹ thuật**

Danh sách, mức ưu tiên và điều kiện hoàn tất được theo dõi tại [`docs/architecture/technical-debt.md`](../architecture/technical-debt.md).
