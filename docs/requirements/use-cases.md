# CIRCLE — TÀI LIỆU ĐẶC TẢ USE CASE (USE CASE SPECIFICATIONS)

> **Tài liệu thuộc phân hệ:** Software Requirements Specification (SRS) & Phân tích thiết kế hệ thống CIRCLE.  
> **Căn cứ yêu cầu:** [PROJECT_GOD.md](../../PROJECT_GOD.md) (Triết lý **Group-First**), [Capability Catalog](../capabilities/README.md) và [SITEMAP](../../.agents/SITEMAP.md).  
> **Nguồn sơ đồ PlantUML:**
> - [`diagrams/circle-auth-usecase.puml`](diagrams/circle-auth-usecase.puml)
> - [`diagrams/circle-management-admin-usecase.puml`](diagrams/circle-management-admin-usecase.puml)
> - [`diagrams/circle-workspace-usecase.puml`](diagrams/circle-workspace-usecase.puml)

---

## 1. Nhận diện Tác nhân (Actors)

| Nhóm | Tác nhân | Vai trò & Quyền hạn |
|---|---|---|
| **Người dùng (5)** | **Khách vãng lai (`Guest`)** | Người dùng chưa đăng nhập hệ thống |
| | **Người dùng (`User`)** | Người dùng đã xác thực tài khoản; thao tác hồ sơ, tìm người quen, tạo/tham gia Circle, thông báo, an toàn & hỗ trợ |
| | **Thành viên Circle (`Circle Member`)** | Kế thừa `User` — thành viên `ACTIVE` trong một Circle; sử dụng khoảnh khắc, chat nhóm, gọi nhóm và công cụ cộng tác |
| | **Chủ Circle (`Circle Owner`)** | Kế thừa `Circle Member` — người sở hữu duy nhất của Circle; duyệt yêu cầu, trục xuất thành viên, thiết lập, chuyển quyền và giải tán Circle |
| | **Quản trị viên hệ thống (`System Admin`)** | Vận hành Web Admin Portal (`/admin`): thống kê, quản lý người dùng/Circle, kiểm duyệt báo cáo & hỗ trợ |
| **Bên thứ 3 (2)** | **`Email Service`** | Gửi mã OTP kích hoạt tài khoản (`UC01`) và khôi phục mật khẩu (`UC03`) |
| | **`Google OAuth`** | Xác thực danh tính khi người dùng chọn đăng nhập bằng Google (`UC02`) |

---

## 2. Sơ đồ Use Case theo phân hệ (PlantUML)

### 2.1. Tài khoản & Xác thực (`UC01` – `UC05`)

![Sơ đồ Use Case — Tài khoản & Xác thực](diagrams/circle-auth-usecase.png)

### 2.2. Kết nối Circle, An toàn & Quản trị (`UC06` – `UC14`, `UC27` – `UC33`)

![Sơ đồ Use Case — Kết nối Circle, An toàn & Quản trị](diagrams/circle-management-admin-usecase.png)

### 2.3. Giao tiếp & Công cụ cộng tác nhóm (`UC15` – `UC26`)

![Sơ đồ Use Case — Giao tiếp & Công cụ cộng tác nhóm](diagrams/circle-workspace-usecase.png)

---

## 3. Danh mục 33 Use Case chuẩn Sea-level

### Phân hệ 1 — Tài khoản & Xác thực (5 UC)

| Mã | Tên Use Case | Tác nhân chính | Tác nhân ngoài | Luồng chi tiết / Thao tác gộp bên trong |
|---|---|---|---|---|
| **UC01** | Đăng ký | Guest | Email Service | Nhập thông tin, nhận & xác thực OTP, gửi lại OTP |
| **UC02** | Đăng nhập | Guest | Google OAuth | Đăng nhập Email/Mật khẩu hoặc Google Sign-In |
| **UC03** | Khôi phục mật khẩu | Guest | Email Service | Nhập email, nhận OTP, đặt mật khẩu mới |
| **UC04** | Quản lý hồ sơ cá nhân | User | — | Cập nhật tên hiển thị, ảnh đại diện, tiểu sử |
| **UC05** | Đổi mật khẩu & quản lý phiên | User | — | Đổi mật khẩu, xem danh sách thiết bị, đăng xuất phiên |

### Phân hệ 2 — Kết nối & Quản trị Circle (9 UC)

| Mã | Tên Use Case | Tác nhân chính | Tác nhân ngoài | Luồng chi tiết / Thao tác gộp bên trong |
|---|---|---|---|---|
| **UC06** | Tìm người dùng & gợi ý từ Circle chung | User | — | Tìm theo tên/email, xem danh sách người quen từ các Circle chung |
| **UC07** | Tạo Circle mới | User | — | Nhập thông tin Circle, chọn thành viên mời ban đầu |
| **UC08** | Mời thành viên vào Circle | Circle Member | — | Mời trực tiếp qua picker hoặc chia sẻ link/mã mời |
| **UC09** | Tham gia Circle | User | — | Chấp nhận/từ chối lời mời hoặc xin tham gia qua link/mã mời |
| **UC10** | Duyệt yêu cầu & quản lý thành viên | Circle Owner | — | Duyệt/từ chối đơn gia nhập, trục xuất thành viên vi phạm |
| **UC11** | Cập nhật thông tin & thiết lập Circle | Circle Member / Owner | — | Sửa tên/ảnh/màu/biệt danh (Member); chỉnh sĩ số, chế độ duyệt (Owner) |
| **UC12** | Chuyển quyền sở hữu Circle | Circle Owner | — | Chọn Owner mới kèm xác thực mật khẩu |
| **UC13** | Rời khỏi Circle | Circle Member | — | Tự nguyện rời nhóm *(nếu là Owner khi còn thành viên khác thì `<<include>>` UC12)* |
| **UC14** | Giải tán Circle | Circle Owner | — | Đóng vĩnh viễn Circle kèm xác thực mật khẩu |

