**BẢN CAM KẾT SẢN PHẨM CUỐI CÙNG VÀ BỘ METRIC ĐÁNH GIÁ**

**1. Bản cam kết sản phẩm cuối cùng**

Nhóm cam kết bàn giao nền tảng mạng xã hội kết nối và tương tác nhóm CIRCLE có khả năng vận hành và kiểm chứng thực tế khi nghiệm thu, bao gồm:

- **Ứng dụng Web:** Phát triển bằng Next.js 14, React 18 và Tailwind CSS; hỗ trợ Responsive, song ngữ Việt – Anh và giao diện sáng/tối.
- **Ứng dụng Di động:** Phát triển bằng React Native và Expo; cung cấp bản cài đặt Android (APK) và iOS, đồng bộ chức năng với Web, hỗ trợ thông báo đẩy, camera kép, chia sẻ vị trí và cuộc gọi thoại/video.
- **Cổng quản trị:** Tích hợp tại /admin trên ứng dụng Web, phục vụ quản lý tài khoản, giám sát Circle, kiểm duyệt báo cáo, xử lý yêu cầu hỗ trợ, thống kê và nhật ký quản trị.
- **Backend và hạ tầng:** Sử dụng NestJS 10, Prisma ORM 5, PostgreSQL 16 và Redis 7 theo kiến trúc Modular Monolith gồm 13 phân hệ; tích hợp Socket.IO, WebRTC/Coturn, ImageKit, Cloudinary và vùng lưu trữ tệp trên máy chủ. Hệ thống được đóng gói bằng Docker Compose, sử dụng Traefik v3 và tự động hóa kiểm tra, triển khai qua GitHub Actions.
- **Mã nguồn và dữ liệu:** Sản phẩm sử dụng cơ sở dữ liệu và dịch vụ lưu trữ thực tế, có lịch sử phát triển trên GitHub và môi trường triển khai công khai để hội đồng trực tiếp kiểm chứng. Không sử dụng dữ liệu giả lập cố định hoặc video dựng sẵn để thay thế chức năng thực tế.

**2. Bộ metric đánh giá định lượng**

| **Metric**                                       | **Cách đo / nguồn minh chứng**                 | **Ngưỡng Mức 3** | **Ngưỡng Mức 4**  | **Ngưỡng Mức 5**                        | **Mức đạt được** |
| ------------------------------------------------ | ---------------------------------------------- | ---------------- | ----------------- | --------------------------------------- | ---------------- |
| **TC1 – Tính thực tiễn và hiểu biết vấn đề**     |                                                |                  |                   |                                         |                  |
| Số bên liên quan thực đã khảo sát/phỏng vấn      | Biên bản phỏng vấn, phiếu khảo sát có phản hồi | ≥ 1              | ≥ 2               | ≥ 3 (hoặc ≥ 30 phiếu)                   | **5** |
| Số KPI nghiệp vụ định lượng đã chốt              | Bản cam kết sản phẩm                           | 1                | ≥ 3               | ≥ 5                                     | **5** |
| **TC2.1 – Phân tích và thiết kế**                |                                                |                  |                   |                                         |                  |
| Tỉ lệ user story/use case có acceptance criteria | Tài liệu SRS hoặc backlog                      | ≥ 50%            | ≥ 80%             | 100%                                    | **5** |
| Số loại sơ đồ thiết kế đầy đủ                    | Tài liệu SDD                                   | ≥ 2              | ≥ 3               | ≥ 4                                     | **5** |
| Số yêu cầu phi chức năng có ràng buộc định lượng | Mục NFR trong SRS                              | ≥ 1              | ≥ 3               | ≥ 5                                     | **5** |
| **TC2.2 – Mức độ hoàn thiện sản phẩm**           |                                                |                  |                   |                                         |                  |
| Tỉ lệ chức năng cốt lõi đã cam kết hoạt động     | Biên bản UAT hoặc demo                         | ≥ 70%            | ≥ 85%             | 100%                                    | **5** (66/66 tình huống) |
| Môi trường sản phẩm đang chạy                    | URL môi trường triển khai                      | Local            | Staging công khai | Production có người dùng thật           | **5** (12 người dùng thực nghiệm) |
| Tỉ lệ khối lượng hoàn thành so với cam kết       | Bản cam kết + biên bản nghiệm thu              | ≥ 70%            | ≥ 90%             | ≥ 100%                                  | **5** |
| **TC2.3 – Làm chủ và kiểm soát AI**              |                                                |                  |                   |                                         |                  |
| Tính đầy đủ của AI Usage Log                     | Nhật ký sử dụng AI theo mẫu                    | Có, sơ lược      | Đủ các mục        | Đủ và đối chiếu được với lịch sử commit | **5** |
| **TC2.4 – Chất lượng mã nguồn**                  |                                                |                  |                   |                                         |                  |
| Số lỗi lint trên 1000 dòng mã                    | Báo cáo linter                                 | ≤ 20             | ≤ 5               | 0                                       | **5** |
| Số issue Blocker/Critical từ phân tích tĩnh      | Báo cáo SonarQube/SpotBugs/ESLint              | ≤ 5              | ≤ 2               | 0                                       | **5** |
| Tỉ lệ mã trùng lặp (duplication)                 | Báo cáo phân tích tĩnh                         | ≤ 10%            | ≤ 5%              | ≤ 3%                                    | **5** (2,6%) |
| Tỉ lệ tuần có commit trong kỳ đồ án              | Lịch sử Git                                    | ≥ 50%            | ≥ 75%             | ≥ 90%                                   | **5 (từ khi có kho mã)** |
| Tỉ lệ thay đổi đi qua Pull Request có review     | Lịch sử Pull Request                           | ≥ 30%            | ≥ 60%             | ≥ 90%                                   | **5** (98,58%) |
| Số secret/khóa API lộ trong repository           | Quét bằng gitleaks / truffleHog                | ≤ 2              | ≤ 1               | 0                                       | **5** |
| **TC2.5 – Kiểm thử phần mềm**                    |                                                |                  |                   |                                         |                  |
| Độ phủ dòng lệnh mô-đun cốt lõi                  | Coverage report                                | ≥ 30%            | ≥ 50%             | ≥ 70%                                   | **5** (71,28% ở phân hệ thấp nhất) |
| Tỉ lệ test case được tự động hóa                 | Bộ test và báo cáo chạy test                   | ≥ 20%            | ≥ 50%             | ≥ 70%                                   | **5** |
| Tỉ lệ test pass ở lần chạy CI cuối cùng          | Log pipeline                                   | ≥ 80%            | ≥ 95%             | 100%                                    | **5** |
| Số defect Critical/Blocker còn tồn               | Bug tracker                                    | ≤ 3              | ≤ 1               | 0                                       | **5** |
| Số tầng kiểm thử đã triển khai                   | Test plan và mã nguồn test                     | ≥ 1              | ≥ 2               | ≥ 4                                     | **5** |
| **TC2.6 – CI/CD và vận hành**                    |                                                |                  |                   |                                         |                  |
| Số chặng trong pipeline                          | Tệp cấu hình CI/CD                             | ≥ 2              | ≥ 4               | ≥ 6                                     | **5** |
| Tỉ lệ pipeline chạy thành công (build xanh)      | Lịch sử run của pipeline                       | ≥ 60%            | ≥ 80%             | ≥ 90%                                   | **5** (93,90%) |
| Số lần triển khai tự động trong kỳ               | Lịch sử deploy                                 | ≥ 1              | ≥ 5               | ≥ 10                                    | **5** (147 lượt Web, 1 lượt API) |
| Thời gian từ commit đến khi lên staging          | Log pipeline                                   | ≤ 60 phút        | ≤ 30 phút         | ≤ 15 phút                               | **5** (tối đa 14 phút với Web, 10 phút với API) |
| Cơ chế giám sát sau triển khai                   | Cấu hình health check / log / alert            | Không có         | Health check      | Monitoring và cảnh báo                  | **5** |

