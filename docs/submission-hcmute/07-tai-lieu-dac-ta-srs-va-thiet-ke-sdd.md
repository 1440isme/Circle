# 07. Đặc tả yêu cầu và thiết kế CIRCLE

Đặc tả và thiết kế đầy đủ nằm ở Chương 3 và Chương 4 của [báo cáo tiểu luận](../thesis/BaoCao-TLCN-CIRCLE.docx). Trang này đối chiếu từng use case với mã nguồn tại commit [e3602e52](https://github.com/1440isme/Circle/tree/e3602e521f95442ca81a2e0b16c3dc80320ca95a). Mã UC theo [danh mục tình huống sử dụng](../requirements/use-cases.md). Mã YC là mã yêu cầu của lần đối chiếu đó, không phải mã user story trong báo cáo. Một YC có thể liên quan đến nhiều UC. Dấu – chỉ nghiệp vụ chưa tách thành dòng riêng trong 15 yêu cầu tiêu biểu. Mỗi UC có hai tình huống nghiệm thu, A cho luồng chính và B cho ngoại lệ hoặc điều kiện biên.

## 1. Từ yêu cầu đến mã nguồn

[Đặc tả, quy tắc nghiệp vụ và từ điển dữ liệu](../requirements/SRS.md). Mỗi dòng dẫn đến một thao tác đại diện trong bộ điều khiển và một mô hình Prisma liên quan. Thêm tiền tố `/api/v1` vào các đường dẫn bên dưới.

| Mã | Chức năng | YC | Bộ điều khiển | Mô hình |
| --- | --- | --- | --- | --- |
| UC01 | Đăng ký | YC01 | [POST /auth/verify-otp](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.controller.ts#L202) | [User](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L88) |
| UC02 | Đăng nhập | – | [POST /auth/login](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.controller.ts#L118) | [RefreshToken](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L143) |
| UC03 | Khôi phục mật khẩu | – | [POST /auth/reset-password](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.controller.ts#L271) | [User](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L88) |
| UC04 | Quản lý hồ sơ cá nhân | – | [PATCH /auth/profile](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.controller.ts#L369) | [UserProfile](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L128) |
| UC05 | Đổi mật khẩu & quản lý phiên | – | [DELETE /auth/sessions/:sessionId](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.controller.ts#L502) | [RefreshToken](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L143) |
| UC06 | Tìm người dùng & gợi ý từ Circle chung | – | [GET /auth/users/search](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/auth/auth.controller.ts#L450) | [User](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L88) |
| UC07 | Tạo Circle mới | YC02 | [POST /circles](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.controller.ts#L49) | [Circle](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L231) |
| UC08 | Mời thành viên vào Circle | YC02 | [POST /circles/:id/invites](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.controller.ts#L206) | [CircleInvite](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L330) |
| UC09 | Tham gia Circle | YC03 | [POST /circles/join](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.controller.ts#L80) | [CircleJoinRequest](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L347) |
| UC10 | Duyệt yêu cầu & quản lý thành viên | YC03 | [PATCH /circles/:id/join-requests/:requestId](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.controller.ts#L369) | [CircleMember](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L270) |
| UC11 | Cập nhật thông tin & thiết lập Circle | – | [PATCH /circles/:id](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.controller.ts#L189) | [Circle](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L231) |
| UC12 | Chuyển quyền sở hữu Circle | – | [POST /circles/:id/transfer-ownership](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.controller.ts#L320) | [CircleMember](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L270) |
| UC13 | Rời khỏi Circle | – | [POST /circles/:id/leave](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.controller.ts#L305) | [CircleMembershipHistory](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L314) |
| UC14 | Giải tán Circle | – | [DELETE /circles/:id](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circles/circles.controller.ts#L387) | [Circle](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L231) |
| UC15 | Đăng và xem khoảnh khắc | YC06 | [POST /moments](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/moments/moments.controller.ts#L35) | [MomentVisibility](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L495) |
| UC16 | Xem & tương tác khoảnh khắc | YC06 | [POST /moments/:id/react](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/moments/moments.controller.ts#L111) | [MomentReaction](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L509) |
| UC17 | Nhắn tin nhóm đa phương tiện | YC04 | [POST /channels/:channelId/messages](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/chat/chat.controller.ts#L57) | [Message](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L383) |
| UC18 | Quản lý & tra cứu tin nhắn | YC05 | [POST /messages/:messageId/read](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/chat/chat.controller.ts#L136) | [MessageReceipt](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L899) |
| UC19 | Gọi thoại / video nhóm | YC07 | [POST /circles/:circleId/calls](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/calls/calls.controller.ts#L41) | [CallSession](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L867) |
| UC20 | Quản lý kho lưu trữ | YC10 | [POST /circles/:circleId/albums](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.controller.ts#L152) | [SharedAlbum](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L541) |
| UC21 | Tạo và tham gia bình chọn | YC08 | [POST /circles/:circleId/polls/:pollId/vote](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.controller.ts#L1244) | [PollVote](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L672) |
| UC22 | Tạo và tham gia vòng quay | YC11 | [POST /circles/:circleId/wheels/:wheelId/spin](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.controller.ts#L359) | [DecisionWheel](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L709) |
| UC23 | Quản lý Lịch sự kiện & RSVP | YC09 | [PUT /circles/:circleId/calendar-events/:eventId/rsvp](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.controller.ts#L813) | [CalendarEventRsvp](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L815) |
| UC24 | Quản lý bảng kế hoạch | YC11 | [PUT /circles/:circleId/planning-sheets/:sheetId/cells/:cellId](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.controller.ts#L1004) | [SheetCell](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L607) |
| UC25 | Chia sẻ vị trí trực tiếp | YC10 | [POST /circles/:circleId/live-locations/stop](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.controller.ts#L1100) | [LiveLocationShare](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L833) |
| UC26 | Gửi bài viết ẩn danh | YC12 | [POST /circles/:circleId/anonymous-posts](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/circle-tools/circle-tools.controller.ts#L625) | [AnonymousPost](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L756) |
| UC27 | Quản lý thông báo | YC13 | [PATCH /notifications/:id/read](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/notifications/notifications.controller.ts#L62) | [Notification](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L175) |
| UC28 | Báo cáo vi phạm | – | [POST /reports](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/moderation/moderation.controller.ts#L27) | [ModerationReport](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L1030) |
| UC29 | Gửi & theo dõi yêu cầu hỗ trợ | YC14 | [POST /support](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/support/support.controller.ts#L27) | [SupportCase](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L969) |
| UC30 | Xem Dashboard & thống kê tăng trưởng | – | [GET /admin/metrics](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/admin/admin.controller.ts#L41) | [User](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L88) |
| UC31 | Quản lý người dùng & danh bạ Circle | YC15 | [POST /admin/users/:id/revoke-sessions](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/admin/admin.controller.ts#L118) | [RefreshToken](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L143) |
| UC32 | Kiểm duyệt báo cáo & Audit Log | YC15 | [POST /admin/moderation/:id/decisions](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/moderation/moderation.controller.ts#L63) | [ModerationAudit](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L1043) |
| UC33 | Phản hồi yêu cầu hỗ trợ | YC14 | [POST /admin/support/:id/replies](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/src/modules/support/support.controller.ts#L68) | [SupportMessage](https://github.com/1440isme/Circle/blob/e3602e521f95442ca81a2e0b16c3dc80320ca95a/apps/backend/prisma/schema.prisma#L984) |

## 2. Thiết kế theo phân hệ

[circle-auth-usecase](../requirements/diagrams/circle-auth-usecase.puml)

[circle-management-admin-usecase](../requirements/diagrams/circle-management-admin-usecase.puml)

[circle-workspace-usecase](../requirements/diagrams/circle-workspace-usecase.puml)

### 2.1. Ngữ cảnh

```mermaid
flowchart LR
  G[Khách] -->|Đăng ký và đăng nhập| C[CIRCLE]
  U[Thành viên] -->|Trao đổi và phối hợp| C
  O[Chủ nhóm] -->|Quản lý nhóm| C
  A[Quản trị viên] -->|Kiểm duyệt và hỗ trợ| C
  C -->|Mã xác thực| S[Dịch vụ thư điện tử]
  C -->|Thông báo| P[Dịch vụ thông báo đẩy]
```

### 2.2. Thành phần

```mermaid
flowchart LR
  W[Next.js và giao diện quản trị] --> API[NestJS]
  M[React Native và Expo] --> API
  W <--> GW[Socket.IO]
  M <--> GW
  API --> D[Dịch vụ nghiệp vụ]
  D --> GW
  D --> ORM[Prisma] --> DB[(PostgreSQL)]
  D --> R[(Redis)]
```

### 2.3. Dữ liệu nhóm

```mermaid
erDiagram
    User ||--o{ CircleMember : joins
    Circle ||--o{ CircleMember : includes
    Circle ||--o{ Channel : contains
    Channel ||--o{ Message : stores
    User ||--o{ Message : sends
    Message ||--o{ MessageReceipt : tracks
    User ||--o{ Moment : publishes
    Moment ||--o{ MomentVisibility : targets
    Circle ||--o{ MomentVisibility : permits
```

UC06 dùng `auth.service.ts` dòng 1086 để tìm tài khoản đã kích hoạt theo tên hoặc định danh. Từ khóa rỗng trả danh sách rỗng. Đường dẫn `circles/friends/selectable` tại `circles.controller.ts` dòng 142 gọi dịch vụ có đọc quan hệ Friendship ở dòng 309 của `circles.service.ts`. Đây là nguồn gợi ý mời vào nhóm. Chưa đủ căn cứ để kết luận mọi gợi ý đều xuất phát từ một Circle chung.

### 2.4. Tuần tự gửi tin và thiết lập cuộc gọi

```mermaid
sequenceDiagram
    actor A as Người gửi
    participant C as ChatController
    participant S as ChatService
    participant D as PostgreSQL
    participant G as ChatGateway
    actor B as Thành viên cùng kênh
    A->>C: POST channels/:channelId/messages
    C->>S: sendMessage
    S->>D: Đối chiếu tư cách thành viên và tin gốc
    alt Có quyền và tin gốc hợp lệ
        S->>D: Lưu tin nhắn
        S->>G: broadcastNewMessage
        G-->>B: Tin mới trong kênh
    else Ngoài quyền hoặc sai kênh
        S-->>C: Từ chối yêu cầu
        C-->>A: Thông báo lỗi
    end
```

```mermaid
sequenceDiagram
    participant A as Người gọi
    participant G as CallsGateway
    participant B as Người nhận
    A->>G: call:initiate
    G-->>B: call:incoming
    B->>G: call:join
    G-->>A: call:participant-joined
    A->>G: webrtc:signal
    G-->>B: webrtc:signal
    B->>G: webrtc:signal
    G-->>A: webrtc:signal
    A<<->>B: Luồng WebRTC trực tiếp hoặc qua TURN
```

Các điểm đối chiếu gồm `chat.service.ts` dòng 434, `chat.gateway.ts` dòng 361 và `calls.gateway.ts` dòng 68, 168, 208. Việc nhận tín hiệu chưa chứng minh hai thiết bị nghe hoặc nhìn thấy nhau.

### 2.5. Triển khai

```mermaid
flowchart LR
  C[Thiết bị] -->|Tên miền chính| W[Web trên Vercel]
  C -->|Tên miền API| T[Traefik trên VPS]
  T --> B[Backend]
  B --> P[(PostgreSQL)]
  B --> R[(Redis)]
  C <--> TURN[Coturn]
```

Web được triển khai tự động trên Vercel. Cấu hình trong `docker-compose.prod.yml` mô tả dịch vụ và định tuyến trên VPS. Để xác nhận một lần triển khai phải đối chiếu nhật ký thực thi với phiên bản phục vụ sau triển khai.

## 3. Đối chiếu các hình trong Chương 4

| Sơ đồ | Vị trí kiểm tra | Nội dung đối chiếu |
| --- | --- | --- |
| Ngữ cảnh, Hình 4.1 | apps/web, apps/mobile và modules/auth | Điểm truy cập của người dùng và các dịch vụ bên ngoài. |
| Thành phần, Hình 4.2 | apps/backend/src/app.module.ts và thư mục modules | Đăng ký các phân hệ và dịch vụ dùng chung. |
| Dữ liệu, Hình 4.3 và 4.4 | apps/backend/prisma/schema.prisma | Các thực thể, khóa và quan hệ. |
| Tuần tự gửi tin, Hình 4.5 | modules/chat | Điểm nhận yêu cầu, hàm sendMessage và hàm broadcastNewMessage. |
| Tuần tự gọi nhóm, Hình 4.6 | modules/calls | Các sự kiện call và webrtc:signal. |
| Tuần tự chia sẻ khoảnh khắc, Hình 4.7 | modules/moments | Tạo bài, kiểm tra phạm vi hiển thị và xử lý ảnh ở nền. |
| Triển khai, Hình 4.8 | docker-compose.prod.yml và trạng thái Vercel trên GitHub | Định tuyến theo tên miền, mạng nội bộ và vùng lưu trữ. |
