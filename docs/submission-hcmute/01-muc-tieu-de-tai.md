1. Tính cấp thiết của đề tài

Trong bối cảnh chuyển đổi số mạnh mẽ, mạng xã hội đã trở thành phương tiện quan trọng trong giao tiếp và kết nối xã hội. Tuy nhiên, các nền tảng mạng xã hội đại chúng hiện nay chủ yếu được xây dựng nhằm phục vụ nhu cầu chia sẻ nội dung rộng rãi và duy trì tương tác cá nhân. Điều này khiến những nhóm có mối quan hệ gần gũi như nhóm bạn bè, gia đình, câu lạc bộ sinh viên hoặc nhóm học tập vẫn gặp khó khăn khi cần duy trì một không gian trao đổi riêng tư, tập trung và thuận tiện cho các hoạt động chung.

Bên cạnh đó, hoạt động của một nhóm thường được thực hiện trên nhiều ứng dụng khác nhau. Thành viên sử dụng Zalo, Messenger hoặc Telegram để nhắn tin; Google Meet, Zoom hoặc Discord để trao đổi trực tuyến; Google Calendar, Notion hoặc ghi chú để quản lý lịch trình; các công cụ bình chọn riêng biệt để đưa ra quyết định; và dịch vụ lưu trữ đám mây để chia sẻ hình ảnh, tài liệu. Việc phải chuyển đổi liên tục giữa các nền tảng làm phân tán thông tin, gây gián đoạn quá trình trao đổi, khiến nội dung dễ bị bỏ sót và làm giảm hiệu quả phối hợp giữa các thành viên.

Qua khảo sát thực tế trên 30 người, nhóm ghi nhận phần lớn người tham gia khảo sát gặp bất tiện khi phải sử dụng từ 3 đến 5 ứng dụng khác nhau để duy trì hoạt động của một nhóm; đồng thời, số đông mong muốn có một nền tảng tích hợp chuyên biệt, trong đó các hoạt động trao đổi, lưu trữ hình ảnh và công cụ cộng tác được thực hiện trong cùng một không gian. Kết quả khảo sát cho thấy nhu cầu về một môi trường số thống nhất, hỗ trợ các nhóm duy trì kết nối và tổ chức hoạt động thuận tiện hơn.

Xuất phát từ thực tiễn trên, CIRCLE được định hướng phát triển theo triết lý “Nhóm là trung tâm”. Khác với các nền tảng lấy hồ sơ cá nhân hoặc bảng tin đại chúng làm trọng tâm, CIRCLE xem không gian nhóm là môi trường chính để các thành viên trao đổi, chia sẻ và tổ chức hoạt động chung. Các tài nguyên và tương tác như tin nhắn, khoảnh khắc, album, lịch hẹn, vị trí và công cụ cộng tác được gắn với từng nhóm cụ thể, giúp thông tin được tập trung và thuận tiện theo dõi.

Xuất phát từ những lý do trên, nhóm quyết định thực hiện đề tài “Xây dựng nền tảng mạng xã hội kết nối và tương tác nhóm – CIRCLE”.

2. Mục tiêu của đề tài

Mục tiêu tổng quát của đề tài là nghiên cứu, phân tích, thiết kế, xây dựng và triển khai nền tảng mạng xã hội kết nối và tương tác nhóm CIRCLE trên các nền tảng Web và Mobile, đồng thời cung cấp cổng quản trị dành cho quản trị viên hệ thống. Nền tảng hướng đến việc tạo lập một không gian tương tác nhóm tập trung, riêng tư và thuận tiện, hỗ trợ người dùng trao đổi thông tin, chia sẻ khoảnh khắc, lưu trữ kỷ niệm và phối hợp tổ chức các hoạt động chung. Đề tài tập trung vào hai nhóm đối tượng chính là Người dùng (End-User) và Quản trị viên hệ thống (Admin). Cụ thể:

Về mặt chức năng:

Module dành cho Người dùng (End-User):
– Quản lý tài khoản và hồ sơ cá nhân: hỗ trợ đăng ký, đăng nhập (tài khoản nội bộ và Google OAuth), xác thực OTP qua email, bảo vệ bằng Cloudflare Turnstile và xác thực thiết bị di động (Apple App Attest, Google Play Integrity), cập nhật thông tin cá nhân và quản lý các thiết lập tài khoản (song ngữ Việt – Anh, giao diện sáng/tối).
– Kết nối và quản lý nhóm: hỗ trợ tìm kiếm người dùng để gửi và xử lý lời mời tham gia nhóm trực tiếp; tạo nhóm, tham gia nhóm qua mã mời/liên kết mời hoặc phê duyệt, quản lý thành viên và phân quyền Owner/Member trong từng không gian nhóm.
– Giao tiếp nhóm thời gian thực: hỗ trợ gửi và nhận tin nhắn văn bản, hình ảnh, video, tệp tin và tin nhắn thoại; đồng thời cung cấp các thao tác trích dẫn, phản hồi, chỉnh sửa tin nhắn kèm lịch sử chỉnh sửa, biểu cảm cảm xúc, trạng thái đã xem và ghim tin nhắn quan trọng.
– Chia sẻ khoảnh khắc: cho phép người dùng chụp (bao gồm chụp camera kép trên thiết bị di động), chia sẻ hình ảnh kèm nội dung ngắn và tương tác nhanh với khoảnh khắc của các thành viên trong phạm vi một hoặc nhiều nhóm được chỉ định.
– Giao tiếp trực tuyến: hỗ trợ cuộc gọi thoại và cuộc gọi video nhóm thông qua công nghệ WebRTC, phục vụ nhu cầu trao đổi trực tiếp giữa các thành viên.
– Tiện ích quản lý sinh hoạt nhóm: hỗ trợ quản lý album hình ảnh theo chủ đề, chia sẻ vị trí trực tiếp và điểm hẹn trên bản đồ, lập lịch sự kiện có lặp lại kèm xác nhận tham gia (RSVP) và nhắc nhở, tạo bình chọn gắn với khung trò chuyện, sử dụng vòng quay lựa chọn ngẫu nhiên theo thư mục và bảng kế hoạch cộng tác (bao gồm ngân sách và chia chi phí).
– Không gian “Điều muốn nói”: hỗ trợ thành viên chia sẻ tâm tư hoặc thông điệp ẩn danh và bày tỏ cảm xúc trong phạm vi nhóm theo các quy tắc và quyền riêng tư của hệ thống.
– Thông báo và hỗ trợ: cung cấp thông báo trong ứng dụng theo thời gian thực và thông báo đẩy trên thiết bị di động đối với tin nhắn, lời mời, hoạt động nhóm và các sự kiện liên quan; đồng thời cho phép người dùng gửi yêu cầu hỗ trợ đến quản trị viên.