### Phân hệ 3 — Giao tiếp & Chia sẻ Realtime trong Circle (5 UC)

| Mã | Tên Use Case | Tác nhân chính | Tác nhân ngoài | Luồng chi tiết / Thao tác gộp bên trong |
|---|---|---|---|---|
| **UC15** | Đăng và xem khoảnh khắc | Circle Member | — | Chụp ảnh/quay video hoặc chọn tệp, chọn Circle xem, xem lịch sử & xóa Moment của mình |
| **UC16** | Xem & tương tác khoảnh khắc | Circle Member | — | Xem feed Moment, thả cảm xúc, phản hồi trích dẫn vào chat |
| **UC17** | Nhắn tin nhóm đa phương tiện | Circle Member | — | Gửi text, ảnh/video/file, voice, reply, @mention, chỉnh sửa kèm lịch sử, thả reaction |
| **UC18** | Quản lý & tra cứu tin nhắn | Circle Member | — | Thu hồi tin nhắn, xóa phía mình (`FOR_ME`), ghim/bỏ ghim, tìm kiếm |
| **UC19** | Gọi thoại / video nhóm | Circle Member | — | Khởi tạo, tham gia, bật/tắt mic/cam, kết thúc cuộc gọi WebRTC |

### Phân hệ 4 — Công cụ cộng tác nhóm (7 UC)

| Mã | Tên Use Case | Tác nhân chính | Tác nhân ngoài | Luồng chi tiết / Thao tác gộp bên trong |
|---|---|---|---|---|
| **UC20** | Quản lý kho lưu trữ | Circle Member | — | Xem kho phương tiện chung (ảnh, video, tệp, link); tạo album, tải ảnh lên, xóa ảnh của mình |
| **UC21** | Tạo và tham gia bình chọn | Circle Member | — | Tạo câu hỏi, bỏ/đổi phiếu realtime, đóng bình chọn |
| **UC22** | Tạo và tham gia vòng quay | Circle Member | — | Nhập lựa chọn và quay ngẫu nhiên đồng bộ cho cả nhóm |
| **UC23** | Quản lý Lịch sự kiện & RSVP | Circle Member | — | Tạo/sửa/hủy sự kiện, xác nhận tham gia (RSVP), nhận nhắc hẹn |
| **UC24** | Quản lý bảng kế hoạch | Circle Member | — | Tạo bảng kế hoạch, chỉnh sửa cột/hàng/ô realtime và chia sẻ bảng vào chat |
| **UC25** | Chia sẻ vị trí trực tiếp | Circle Member | — | Bật/tắt chia sẻ GPS trên bản đồ nhóm và thiết lập điểm hẹn |
| **UC26** | Gửi bài viết ẩn danh | Circle Member | — | Đăng tâm sự/góp ý ẩn danh hoàn toàn trong Circle |

### Phân hệ 5 — Thông báo, An toàn & Hỗ trợ (3 UC)

| Mã | Tên Use Case | Tác nhân chính | Tác nhân ngoài | Luồng chi tiết / Thao tác gộp bên trong |
|---|---|---|---|---|
| **UC27** | Quản lý thông báo | User | — | Xem hộp thư thông báo, đánh dấu đã đọc, cài đặt mute/nhận push |
| **UC28** | Báo cáo vi phạm | User | — | Báo cáo tin nhắn, Moment, bài ẩn danh, Circle hoặc tài khoản vi phạm |
| **UC29** | Gửi & theo dõi yêu cầu hỗ trợ | User | — | Tạo ticket hỗ trợ/phản hồi và xem trả lời từ Admin |

### Phân hệ 6 — Quản trị Hệ thống Web Portal `/admin` (4 UC)

| Mã | Tên Use Case | Tác nhân chính | Tác nhân ngoài | Luồng chi tiết / Thao tác gộp bên trong |
|---|---|---|---|---|
| **UC30** | Xem Dashboard & thống kê tăng trưởng | System Admin | — | Xem metrics tài khoản, Circle hoạt động, retention |
| **UC31** | Quản lý người dùng & danh bạ Circle | System Admin | — | Tra cứu user/Circle, xem lịch sử, tạm khóa/mở khóa tài khoản |
| **UC32** | Kiểm duyệt báo cáo & Audit Log | System Admin | — | Nhận case từ hàng đợi report, xem bằng chứng, xử lý & ghi Audit Log |
| **UC33** | Phản hồi yêu cầu hỗ trợ | System Admin | — | Lọc, trả lời và đóng ticket hỗ trợ của thành viên |
