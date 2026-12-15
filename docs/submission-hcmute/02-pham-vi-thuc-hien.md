**3. Phạm vi và phương pháp nghiên cứu**

**Đối tượng nghiên cứu**

Đề tài tập trung nghiên cứu các quy trình giao tiếp, chia sẻ thông tin và tổ chức hoạt động chung trong mô hình mạng xã hội lấy nhóm làm trung tâm. Nhóm kết hợp khảo sát nhu cầu người dùng, phân tích các ứng dụng có chức năng tương tự và thử nghiệm kỹ thuật để lựa chọn giải pháp phù hợp cho CIRCLE trên Web và thiết bị di động.

– Nghiên cứu nghiệp vụ: Nhóm sử dụng kết quả khảo sát để xác định những khó khăn khi các thành viên phải dùng nhiều ứng dụng cho việc nhắn tin, chia sẻ hình ảnh và tổ chức hoạt động chung. Bên cạnh đó, nhóm tham khảo cách Locket hỗ trợ chia sẻ khoảnh khắc, cũng như cách Messenger, Telegram tổ chức giao tiếp và Microsoft Teams, Apple Calendar cho tính năng lịch nhóm. Trên cơ sở đó, nhóm xác định các luồng tạo Circle, mời người dùng tham gia, quản lý thành viên và chia sẻ nội dung theo quyền truy cập của từng nhóm.

– Nghiên cứu kiến trúc hệ thống: Nhóm áp dụng mô hình Client–Server kết hợp kiến trúc Modular Monolith để tổ chức hệ thống máy chủ theo các phân hệ như tài khoản, không gian nhóm, nhắn tin, khoảnh khắc, cuộc gọi, tiện ích cộng tác, thông báo, hỗ trợ, kiểm duyệt và quản trị. Việc phân chia trách nhiệm giữa các phân hệ là cơ sở để tổ chức mã nguồn, kiểm thử và bảo trì hệ thống.

– Nghiên cứu hệ thống máy chủ, cơ sở dữ liệu và lưu trữ: Nhóm sử dụng NestJS 10 và TypeScript để xây dựng RESTful API, kết hợp Prisma ORM 5 và PostgreSQL 16 để mô hình hóa và lưu trữ dữ liệu. Nhóm sử dụng Redis 7 cho bộ nhớ đệm và trao đổi sự kiện, đồng thời kết hợp ImageKit (lưu trữ và tối ưu hình ảnh), Cloudinary (lưu trữ và xử lý video) và vùng lưu trữ cục bộ trên máy chủ (tệp tài liệu, tin nhắn thoại) để quản lý tệp đa phương tiện.

– Nghiên cứu phát triển ứng dụng Web và di động: Nhóm sử dụng Next.js 14 và React 18 để xây dựng ứng dụng Web và cổng quản trị tại /admin, đồng thời sử dụng React Native và Expo để phát triển ứng dụng trên Android và iOS. Nhóm tổ chức gói dùng chung @circle/shared cho kiểu dữ liệu, logic và song ngữ Việt – Anh nhằm đảm bảo các thao tác nhất quán giữa hai nền tảng, cùng việc xử lý quyền camera, micro và vị trí trên thiết bị di động.

– Nghiên cứu giao tiếp thời gian thực và bảo mật: Nhóm sử dụng Socket.IO để đồng bộ tin nhắn và sự kiện trong nhóm, kết hợp WebRTC và máy chủ STUN/TURN (Coturn) để thực hiện cuộc gọi thoại và video. Nhóm áp dụng cơ chế xác thực JWT Access/Refresh Token Rotation, phân quyền theo vai trò, kiểm tra tư cách thành viên khi truy cập nội dung, kết hợp Cloudflare Turnstile và xác thực thiết bị di động.

– Nghiên cứu kiểm thử và triển khai: Nhóm sử dụng Docker Compose kết hợp Traefik v3 để đóng gói, định tuyến hệ thống và GitHub Actions để tự động hóa quy trình kiểm tra, phân tích tĩnh (SonarCloud), quét bí mật (Gitleaks), kiểm thử và triển khai. Các luồng nghiệp vụ chính được kiểm tra bằng kiểm thử đơn vị, kiểm thử tích hợp, kiểm thử API và kiểm thử đầu cuối. Nhóm sử dụng phản hồi từ người dùng mục tiêu để đánh giá mức độ thuận tiện khi thực hiện các thao tác chính.

**Phạm vi nghiên cứu**

Trong khuôn khổ thời gian và nguồn lực thực hiện đề tài, nhóm tập trung nghiên cứu và triển khai các nghiệp vụ và giải pháp kỹ thuật trực tiếp phục vụ hoạt động trong từng Circle:

– Quản lý tài khoản và không gian nhóm: Quy trình đăng ký, đăng nhập (nội bộ và Google OAuth), xác thực OTP qua email (SMTP), cập nhật hồ sơ, tạo nhóm, quản lý thành viên, phân quyền Owner/Member, chuyển quyền Owner và giải tán nhóm. Phạm vi tìm kiếm người dùng gắn với việc gửi lời mời tham gia Circle trực tiếp, cùng cơ chế mã mời/liên kết mời và phê duyệt yêu cầu tham gia.

– Tương tác và giao tiếp đa phương tiện theo thời gian thực: Gửi và nhận tin nhắn văn bản, hình ảnh, video, tệp tin và tin nhắn thoại theo kênh; các thao tác trả lời, chỉnh sửa tin nhắn kèm lịch sử, bày tỏ cảm xúc, trạng thái đã xem, ghim và thu hồi tin nhắn. Chia sẻ khoảnh khắc với các Circle do người đăng chỉ định và thực hiện cuộc gọi thoại, gọi video trong nhóm qua WebRTC và Coturn.

– Tiện ích tổ chức hoạt động chung: Quản lý album ảnh theo chủ đề, chia sẻ vị trí trực tiếp và điểm hẹn trên bản đồ, bảng kế hoạch cộng tác, tạo sự kiện có lịch lặp lại, xác nhận tham gia (RSVP) và nhắc lịch. Phạm vi này bao gồm bình chọn gắn với khung trò chuyện để thu thập ý kiến thành viên, vòng quay theo thư mục để chọn ngẫu nhiên một phương án và chức năng "Điều muốn nói" để chia sẻ nội dung ẩn danh trong nhóm.

– Thông báo, hỗ trợ và quản trị hệ thống: Gửi thông báo trong ứng dụng đối với lời mời và các hoạt động liên quan đến nhóm; tiếp nhận yêu cầu hỗ trợ từ người dùng. Đối với cổng quản trị, nhóm tập trung vào quản lý tài khoản và Circle, kiểm duyệt nội dung, xử lý báo cáo vi phạm, phản hồi yêu cầu hỗ trợ, theo dõi nhật ký thao tác quản trị và các chỉ số hoạt động cơ bản.

**Nội dung ngoài phạm vi nghiên cứu**

Đề tài không nghiên cứu hoặc triển khai chức năng kết bạn độc lập, quản lý danh sách bạn bè tách rời nhóm và nhắn tin cá nhân 1-1 giữa hai người dùng. Chức năng tìm kiếm người dùng chỉ phục vụ việc mời tham gia Circle. Hoạt động nhắn tin, gọi thoại, gọi video và chia sẻ nội dung được giới hạn trong phạm vi nhóm. Đề tài cũng không triển khai bảng tin công khai đại chúng, phát sóng trực tiếp quy mô lớn hoặc các chức năng mua bán và thanh toán.
