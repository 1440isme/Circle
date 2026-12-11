# MEMORY.md — Layer 1 Long-term Index

> Sổ tay ghi nhớ dài hạn (tối đa ~200 dòng). Được đọc tự động ở đầu mỗi phiên.
> Cập nhật theo `agentic/memory/MEMORY-PROTOCOL.md`.
> Các mục chi tiết theo chủ đề nằm ở `agentic/memory/topics/`.
> Nhật ký theo ngày nằm ở `agentic/memory/YYYY-MM-DD.md`.

## Facts & Context

- Trương Công Bình (23110184) & Ninh Thị Mỹ Hạnh (23110210) — đồ án tốt nghiệp CIRCLE, HCMUTE.
- Tech stack: NestJS + Prisma + PostgreSQL + Redis (apps/backend), Next.js (apps/web), Expo (apps/mobile).
- 10 Hard Gates là bất khả xâm phạm (sản phẩm thực, zero secret leaks, testing tự động, báo cáo tuần...).
- Peer review bắt buộc giữa Bình và Hạnh; không bao giờ tự merge PR.

## User Preferences & Rules

- Giao tiếp trực tiếp với kỹ sư trong phiên làm việc: tiếng Việt. Code, commit, PR description, PR review/comment, Issue description/comment, và tài liệu kỹ thuật: **100% tiếng Anh (cấm tuyệt đối tiếng Việt)**. — cập nhật 2026-12-05
- Conventional Commits; branch dạng `<type>/<issue-id>-<slug>`; không commit thẳng vào `main`/`develop`. — theo AGENTS.md, 2026-10-25
- Mọi tương tác AI đáng kể phải có entry `AI-XXXX` trong `docs/ai-usage/log.md` (tự động; hỏng tự động thì báo trong PR, không bịa entry). — theo AGENTS.md, 2026-10-25
- Trước khi implement tính năng: đọc playbook của module + cross-cutting gate trong `agentic/playbooks/`; báo cáo cuối có mục "Playbook conformance". — chốt 2026-10-25
- Ý tưởng tính năng mới → `agentic/playbooks/innovation-pool.md`, chờ duyệt; không tự implement. — chốt 2026-10-25
- **Mặc định đa nền tảng song hành & Dùng chung Component (Web + Mobile Parity & Shared Components Invariant):** Tuyệt đối cấm mất đồng bộ tính năng giữa Web và Mobile khi thực hiện bất kỳ chỉnh sửa nào. Ưu tiên tối đa dùng chung component/shared logic/layout nếu có thể; nếu khác biệt về layout thì phải giữ trọn vẹn ngôn ngữ thiết kế (Apple Liquid Glass) và hành vi chức năng tương đương (Web hover song song Mobile long-press). Không bao giờ làm riêng một bên. — chốt bởi Bình, 2026-10-25, tái khẳng định 2026-11-24.
- **Quy tắc Tuyệt Đối Không Tạo Modal Mới Nếu Đã Có Cái Tương Tự (Zero Duplicate Modals Invariant):** Tuyệt đối cấm tạo modal, dialog, action sheet hoặc popup mới nếu trong hệ sinh thái đã có component tương tự. Bắt buộc kế thừa, tham số hóa và dùng chung một component duy nhất (ví dụ `ActionChoiceModal`, `ConfirmModal`), chỉ truyền props/text/icon/hành động. Áp dụng cho toàn bộ tính năng và mọi ngóc ngách của nền tảng (Web & Mobile) nhằm tối ưu bundle load và đảm bảo độ nhất quán UI/UX 100%. — chốt bởi Bình, 2026-11-24.
- **Tự động kích hoạt Memory Protocol:** Tự nhận diện và lập tức ghi nhận mọi chỉ đạo, sửa lỗi, sở thích hoặc quy tắc làm việc của kỹ sư vào Layer 2/Layer 1 ngay trong lượt tương tác, không được bỏ sót và không chờ nhắc. — chốt bởi Bình, 2026-10-25
- **Tư duy sản phẩm & Trải nghiệm thực tế (Product & UX-First):** Không bao giờ làm tính năng theo kiểu "chạy được là xong" hay liệt kê checklist cho có. Đặt mình vào vị trí người dùng thực tế: tính năng có thực sự hữu ích không, có gây cảm hứng muốn dùng không; UI/UX phải chỉn chu và được kiểm chứng trực quan bằng công cụ. — chốt bởi Bình, 2026-10-27
- **Thẩm mỹ chuyên nghiệp, chống "AI Slop":** Không lạm dụng emoji sến súa (👋, ☕, 🍕...), icon lòe loẹt hay hiệu ứng hào quang tạo cảm giác rẻ tiền. UI phải chuẩn mực, sang trọng, tinh tế (typography sắc nét, khoảng trắng cân đối, viền hairline tinh xảo) mang lại độ legit cao như các sản phẩm hàng đầu. — chốt bởi Bình, 2026-10-27
- **Triết lý Radical Minimalism & Clean UI:** Giao diện tối giản tối đa, ít text nhất có thể. Cấm mọi text mô tả hiển nhiên, subtitle lặp lại tiêu đề, badge chú thích thừa (như lời khuyên đổi mật khẩu, hint empty state dài dòng, badge nháp thô). Ghim đưa lên header icon (rỗng/fill); cài đặt âm thanh gom vào Circle Settings; Light theme nút bấm phải phân biệt rõ với nền. — chốt bởi Bình, 2026-10-28
- **Zero Hardcoding Invariant:** 100% text giao diện (label, error, toast, alert, placeholder, aria-label) bắt buộc đi qua `@circle/shared` (`vi.ts` và `en.ts`). Tuyệt đối cấm hardcode bất kỳ chuỗi tiếng Việt/tiếng Anh nào trong component. — chốt bởi Bình, 2026-10-28
- **Tương tác tin nhắn ngữ cảnh & Emoji chuẩn hóa:** Web hover hiện 3 chấm dọc mở menu; Mobile nhấn giữ focus tin nhắn (nền mờ) với reaction emoji ở trên và hành động ở dưới. Toàn hệ thống dùng DUY NHẤT 1 bộ emoji; tab emoji picker chỉ dùng icon đại diện, bỏ tiêu đề chữ. — chốt bởi Bình, 2026-10-28
- **Tự kiểm toán Trải nghiệm & Độ hữu dụng (Feature Usability Audit):** Tuyệt đối không chuyển sang module mới khi cụm tính năng hiện tại chưa thực sự hữu ích và trơn tru. Bắt buộc nhập vai người dùng thực tế kiểm toán 5 trụ cột (đời thực, liền mạch với chat, giảm thiểu ma sát, đồng bộ thời gian thực, thẩm mỹ tinh tế) theo skill `feature-usability-audit.md`. — chốt bởi Bình, 2026-10-29
- **Kỷ luật Clean Repository:** Giữ sạch kho mã nguồn tuyệt đối; không để lại file rác, file nháp, script thử nghiệm tạm thời hay các câu lệnh kỹ thuật dư thừa trong repository. — chốt bởi Bình, 2026-11-01
- **Thẩm quyền PR & Phê duyệt:** Tuyệt đối nghiêm ngặt KHÔNG tự ý tạo Pull Request (PR) hoặc merge code khi chưa có sự chỉ thị và cho phép rõ ràng từ kỹ sư. — chốt bởi Bình, 2026-11-01
- **Quyền tự chủ khi triển khai:** Bình cho phép agent tự quyết các chi tiết triển khai hợp lý và tiếp tục không cần hỏi xác nhận; vẫn tuân thủ các Hard Rules và phải dừng nếu có xung đột phạm vi/nghiêm trọng theo quy định dự án. — theo Bình, 2026-11-29.
- **Ngưỡng ghi nhận AI Log (`docs/ai-usage/log.md`):** Chỉ ghi nhận entry `AI-XXXX` khi triển khai một tính năng hoàn chỉnh, thay đổi kiến trúc hoặc logic cốt lõi có quy mô đủ lớn. Tuyệt đối không ghi log cho các tinh chỉnh giao diện nhỏ lẻ (micro UI tweaks, chỉnh style/CSS vụn vặt). — chốt bởi Bình, 2026-11-01
- **Floating Glass Controls & Scroll-Under Content (Apple Liquid Glass Architecture):** Không tồn tại header/footer dạng khối hộp đặc thô cứng che khuất màn hình. Toàn bộ hệ thống (Web & Mobile) tuân thủ kiến trúc controls "nổi" trên lớp kính (glass layer) tách khỏi lớp nội dung (content layer): floating tab bar (lơ lửng cách mép đáy), floating toolbar (dạng viên thuốc dài), FAB (nút tròn đơn lẻ cho hành động chính), glass button (phủ chất liệu kính). Nội dung cuộn trượt tự do phía dưới lớp kính (scroll-under) với hiệu ứng làm mờ mép cuộn (scroll edge effect). Độ mờ kính (glass opacity & blur) phải vừa phải (Light: 90-94%, Dark: 88-92%, blur-xl / intensity 75-85), tuyệt đối không để quá trong suốt gây khó nhìn thấy icon/chữ. — chốt bởi Bình, 2026-11-01, 2026-11-02.
- **Mobile Circle Navigation:** Sau đăng nhập, người dùng đã có ít nhất 1 Circle được đưa thẳng vào Chat của Circle đầu tiên (web: /chat; mobile: /circle/[id]?tab=chat); người dùng chưa có Circle nào vào Overview/Home danh sách nhóm; bấm logo luôn về Home. (Phần điểm vào này thay thế ý “sau đăng nhập mở Overview” của chỉ đạo 2026-11-29 — xác nhận bởi Bình, 2026-12-06, PR #193.) Khi vào Circle, mặc định mở Home; header theo lịch sự kiện gồm control nổi tách rời: back, nút tên Circle dạng capsule có ellipsis (bấm mở full-screen Circle Settings modal), dropdown sát tên không có nền/vòng riêng, các nút Moments/Chat/Tools giãn cách và ghim phải. Khi vào Chat, ba nút chức năng dịch trái có animation để nhường chỗ menu ba chấm. Bỏ pill nav và 4 chấm; picker dùng chung hỗ trợ chuyển, tạo và tham gia Circle. — chỉ đạo mới nhất của Bình, 2026-11-29.
- **Quy trình Kiểm thử UI/UX Thực tế & Peer Review Chéo (Brave + Coordinator):** Mọi tính năng mới áp dụng quy trình chuẩn: Coordinator đồng bộ Web + Mobile + Backend + Shared -> test click thật trên Brave DevTools (`127.0.0.1:9222`, KHÔNG dùng Playwright; đủ Desktop/Tablet/Mobile-Web, Dark/Light, Glass/Flat, VI/EN, 0 lỗi console/HTTP) -> Independent Peer Reviewer audit toàn bộ `git diff` -> chạy đủ build/typecheck/unit test/repo gates trước khi commit/push. Chi tiết ở `topics/ui-qa-teamwork-workflow.md`. — chốt bởi Bình, 2026-11-11.
- **Đồng bộ hóa Git khi cập nhật nhánh:** Khi thực hiện pull code từ remote hoặc cập nhật tài liệu/tính năng, luôn chủ động merge nhánh `origin/develop` vào nhánh làm việc hiện tại để đảm bảo workspace luôn có mã nguồn và tài liệu mới nhất (chú ý kiểm tra và báo cáo xung đột trước khi áp dụng). — chốt bởi Hạnh, 2026-11-19.
- **Văn phong & cấu trúc hồ sơ nộp HCMUTE (Core Content Only, No AI Slop):** Mỗi file trong `docs/submission-hcmute/` chỉ chứa duy nhất **nội dung core** để dán/nộp trực tiếp lên cổng Quản lý Đề tài — **bỏ hoàn toàn** phần header giới thiệu thông tin sinh viên/GVHD, tiêu đề mẫu "HỒ SƠ NỘP...", mục xác nhận/chữ ký cuối bài và các mục lan man lặp ý. Viết theo đúng văn phong học thuật của Bình: khách quan, súc tích, xưng "nhóm", dùng gạch đầu dòng en-dash (`– `), bám sát mã nguồn thực tế trên `develop`; tuyệt đối không dùng từ ngữ AI slop, không emoji, không sơ đồ ASCII. — chốt bởi Bình, 2026-12-12.

## Corrections & Lessons

- [correction] Mặc định triển khai tính năng phải làm song song cả Web và Mobile; tuyệt đối cấm làm một bên rồi coi là hoàn thành (thay thế: thói quen làm web trước rồi mới làm mobile sau dẫn đến thiếu sót/mất trace) — theo Bình, 2026-10-25.
- [correction] Báo cáo tuần (W01–W19 nộp Khoa) phải có đầy đủ 5 mục (bổ sung mục 5. Những việc sẽ làm trong tuần tiếp theo), không phải chỉ 4 mục như quy định cũ. — theo yêu cầu người dùng, 2026-10-26.
- [correction] Phải đọc sâu và thấu đáo toàn bộ codebase trước khi nhận xét/đánh giá; không được grep hời hợt rồi kết luận chưa làm. Phải phân tích thấu đáo xem phần nào đã có nền móng, phần nào còn dang dở hoặc trải nghiệm còn thô để cải thiện nâng tầm trải nghiệm cho user. — theo Bình, 2026-10-27.
- [correction] Không đặt banner ghim hay modal hành động thô giữa màn hình chat (thay thế: ghim đưa lên Header icon; mobile long-press focus tin nhắn với emoji ở trên và action ở dưới) — theo Bình, 2026-10-28.
- [correction] Cắt bỏ toàn bộ text thừa, lời khuyên rườm rà, subtitle lặp lại tiêu đề, badge giải thích hiển nhiên ở mọi nơi — theo Bình, 2026-10-28.
- [correction] Tuyệt đối không fallback secret/token thật vào source code (`process.env.KEY || 'secret'`); bảo mật theo Hard Gate Zero Secret Leaks bằng pre-commit guard `check-secrets.sh`. Khi cập nhật git hook phải bảo toàn nguyên vẹn các pre-commit checks hiện có, cấm overwrite — theo Bình, 2026-10-29.
- [correction] Nguyên tắc song hành tuyệt đối (Web + Mobile Parity Invariant): Mọi chức năng, trừ khi người dùng nói rõ đích danh chỉ làm riêng cho Web hoặc riêng cho Mobile, mặc định BẮT BUỘC triển khai/sửa lỗi/tinh chỉnh đồng bộ trên CẢ 2 NỀN TẢNG (Web + Mobile) trong cùng một lượt. Tuyệt đối cấm chỉ làm một bên mà bỏ quên bên kia. — chốt bởi Bình, 2026-11-01.
- [correction] Nguyên tắc Icon Mộc & Bỏ Viền Hộp Nhân Tạo (Bare Icon Invariant): Tuyệt đối không bao bọc icon trong các hình vuông bo góc hoặc container nhân tạo (`w-6 h-6 rounded-lg bg-circle-primary/10`, `rounded-xl`,...). Trên toàn bộ nền tảng (Cột 3, Chat, Navigation,...), icon luôn hiển thị mộc trực tiếp trên nền của chính component cha. — chốt bởi Bình, 2026-11-01.
- [correction] Thẻ Chat Hoạt Động Chung Tối Giản & Vị Trí Mới Nhất (Minimalist Shared Cards & Single-Instance Invariant): Thẻ Poll và Vị trí trong chat bỏ hoàn toàn header và footer thừa, chỉ hiển thị nội dung trực quan (poll chỉ hiện câu hỏi + options; vị trí chỉ hiện map preview với overlay). Poll trong chat là duy nhất cho mỗi pollId (không xuất hiện 2 lần), khi có update phải chuyển về vị trí mới nhất và vị trí cũ không còn. Cột 3 nhấp vào poll phải cuộn mượt đến poll trong chat giống như tin nhắn ghim. — chốt bởi Bình, 2026-11-01.
- [correction] Nguyên tắc Floating Glass Controls & Scroll-Under Content: Không dùng header hay footer dạng thanh ngang cứng ngăn cách component; ưu tiên floating controls lơ lửng trên lớp kính ở mọi nơi (như logo app, profile user lơ lửng trên web). Nội dung trượt qua phía dưới lớp kính (scroll-under). Áp dụng đồng bộ cả Web và Mobile. — theo Bình, 2026-11-01.
- [correction] Độ Mờ Kính Cân Bằng & Rõ Ràng (Legible Balanced Glass Invariant): Chất liệu kính (Liquid Glass) phải có độ mờ và độ đục vừa phải (Light: 90-94%, Dark: 88-92%, blur cao), tuyệt đối không để quá trong suốt (như 8% hay 50%) khiến chữ, icon bị chìm vào nội dung trượt bên dưới gây khó nhìn thấy và khó thao tác. — theo Bình, 2026-11-02.
- [correction] Kiểm thử toàn diện & Khắc phục Dark theme và Layout Tạo Poll trong Chat: Phải lập kế hoạch kiểm thử chi tiết từng click người dùng trên trình duyệt thực tế (Brave DevTools 127.0.0.1:9222). Khắc phục triệt để lỗi hiển thị dark theme ở mọi nơi, sửa lỗi layout modal tạo poll khi nhấn nút (+) trong khung chat composer. — theo Bình, 2026-11-09.
- [correction] Trải nghiệm Chỉnh sửa Tin nhắn & Tương tác Inline (Messenger Style): Tin nhắn sau khi edit phải hiển thị nhãn "đã chỉnh sửa" (hoặc "edited") ở phía trên. Khi người dùng bấm vào chữ đó, hiển thị nội dung tin nhắn trước khi sửa ngay trong cùng box/bubble đó với độ mờ hơn (opacity thấp hơn) nằm ở phía trên nội dung mới (giống Messenger), KHÔNG mở popup hay modal. Mọi thao tác nhỏ trong ứng dụng phải triển khai inline tiện lợi nhất, cấm điều hướng sang màn hình khác chỉ để thực hiện hành động nhỏ. — theo Bình, 2026-11-09.
- [correction] **Unified Frosted-Flat UI & Clean Obsidian Dark Theme:** Hợp nhất Flat UI và Liquid Glass thành một ngôn ngữ thiết kế duy nhất (bỏ tùy chọn chọn giao diện khỏi System Settings trên cả Web và Mobile; bỏ bóng đổ nặng và viền bóng loáng; giữ cấu trúc phẳng trung tính + kính mờ nhẹ cho thanh nổi/popover). Dark theme dùng bảng màu Obsidian Clean (`#0B0C0E` canvas, `#16181B` surface, `#26292E` hairline). — chốt bởi Bình, 2026-11-24.
- [correction] **Menu mở rộng & Cài đặt Circle chuẩn mực:** Menu `(+)` thanh chat phải đồng bộ 1:1 giữa Web và Mobile (Đính kèm tệp, Bình chọn, Vị trí) và dùng icon đơn sắc đồng nhất (cấm mỗi nút một màu). Cài đặt Vòng tròn tổ chức theo cụm Card giống System Settings; hành động nguy hiểm (Giải tán/Rời nhóm) chỉ đặt trong Vùng nguy hiểm ở Tab 4; chọn màu chủ đề ở Tab 1 giữ nguyên tab, thông báo inline tại chỗ; nút Back/Close trong `EditProfileModal` tách biệt theo mode và bo tròn `rounded-full`. — chốt bởi Bình, 2026-11-24.
- [correction] **Cấm tuyệt đối tiếng Việt trong GitHub PR/Issue & Tài liệu kỹ thuật (English-Only GitHub & Technical Artifacts):** Toàn bộ PR description, PR review, PR comment, Issue description/comment, commit message, code, và tài liệu kỹ thuật bắt buộc viết **100% bằng tiếng Anh**. Tuyệt đối không pha trộn hoặc dùng tiếng Việt trong các nội dung này. — chốt bởi Bình, 2026-12-05.
- [correction] **Cấm tạo Issue/PR qua GitHub App AI (No AI App Attribution):** Tuyệt đối không tạo Issue/PR qua GitHub App AI (như `Meta Muse AI`, sẽ để lại nhãn bất biến `with Meta Muse AI` trên GitHub); luôn dùng `gh` CLI bằng token cá nhân của kỹ sư. Nơi duy nhất ghi nhận sử dụng AI là `docs/ai-usage/log.md`. — chốt bởi Bình, 2026-12-06.
- [correction] **Xử lý triệt để mục tiêu định lượng trong 1 PR (No Dripping PRs):** Khi nhận nhiệm vụ kéo chỉ số chất lượng (SonarCloud issues, Duplication, Coverage), bắt buộc tính đủ biên an toàn và dọn triệt để trong **1 PR duy nhất** thay vì làm rón rén qua nhiều PR nối tiếp gây mất thời gian review/merge của kỹ sư. — phê bình và chốt bởi Bình, 2026-12-12.

## Decisions (chỉ mục — chi tiết ở ADR/topic)

- D-001: Mobile dùng Expo bare workflow — 2026-10-20
- D-002: Realtime dùng Socket.IO kết hợp WebRTC mesh — 2026-10-21
- D-003: Giữ cấu trúc monorepo npm workspaces — 2026-10-22
- D-004: Mọi tính năng giao diện mới phải đạt song hành Web và Mobile (Web + Mobile parity) ngay từ đầu — 2026-10-25
- D-005: Loại bỏ hoàn toàn AI Slop, hướng tới thẩm mỹ tinh tế, sang trọng, tối giản và chuyên nghiệp — 2026-10-27
- D-006: Khắc cốt ghi tâm Radical Minimalism: Cắt giảm mọi text/chú thích thừa, ghim lên header icon, gom sound settings, emoji chuẩn hóa — 2026-10-28
- D-007: Tự kiểm toán Usability theo 5 trụ cột trước khi chuyển tính năng mới — 2026-10-29
- D-008: Hard Gate Zero Secret Leaks với pre-commit git guard và CI check; cấm lộ token/credentials trong source code — 2026-10-29
- D-009: Hợp nhất UI thành Unified Frosted-Flat + Obsidian Clean Dark; bỏ UI Style switcher — 2026-11-24
- Mô hình quản trị: toàn hệ thống chỉ 2 vai trò User / Admin — Admin gộp toàn quyền (không tách Super Admin/Admin thường) vì CIRCLE là MXH nhóm, không phải e-commerce. — chốt bởi Bình, 2026-10-25

## Open loops

- Khởi động Giai đoạn Tuần 11 – 12 (Module 8 & Module 9):
  - Issue #128 (Bình): US-NOTIF-001 — Realtime In-App Notification Center & Mobile Push Notification Service (Web & Mobile Parity, đã bổ sung các nâng cấp UI/UX Command Center, Unified UI, Circle Settings & Composer Parity trong working tree, chờ review & commit).
  - Issue #120 (Hạnh) & #125 (Bình): Đã hoàn tất và merge vào develop (PR #126, #127).
- **Lịch trình nộp hồ sơ HCMUTE chính thức (cập nhật 12/12/2026 từ cổng Quản Lý Đề Tài):**
  - **12/12/2026:** Mục 01 Mục tiêu (`16:44`, đã nộp chờ GVHD), Mục 02 Phạm vi (`16:46`, đã nộp chờ GVHD), Mục 04 Bản cam kết & Metrics (`16:49`, chưa nộp — cần GVHD xác nhận).
  - **Báo cáo tuần:** Tuần 1–10 đã duyệt, Tuần 11–13 chờ duyệt; BC Tuần 14 (`16/12/2026`), BC Tuần 15 (`23/12/2026`).
  - **31/12/2026:** Báo cáo cuối cùng PDF (`09:54`, cần GVHD xác nhận), Mục 03 (`16:48`), Mục 05 (`16:50`), Mục 06 (`22:32`), Mục 07 (`22:33`), Mục 08–09 (`22:34`), Mục 10–11 (`22:35`), Mục 12–13 (`22:36`, Mục 13 cần GVHD xác nhận).
  - **Bảo vệ:** Báo cáo phản biện (GVPB: TS. Huỳnh Xuân Phụng) `04/01/2027`; Báo cáo hội đồng `18/01/2027`.

## Core Reference Topics (Lớp 3 — bối cảnh sâu)

- [Architecture](architecture.md) — Durable architectural choices: Modular Monolith, module encapsulation, shared types contract.
- [Gotchas](gotchas.md) — Known traps, pitfalls, and framework quirks (Prisma + Neon pooling, Expo WebRTC, Socket.IO auth, ViewShot).
- [Verified facts](verified-facts.md) — Technical realities confirmed by inspecting code and dependencies.
- [Decisions](decisions.md) — Summary of key Architectural Decision Records (ADRs).
- [Floating Glass Controls](topics/floating-glass-controls.md) — Chuẩn thiết kế Floating Glass Controls & Scroll-Under Content (Apple Liquid Glass Architecture) cho Web và Mobile.
- [UI/UX QA & Teamwork Workflow](topics/ui-qa-teamwork-workflow.md) — Quy trình chuẩn Coordinator + Brave DevTools Live QA + Independent Peer Review + Checklist tương phản/portal/inline cho mọi tính năng mới.
- [Reporting Workflow](reporting-workflow.md) — Quy định báo cáo kép (GVHD 2 tuần/lần vs. Khoa 1 tuần/lần, lệch track 4 tuần, cấu trúc 5 mục).