Module dành cho Quản trị viên (Admin):
– Xây dựng cổng quản trị tập trung tích hợp tại `/admin`, hỗ trợ quản lý tài khoản người dùng, theo dõi trạng thái hoạt động, khóa/mở khóa tài khoản và thu hồi phiên đăng nhập.
– Quản lý, giám sát các không gian nhóm và hỗ trợ kiểm duyệt nội dung theo quy định của hệ thống.
– Tiếp nhận, xem xét và xử lý các báo cáo vi phạm nội dung hoặc hành vi không phù hợp; tiếp nhận và phản hồi yêu cầu hỗ trợ từ người dùng.
– Thống kê các chỉ số hoạt động cơ bản như số lượng người dùng mới, số lượng nhóm, mức độ tương tác, tình trạng hoạt động của hệ thống và lưu vết nhật ký thao tác quản trị (Audit Log).

Về mặt phi chức năng:
– Đảm bảo tính nhất quán và toàn vẹn dữ liệu trong quá trình lưu trữ, cập nhật và đồng bộ giữa các thành phần của hệ thống.
– Đáp ứng yêu cầu bảo mật thông tin thông qua cơ chế xác thực (JWT Access/Refresh Token Rotation, băm mật khẩu bằng bcrypt) và phân quyền phù hợp; bảo vệ dữ liệu cá nhân, nội dung trao đổi và quyền riêng tư theo từng nhóm.
– Đảm bảo khả năng truyền tải dữ liệu thời gian thực với độ trễ thấp đối với các chức năng nhắn tin, thông báo, chia sẻ khoảnh khắc và tương tác nhóm.
– Tối ưu hiệu năng truy vấn dữ liệu và khả năng xử lý đồng thời khi có nhiều thành viên cùng nhắn tin, bình chọn, chia sẻ nội dung hoặc tham gia cuộc gọi.
– Thiết kế giao diện Web theo hướng Responsive, phù hợp với các kích thước màn hình phổ biến; tối ưu và giữ đồng nhất trải nghiệm sử dụng trên thiết bị di động Android và iOS.
– Đảm bảo tính ổn định, khả năng bảo trì và mở rộng của hệ thống thông qua việc tổ chức mã nguồn rõ ràng, phân tách trách nhiệm giữa các module nghiệp vụ.

Về mặt công nghệ:
– Nghiên cứu và áp dụng mô hình kiến trúc Modular Monolith kết hợp mô hình Client–Server trong cấu trúc Monorepo nhằm tổ chức mã nguồn hợp lý, phân tách ranh giới các module nghiệp vụ, thuận tiện cho việc kiểm thử, bảo trì và mở rộng.
– Xây dựng hệ thống Backend và RESTful API bằng NestJS 10 kết hợp TypeScript; sử dụng Prisma ORM 5 để quản lý truy cập dữ liệu và PostgreSQL 16 làm hệ quản trị cơ sở dữ liệu quan hệ. Redis 7 được sử dụng cho bộ nhớ đệm và cơ chế pub/sub (kết hợp `@socket.io/redis-adapter`).
– Phát triển ứng dụng Web và cổng quản trị bằng Next.js 14 và React 18; xây dựng ứng dụng di động đa nền tảng bằng React Native và Expo; sử dụng Tailwind CSS để hỗ trợ xây dựng giao diện.
– Ứng dụng WebSocket và Socket.IO để truyền tải dữ liệu và giao tiếp thời gian thực hai chiều giữa máy chủ và các ứng dụng khách; sử dụng Expo Push Service cho thông báo đẩy trên thiết bị di động và SMTP (Nodemailer) cho gửi email xác thực.
– Nghiên cứu và tích hợp WebRTC (mô hình mesh tối đa 6 thành viên) cho chức năng gọi thoại, gọi video nhóm; cấu hình máy chủ STUN/TURN với Coturn nhằm hỗ trợ thiết lập kết nối trong các môi trường mạng khác nhau.
– Tích hợp lưu trữ và phân phối đa phương tiện theo từng loại nội dung: sử dụng ImageKit để lưu trữ và tối ưu hóa hình ảnh (khoảnh khắc, album, ảnh đính kèm), Cloudinary để lưu trữ và xử lý video, kết hợp vùng lưu trữ cục bộ bền vững trên máy chủ (Docker volume) cho tệp tài liệu và tin nhắn thoại.
– Sử dụng Docker Compose kết hợp Traefik v3 để đóng gói, định tuyến và cấp chứng chỉ HTTPS; sử dụng GitHub Actions để tự động hóa quy trình kiểm tra mã nguồn, phân tích tĩnh (SonarCloud), quét bí mật (Gitleaks), kiểm thử, xây dựng và triển khai liên tục (CI/CD).
