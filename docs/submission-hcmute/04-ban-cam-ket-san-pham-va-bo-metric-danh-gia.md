1. Bản cam kết sản phẩm cuối cùng

Nhóm cam kết bàn giao sản phẩm nền tảng mạng xã hội kết nối và tương tác nhóm CIRCLE hoạt động thực tế khi nghiệm thu, bao gồm các thành phần sau:

– Ứng dụng Web (Next.js 14, React 18, Tailwind CSS): hỗ trợ bố cục Responsive trên máy tính và thiết bị di động, song ngữ Việt – Anh và chế độ sáng/tối.
– Ứng dụng Di động (React Native, Expo): chạy độc lập trên Android (APK) và iOS, đồng bộ chức năng với nền tảng Web, hỗ trợ thông báo đẩy (Expo Push), chia sẻ khoảnh khắc (bao gồm camera kép), vị trí và cuộc gọi thoại/video.
– Cổng quản trị tập trung (`/admin`): tích hợp trên ứng dụng Web, phục vụ quản lý tài khoản, giám sát Circle, kiểm duyệt báo cáo vi phạm, xử lý yêu cầu hỗ trợ, theo dõi số liệu thống kê và nhật ký quản trị.
– Hệ thống Backend và hạ tầng triển khai: máy chủ NestJS 10 + Prisma ORM 5 + PostgreSQL 16 + Redis 7 theo kiến trúc Modular Monolith (13 phân hệ), giao tiếp thời gian thực qua Socket.IO, lưu trữ đa phương tiện bằng ImageKit (hình ảnh), Cloudinary (video) và vùng lưu trữ cục bộ bền vững trên máy chủ (tệp tài liệu, tin nhắn thoại), máy chủ STUN/TURN Coturn cho WebRTC, đóng gói bằng Docker Compose kết hợp Traefik v3 và tự động hóa kiểm tra, triển khai qua GitHub Actions.
– Tính trung thực dữ liệu và khả năng kiểm chứng: không sử dụng dữ liệu giả lập cố định hoặc video dựng sẵn khi trình bày; toàn bộ dữ liệu được lưu trữ và đồng bộ trực tiếp trên PostgreSQL cùng các dịch vụ lưu trữ đa phương tiện thực tế (ImageKit, Cloudinary và volume lưu trữ trên máy chủ); kho mã nguồn có đầy đủ lịch sử commit trên GitHub và hệ thống được triển khai công khai để hội đồng trực tiếp kiểm chứng.

2. Bộ metric đánh giá định lượng

Nhóm xác định 8 chỉ số đánh giá định lượng có thể đo lường và kiểm chứng trực tiếp:

| Mã | Tên chỉ số | Phương pháp đo | Ngưỡng cam kết | Hiện trạng trên `develop` (12/12/2026) | Công cụ kiểm chứng |
| :--- | :--- | :--- | :--- | :--- | :--- |
| M-01 | Mức độ hoàn thiện chức năng | Tỷ lệ Use Case đạt trên tổng số 26 Use Case trong SRS (`UC01`–`UC26`) | 100% (26/26 Use Cases), 0 lỗi chặn | Đã triển khai 13 phân hệ Backend, Web, Mobile và `/admin`; tiếp tục rà soát E2E trước 31/12 | Live Demo, Playwright E2E |
| M-02 | Độ trễ phản hồi API Backend | Phân vị 95 ($P95$) dưới tải 20–50 người dùng đồng thời (k6) | $\le 150\text{ ms}$ (đọc); $\le 300\text{ ms}$ (ghi); 0% lỗi 5xx | Đã đo nội bộ đạt 22.74 ms (10 concurrent, 0 lỗi); sẽ đo chốt trên VPS trước 31/12 | Báo cáo tải k6 |
| M-03 | Độ trễ tin nhắn thời gian thực | Thời gian gửi đến nhận giữa các thiết bị cùng Circle ($P90$) và tỷ lệ ACK | $\le 200\text{ ms}$ ($P90$); tỷ lệ ACK $\ge 99.0\%$ | Đã triển khai Socket.IO + ACK; thu thập log đo chốt trên môi trường triển khai | Log timestamp Socket.IO |
| M-04 | Thời gian thiết lập cuộc gọi WebRTC | Thời gian từ lúc chấp nhận cuộc gọi đến khi có MediaStream (kể cả qua TURN) | $\le 3000\text{ ms}$; tỷ lệ thiết lập thành công $\ge 95\%$ | Đã tích hợp WebRTC signaling + Coturn; đo chốt trên mạng thực tế | WebRTC Stats API, log Coturn |
| M-05 | Độ bao phủ kiểm thử tự động | Tỷ lệ dòng lệnh Backend được bao phủ bởi kiểm thử tự động | $\ge 70.0\%$ (Line Coverage) | Đã đạt 80.4% Line Coverage (73.2% Overall, 61.6% Branch; 210 tệp test toàn monorepo) | Jest `lcov`, SonarCloud |
| M-06 | Chất lượng mã nguồn và an toàn bí mật | Số lỗi Blocker/Critical, trùng lặp New Code và số bí mật rò rỉ | 0 Blocker/Critical; trùng lặp New Code $\le 3.0\%$; 0 bí mật rò rỉ | Đã đạt: Quality Gate PASSED; 0 Open Issues (0 Bugs, 0 Vulnerabilities, 0 Code Smells, hạng A/A/A); 0 Security Hotspots; New Code Duplication 0.0%–1.8% (Overall 3.5%); 0 secret rò rỉ trên 981 tệp | SonarCloud, ESLint, Gitleaks |
| M-07 | Độ ổn định CI/CD và triển khai tự động | Tỷ lệ pipeline CI xanh, số lượt deploy tự động và thời gian cập nhật | CI xanh $\ge 90\%$; $\ge 10$ lượt deploy tự động; thời gian deploy $\le 15\text{ phút}$ | Đang vận hành 5 workflow tự động (`ci-cd`, `sonarcloud`, `secret-scan`, `agent-map-check`, `ai-log-check`); tiếp tục ghi nhận đủ lượt deploy trước 31/12 | GitHub Actions |
| M-08 | Độ khả dụng và hoàn thành tác vụ | Điểm khảo sát SUS (10 câu hỏi) và tỷ lệ hoàn thành tác vụ (TCR) trên $\ge 10$ người dùng thật | SUS $\ge 80.0/100$; TCR $\ge 90\%$; tối thiểu 1 vòng cải tiến | Đã chuẩn bị kịch bản thực nghiệm; tiến hành khảo sát và cải tiến trước 31/12 | Báo cáo thực nghiệm người dùng |