**3. Ghi chú về cột "Mức đạt được"**

Cột này ghi kết quả nhóm tự đối chiếu ngày 31/12/2026, theo Mục 1.8 của [báo cáo](../thesis/BaoCao-TLCN-CIRCLE.docx), không phải mức cam kết và không thay cho kết luận của giảng viên. Mức cam kết của cả 25 chỉ tiêu là mức 5.

- **Tuần có commit:** kế hoạch gồm 15 tuần. Từ khi khởi tạo kho mã nguồn ở tuần 5 đến tuần 15, cả 11/11 tuần đều có commit (100%). Tuần 1 đến tuần 3 dành cho khảo sát, phân tích và thiết kế, không có hạng mục lập trình nên không đưa vào mẫu số. Tuần 4 có hạng mục thiết lập mã nguồn nhưng kho được khởi tạo ở tuần 5. Nếu tính cả tuần 4, tỷ lệ là 11/12, tương ứng 91,67%, vẫn đạt mức 5.
- **Nhật ký AI:** ngày 26/12/2026, nhóm dò lịch sử Git và bổ sung mã commit cho toàn bộ 304 bản ghi trước đó, trong đó 296 bản ghi có thêm PR. Tám bản ghi đầu tiên thuộc giai đoạn chưa dùng PR. Ngày 27/12/2026, nhóm bổ sung công cụ cho 9 bản ghi còn thiếu. Có 52 bản ghi cũ không ghi lại lỗi của AI và được đánh dấu rõ trong nhật ký.
- **Test case tự động hóa:** 66/66 tình huống nghiệm thu có kịch bản tự động và đạt trên GitHub Actions của phiên bản 1.2.0 ([lượt 52689679184](https://github.com/1440isme/Circle/actions/runs/52689679184)).
- **Triển khai tự động:** Web có 147 lượt hoàn tất trên Vercel, gồm 4 lượt cho mã trên `main`. API được triển khai tự động lên VPS ở lượt 52689679184 ngày 30/12/2026.
- **Thời gian lên staging:** Web có trung vị 2,4 phút, tối đa 14,0 phút trong 24 lần hợp nhất vào `develop`. API mất 9 phút 52 giây.
- **Giám sát:** đường dẫn `/api/v1/health` và quy trình `uptime.yml` chạy theo lịch, mở Issue khi có sự cố ([lượt 52753455531](https://github.com/1440isme/Circle/actions/runs/52753455531)).
- **Lỗi còn tồn:** không còn lỗi mức Critical hoặc Blocker. Các bản sửa đã phát hành trong phiên bản 1.2.0.
- **Mức độ hoàn thiện:** kết quả tự đối chiếu, cần giảng viên nghiệm thu trên bản bàn giao.
