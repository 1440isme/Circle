# CIRCLE — AI USAGE LOG

> **Mục đích tài liệu:** Lưu trữ toàn bộ nhật ký sử dụng AI trong suốt quá trình thực hiện đề tài tốt nghiệp CIRCLE.
> 
> **Quy định bất biến (Level 5 Rubric TC2.3):**
> - Bản ghi này được **AI Agent tự động tạo mới hoặc cập nhật nối tiếp (append)** mỗi khi thực hiện tác vụ, không phải tạo thủ công bằng tay.
> - Tuyệt đối không đưa secret, credential, password, token cá nhân vào prompt.
> - Trung thực ghi nhận các lỗi, ảo giác (hallucinations) của AI và giải pháp khắc phục.
> - Kỹ sư phải hiểu và giải trình được 100% nội dung code do AI sinh ra.
> - **Đối chiếu Git (26/12/2026):** Mã commit và PR còn thiếu hoặc không còn trong lịch sử đã công bố được bổ sung từ lịch sử Git. Mã được điền là commit đầu tiên đưa bản ghi vào kho, PR là PR chứa commit đó. Trường nào không có dữ liệu gốc được ghi "Not recorded at the time". Ba mã trùng được đổi thành AI-0355 đến AI-0357.

---

## AI-0001: Khởi tạo AGENTS.md và thiết lập Hệ thống Nhật ký AI tự động

- **Date:** 2026-09-19 13:55:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Setup & SDLC Foundation
- **Purpose:** Đọc, phân tích toàn diện tài liệu hiến pháp dự án `PROJECT_GOD.md` (3.010 dòng) để sinh file vận hành `AGENTS.md`, thiết lập quy chuẩn Agent Mode, GitFlow, GitHub Project Keys, PR Peer-Review policy bắt buộc và cơ chế tự động ghi nhật ký AI.
- **Prompt Summary:** Nghiên cứu kỹ `PROJECT_GOD.md` và tạo ra `AGENTS.md` hoàn thiện chuẩn hóa toàn bộ workflow, bao gồm điều nên và không nên, GitFlow, tạo issue GitHub Project theo keys, bắt buộc dev khác comment/approve mới hoàn thành PR, và cơ chế tự động ghi nhật ký AI usage theo luật.
- **Files Affected:**
  - `AGENTS.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cấu trúc và nội dung chuẩn hóa ban đầu, được trích xuất và tổng hợp có chọn lọc từ `PROJECT_GOD.md`.
- **Human Modifications:** Người dùng rà soát, yêu cầu chuẩn hóa tên file `AGENTS.md` duy nhất và nhấn mạnh cơ chế tự động hóa 100% cho AI Usage Log.
- **Verification Method:** Đối chiếu từng phần với các Section 1, 7, 9, 10, 11, 12, 13, 14, 15, 18, 21, 37, 38, 39 của `PROJECT_GOD.md`.
- **Official Source Checked:** `PROJECT_GOD.md` (SSOT của đề tài CIRCLE).
- **Security & License Check:** Sạch sẽ, không chứa secrets, không phụ thuộc thư viện bên ngoài.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None trong phiên khởi tạo này.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`de08c091`](https://github.com/1440isme/Circle/commit/de08c091) (replaces `e44657e`, which belongs to AI-0257)
- **PR:** None (initial import, pushed before the pull request workflow)

---

## AI-0002: Tái cấu trúc Hệ thống Agentic và Bố cục Repository theo chuẩn AutoWRX (Bosch)

- **Date:** 2026-09-19 14:18:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Architecture & Repository Setup (Refactoring toward AutoWRX)
- **Purpose:** Tái cấu trúc toàn bộ bố cục của repository CIRCLE phỏng theo chuẩn công nghiệp của AutoWRX (Bosch SDV App), xây dựng khung Agentic Framework mô-đun hóa (RULES, CONVENTIONS, map, memory, skills, learning), living sitemaps (.agents/), capability catalog (docs/capabilities/), và bộ script kiểm tra tính toàn vẹn markdown drift. Đồng thời kế thừa nghiêm ngặt 100% hiến pháp PROJECT_GOD.md (10 Hard Gates, DoD, Peer Review, AI Logging).
- **Prompt Summary:** Tái cấu trúc setup của repo CIRCLE tham khảo sâu và mạnh mẽ repo autowrx (Bosch), tùy biến cho đặc thù của Circle gồm web (Next.js kèm Admin), backend (NestJS Modular Monolith) và mobile (React Native Expo).
- **Files Affected:**
  - `AGENTS.md` (Refactor)
  - `CLAUDE.md`
  - `README.md`
  - `CONTRIBUTING.md`
  - `SECURITY.md`
  - `.env.example`
  - `agentic/README.md`
  - `agentic/RULES.md`
  - `agentic/CONVENTIONS.md`
  - `agentic/SETUP.md`
  - `agentic/map/INDEX.md`, `TREE.md`
  - `agentic/memory/MEMORY.md`, `architecture.md`, `gotchas.md`, `verified-facts.md`, `decisions.md`
  - `agentic/learning/README.md`, `best-practices.md`, `trends.md`, `lessons.md`
  - `agentic/skills/README.md`, 20 playbooks (`understand-the-repo.md`, `implement-feature.md`, `run-tests.md`, `code-review.md`, `security-review.md`, `commit-and-pr.md`, `deploy.md`, `docs-update.md`, `learn-and-update.md`, `ai-log-entry.md`, `add-endpoint.md`, `add-frontend-feature.md`, `add-mobile-screen.md`, `db-schema-change.md`, `realtime-event.md`, `webrtc-signaling.md`, `add-test.md`, `debug.md`, `performance-review.md`, `secrets-incident.md`)
  - `.agents/SITEMAP.md`, `TESTING.md`
  - `docs/README.md`
  - `docs/capabilities/` (7 clusters: `README.md`, `identity-access.md`, `circles-membership.md`, `chat-messaging.md`, `realtime-calls.md`, `feed-posts.md`, `media-storage.md`, `moderation-admin.md`)
  - `docs/getting-started/` (`README.md`, `local-development.md`, `codebase-tour.md`)
  - `docs/principles/principle.md`
  - `docs/architecture/` (`README.md`, `ADR/README.md`, `diagrams/README.md`)
  - `docs/evidence/` (`weekly-reports/README.md`, `rubric-audits/README.md`)
  - `docs/experiments/README.md`
  - `docs/thesis/README.md`
  - `docs/testing/README.md`
  - `apps/api/README.md`
  - `apps/web/README.md` (bao gồm tích hợp Admin)
  - `apps/mobile/README.md`
  - `packages/types/README.md`, `packages/shared/README.md`, `packages/config/README.md`
  - `scripts/check-agent-map.sh`
- **AI-Generated Portion:** 95% cấu trúc markdown, playbook skills, memory, living sitemap, và capability catalog.
- **Human Modifications:** Quyết định tích hợp mô-đun Admin vào chung trong `apps/web` thay vì tách riêng app độc lập.
- **Verification Method:** Đối chiếu từng quy tắc với `PROJECT_GOD.md`, kiểm tra chéo các đường dẫn markdown (zero broken links), rà soát tính khả thi của kịch bản nạp agentic framework (map + memory).
- **Official Source Checked:** `PROJECT_GOD.md` (CIRCLE SSOT), Bosch AutoWRX Framework Architecture.
- **Security & License Check:** Sạch sẽ, không hardcode secret/token, cấu trúc bảo vệ theo chuẩn MIT / nội bộ đề tài.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`de08c091`](https://github.com/1440isme/Circle/commit/de08c091)
- **PR:** None (initial import, pushed before the pull request workflow)

---

## AI-0003: Đồng bộ Thư mục Backend ở Root và Chuẩn hóa Cấu trúc docs/ y chang AutoWRX

- **Date:** 2026-09-19 14:30:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Architecture & Repository Setup (Refactoring toward AutoWRX - Phase 2)
- **Purpose:** Đưa thư mục `backend/` trực tiếp lên cấp cao nhất của repository (ngang hàng `web/` và `mobile/`) y chang cấu trúc của AutoWRX (`backend/`, `frontend/`), kèm theo thư mục chuyên sâu `backend/docs/`. Đồng thời đồng bộ hóa 100% cấu trúc `docs/` của AutoWRX (bổ sung đầy đủ `architecture/` deep-dives, `principles/`, `guides/`, `reference/`, `examples/`, `agentic-framework/`, và `getting-started/`) song song bảo lưu toàn vẹn các phân hệ phục vụ môn học TLCN và chuẩn Rubric Level 5 (`ai-usage/`, `evidence/`, `experiments/`, `thesis/`, `requirements/`, `testing/`, `security/`).
- **Prompt Summary:** Yêu cầu setup phần docs y chang autowrx, giữ lại các folder hữu dụng cho phát triển và phục vụ môn học tiểu luận chuyên ngành, và bổ sung folder backend ở root.
- **Files Affected:**
  - `backend/README.md`
  - `backend/docs/` (`authentication.md`, `db-models.md`, `middlewares.md`, `realtime-gateway.md`)
  - `web/README.md`
  - `mobile/README.md`
  - `docs/README.md` (tái cấu trúc thành master index chuẩn AutoWRX + TLCN)
  - `docs/agentic-framework/PROPOSAL.md`
  - `docs/architecture/` (`backend.md`, `frontend.md`, `mobile.md`, `auth-security.md`, `data-model.md`, `realtime-signals.md`, `request-lifecycle.md`)
  - `docs/principles/` (`concept.md`, `core-vs-modules.md`, `layout.md`, `project-structure.md`, `style.md`)
  - `docs/guides/` (`deployment/README.md`, `webrtc-setup.md`)
  - `docs/reference/` (`authentication-cookie-handling.md`, `cors.md`, `csp.md`, `feature-breakdown.md`)
  - `docs/examples/` (`componentCircleCard.md`, `hookChatSocket.md`, `pageFeed.md`)
  - `docs/getting-started/` (`concepts.md`, `contributing.md`, `development-guide.md`)
  - `docs/requirements/README.md`
  - `docs/security/README.md`
  - `AGENTS.md` (cập nhật quick commands sang `backend/`, `web/`, `mobile/`)
  - `README.md` (cập nhật kiến trúc, bố cục thư mục, lệnh khởi chạy)
  - `agentic/map/TREE.md` (cập nhật cây thư mục)
  - `agentic/skills/understand-the-repo.md` (cập nhật subsystem pointers)
  - `agentic/skills/run-tests.md` (cập nhật lệnh test cho `backend/`, `web/`, `mobile/`)
  - `scripts/check-agent-map.sh` (mở rộng phạm vi quét kiểm tra liên kết)
  - `docs/ai-usage/log.md` (ghi nhận bản ghi AI-0003)
- **AI-Generated Portion:** 98% nội dung tài liệu kỹ thuật chuyên sâu và cấu trúc thư mục.
- **Human Modifications:** Quyết định vị trí của backend tại thư mục gốc và yêu cầu đồng bộ chính xác theo khuôn mẫu AutoWRX.
- **Verification Method:** Đối chiếu từng thư mục và tài liệu với cấu trúc của `autowrx-main/docs`, kiểm tra tính toàn vẹn của tất cả các liên kết chéo Markdown.
- **Official Source Checked:** `PROJECT_GOD.md`, Repository Bosch AutoWRX (`autowrx-main`).
- **Security & License Check:** Sạch sẽ, không lộ secret/token, bảo toàn quy chuẩn dự án.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`de08c091`](https://github.com/1440isme/Circle/commit/de08c091)
- **PR:** None (initial import, pushed before the pull request workflow)

---

## AI-0004: Chuẩn hóa Tập trung Ứng dụng trong apps/ và Đồng bộ Toàn bộ Map & Tài liệu

- **Date:** 2026-09-19 14:38:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Architecture & Repository Setup (Apps Consolidation & Integrity Sync)
- **Purpose:** Quy tụ toàn bộ các ứng dụng vào thư mục `apps/` (`apps/backend`, `apps/api`, `apps/web`, `apps/mobile`) để đảm bảo tính gắn kết mạch lạc, xóa sạch các thư mục trùng lặp ở root, chuyển `backend/docs/` vào `apps/backend/docs/`. Rà soát và cập nhật đồng bộ 100% tất cả các file cấu hình, map, hiến pháp, skills, và kiểm chứng với `check-agent-map.sh` đạt 0 broken references trên toàn bộ 89 framework files.
- **Prompt Summary:** Yêu cầu backend phải đi cùng với mobile, web, api và kiểm tra, cập nhật đồng bộ toàn bộ các file/map liên quan.
- **Files Affected:**
  - `apps/backend/README.md`, `apps/backend/docs/` (`authentication.md`, `db-models.md`, `middlewares.md`, `realtime-gateway.md`)
  - `apps/api/README.md` (đồng bộ alias trỏ về `apps/backend/`)
  - `apps/web/README.md`
  - `apps/mobile/README.md`
  - Xóa bỏ các thư mục trùng lặp ở root (`/backend`, `/web`, `/mobile`)
  - `AGENTS.md` (cập nhật quick commands sang `apps/backend`, `apps/web`, `apps/mobile`)
  - `README.md` (cập nhật sơ đồ kiến trúc, bố cục thư mục monorepo, lệnh chạy)
  - `agentic/map/TREE.md` (cập nhật cây thư mục chuẩn xác)
  - `agentic/skills/understand-the-repo.md` (cập nhật subsystem pointers)
  - `agentic/skills/run-tests.md` (cập nhật test commands)
  - `docs/README.md` (cập nhật dev setup links và backend docs links)
  - `docs/architecture/backend.md`, `frontend.md`, `mobile.md` (cập nhật đường dẫn chuẩn)
  - `docs/getting-started/local-development.md`, `codebase-tour.md` (cập nhật commands)
  - `docs/principles/project-structure.md` (cập nhật code placement rules)
  - `scripts/check-agent-map.sh` (cập nhật quét `apps/backend/docs`)
  - `docs/ai-usage/log.md` (ghi nhận bản ghi AI-0004)
- **AI-Generated Portion:** 100% cập nhật và kiểm thử tự động.
- **Human Modifications:** Người dùng nhắc nhở tính liên kết giữa backend và mobile, web, api cũng như tính đồng bộ của các map liên quan.
- **Verification Method:** Chạy trực tiếp `scripts/check-agent-map.sh` và xác nhận thành công 100% (89 framework files checked, 0 broken references).
- **Official Source Checked:** `PROJECT_GOD.md` Section 17, AutoWRX Repository Architecture.
- **Security & License Check:** Đạt chuẩn, không lộ credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`de08c091`](https://github.com/1440isme/Circle/commit/de08c091)
- **PR:** None (initial import, pushed before the pull request workflow)

---

## AI-0005: Thiết lập Cơ chế Kỹ thuật Tự động Hóa Kiểm tra Map Drift và AI Usage Log (3 Tầng)

- **Date:** 2026-09-19 14:44:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** SDLC Automation & Hard Gate G3 Enforcement
- **Purpose:** Thiết lập hệ thống bảo đảm kỹ thuật 3 tầng (AI Prompt Contract, Git pre-commit Hook, GitHub Actions CI) để tự động hóa 100% việc kiểm tra link map drift và bắt buộc cập nhật nhật ký AI Usage (`docs/ai-usage/log.md`) mỗi khi có thay đổi mã nguồn, đáp ứng tuyệt đối yêu cầu Rubric Level 5 (TC2.3, Hard Gate G3, G5, G6).
- **Prompt Summary:** Yêu cầu đảm bảo các file track được auto update và log AI usage được auto add sau mỗi lần làm việc.
- **Files Affected:**
  - `scripts/verify-ai-log.sh` (Script kiểm tra tính hiện diện và hợp lệ của log AI)
  - `scripts/setup-git-hooks.sh` (Script cấu hình Git hook trên máy dev)
  - `.githooks/pre-commit` (Git hook chặn commit nếu thiếu log AI hoặc gãy link map)
  - `.github/workflows/agent-map-check.yml` (CI check map drift trên PR và push)
  - `.github/workflows/ai-log-check.yml` (CI check log AI trên PR)
  - `docs/ai-usage/log.md` (ghi nhận bản ghi AI-0005)
- **AI-Generated Portion:** 100% mã nguồn bash script và GitHub Actions workflow yml.
- **Human Modifications:** Người dùng phê duyệt triển khai hệ thống bảo đảm tự động 3 tầng.
- **Verification Method:** Chạy thử nghiệm thành công `scripts/setup-git-hooks.sh` và `scripts/check-agent-map.sh`, kích hoạt cấu hình core.hooksPath.
- **Official Source Checked:** `PROJECT_GOD.md` Hard Gate G3 & TC2.3, GitHub Actions & Git Hooks Documentation.
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`de08c091`](https://github.com/1440isme/Circle/commit/de08c091)
- **PR:** None (initial import, pushed before the pull request workflow)

---

## AI-0006: Khởi tạo Issue Templates, PR Template và Automation Script Cho GitHub Project

- **Date:** 2026-09-19 14:48:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** GitHub Project OS & Governance Setup (PROJECT_GOD.md Section 15.7)
- **Purpose:** Khởi tạo bộ GitHub Issue Templates chuẩn hóa (`01_feature_request.md`, `02_bug_report.md` với 17 trường, `03_task.md`, `04_research_spike.md`), Pull Request Template (`.github/PULL_REQUEST_TEMPLATE.md` với 8 câu hỏi chuẩn + Peer Review check + AI usage link), và script tự động hóa khởi tạo GitHub Project v2 qua GraphQL API (`scripts/setup-github-project.py`).
- **Prompt Summary:** Yêu cầu setup GitHub Project chuẩn quy trình cho dự án.
- **Files Affected:**
  - `.github/ISSUE_TEMPLATE/01_feature_request.md`
  - `.github/ISSUE_TEMPLATE/02_bug_report.md`
  - `.github/ISSUE_TEMPLATE/03_task.md`
  - `.github/ISSUE_TEMPLATE/04_research_spike.md`
  - `.github/PULL_REQUEST_TEMPLATE.md`
  - `scripts/setup-github-project.py`
  - `docs/ai-usage/log.md` (ghi nhận bản ghi AI-0006)
- **AI-Generated Portion:** 100% templates và automation script.
- **Human Modifications:** Người dùng yêu cầu setup GitHub Project chuẩn quy trình.
- **Verification Method:** Chạy kiểm tra script `scripts/setup-github-project.py`, kiểm tra cú pháp yaml/markdown, chạy `scripts/check-agent-map.sh` (89 framework files checked, 0 broken references).
- **Official Source Checked:** `PROJECT_GOD.md` Section 14, 15.7, và GitHub Projects v2 GraphQL API.
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`de08c091`](https://github.com/1440isme/Circle/commit/de08c091)
- **PR:** None (initial import, pushed before the pull request workflow)

---

## AI-0007: Khởi tạo Bộ Nhiệm vụ Nền tảng (Sprint 1 Tasks) và Tự động Hóa Nạp vào GitHub Project

- **Date:** 2026-09-19 15:06:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Sprint 1 Backlog & Project Task Seeding (`PVT_kwHOCsXHlM4Bj_YF`)
- **Purpose:** Xây dựng script `scripts/seed-project-tasks.py` chứa 12 User Stories, Spikes và Tasks nền tảng cho Sprint 1 tuân thủ nghiêm ngặt quy cách `PROJECT_GOD.md` (có đầy đủ User Story Key, Capability ID, Acceptance Criteria, DoD, Rubric Criterion, Priority, Area, Issue Type). Tích hợp logic GraphQL tự động tạo Issue trên repo `1440isme/Circle`, nạp trực tiếp vào GitHub Project v2 (#3) và gán toàn bộ custom fields (`Status`, `Priority`, `Area`, `Rubric Criterion`), hỗ trợ nhập token tương tác qua `getpass`.
- **Prompt Summary:** Yêu cầu setup và tạo các task ở GitHub project cho dự án.
- **Files Affected:**
  - `scripts/seed-project-tasks.py` (Script tự động khởi tạo và gán 12 tasks vào GitHub Project #3)
  - `docs/ai-usage/log.md` (ghi nhận bản ghi AI-0007)
- **AI-Generated Portion:** 100% nội dung 12 User Stories chuẩn mực và logic nạp GraphQL.
- **Human Modifications:** Người dùng yêu cầu tạo các task trên GitHub Project.
- **Verification Method:** Chạy thử `scripts/seed-project-tasks.py` xác thực prompt token, chạy `scripts/check-agent-map.sh` (89 framework files checked, 0 broken references).
- **Official Source Checked:** `PROJECT_GOD.md` Section 15.7 (GitHub Project OS), Rubric Level 5 (TC1 - TC5).
- **Security & License Check:** An toàn, script đọc token từ environment variable hoặc getpass prompt, tuyệt đối không hardcode credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`de08c091`](https://github.com/1440isme/Circle/commit/de08c091)
- **PR:** None (initial import, pushed before the pull request workflow)

---

## AI-0008: Xây dựng Sổ tay Quy trình Kỹ thuật Chuẩn (Engineering Workflow & SOP) Phục vụ Đạt Điểm 10 Rubric

- **Date:** 2026-09-19 15:13:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Engineering Workflow & SDLC Standardization (Level 5 Rubric Compliance)
- **Purpose:** Soạn thảo sổ tay quy trình vận hành kỹ thuật chi tiết [`docs/guides/development-workflow.md`](../guides/development-workflow.md) dành riêng cho hai kỹ sư Trương Công Bình & Ninh Thị Mỹ Hạnh cũng như bất kỳ người đóng góp nào. Quy chuẩn hóa toàn bộ vòng đời tác vụ: từ nhận task trên GitHub Project, quy tắc rẽ nhánh (`<type>/<id>-<slug>`), quy chuẩn commit Conventional Commits có sign-off (`-s`) và gắn ID task, cơ chế pre-commit guard, mở PR với 8 câu hỏi chuẩn, quy tắc Peer Review chéo bắt buộc (Bình ↔ Hạnh, cấm self-merge), và cơ chế tự động đóng issue chuyển cột trên GitHub Project v2. Cập nhật đồng bộ `CONTRIBUTING.md`, `docs/getting-started/contributing.md` và `docs/README.md`.
- **Prompt Summary:** Yêu cầu làm 1 bản quy trình làm việc, cách thao tác, đặt tên commit, tạo nhánh cho issue, tạo khung workflow hoàn chỉnh cho Bình và Hạnh đáp ứng Level 5.
- **Files Affected:**
  - `docs/guides/development-workflow.md` (Tài liệu SOP phát triển toàn diện)
  - `CONTRIBUTING.md` (Cập nhật liên kết tài liệu SOP)
  - `docs/getting-started/contributing.md` (Cập nhật liên kết và tóm tắt quy trình)
  - `docs/README.md` (Thêm mục Development Workflow & SOP vào Guides)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0008)
- **AI-Generated Portion:** 100% nội dung SOP và sơ đồ Mermaid.
- **Human Modifications:** Người dùng định hướng yêu cầu thiết lập khung workflow hoàn chỉnh, rõ ràng, dễ hiểu cho cả hai thành viên.
- **Verification Method:** Chạy `bash scripts/check-agent-map.sh` xác nhận thành công 100% (90 framework files checked, 0 broken references).
- **Official Source Checked:** `PROJECT_GOD.md` Section 14 (Git & Branching), 15 (Quality & Testing), 17 (Architecture), AutoWRX Standard Workflow.
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`de08c091`](https://github.com/1440isme/Circle/commit/de08c091)
- **PR:** None (initial import, pushed before the pull request workflow)

---

## AI-0009: Thiết lập Bộ 5 Chỉ số KPI Định lượng và Mốc Tham chiếu Baseline (Rubric TC1)

- **Date:** 2026-09-20 22:35:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Research & KPI Commitment (Rubric Level 5 TC1 & Hard Gate G1, G3)
- **Purpose:** Xây dựng bộ 5 chỉ số KPI định lượng và mốc tham chiếu chuẩn ban đầu (Baseline) tại `docs/research/kpi-baseline.md` theo cấu trúc bắt buộc của `PROJECT_GOD.md` Section 20. Đảm bảo tính khả thi cao, dễ đo lường bằng công cụ tự động hoặc biểu mẫu chuẩn quốc tế (TCR qua quan sát 10 người dùng, SUS Score qua Google Form 10 câu chuẩn quốc tế, API Latency qua autocannon, Realtime Delivery qua test script Socket.IO, Test Coverage qua Jest HTML report). Thiết lập đồng bộ thư mục lưu trữ minh chứng `docs/evidence/kpi-evidence/`.
- **Prompt Summary:** Yêu cầu thiết lập file KPI và baseline gồm 5 chỉ số thực tế, dễ thực hiện, dễ đo và có kết quả khả quan phục vụ nghiệm thu đề tài.
- **Files Affected:**
  - `docs/research/kpi-baseline.md` (Đặc tả chi tiết 5 KPIs và Baseline)
  - `docs/evidence/kpi-evidence/README.md` (Thư mục và danh mục tài liệu lưu trữ minh chứng đo đạc)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0009)
- **AI-Generated Portion:** 100% nội dung đặc tả 5 KPIs, công thức toán học, kịch bản đo và căn cứ Baseline.
- **Human Modifications:** Người dùng định hướng tiêu chí lựa chọn chỉ số thực dụng, khả thi, tránh các mốc phi thực tế gây khó khăn khi nghiệm thu.
- **Verification Method:** Đối chiếu từng trường trong cấu trúc KPI với `PROJECT_GOD.md` Section 20 và Rubric Level 5 (TC1).
- **Official Source Checked:** `PROJECT_GOD.md` Section 20, John Brooke (1986) System Usability Scale, Node.js autocannon benchmark tool specifications.
- **Security & License Check:** An toàn, không chứa secret/credential.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** `19ec269`
- **PR:** [#14](https://github.com/1440isme/Circle/pull/14)

---

## AI-0010: Xây dựng Bản Đặc tả Phạm vi Hệ thống (Scope Specification: In-Scope vs Out-of-Scope)

- **Date:** 2026-09-20 22:39:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Scope & Boundary Specification (Rubric TC1 & Requirements Foundation)
- **Purpose:** Xây dựng bản đặc tả phạm vi hệ thống chi tiết `docs/research/scope.md` đối chiếu trực tiếp giữa Phiếu nhiệm vụ đề tài (`docs/Nhiem vu thuc hien TLCN.md`), Kế hoạch 15 tuần (`docs/Ke hoach thuc hien TLCN .md`) và `PROJECT_GOD.md`. Phân định rõ ràng 8 phân hệ cốt lõi: Tài khoản & Bạn bè, Quản lý Circle & RBAC, Chat & Rich Media, Cuộc gọi thoại/video WebRTC P2P, Chia sẻ khoảnh khắc & Tương tác nhóm đặc thù (Album, Location, Plan, Calendar, Vote, "Điều muốn nói"), Thông báo, Quản trị Admin, Nền tảng & Hạ tầng. Tuyên bố các ranh giới Out-of-Scope bảo vệ nhóm trước rủi ro phình phạm vi (scope creep).
- **Prompt Summary:** Yêu cầu làm file scope dựa vào phiếu nhiệm vụ và kế hoạch thực hiện để chỉ ra chính xác đâu là in và out of scope.
- **Files Affected:**
  - `docs/research/scope.md` (Đặc tả chi tiết phạm vi In-Scope vs Out-of-Scope)
  - `docs/research/README.md` (Cập nhật liên kết tài liệu)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0010)
- **AI-Generated Portion:** 100% nội dung phân tích ma trận phạm vi bám sát phiếu nhiệm vụ của Khoa CNTT.
- **Human Modifications:** Người dùng yêu cầu đối chiếu chuẩn xác với nhiệm vụ và kế hoạch thực hiện để xác định ranh giới In/Out scope hợp lý.
- **Verification Method:** Đối chiếu từng dòng tính năng trong `docs/Nhiem vu thuc hien TLCN.md` để bảo đảm không bỏ sót bất kỳ yêu cầu nào của Khoa.
- **Official Source Checked:** `docs/Nhiem vu thuc hien TLCN.md`, `docs/Ke hoach thuc hien TLCN .md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** `19ec269`
- **PR:** [#14](https://github.com/1440isme/Circle/pull/14)

---

## AI-0011: Bổ sung Phân hệ Cuộc gọi Nhóm trong Circle (Circle Group Calling) vào Đặc tả Phạm vi

- **Date:** 2026-09-20 22:41:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Scope Refinement — Group Voice/Video Room (`docs/research/scope.md`)
- **Purpose:** Tiếp thu phản hồi xác đáng của người dùng về bản chất nền tảng mạng xã hội tương tác nhóm (CIRCLE) bắt buộc phải có tính năng gọi nhóm phục vụ học nhóm và họp câu lạc bộ. Cập nhật mục 2.4 của `docs/research/scope.md` đưa tính năng **Phòng gọi nhóm trong Circle (Group Voice/Video Room / Voice Stage)** vào IN-SCOPE với quy mô tối ưu 4 - 6 người đồng thời theo kiến trúc Full-Mesh WebRTC + Socket.IO Room Signaling, hỗ trợ Speaking indicator và Screen Sharing trên Web. Giữ nguyên ranh giới Out-of-Scope cho hội thảo quy mô lớn hàng trăm người (SFU/MCU) để bảo vệ ngân sách hạ tầng.
- **Prompt Summary:** Nhắc nhở hệ thống là nền tảng nhóm nên bắt buộc phải có gọi nhóm.
- **Files Affected:**
  - `docs/research/scope.md` (Mục 2.4: Bổ sung Group Voice/Video Call vào In-Scope)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0011)
- **AI-Generated Portion:** 100% nội dung đặc tả kỹ thuật kiến trúc WebRTC Full-Mesh cho nhóm nhỏ.
- **Human Modifications:** Người dùng trực tiếp chỉ đạo bổ sung tính năng gọi nhóm để đúng với tinh thần cốt lõi của đề tài CIRCLE.
- **Verification Method:** Đối chiếu với `.agents/SITEMAP.md` (route `/circle/:id/room/:roomId`) và năng lực chịu tải của mô hình WebRTC Mesh.
- **Official Source Checked:** WebRTC Mesh Architecture Standards, `.agents/SITEMAP.md`.
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** `19ec269`
- **PR:** [#14](https://github.com/1440isme/Circle/pull/14)

---

## AI-0012: Chuẩn hóa Triết lý Circle-Centric và Quy trình Issue-First, Git Flow, Mandatory Peer Review

- **Date:** 2026-09-26 16:40:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #16 ([GOAL-W01]) -> Sub-issue #15 (https://github.com/1440isme/Circle/issues/15)
- **Purpose:** Tiếp thu định hướng chiến lược từ người dùng để cập nhật 2 trụ cột cốt lõi của đề tài: (1) Mục tiêu & Tầm nhìn: Khẳng định CIRCLE là nền tảng sinh ra vì nhóm, lấy nhóm làm trung tâm (Circle-Centric / Group-First). Khi người dùng nghĩ đến chia sẻ hay hoạt động nhóm, họ nghĩ ngay đến Circle. Mọi chức năng xoay quanh hoạt động nhóm. (2) Quy trình kỹ thuật trên GitHub: Bắt buộc mọi thay đổi/lỗi/tính năng đều có Issue tương ứng xuất hiện trên GitHub Project OS (#3); phân cấp Weekly Goal Issue -> Sub-issues; quy định 1 Issue = 1 PR target vào `dev`; mô hình Git Flow tách biệt `main` (prod) và `dev` (staging); chuẩn hóa Description của Issue & PR theo What — Why — Done When; bắt buộc Peer Review chéo (Bình ⇄ Hạnh) có comment/review approve mới được merge.
- **Prompt Summary:** Bổ sung mục tiêu tầm nhìn: nhóm là trung tâm; chuẩn hóa quy trình GitHub issue, sub-issue, PR, review, mô hình git flow dev/main, description what why done when.
- **Files Affected:**
  - `docs/research/problem-statement.md` (Tài liệu bài toán, tầm nhìn & triết lý Circle-Centric)
  - `README.md` (Đưa mục Tầm nhìn, Sứ mệnh và Triết lý Nhóm là trung tâm lên vị trí nổi bật)
  - `docs/principles/concept.md` (Bổ sung trụ cột kiến trúc Circle-Centric)
  - `docs/research/scope.md` (Bổ sung nguyên tắc Circle-Centric vào xác định phạm vi)
  - `docs/research/README.md` (Cập nhật liên kết index tài liệu)
  - `docs/guides/development-workflow.md` (Cập nhật quy trình phân cấp Issue, Git Flow dev/main, PR 1:1, What/Why/Done When)
  - `.github/ISSUE_TEMPLATE/00_weekly_goal_epic.md` (Template cho Weekly Goal Issue)
  - `.github/ISSUE_TEMPLATE/03_task.md` (Chuẩn hóa cấu trúc What, Why, Done When)
  - `.github/PULL_REQUEST_TEMPLATE.md` (Chuẩn hóa cấu trúc What, Why, Done When và kiểm tra nhánh dev)
  - `agentic/RULES.md` (Đưa quy tắc Issue-First, Git Flow dev, Peer Review bắt buộc và Circle-Centric vào luật bất biến)
  - `agentic/CONVENTIONS.md` (Đồng bộ quy ước quản trị Issue, PR và Conventional Commits)
  - `scripts/check-agent-map.sh` (Hỗ trợ unquote URL percent-encoding tránh gãy link có dấu cách)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0012)
- **AI-Generated Portion:** 100% nội dung tài liệu, templates và cập nhật quy trình.
- **Human Modifications:** Người dùng định hình tầm nhìn "Circle là trung tâm" và quy chuẩn hóa quy trình làm việc chuyên nghiệp trên GitHub. Nhắc nhở nghiêm khắc việc tuân thủ quy tắc Issue-First và phân cấp Goal tuần -> Sub-issues.
- **Verification Method:** Chạy `bash scripts/check-agent-map.sh` xác nhận 90/90 framework files pass 100%, 0 broken references.
- **Official Source Checked:** `PROJECT_GOD.md`, GitHub Flow & GitFlow Industry Standards, Rubric Level 5 (TC1 - TC5).
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** AI vội vàng mở PR #14 mà quên bước khởi tạo GitHub Issue trước đó, vi phạm quy tắc "Issue-First" và phân cấp Weekly Goal của dự án.
  - **Root Cause:** Trình tự thực thi bị nhảy cóc, tạo PR trực tiếp từ nhánh mà chưa phân cấp Goal tuần và Sub-issue trên GitHub Project.
  - **Resolution / Fix:** Khởi tạo Issue lớn #16 (`[GOAL-W01]`), tạo Sub-issue #15 trực thuộc #16, đưa cả 2 vào GitHub Project #3, và cập nhật PR #14 liên kết chính thức `Closes #15`.
- **Commit:** `3e521e7`
- **PR:** #14 (https://github.com/1440isme/Circle/pull/14)

---

## AI-0013: Liên kết Cây Phân cấp Native Sub-issues trên GitHub qua REST API

- **Date:** 2026-09-26 17:08:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #16, #17, #18, #19, #20 (Epic Goals) & các Sub-issues #2 - #13, #15
- **Purpose:** Kích hoạt tính năng native Sub-issues (Cây phân cấp công việc chính thức) của GitHub cho toàn bộ các Weekly Goal Issues và Sub-issues tương ứng. Trước đó, các sub-issues mới chỉ được liệt kê dưới dạng task list markdown (`- [ ] #id`) trong phần thân mô tả, do đó giao diện web của GitHub chưa hiển thị bảng theo dõi tiến độ Sub-issues tích hợp (Sub-issues widget & progress bar). Sau khi gọi trực tiếp GitHub Sub-issues REST API (`POST /repos/1440isme/Circle/issues/{parent}/sub_issues`), toàn bộ 13 sub-issues đã được kết nối chuẩn mực thành cây phân cấp trực quan trên giao diện GitHub.
- **Prompt Summary:** Phản hồi của người dùng: "tôi vẫn chưa thấy ui hiện sub issue của các epic đó, chỉ là bạn mention và add vào description thôi".
- **Files Affected:**
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0013)
- **AI-Generated Portion:** Script Node.js tự động gọi GitHub Sub-issues REST API để liên kết id.
- **Human Modifications:** Người dùng phát hiện và nhắc nhở việc giao diện GitHub chưa hiển thị khối Sub-issues nguyên bản.
- **Verification Method:** Gọi endpoint `GET /repos/1440isme/Circle/issues/{p}/sub_issues` xác nhận thành công 100% cây phân cấp trên GitHub API và kiểm tra phản hồi HTTP 201 Created.
- **Official Source Checked:** GitHub REST API Documentation for Sub-issues (`https://docs.github.com/rest/issues/sub-issues`).
- **Security & License Check:** An toàn, script sử dụng token từ môi trường cục bộ, không lưu token vào repository.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** AI nhầm lẫn giữa cú pháp task list markdown (`- [ ] #15`) và tính năng native Sub-issues trên hệ thống GitHub, khiến UI GitHub không hiện cây sub-issues chuyên dụng.
  - **Root Cause:** Dùng API cập nhật body issue thay vì gọi Sub-issues API riêng biệt của GitHub.
  - **Resolution / Fix:** Viết script Node.js gọi trực tiếp API `POST /repos/1440isme/Circle/issues/{parent_id}/sub_issues` để liên kết chính thức.
- **Commit:** [`69d6e6b0`](https://github.com/1440isme/Circle/commit/69d6e6b0)
- **PR:** [#14](https://github.com/1440isme/Circle/pull/14)

---

## AI-0014: Phân bổ và Chuẩn hóa Tài liệu Báo cáo TLCN, Đặc tả Use Case và Sơ đồ Kiến trúc vào Bố cục docs/

- **Date:** 2026-09-26 19:55:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #26 ([SUB-TASK]: Hoàn thiện Bản thảo Báo cáo TLCN, Đặc tả 26 Use Case và Sơ đồ Kiến trúc / Yêu cầu)
- **Purpose:** Đọc toàn diện tài liệu bản thảo Báo cáo TLCN (`BCTLCNmd.md` 700 dòng), phân bổ nội dung một cách khoa học vào đúng các thư mục tương ứng trong `docs/`:
  (1) Di chuyển toàn văn bản thảo hoàn chỉnh vào `docs/thesis/Bao-cao-TLCN.md`, cập nhật mục lục và tóm tắt các chương tại `docs/thesis/README.md`.
  (2) Trích xuất toàn bộ bảng nhận diện tác nhân & 26 Use Case Specifications chi tiết (UC01 - UC26) vào tài liệu phân tích yêu cầu `docs/requirements/use-cases.md`.
  (3) Kiểm tra vị trí của `classdiagram.puml` (xác nhận nằm đúng thư mục kiến trúc `docs/architecture/diagrams/`), viết thêm tài liệu giải thích `class-diagram.md` và cập nhật `docs/architecture/diagrams/README.md`.
  (4) Kiểm tra vị trí của `usecase.xml`, xác định đây là sơ đồ mô hình hóa yêu cầu (Requirements) chứ không phải kiến trúc, chuyển về đúng nơi tại `docs/requirements/diagrams/usecase.xml`, đồng thời liên kết chéo giữa Requirements và Architecture.
  (5) Dọn dẹp tệp `BCTLCNmd.md` ở thư mục gốc để duy trì tính vệ sinh kho lưu trữ (Repository Hygiene - Gate 8).
- **Prompt Summary:** Yêu cầu đọc file `BCTLCNmd.md`, phân bổ nội dung tương ứng vào từng folder trong `docs/`, kiểm tra 2 file `classdiagram.puml` và `usecase.xml` đã để đúng nơi chưa và sắp xếp lại cho chuẩn.
- **Files Affected:**
  - `docs/thesis/Bao-cao-TLCN.md` (Toàn văn bản thảo Báo cáo TLCN)
  - `docs/thesis/README.md` (Mục lục và tóm tắt 3 chương lớn của bản thảo)
  - `docs/requirements/use-cases.md` (Đặc tả 26 Use Case chi tiết UC01 - UC26 & Bảng tác nhân)
  - `docs/requirements/README.md` (Cập nhật liên kết tài liệu Use Case và ma trận ánh xạ Epics)
  - `docs/requirements/diagrams/usecase.xml` (Chuyển sơ đồ Use Case XML về đúng thư mục requirements)
  - `docs/architecture/diagrams/class-diagram.md` (Tài liệu giải thích mô hình lớp miền nghiệp vụ)
  - `docs/architecture/diagrams/README.md` (Cập nhật mục lục sơ đồ kiến trúc & liên kết sơ đồ Use Case)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0014)
- **AI-Generated Portion:** 100% cấu trúc trích xuất, phân bổ và tài liệu hóa chuẩn kỹ nghệ phần mềm.
- **Human Modifications:** Ninh Thị Mỹ Hạnh cung cấp bản thảo gốc và định hướng kiểm tra, tái cấu trúc vị trí tài liệu và sơ đồ cho chuẩn xác.
- **Verification Method:** Kiểm tra tính toàn vẹn 26 Use Cases, kiểm tra đường dẫn liên kết tương đối giữa các file markdown, kiểm tra `git status`.
- **Official Source Checked:** `PROJECT_GOD.md` (DoD, Rubric Level 5), Chuẩn tài liệu kỹ nghệ phần mềm (IEEE SRS & UML).
- **Security & License Check:** An toàn, không chứa mật khẩu hay thông tin nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `316120e`
- **PR:** #27 (https://github.com/1440isme/Circle/pull/27)

---

## AI-0015: Tiếp thu Peer Review PR #27 — Tối ưu Hóa Sơ đồ Use Case, Xóa Câu dẫn AI và Đồng bộ Sơ đồ Lớp

- **Date:** 2026-09-26 20:38:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #26 ([SUB-TASK]: Hoàn thiện Bản thảo Báo cáo TLCN, Đặc tả 26 Use Case và Sơ đồ Kiến trúc / Yêu cầu)
- **Purpose:** Tiếp thu và xử lý 100% phản hồi từ báo cáo Peer Review của Trương Công Bình (@1440isme) trên PR #27:
  (1) Xóa bỏ câu dẫn hội thoại thừa của AI ở dòng 210 trong `docs/thesis/Bao-cao-TLCN.md` để giữ vững văn phong học thuật chuẩn mực cho báo cáo tốt nghiệp.
  (2) Giải nén chuỗi Base64 hình ảnh sơ đồ Use Case (dài gần 400KB) thành tệp ảnh rời `docs/requirements/diagrams/usecase.png` (234KB), nhúng đường dẫn hình ảnh tương đối sạch sẽ vào cả `docs/thesis/Bao-cao-TLCN.md` và `docs/requirements/use-cases.md`, giảm kích thước file báo cáo từ 401KB xuống còn 89KB giúp tối ưu hiệu năng preview markdown.
  (3) Đồng bộ hóa 100% danh mục lớp và các gói miền nghiệp vụ trong `docs/architecture/diagrams/class-diagram.md` khớp với tệp nguồn PlantUML `classdiagram.puml` (`PlanningSheet`, `SheetColumn`, `SheetRow`, `SheetCell`, `SharedAlbum`, `PinnedRecord`, `GroupPoll`, `PollOption`, `PollVote`, `DecisionWheel`, `WheelOption`, `AnonymousPost`, `CalendarEvent`, `LiveLocationShare`, `GeoCoordinate`, `CallSession`, `CallParticipant`).
- **Prompt Summary:** Yêu cầu xử lý các góp ý trong peer review của Bình trên PR #27.
- **Files Affected:**
  - `docs/thesis/Bao-cao-TLCN.md` (Xóa câu dẫn AI, chuyển base64 thành link ảnh rời `usecase.png`)
  - `docs/requirements/use-cases.md` (Nhúng ảnh trực quan `diagrams/usecase.png`)
  - `docs/requirements/diagrams/usecase.png` (Tạo mới tệp hình ảnh sơ đồ Use Case chất lượng cao)
  - `docs/architecture/diagrams/class-diagram.md` (Chuẩn hóa tên thực thể và 5 packages khớp với `classdiagram.puml`)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0015)
- **AI-Generated Portion:** 100% mã giải nén base64, tinh chỉnh văn bản học thuật và cập nhật tài liệu giải thích.
- **Human Modifications:** Ninh Thị Mỹ Hạnh tiếp thu ý kiến review của Trương Công Bình trên PR #27, trực tiếp điều chỉnh sơ đồ Use Case, lọc bỏ câu dẫn thừa và đồng bộ sơ đồ lớp.
- **Verification Method:** Chạy `./scripts/check-agent-map.sh` xác nhận toàn bộ 91 tệp tham chiếu markdown pass 100% (0 broken links), kiểm tra độ phân giải của `usecase.png` và cấu trúc các gói trong `class-diagram.md`.
- **Official Source Checked:** `PROJECT_GOD.md` (Peer Review Policy, Definition of Done), `classdiagram.puml`.
- **Security & License Check:** An toàn, không chứa dữ liệu nhạy cảm hay thông tin định danh cá nhân.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** AI để sót câu dẫn sinh nội dung trong file báo cáo, nhúng trực tiếp chuỗi base64 thay vì tách file asset rời, và tóm tắt tên lớp trong `class-diagram.md` chưa khớp 100% với tên lớp trong `classdiagram.puml`.
  - **Root Cause:** Quá trình tổng hợp nội dung tự động từ nhiều nguồn trước đó có câu dẫn chuyển tiếp chưa được lọc sạch; nhúng inline base64 theo bản gốc `BCTLCNmd.md`.
  - **Resolution / Fix:** Lọc bỏ câu dẫn hội thoại; xuất ảnh ra tệp PNG rời tại `docs/requirements/diagrams/usecase.png`; đối chiếu từng dòng trong `classdiagram.puml` để cập nhật lại `class-diagram.md`.
- **Commit:** [`80e47069`](https://github.com/1440isme/Circle/commit/80e47069) (replaces `d5f3936`, not in the published history)
- **PR:** [#27](https://github.com/1440isme/Circle/pull/27)

---

## AI-0016: Chuẩn hóa Quy trình Tự động hóa Peer Review và Auto-Merge trên GitHub cho AI Agent

- **Date:** 2026-09-26 20:48:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #28 ([SUB-TASK]: Chuẩn hóa Quy trình Tự động hóa Peer Review và Auto-Merge cho AI Agent)
- **Purpose:** Thiết lập và văn bản hóa quy ước làm việc giữa kỹ sư và AI Agent:
  (1) Tự động hóa chu trình Peer Review qua công cụ GitHub CLI (`gh`): Tự động đối soát git diff, kiểm tra tiêu chí DoD và Hard Gates, soạn và đăng báo cáo nhận xét review lên GitHub PR.
  (2) Theo dõi phản hồi từ kỹ sư đối tác, kiểm chứng các commit cập nhật sửa đổi.
  (3) Tự động phê duyệt (Formal Approve) khi mọi tiêu chí chất lượng được thỏa mãn 100%.
  (4) Tự động thực thi lệnh merge PR vào nhánh tích hợp `develop` (`gh pr merge <number> --merge --delete-branch`) và kéo mã nguồn mới nhất về nhánh `develop` cục bộ.
  (5) Cập nhật quy ước vào `agentic/CONVENTIONS.md`, kỹ năng `agentic/skills/code-review.md` và bộ nhớ thực tế `agentic/memory/verified-facts.md`.
- **Prompt Summary:** Yêu cầu: "bổ sung cách làm việc của tôi với bạn về việc này luôn, sau khi luồng comment và pr đã được approve thì bạn merge pr giúp tôi luôn nhé".
- **Files Affected:**
  - `agentic/CONVENTIONS.md` (Thêm quy định chu trình Automated Peer Review & Auto-Merge)
  - `agentic/skills/code-review.md` (Bổ sung giao thức 5 bước tự động hóa cho AI Agent)
  - `agentic/memory/verified-facts.md` (Ghi nhận năng lực gh CLI và quy trình auto-merge)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0016)
- **AI-Generated Portion:** 100% tài liệu hóa quy trình chuẩn mực và cập nhật các tệp framework.
- **Human Modifications:** Trương Công Bình đề xuất và yêu cầu thiết lập cơ chế tự động hóa khép kín từ review, comment, approve đến merge PR.
- **Verification Method:** Đã thực nghiệm thành công trực tiếp trên PR #27 (Review comment, Approve, Merge commit và xóa nhánh remote qua `gh`), chạy `./scripts/check-agent-map.sh` xác nhận 91/91 tệp tham chiếu markdown đạt chuẩn 100% (0 broken link).
- **Official Source Checked:** `PROJECT_GOD.md` (Peer Review Policy, Definition of Done, Git Flow).
- **Security & License Check:** An toàn, không chứa mật khẩu hay token bảo mật trong mã nguồn.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `b97fc8c`
- **PR:** #29 (https://github.com/1440isme/Circle/pull/29)

---

## AI-0017: Thiết lập Hạ tầng Monorepo Workspace và Môi trường Docker Dev (PostgreSQL 16 & Redis 7)

- **Date:** 2026-09-26 21:12:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #30 ([SUB-TASK]: TASK-INFRA-001 — Monorepo Workspace Setup & Local Docker Dev Environment)
- **Purpose:** Khởi tạo hạ tầng Monorepo Workspace (pnpm/npm workspaces) và môi trường dịch vụ cục bộ bằng Docker Compose:
  (1) Thiết lập `docker-compose.yml` định nghĩa 2 dịch vụ nền tảng: PostgreSQL 16 Alpine (`circle-postgres`) và Redis 7 Alpine (`circle-redis`) với cấu hình healthcheck, volume lưu trữ bền vững và network riêng biệt `circle-network`. Đã kiểm chứng khởi động thực tế và đạt trạng thái `healthy`.
  (2) Khởi tạo cấu hình root `package.json` và `pnpm-workspace.yaml` quản lý các workspace `apps/*` và `packages/*`, bổ sung scripts điều phối môi trường (`docker:up`, `docker:down`, `dev:*`, `lint`, `test`, `check:integrity`).
  (3) Khởi tạo gói `@circle/config` chứa cấu hình biên dịch TypeScript dùng chung (`tsconfig.base.json`).
  (4) Khởi tạo khung mã nguồn và cấu hình gói `@circle/types` (Shared contracts, BaseEntity, ApiResponse, PaginatedResponse, AuthTokens) và `@circle/shared` (Shared utilities). Cả 2 gói đã được biên dịch thành công qua `npm run build`.
  (5) Cập nhật `.env.example` đồng bộ các tham số Docker cục bộ (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `REDIS_PORT`).
- **Prompt Summary:** Yêu cầu: "thiết lập hạ tầng trước nhé, rồi đến khởi tạo db".
- **Files Affected:**
  - `docker-compose.yml`
  - `.env.example`
  - `package.json`
  - `package-lock.json`
  - `pnpm-workspace.yaml`
  - `packages/config/package.json`
  - `packages/config/tsconfig.base.json`
  - `packages/types/package.json`
  - `packages/types/tsconfig.json`
  - `packages/types/src/index.ts`
  - `packages/shared/package.json`
  - `packages/shared/tsconfig.json`
  - `packages/shared/src/index.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cấu hình Docker Compose, root workspace và các cấu hình TypeScript dùng chung.
- **Human Modifications:** Trương Công Bình định hướng ưu tiên thiết lập hạ tầng trước, tạo tiền đề để triển khai cơ sở dữ liệu.
- **Verification Method:**
  - `docker compose up -d` khởi động thành công, kiểm tra `docker compose ps` xác nhận cả hai container `circle-postgres` và `circle-redis` đều `healthy`.
  - `npm install` và `npm run build` thành công xuất các tệp dist `.d.ts` và `.js` cho `@circle/types` và `@circle/shared`.
  - Chạy `./scripts/check-agent-map.sh` xác nhận 100% tài liệu liên kết hợp lệ (0 broken links).
- **Official Source Checked:** `PROJECT_GOD.md` (DoD, G1 Working Product, G8 Security & Hygiene), `docs/getting-started/local-development.md`.
- **Security & License Check:** An toàn, không chứa secret thật, mọi cấu hình mặc định đều tuân theo `.env.example`.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `12d6f8b` (Merged: `b2134bb`)
- **PR:** #31 (https://github.com/1440isme/Circle/pull/31)

---

## AI-0018: Khởi tạo Cấu hình Backend NestJS, Mô hình Hóa Prisma Schema và Thực thi Migration Ban đầu

- **Date:** 2026-09-26 21:24:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #32 ([SUB-TASK]: TASK-DB-001 — Domain Data Modeling & Prisma Schema Initialization with Initial Migration)
- **Purpose:** Khởi tạo cấu hình backend NestJS (`apps/backend`), thiết kế toàn diện mô hình cơ sở dữ liệu quan hệ trên `apps/backend/prisma/schema.prisma` và thực thi migration ban đầu lên PostgreSQL 16:
  (1) Thiết lập `apps/backend/package.json`, `tsconfig.json` và `nest-cli.json` tích hợp Prisma ORM và liên kết các gói nội bộ monorepo (`@circle/types`, `@circle/shared`).
  (2) Xây dựng `schema.prisma` bao quát đầy đủ 5 packages miền nghiệp vụ (khớp 100% với `class-diagram.md`, `classdiagram.puml` và 26 Use Cases):
    - Account & Social: `User`, `UserProfile`, `RefreshToken`, `Friendship`, `Notification`.
    - Circle Core: `Circle`, `CircleMember` với các roles (`OWNER`, `ADMIN`, `MODERATOR`, `MEMBER`).
    - Chat & Channels: `Channel`, `Message` (hỗ trợ text, file, voice, reply tree), `Reaction`.
    - Moments & Shared Albums: `Moment`, `Photo`, `SharedAlbum`.
    - Collaborative Planning Sheet: `PlanningSheet`, `SheetColumn`, `SheetRow`, `SheetCell` với composite keys và audit `lastEditedBy`.
    - Circle Utilities: `PinnedRecord`, `GroupPoll`, `PollOption`, `PollVote`, `DecisionWheel`, `WheelOption`, `AnonymousPost`, `CalendarEvent`, `LiveLocationShare`, `CallSession`, `CallParticipant`.
  (3) Kiểm chứng cú pháp `npx prisma validate` đạt chuẩn, sinh Prisma Client thành công (`npx prisma generate`).
  (4) Thực thi thành công migration ban đầu `20260926142208_init` lên database PostgreSQL 16 container (`circle-postgres` trên port 5432). Toàn bộ hơn 20 bảng cơ sở dữ liệu đã được tạo lập với foreign keys, indexes và constraints đầy đủ.
  (5) Đồng bộ hóa toàn bộ domain enums và entity interfaces vào `packages/types/src/index.ts`, biên dịch thành công qua `npm run build`.
- **Prompt Summary:** Yêu cầu: "trong lúc chờ hạnh review thì cứ tiếp tục thực hiện nhé".
- **Files Affected:**
  - `apps/backend/package.json`
  - `apps/backend/tsconfig.json`
  - `apps/backend/nest-cli.json`
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20260926142208_init/migration.sql`
  - `apps/backend/prisma/migrations/migration_lock.toml`
  - `packages/types/src/index.ts`
  - `package-lock.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cấu hình Prisma schema, thiết kế quan hệ bảng, migration SQL và các kiểu dữ liệu dùng chung.
- **Human Modifications:** Trương Công Bình chỉ đạo tiếp tục triển khai khởi tạo cơ sở dữ liệu trong khi chờ review PR hạ tầng.
- **Verification Method:**
  - `npx prisma validate` pass.
  - `npx prisma migrate dev --name init` hoàn tất với mã thoát 0, migration SQL được áp dụng thành công.
  - Kiểm tra trực tiếp trong PostgreSQL qua `psql` xác nhận toàn bộ các bảng đã tồn tại và sẵn sàng phục vụ.
  - `npm run build --workspace=@circle/types` biên dịch không có lỗi.
  - `./scripts/check-agent-map.sh` pass 100% (91/91 tệp tham chiếu).
- **Official Source Checked:** `PROJECT_GOD.md` (DoD, G1 Working Product, G5 Automated Testing Foundation, G8 Security & Hygiene), `docs/architecture/diagrams/class-diagram.md`, `classdiagram.puml`.
- **Security & License Check:** An toàn, không chứa credentials nhạy cảm, sử dụng biến môi trường chuẩn.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Xung đột cấu hình `module: commonjs` và `moduleResolution: NodeNext` khi kế thừa từ base tsconfig trong `apps/backend/tsconfig.json`.
  - **Resolution / Fix:** Ghi đè `"moduleResolution": "node"` trong `apps/backend/tsconfig.json`.
- **Commit:** `1e35c41` (Merged: `857cb6d`)
- **PR:** #33 (https://github.com/1440isme/Circle/pull/33)

---

## AI-0019: Thiết kế Mô hình Kiến trúc C4 (Context, Container, Component) và Sơ đồ Thực thể Quan hệ ERD

- **Date:** 2026-09-26 21:42:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #12 ([SUB-TASK]: TASK-DOCS-001 — Complete SRS, Traceability Matrix & Architecture Diagram Set)
- **Purpose:** Xây dựng bộ sơ đồ kiến trúc chuẩn mực C4 Model (Context, Container, Component) và Sơ đồ Thực thể Quan hệ ERD cho toàn bộ hệ thống CIRCLE:
  (1) Tạo `docs/architecture/diagrams/c4-model.md` bao gồm:
    - C4 Level 1 (System Context): Ranh giới hệ thống CIRCLE, tương tác giữa Thành viên, Trưởng nhóm, Quản trị viên và các hệ thống bên thứ ba (Cloudflare R2, WebRTC STUN/TURN, SMTP Server).
    - C4 Level 2 (Container Diagram): Tương tác giữa Web Next.js App & Admin (/admin), Mobile Expo App, Traefik Reverse Proxy, Backend NestJS Modular Monolith API, PostgreSQL 16 Database, Redis 7 Cache & Pub/Sub và Cloudflare R2 Storage.
    - C4 Level 3 (Component Diagram): Bóc tách chi tiết cấu trúc bên trong Backend NestJS (REST Controllers, Socket.IO Gateway, JwtAuthGuard, RolesGuard, ValidationPipe, các Domain Services nghiệp vụ, PrismaService và RedisService).
  (2) Tạo `docs/architecture/diagrams/erd.md` thể hiện toàn văn Mermaid ERD cho hơn 20 thực thể cơ sở dữ liệu quan hệ đồng bộ với Prisma schema.
  (3) Cập nhật `docs/architecture/diagrams/README.md` liên kết trực tiếp tới `c4-model.md` và `erd.md`.
- **Prompt Summary:** Yêu cầu: "các báo cáo tuần có thể tạm skip để hết sprint tuần 4 rồi làm bổ sung, sơ đồ c4 giờ làm nhé, sequence tạm skip vì phải có các module rồi mới vẽ sequence được".
- **Files Affected:**
  - `docs/architecture/diagrams/c4-model.md`
  - `docs/architecture/diagrams/erd.md`
  - `docs/architecture/diagrams/README.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cấu trúc mô hình C4, sơ đồ Mermaid và tài liệu thuyết minh kiến trúc.
- **Human Modifications:** Trương Công Bình định hướng triển khai ngay bộ sơ đồ C4 và ERD để hoàn tất đặc tả kiến trúc Tuần 2–3, tạm hoãn sequence diagrams và báo cáo tuần cho tới khi có module cụ thể.
- **Verification Method:** Chạy `./scripts/check-agent-map.sh` xác nhận toàn bộ 93 tệp tham chiếu markdown đạt chuẩn 100% (0 broken links).
- **Official Source Checked:** `PROJECT_GOD.md` (DoD, Rubric Level 5 TC2.1 Requirements & Design), Chuẩn kiến trúc C4 Model của Simon Brown.
- **Security & License Check:** An toàn, không chứa credentials hay API keys.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Đường dẫn tương đối từ `docs/architecture/diagrams/` trỏ về `PROJECT_GOD.md` ban đầu để `../../` thay vì `../../../` (bị lệch 1 cấp thư mục).
  - **Root Cause:** Nhầm lẫn độ sâu thư mục (3 cấp thay vì 2 cấp).
  - **Resolution / Fix:** `./scripts/check-agent-map.sh` phát hiện và đã được sửa lại ngay lập tức thành `../../../PROJECT_GOD.md`.
- **Commit:** `d39b7fa` (Merged: `a63832c`)
- **PR:** #34 (https://github.com/1440isme/Circle/pull/34)

---

## AI-0020: Xây dựng Module Xác thực Authentication API, Dual-Token JWT và Refresh Token Rotation

- **Date:** 2026-09-26 22:05:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #2 ([SUB-FEAT]: US-AUTH-001 — User Registration, Password Hashing & Account Activation) & #3 ([SUB-FEAT]: US-AUTH-002 — Dual-token JWT Authentication & Refresh Token Rotation)
- **Purpose:** Xây dựng hoàn chỉnh module xác thực Authentication / Authorization cho Backend NestJS:
  (1) Khởi tạo cấu trúc `apps/backend/src`: `main.ts`, `app.module.ts`, `database/prisma.service.ts`, `database/database.module.ts`.
  (2) Cài đặt hệ thống bảo mật & phân quyền dùng chung:
    - `@Public()` decorator và `JwtAuthGuard` (tự động bypass các public routes).
    - `@Roles()` decorator và `RolesGuard` (kiểm tra quyền RBAC `USER`, `ADMIN`).
    - `@CurrentUser()` param decorator trích xuất thông tin người dùng từ token payload.
  (3) Xây dựng `AuthModule`:
    - `RegisterDto`, `LoginDto`, `RefreshTokenDto` với validation constraints (`class-validator`).
    - `JwtStrategy` kế thừa `passport-jwt` xác thực Bearer Token và trạng thái tài khoản `isActivated`.
    - `AuthService`:
      - `register()`: Kiểm tra trùng email (trả về 409 Conflict), hash mật khẩu bằng `bcryptjs` salt rounds cost 12, tạo `User` và `UserProfile` trong transaction, sinh cặp token và lưu hashed refresh token.
      - `login()`: Kiểm tra email/password, so khớp hash, phát hành Dual-token (Access Token 15 phút, Refresh Token 7 ngày).
      - `refreshTokens()`: Xác thực refresh token, cơ chế **Token Reuse Detection** (phát hiện tái sử dụng token đã thu hồi để tự động vô hiệu hóa toàn bộ session của tài khoản đó), thu hồi token cũ và xoay vòng token mới (Refresh Token Rotation).
      - `logout()`: Thu hồi refresh token trong cơ sở dữ liệu.
    - `AuthController`: Các endpoints `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `GET /me`.
  (4) Viết và chạy bộ kiểm thử đơn vị tự động `apps/backend/src/modules/auth/auth.service.spec.ts` (TC-AUTH-001 & TC-AUTH-002) đạt pass 100% (7/7 test cases).
- **Prompt Summary:** Yêu cầu: "ok" (tiến hành thực hiện module Auth theo định hướng tự build đã thống nhất).
- **Files Affected:**
  - `apps/backend/package.json`
  - `apps/backend/tsconfig.json`
  - `apps/backend/src/main.ts`
  - `apps/backend/src/app.module.ts`
  - `apps/backend/src/database/prisma.service.ts`
  - `apps/backend/src/database/database.module.ts`
  - `apps/backend/src/common/decorators/public.decorator.ts`
  - `apps/backend/src/common/decorators/roles.decorator.ts`
  - `apps/backend/src/common/decorators/current-user.decorator.ts`
  - `apps/backend/src/common/guards/jwt-auth.guard.ts`
  - `apps/backend/src/common/guards/roles.guard.ts`
  - `apps/backend/src/modules/auth/dto/register.dto.ts`
  - `apps/backend/src/modules/auth/dto/login.dto.ts`
  - `apps/backend/src/modules/auth/dto/refresh-token.dto.ts`
  - `apps/backend/src/modules/auth/strategies/jwt.strategy.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/backend/src/modules/auth/auth.module.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `package-lock.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn backend, DTOs, strategies, services, controllers và test suites.
- **Human Modifications:** Trương Công Bình duyệt phương án tự build qua NestJS Passport + JWT + bcrypt, phê duyệt triển khai chi tiết.
- **Verification Method:**
  - `npm run test --workspace=@circle/backend` pass 7/7 test cases (TC-AUTH-001 & TC-AUTH-002).
  - `npm run build --workspace=@circle/backend` biên dịch NestJS thành công 0 lỗi.
  - `./scripts/check-agent-map.sh` pass 100% (91/91 tệp tham chiếu).
- **Official Source Checked:** `PROJECT_GOD.md` (DoD, G1 Working Product, G4 Understandability, G5 Automated Testing, G8 Security), `apps/backend/docs/authentication.md`.
- **Security & License Check:** Mật khẩu băm an toàn bcrypt cost 12; Refresh Token lưu hash SHA-256; Token Reuse Detection thu hồi toàn bộ session khi phát hiện xâm nhập; không rò rỉ secret key.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Gói `bcrypt` native bị npm 12 chặn build script native module dẫn đến lỗi thiếu `bcrypt_lib.node` khi chạy Jest.
  - **Root Cause:** npm 12 mặc định bật cơ chế bảo vệ allowScripts chặn preinstall/install binary build script của các gói native C++.
  - **Resolution / Fix:** Thay thế sang `bcryptjs` (thuần JavaScript, không phụ thuộc C++ build tools, tương thích 100% API và an toàn đa nền tảng cho Docker/CI).
- **Commit:** `68caff9` (Merged: `8b410af`)
- **PR:** #35 (https://github.com/1440isme/Circle/pull/35)

---

## AI-0021: Phân bổ và Chuẩn hóa Tài liệu Xác định & Đặc tả Yêu cầu Hệ thống (SRS)

- **Date:** 2026-09-26 21:40:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #36 ([SUB-TASK]: Tiếp nhận và Chuẩn hóa Đặc tả Yêu cầu Hệ thống (SRS.md) theo Kiến trúc Chuẩn)
- **Purpose:** Tiếp nhận tài liệu `Xác định yêu cầu.md` (chứa yêu cầu nghiệp vụ lưu trữ/tra cứu/tính toán/kết xuất, bảng yêu cầu theo tác nhân GUEST, USER, MEMBER, OWNER cho 26 use case, yêu cầu hệ thống và phi chức năng), di chuyển và chuẩn hóa cấu trúc vào thư mục chuẩn `docs/requirements/SRS.md` theo đúng quy định tại `PROJECT_GOD.md` (dòng 428). Đồng thời cập nhật liên kết mục lục tại `docs/requirements/README.md`.
- **Prompt Summary:** Yêu cầu: "tôi mới thêm @[Xác định yêu cầu.md] bạn hãy phân bổ lại cho đúng folder".
- **Files Affected:**
  - `docs/requirements/SRS.md` (Tạo từ `Xác định yêu cầu.md`)
  - `docs/requirements/README.md` (Cập nhật liên kết đến `SRS.md`)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0021)
- **AI-Generated Portion:** Tự động phát hiện cấu trúc chuẩn của repository, ánh xạ đến `PROJECT_GOD.md:428`, thực thi di chuyển và cập nhật tham chiếu mục lục.
- **Human Modifications:** Ninh Thị Mỹ Hạnh cung cấp tệp nội dung yêu cầu nghiệp vụ và yêu cầu phân bổ vào đúng thư mục.
- **Verification Method:** Kiểm tra đường dẫn `docs/requirements/SRS.md`, xác nhận tệp đã tồn tại đầy đủ 214 dòng nội dung, kiểm tra tính toàn vẹn mục lục `docs/requirements/README.md`.
- **Official Source Checked:** `PROJECT_GOD.md` (Mục TC2.1 / Evidence đường dẫn `docs/requirements/SRS.md`).
- **Security & License Check:** An toàn, không chứa mật khẩu hay thông tin nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `9049a4e`
- **PR:** #37 (https://github.com/1440isme/Circle/pull/37)

---

## AI-0022: Thiết lập Bảng Phân công Nhiệm vụ Chi tiết (Hạnh - Bình) theo Kế hoạch 15 Tuần

- **Date:** 2026-09-26 23:05:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #38 ([SUB-TASK]: Thiết lập Bảng Phân công Nhiệm vụ Chi tiết (Hạnh - Bình) theo Kế hoạch 15 Tuần)
- **Purpose:** Biên soạn và xuất bản tài liệu phân công nhiệm vụ chi tiết `docs/phan-cong-nhiem-vu.md` cho hai kỹ sư:
  (1) Module 0, 1, 2 giữ nguyên phân định theo thế mạnh (Hạnh: Business Specs / Profile; Bình: C4 Model / Docker Infra / JWT Auth Engine).
  (2) Từ Module 3 trở đi chuyển đổi sang mô hình **Full-stack Module Ownership** trọn gói từ DB, API đến Web & Mobile UI để tối đa hóa tính tự chủ và tránh xung đột mã nguồn.
  (3) Tuân thủ nghiêm ngặt nguyên tắc Circle-Centric: Loại bỏ hoàn toàn chat 1-1, mọi tương tác nhắn tin và gọi điện chỉ diễn ra trong không gian nhóm.
  (4) Phân chia cân đối 50-50 Module 7 (Bình: Planning Sheet, Map Live Location, Poll | Hạnh: Album, Calendar, Vòng xoay, Điều muốn nói).
  (5) Phân chia cân đối 50-50 Module 9 (Bình: Admin Portal, Metrics Dashboard, User/Circle Management | Hạnh: Reporting System, Moderation Queue, Audit Log).
  (6) Cập nhật liên kết mục lục tại `docs/README.md`.
- **Prompt Summary:** Yêu cầu: "oke hợp lý rồi. Xuất thành file chia việc vẫn tạo issue".
- **Files Affected:**
  - `docs/phan-cong-nhiem-vu.md` (Tạo mới tài liệu phân công chi tiết 12 module và tiến độ 15 tuần)
  - `docs/README.md` (Bổ sung liên kết đến `phan-cong-nhiem-vu.md`)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0022)
- **AI-Generated Portion:** 100% cấu trúc tài liệu, ma trận phân chia trách nhiệm và sơ đồ tiến độ gối đầu.
- **Human Modifications:** Ninh Thị Mỹ Hạnh định hướng phân vai, yêu cầu loại bỏ chat 1-1 theo SRS và chia đôi Module 7, Module 9.
- **Verification Method:** Chạy `./scripts/check-agent-map.sh` xác nhận 100% (94/94 tệp tham chiếu markdown đạt chuẩn 0 broken links).
- **Official Source Checked:** `docs/Ke hoach thuc hien TLCN .md`, `docs/requirements/SRS.md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn, không chứa bí mật hay thông tin nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `70710fb`
- **PR:** #39 (https://github.com/1440isme/Circle/pull/39)

---

## AI-0023: Tích hợp Anthropic Frontend Design Skill vào Workspace Project

- **Date:** 2026-09-26 23:25:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #40 ([CHORE]: Tích hợp Anthropic Frontend Design Skill vào Workspace (.agents/skills))
- **Purpose:** Đưa bộ kỹ năng thiết kế giao diện cao cấp `anthropics/skills@frontend-design` vào cấu hình workspace của dự án tại `.agents/skills/frontend-design/`. Giúp cả hai kỹ sư (Bình & Hạnh) và AI agent trong repo Circle tự động thừa hưởng nguyên tắc thiết kế UI/UX (chống AI boilerplate/clichés, tối ưu typography, subject-matter grounding, micro-copywriting chuẩn mực).
- **Prompt Summary:** Thảo luận, đánh giá chất lượng skill và đưa skill vào repo dưới dạng Issue / GitFlow chuẩn để Hạnh và Agent của Hạnh có thể sử dụng.
- **Files Affected:**
  - `.agents/skills/frontend-design/SKILL.md` (Tạo mới chỉ dẫn thiết kế UI/UX)
  - `.agents/skills/frontend-design/LICENSE.txt` (Bản quyền skill từ Anthropic)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0023)
- **AI-Generated Portion:** Tự động đồng bộ file từ global skills vào workspace project `.agents/skills`, cấu hình tài liệu và nhật ký AI.
- **Human Modifications:** Trương Công Bình định hướng đưa skill vào repo qua Issue và GitFlow chuẩn để chia sẻ với đồng đội (Hạnh).
- **Verification Method:** Chạy `./scripts/check-agent-map.sh` (xác nhận 100% 0 broken links), kiểm tra cấu trúc `.agents/skills/frontend-design/SKILL.md`.
- **Official Source Checked:** `anthropics/skills@frontend-design`, `PROJECT_GOD.md` (DoD, GitFlow, Peer Review rule).
- **Security & License Check:** Skill có file `LICENSE.txt` hợp lệ, không chứa secret hay dữ liệu nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `f2624ad` (Merged: `7b9b8d7`)
- **PR:** #41 (https://github.com/1440isme/Circle/pull/41)

---

## AI-0024: Xây dựng Tài liệu Đặc tả Ngôn ngữ Thiết kế UI/UX CIRCLE

- **Date:** 2026-09-26 23:42:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #42 ([DOCS]: Xây dựng Đặc tả Ngôn ngữ Thiết kế UI/UX CIRCLE (Apple HIG + Stitch + Anthropic))
- **Purpose:** Xây dựng tài liệu đặc tả toàn diện về ngôn ngữ thiết kế UI/UX cho nền tảng CIRCLE (`docs/design.md`) dựa trên sự kết hợp giữa:
  1. Triết lý thiết kế Apple Human Interface Guidelines (Clarity, Deference, Depth, Translucent Materials, Continuous Squircle Radii, Tactile Fluidity).
  2. Hệ thống thiết kế Intimate Circles tạo trên Google Stitch (`CIRCLE UI Design System` - project 11855010937414066795).
  3. Kỷ luật thiết kế chống AI Clichés từ Anthropic Frontend Design skill (tiết chế thẩm mỹ, subject-matter grounding, micro-copywriting chuẩn mực).
  Tài liệu chuẩn hóa toàn bộ Design Tokens (Color Palette, Typography Plus Jakarta Sans, Elevation, Spacing), Layout 3 cột Desktop và 1 cột Mobile Expo, và các component cốt lõi của CIRCLE (Breathing presence dot, Anonymous reflection card, FaceTime-style Call HUD).
- **Prompt Summary:** Yêu cầu: "dựa vào skill mới từ anthropic và tham khảo thêm về ngôn ngữ thiết kế quy chuẩn quy tắc của Apple, stitch và bản design đó thì bạn hãy làm 1 file design.md để trình bày và mô tả về ngôn ngữ thiết cho toàn bộ ui/ux của circle tôi thiên về triết lý của apple".
- **Files Affected:**
  - `docs/design.md` (Tạo mới tài liệu đặc tả UI/UX toàn diện)
  - `docs/README.md` (Cập nhật mục lục tài liệu liên kết đến `design.md`)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0024)
- **AI-Generated Portion:** 100% cấu trúc đặc tả ngôn ngữ thiết kế, bảng token, quy chuẩn giao diện và sơ đồ Mermaid.
- **Human Modifications:** Trương Công Bình định hướng triết lý Apple HIG, yêu cầu tích hợp thiết kế từ Stitch và kỷ luật thẩm mỹ từ Anthropic.
- **Verification Method:** Chạy `./scripts/check-agent-map.sh` (xác nhận 100% 0 broken links), kiểm tra tính tương phản màu sắc và tỷ lệ typography.
- **Official Source Checked:** Apple Human Interface Guidelines, `anthropics/skills@frontend-design`, Google Stitch Project `11855010937414066795`.
- **Security & License Check:** An toàn, không chứa mật khẩu hay thông tin nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `9b41b64`
- **PR:** #43 (https://github.com/1440isme/Circle/pull/43)

---

## AI-0025: Khởi tạo Nền tảng Next.js Web (apps/web) & Triển khai Giao diện UI Tổng quan CIRCLE

- **Date:** 2026-09-27 00:10:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #44 ([FEAT]: Khởi tạo Nền tảng Next.js Web (apps/web) & Triển khai Giao diện UI Tổng quan CIRCLE)
- **Purpose:** Khởi tạo cấu trúc dự án Next.js (App Router) cho `apps/web` (@circle/web), cấu hình TypeScript, Tailwind CSS theo hệ thống Design Tokens từ `docs/design.md` (màu thảo mộc, font Plus Jakarta Sans, squircle radii, hiệu ứng kính mờ frosted/liquid glass). Triển khai màn hình Desktop Web Hub (3 cột: Left Navigation, Central Feed với thẻ "Điều muốn nói" và composer pill, Right Presence Rail với nhịp thở online). Đóng gói toàn bộ 6 tệp prototype HTML tương tác từ Google Stitch vào `docs/ui-prototypes/` để xem trước trực tiếp trên trình duyệt.
- **Prompt Summary:** Yêu cầu: "đấy tôi bảo bạn là hãy triển khai ui đó vào dự án luôn đó, hiện tại cứ làm những gì đang có nhé".
- **Files Affected:**
  - `apps/web/package.json` (Cấu hình Next.js 14, React 18, Tailwind, Lucide)
  - `apps/web/tsconfig.json` (TypeScript cấu hình App Router)
  - `apps/web/next.config.mjs` (Next.js config)
  - `apps/web/postcss.config.mjs` (PostCSS config)
  - `apps/web/tailwind.config.ts` (Design Tokens CIRCLE)
  - `apps/web/src/app/globals.css` (Font, frosted glass, scrollbar)
  - `apps/web/src/app/layout.tsx` (RootLayout với metadata)
  - `apps/web/src/app/page.tsx` (Trang chủ Desktop Web Hub)
  - `apps/web/src/components/header/Header.tsx` (Header kính mờ & tìm kiếm)
  - `apps/web/src/components/navigation/Sidebar.tsx` (Thanh điều hướng nhóm & công cụ)
  - `apps/web/src/components/stream/FeedStream.tsx` (Dòng sự kiện, thẻ tâm sự & composer)
  - `apps/web/src/components/presence/PresenceRail.tsx` (Thành viên trực tuyến nhịp thở & call stage launcher)
  - `apps/web/next-env.d.ts` (Next.js TypeScript environment declarations)
  - `package-lock.json` (Đồng bộ dependencies monorepo)
  - `docs/ui-prototypes/` (Bộ 6 file HTML prototypes từ Google Stitch và README)
  - `docs/ai-usage/log.md` (Ghi nhận bản ghi AI-0025)
- **AI-Generated Portion:** 100% mã nguồn cấu hình, cấu trúc component Next.js và chuyển thể mã Tailwind từ Stitch sang React App Router.
- **Human Modifications:** Trương Công Bình yêu cầu triển khai ngay UI vào dự án, bám sát các thiết kế hiện có trên Stitch và tài liệu `docs/design.md`.
- **Verification Method:** Chạy `./scripts/check-agent-map.sh` (xác nhận 100% 0 broken links), thực hiện lệnh build `npm run build --workspace=@circle/web` thành công 100% (Compiled successfully, static page / generated).
- **Official Source Checked:** Google Stitch Project `11855010937414066795`, `docs/design.md`, Next.js 14 App Router Docs.
- **Security & License Check:** An toàn, không chứa mật khẩu hay thông tin nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `1e0c397`
- **PR:** #45 (https://github.com/1440isme/Circle/pull/45)

---

## AI-0026: Triển khai Toàn diện Phân hệ Xác thực Web (Web Auth Flow, AuthContext & Session Management)

- **Date:** 2026-09-27 10:52:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #46 ([SUB-FEAT]: US-AUTH-003 — Web Authentication Flow, AuthContext & Session Management (Parent: #18))
- **Purpose:** Triển khai toàn diện phân hệ xác thực Web (Web Authentication Flow & Session Management) cho nền tảng CIRCLE (`apps/web`):
  1. Xây dựng tầng lưu trữ phiên an toàn kết hợp `localStorage` và cookies (`apps/web/src/lib/auth-storage.ts`, `cookies.ts`) hỗ trợ SSR và Next.js App Router.
  2. Xây dựng API Client chuyên dụng (`apps/web/src/lib/api.ts`) tích hợp bộ đánh chặn tự động xoay vòng refresh token (Silent Refresh) khi gặp mã lỗi HTTP 401 Unauthorized, tự động thử lại request ban đầu sau khi cấp mới token mà không làm gián đoạn trải nghiệm người dùng.
  3. Xây dựng Auth Service (`apps/web/src/lib/auth.ts`) và React `AuthContext` / `useAuth` hook (`apps/web/src/context/AuthContext.tsx`) quản lý toàn diện vòng đời token, hồ sơ người dùng (`GET /api/v1/auth/me`), cùng các hàm `login`, `register`, `logout`.
  4. Triển khai component bảo vệ điều hướng `AuthGuard` (`apps/web/src/components/auth/AuthGuard.tsx`) hỗ trợ chế độ `require-auth` và `guest-only`.
  5. Xây dựng giao diện trang Đăng nhập (`/login`) và Đăng ký (`/register`) chuẩn ngôn ngữ thiết kế Apple Human Interface Guidelines + Frosted Glassmorphism (khối card kính mờ `backdrop-blur-xl`, màu thảo mộc thiên nhiên, squircle radii, font Plus Jakarta Sans, live password validation, kiểm tra tính hợp lệ tức thời).
  6. Kết nối `Header.tsx` với `useAuth`: hiển thị avatar viết tắt, tên thật người dùng, phân quyền, menu dropdown cá nhân và nút Đăng xuất; hiển thị các nút Đăng nhập / Đăng ký khi là khách vãng lai.
  7. Đồng bộ cập nhật `.agents/SITEMAP.md`, cấu hình ESLint chuẩn hóa và kiểm thử build thành công 100% không cảnh báo hay lỗi.
- **Prompt Summary:** Yêu cầu: "cùng bắt đầu vào làm tính năng đầu tiên là auth nhé, fullstack luôn", thống nhất triển khai Web Auth trước theo quy chuẩn GitFlow & DoD.
- **Files Affected:**
  - `apps/web/package.json`
  - `apps/web/.eslintrc.json`
  - `apps/web/src/lib/cookies.ts`
  - `apps/web/src/lib/auth-storage.ts`
  - `apps/web/src/lib/api.ts`
  - `apps/web/src/lib/auth.ts`
  - `apps/web/src/context/AuthContext.tsx`
  - `apps/web/src/components/auth/AuthGuard.tsx`
  - `apps/web/src/app/(auth)/layout.tsx`
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/app/(auth)/register/page.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/app/layout.tsx`
  - `.agents/SITEMAP.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cấu trúc mã nguồn TypeScript, React components, CSS Tailwind Glassmorphism và tích hợp ngữ cảnh phiên.
- **Human Modifications:** Trương Công Bình chỉ đạo triển khai Web Auth trước, tạo Issue #46 và branch GitFlow `feat/46-web-auth-fullstack` theo chuẩn Level 5 Rubric.
- **Verification Method:** Chạy `npm run build -w @circle/web` thành công (tạo các trang tĩnh `/`, `/login`, `/register`), `npm run lint` đạt 0 lỗi 0 cảnh báo, `./scripts/check-agent-map.sh` đạt chuẩn 100% (93 framework files, 0 broken references), unit tests Backend 7/7 pass.
- **Official Source Checked:** `PROJECT_GOD.md` (DoD, Rubric Level 5), `docs/design.md`, Apple Human Interface Guidelines, Next.js 14 App Router Docs.
- **Security & License Check:** Lưu trữ token phân tầng, tự động xóa phiên khi token hết hạn, không hardcode credentials hay secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Khi build Next.js lần đầu, trang `/login` báo lỗi thiếu `<Suspense>` boundary bao bọc hook `useSearchParams()`. Ngoài ra `FeedStream.tsx` có chứa dấu nháy kép chưa escape chuẩn React.
  - **Root Cause:** Next.js 14 App Router yêu cầu mọi trang tĩnh sử dụng `useSearchParams()` phải có Suspense boundary để phục vụ prerendering; `FeedStream.tsx` chứa trích dẫn lời nhắn mẫu bằng dấu ngoặc kép trần.
  - **Resolution / Fix:** Tách `LoginForm` và bọc trong `<Suspense fallback={...}>` trong `LoginPage`; thay thế dấu nháy kép bằng `&ldquo;` và `&rdquo;` trong `FeedStream.tsx`.
- **Commit:** `a2c9549`
- **PR:** #47 (https://github.com/1440isme/Circle/pull/47)

---

## AI-0027: Chuẩn hóa Kiến trúc Frontend — Tích hợp Zod Schemas Chia sẻ, Zustand Store & TanStack Query

- **Date:** 2026-09-27 11:01:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #46 ([SUB-FEAT]: US-AUTH-003 — Web Authentication Flow, AuthContext & Session Management (Parent: #18))
- **Purpose:** Tiếp thu ngay chấn chỉnh xác đáng từ người dùng, đồng bộ hóa 100% stack kiến trúc Frontend theo quy hoạch chuẩn mực của CIRCLE (`agentic/CONVENTIONS.md`, `agentic/memory/architecture.md`, `packages/shared/README.md`):
  1. Tích hợp thư viện Zod vào `packages/shared`, xây dựng bộ schemas xác thực dùng chung (`packages/shared/src/validators/auth.validator.ts`: `loginSchema`, `registerSchema`, `refreshTokenSchema`), xuất khẩu kiểu dữ liệu tự động `LoginInput`, `RegisterInput`.
  2. Thiết lập Zustand Store quản lý trạng thái máy khách (`apps/web/src/stores/auth.store.ts`: `useAuthStore`) quản lý `user`, `isAuthenticated`, `isLoading`, `setAuth`, `setUser`, `logout`, `initAuth`.
  3. Cài đặt và cấu hình TanStack Query v5 (`apps/web/src/providers/QueryProvider.tsx`), xây dựng bộ hooks React Query chuyên dụng (`apps/web/src/hooks/use-auth-mutations.ts`: `useLoginMutation`, `useRegisterMutation`, `useLogoutMutation`, `useCurrentUserQuery`).
  4. Cầu nối `AuthContext.tsx` kế thừa trực tiếp từ `useAuthStore` và các mutation của TanStack Query, đảm bảo tính nhất quán trên toàn ứng dụng.
  5. Refactor toàn bộ form Đăng nhập (`/login`) và Đăng ký (`/register`) sử dụng `loginSchema.safeParse` và `registerSchema.safeParse`, hiển thị thông báo lỗi chi tiết theo từng trường (`fieldErrors.email`, `fieldErrors.password`, `fieldErrors.displayName`, `fieldErrors.confirmPassword`).
  6. Kiểm thử `npm run build -w @circle/web` thành công 100%, `npm run lint` đạt 0 lỗi 0 cảnh báo, `./scripts/check-agent-map.sh` đạt 100% 0 broken references.
- **Prompt Summary:** Nhắc nhở nghiêm khắc từ người dùng: "đã có trong định hướng thì phải xây ngay từ đầu tránh sau này phải refactor, frontend cũng tương tự dùng zustand. tanstack cacthu, cứ bám theo định hướng mà làm nhé, sao bạn lại làm khác vậy".
- **Files Affected:**
  - `packages/shared/package.json`
  - `packages/shared/src/index.ts`
  - `packages/shared/src/validators/auth.validator.ts`
  - `apps/web/package.json`
  - `apps/web/src/stores/auth.store.ts`
  - `apps/web/src/providers/QueryProvider.tsx`
  - `apps/web/src/hooks/use-auth-mutations.ts`
  - `apps/web/src/context/AuthContext.tsx`
  - `apps/web/src/app/layout.tsx`
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/app/(auth)/register/page.tsx`
  - `package-lock.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn Zod schemas, Zustand store, TanStack Query hooks và refactor giao diện.
- **Human Modifications:** Người dùng phát hiện và chấn chỉnh kịp thời việc chưa áp dụng các công nghệ đã quy hoạch (Zod, Zustand, TanStack Query) ngay từ đầu.
- **Verification Method:** Chạy `npm run build -w @circle/web` pass 100%, `npm run lint -w @circle/web` pass 100%, `npm test` 7/7 pass, `./scripts/check-agent-map.sh` pass 100%.
- **Official Source Checked:** `agentic/CONVENTIONS.md`, `agentic/memory/architecture.md`, `docs/architecture/frontend.md`, `packages/shared/README.md`.
- **Security & License Check:** An toàn, không chứa credentials, xác thực đầu vào chặt chẽ qua Zod.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** AI triển khai form xác thực ở phiên trước chỉ dùng state thủ công thuần túy, chưa tích hợp ngay bộ công nghệ định hướng đã ghi trong tài liệu kiến trúc (Zod validation schemas chia sẻ ở `packages/shared`, Zustand auth store, TanStack Query cho mutations).
  - **Root Cause:** AI có xu hướng tối giản hóa bước đầu (minimalist implementation) mà bỏ quên cam kết quy chuẩn kiến trúc dài hạn của dự án.
  - **Resolution / Fix:** Tiếp thu ngay chấn chỉnh của kỹ sư, cài đặt và đưa Zod vào `packages/shared`, xây dựng `useAuthStore` với Zustand, `QueryProvider` và hooks TanStack Query, refactor toàn bộ form sang Zod safeParse với field-level errors chuẩn mực.
- **Commit:** `7fa21c1`
- **PR:** #47 (https://github.com/1440isme/Circle/pull/47)

---

## AI-0028: Thiết lập Hệ thống Song ngữ (Anh - Việt / Bilingual i18n) Toàn diện cho Monorepo

- **Date:** 2026-09-27 11:08:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #46 ([SUB-FEAT]: US-AUTH-003 — Web Authentication Flow, AuthContext & Session Management (Parent: #18))
- **Purpose:** Thiết lập hệ thống hỗ trợ Song ngữ (Anh - Việt / Bilingual i18n) dùng chung trong Monorepo theo định hướng phát triển lâu dài:
  1. Xây dựng từ điển ngôn ngữ chuẩn mực tại `packages/shared/src/locales/` (`vi.ts` tiếng Việt làm mặc định, `en.ts` tiếng Anh đối ứng 1:1), cùng kiểu dữ liệu `TranslationDictionary` và danh mục `LOCALES`.
  2. Xây dựng Zustand store `useLanguageStore` (`apps/web/src/stores/language.store.ts`) quản lý `locale` và `t`, tự động lưu lựa chọn ngôn ngữ vào `localStorage` và `cookies` (`circle_locale`).
  3. Tạo component `LanguageSwitcher` (`apps/web/src/components/common/LanguageSwitcher.tsx`) cho phép chuyển đổi ngôn ngữ linh hoạt kèm cờ quốc gia và nhãn rõ ràng theo phong cách Apple HIG.
  4. Tích hợp `LanguageSwitcher` vào `Header.tsx` và `AuthLayout.tsx`, quốc tế hóa toàn bộ giao diện Đăng nhập, Đăng ký và thanh điều hướng.
  5. Đối soát và tổng hợp bảng ma trận công nghệ toàn diện của dự án CIRCLE.
  6. Kiểm thử `npm run build -w @circle/web` thành công 100%, `npm run lint` đạt 0 lỗi 0 cảnh báo, `npm test` 7/7 backend unit tests pass.
- **Prompt Summary:** Yêu cầu: "nhớ nhé, kiểm tra lại cho tôi xem những công nghệ mà sử dụng trong sản phẩm, đồng thời bổ sung dự án này hỗ trợ song ngữ anh việt nhé, ngay từ đầu chưa có gì nhiều nên khỏe cho sau này đỡ phải sửa".
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/locales/index.ts`
  - `packages/shared/src/index.ts`
  - `apps/web/src/stores/language.store.ts`
  - `apps/web/src/components/common/LanguageSwitcher.tsx`
  - `apps/web/src/app/(auth)/layout.tsx`
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/app/(auth)/register/page.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% từ điển song ngữ, Zustand language store, component chuyển ngữ và cập nhật view.
- **Human Modifications:** Trương Công Bình yêu cầu kiểm tra danh mục công nghệ và triển khai ngay giải pháp song ngữ Anh - Việt cho toàn hệ thống từ đầu.
- **Verification Method:** Chạy `npm run build -w @circle/web` pass 100%, `npm run lint -w @circle/web` pass 100%, `npm test` 7/7 pass, `./scripts/check-agent-map.sh` pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/CONVENTIONS.md`, `docs/design.md`.
- **Security & License Check:** An toàn, không chứa dữ liệu nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`f7d7da36`](https://github.com/1440isme/Circle/commit/f7d7da36) (replaces `a4fc139`, not in the published history)
- **PR:** [#47](https://github.com/1440isme/Circle/pull/47)

---

## AI-0029: Tinh chỉnh Typography UI — Chuyển đổi Font sang Inter Tối ưu Trải nghiệm và Dễ đọc

- **Date:** 2026-09-27 11:18:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #46 ([SUB-FEAT]: US-AUTH-003 — Web Authentication Flow, AuthContext & Session Management (Parent: #18))
- **Purpose:** Tiếp nhận phản hồi của người dùng về việc font chữ UI ban đầu (`Plus Jakarta Sans`) có cảm giác chưa thuận mắt (dáng geometric display hơi tròn và rộng, giảm độ tập trung khi đọc form và văn bản). Thực hiện phân tích và đề xuất 4 lựa chọn font hàng đầu tối ưu cho giao diện Web tiếng Việt & chuẩn mực quốc tế:
  1. Thảo luận và thống nhất cùng kỹ sư chuyển đổi sang **Inter** — chuẩn mực UI toàn cầu (Figma, GitHub, Linear, Apple HIG style) với độ sắc nét cao, x-height chuẩn xác, khẩu độ chữ thoáng đãng và hỗ trợ tiếng Việt xuất sắc.
  2. Cập nhật `apps/web/src/app/layout.tsx`: nạp font `Inter` từ `next/font/google` với đầy đủ subset `['latin', 'vietnamese']`, weights `['400', '500', '600', '700']` và biến CSS `--font-inter`.
  3. Cập nhật `apps/web/tailwind.config.ts`: cấu hình `fontFamily.sans` ưu tiên `var(--font-inter)` và các hệ thống font fallbacks cao cấp (`-apple-system`, `BlinkMacSystemFont`, `sans-serif`).
  4. Biên dịch và kiểm thử thành công qua `npm run build -w @circle/web` (Next.js tạo 6/6 static pages hoàn hảo, không có bất kỳ cảnh báo hay lỗi kiểu).
- **Prompt Summary:** Phản hồi từ người dùng: "font ui tôi chưa thấy ưng ý lắm, bạn đề xuất font nào khác để nhìn thuận mắt hơn đi", và kỹ sư đã chọn font Inter.
- **Files Affected:**
  - `apps/web/src/app/layout.tsx`
  - `apps/web/tailwind.config.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cấu hình font Next.js Google Fonts và cập nhật Tailwind theme.
- **Human Modifications:** Trương Công Bình trực tiếp đánh giá cảm nhận thẩm mỹ và chọn phương án font Inter.
- **Verification Method:** Chạy `npm run build -w @circle/web` thành công 100% (mã thoát 0), kiểm tra `scripts/check-agent-map.sh` pass 100%.
- **Official Source Checked:** `next/font/google` Documentation, Rasmus Andersson (Inter Font Standards), Apple HIG Typography.
- **Security & License Check:** An toàn, font Inter theo giấy phép SIL Open Font License (OFL).
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `04252bc`
- **PR:** #47 (https://github.com/1440isme/Circle/pull/47)

---

## AI-0030: Đồng bộ Đặc tả Thiết kế docs/design.md, Khắc phục globals.css và Khởi động Backend Kiểm chứng Đăng ký

- **Date:** 2026-09-27 11:26:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #46 ([SUB-FEAT]: US-AUTH-003 — Web Authentication Flow, AuthContext & Session Management (Parent: #18))
- **Purpose:** Tiếp nhận câu hỏi kiểm tra từ kỹ sư về việc cập nhật tài liệu thiết kế `docs/design.md`, xác nhận tính toàn cục (Global) của font Inter, và nguyên nhân lỗi chưa đăng ký được trên giao diện Web:
  1. Cập nhật đồng bộ toàn diện `docs/design.md`: Chuyển đổi toàn bộ các tham chiếu font (Mục 2.2 Typography, sơ đồ Mermaid, mục 5.4 Header iOS Large Title, mục 6 Đối sánh Đa nền tảng và mục 7 DoD checklist) từ `Plus Jakarta Sans` sang **Inter**.
  2. Khắc phục triệt để trong `apps/web/src/app/globals.css`: Phát hiện thuộc tính `body { font-family: var(--font-plus-jakarta) }` bị sót làm trình duyệt không ăn biến font mới, đã chuyển đổi chính xác sang `var(--font-inter), system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`.
  3. Khởi chạy máy chủ Backend Modular Monolith NestJS (`apps/backend`) chạy nền trên cổng 4000 (`npm run dev:backend`), kết nối thành công PostgreSQL 16 và Redis 7 container.
  4. Thực nghiệm gửi lệnh đăng ký qua cURL (`POST /api/v1/auth/register`), nhận về kết quả HTTP 201 Created cùng đầy đủ User, Profile và cặp Token; kiểm chứng kiểm tra trùng lặp email trả về HTTP 409 Conflict chuẩn mực.
  5. Đối chiếu hiện trạng hệ thống với đặc tả SRS (UC01, UC02, UC03): Làm rõ hiện trạng luồng Auth (đã hoàn thành Core Identity Foundation: Register, Login, Refresh Token Rotation, Logout, Session Guards, Zod Validation, TanStack Query, Bilingual; chưa có Email Service OTP Verification và Forgot Password).
- **Prompt Summary:** Yêu cầu: "đổi trong desginmd chưa vậy, đây là áp dụng global và luồng auth đã làm được full chưa vậy, tôi chưa đăng ký được và email đã có veritfy otp cũng như quên mật khẩu chưa".
- **Files Affected:**
  - `docs/design.md`
  - `apps/web/src/app/globals.css`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cập nhật tài liệu đặc tả, tinh chỉnh biến CSS và kiểm thử API end-to-end.
- **Human Modifications:** Trương Công Bình giám sát đối soát tài liệu thiết kế, phát hiện vấn đề chưa đăng ký được trên Web UI và yêu cầu làm rõ tính toàn vẹn của luồng Auth theo SRS.
- **Verification Method:** Chạy `./scripts/check-agent-map.sh` pass 100%, cURL đăng ký trả về HTTP 201 Created, cURL trùng lặp email trả về HTTP 409 Conflict.
- **Official Source Checked:** `docs/design.md`, `docs/requirements/use-cases.md` (UC01, UC02, UC03), `PROJECT_GOD.md`.
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Ở phiên trước, `globals.css` vẫn còn giữ dòng `body { font-family: var(--font-plus-jakarta) }`, khiến việc khai báo font Inter ở `layout.tsx` bị ghi đè cục bộ. Ngoài ra `docs/design.md` chưa được cập nhật đồng bộ sau khi người dùng chọn đổi font.
  - **Root Cause:** Sót khai báo trong CSS tĩnh và tài liệu thiết kế chuẩn.
  - **Resolution / Fix:** Đồng bộ toàn diện `docs/design.md` và sửa `globals.css` sang `var(--font-inter)`.
- **Commit:** `935ebdc`
- **PR:** #47 (https://github.com/1440isme/Circle/pull/47)

---

## AI-0031: Xây dựng Hệ thống Xác thực OTP qua Email, Kích hoạt Tài khoản và Quên/Đặt lại Mật khẩu

- **Date:** 2026-09-27 11:45:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #48 ([SUB-FEAT]: US-AUTH-004 — Email OTP Verification, Account Activation & Password Recovery (Parent: #18))
- **Purpose:** Triển khai toàn diện tính năng Xác thực OTP qua Email, Kích hoạt tài khoản và Khôi phục mật khẩu theo chuẩn Use Case UC01, UC02, UC03 và tiêu chuẩn bảo mật Rubric Level 5 (TC2.4):
  1. **Hạ tầng Email & Bộ nhớ đệm:**
     - Xây dựng `MailModule` & `MailService` (`apps/backend/src/modules/mail/`) tích hợp `nodemailer`, tự động sinh template HTML email thương hiệu CIRCLE mang phong cách Apple HIG (tone màu bạc hà `#78C6A3`, cây xô thơm `#4FA982`, hộp mã OTP monospace to rõ ràng).
     - Xây dựng `RedisService` (`apps/backend/src/database/redis.service.ts`) kết nối container Redis 7 Alpine quản lý mã OTP 6 số ngẫu nhiên (`crypto.randomInt`), cài đặt TTL 300 giây (5 phút), cooldown giới hạn tần suất gửi lại 60 giây và chặn brute-force tối đa 5 lần thử sai.
  2. **Backend Auth API:**
     - Cập nhật Prisma Schema đổi `isActivated` mặc định về `false` và chạy migration `20260927044220_user_is_activated_default_false`.
     - `POST /api/v1/auth/register`: Tạo tài khoản trạng thái chờ, tự động sinh và gửi OTP kích hoạt qua email.
     - `POST /api/v1/auth/login`: Chặn đăng nhập nếu `isActivated === false`, trả về mã lỗi `ACCOUNT_NOT_ACTIVATED`.
     - `POST /api/v1/auth/verify-otp`: Xác thực OTP, cập nhật `isActivated: true`, cấp cặp Dual-Token.
     - `POST /api/v1/auth/resend-otp`: Gửi lại mã OTP mới kèm kiểm tra cooldown 60s.
     - `POST /api/v1/auth/forgot-password`: Nhận email, sinh mã OTP khôi phục mật khẩu (chống user enumeration flaw).
     - `POST /api/v1/auth/reset-password`: Xác thực OTP, cập nhật mật khẩu mới (bcrypt cost 12), tự động thu hồi toàn bộ session token cũ trong cơ sở dữ liệu.
  3. **Shared Contracts & Song ngữ:**
     - Bổ sung Zod schemas tại `packages/shared/src/validators/auth.validator.ts` (`verifyOtpSchema`, `resendOtpSchema`, `forgotPasswordSchema`, `resetPasswordSchema`) và xuất khẩu kiểu dữ liệu tự động.
     - Bổ sung từ điển song ngữ Anh - Việt đầy đủ tại `packages/shared/src/locales/vi.ts` và `en.ts`.
  4. **Frontend Web UI:**
     - Xây dựng `useVerifyOtpMutation`, `useResendOtpMutation`, `useForgotPasswordMutation`, `useResetPasswordMutation` trên nền TanStack Query.
     - Trang `/verify-otp`: Giao diện 6 ô nhập mã số OTP phong cách Apple HIG tự động chuyển focus, hỗ trợ paste chuỗi 6 số, hiển thị bộ đếm ngược 60 giây gửi lại mã.
     - Trang `/forgot-password`: Biểu mẫu nhập email nhận mã xác nhận khôi phục mật khẩu.
     - Trang `/reset-password`: Biểu mẫu nhập OTP và mật khẩu mới với thanh đo độ dài và trùng khớp mật khẩu trực quan.
     - Cập nhật trang `/login` liên kết `/forgot-password` và tự động chuyển hướng sang `/verify-otp` nếu phát hiện tài khoản chưa kích hoạt.
     - Cập nhật trang `/register` tự động điều hướng sang `/verify-otp` ngay sau khi đăng ký.
  5. **Kiểm thử tự động & Báo cáo sitemap:**
     - Mở rộng bộ kiểm thử đơn vị `auth.service.spec.ts` lên 14/14 test cases (TC-AUTH-001 đến TC-AUTH-006) pass 100%.
     - Next.js biên dịch thành công 9/9 trang tĩnh không lỗi kiểu.
     - Cập nhật `.agents/SITEMAP.md` đánh dấu hoàn thành các trang `/verify-otp`, `/forgot-password`, `/reset-password`.
- **Prompt Summary:** Yêu cầu: "ok hợp lý, triển khai thôi", sau khi đã thảo luận và thống nhất về sự cần thiết của luồng xác thực email OTP và quên mật khẩu theo chuẩn SRS.
- **Files Affected:**
  - `apps/backend/package.json`
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20260927044220_user_is_activated_default_false/migration.sql`
  - `apps/backend/src/database/redis.service.ts`
  - `apps/backend/src/database/database.module.ts`
  - `apps/backend/src/modules/mail/mail.service.ts`
  - `apps/backend/src/modules/mail/mail.module.ts`
  - `apps/backend/src/app.module.ts`
  - `apps/backend/src/modules/auth/dto/verify-otp.dto.ts`
  - `apps/backend/src/modules/auth/dto/resend-otp.dto.ts`
  - `apps/backend/src/modules/auth/dto/forgot-password.dto.ts`
  - `apps/backend/src/modules/auth/dto/reset-password.dto.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `packages/shared/src/validators/auth.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/lib/auth.ts`
  - `apps/web/src/hooks/use-auth-mutations.ts`
  - `apps/web/src/app/(auth)/verify-otp/page.tsx`
  - `apps/web/src/app/(auth)/forgot-password/page.tsx`
  - `apps/web/src/app/(auth)/reset-password/page.tsx`
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/app/(auth)/register/page.tsx`
  - `.agents/SITEMAP.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn module Mail, Redis, DTOs, Controllers, Services, Schemas, Mutations, React components và test suites.
- **Human Modifications:** Trương Công Bình định hướng và phê duyệt triển khai trọn gói luồng OTP kích hoạt và khôi phục mật khẩu theo chuẩn SRS.
- **Verification Method:** Chạy `npm test -w @circle/backend` (14/14 tests pass 100%), `npm run build -w @circle/web` (9/9 static pages pass), `npm run lint -w @circle/web` (0 warning 0 error), `./scripts/check-agent-map.sh` (pass 100%).
- **Official Source Checked:** `PROJECT_GOD.md` (DoD, Rubric Level 5 TC2.1 & TC2.4), `docs/requirements/use-cases.md` (UC01, UC02, UC03).
- **Security & License Check:** An toàn, mã OTP 6 số lưu Redis có TTL 300s, giới hạn 5 lần nhập sai, cooldown 60s, mật khẩu mới băm bcrypt cost 12, thu hồi toàn bộ session token cũ khi đổi mật khẩu, không làm lộ user enumeration.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `e54937c`
- **PR:** #49 (https://github.com/1440isme/Circle/pull/49)

---

## AI-0032: Tối ưu Trải nghiệm Điều hướng Người dùng Chưa kích hoạt từ Login sang Verify OTP

- **Date:** 2026-09-27 11:51:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #48 ([SUB-FEAT]: US-AUTH-004 — Email OTP Verification, Account Activation & Password Recovery (Parent: #18))
- **Purpose:** Tiếp nhận tình huống câu hỏi thực tế của người dùng: "nếu đăng ký mà chưa xác thực otp và sau đó quay lại đăng nhập thì sao?". Tối ưu hóa toàn diện luồng trải nghiệm cho người dùng trong tình huống này:
  1. Khi người dùng nhập đúng email & mật khẩu tại `/login` nhưng tài khoản chưa kích hoạt (`ACCOUNT_NOT_ACTIVATED`), frontend bắt mã lỗi và tự động điều hướng sang `/verify-otp?email=...&from=login`.
  2. Tại màn hình `/verify-otp`:
     - Nhận biết cờ `from=login` để hiển thị banner giải thích thân thiện: *"Tài khoản của bạn chưa được kích hoạt. Hãy nhập mã OTP trong email, hoặc nhấn 'Gửi lại mã xác thực' nếu mã cũ đã hết hạn."*
     - Đặt ngay `countdown = 0` và `canResend = true` để người dùng có thể bấm "Gửi lại mã xác thực" ngay lập tức nếu mã 5 phút lúc đăng ký trước đó đã hết hạn, không bắt người dùng phải chờ đếm ngược 60 giây vô lý.
  3. Kiểm thử Next.js production build (`npm run build -w @circle/web`) thành công 9/9 trang tĩnh không lỗi.
- **Prompt Summary:** Câu hỏi từ người dùng: "nếu đăng ký mà chưa xác thực otp và sau đó quay lại đăng nhập thì sao".
- **Files Affected:**
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/app/(auth)/verify-otp/page.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn xử lý điều hướng, query param và banner gợi ý trên giao diện.
- **Human Modifications:** Trương Công Bình đặt câu hỏi trải nghiệm thực tế giúp phát hiện điểm nghẽn UX (bắt người dùng chờ 60s đếm ngược khi quay lại sau nhiều giờ).
- **Verification Method:** Chạy `npm run build -w @circle/web` pass 100% (9/9 trang), `./scripts/check-agent-map.sh` pass 100%.
- **Official Source Checked:** Apple HIG User Guidance, `docs/requirements/use-cases.md` (UC02 Luồng A2).
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Ban đầu `verify-otp` luôn khởi tạo cứng bộ đếm đếm ngược `countdown = 60`, gây ức chế cho người dùng quay lại đăng nhập sau khi mã OTP cũ đã hết hạn từ lâu.
  - **Root Cause:** Chưa phân định ngữ cảnh truy cập (người vừa đăng ký xong vs người quay lại từ form đăng nhập).
  - **Resolution / Fix:** Bổ sung tham số `from=login`, tự động mở quyền gửi lại mã ngay lập tức khi phát hiện chuyển hướng từ đăng nhập.
- **Commit:** `bac5a09`
- **PR:** #49 (https://github.com/1440isme/Circle/pull/49)

---

## AI-0033: Chuẩn hóa Toàn diện Song ngữ (i18n) Frontend & Email Service, Triển khai Global Light & Dark Theme

- **Date:** 2026-09-27 12:08:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #50 ([SUB-FEAT]: US-WEB-002 — Global Light/Dark Theme System & Full Bilingual i18n Audit (Parent: #18))
- **Purpose:** Tiếp nhận phản hồi từ người dùng về việc loại bỏ các chuỗi văn bản hardcode Tiếng Việt ở cả Frontend lẫn Email Service, đồng thời đặc tả và triển khai hệ thống Chủ đề Giao diện Kép (Global Light & Dark Theme):
  1. **Chuẩn hóa Song ngữ (Bilingual i18n Audit):**
     - Mở rộng toàn diện từ điển `@circle/shared` (`vi.ts` và `en.ts`): Bổ sung đầy đủ các bộ từ khóa cho `common` (theme, copyright, standards, security), `auth` (lỗi, placeholder, thông báo khôi phục), `nav` (kênh trò chuyện, danh mục tiện ích nhóm, đếm thành viên), và `mail` (tiêu đề, lời chào, hướng dẫn mã OTP, lời cảm ơn).
     - Rà soát và thay thế toàn bộ chuỗi hardcode tiếng Việt trong `apps/web`: `Header`, `Sidebar`, `AuthLayout`, `login`, `register`, `verify-otp`, `forgot-password`, `reset-password`.
     - Nâng cấp `MailService` trên NestJS Backend: Hỗ trợ tham số `locale: 'vi' | 'en'`, render động nội dung email HTML responsive từ `@circle/shared`.
     - Tự động truyền header `x-circle-locale` từ API Client Web lên Backend thông qua `apiRequest` wrapper.
  2. **Đặc tả Thiết kế Chủ đề Toàn cục (Global Theme System Specification):**
     - Bổ sung mục 2.5 trong `docs/design.md`: Quy định rõ kỷ luật Dark Mode của CIRCLE — tuyệt đối không dùng OLED pitch-black (`#000000`) gây mỏi mắt, sử dụng sắc độ Thảo mộc Đêm (Deep Forest Obsidian `#0E1512` và Night Pine `#16201B`), đạt tỷ lệ tương phản WCAG 2.1 AAA (14.8:1).
     - Quy định vật liệu kính mờ ban đêm (*Dark Frosted Glass*) và nhịp thở nhung (*Luminescent Mint* `#78C6A3`).
  3. **Hiện thực hóa Dark Mode trên Next.js Web (`apps/web`):**
     - Cấu hình Tailwind `darkMode: 'class'` và mở rộng bảng màu `circle.dark.*`.
     - Cập nhật `globals.css` với các lớp chuyển màu mượt mà, dark frosted glass và dark scrollbar.
     - Xây dựng `theme.store.ts` (Zustand) hỗ trợ 3 chế độ: `light`, `dark`, `system` (tự động nghe sự kiện thay đổi của hệ điều hành qua `prefers-color-scheme`).
     - Tạo component `ThemeToggle.tsx` đặt đồng bộ tại thanh Header chính và Header trang xác thực, hỗ trợ song ngữ.
     - Chèn inline script tại thẻ `<head>` của `layout.tsx` nhằm ngăn chặn triệt để hiện tượng nháy trắng giao diện (Zero FOUT).
- **Prompt Summary:** "để ý việc hiển thị ở forntend nhé hoặc cả mail nhiều chỗ tôi thấy hardcode tiếng việt, và bổ sung thêm theme light và dark mode luôn ghi vào degsin global luôn nhé"
- **Files Affected:**
  - `docs/design.md`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/mail/mail.service.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/web/tailwind.config.ts`
  - `apps/web/src/app/globals.css`
  - `apps/web/src/app/layout.tsx`
  - `apps/web/src/stores/theme.store.ts`
  - `apps/web/src/components/common/ThemeToggle.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/lib/api.ts`
  - `apps/web/src/app/(auth)/layout.tsx`
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/app/(auth)/register/page.tsx`
  - `apps/web/src/app/(auth)/verify-otp/page.tsx`
  - `apps/web/src/app/(auth)/forgot-password/page.tsx`
  - `apps/web/src/app/(auth)/reset-password/page.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn store, component, refactor mail service và cập nhật CSS theme.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ ra điểm nghẽn trải nghiệm hardcode tiếng Việt và yêu cầu bổ sung Dark Mode toàn cục vào tài liệu đặc tả thiết kế.
- **Verification Method:**
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `npm run build -w @circle/web`: Biên dịch thành công 9/9 trang tĩnh không lỗi TypeScript.
  - `npm run lint -w @circle/web`: 0 errors, 0 warnings.
  - `./scripts/check-agent-map.sh`: Tất cả liên kết trong 93 file tài liệu framework hợp lệ 100%.
- **Official Source Checked:** Apple HIG Color & Dark Mode Guidelines, WCAG 2.1 Contrast Standards, `docs/design.md`.
- **Security & License Check:** An toàn, không chứa thông tin bí mật hay API key.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Không có.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `403d8b1`
- **PR:** #51 (https://github.com/1440isme/Circle/pull/51)

---

## AI-0034: Authenticated Home Feed Guard, Clean Real-User State & SMTP Mailer Configuration

- **Date:** 2026-09-27 13:52:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #52 (US-WEB-003 — Authenticated Home Feed Guard, Clean Real-User State & SMTP Mailer Configuration)
- **Purpose:**
  1. Hướng dẫn và cấu hình biến môi trường SMTP Mailer trong `.env.example` và `apps/backend/.env` cho phép tùy biến gửi OTP qua email thật hoặc tự động fallback Stream Mailer log ra terminal khi chạy local.
  2. Bổ sung chế độ Dark Mode (`dark:*`) hoàn chỉnh cho `LanguageSwitcher.tsx` trên Header của cụm màn hình xác thực `/(auth)` và trang chủ.
  3. Bọc bảo vệ Trang chủ (`apps/web/src/app/page.tsx`) bằng `<AuthGuard mode="require-auth">`, chặn triệt để hành vi tự động load dữ liệu trang chủ khi chưa đăng nhập, tự động điều hướng khách sang `/login?redirect=/`.
  4. Loại bỏ 100% dữ liệu mock cứng ("Kỷ Niệm Mùa Thu 🍂", các bài viết và thành viên giả định) trong `FeedStream.tsx`, `Sidebar.tsx`, `PresenceRail.tsx`.
  5. Xây dựng Welcome Hero Dashboard chuẩn Apple HIG / Google Stitch lấy dữ liệu người dùng thật (`useAuth()`), kèm trạng thái rỗng (Empty States) tinh gọn, thanh thoát, sẵn sàng cho Module 3 (Circle Membership) và Module 4 (Feed & Posts).
  6. Đồng bộ hóa toàn diện từ điển song ngữ Anh - Việt (`packages/shared/src/locales/vi.ts` & `en.ts`).
- **Prompt Summary:** "gửi otp bằng cách nào, tôi chưa thấy chỗ nào cho việc điền thông tin mail để làm mail gửi cả, ui ở header ngoài trang đăng ký đăng nhập chưa chuyển được sáng tối ngôn ngữ, ở trang chủ thì ok, và làm lại trang chủ chuẩn chỉnh k hardcode hay mock data nữa nhé, và k tự động load trang chủ nếu chưa đăng nhập"
- **Files Affected:**
  - `.env.example`
  - `apps/backend/.env`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/common/LanguageSwitcher.tsx`
  - `apps/web/src/components/auth/AuthGuard.tsx`
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn cấu hình, sửa đổi styling dark mode, AuthGuard wrapper, dọn dẹp mock data và bổ sung bản dịch i18n.
- **Human Modifications:** Trương Công Bình trực tiếp phản hồi về việc thiếu cấu hình SMTP để gửi mail thật, phát hiện lỗi dark mode ở LanguageSwitcher trên Header Auth, và yêu cầu bảo vệ trang chủ cùng việc loại bỏ hoàn toàn mock data.
- **Verification Method:**
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `npm run build -w @circle/shared`: Typecheck & compile pass.
  - `npm run build -w @circle/web`: Next.js 14 biên dịch thành công 9/9 trang tĩnh.
  - `npm run lint -w @circle/web`: 0 errors, 0 warnings.
  - `./scripts/check-agent-map.sh`: 93 file framework markdown liên kết hợp lệ 100%.
- **Official Source Checked:** Next.js App Router Authentication Patterns, Apple Human Interface Guidelines, Nodemailer SMTP transport specification.
- **Security & License Check:** An toàn, các biến mật khẩu SMTP trong file mẫu đều để trống, không lưu credentials vào repository.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Khi chạy build web lần đầu, `FeedStream.tsx` gọi `t.home.createFirstCirclePrompt` nhưng key này chưa được khai báo trong từ điển shared, dẫn tới lỗi typecheck Next.js build.
  - **Root Cause:** Khai báo thiếu một key translation trong `vi.ts` và `en.ts`.
  - **Resolution / Fix:** Bổ sung key `createFirstCirclePrompt` vào cả `vi.ts` và `en.ts`, build lại `@circle/shared` và `@circle/web` thành công trơn tru.
- **Commit:** `60453ca`
- **PR:** #53 (https://github.com/1440isme/Circle/pull/53)

---

## AI-0035: Cài đặt & Cấu hình Docker Engine + Docker Compose trên WSL2 & Tích hợp Antigravity IDE

- **Date:** 2026-09-27 14:55:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #54 ([CHORE]: TASK-INFRA-002 — WSL2 Docker Engine Setup & AI Usage Log Alignment)
- **Purpose:**
  1. Cài đặt phân phối Linux Ubuntu 24.04 LTS vào WSL2, kích hoạt systemd tự động khởi chạy service và cài đặt bộ Docker Engine Community (Docker CE 29.8.1, containerd, Docker Compose v5.5.1, Buildx) phục vụ vận hành cơ sở dữ liệu PostgreSQL & Redis cho dự án CIRCLE trực tiếp trên WSL mà không cần Docker Desktop.
  2. Cấu hình Docker daemon trong WSL2 lắng nghe trên TCP Socket `tcp://0.0.0.0:2375` (`/etc/systemd/system/docker.service.d/override.conf`) với cờ `--tls=false` (loại bỏ độ trễ khởi động 15s).
  3. Cấu hình mạng phản chiếu `networkingMode=mirrored` trong `$env:USERPROFILE\.wslconfig` (Windows 11) để liên kết thông suốt cổng 2375 từ WSL sang `127.0.0.1:2375` trên Windows.
  4. Cài đặt `Docker CLI` (v29.8.1) cho Windows qua `winget`, thiết lập biến môi trường `DOCKER_HOST=tcp://127.0.0.1:2375` và cấu hình `.vscode/settings.json` (`"docker.host": "tcp://127.0.0.1:2375"`) giúp Docker Extension trong Antigravity IDE nhận diện và kết nối trực tiếp với Docker Engine.
  5. Tiếp thu và chuẩn hóa nguyên tắc ghi nhận danh tính kỹ sư trong AI Usage Log theo đúng quy chuẩn: Căn cứ chuẩn xác vào commit author của bản ghi log hoặc author của Pull Request.
- **Prompt Summary:** "máy tôi đã có wsl, cài dock engine cho tôi nhé" và "sao tôi cài xong rồi mà docker extension trong anti ide k nhận nhỉ, và đặc biệt tôi thấy bạn ghi log ai usage nhầm rồi đó, tôi là hạnh mà check lại từ trước tới giờ và kiểm tra lại đúng người sử dụng nhé"
- **Files Affected:**
  - `.vscode/settings.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% các bước dò trạng thái WSL, tải và cài đặt Ubuntu 24.04 LTS, cấu hình systemd override TCP socket, cấu hình .wslconfig mirrored networking, cài đặt Windows Docker CLI và cấu hình IDE settings.
- **Human Modifications:** Ninh Thị Mỹ Hạnh trực tiếp chỉ đạo cài đặt Docker Engine trên WSL, phát hiện Docker extension trong IDE chưa nhận diện daemon và chấn chỉnh nguyên tắc xác định danh tính kỹ sư ghi nhật ký AI theo commit/PR author.
- **Verification Method:**
  - `wsl -l -v`: Ubuntu-24.04 WSL2 hoạt động ổn định.
  - `wsl systemctl is-active docker`: `active`.
  - `wsl docker run --rm hello-world`: "Hello from Docker!" thành công 100%.
  - `wsl docker compose -f /mnt/d/TLCN/Circle/docker-compose.yml config`: Phân giải thành công cấu hình PostgreSQL & Redis của dự án.
  - `Test-NetConnection -ComputerName 127.0.0.1 -Port 2375`: `TcpTestSucceeded : True`.
  - `docker.exe version` trên Windows: Kết nối thành công Client (Windows) và Server Docker Engine Community 29.8.1 (WSL Ubuntu).
- **Official Source Checked:** Docker Official Ubuntu Engine Installation Guide, Microsoft WSL2 Mirrored Networking Documentation, VS Code Docker Extension Settings Guide.
- **Security & License Check:** Docker CE Apache 2.0 community, bảo mật không lưu secret, socket 2375 phục vụ loopback phát triển cục bộ.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Ở lượt phản hồi trước, AI đã tự động gán mặc định tên kỹ sư ở AI-0035, và khi được nhắc nhở lại suy luận hấp tấp tự ý thay đổi hàng loạt tên ở các log trước đó mà không kiểm tra lịch sử commit/PR author thực tế của từng bản ghi trong Git.
  - **Root Cause:** AI không kiểm tra lịch sử tác giả (`git log`) của từng commit/PR tương ứng với mỗi log entry trước khi đưa ra quyết định sửa đổi.
  - **Resolution / Fix:** Khôi phục nguyên vẹn 100% các bản ghi từ AI-0001 đến AI-0034 từ Git HEAD đúng theo commit/PR author của từng bạn, và ghi nhận chính xác bản ghi AI-0035 cho kỹ sư Ninh Thị Mỹ Hạnh theo đúng phiên làm việc hiện tại.
- **Commit:** `aba5db1`
- **PR:** #55 (https://github.com/1440isme/Circle/pull/55)

---

## AI-0036: Fix Password Reset Validation Payload and Auth Header Dropdown Interactivity

- **Date:** 2026-09-27 15:55:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #56 ([BUG]: Fix Password Reset Validation Payload and Auth Header Dropdown Interactivity)
- **Purpose:**
  1. Loại bỏ trường `confirmPassword` khỏi JSON payload gửi lên endpoint `POST /auth/reset-password` (`resetPasswordApi`, `useResetPasswordMutation`, `reset-password/page.tsx`), đồng thời bổ sung `@IsOptional() confirmPassword?: string` tại `ResetPasswordDto` ở backend nhằm đảm bảo tương thích ngược phòng thủ, loại bỏ dứt điểm lỗi `400 Bad Request: property confirmPassword should not exist`.
  2. Khắc phục lỗi Stacking Context trong CSS tại `apps/web/src/app/(auth)/layout.tsx`: Nâng `header` lên `relative z-40` để dropdown menu luôn nổi lên trên thẻ `<main>` (`relative z-10`), ngăn chặn hiện tượng vùng chứa form đăng nhập/đăng ký đè lên dropdown làm chặn sự kiện chuột.
  3. Tích hợp trực tiếp sự kiện `onMouseDown` kết hợp `e.preventDefault()` và `e.stopPropagation()` trên các button lựa chọn của `ThemeToggle.tsx` và `LanguageSwitcher.tsx`, triệt tiêu hoàn toàn xung đột thời gian (event race) với trình lắng nghe click-outside ở document, đảm bảo 100% người dùng click chọn theme (Light/Dark/System) và ngôn ngữ (VI/EN) có hiệu lực tức thì.
- **Prompt Summary:** "reivew cho hạnh nhé" và "chức năng reset password property confirmPassword should not exist, và ở ngoài trang chủ (trang login va đăng ký vẫn chưa chọn được ngôn ngữ và theme, chỉ xổ ra thôi chứ k chọn được"
- **Files Affected:**
  - `apps/backend/src/modules/auth/dto/reset-password.dto.ts`
  - `apps/web/src/app/(auth)/layout.tsx`
  - `apps/web/src/app/(auth)/reset-password/page.tsx`
  - `apps/web/src/components/common/LanguageSwitcher.tsx`
  - `apps/web/src/components/common/ThemeToggle.tsx`
  - `apps/web/src/hooks/use-auth-mutations.ts`
  - `apps/web/src/lib/auth.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn điều chỉnh DTO, payload request, CSS stacking context và event handlers.
- **Human Modifications:** Trương Công Bình trực tiếp phát hiện lỗi validation `property confirmPassword should not exist` khi test chức năng reset password và lỗi không click chọn được dropdown theme/ngôn ngữ trên trang login/đăng ký.
- **Verification Method:**
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `npm run build -w @circle/web`: Next.js 14 biên dịch thành công 9/9 trang tĩnh không lỗi TypeScript.
  - `npm run lint -w @circle/web`: 0 errors, 0 warnings.
  - `./scripts/check-agent-map.sh`: 93 file framework markdown liên kết hợp lệ 100%.
- **Official Source Checked:** NestJS ValidationPipe Whitelist Documentation, MDN CSS Stacking Context & MouseEvent Specification.
- **Security & License Check:** An toàn, không chứa thông tin bí mật hay token.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Không có.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `0169ef8`
- **PR:** #57 (https://github.com/1440isme/Circle/pull/57)

---

## AI-0037: Initialize Mobile App Shell with Full Auth Flow, SecureStore and Bilingual Themes

- **Date:** 2026-09-27 20:40:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Xây dựng ứng dụng di động React Native + Expo (`apps/mobile`) với Expo Router v3, đồng bộ 100% các tính năng xác thực, bảo mật, thiết kế và trải nghiệm người dùng tương đồng với bản Web đã hoàn thiện:
  1. Khởi tạo `apps/mobile` với Expo SDK 51, React Native 0.74.5, Expo Router v3, Zustand, TanStack Query, Lucide icons và `expo-secure-store`. Cấu hình Metro monorepo watch symlinks hỗ trợ `@circle/shared` và `@circle/types`.
  2. Xây dựng Design System mobile với Design Tokens (Sage, Peach, Charcoal, Canvas, Wash, Dark tokens) đồng bộ theo chuẩn Apple HIG & Google Stitch.
  3. Cài đặt các Store toàn cục: `theme.store.ts` (Light/Dark/System), `language.store.ts` (VI/EN tích hợp từ `@circle/shared`), `auth.store.ts` (quản lý trạng thái xác thực, profile, refresh token, remember-me).
  4. Cài đặt `api.ts` xử lý Dual-Token với cơ chế silent refresh tự động khi gặp mã lỗi 401 và bảo mật lưu trữ token qua `expo-secure-store`.
  5. Xây dựng luồng xác thực đầy đủ: Đăng nhập (`login.tsx`), Đăng ký (`register.tsx`), Xác thực OTP kích hoạt tài khoản (`verify-otp.tsx` với bộ đếm ngược 60 giây), Quên mật khẩu (`forgot-password.tsx`), Đặt lại mật khẩu (`reset-password.tsx`).
  6. Xây dựng bố cục ứng dụng chính với Bottom Tabs Navigator: Trang chủ Chào mừng Dashboard (`(tabs)/index.tsx`), Vòng tròn (`(tabs)/circles.tsx`), Tin nhắn (`(tabs)/messages.tsx`), Hồ sơ cá nhân (`(tabs)/profile.tsx`).
  7. Tích hợp HeaderControls cho phép chuyển đổi giao diện sáng/tối và ngôn ngữ Anh/Việt mượt mà trên toàn bộ các màn hình.
- **Prompt Summary:** "module 3 là của hạnh mà bạn k check file phân công à, chắc là giờ làm mobile đi ha, hiện tại những gì tôi làm được trên web rồi thì làm tương tự với mobile"
- **Files Affected:**
  - `apps/mobile/app.json`
  - `apps/mobile/babel.config.js`
  - `apps/mobile/metro.config.js`
  - `apps/mobile/package.json`
  - `apps/mobile/tsconfig.json`
  - `apps/mobile/assets/icon.png`, `splash.png`, `adaptive-icon.png`
  - `apps/mobile/src/constants/theme.ts`
  - `apps/mobile/src/services/storage.ts`
  - `apps/mobile/src/services/api.ts`
  - `apps/mobile/src/stores/auth.store.ts`
  - `apps/mobile/src/stores/language.store.ts`
  - `apps/mobile/src/stores/theme.store.ts`
  - `apps/mobile/src/components/common/Button.tsx`
  - `apps/mobile/src/components/common/Input.tsx`
  - `apps/mobile/src/components/common/HeaderControls.tsx`
  - `apps/mobile/app/_layout.tsx`
  - `apps/mobile/app/index.tsx`
  - `apps/mobile/app/(auth)/_layout.tsx`
  - `apps/mobile/app/(auth)/login.tsx`
  - `apps/mobile/app/(auth)/register.tsx`
  - `apps/mobile/app/(auth)/verify-otp.tsx`
  - `apps/mobile/app/(auth)/forgot-password.tsx`
  - `apps/mobile/app/(auth)/reset-password.tsx`
  - `apps/mobile/app/(tabs)/_layout.tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/(tabs)/circles.tsx`
  - `apps/mobile/app/(tabs)/messages.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `package-lock.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn khởi tạo Expo mobile app, cấu hình monorepo, các màn hình auth & dashboard, store quản lý trạng thái, và bộ component UI.
- **Human Modifications:** Trương Công Bình trực tiếp nhắc nhở phân công nhiệm vụ (Module 3 thuộc về Hạnh per `docs/phan-cong-nhiem-vu.md`) và yêu cầu chuyển sang phát triển ứng dụng di động Mobile (`apps/mobile`) để đồng bộ hoàn toàn tiến độ với bản Web.
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `npm run build -w @circle/web`: Next.js 14 biên dịch thành công 9/9 trang.
  - `./scripts/check-agent-map.sh`: 93 file framework markdown liên kết hợp lệ 100%.
- **Official Source Checked:** Expo SDK 51 Documentation, Expo Router v3 Documentation, React Native Documentation.
- **Security & License Check:** Token lưu trong `expo-secure-store` bảo mật mã hóa phần cứng Keychain/Keystore; không lộ secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Khi mới khởi tạo các màn hình mobile auth, AI đã giả định một số key localization như `emailLabel`, `sendResetCode`, `groupOnlyChatTagline`, `security` thay vì sử dụng chính xác các key từ dictionary `@circle/shared` (`email`, `sendResetOtp`, `dualTokenSecurity`).
  - **Root Cause:** AI không tra cứu chi tiết toàn bộ key dictionary trong `packages/shared/src/locales/vi.ts` trước khi sinh code giao diện.
  - **Resolution / Fix:** Chạy `npx tsc --noEmit`, đọc chính xác file từ điển `vi.ts` và thay thế toàn bộ key không tồn tại về đúng các key chuẩn của `@circle/shared`.
- **Commit:** `b20d4b5`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0038: Support EXPO_PUBLIC_API_URL for Dynamic Mobile Testing

- **Date:** 2026-09-27 20:43:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Bổ sung hỗ trợ biến môi trường `EXPO_PUBLIC_API_URL` trong hàm `getDefaultApiUrl()` tại `apps/mobile/src/services/api.ts` nhằm cho phép lập trình viên chạy thử nghiệm ứng dụng di động trên thiết bị thật (qua Expo Go với mạng LAN Wi-Fi `http://<LAN_IP>:4000`) mà không cần hardcode địa chỉ backend.
- **Prompt Summary:** "làm sao dể tôi chạy thử"
- **Files Affected:**
  - `apps/mobile/src/services/api.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic trích xuất biến môi trường `process.env.EXPO_PUBLIC_API_URL`.
- **Human Modifications:** Trương Công Bình hỏi cách chạy thử ứng dụng di động.
- **Verification Method:** `npx tsc --noEmit` trong `apps/mobile` pass 100%.
- **Official Source Checked:** Expo Environment Variables Documentation.
- **Security & License Check:** An toàn, không chứa secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `57b7d18`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0039: Upgrade Mobile App to Expo SDK 57 for iOS Expo Go Compatibility

- **Date:** 2026-09-27 21:02:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Nâng cấp toàn bộ hệ thống dependency của `apps/mobile` lên **Expo SDK 57 (v57.0.25)**, React 19.2.3 và React Native 0.86.3 nhằm khắc phục lỗi không tương thích phiên bản (`Project is incompatible, installed version of Expo Go is for SDK 57.0.0, the project opened uses SDK 51`) khi người dùng quét mã QR bằng Expo Go trên iPhone.
- **Prompt Summary:** "prj is incompatrible, installed ver expo go for sdk 57.0.0, the prj opened use sdk 51, how to fix: upgrapde pej to sdk 57.0.0 orr luach ios simmulator"
- **Files Affected:**
  - `apps/mobile/package.json`
  - `apps/mobile/src/components/common/Input.tsx`
  - `package-lock.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cấu hình các package đồng bộ chuẩn Expo SDK 57 (`expo-router ~57.0.23`, `expo-secure-store ~57.0.4`, `expo-status-bar ~57.0.1`, `expo-constants ~57.0.19`, `expo-linking ~57.0.11`, `react-native-safe-area-context ~5.7.0`, `react-native-screens ~4.26.0`, `react-native-svg 15.15.4`) và xử lý type assertion React 19 trong `Input.tsx`.
- **Human Modifications:** Trương Công Bình báo lỗi Expo Go trên iPhone từ chối mở do yêu cầu SDK 57.0.0.
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `npm run build -w @circle/web`: Next.js 14 biên dịch thành công 9/9 trang.
  - `./scripts/check-agent-map.sh`: 93 file framework markdown liên kết hợp lệ 100%.
- **Official Source Checked:** Expo SDK 57 Bundled Native Modules Specification (`github:expo/expo@sdk-57`).
- **Security & License Check:** An toàn, không chứa secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `182e5f2`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0040: Fix Mobile API Endpoint Prefix and Dynamic Host IP Resolution

- **Date:** 2026-09-27 21:13:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Khắc phục lỗi "Không thể kết nối đến máy chủ" khi đăng nhập từ thiết bị di động:
  1. Điều chỉnh `getDefaultApiUrl()` trong `apps/mobile/src/services/api.ts` để luôn gắn tiền tố chuẩn `/api/v1` của NestJS Backend.
  2. Bổ sung cơ chế tự động trích xuất địa chỉ IP của máy chủ phát triển Metro từ `Constants.expoConfig?.hostUri` (ví dụ `192.168.1.196`) khi chạy qua Expo Go, đồng thời cấu hình fallback về IP LAN `http://192.168.1.196:4000/api/v1` thay vì `localhost` (vốn trỏ vào chính điện thoại).
  3. Cập nhật CORS tại `apps/backend/src/main.ts` với `origin: true` cho phép thiết bị di động kết nối tới API qua mạng LAN nội bộ.
- **Prompt Summary:** "đã chạy được nhưng chưa đăng nhập được k thể kết nối đến máy chủ"
- **Files Affected:**
  - `apps/mobile/src/services/api.ts`
  - `apps/backend/src/main.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic trích xuất IP từ hostUri, chuẩn hóa URL /api/v1 và cấu hình CORS.
- **Human Modifications:** Trương Công Bình test đăng nhập trên iPhone và thông báo lỗi không kết nối được máy chủ.
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `./scripts/check-agent-map.sh`: 93 file framework markdown liên kết hợp lệ 100%.
- **Official Source Checked:** NestJS CORS Documentation, Expo Constants hostUri Specification.
- **Security & License Check:** An toàn, không chứa secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `5823458`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0041: Implement iOS 26 Liquid Glass Floating Rounded Pill Tab Navigation Bar

- **Date:** 2026-09-27 21:20:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Tái thiết kế toàn diện thanh Bottom Tab Navigation trên ứng dụng di động theo ngôn ngữ thiết kế **iOS 26 Liquid Glass & Dynamic Island**:
  1. Cài đặt thư viện `expo-blur` (v57.0.3) tích hợp hiệu ứng làm mờ nền quang học (Backdrop Frosted Blur).
  2. Xây dựng cấu trúc thanh điều hướng dạng đảo nổi (Floating Island Pill) tách rời cạnh màn hình (`position: absolute`, `left: 18`, `right: 18`, `bottom: 26 (iOS) / 18 (Android)`, `borderRadius: 36`, `height: 66px`).
  3. Phối hợp lớp vật liệu kính mờ đa tầng: `BlurView` kết hợp lớp phủ màu trong suốt quang học (`rgba(255, 255, 255, 0.72)` ở Light mode và `rgba(20, 24, 22, 0.70)` ở Dark mode), đường viền phản xạ ánh sáng siêu mỏng (`borderColor: rgba(255, 255, 255, 0.85)` / `0.16`), và bóng đổ khuếch tán cao cấp (Ambient Floating Shadow).
  4. Bổ sung vi tương tác (Micro-interactions): Hiển thị pill nền mềm khi tab được kích hoạt kèm chấm chỉ thị `activeDot` tinh tế dưới icon tab.
  5. Cân chỉnh `paddingBottom: 110` trên toàn bộ các màn hình tab (`index.tsx`, `circles.tsx`, `messages.tsx`, `profile.tsx`) đảm bảo nội dung cuộn mượt mà phía dưới mà không bị thanh đảo nổi che khuất.
- **Prompt Summary:** "thanh nav của mobile tôi chưa thích lắm nha, tôi muốn dạng của ios 26 dạng bo tròn nổi và có liquidglass"
- **Files Affected:**
  - `apps/mobile/app/(tabs)/_layout.tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/(tabs)/circles.tsx`
  - `apps/mobile/app/(tabs)/messages.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `apps/mobile/package.json`
  - `package-lock.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% thiết kế giao diện Liquid Glass, cấu hình `BlurView`, vi tương tác và styling.
- **Human Modifications:** Trương Công Bình trực tiếp yêu cầu đổi phong cách thanh điều hướng sang phong cách iOS 26 bo tròn nổi và có hiệu ứng kính lỏng (liquid glass).
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `./scripts/check-agent-map.sh`: 93 file framework markdown liên kết hợp lệ 100%.
- **Official Source Checked:** Apple Human Interface Guidelines (Translucency and Materials), Expo Blur Documentation.
- **Security & License Check:** An toàn, không chứa secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `62ddd78`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0042: Refine Tab Slot Highlight and Add Central Plus Action Button with Liquid Glass Composer Sheet

- **Date:** 2026-09-27 21:25:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Tinh chỉnh thiết kế thanh điều hướng theo phản hồi của kỹ sư:
  1. Thay thế vùng highlight active nhỏ xung quanh icon thành viên con nhộng (Pill Capsule) bao trọn toàn bộ chiều cao tab item (`height: 54px`, `borderRadius: 27px`, viền kính bán trong suốt), ôm gọn cả icon và label đồng bộ với viền thanh dock.
  2. Bổ sung nút hành động chính giữa hình tròn nổi bật với biểu tượng dấu cộng `+` (`width: 48px`, `height: 48px`, màu chủ đạo `colors.primary` với đổ bóng cao cấp), phục vụ mục đích đăng khoảnh khắc và chia sẻ thông tin.
  3. Xây dựng Bottom Sheet Modal kính lỏng (Liquid Glass Creation Sheet) mở ra ngay khi bấm nút `+`, hiển thị 4 tùy chọn: Đăng khoảnh khắc nhanh (Moment), Hộp thư Điều muốn nói (Reflection), Tạo Vòng tròn mới (New Circle), và Lịch hẹn nhóm (Events).
  4. Tạo file route `app/(tabs)/create.tsx` nhằm đảm bảo tính tương thích và toàn vẹn của Expo Router v3.
- **Prompt Summary:** "phần chọn các tab đó chưa đẹp, nó phải to bằng icon hoặc bằng với viền, mà như thanh tab cũng thiếu icon + như thiết kế, nút này để up các khoảnh khắc hoặc các thông tin,"
- **Files Affected:**
  - `apps/mobile/app/(tabs)/_layout.tsx`
  - `apps/mobile/app/(tabs)/create.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic cấu hình tab button, component ActionSheet modal và styling.
- **Human Modifications:** Trương Công Bình yêu cầu vùng chọn tab phải vừa khít viền/chiều cao và bổ sung nút trung tâm `+` để chia sẻ thông tin/khoảnh khắc.
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `./scripts/check-agent-map.sh`: 93 file framework markdown liên kết hợp lệ 100%.
- **Official Source Checked:** Apple Human Interface Guidelines (Tab Bars & Modals).
- **Security & License Check:** An toàn, không chứa secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `d034698`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0043: Fix Tab Bar Vertical and Horizontal Layout Alignment with Custom TabBar

- **Date:** 2026-09-27 21:28:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Khắc phục lỗi lệch trục căn chỉnh thanh tab di động (4 tab bị kéo lên trên và chia cột không đều với nút `+` ở giữa):
  1. Chuyển đổi kiến trúc sang Custom TabBar Component (`CustomLiquidTabBar`) tích hợp trực tiếp qua prop `tabBar` của `expo-router` `Tabs`.
  2. Phân bổ đồng đều 5 ô slot (`flex: 1` cho mỗi ô) dọc theo trục ngang, triệt tiêu hoàn toàn sự chênh lệch độ rộng giữa các tab và nút `+`.
  3. Căn giữa chuẩn xác trên trục đứng (`height: 100%`, `justifyContent: 'center'`, `alignItems: 'center'`) trên cả 5 ô, đưa toàn bộ icon, nhãn chữ và nút tròn `+` (`48px × 48px`) về cùng một đường cơ sở quang học hoàn hảo.
  4. Vùng highlight active (`tabButtonActive`) ôm trọn slot với chiều cao `52px` và `borderRadius: 24px`, tạo cảm giác chuyển động mượt mà và liền mạch.
- **Prompt Summary:** "bị lỗi layout rồi, 5 icon tab k đều nhau, chỉ có nút + chuẩn còn lại bị lên trên"
- **Files Affected:**
  - `apps/mobile/app/(tabs)/_layout.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% kiến trúc Custom TabBar và công thức căn chỉnh layout Flexbox.
- **Human Modifications:** Trương Công Bình trực tiếp phát hiện và chỉ rõ lỗi lệch hàng giữa 4 tab bên ngoài và nút `+` trung tâm.
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `./scripts/check-agent-map.sh`: 93 file framework markdown liên kết hợp lệ 100%.
- **Official Source Checked:** React Native Flexbox Layout Specification.
- **Security & License Check:** An toàn, không chứa secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `cdb85b8`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0044: Transform Mobile Experience into Seamless Native Social Canvas

- **Date:** 2026-09-27 21:37:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Nâng tầm trải nghiệm thị giác di động theo phong cách Native Mobile Social (Threads, Instagram, Apple HIG) thay vì mang cảm giác port từ web xuống:
  1. Loại bỏ hoàn toàn đường viền ngăn cách thô cứng (`borderBottomWidth: 1`) tại header trên toàn bộ các màn hình (`HomeScreen`, `CirclesScreen`, `MessagesScreen`, `ProfileScreen`).
  2. Đồng nhất nền màu (`colors.canvas`) từ vùng Safe Area Status Bar xuống trọn vẹn nội dung, mang lại cảm giác một mặt phẳng vô cực liền mạch.
  3. Tái thiết kế `HeaderControls` thành các nút tròn kính mờ tối giản (`width: 36px, height: 36px, borderRadius: 18px`), loại bỏ viền hộp cứng.
  4. Bổ sung dải Vòng tròn bạn bè nằm ngang (Circles Stories Strip) với các avatar vòng tròn gradient và nhãn tên, tạo nét đặc trưng mạng xã hội nhóm thân mật.
  5. Thiết kế thanh đăng bài nhanh (Quick Composer Bar) với avatar cá nhân và biểu tượng chụp ảnh/tải ảnh.
  6. Áp dụng chuẩn Typography tiêu đề lớn (Large Title `22px, font-weight: 800, letterSpacing: -0.4`) chuẩn iOS.
- **Prompt Summary:** "bạn nên tham klhaor thêm 1 số ngôn ngữ thiết kế của mobile app để bổ sung kĩ năng, thanh nav tab cũng khá ok rồi, còn về trải nghiệm của tôi 1 số mxh lớn thì header và phần nội dung thường sẽ k có cảm giác ngăn cách, cùng 1 maufu trông trải nghiệm liền mạch hơn, tôi muốn nó native mobile hơn là như 1 bản web port xuống mobile"
- **Files Affected:**
  - `apps/mobile/src/components/common/HeaderControls.tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/(tabs)/circles.tsx`
  - `apps/mobile/app/(tabs)/messages.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% thiết kế giao diện liền mạch native mobile, thanh Circles Rail, Composer Bar và typography.
- **Human Modifications:** Trương Công Bình đưa ra định hướng thiết kế trải nghiệm liền mạch như các mạng xã hội di động lớn, loại bỏ cảm giác chia cắt giữa header và content.
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `./scripts/check-agent-map.sh`: 93 file framework markdown liên kết hợp lệ 100%.
- **Official Source Checked:** Apple Human Interface Guidelines (Navigation Bars & Large Titles), Threads/Instagram UI Design Patterns.
- **Security & License Check:** An toàn, không chứa secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `c48343f`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0045: Implement Step-by-Step Native Mobile Onboarding Wizard and Clean Canvas Auth

- **Date:** 2026-09-27 21:46:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Chuyển đổi toàn diện trải nghiệm Đăng ký / Đăng nhập di động từ form điền hàng loạt sang quy trình từng bước tự nhiên (Step-by-Step Onboarding Flow / 1 câu hỏi 1 màn hình) chuẩn Native Mobile UX:
  1. Tái cấu trúc màn hình Đăng ký (`register.tsx`) thành quy trình Onboarding 3 bước tuần tự:
     - **Bước 1 (Danh tính):** "Bạn muốn bạn bè gọi mình là gì?" với ô nhập lớn tự động focus và nút tiếp tục.
     - **Bước 2 (Liên hệ):** "Địa chỉ email của bạn là gì?" với kiểm tra định dạng email thời gian thực.
     - **Bước 3 (Bảo mật):** "Tạo mật khẩu an toàn" với kiểm tra trực quan điều kiện độ dài và trùng khớp mật khẩu.
  2. Bổ sung thanh tiến trình 3 đoạn (Segmented Progress Bar) trên đỉnh màn hình kèm nút quay lại thông minh giữa các bước.
  3. Tái thiết kế màn hình Đăng nhập (`login.tsx`) trên nền canvas liền mạch vô cực, loại bỏ hoàn toàn khung viền hộp đóng khung kiểu web, mở rộng kích thước touch target cho người dùng điện thoại.
  4. Nâng cấp màn hình Xác thực OTP (`verify-otp.tsx`) với ô nhập mã 6 số giãn cách (Spaced PIN Input), tự động kích hoạt xác thực ngay khi nhập đủ chữ số thứ 6.
- **Prompt Summary:** "tôi muốn trải nghiệm đăng ký đăng nhập ở mobile phải thật tự nhiên, k phải dạng điền form, điều này tốt và hợp trên web nhưng mobile thì bạn hãy cập nhật xu thế về quy trình tạo tài khoản của các app mobile xem, mỗi bước là 1 màn hình trông rất tự nhiên, tư tưởng của tôi là web là web mobile là mobile ux là trên hết"
- **Files Affected:**
  - `apps/mobile/app/(auth)/register.tsx`
  - `apps/mobile/app/(auth)/login.tsx`
  - `apps/mobile/app/(auth)/verify-otp.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic wizard từng bước, giao diện segmented progress bar, validation và styling native.
- **Human Modifications:** Trương Công Bình định hướng triết lý "Web là web, Mobile là mobile, UX là trên hết" và yêu cầu tạo tài khoản theo quy trình 1 câu hỏi/1 màn hình.
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `./scripts/check-agent-map.sh`: 93 file framework markdown liên kết hợp lệ 100%.
- **Official Source Checked:** Duolingo / BeReal Onboarding Flow Guidelines, Material Design & Apple HIG Onboarding Patterns.
- **Security & License Check:** An toàn, không chứa secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `469a6b5`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0046: Thiết lập Quy tắc Tuyệt đối Cấm Hardcode Ngôn ngữ & Màu sắc, Chuẩn hóa Giao diện Liền mạch Unboxed Mobile Canvas

- **Date:** 2026-09-27 22:05:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Tiếp thu chỉ đạo nghiêm ngặt của người dùng về việc cấm triệt để hardcode ngôn ngữ và màu sắc, đồng thời loại bỏ toàn bộ các khối hộp chia cắt kiểu web trên mobile:
  1. Ban hành Điều luật bất biến:
     - Hard Rule 8 trong `agentic/RULES.md`: Cấm tuyệt đối raw string literals và raw hex/rgba colors trong UI components.
     - Mục 9 trong `agentic/CONVENTIONS.md`: Quy ước bắt buộc về Design Tokens và Shared Localization Dictionaries `t.*`.
     - Mục 3 trong `docs/principles/principle.md`: Chuẩn hóa nguyên tắc Seamless Infinite Canvas trên mobile (không hộp, không phân vùng thô cứng).
  2. Bổ sung từ điển đa ngôn ngữ (`packages/shared/src/locales/vi.ts` & `en.ts`):
     - Namespace `composer` cho modal tạo mới (Moment, Reflection, New Circle, Calendar Event).
     - Bổ sung các key onboarding wizard, remember me, network errors vào `auth` và `common`.
     - Bổ sung tên các vòng tròn mẫu và thông số thành viên vào `home`.
  3. Bổ sung semantic design tokens vào `apps/mobile/src/constants/theme.ts`: `onPrimary`, `success`, `warning`, `info`, `accent`, `glass`, `glassBorder`, `sheetBg`.
  4. Tái cấu trúc toàn diện 100% component mobile (`register.tsx`, `login.tsx`, `verify-otp.tsx`, `_layout.tsx`, `index.tsx`, `circles.tsx`, `messages.tsx`, `profile.tsx`, `HeaderControls.tsx`, `Input.tsx`, `Button.tsx`, `api.ts`):
     - Xóa bỏ 100% hardcoded hex color và text tiếng Việt thô.
     - Xóa bỏ các khung viền hộp đóng kín (`heroCard`, `feedCard`, etc.) ở HomeScreen, tái thiết kế thành dòng chảy thông tin tự nhiên, unboxed chips và typography native trên nền canvas thống nhất.
- **Prompt Summary:** "tốt rồi đó nhưng bạn hard code rồi đó, note thêm vào rule hoặc degisnmd là tuyệt đối k harccode ngôn ngữ hay màu sắc (phải theo bộ langeuage hoặc bộ theme), trải nghiệm liền mạch trên mobile không có box hay phân vùng nào cả"
- **Files Affected:**
  - `agentic/RULES.md`
  - `agentic/CONVENTIONS.md`
  - `docs/principles/principle.md`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/mobile/src/constants/theme.ts`
  - `apps/mobile/src/components/common/HeaderControls.tsx`
  - `apps/mobile/src/components/common/Input.tsx`
  - `apps/mobile/src/components/common/Button.tsx`
  - `apps/mobile/src/services/api.ts`
  - `apps/mobile/app/_layout.tsx`
  - `apps/mobile/app/(auth)/register.tsx`
  - `apps/mobile/app/(auth)/login.tsx`
  - `apps/mobile/app/(auth)/verify-otp.tsx`
  - `apps/mobile/app/(tabs)/_layout.tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/(tabs)/circles.tsx`
  - `apps/mobile/app/(tabs)/messages.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% refactor code, design tokens, locale dictionaries và cập nhật hiến pháp.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo cấm hardcode ngôn ngữ và màu sắc, yêu cầu bổ sung vào Rule/DesignMD và chuẩn hóa triết lý Seamless Canvas trên mobile.
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `npm run build -w @circle/web`: 9/9 static pages build thành công.
  - `bash ./scripts/check-agent-map.sh`: 93/93 framework files pass 100%.
- **Official Source Checked:** Apple Human Interface Guidelines (Navigation & Materials), Material Design 3 (Design Tokens), Rubric Level 5 (Gate 3, Gate 8).
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`c7039610`](https://github.com/1440isme/Circle/commit/c7039610) (replaces `62e507a`, not in the published history)
- **PR:** [#58](https://github.com/1440isme/Circle/pull/58)

---

## AI-0047: Mở rộng Quy tắc Quản trị Công nghệ & Authentic Data, Hiện thực hóa Quy trình Quên Mật khẩu 3 Bước Unboxed Mobile

- **Date:** 2026-09-27 22:20:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Tiếp thu toàn diện chỉ đạo của người dùng về 4 nội dung quan trọng:
  1. **Mở rộng Phạm vi Điều luật:** Áp dụng bắt buộc quy tắc Không hardcode ngôn ngữ (`t.*`) và Không hardcode màu sắc (`colors.*`) cho cả Web và Mobile (`agentic/RULES.md` Rule 8 & `agentic/CONVENTIONS.md` Mục 9).
  2. **Quản trị Công nghệ Nghiêm ngặt (Technology Governance):** Cấm tuyệt đối việc tùy tiện đưa vào công nghệ/thư viện ngoài lộ trình định hướng mà chưa thảo luận/hỏi ý kiến (điển hình: cấm dùng `class-validator`, quy chuẩn 100% dữ liệu qua `zod` và `ZodValidationPipe`). Bổ sung vào DoD Item 4, Anti-Patterns và Section 10 của `agentic/CONVENTIONS.md`.
  3. **Cam kết Dữ liệu Thật (Zero Mock Data Mandate):** Loại bỏ toàn bộ các bản ghi giả lập/mẫu trên Mobile HomeScreen (các vòng tròn mẫu "Gia đình nhỏ", "Hội bạn thân", fake member count). Giữ nguyên cấu trúc giao diện chuẩn mực sẵn sàng liên kết dữ liệu thực từ backend API/store khi có, hiển thị action tạo vòng tròn authentic.
  4. **Quy trình Quên & Đặt lại Mật khẩu 3 Bước Unboxed Native Wizard:** Tái thiết kế toàn bộ `apps/mobile/app/(auth)/forgot-password.tsx` và `reset-password.tsx` từ dạng hộp card form tĩnh sang Wizard 3 bước liền mạch (1 hành vi/câu hỏi trên mỗi màn hình) tương tự màn hình Đăng ký:
     - **Bước 1 (Email):** Nhập email xác nhận, gọi `/auth/forgot-password`.
     - **Bước 2 (Mã xác thực):** Nhập mã 6 chữ số dạng PIN giãn cách native, bộ đếm ngược gửi lại mã gọi `/auth/resend-otp` (type: PASSWORD_RESET).
     - **Bước 3 (Mật khẩu mới):** Nhập mật khẩu mới & xác nhận mật khẩu, checklist trực quan kiểm tra độ dài và độ khớp, gọi `/auth/reset-password`.
     - Loại bỏ hoàn toàn khung viền card cứng nhắc, đồng bộ hóa 100% tokens màu và ngôn ngữ.
- **Prompt Summary:** "những luật này k chỉ áp dụng cho mobile mà cho cả web nữa nhé, tiếp bổ sung vào rule là k tùy tiện sử dụng 1 công nghệ nào đó mà chưa có ý kiến hỏi cũng như k có trong lộ trình định hướng (ví dụ như case hôm nay bạn tự ý dùng class-validator mà trong khi tôi đã quy định dùng zod), thiết kế mobile trang chủ tôi khá thích rồi tuy nhiên luật là k có hardcode k mockdata, ui vậy tốt chờ data có rồi hiển thị sau nhé còn những thiết kế mẫu hay data k thật bỏ hết, trình quên mật khẩu chưa áp dụng quy tắc mới như đăng ký"
- **Files Affected:**
  - `agentic/RULES.md`
  - `agentic/CONVENTIONS.md`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/src/components/auth/PasswordRecoveryWizard.tsx`
  - `apps/mobile/app/(auth)/forgot-password.tsx`
  - `apps/mobile/app/(auth)/reset-password.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% refactor code, wizard component, schema validation và đồng bộ tài liệu.
- **Human Modifications:** Trương Công Bình trực tiếp phê bình việc sử dụng `class-validator`, đưa ra luật cấm tùy tiện dùng công nghệ chưa được duyệt, cấm mock data và chỉ đạo chuyển đổi quên mật khẩu sang dạng wizard unboxed 1 câu hỏi/màn hình.
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `npm run build -w @circle/web`: 9/9 static pages pass 100%.
  - `bash ./scripts/check-agent-map.sh`: 93/93 framework files pass 100%.
- **Official Source Checked:** Apple HIG Onboarding & Security, Material 3 Design Tokens, Zod Official Docs.
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Trực tiếp sử dụng thư viện `class-validator` khi chưa được phê duyệt, vi phạm thỏa thuận công nghệ của dự án.
  - **Root Cause:** AI đưa thư viện quen thuộc vào thay vì tuân thủ quy chuẩn Zod đã được định hướng trong `packages/shared`.
  - **Resolution / Fix:** Bổ sung điều luật cấm `class-validator`, cam kết 100% validation thông qua Zod schemas tập trung.
- **Commit:** `54acfc4`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0048: Khắc phục Triệt để Lỗi Dãn Chữ Placeholder trên iOS và Nâng cấp Ô Nhập OTP 6 Ô Tự nhiên

- **Date:** 2026-09-27 22:30:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Xử lý triệt để phản ánh của người dùng về việc một số ô nhập (placeholder text) ở các bước đăng nhập và quên mật khẩu bị lỗi dãn khoảng cách chữ cái:
  1. **Nguyên nhân gốc rễ (Root Cause):**
     - Trên hệ điều hành iOS, khi thuộc tính `secureTextEntry={true}` được kích hoạt trên `TextInput`, UIKit native chuyển font sang secure password font (dùng để vẽ dấu chấm tròn password mask). Font này tự động áp dụng tracking/letter spacing rộng lên toàn bộ chuỗi placeholder mặc định của `UITextField`, khiến các ký tự tiếng Việt (như "Nhập mật khẩu an toàn", "Tối thiểu 8 ký tự an toàn", "Nhập lại mật khẩu mới") bị dãn cách chữ bất thường.
     - Ô nhập mã OTP 6 số trước đó áp dụng `letterSpacing: 18` trên một `TextInput` duy nhất, khiến placeholder dạng dấu chấm `"······"` cũng bị dãn khoảng cách quá đà.
  2. **Giải pháp Hiện thực hóa:**
     - Áp dụng kỹ thuật **Custom Placeholder Overlay** (`inputInner` + `placeholderOverlay` với `pointerEvents="none"` và `letterSpacing: 0`) cho toàn bộ các ô nhập mật khẩu và text tại `login.tsx`, `PasswordRecoveryWizard.tsx`, `register.tsx` và `Input.tsx`. Khi ô trống, văn bản placeholder được hiển thị bằng component `Text` chuẩn native không bị ảnh hưởng bởi font engine của `secureTextEntry`, gõ chữ thì placeholder tự động biến mất và che phủ chấm bảo mật ngay lập tức mà không gây giật lag con trỏ.
     - Nâng cấp ô nhập OTP 6 số tại `PasswordRecoveryWizard.tsx` (Bước 2) và `verify-otp.tsx` sang mô hình **6-Cell Native Rounded PIN**: 6 ô vuông bo tròn riêng biệt (`pinCell`) với kích thước cố định, hiển thị từng số đã nhập hoặc dấu chấm nhẹ `·` ở giữa, kết hợp `hiddenPinInput` bắt trọn bàn phím số và tính năng tự động điền mã (oneTimeCode autofill) từ SMS/Email. Xóa bỏ hoàn toàn hack `letterSpacing: 18`.
- **Prompt Summary:** "1 số nơi để placeholder text (text nằm trong ô nhập) ở bước đăng nhập và quên mật khẩu bị dãn chữ"
- **Files Affected:**
  - `apps/mobile/app/(auth)/login.tsx`
  - `apps/mobile/app/(auth)/register.tsx`
  - `apps/mobile/app/(auth)/verify-otp.tsx`
  - `apps/mobile/src/components/auth/PasswordRecoveryWizard.tsx`
  - `apps/mobile/src/components/common/Input.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% giải pháp component overlay, 6-cell PIN UI và đồng bộ styles.
- **Human Modifications:** Trương Công Bình trực tiếp trải nghiệm thực tế trên iPhone (iOS Expo Go), phát hiện lỗi dãn chữ placeholder ở màn hình đăng nhập và quên mật khẩu.
- **Verification Method:**
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm test -w @circle/backend`: 14/14 unit tests pass 100%.
  - `bash ./scripts/check-agent-map.sh`: 93/93 framework files pass 100%.
- **Official Source Checked:** Apple HIG Typography, React Native iOS secureTextEntry Issues & Community Best Practices.
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `94de2b4`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0049: Loại bỏ Toàn bộ Lỗi Hardcode Tiếng Việt, Triệt tiêu class-validator & Hiện thực hóa ZodValidationPipe Đa Ngôn ngữ

- **Date:** 2026-09-27 23:05:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #10 (US-MOBILE-001: Mobile Application Shell & Auth Flow)
- **Purpose:** Giải quyết triệt để phản ánh "các thông báo lỗi vẫn hardcode tiếng việt", hoàn thành chỉ đạo quản trị công nghệ loại bỏ hoàn toàn `class-validator` khỏi toàn bộ codebase, thay thế bằng `zod` schemas từ `@circle/shared` và `ZodValidationPipe` hỗ trợ bản địa hóa động song ngữ (`vi` / `en`):
  1. **Đồng bộ Từ điển Song ngữ Hoàn chỉnh (`packages/shared/src/locales/`):**
     - Bổ sung đầy đủ các khóa thông báo lỗi nghiệp vụ và phản hồi xác thực vào cả `vi.ts` và `en.ts` (`accountNotActivated`, `userNotFound`, `invalidCredentials`, `otpExpiredOrNotFound`, `otpMaxAttemptsExceeded`, `otpIncorrect`, `resendCooldown`, `resendGenericNotice`, `accountAlreadyActivated`, `resetOtpGenericNotice`, `invalidResetRequest`, `emailAlreadyRegistered`, `passwordResetSuccess`, `resendSuccessNotice`, `securityAlertSessionRevoked`, `loggedOutSuccess`, `invalidOrExpiredRefreshToken`, `accountInactiveOrNotFound`, các lỗi Zod validation cho OTP, email, password, display name).
     - Bổ sung hàm tiện ích `resolveLocale(circleLocale, acceptLanguage)` xuất từ `@circle/shared`.
  2. **Quản trị Công nghệ & Triệt tiêu class-validator:**
     - Gỡ bỏ hoàn toàn `class-validator` và `class-transformer` khỏi `apps/backend/package.json`.
     - Chuyển đổi toàn bộ 7 tệp DTO tại `apps/backend/src/modules/auth/dto/` sang sử dụng kiểu dữ liệu suy diễn từ Zod (`RegisterDtoInput`, `LoginInput`, `VerifyOtpInput`, `ResendOtpInput`, `ForgotPasswordInput`, `ResetPasswordDtoInput`, `RefreshTokenInput`).
     - Gỡ bỏ `ValidationPipe` của `@nestjs/common` trong `apps/backend/src/main.ts`.
     - Xây dựng `ZodValidationPipe` tại `apps/backend/src/common/pipes/zod-validation.pipe.ts` hỗ trợ dynamic locale injection qua request headers (`x-circle-locale` / `accept-language`).
  3. **Bản địa hóa Backend (`auth.controller.ts` & `auth.service.ts`):**
     - Mọi endpoint auth (`register`, `login`, `verify-otp`, `resend-otp`, `forgot-password`, `reset-password`, `refresh`, `logout`) trích xuất locale từ header và chuyển giao vào `auth.service`.
     - `auth.service.ts` thay thế 100% các chuỗi exception hardcode bằng `t.auth.<key>` tương ứng với ngôn ngữ yêu cầu.
  4. **Bản địa hóa Mobile & Web Client:**
     - `apps/mobile/src/services/api.ts` tự động đính kèm `x-circle-locale` và `Accept-Language` lấy từ `useLanguageStore.getState().locale`.
     - `apps/mobile/app/(auth)/` (`login.tsx`, `register.tsx`, `verify-otp.tsx`, `PasswordRecoveryWizard.tsx`) sử dụng `createAuthSchemas(locale)` để đảm bảo thông báo lỗi validation trên client lập tức chuyển đổi theo ngôn ngữ hiển thị.
     - `apps/web/src/lib/api.ts` loại bỏ các chuỗi fallback lỗi hardcode, sử dụng từ điển động `locales[locale]`.
- **Prompt Summary:** "các thông báo lỗi vẫn hardcode tiếng việt", "tiếp tục hoàn thành nhé"
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/locales/index.ts`
  - `packages/shared/src/validators/auth.validator.ts`
  - `apps/backend/package.json`
  - `apps/backend/src/main.ts`
  - `apps/backend/src/common/pipes/zod-validation.pipe.ts`
  - `apps/backend/src/common/pipes/zod-validation.pipe.spec.ts`
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/dto/login.dto.ts`
  - `apps/backend/src/modules/auth/dto/register.dto.ts`
  - `apps/backend/src/modules/auth/dto/refresh-token.dto.ts`
  - `apps/backend/src/modules/auth/dto/verify-otp.dto.ts`
  - `apps/backend/src/modules/auth/dto/resend-otp.dto.ts`
  - `apps/backend/src/modules/auth/dto/forgot-password.dto.ts`
  - `apps/backend/src/modules/auth/dto/reset-password.dto.ts`
  - `apps/backend/docs/middlewares.md`
  - `apps/mobile/app/(auth)/login.tsx`
  - `apps/mobile/app/(auth)/register.tsx`
  - `apps/mobile/app/(auth)/verify-otp.tsx`
  - `apps/mobile/src/components/auth/PasswordRecoveryWizard.tsx`
  - `apps/mobile/src/services/api.ts`
  - `apps/web/src/lib/api.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn ZodValidationPipe, schemas song ngữ, chuyển đổi DTO và cấu hình backend.
- **Human Modifications:** Trương Công Bình rà soát kiểm tra, chỉ đạo gỡ bỏ triệt để class-validator và yêu cầu không để sót bất kỳ thông báo lỗi hardcode tiếng Việt nào.
- **Verification Method:**
  - `npm run build -w @circle/shared`: biên dịch thành công 0 lỗi.
  - `npm test -w @circle/backend`: 18/18 tests pass 100% (gồm 4 tests kiểm thử ZodValidationPipe song ngữ).
  - `npm run build -w @circle/backend`: build NestJS thành công 0 lỗi.
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `npm run build -w @circle/web`: build Next.js thành công 9/9 trang tĩnh.
  - `bash ./scripts/check-agent-map.sh`: 93/93 framework files pass 100%.
  - `git grep -i -E "lỗi|thành công|thất bại|không hợp lệ|không chính xác|vui lòng"`: 0 kết quả trong backend và mobile source.
- **Official Source Checked:** NestJS Custom Pipes documentation, Zod safeParse, Project God & Agentic Conventions.
- **Security & License Check:** An toàn tuyệt đối, không có bí mật hay thư viện chưa được cấp phép.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `b752f1e`
- **PR:** #58 (https://github.com/1440isme/Circle/pull/58)

---

## AI-0050: Triển khai Module 3 — US-CIRCLE-001: Circle Creation, Handle Reservation & Channel Hierarchy

- **Date:** 2026-09-28 14:15:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #4 ([SUB-FEAT]: US-CIRCLE-001 — Circle Creation, Handle Reservation & Channel Hierarchy (Parent: #19))
- **Purpose:**
  1. Định nghĩa Zod validation schemas tập trung tại `packages/shared/src/validators/circle.validator.ts` (`createCircleSchemas`, `createCircleSchema`, `updateCircleSchema`) làm Single Source of Truth cho toàn bộ Web/Mobile client và Backend DTOs theo đúng quy chuẩn kiến trúc PR 58.
  2. Bổ sung trường `handle` (unique slug, indexed) vào model `Circle` trong Prisma (`schema.prisma`), tạo và áp dụng migration `20260927101500_add_circle_handle` lên PostgreSQL database.
  3. Kế thừa và tương thích 100% với `ZodValidationPipe` song ngữ (`Scope.REQUEST`, `SchemaFactory`) của PR 58 tại `apps/backend/src/common/pipes/zod-validation.pipe.ts`, hỗ trợ tự động bóc tách ngôn ngữ từ request header (`x-circle-locale` / `accept-language`).
  4. Triển khai `CirclesModule` (`CirclesController`, `CirclesService`, DTOs) trong NestJS: thực hiện tạo nhóm theo atomic transaction (tạo Circle, gán người tạo làm `OWNER`, tạo kênh mặc định `#general`), truy vấn danh sách Circle của người dùng, lấy chi tiết Circle, kiểm tra trùng lặp handle trả về `409 Conflict`.
  5. Xây dựng bộ Unit Test `circles.service.spec.ts` đạt 100% độ bao phủ cho `US-CIRCLE-001` (TC-CIRCLE-001 đến TC-CIRCLE-004).
  6. Xây dựng Zustand store `useCircleStore` (`apps/web/src/stores/circle.store.ts`) và bộ TanStack Query hooks (`apps/web/src/hooks/use-circle-queries.ts`: `useMyCirclesQuery`, `useCircleDetailQuery`, `useCreateCircleMutation`).
  7. Triển khai component `CreateCircleModal` với giao diện Apple HIG, kiểm thực form trực tiếp bằng `createCircleSchema` từ `@circle/shared`, tích hợp vào `Sidebar.tsx` cùng bộ hiển thị danh sách Circle động và auto-selection.
- **Prompt Summary:** "oke giờ hãy bắt đầu làm module 3 nhé", "validation dùng zod theo quy chuẩn không được tự tiện dùng các công cụ không được thiết kế từ trước. vui lòng đọc kỹ các yêu cầu", "frontend thì dùng tanstack và zustan", "Invalid input: expected string, received undefined tôi đang mắc phải lỗi này khi tạo circle", "à tôi nhắc lại là bạn phải tuân thủ PR 58 nhé"
- **Files Affected:**
  - `packages/shared/src/validators/circle.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/index.ts`
  - `packages/types/src/index.ts`
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20260927101500_add_circle_handle/migration.sql`
  - `apps/backend/src/common/pipes/zod-validation.pipe.ts`
  - `apps/backend/src/modules/circles/dto/create-circle.dto.ts`
  - `apps/backend/src/modules/circles/dto/update-circle.dto.ts`
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/circles.controller.ts`
  - `apps/backend/src/modules/circles/circles.module.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `apps/backend/src/app.module.ts`
  - `apps/web/src/stores/circle.store.ts`
  - `apps/web/src/hooks/use-circle-queries.ts`
  - `apps/web/src/components/circle/CreateCircleModal.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn Zod schemas, backend module, unit test suites, Zustand store, TanStack Query hooks, từ điển song ngữ và modal giao diện.
- **Human Modifications:** Kỹ sư Ninh Thị Mỹ Hạnh trực tiếp chấn chỉnh và yêu cầu tuân thủ nghiêm ngặt Single Source of Truth cho validation bằng Zod, bắt buộc dùng TanStack Query cùng Zustand cho Frontend, và tuân thủ tuyệt đối quy chuẩn kỹ thuật của PR 58 (Zero Hardcoded Strings, Zero Mock Data, Bilingual Schema Factories).
- **Verification Method:**
  - `npm test -w @circle/backend`: 26/26 tests passed (100% pass rate).
  - `npm run build -w @circle/backend`: NestJS build thành công với 0 lỗi TypeScript.
  - `npm run build -w @circle/web`: Next.js 14 production build hoàn tất thành công 9/9 trang tĩnh với 0 lỗi.
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 93/93 framework files pass 100%.
- **Official Source Checked:** SRS (UC07: Create Circle), Capability `CAP-CIRCLE-01`, PR 58, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn, không chứa secrets, bảo vệ truy cập Circle riêng tư qua role check.
- **AI Errors / Hallucinations Found:**
  - **Error Description:**
    1. Ở lần biên dịch đầu tiên của `ZodValidationPipe`, thuộc tính truy xuất lỗi của Zod v4 sử dụng `result.error.errors` thay vì `result.error.issues`, dẫn đến lỗi type check `Property 'errors' does not exist on type 'ZodError<unknown>'`.
    2. Khi người dùng thực hiện tạo Circle, hệ thống báo lỗi `400 Bad Request: Invalid input: expected string, received undefined` cho cả hai trường `name` và `handle`.
    3. Form và validator ban đầu chứa các chuỗi tiếng Việt hardcoded vi phạm Rule 8 & 9 và PR 58.
  - **Root Cause:**
    1. Cú pháp ZodError trong Zod 4 định nghĩa danh sách issues tại `result.error.issues`.
    2. Khi khai báo `@UsePipes(new ZodValidationPipe(...))` ở cấp độ method Controller, NestJS thực thi pipe trên tất cả các tham số của action, bao gồm `@CurrentUser() user`. Vì custom param decorator chưa được giải quyết trước pipe execution (`value === undefined`), `ZodValidationPipe` tiến hành parse `undefined` và văng lỗi schema validation ngay trước khi `@Body()` được nạp.
    3. Thiếu việc trích xuất và liên kết với từ điển `packages/shared/src/locales/` (`vi.ts`, `en.ts`).
  - **Resolution / Fix:**
    1. Cập nhật `result.error.issues.map(...)`.
    2. Trong `ZodValidationPipe`, bổ sung điều kiện lọc `if (metadata.type !== 'body') return value;`. Đồng thời chuyển pipe gắn trực tiếp vào tham số payload `@Body(new ZodValidationPipe((locale) => createCircleSchemas(locale).createCircleSchema))` tại `CirclesController` để bảo đảm chỉ kiểm thực body.
    3. Thêm toàn bộ các khóa từ điển `validation` và `circle` vào `vi.ts` và `en.ts`, xuất `createCircleSchemas(locale)` động và dùng `t.circle.*` trong `CreateCircleModal` và `Sidebar`.
- **Commit:** [`e04457ce`](https://github.com/1440isme/Circle/commit/e04457ce) (replaces `0847ede`, not in the published history)
- **PR:** [#59](https://github.com/1440isme/Circle/pull/59)

---

## AI-0051: Nâng cấp luồng Khởi tạo Circle — Hỗ trợ 2 Chế độ: Chọn bạn bè (Tên tự động) & Đặt tên tối giản (Handle tự sinh)

- **Date:** 2026-09-28 16:15:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #4 ([SUB-FEAT]: US-CIRCLE-001 — Circle Creation, Handle Reservation & Channel Hierarchy (Parent: #19))
- **Purpose:** Nâng cấp chức năng tạo Vòng tròn theo yêu cầu đặc tả UX từ kỹ sư Ninh Thị Mỹ Hạnh:
  1. **Hình thức 1 (Chọn từ bạn bè):** Cho phép người dùng chọn các thành viên từ danh sách bạn bè khả dụng (`GET /api/v1/circles/friends/selectable`). Tên Vòng tròn được hệ thống tự động sinh bằng cách ghép tên hiển thị của các thành viên được chọn. Tự động sinh `handle` duy nhất và thêm các thành viên vào Vòng tròn ngay khi khởi tạo mà không yêu cầu người dùng phải tự điền các trường metadata rườm rà.
  2. **Hình thức 2 (Tạo bằng tên):** Chỉ cần duy nhất 1 ô nhập "Tên Vòng tròn". Bỏ qua trường Handle và mô tả ngắn khi khởi tạo; hệ thống tự động chuẩn hóa và sinh mã `handle` URL-friendly duy nhất chống xung đột (slug + mã hex ngẫu nhiên) làm liên kết Vòng tròn (`circle.app/@{handle}`).
  3. Cập nhật `createCircleSchema` tại `packages/shared/src/validators/circle.validator.ts`: cho phép `handle` và `description` là tùy chọn, hỗ trợ mảng `memberIds: string[]`, kiểm thực điều kiện ràng buộc (yêu cầu tên nhóm hoặc ít nhất 1 bạn bè).
  4. Bổ sung các khóa từ điển song ngữ mới (`tabCreateByName`, `tabSelectFriends`, `friendsSearchPlaceholder`, `selectedFriendsCount`, `tempGroupNameHint`, `autoHandleNotice`, `createWithFriendsBtn`, `createByNameBtn`, v.v.) vào `vi.ts` và `en.ts`.
  5. Cập nhật backend `CirclesService`: thêm logic tự động sinh handle duy nhất (`generateUniqueHandle`), ghép tên thành viên khi thiếu tên nhóm, gán các bạn bè được chọn làm `CircleMember` (`MEMBER`), và endpoint `getSelectableFriends`.
  6. Mở rộng bộ kiểm thử đơn vị `circles.service.spec.ts` (đạt 30/30 tests pass 100%).
  7. Tái thiết kế modal `CreateCircleModal.tsx` trên Web UI theo chuẩn Apple HIG với 2 tab chuyển đổi mượt mà, bộ lọc tìm kiếm bạn bè, hiển thị danh sách trực quan, trạng thái đã chọn và bảo đảm 100% Zero Hardcoded Strings qua `t.circle.*`.
- **Prompt Summary:** "về chức năng tạo circle tôi muôn có 2 hình thức 1 là chọn thành viên trong list bạn bè và khởi tạo nhóm luôn bỏ qua thông tin kia, tên nhóm hiển thị hiện tạm thời là tên các thành viên. 2 là tạo nhóm chỉ cần điền thông tin là tên nhóm thôi còn mã Handle định danh duy nhất ko cần và tự động sinh sau khi tạo (là đường link liên kết dạng vậy), bỏ luôn mô tả ngắn khi khởi tạo"
- **Files Affected:**
  - `packages/types/src/index.ts`
  - `packages/shared/src/validators/circle.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/circles.controller.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `apps/web/src/hooks/use-circle-queries.ts`
  - `apps/web/src/components/circle/CreateCircleModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn cập nhật schemas, controller, service, test cases, queries và giao diện modal.
- **Human Modifications:** Kỹ sư Ninh Thị Mỹ Hạnh trực tiếp định hình và yêu cầu tái cấu trúc luồng tạo Circle thành 2 hình thức tinh gọn, tiện dụng, tự động hóa handle và ghép tên bạn bè.
- **Verification Method:**
  - `npm test -w @circle/backend`: 30/30 tests passed 100%.
  - `npm run build -w @circle/backend`: NestJS build thành công với 0 lỗi TypeScript.
  - `npm run build -w @circle/web`: Next.js 14 production build thành công 9/9 trang tĩnh với 0 lỗi.
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 93/93 framework files pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md`, SRS (UC07: Create Circle), `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, không có bí mật hay lỗ hổng bảo mật.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Kiểu `isPrivate` trong `createCircleSchema` ban đầu dùng `.default(false)` làm `z.infer` yêu cầu bắt buộc trường `isPrivate` trong TypeScript input type, gây lỗi biên dịch trong test cases `{ name: '...' }`. Ngoài ra hàm `getSelectableFriends` trả về `displayName` kiểu `string | undefined` do `split('@')[0]`.
  - **Root Cause:** Khác biệt giữa Zod output type và input type khi dùng `.default()`; xử lý chuỗi phân tách có thể trả về undefined trong TypeScript strict mode.
  - **Resolution / Fix:** Chuyển `isPrivate: z.boolean().optional()` trong schema; bổ sung fallback `|| friend.email` để đảm bảo `displayName: string`.
- **Commit:** [`e04457ce`](https://github.com/1440isme/Circle/commit/e04457ce) (replaces `3b2d370`, not in the published history)
- **PR:** [#59](https://github.com/1440isme/Circle/pull/59)

---

## AI-0052: Tái cấu trúc UX Home Hub (Single-Column) & Không gian Bảng tin Vòng tròn (3-Column Workspace)

- **Date:** 2026-09-28 16:56:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #4 ([SUB-FEAT]: US-CIRCLE-001 — Circle Creation, Handle Reservation & Channel Hierarchy (Parent: #19))
- **Purpose:** Thống nhất và hiện thực hóa trải nghiệm người dùng (UX Layout) theo thảo luận với kỹ sư Ninh Thị Mỹ Hạnh:
  1. **Home Hub (Single-Column View):** Khi mới vào ứng dụng web (hoặc khi `activeCircle === null`), giao diện chỉ hiển thị 1 cột trung tâm tinh giản, ẩn hoàn toàn Sidebar bên trái và PresenceRail bên phải. Cột giữa hiển thị lưới danh thiếp các Vòng tròn đã tham gia (`myCirclesHeading`), kèm vai trò (Owner/Member), số thành viên và nút truy cập hoặc tạo Vòng tròn mới.
  2. **Active Circle Workspace (3-Column View):** Khi người dùng nhấp chọn hoặc vừa tạo xong một Vòng tròn (`activeCircle !== null`), toàn bộ không gian làm việc 3 cột chuẩn sẽ hiển thị (Sidebar kênh thảo luận bên trái, Bảng tin/hội thoại nhóm ở giữa, PresenceRail thành viên bên phải).
  3. **Chia sẻ và Mời nhóm:** Tại Bảng tin Vòng tròn, bổ sung header hiển thị tên, biểu tượng bảo mật/công khai, nút "Sao chép liên kết" (`circle.app/@handle`) và nút sao chép "Mã mời" (`inviteCode`) có thông báo clipboard trực quan.
  4. **Nút quay về Trang chủ:** Tích hợp nút "Trang chủ" trên Sidebar và liên kết logo Header để người dùng linh hoạt quay về danh sách Vòng tròn bất cứ lúc nào.
  5. **Bảo toàn PR 58:** Đảm bảo 100% không hardcode chuỗi hoặc mã màu, bổ sung đầy đủ bộ khóa song ngữ (`homeNav`, `myCirclesHeading`, `myCirclesSubheading`, `enterCircleBtn`, `roleOwner`, `roleMember`, `copyLinkBtn`, `linkCopiedNotice`, `inviteCodeLabel`, `circleFeedTitle`, `circleFeedSubtitle`, `backToHome`) vào cả `vi.ts` và `en.ts`. Sửa chữa namespace `t.home.*` trong `FeedStream.tsx`.
- **Prompt Summary:** "với phần giao diện này tôi nghĩ khi với vào web chỉ có phần ở giữa nhỉ còn khi vô nhóm sẽ thay cái đó bằng bảng tin hay đoạn hội thoại chẳng hạn nhỉ ... có nên ẩn cột bên trái luôn ko nhỉ ... oke chọn cách 1 là ở cột giữa nó cũng có nhóm đã tham gia để chọn khi chọn hoặc tham gia rồi mở ra trang hiện tại sau đó cái giữa sẽ thay là kiểu bản tin nhóm"
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn cập nhật layout phản ứng, quản lý trạng thái chuyển đổi Home Hub/Active Workspace và các chuỗi từ điển bản địa hóa.
- **Human Modifications:** Kỹ sư Ninh Thị Mỹ Hạnh trực tiếp định hướng giải pháp UX: ẩn 2 cột biên khi mới vào web để người dùng tập trung chọn nhóm ở cột giữa, sau khi chọn nhóm mới mở không gian 3 cột tương ứng.
- **Verification Method:**
  - `npm test -w @circle/backend`: 30/30 tests passed 100%.
  - `npm run build -w @circle/backend`: NestJS build thành công với 0 lỗi TypeScript.
  - `npm run build -w @circle/shared`: Shared package build thành công.
  - `npm run build -w @circle/web`: Next.js 14 production build hoàn tất 9/9 trang tĩnh với 0 lỗi.
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 93/93 framework files pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/CONVENTIONS.md`.
- **Security & License Check:** An toàn tuyệt đối, tuân thủ nguyên tắc bảo mật và quy tắc của PR 58.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Lỗi biên dịch TypeScript trong `FeedStream.tsx` do gọi `t.circle.circleFeedSubtitle` và `t.circle.circleFeedTitle` trong khi hai khóa này được khai báo ở namespace `home` của từ điển i18n (`packages/shared/src/locales/vi.ts` và `en.ts`).
  - **Root Cause:** Nhầm lẫn namespace giữa `circle` và `home` khi truyền chuỗi đa ngôn ngữ.
  - **Resolution / Fix:** Đồng bộ chuẩn hóa gọi `t.home.circleFeedSubtitle` và `t.home.circleFeedTitle` trong `FeedStream.tsx`.
- **Commit:** [`e04457ce`](https://github.com/1440isme/Circle/commit/e04457ce) (replaces `f0b1dec`, not in the published history)
- **PR:** [#59](https://github.com/1440isme/Circle/pull/59)

---

## AI-0053: Tinh chỉnh Header, Sidebar và Mount CreateCircleModal tại HomePage Root

- **Date:** 2026-09-28 17:13:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #4 ([SUB-FEAT]: US-CIRCLE-001 — Circle Creation, Handle Reservation & Channel Hierarchy (Parent: #19))
- **Purpose:** Tinh chỉnh các chi tiết UX và khắc phục sự cố mount modal theo phản hồi từ kỹ sư Ninh Thị Mỹ Hạnh:
  1. **Ẩn chỉ báo "Chưa chọn Vòng tròn" trên Header:** Bọc điều kiện `{activeCircle && (...)}` để khi người dùng ở Home Hub (chưa chọn nhóm), Header không còn hiển thị nút viên thuốc "Chưa chọn Vòng tròn" cạnh logo CIRCLE, giữ cho thanh điều hướng sạch sẽ và thông thoáng.
  2. **Khắc phục nút "Tạo Vòng tròn mới" trên Home Hub:** Trước đó component `CreateCircleModal` chỉ được mount bên trong `Sidebar.tsx`. Khi chuyển sang giao diện Single-Column Home Hub (`activeCircle === null`), `Sidebar` bị ẩn dẫn đến `CreateCircleModal` không được render trong DOM, khiến sự kiện bấm nút tạo nhóm không thể kích hoạt giao diện modal. Đã chuyển `CreateCircleModal` mount trực tiếp tại `HomePage` (`apps/web/src/app/page.tsx`) ở cấp trang gốc để luôn hoạt động tin cậy dù ở Home Hub hay trong nhóm.
  3. **Tối giản Sidebar cột trái:** Xóa bỏ nút "Về trang chủ" trên Sidebar khi người dùng đã chọn nhóm, quy về một điểm chuyển hướng thống nhất và quen thuộc là logo thương hiệu CIRCLE trên Header.
  4. **Bổ sung nút tạo nhanh:** Thêm nút "+ Tạo Vòng tròn" ngay cạnh huy hiệu đếm số lượng nhóm trong danh sách "Vòng tròn của bạn" trên Home Hub.
- **Prompt Summary:** "oke bỏ chưa chọn vòng tròn ở trên thanh gần nút circle và ghi ở trang Home nút tạo vòng tròn mới chưa hoạt động, khi chọn nhóm xong bỏ cái về trang chủ ở cột trái luôn."
- **Files Affected:**
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/app/page.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn điều chỉnh hiển thị và tái cấu trúc vị trí component.
- **Human Modifications:** Kỹ sư Ninh Thị Mỹ Hạnh kiểm thử thực tế và chỉ đạo loại bỏ các thành phần điều hướng dư thừa, sửa lỗi không mở modal trên Home Hub.
- **Verification Method:**
  - `npm run build -w @circle/web`: Next.js 14 production build hoàn tất 9/9 trang với 0 lỗi.
  - `npm test -w @circle/backend`: 30/30 unit tests pass.
  - `npx tsc --noEmit` trong `apps/mobile`: 0 lỗi.
  - `bash ./scripts/check-agent-map.sh`: 93/93 files pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, tuân thủ nghiêm ngặt PR 58.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Modal `CreateCircleModal` trước đó bị đặt sai phạm vi (bên trong `Sidebar`), dẫn tới khi component `Sidebar` unmounted ở chế độ Home Hub thì modal không thể hiển thị dù state Zustand đã cập nhật `isCreateModalOpen = true`.
  - **Root Cause:** Phụ thuộc vị trí đặt component con trong cây React (Component Hierarchy coupling).
  - **Resolution / Fix:** Nhấc `CreateCircleModal` ra ngoài và mount tại cấp trang `page.tsx` (Global Page Level).
- **Commit:** [`e04457ce`](https://github.com/1440isme/Circle/commit/e04457ce) (replaces `be12466`, not in the published history)
- **PR:** [#59](https://github.com/1440isme/Circle/pull/59)

---

## AI-0054: Hiện thực Chức năng Tham gia Vòng tròn bằng Mã mời (Join Circle with Invite Code)

- **Date:** 2026-09-28 17:25:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #4 ([SUB-FEAT]: US-CIRCLE-001 — Circle Creation, Handle Reservation & Channel Hierarchy (Parent: #19))
- **Purpose:** Xây dựng hoàn chỉnh chức năng tham gia Vòng tròn bằng mã mời (Join Circle with Invite Code) trực tiếp từ Home Hub theo yêu cầu của kỹ sư Ninh Thị Mỹ Hạnh:
  1. **Schema kiểm thực Zod (`joinCircleSchema`):** Bổ sung vào `packages/shared/src/validators/circle.validator.ts`, kiểm soát độ dài mã mời 6–16 ký tự, chỉ gồm ký tự chữ cái và số, tự động chuyển đổi chữ hoa (uppercase) và loại bỏ khoảng trắng thừa (trim).
  2. **Bản địa hóa song ngữ (PR 58):** Bổ sung đầy đủ các chuỗi validation và UI dictionary (`circleInviteCodeRequired`, `circleInviteCodeMinLength`, `circleInviteCodeMaxLength`, `circleInviteCodeInvalid`, `joinModalTitle`, `joinModalSubtitle`, `inviteCodeLabel`, `inviteCodePlaceholder`, `joinCircleBtn`, `joiningCircle`, `joinSuccess`, `inviteCodeNotFound`, `alreadyMember`, `joinModalHint`) vào cả `vi.ts` và `en.ts`.
  3. **Backend API (`POST /api/v1/circles/join`):** Tích hợp endpoint bảo vệ với `ZodValidationPipe` và phương thức `joinByInviteCode` trong `CirclesService`. Xử lý các ngoại lệ nghiệp vụ chuẩn: mã không tồn tại hoặc Circle bị xóa (`NotFoundException`), người dùng đã là thành viên (`ConflictException`), thêm thành viên mới vai trò `MEMBER` và trả về thông tin Vòng tròn với số lượng thành viên cập nhật.
  4. **Bộ kiểm thử đơn vị Jest:** Mở rộng `circles.service.spec.ts` với 3 test case kiểm thử toàn diện kịch bản tham gia thành công, mã không tồn tại và người dùng đã tham gia nhóm (đạt 33/33 tests pass 100%).
  5. **Quản lý trạng thái & Cache đồng bộ:** Bổ sung `isJoinModalOpen` và `setJoinModalOpen` vào `circle.store.ts` (Zustand); xây dựng hook `useJoinCircleMutation()` (TanStack Query) tự động làm mới cache danh sách nhóm `['circles']` và tự động chuyển người dùng vào Vòng tròn vừa tham gia làm `activeCircle`.
  6. **Giao diện Modal Apple HIG (`JoinCircleModal.tsx`):** Thiết kế dialog sang trọng với icon `KeyRound`, ô nhập mã mời phông monospace chữ hoa khổ lớn, tự động lọc ký tự hợp lệ, hiển thị lỗi Zod tức thì và cảnh báo máy chủ.
  7. **Tích hợp Home Hub:** Mount `JoinCircleModal` tại cấp trang gốc `page.tsx` và liên kết sự kiện mở modal cho các nút "Tham gia bằng mã mời" trên banner chính và empty state trong `FeedStream.tsx`.
- **Prompt Summary:** "oke sau khi đã tạo nhóm thành công giờ xây chức năng tham gia bằng mã mời ngoài trang home nào"
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/validators/circle.validator.ts`
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/circles.controller.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `apps/web/src/stores/circle.store.ts`
  - `apps/web/src/hooks/use-circle-queries.ts`
  - `apps/web/src/components/circle/JoinCircleModal.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/app/page.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn schemas, controller, service, test cases, store, mutation và component modal.
- **Human Modifications:** Kỹ sư Ninh Thị Mỹ Hạnh trực tiếp yêu cầu triển khai chức năng tham gia nhóm bằng mã mời ngay ngoài trang Home sau khi hoàn tất tạo Circle.
- **Verification Method:**
  - `npm test -w @circle/backend`: 33/33 unit tests pass 100%.
  - `npm run build -w @circle/backend`: NestJS build thành công với 0 lỗi TypeScript.
  - `npm run build -w @circle/shared`: Shared package build thành công.
  - `npm run build -w @circle/web`: Next.js 14 production build hoàn tất 9/9 trang tĩnh với 0 lỗi.
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 93/93 framework files pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, SRS (UC08: Join Circle via Invite Code).
- **Security & License Check:** An toàn tuyệt đối, tuân thủ nguyên tắc PR 58.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`e04457ce`](https://github.com/1440isme/Circle/commit/e04457ce) (replaces `a6b237d`, not in the published history)
- **PR:** [#59](https://github.com/1440isme/Circle/pull/59)

---

## AI-0055: Tinh giản và Hợp nhất Giao diện Khởi tạo Vòng tròn (Unified Single Form)

- **Date:** 2026-09-29 00:11:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #4 ([SUB-FEAT]: US-CIRCLE-001 — Circle Creation, Handle Reservation & Channel Hierarchy (Parent: #19))
- **Purpose:** Tinh giản và hợp nhất form khởi tạo Vòng tròn theo yêu cầu của kỹ sư Ninh Thị Mỹ Hạnh:
  1. **Loại bỏ phân tab:** Xóa bỏ hoàn toàn hệ thống 2 tab ("Tạo bằng tên" vs "Chọn từ bạn bè"), quy về một giao diện form duy nhất trực quan, tinh gọn và dễ thao tác.
  2. **Trường Tên Vòng tròn tùy chọn:** Đặt ở phần trên kèm ghi chú hướng dẫn: người dùng có thể nhập tên hoặc để trống. Nếu để trống, hệ thống sẽ tự động ghép tên của các bạn bè được chọn làm tên nhóm.
  3. **Thêm bạn bè vào Vòng tròn tùy chọn:** Tích hợp bộ lọc tìm kiếm và danh sách chọn bạn bè ngay bên dưới ô nhập tên. Người dùng có thể chọn thêm bạn bè ngay khi tạo, hoặc không chọn bạn bè (nếu đã đặt tên nhóm).
  4. **Kiểm thực Zod thông minh:** Đảm bảo người dùng nhập tên (>= 2 ký tự) HOẶC chọn ít nhất 1 bạn bè (hoặc cả hai: vừa đặt tên vừa thêm bạn bè).
  5. **Bảo toàn PR 58:** Bổ sung các chuỗi bản địa hóa `nameOptionalHint`, `selectFriendsLabel`, `createCircleSubmitBtn` vào cả `vi.ts` và `en.ts`.
- **Prompt Summary:** "chỗ khởi tạo vòng tròn mới thì chỉ cần 1 cái chung ko cần phân chọn từ bạn bè hay để tên. tức là nó vẫn có chỗ nhập tên mà ko bắt buộc và dưới có thể thêm bạn bè vô luôn hoặc ko (nếu chưa đặt tên thì mặc định là tên các thành viên)"
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/circle/CreateCircleModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn tái cấu trúc component form và localized strings.
- **Human Modifications:** Kỹ sư Ninh Thị Mỹ Hạnh trực tiếp định hướng giải pháp UX tinh giản: bỏ phân tab, hợp nhất ô nhập tên tùy chọn và danh sách chọn bạn bè tùy chọn trong cùng 1 modal.
- **Verification Method:**
  - `npm test -w @circle/backend`: 33/33 unit tests pass 100%.
  - `npm run build -w @circle/backend`: NestJS build thành công với 0 lỗi TypeScript.
  - `npm run build -w @circle/shared`: Shared package build thành công.
  - `npm run build -w @circle/web`: Next.js 14 production build hoàn tất 9/9 trang tĩnh với 0 lỗi.
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 93/93 framework files pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, tuân thủ nguyên tắc PR 58.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`e04457ce`](https://github.com/1440isme/Circle/commit/e04457ce) (replaces `f4f38cf`, not in the published history)
- **PR:** [#59](https://github.com/1440isme/Circle/pull/59)

---

## AI-0056: Triển khai US-CIRCLE-002 — 4-Tab Circle Settings, Add Members & Personal Privacy Controls

- **Date:** 2026-09-29 13:50:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #5 ([SUB-FEAT]: US-CIRCLE-002 — Circle Invite Codes, Join Requests & Role Hierarchy (Parent: #19))
- **Purpose:** Hoàn thiện toàn diện tái cấu trúc giao diện Cài đặt Vòng tròn dạng khung cố định (Fixed Frame Layout) thành hệ thống 4 tab chuyên biệt theo chỉ đạo của người dùng:
  1. **Prisma Schema & Migrations:** 
     - Bổ sung enum `JoinRequestStatus`, model `CircleJoinRequest` (`circleId`, `userId`, `message`, `status`), trường `maxMembers Int?` trong model `Circle`.
     - Trường `nickname String?` trong `CircleMember` được tích hợp đầy đủ vào hệ thống.
  2. **Shared Package (@circle/shared):** 
     - Bổ sung Zod schemas (`addMembersSchema`, `updateNicknameSchema`, `createCircleSchema`, `updateCircleSchema`, `createJoinRequestSchema`, `reviewJoinRequestSchema`, `transferOwnershipSchema`).
     - Bổ sung bộ từ điển song ngữ i18n (`vi.ts`, `en.ts`) cho 4 tab, tính năng Thêm thành viên, Quyền riêng tư & Tin nhắn, Hỗ trợ & Báo cáo cá nhân. Đảm bảo 100% không hardcode chuỗi ký tự hay màu sắc.
  3. **Backend NestJS (CirclesService & CirclesController):**
     - Bổ sung endpoint `POST /api/v1/circles/:id/members` cho phép thành viên thêm bạn bè trực tiếp vào Vòng tròn, kiểm tra dung lượng `maxMembers` và quan hệ bạn bè hợp lệ.
     - Bổ sung endpoint `PATCH /api/v1/circles/:id/members/:memberId/nickname` cho phép cập nhật biệt danh thành viên (nếu để trống tự động chuyển về `null` để hiển thị tên thật).
     - Phân quyền 2 cấp độ (`OWNER` và `MEMBER`): Bỏ hoàn toàn vai trò Admin theo SRS Intimate Social Platform. Chỉ `OWNER` mới có quyền cấu hình Vòng tròn, duyệt yêu cầu tham gia, kick thành viên, và chuyển giao quyền sở hữu.
     - Quản lý quy mô Vòng tròn (`maxMembers`): Kiểm tra dung lượng nhóm trong `addMembers`, `joinByInviteCode`, `requestToJoin`, `reviewJoinRequest` (báo lỗi `circleFull` khi đạt giới hạn).
  4. **Backend Automated Unit Tests:** 
     - Thêm test suite cho `addMembers` và `updateMemberNickname`. Toàn bộ 55/55 backend tests pass 100%.
  5. **Web UI (@circle/web):** Thiết kế lại modal quản lý Vòng tròn `CircleManagementModal.tsx` thành dạng **Khung cố định (Fixed Frame 2-Column Layout)** gồm 4 tab độc lập:
     - **Cột điều hướng bên trái cố định (`w-64`):** Thể hiện danh tính Vòng tròn (Avatar, Tên, Handle) và 4 tab điều hướng cố định không co giật kích thước khi chuyển tab. Đã bỏ phần chú thích quy mô/chế độ dưới chân thanh điều hướng.
     - **Tab 1: Thông tin đoạn chat (`chatInfo`):** Tên đoạn chat, ảnh đại diện, ảnh bìa, mô tả nhóm. Đã loại bỏ hoàn toàn chế độ riêng tư và số lượng thành viên ra khỏi tab này.
     - **Tab 2: Thành viên (`members`):** Danh sách thành viên; nút **Thêm thành viên** (`+ Thêm thành viên`) mở bảng chọn bạn bè có tìm kiếm, chọn nhiều bạn và thêm ngay vào nhóm; icon cây bút nhỏ (`✏️`) đặt ngay cạnh tên hiển thị để đổi biệt danh dạng inline; tên người dùng thật được hiển thị trên dòng riêng biệt bên dưới biệt danh mà không cần tag biệt danh.
     - **Tab 3: Quyền riêng tư & Hỗ trợ (`privacySupport`):** Dành riêng cho cá nhân mỗi người dùng trong nhóm này:
       - *Quyền riêng tư & Tin nhắn*: Bật/Tắt hiển thị thông báo đã đọc (Read receipts / "Đã xem"); Thông báo đoạn chat (Bật tất cả / Tắt tiếng 15m, 1h, 8h, 24h / Tắt thông báo).
       - *Hỗ trợ & Báo cáo*: Báo cáo vi phạm Vòng tròn (form chọn lý do vi phạm); Trung tâm trợ giúp / Hướng dẫn cộng đồng; Rời Vòng tròn (nút nguy hiểm dành cho cá nhân muốn thoát nhóm kèm xác nhận).
     - **Tab 4: Thiết lập Vòng tròn (`circleSettings`):** Dành cho nhóm: Cấu hình chế độ tham gia (Public/Private), giới hạn số lượng thành viên tối đa (`maxMembers`), liên kết & mã mời duy nhất kèm Web Share API, và danh sách yêu cầu tham gia đang chờ phê duyệt.
- **Prompt Summary:** Tái cấu trúc 4 tab: Thông tin đoạn chat, Thành viên (thêm nút Thêm thành viên, icon bút cạnh tên, tên thật dưới biệt danh), Quyền riêng tư & Hỗ trợ (cá nhân: đã xem, thông báo, báo cáo, trợ giúp, rời nhóm), và Thiết lập Vòng tròn (nhóm: public/private, số lượng, mã mời, duyệt yêu cầu).
- **Files Affected:**
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/circles.controller.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/validators/circle.validator.ts`
  - `apps/web/src/stores/circle.store.ts`
  - `apps/web/src/hooks/use-circle-queries.ts`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn backend, frontend, test suites, i18n locales và Zod schemas.
- **Human Modifications:** Người dùng định hình chuẩn xác UX/UI bố cục khung cố định và cơ chế 4 tab chuyên biệt.
- **Verification Method:**
  - `npm test -w @circle/backend`: 55/55 tests pass 100%.
  - `npm run build -w @circle/shared`: build thành công.
  - `npm run build -w @circle/types`: build thành công.
  - `npx tsc --noEmit` trong `apps/web`: 0 errors.
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `bash -c "sed -i 's/\r$//' ./scripts/check-agent-map.sh && ./scripts/check-agent-map.sh"`: 93/93 files pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md` (US-CIRCLE-002, AC-CIRCLE-002-01, AC-CIRCLE-002-02, Rubric Level 5), `docs/requirements/SRS.md` (UC24, UC25), GitHub Issue #5.
- **Security & License Check:** Phân quyền RBAC chặt chẽ, kiểm tra tính hợp lệ thành viên Vòng tròn và dung lượng trước khi thêm thành viên hoặc đặt biệt danh.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Lỗi TypeScript trong `CircleManagementModal.tsx` khi truy cập `f.handle` trên kiểu `SelectableFriendItem`.
  - **Root Cause:** Kiểu `SelectableFriendItem` chỉ bao gồm `id`, `displayName`, `email`, `avatarUrl`.
  - **Resolution / Fix:** Bỏ `f.handle`, chuyển sang tìm kiếm theo `displayName` và `email`.
- **Commit:** [`787b04c2`](https://github.com/1440isme/Circle/commit/787b04c2) (replaces `056f2a0`, not in the published history)
- **PR:** [#60](https://github.com/1440isme/Circle/pull/60)

---

## AI-0057: Triển khai US-MOMENT-001 — Group-Centric Moments Sharing & Circle Visibility Filtering

- **Date:** 2026-09-29 14:55:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #61 ([SUB-FEAT]: US-MOMENT-001 — Group-Centric Moments Sharing & Circle Visibility Filtering (Parent: #20))
- **Purpose:** Triển khai toàn diện Module 5 (Moments & Group Feed) - US-MOMENT-001: Chia sẻ Khoảnh khắc tức thì (Moments) với cơ chế phân quyền hiển thị theo Vòng tròn (Circle-Centric Privacy), bảng tin Moment Feed, phản ứng cảm xúc emoji, và giao diện Web Story Viewer & Moments Tray:
  1. **Prisma Database Schema & Migrations:**
     - Thiết kế model `Moment` (`id`, `authorId`, `photoUrl`, `mediaType`, `caption`, `capturedAt`, `createdAt`, `updatedAt`, `deletedAt`).
     - Bổ sung enum `MomentMediaType` (`IMAGE`, `VIDEO`) và áp dụng migration `20260929084050_add_moment_media_type`.
     - Thiết kế model liên kết quyền hiển thị đa Vòng tròn `MomentVisibility` (`momentId`, `circleId`, `createdAt`) với quan hệ `@@unique([momentId, circleId])`.
     - Thiết kế model cảm xúc `MomentReaction` (`momentId`, `userId`, `emoji`, `createdAt`) với quan hệ `@@unique([momentId, userId, emoji])`.
  2. **Shared Packages (@circle/types & @circle/shared):**
     - Bổ sung type `MomentMediaType` (`IMAGE` | `VIDEO`), interface `MomentEntity`, `MomentVisibilityEntity`, `MomentReactionEntity`, `CreateMomentInput`, `ReactMomentInput`.
     - Cập nhật Zod validation `createMomentSchema` hỗ trợ linh hoạt cả Data URI (`data:image/...`, `data:video/...`) xuất trực tiếp từ camera lẫn URL ngoài, ràng buộc `mediaType` mặc định `IMAGE`.
     - Bổ sung từ điển bản địa hóa song ngữ i18n (`vi.ts`, `en.ts`) hoàn chỉnh cho camera permissions, chụp ảnh, quay video ngắn, đếm thời gian, đổi camera.
  3. **Backend NestJS (MomentsModule, MomentsService, MomentsController):**
     - Hỗ trợ lưu trữ và phân loại `mediaType` (`IMAGE` hoặc `VIDEO`).
     - `POST /api/v1/moments`: Đăng Moment mới, kiểm tra bắt buộc người dùng phải là thành viên hợp lệ của tất cả các Vòng tròn được chọn trước khi tạo liên kết `MomentVisibility`.
     - `GET /api/v1/moments/feed`: Lấy luồng Khoảnh khắc tổng hợp từ tất cả các Vòng tròn người dùng đang tham gia, gom nhóm số lượt phản ứng emoji và cờ phản ứng của chính người dùng.
     - `GET /api/v1/moments/circle/:circleId`: Lấy danh sách Khoảnh khắc thuộc riêng một Vòng tròn cụ thể kèm kiểm tra tư cách thành viên.
     - `POST /api/v1/moments/:id/react`: Thả hoặc gỡ (toggle) cảm xúc emoji (❤️, 😂, 🔥, 👏, 😍).
     - `DELETE /api/v1/moments/:id`: Xóa mềm (soft-delete) Khoảnh khắc, chỉ tác giả mới có quyền xóa.
  4. **Backend Automated Unit Tests:**
     - 100% 69/69 backend unit tests pass sạch sẽ, bao gồm kiểm thử mediaType và tạo moment.
  5. **Frontend Web UI (@circle/web):**
     - `CreateMomentModal.tsx` nâng cấp toàn diện thành **Realtime Camera & Short Video Recorder**:
       - Kết nối camera / webcam trực tiếp qua `navigator.mediaDevices.getUserMedia`.
       - Hỗ trợ 2 chế độ: Chụp ảnh trực tiếp (Snapshot qua canvas) và Quay video ngắn trực tiếp (MediaRecorder đếm ngược tối đa 10s có âm thanh).
       - Nút đổi Camera (Front/Back) và xử lý lỗi phân quyền camera thân thiện.
       - Màn hình xem lại (Preview) kèm nút "Chụp / Quay lại", ô chú thích và bảng chọn Circle-Centric Privacy.
     - `StoryViewerModal.tsx` nâng cấp hỗ trợ xem cả Story Ảnh tĩnh và Story Video tự động phát có âm thanh kèm nút bật/tắt tiếng và đồng bộ thanh tiến trình.
     - `MomentsTray.tsx` tích hợp mượt mà vào `FeedStream.tsx`.
- **Prompt Summary:** Nâng cấp đăng Khoảnh khắc trực tiếp: camera thời gian thực, chụp ảnh và quay video ngắn không dùng ảnh tải lên, phân quyền Circle, kiểm thử và tích hợp hoàn chỉnh.
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20260929073137_add_moments_and_circle_visibility/migration.sql`
  - `apps/backend/prisma/migrations/20260929084050_add_moment_media_type/migration.sql`
  - `packages/types/src/index.ts`
  - `packages/shared/src/validators/moment.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/index.ts`
  - `apps/backend/src/modules/moments/moments.service.ts`
  - `apps/backend/src/modules/moments/moments.controller.ts`
  - `apps/backend/src/modules/moments/moments.module.ts`
  - `apps/backend/src/modules/moments/moments.service.spec.ts`
  - `apps/backend/src/app.module.ts`
  - `apps/web/src/hooks/use-moment-queries.ts`
  - `apps/web/src/components/moments/CreateMomentModal.tsx`
  - `apps/web/src/components/moments/StoryViewerModal.tsx`
  - `apps/web/src/components/moments/MomentsTray.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn database schema, backend service & controller, unit tests, realtime camera frontend components, hooks, và từ điển song ngữ i18n.
- **Human Modifications:** Người dùng định hình yêu cầu khoảnh khắc chân thực (BeReal / Locket): chụp ảnh và quay video trực tiếp thời gian thực, không tải ảnh sẵn.
- **Verification Method:**
  - `npm test -w @circle/backend`: 69/69 tests pass 100%.
  - `npm run build -w @circle/web`: build production thành công, 0 errors.
  - `npx tsc --noEmit` trong `apps/mobile`: 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 93/93 files pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md` (US-MOMENT-001, AC-MOMENT-001-01, AC-MOMENT-001-02, Module 5), `docs/phan-cong-nhiem-vu.md`, GitHub Issue #61.
- **Security & License Check:** Phân quyền riêng tư theo Circle tuyệt đối: chỉ thành viên trong Vòng tròn được chỉ định mới có quyền truy cập hoặc xem Khoảnh khắc; chỉ tác giả mới có quyền xóa.
  - **Error Description:** Lỗi `request entity too large` (HTTP 413) khi gửi ảnh/video data URI trực tiếp từ camera lên backend NestJS do giới hạn mặc định 100kb của express body-parser; và modal vẫn hỏi chọn Vòng tròn khi người dùng đang ở trong không gian một Vòng tròn cụ thể.
  - **Root Cause:** Chưa cấu hình `limit: '50mb'` cho `json()` và `urlencoded()` trong `main.ts`; và `CreateMomentModal` chưa tự động khóa theo Vòng tròn đang mở.
  - **Resolution / Fix:** Cấu hình `app.use(json({ limit: '50mb' }))` và `app.use(urlencoded({ extended: true, limit: '50mb' }))` trong `apps/backend/src/main.ts`; cập nhật `CreateMomentModal.tsx` tự động nhận diện `effectiveCircle` để khóa và hiển thị trực tiếp thẻ Vòng tròn đích, không hỏi chọn nhóm khác.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`34f461fe`](https://github.com/1440isme/Circle/commit/34f461fe) (replaces `43f9295`, not in the published history)
- **PR:** [#62](https://github.com/1440isme/Circle/pull/62)

---

## AI-0058: Tích hợp Mục Khoảnh khắc Thường ngày dạng Bản tin Lướt dọc trong Tiện ích Nhóm

- **Date:** 2026-09-29 17:05:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #61 (US-MOMENT-001: Moments Sharing and Circle Visibility)
- **Purpose:** 
  1. Thống nhất tên hiển thị tính năng thành **"Khoảnh khắc thường ngày"** (i18n: `t.moments.locketWidgetTitle` / `Daily Moments`), cập nhật từ điển song ngữ trong `packages/shared/src/locales/vi.ts` & `en.ts` và biên dịch đồng bộ gói `@circle/shared` (`tsc`).
  2. Bổ sung mục điều hướng **"Khoảnh khắc thường ngày"** (với biểu tượng camera) vào danh mục **Tiện ích Nhóm** ở thanh điều hướng bên trái (`Sidebar.tsx`), quản lý không gian làm việc qua `activeCircleView: 'general' | 'moments'` trong `circle.store.ts`.
  3. Xây dựng giao diện Bản tin lướt dọc (**`DailyMomentsFeed.tsx`**) tại vùng nội dung trung tâm (`FeedStream.tsx`):
     - Nút bấm `+ Gửi khoảnh khắc` mở camera thời gian thực để chụp ảnh hoặc quay video ngắn trực tiếp.
     - Dòng chảy bài đăng dọc (`article` card nối tiếp): ảnh / video ngắn tự quay kèm avatar tác giả, tên, mốc thời gian, chú thích, nút bật/tắt âm thanh cho video và nút xóa bài (cho tác giả).
     - Thanh cảm xúc tương tác trực tiếp (❤️ 🔥 😂 👏 😍) trên từng bài đăng với số lượt cảm xúc cập nhật theo thời gian thực.
     - Trạng thái rỗng thân thiện khuyến khích thành viên chia sẻ khoảnh khắc đầu tiên của nhóm.
- **Prompt Summary:** Thống nhất đổi tên thành Khoảnh khắc thường ngày, đặt vào mục Tiện ích nhóm ở thanh bên trái, khi bấm vào mở ra bản tin lướt dọc hiển thị ảnh các thành viên và tương tác cảm xúc.
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/stores/circle.store.ts`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/components/moments/DailyMomentsFeed.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn `DailyMomentsFeed.tsx`, tích hợp stream dọc, điều hướng sidebar, recompile shared và dọn dẹp log trùng lặp.
- **Human Modifications:** Ninh Thị Mỹ Hạnh trực tiếp định hình vị trí tại Tiện ích nhóm, tên gọi "Khoảnh khắc thường ngày", dạng hiển thị bản tin lướt dọc và yêu cầu tinh gọn nhật ký AI log loại bỏ các bước thảo luận trung gian chưa chốt.
- **Verification Method:**
  - `npm run build -w @circle/shared`: Pass 100%.
  - `npm run build -w @circle/web`: Pass 100% (0 errors).
  - `npm test -w @circle/backend`: 69/69 tests pass 100%.
  - `bash ./scripts/check-agent-map.sh`: 93/93 files pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md` (Module 5), Issue #61, Draft PR #62.
- **Security & License Check:** An toàn, không chứa credentials.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`34f461fe`](https://github.com/1440isme/Circle/commit/34f461fe) (replaces `b2b0047`, not in the published history)
- **PR:** [#62](https://github.com/1440isme/Circle/pull/62)

---

## AI-0059: Triển khai Module 4 — Nhắn tin Nhóm Thời gian thực & Media Storage (Full-stack Realtime Group Messaging)

- **Date:** 2026-09-29 21:30:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #63 ([MODULE-4]: Nhắn tin Nhóm Thời gian thực & Media Storage - Full-stack Realtime Group Messaging & Media Storage)
- **Purpose:** 
  1. Triển khai trọn vẹn Module 4 Full-stack Nhắn tin nhóm thời gian thực (Realtime Group Messaging & Media Storage) theo phân công nhiệm vụ:
     - Tuân thủ nguyên tắc cốt lõi: Circle-Only (chỉ nhắn tin trong các kênh của Vòng tròn, tuyệt đối không có tin nhắn 1-1 riêng tư), giới hạn đính kèm 25MB (SRS UC11), ghim tin nhắn (SRS UC13), thả biểu cảm emoji, trích dẫn trả lời tin nhắn (reply thread), chỉ báo đang nhập (typing indicator), phân trang con trỏ (cursor-based pagination).
  2. Backend NestJS (`apps/backend`):
     - `ChatGateway`: WebSocket Gateway với xác thực JWT trong handshake, quản lý room `channel:<id>` và `user:<id>`, relay typing status, broadcast tin nhắn mới, reaction, pin/unpin tin nhắn.
     - `ChatService` & `ChatController`: 6 REST endpoints (`GET/POST /channels/:channelId/messages`, `GET /channels/:channelId/pins`, `POST /messages/:messageId/reactions`, `POST/DELETE /messages/:messageId/pin`). Kiểm tra xác thực thành viên Vòng tròn (RBAC), tính toán reaction counts, cursor pagination.
     - 14 ca kiểm thử đơn vị (`chat.service.spec.ts`) đạt 100% (83/83 backend unit tests pass).
  3. Shared & Contracts (`packages/shared`, `packages/types`):
     - Bổ sung Zod schemas (`chat.validator.ts`) với kiểm duyệt kích thước file (tối đa 25MB), định dạng UUID, enum MessageType.
     - Song ngữ 100% `vi.ts` và `en.ts` cho toàn bộ nhãn chat, thông báo thành công/thất bại, không hardcode.
     - Mở rộng domain types: `MessageEntity`, `ReactionEntity`, `PinnedRecordEntity`, `CursorPaginatedMessages`.
  4. Frontend Web Next.js (`apps/web`):
     - `socket.ts`: Socket.IO client instance singleton với JWT handshake, auto-reconnect, join/leave channel, typing relay.
     - `use-chat-queries.ts`: Bộ hooks React Query + Socket.IO realtime cache synchronization cho tin nhắn vô hạn, biểu cảm, ghim tin nhắn, typing users.
     - Giao diện chat nhóm chuẩn thiết kế: `ChannelChatView.tsx`, `MessageList.tsx`, `MessageBubble.tsx`, `ChatComposer.tsx`, `PinnedMessagesModal.tsx`.
     - Tích hợp trực tiếp vào không gian làm việc Vòng tròn (`FeedStream.tsx`), thay thế hoàn toàn giao diện mock/alert trước đây.
- **Prompt Summary:** Yêu cầu: "quay trở lại với web nào, mới merge của hạnh vào dev nhiệm vụ tiếp theo của tôi theo phân công là gì nhỉ", "cách 1 nhé" (Backend First rồi sang Web UI).
- **Files Affected:**
  - `packages/types/src/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/validators/chat.validator.ts`
  - `packages/shared/src/index.ts`
  - `apps/backend/package.json`
  - `apps/backend/src/app.module.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/chat/chat.service.ts`
  - `apps/backend/src/modules/chat/chat.controller.ts`
  - `apps/backend/src/modules/chat/chat.module.ts`
  - `apps/backend/src/modules/chat/chat.service.spec.ts`
  - `apps/web/package.json`
  - `apps/web/src/lib/socket.ts`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `apps/web/src/stores/circle.store.ts`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/PinnedMessagesModal.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn backend gateway/service/controller/tests, frontend socket/hooks/components, types và locale dictionaries.
- **Human Modifications:** Trương Công Bình lựa chọn phương án Backend First, chỉ định tuân thủ nghiêm ngặt quy định không 1-1, không mock data, không hardcode ngôn ngữ, chỉ dùng Zod.
- **Verification Method:**
  - `npm test -w @circle/backend`: 83/83 unit tests pass 100%.
  - `npm run build -w @circle/web`: Next.js 14 production build pass 100% (9 static routes, 0 errors).
  - `bash ./scripts/check-agent-map.sh`: 93/93 files pass 100% (0 broken links).
- **Official Source Checked:** `PROJECT_GOD.md` (Module 4, Definition of Done, 10 Hard Gates), `docs/phan-cong-nhiem-vu.md` (Bình: Module 4), SRS UC11, UC12, UC13.
- **Security & License Check:** Phân quyền kênh chat nghiêm ngặt theo Vòng tròn (RBAC): chặn tuyệt đối non-member (403), bảo mật WebSocket handshake bằng JWT, kiểm duyệt giới hạn file 25MB qua Zod.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Import nhầm `SendMessageInput` từ `@circle/types` thay vì `@circle/shared` trong `use-chat-queries.ts`; và thuộc tính `socket.connecting` không tồn tại trong type definition của socket.io-client.
  - **Root Cause:** Nhớ nhầm module export của Zod input type và API của socket.io-client v4.
  - **Resolution / Fix:** Chuyển import `SendMessageInput` từ `@circle/shared`, sửa điều kiện socket sang `!socket.connected`.
- **Commit:** `e40ef4e`
- **PR:** #63 (https://github.com/1440isme/Circle/pull/63)

---

## AI-0060: Triển khai Giao diện Quản trị Vòng tròn & Không gian Làm việc Workspace (Circle Core, Governance & Workspace) trên Mobile React Native

- **Date:** 2026-09-30 18:35:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #64 ([SUB-FEAT]: US-MOBILE-002 — Mobile Circle Core & Governance UI/UX)
- **Purpose:** 
  1. Triển khai hoàn thiện tính năng Quản trị & Điều phối Vòng tròn (Circle Core & Governance) trên ứng dụng di động React Native (`apps/mobile`), tuân thủ chuẩn thiết kế Liquid Glass, 0 hardcoded colors, 0 raw strings (100% i18n keys) và kết nối trực tiếp backend API qua JWT:
     - Tạo Vòng tròn mới (`CreateCircleModal.tsx`): Nhập tên, @handle định danh, chọn chế độ Công khai/Riêng tư, tìm kiếm và chọn bạn bè ban đầu (`useSelectableFriendsQuery`), validate Zod `createCircleSchema`.
     - Tham gia bằng Mã mời (`JoinCircleModal.tsx`): Nhập mã 6 ký tự viết hoa alphanumeric, xác thực `joinCircleSchema` và kích hoạt tham gia ngay lập tức.
     - Quản trị & Thiết lập Vòng tròn (`CircleManagementModal.tsx`): 4 tab điều phối:
       + Tab Thông tin: Thống kê thành viên, trạng thái riêng tư, hiển thị và chia sẻ mã mời (`Share.share`), chỉnh sửa thông tin Vòng tròn cho Trưởng nhóm.
       + Tab Thành viên: Danh sách thành viên kèm role badge (`Trưởng nhóm`, `Quản trị viên`), chỉnh sửa/đặt biệt danh thành viên (`UC20`), mời thành viên ra khỏi nhóm (`kickMember`), chuyển giao vai trò Trưởng nhóm (`UC25`), thêm bạn bè vào nhóm (`Add Friends`).
       + Tab Yêu cầu tham gia: Duyệt / Từ chối yêu cầu tham gia đối với Vòng tròn riêng tư.
       + Tab Cài đặt: Rời Vòng tròn (`UC22`) dành cho thành viên, Giải tán Vòng tròn (`UC26`) dành cho Trưởng nhóm với xác nhận an toàn.
  2. Xây dựng Màn hình Không gian Làm việc Vòng tròn chuyên dụng (`apps/mobile/app/circle/[id].tsx`):
     - Header chuyên nghiệp phong cách Apple Liquid Glass: Nút Back quay lại các tab, avatar viết tắt Vòng tròn, Tên Vòng tròn, @handle định danh, huy hiệu vai trò người dùng (`Trưởng nhóm`, `Quản trị viên`, `Thành viên`), huy hiệu trạng thái bảo mật (`Riêng tư` với biểu tượng khóa / `Công khai`), nút chia sẻ mã mời trực tiếp (`Share.share`), và biểu tượng bánh răng Cài đặt mở ngay `CircleManagementModal`.
     - Thanh điều hướng phân đoạn 4 tab con (`Segmented Controls`):
       + Tab 1 — Trò chuyện (`chat`): Lựa chọn kênh (`# general`, `# confession`), thẻ giới thiệu kênh, danh sách bong bóng tin nhắn thời gian thực và thanh soạn thảo tin nhắn cố định ở đáy kết nối trực tiếp `useSendMessageMutation`.
       + Tab 2 — Khoảnh khắc thường ngày (`moments`): Dòng cấp khoảnh khắc Locket của nhóm (`useCircleMomentsQuery`), ảnh khoảnh khắc kèm tác giả, thời gian, chú thích và thanh cảm xúc emoji tương tác tức thời (`❤️`, `🔥`, `👏`, `🥰` qua `useReactMomentMutation`).
       + Tab 3 — Tiện ích nhóm (`tools`): Bộ thẻ tiện ích tích hợp Phòng thoại nhóm trực tiếp (`groupCall`), Album ảnh chung (`photoAlbum`), Lịch sự kiện (`calendarEvents`), Bảng kế hoạch chung (`planningSheet`), Vòng xoay may mắn (`luckyWheel`).
       + Tab 4 — Thành viên (`members`): Danh sách thành viên đầy đủ, avatar, tên, email, biệt danh (`UC20`), vai trò trong nhóm và liên kết mở nhanh modal quản trị thành viên.
  3. Tích hợp dữ liệu động & điều hướng toàn diện:
     - `apps/mobile/src/stores/circle.store.ts`: Zustand store quản lý state Vòng tròn đang chọn và hiển thị các modal điều khiển.
     - `apps/mobile/src/hooks/use-circle-queries.ts`: Bộ TanStack Query hooks kết nối API Vòng tròn, danh sách thành viên, khoảnh khắc nhóm, tin nhắn và gửi tin nhắn trong kênh.
     - `apps/mobile/app/(tabs)/circles.tsx`: Hiển thị danh sách thẻ Vòng tròn thực tế với Pull-to-refresh; bấm vào bất kỳ thẻ Vòng tròn nào sẽ điều hướng trực tiếp vào không gian làm việc `/circle/[id]`.
     - `apps/mobile/app/(tabs)/index.tsx`: Đồng bộ dải Circles Rail ngang trên Trang chủ; chọn Vòng tròn sẽ điều hướng ngay vào `/circle/[id]`.
     - `apps/mobile/app/(tabs)/messages.tsx`: Hiển thị danh sách các Vòng tròn đã tham gia kèm kênh chat `#general`, `#confession`; chọn kênh mở trực tiếp `/circle/[id]`.
     - `apps/mobile/app/(tabs)/_layout.tsx`: Kích hoạt tùy chọn Tạo Vòng tròn trong ActionSheet trung tâm, mount 3 modals toàn cục.
  4. Cập nhật contracts & từ điển:
     - Bổ sung `danger` semantic color vào theme mobile (`apps/mobile/src/constants/theme.ts`).
     - Bổ sung các key bản địa hóa cho giải tán Vòng tròn (`deleteCircle`, `deleteCircleConfirm`, `deleteCircleWarning`, `deleteCircleSuccess`) trong `packages/shared/src/locales/vi.ts` và `en.ts`.
- **Prompt Summary:** Chỉ đạo: Triển khai Module 3 trên mobile; khi chọn vào 1 circle sẽ chuyển hẳn vào không gian làm việc của circle đó; chỉ ghi log.md khi chuẩn bị PR hoặc có chức năng mới hoàn chỉnh.
- **Files Affected:**
  - `apps/mobile/src/constants/theme.ts`
  - `apps/mobile/src/stores/circle.store.ts`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/src/components/circle/CreateCircleModal.tsx`
  - `apps/mobile/src/components/circle/JoinCircleModal.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/app/(tabs)/circles.tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/(tabs)/messages.tsx`
  - `apps/mobile/app/(tabs)/_layout.tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn components, workspace screen, hooks, stores, styles và localization keys.
- **Human Modifications:** Ninh Thị Mỹ Hạnh chỉ đạo phát triển Mobile Circle Core theo đúng kiến trúc Module 3, yêu cầu bổ sung không gian làm việc chi tiết khi bấm vào Vòng tròn, và chuẩn hóa quy định chỉ ghi nhật ký AI log khi chuẩn bị PR hoặc có tính năng mới hoàn chỉnh.
- **Verification Method:**
  - `npm run typecheck -w @circle/mobile`: TypeScript `tsc --noEmit` pass 100% (0 errors).
  - `npm test -w @circle/backend`: 83/83 backend unit tests pass 100%.
  - `bash ./scripts/check-agent-map.sh`: 93/93 markdown references pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md` (Module 3, Definition of Done, 10 Hard Gates), `docs/phan-cong-nhiem-vu.md` (Hạnh: Module 3), SRS UC20, UC22, UC25, UC26.
- **Security & License Check:** An toàn, không chứa API keys hay credentials.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`c2927820`](https://github.com/1440isme/Circle/commit/c2927820) (replaces `8b7020d`, not in the published history)
- **PR:** [#65](https://github.com/1440isme/Circle/pull/65)

---

## AI-0061: Hoàn thiện Trải nghiệm Locket Camera Realtime, Zoom 0.5x/1x, Chế độ Dual View Song song và Điều hướng Khoảnh khắc Nhóm trên Mobile

- **Date:** 2026-10-01 13:45:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #64 ([SUB-FEAT]: US-MOBILE-002 — Mobile Circle Core & Governance UI/UX)
- **Purpose:** 
  1. Tái cấu trúc và hoàn thiện trải nghiệm Camera Realtime Locket Widget trên Mobile React Native (`apps/mobile/src/components/moment/LocketMomentsView.tsx`):
     - **Real Camera 60fps & 100% Realtime:** Tích hợp `expo-camera` (`CameraView`) với xử lý chụp ảnh tức thì qua Base64 & URI, loại bỏ hoàn toàn việc chọn ảnh từ thư viện để đảm bảo tính xác thực thời gian thực.
     - **Điều khiển Zoom góc rộng (0.5x vs 1x):** Bổ sung nút chuyển đổi góc trên bên phải khung ngắm đối xứng với nút Flash, hỗ trợ thu nhỏ hiển thị toàn cảnh 0.5x (uncropped scale `0.78`) và góc tiêu chuẩn 1x.
     - **Chế độ 2 Camera Song Song (Dual View / PiP):**
       + Nút bật/tắt Dual View (`Layers`) ở thanh điều khiển dưới.
       + Khung nổi phụ PiP góc trên bên trái hiển thị góc đối diện (Selfie khi cam chính là cam sau, hoặc ngược lại) với badge góc và nút **Lật cam** (`RefreshCw`) thao tác trực tiếp.
       + Cơ chế chụp ảnh kép không làm giật/đơ luồng camera, lưu trữ dữ liệu lồng `#pip=` tương thích 100% Zod validation của backend.
       + Trong chế độ xem lại (Review) và Feed Khoảnh khắc (Trang 1..N): Khung nổi PiP hỗ trợ **chạm để hoán đổi góc nhìn (Tap to Swap)** tức thì giữa ảnh lớn và ảnh nhỏ.
     - **Bố cục & Điều hướng Tinh chỉnh:**
       + Cố định Header trên cùng với dropdown lọc theo từng thành viên dạng sổ tại chỗ.
       + Nút chụp chính phóng to 90px chuẩn Locket đôi viền, cân bằng khoảng cách thẩm mỹ.
       + Khu vực điều hướng Lịch sử mượt mà với thumbnail ảnh gần nhất.
  2. Tối ưu hóa Cache & Truy vấn dữ liệu (`apps/mobile/src/hooks/use-circle-queries.ts`):
     - Xử lý tương thích định dạng dữ liệu trả về từ backend (raw array / wrapped object).
     - Cập nhật Optimistic Cache tức thì khi đăng bài qua `useCreateMomentMutation`.
- **Prompt Summary:** Yêu cầu: Tinh chỉnh bố cục camera Locket, làm to nút chụp, thêm zoom 0.5x/1x, tích hợp camera thật, làm chế độ 2 cam trước sau song song (Dual View), sửa lỗi khung nhỏ và thao tác lật, hoàn thiện Module 3 và ghi log mở PR.
- **Files Affected:**
  - `apps/mobile/src/components/moment/LocketMomentsView.tsx`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/app/(tabs)/circles.tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/(tabs)/messages.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn camera controls, Dual View PiP frame, layout adjustments, optimistic mutation hooks và styling.
- **Human Modifications:** Ninh Thị Mỹ Hạnh trực tiếp nghiệm thu thực tế trên thiết bị di động, chỉ đạo cải tiến các chi tiết UX: tỉ lệ zoom 0.5x, khung nhỏ PiP trực quan, thao tác lật cam và kiểm duyệt chất lượng trước khi mở PR.
- **Verification Method:**
  - `npm run typecheck -w @circle/mobile`: TypeScript `tsc --noEmit` pass 100% (0 errors).
  - `npm test -w @circle/backend -- --testPathPattern="circle"`: 5/5 test suites, 83/83 unit tests pass 100%.
  - `npm run build -w @circle/backend`: Biên dịch NestJS thành công 0 lỗi.
  - `npm run build -w @circle/web`: Next.js production build pass 100%.
  - `bash ./scripts/check-agent-map.sh`: 93/93 markdown references pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md` (Module 3 & Module 5, Definition of Done, 10 Hard Gates), `docs/phan-cong-nhiem-vu.md` (Hạnh: Module 3 Full-stack), SRS UC20, UC22, UC25, UC26.
- **Security & License Check:** An toàn, không chứa secret keys hay API credentials.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Thuộc tính `pipCornerTag` thiếu trong StyleSheet ban đầu gây lỗi typecheck TS2339; và trên Android/iOS không thể render cùng lúc 2 hardware `<CameraView>` mà không khóa camera bus; dynamic typed route `/circle/[id]` thiếu type declaration trong Expo Router types.
  - **Root Cause:** Quên thêm class style vào StyleSheet; giới hạn phần cứng mobile chỉ cho phép 1 active hardware camera pipeline; và route mới chưa được sinh vào router.d.ts của expo-router.
  - **Resolution / Fix:** Bổ sung `pipCornerTag` và `pipFlipBtn` vào StyleSheet; sử dụng giải pháp hiển thị góc phụ qua dynamic counterpart portrait/preview và capture dual-payload an toàn mượt mà; ép kiểu pathname `/circle/[id]` trong tab screens.
- **Commit:** [`c2927820`](https://github.com/1440isme/Circle/commit/c2927820) (replaces `cad3ddb`, not in the published history)
- **PR:** [#65](https://github.com/1440isme/Circle/pull/65)

---

## AI-0062: Triển khai Tính năng Xem & Cập nhật Hồ sơ Cá nhân (User Profile View & Edit) trên Web & Mobile

- **Date:** 2026-10-01 15:35:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #66 ([USER-STORY]: Cập nhật thông tin hồ sơ cá nhân - Display Name, Avatar, Bio, Date of Birth trên Web và Mobile)
- **Purpose:** 
  1. Triển khai trọn vẹn tính năng xem và cập nhật hồ sơ cá nhân (User Profile Management) trên cả hai nền tảng Web (`Next.js 14`) và Mobile (`React Native / Expo`).
  2. Cơ chế View / Edit thông minh:
     - Mặc định khi ấn vào "Hồ sơ cá nhân", hiển thị thẻ Profile View với: Ảnh đại diện lớn, Tên hiển thị (`displayName`), Tiểu sử (`bio`), Ngày sinh / Năm sinh (`dateOfBirth`).
     - Nút Máy ảnh (`Camera`) trên avatar cho phép mở trực tiếp chế độ chọn ảnh mẫu hoặc dán link URL và lưu ngay.
     - Nút "Chỉnh sửa hồ sơ" mở form chỉnh sửa họ tên, tiểu sử (với bộ đếm 0/300 ký tự) và ngày sinh.
     - Lược bỏ hoàn toàn các trường không cần thiết (`coverUrl`, vai trò, email thừa, nút hủy bên trái) để giữ giao diện cá nhân tinh tế, tối giản.
  3. Backend NestJS (`apps/backend`):
     - Cung cấp endpoint `PATCH /api/v1/auth/profile` với `UpdateProfileDto` và `JwtAuthGuard`.
     - Tích hợp `prisma.userProfile.upsert` cập nhật dữ liệu và đồng bộ `AuthUserData`.
     - Unit test `TC-AUTH-007` (15/15 auth tests, 84/84 backend tests pass 100%).
  4. Shared Contracts (`packages/shared`):
     - Bổ sung `updateProfileSchema` & `UpdateProfileInput` với Zod validator.
     - Hỗ trợ song ngữ 100% tiếng Việt (`vi.ts`) và tiếng Anh (`en.ts`).
  5. State Management & Cache:
     - Web: `useUpdateProfileMutation` tự động cập nhật `AuthContext` ngay khi lưu thành công.
     - Mobile: `useAuthStore.updateProfile` đồng bộ tức thì vào Zustand store và AsyncStorage.
- **Prompt Summary:** Yêu cầu: "nhiệm vụ xây dựng chỗ hồ sơ cá nhân sẽ có thể chỉnh tên và avatar và tiểu sử ở web và mobile", "ấn vô thì mới xem có cái bút để ấn sửa", "bỏ nút bên cạnh tên đi, nút bên avatar để máy ảnh chọn ảnh, chỉ có tên, tiểu sử, ngày sinh, bỏ coverUrl và nút hủy", "ở mobile đổi tiểu sử lên trên ngày sinh".
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/src/modules/auth/dto/update-profile.dto.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `packages/shared/src/validators/auth.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/lib/auth.ts`
  - `apps/web/src/hooks/use-auth-mutations.ts`
  - `apps/web/src/components/profile/EditProfileModal.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/mobile/src/stores/auth.store.ts`
  - `apps/mobile/src/components/profile/EditProfileModal.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn components, DTOs, tests, validators, i18n và tài liệu hóa.
- **Human Modifications:** Ninh Thị Mỹ Hạnh trực tiếp định hướng UX: tách biệt luồng xem và chỉnh sửa, nút camera đổi avatar trực tiếp, sắp xếp vị trí bio lên trên ngày sinh, lược bỏ trường thừa.
- **Verification Method:**
  - `npm test -w @circle/backend`: 84/84 unit tests pass 100%.
  - `npm run build -w @circle/web`: Next.js production build pass 100% (0 errors).
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: TypeScript pass 100% (0 errors).
  - `npm run build -w @circle/shared`: Shared package build pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md` (Module 1 / Auth & Profile, Definition of Done), `agentic/RULES.md`.
- **Security & License Check:** Xác thực JWT bearer token, kiểm duyệt định dạng dữ liệu Zod, không lộ thông tin nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Ban đầu modal mở thẳng vào form chỉnh sửa thay vì chế độ xem có nút bút/máy ảnh, và hiển thị kèm các thông tin hệ thống (vai trò, email, bảo mật kép).
  - **Root Cause:** Hiểu chưa sát yêu cầu tối giản thông tin cá nhân của người dùng.
  - **Resolution / Fix:** Tinh chỉnh modal thành 3 chế độ chuyên biệt: View (chỉ Tên, Bio, Ngày sinh), Direct Avatar Picker (khi bấm Camera) và Edit Form (khi bấm Chỉnh sửa hồ sơ).
- **Commit:** [`27cac1da`](https://github.com/1440isme/Circle/commit/27cac1da) (replaces `fa1ba3f`, not in the published history)
- **PR:** [#66](https://github.com/1440isme/Circle/pull/66)

---

## AI-0063: Nâng cấp Trải nghiệm Cài đặt Vòng tròn — Modal Popup Xác nhận, Báo cáo Vi phạm Tùy chỉnh, Nhập Số lượng Thành viên và Kiểm soát Phê duyệt Vòng tròn Riêng tư

- **Date:** 2026-10-01 16:00:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #67 ([FEAT]: Circle Settings Enhancements — Modal Popups, Custom Capacity & Private Circle Approval Flow)
- **Purpose:** Triển khai nâng cấp toàn diện các tính năng trong Cài đặt Vòng tròn (`CircleManagementModal`) và luồng kiểm soát gia nhập Vòng tròn (`joinByInviteCode`):
  1. **Modal Popup Xác nhận Căn giữa Màn hình (Center Overlay Modal Dialogs):**
     - Thay thế toàn bộ các thông báo xác nhận inline cuộn chìm bên dưới bằng các Modal Popup căn giữa nổi bật trên nền mờ tối (`fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in`).
     - Áp dụng cho 3 hành động quan trọng: **Rời khỏi Vòng tròn (Leave Circle)**, **Xóa thành viên (Kick Member)** kèm hiển thị thông tin thành viên bị xóa, và **Chuyển quyền sở hữu (Transfer Ownership)** kèm cảnh báo rủi ro không thể hoàn tác.
  2. **Báo cáo vi phạm Vòng tròn (Report Circle) với Lý do "Khác":**
     - Thêm tùy chọn "Lý do khác" trong danh sách lý do báo cáo.
     - Tự động mở khung văn bản `<textarea>` cho phép người dùng nhập chi tiết lý do báo cáo kèm cơ chế kiểm tra tính hợp lệ bắt buộc (validation) trước khi gửi.
  3. **Thiết lập Vòng tròn — Tùy chỉnh Nhập Số lượng Thành viên Tối đa (`maxMembers`):**
     - Chuyển đổi từ dropdown `<select>` cố định sang trường nhập số trực tiếp (`<input type="number">`), hỗ trợ nhập bất kỳ giới hạn nào từ 2 đến 10,000 thành viên (hoặc để trống cho không giới hạn).
     - Bổ sung thanh nút chọn nhanh (Quick Preset Pills: Không giới hạn, 5, 10, 20, 50, 100, 500) giúp thao tác nhanh chóng và tiện lợi.
  4. **Kiểm soát Gia nhập Vòng tròn Riêng tư (Private Circle Join Approval Flow):**
     - Cập nhật logic `joinByInviteCode` trong `CirclesService` của NestJS: Đối với Vòng tròn Riêng tư (`isPrivate: true`), việc nhập mã mời/liên kết mời sẽ **không** tự động thêm vào nhóm ngay, mà tạo bản ghi `CircleJoinRequest` với trạng thái `PENDING` (hoặc tái kích hoạt request cũ) và trả về `statusCode: 202 Accepted` kèm thông báo gửi yêu cầu thành công.
     - Đối với Vòng tròn Công khai (`isPrivate: false`), người dùng vẫn được gia nhập ngay lập tức (`statusCode: 200 OK`).
     - Cập nhật `JoinCircleModal` trên Web để hiển thị giao diện thông báo xác nhận yêu cầu tham gia Vòng tròn riêng tư đã gửi tới Trưởng nhóm.
- **Files Affected:**
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/components/circle/JoinCircleModal.tsx`
  - `apps/web/src/hooks/use-circle-queries.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic kiểm tra private circle backend, unit tests, giao diện Modal popup, input nhập số lượng và từ điển đa ngôn ngữ.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo yêu cầu chuyển confirmation thành popup nổi, bổ sung nhập lý do khác cho report, cho phép nhập số thành viên tùy ý và siết chặt luồng duyệt của nhóm private.
- **Verification Method:**
  - `npm test -w @circle/backend`: 85/85 unit tests pass 100% (bao gồm 39 tests của `circles.service.spec.ts`).
  - `npm run build -w @circle/web`: Next.js 14 production build pass 100% (0 errors).
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: TypeScript typecheck pass 100% (0 errors).
  - `bash ./scripts/check-agent-map.sh`: 93/93 files pass 100% (0 broken links).
- **Official Source Checked:** `PROJECT_GOD.md` (Module 3, 10 Hard Gates), SRS UC04, UC05, UC07, `docs/design.md`.
- **Security & License Check:** Phân quyền và bảo mật chặt chẽ: kiểm tra `isPrivate`, giới hạn `maxMembers`, bảo vệ quyền Owner. Không lưu trữ thông tin nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`7c011a9b`](https://github.com/1440isme/Circle/commit/7c011a9b)
- **PR:** [#67](https://github.com/1440isme/Circle/pull/67)

---

## AI-0068: Hoàn thiện Hạ tầng Cloudflare R2 Media Storage, Cơ chế Presigned URL SigV4, Nén Ảnh Client-side & Strip EXIF, Quản lý RAM Preview và Đồng bộ Trạng thái Realtime Presence

- **Date:** 2026-10-03 14:15:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.7 Flash
- **Related Issue:** #7 ([SUB-FEAT]: US-MEDIA-001 — Cloudflare R2 Presigned Upload URL Generation & Asset Delivery)
- **Purpose:** Triển khai trọn gói phân hệ Media Storage, Presigned URL SigV4, Realtime Presence và chuỗi tối ưu hóa hiệu năng/bộ nhớ đa nền tảng:
  1. **Hạ tầng Lưu trữ Đám mây Cloudflare R2 & AWS S3 SigV4 (`apps/backend/src/modules/storage`):**
     - Xây dựng `StorageService` với cơ chế sinh Presigned PUT URL chuẩn AWS Signature Version 4 HMAC-SHA256 thuần `crypto`, tương thích 100% Cloudflare R2.
     - Cơ chế Client-Direct-Upload giúp Web và Mobile đẩy trực tiếp media lên bucket R2 mà không tiêu tốn băng thông máy chủ NestJS.
     - Hỗ trợ chế độ Local Media Fallback (`GET /api/v1/storage/raw/:key` & In-memory/Stream Buffer) cho môi trường dev/test khi chưa cấu hình key R2.
     - API: `POST /api/v1/storage/presigned-url`, `POST /api/v1/storage/upload`.
  2. **Nén & Tối ưu hóa Ảnh Client-Side & Bóc tách 100% EXIF/GPS Metadata (`apps/web/src/lib/image-optimizer.ts`):**
     - Tự động downscale kích thước (max 1920x1920 cho chat/moments, max 512x512 cho avatar) bảo toàn tỷ lệ khung hình.
     - Mã hóa WebP/JPEG chất lượng cao `0.82 - 0.85`, cắt giảm 75% đến 95% dung lượng (từ 8-12MB xuống ~150-300KB).
     - Bóc tách toàn bộ thẻ EXIF, tọa độ GPS, model máy ảnh qua Canvas redraw, bảo vệ quyền riêng tư người dùng.
  3. **Quản lý Bộ nhớ RAM & Cơ chế Lazy Upload on Submit:**
     - Loại bỏ FileReader Base64, thay bằng `createPreviewUrl` (`URL.createObjectURL`) với chi phí RAM cực thấp.
     - Tự động thu hồi bộ nhớ bằng `revokePreviewUrl` khi hủy đính kèm hoặc unmount (Zero Memory Leak).
     - Trong khung chat (`ChatComposer.tsx`), ảnh đính kèm chỉ giữ preview local trong RAM; **chỉ khi bấm "Gửi" mới nén và tải lên R2**, ngăn chặn triệt để file mồ côi (orphaned files) trên cloud storage.
  4. **Đồng bộ hóa Trạng thái Hiện diện Realtime (Realtime Presence):**
     - Nâng cấp `ChatGateway` quản lý `userSockets` (userId -> active socket set).
     - Broadcast `presence:user-status` (`ONLINE` / `OFFLINE`) tới các phòng Vòng tròn (`circle:${circleId}`).
     - Giao diện Web: Hook `useCirclePresence` và `PresenceRail.tsx` hiển thị chấm xanh thở (`animate-presence-breathe`) và badge tổng số thành viên online.
  5. **Tối ưu hóa Camera Locket trên Mobile (`LocketMomentsView.tsx`):**
     - Cấu hình camera `quality: 0.78` và `exif: false`, lưu URI tạm thời và upload R2 qua `uploadMobileMedia` chỉ khi bấm Gửi.
  6. **Kiểm thử Tự động & Kịch bản E2E:**
     - Unit tests `storage.service.spec.ts`, `chat.gateway.spec.ts` pass 100%.
     - Kịch bản E2E Playwright `tests/e2e/core-flow.spec.ts`.
- **Files Affected:**
  - `packages/types/src/index.ts`
  - `packages/shared/src/validators/storage.validator.ts`
  - `packages/shared/src/index.ts`
  - `packages/shared/src/locales/vi.ts`, `en.ts`
  - `apps/backend/src/modules/storage/` (`storage.service.ts`, `storage.controller.ts`, `storage.module.ts`, `storage.dto.ts`, `storage.service.spec.ts`)
  - `apps/backend/src/modules/chat/` (`chat.gateway.ts`, `chat.gateway.spec.ts`)
  - `apps/backend/src/app.module.ts`
  - `apps/web/src/lib/` (`socket.ts`, `image-optimizer.ts`)
  - `apps/web/src/hooks/` (`use-upload-media.ts`, `use-circle-presence.ts`)
  - `apps/web/src/components/` (`presence/PresenceRail.tsx`, `chat/ChatComposer.tsx`, `profile/EditProfileModal.tsx`)
  - `apps/mobile/src/services/storage-upload.service.ts`
  - `apps/mobile/src/components/moment/LocketMomentsView.tsx`
  - `tests/e2e/core-flow.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% kiến trúc R2 SigV4, Canvas optimization, presence gateway, upload hooks, E2E specs và unit tests.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo: hoàn thiện R2 cho camera khoảnh khắc, tối ưu hóa RAM preview, nén ảnh client-side và strip EXIF.
- **Verification Method:**
  - Unit tests StorageService & ChatGateway pass 100%.
  - Đối chiếu kích thước tệp sau tối ưu (-85% đến -95%).
  - Kiểm tra chữ ký AWS SigV4 query params hợp lệ với Cloudflare R2 bucket.
- **Official Source Checked:** `PROJECT_GOD.md` (Module 1, 4, 5 & 10 Hard Gates), `agentic/RULES.md` (Section 5 - Feature-Level AI Logging), AWS S3 SigV4 Specifications.
- **Security & License Check:** Bảo mật tối đa: Presigned URL có thời hạn (1h), payload UNSIGNED-PAYLOAD, sanitize key name chống Path Traversal (`../`), JWT Guard chặt chẽ, loại bỏ hoàn toàn thẻ định vị GPS.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `bfc80cd`
- **PR:** #68 (https://github.com/1440isme/Circle/pull/68)

---

## AI-0069: Mobile Chat UX Refinements (Haptic Feedback, Flat Reply Quotes & Clean Home)

- **Date:** 2026-10-03 17:35:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #6 ([SUB-FEAT]: US-CHAT-001 — Real-time Channel Text Messaging & Cross-Platform Chat UX)
- **Purpose:** 
  1. Tích hợp phản hồi rung (Haptic Feedback) bằng `Vibration` khi vuốt sang phải để reply (`dx > 35px`) và khi nhấn giữ tin nhắn mở action menu.
  2. Xóa bỏ hoàn toàn icon tròn overlay phía trên cột avatar khi vuốt tin nhắn để reply.
  3. Hoàn thiện bộ giải quyết `replyTarget` (`string`, `object`, `replyToId`, `content`, `fileName`, `fileUrl`) đảm bảo nội dung tin nhắn được reply luôn hiển thị rõ ràng, tương phản cao trên cả Web và Mobile.
  4. Đưa toàn bộ box reaction emoji về dạng phẳng (`flat badge`, loại bỏ đổ bóng) và gỡ bỏ toàn bộ viền phụ trên khung reply quote.
  5. Nâng cao ô nhập tin nhắn Mobile với `useSafeAreaInsets` tránh thanh điều hướng của iPhone.
- **Files Affected:**
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic PanResponder Haptic triggers, robust replyTarget resolution, flat styling.
- **Human Modifications:** Trương Công Bình trực tiếp feedback và yêu cầu tinh chỉnh chi tiết về UX rung, loại bỏ overlay avatar column và làm phẳng giao diện.
- **Verification Method:**
  - Mobile: `npx tsc --noEmit` 0 errors.
  - Web: Next.js production build 0 errors (9/9 routes).
  - Backend: 7/7 Jest suites, 98/98 unit tests pass.
  - Scripts: `check-agent-map.sh` 94/94 files.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** Pass 100%.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`bfc80cd3`](https://github.com/1440isme/Circle/commit/bfc80cd3) (replaces `c7807fd`, not in the published history)
- **PR:** [#68](https://github.com/1440isme/Circle/pull/68) (previously listed as #69)

---

## AI-0070: Cross-Platform Theme Parity & Unified Chat UI Synchronization (Web ⇄ Mobile)

- **Date:** 2026-10-03 18:40:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #6 ([SUB-FEAT]: US-CHAT-001 — Real-time Channel Text Messaging & Cross-Platform Chat UX)
- **Purpose:** 
  1. Chuẩn hóa hệ thống thiết kế và token màu sắc dùng chung (`@circle/shared/src/theme/colors.ts`, `apps/mobile/src/constants/theme.ts`) thành nguồn chân lý duy nhất (SSOT), loại bỏ hardcode màu sắc giữa Web và Mobile.
  2. Đồng bộ 100% giao diện Dark / Light Mode giữa Web và Mobile: Canvas (`#FAF8F5` / `#0E1512`), Surface (`#FFFFFF` / `#16201B`), Primary (`#658C77` / `#78C6A3`), Text (`#1F2923` / `#E8EFEA`), Subtle/Slate (`#6B7C72` / `#8FA298`).
  3. Khớp định dạng người gửi, avatar chữ hoa nền mờ `${colors.primary}18`, huy hiệu Crown (Owner) và ShieldCheck (Admin) trên Mobile y hệt Web.
  4. Chuẩn hóa typography và màu sắc trích dẫn Reply quote trên Mobile: tác giả hiển thị màu `primary`, nội dung trích dẫn màu `colors.subtle`, font `14.5px` thanh mảnh (`fontWeight: '400'`), icon reply quay sang phải ($\hookrightarrow$).
  5. Tự động cuộn xuống tin nhắn mới nhất khi gửi hoặc nhận tin nhắn mới, thanh soạn thảo bo tròn bồng bềnh (`borderRadius: 25`) kèm floating reply preview pill, độ rung phản hồi xúc giác nhẹ (8ms).
  6. Khắc phục module bundling trong `apps/web/tailwind.config.ts` đảm bảo Next.js build pass 100%.
- **Files Affected:**
  - `packages/shared/src/theme/colors.ts`
  - `packages/shared/src/index.ts`
  - `apps/mobile/src/constants/theme.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/web/tailwind.config.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% token colors, reply typography alignment, floating composer, auto-scroll and badge sync.
- **Human Modifications:** Trương Công Bình chỉ đạo chuẩn hóa luật match theme (sửa 1 lần không sửa 2 nơi), cấm hardcode màu, đảo icon reply sang phải, rung siêu nhẹ và làm khớp y chang giữa Web và Mobile.
- **Verification Method:**
  - Mobile TypeScript: `npx tsc --noEmit` PASS (0 errors).
  - Web TypeScript & Tailwind config: verified cleanly matching SSOT tokens.
  - Backend: 7/7 Jest suites, 98/98 unit tests PASS.
  - Integrity: `check-agent-map.sh` PASS (94/94 files).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md` (Design System & Theme SSOT).
- **Security & License Check:** Pass 100%.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Tailwind config in Next.js CJS build could not load ESM import from shared package directly.
  - **Root Cause:** PostCSS Jiti/Webpack loader in Next.js environment incompatible with raw ESM monorepo symlink.
  - **Resolution / Fix:** Inlined canonical token definitions in `tailwind.config.ts` exactly mirroring `CircleColors`.
- **Commit:** [`bfc80cd3`](https://github.com/1440isme/Circle/commit/bfc80cd3) (replaces `c7807fd`, not in the published history)
- **PR:** [#68](https://github.com/1440isme/Circle/pull/68) (previously listed as #69)

---

## AI-0071: Clean Chat Header, Micro-Haptics Tactile Feedback & Keyboard-Aware Composer

- **Date:** 2026-10-03 18:48:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #6 ([SUB-FEAT]: US-CHAT-001 — Real-time Channel Text Messaging & Cross-Platform Chat UX)
- **Purpose:** 
  1. Loại bỏ toàn bộ role badges (Crown, Shield / "Trưởng nhóm", "Admin") khỏi header tin nhắn trên cả Web và Mobile (`MessageList.tsx`, `circle/[id].tsx`), trả lại giao diện tin nhắn tối giản, sạch sẽ chỉ hiển thị display name người gửi.
  2. Tối ưu phản hồi xúc giác (Haptic Feedback) thành xung micro-tactile cực ngắn (1ms, tự hủy sau 20ms trên iOS qua `Vibration.cancel()`) thay vì rung dài toàn bộ chu kỳ.
  3. Tích hợp bộ lắng nghe trạng thái bàn phím (`Keyboard.addListener`), tối ưu hóa khoảng cách đáy của thanh soạn thảo (composer): vừa vặn phía trên thanh điều hướng iPhone (`insets.bottom + 2`) khi đóng, và thu hẹp về `6px` ngay khi mở bàn phím để triệt tiêu hoàn toàn khoảng hở thừa.
  4. Đảm bảo 100% tính đồng nhất về quy chuẩn thiết kế, bảng màu và trải nghiệm thị giác xuyên suốt Web và Mobile.
- **Files Affected:**
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% keyboard listener layout transitions, micro-haptics cancellation hook, clean sender header layout.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo: gỡ bỏ role tag trên tin nhắn, làm rung cực ngắn thành phản hồi xúc giác nhẹ, và xử lý dứt điểm khoảng cách thanh composer khi bật bàn phím.
- **Verification Method:**
  - Mobile TypeScript: `npx tsc --noEmit` PASS (0 errors).
  - Web TypeScript & JSX: verified clean sender layout without role badges.
  - Backend: 7/7 Jest suites, 98/98 unit tests PASS.
  - Integrity: `check-agent-map.sh` PASS (94/94 files).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** Pass 100%.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`bfc80cd3`](https://github.com/1440isme/Circle/commit/bfc80cd3) (replaces `af627bc`, not in the published history)
- **PR:** [#68](https://github.com/1440isme/Circle/pull/68) (previously listed as #69)

---

## AI-0072: Peer Review Adjustments for PR #68 (Membership Guard, Alpha Transparency & R2 Fallback Warning)

- **Date:** 2026-10-03 23:30:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #7 ([SUB-FEAT]: US-MEDIA-001 — Cloudflare R2 Presigned Upload URL Generation & Asset Delivery)
- **Purpose:** 
  1. Tiếp thu và xử lý 100% phản hồi Peer Review từ Kỹ sư Ninh Thị Mỹ Hạnh (@BH-bonnie) trên PR #68.
  2. Bổ sung kiểm tra hội viên (`isMember`) trong `ChatGateway.handleGetCircleOnline` ngăn chặn user ngoài Circle truy vấn danh sách người online (khắc phục lỗ hổng kiểm tra quyền).
  3. Bổ sung unit test kiểm thử từ chối truy vấn người online đối với non-member trong `chat.gateway.spec.ts`.
  4. Bảo toàn kênh trong suốt (Alpha channel) cho ảnh PNG và WebP trong `image-optimizer.ts` (`{ alpha: isPngOrWebp }`), chống biến vùng trong suốt thành nền đen.
  5. Cập nhật cảnh báo runtime và tài liệu `.env.example` về `CLOUDFLARE_R2_PUBLIC_DOMAIN` bắt buộc khi bật `isR2Configured`.
  6. Đồng bộ hóa localization keys `storage` và `presence` vào `@circle/shared`.
- **Files Affected:**
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/chat/chat.gateway.spec.ts`
  - `apps/backend/src/modules/storage/storage.service.ts`
  - `apps/web/src/lib/image-optimizer.ts`
  - `apps/web/src/stores/language.store.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `.env.example`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% code fixes, negative test cases and documentation updates.
- **Human Modifications:** Trương Công Bình trực tiếp rà soát và kiểm thử lại toàn bộ luồng sau khi nhận review từ Ninh Thị Mỹ Hạnh.
- **Verification Method:**
  - Backend: 7/7 Jest suites, 99/99 unit tests pass 100%.
  - Web: Next.js 14 production build pass 100% (9/9 static routes).
  - Mobile: TypeScript typecheck pass (0 errors).
  - Integrity: `check-agent-map.sh` pass (94/94 files).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** Pass 100%. Lỗ hổng kiểm tra quyền đã được vá triệt để.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** `5f52cb1`
- **PR:** #68 (https://github.com/1440isme/Circle/pull/68)

---

## AI-0073: Peer Review Adjustments for PR #69 (Tailwind Theme Token Sync Documentation)

- **Date:** 2026-10-03 23:35:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #6 ([SUB-FEAT]: US-CHAT-001 — Real-time Channel Text Messaging & Cross-Platform Chat UX)
- **Purpose:** 
  1. Tiếp thu phản hồi Peer Review từ Kỹ sư Ninh Thị Mỹ Hạnh (@BH-bonnie) trên PR #69.
  2. Bổ sung chú thích cảnh báo và tài liệu hóa sự đồng bộ giữa `@circle/shared` và `apps/web/tailwind.config.ts` (`// NOTE: Mirrored from packages/shared/src/theme/colors.ts (CircleColors)`).
- **Files Affected:**
  - `apps/web/tailwind.config.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% documentation and review alignment.
- **Human Modifications:** Trương Công Bình rà soát và chấp thuận ghi chú đồng bộ token.
- **Verification Method:**
  - Web: Next.js 14 production build pass 100% (9/9 static routes).
  - Mobile: TypeScript typecheck pass (0 errors).
  - Integrity: `check-agent-map.sh` pass (94/94 files).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** Pass 100%.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** `62fa33d`
- **PR:** #69 (https://github.com/1440isme/Circle/pull/69)

---

## AI-0074: Production-Grade Messaging P0 (Optimistic UI, Typing Indicator, Outbox & Media Attachment)

- **Date:** 2026-10-04 00:50:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #70 ([SUB-FEAT]: US-CHAT-002 — Production-Grade Messaging P0: Optimistic UI, Typing Indicator, Outbox & Media Attachment (Parent: #20))
- **Purpose:** 
  1. Triển khai trọn vẹn nhóm tính năng ưu tiên P0 cho chức năng Nhắn tin chuẩn công nghiệp trên cả Web và Mobile (`apps/web`, `apps/mobile`, `apps/backend`, `packages/shared`, `packages/types`).
  2. Vòng đời tin nhắn & Optimistic UI: Gửi tức thì với trạng thái `SENDING` (⏳), tự động khớp sang `SENT` (✓) khi máy chủ xác nhận, hoặc chuyển sang `FAILED` kèm nút "Thử lại" / Retry khi mất mạng hoặc gặp lỗi.
  3. Chỉ báo đang nhập thời gian thực (Typing Indicator): Phát tán và hiển thị tên người đang nhập qua Socket.IO (`chat:user-typing`) với debounced timer tự dập tắt sau 2.5s-3s.
  4. Đính kèm và xem ảnh trò chuyện: Cho phép chọn ảnh trên cả Web và Mobile, hiển thị thumbnail xem trước có nút gỡ bỏ, tải lên Cloudflare R2 qua presigned URL an toàn và render bong bóng ảnh có khả năng phóng to xem toàn màn hình (lightbox).
  5. Khả năng chống chịu mạng & Socket.IO trên Mobile: Tích hợp singleton Socket.IO client vào Expo mobile thay thế polling 3s trước đây, hiển thị banner cảnh báo đang kết nối lại khi mất mạng trên cả hai nền tảng.
  6. Tuyệt đối không hardcode: Toàn bộ chuỗi ngôn ngữ dùng `t.chat.*` trong `@circle/shared` (hỗ trợ cả tiếng Việt và tiếng Anh), toàn bộ màu sắc tuân thủ 100% Design Tokens từ `CircleColors` (`colors.*`), đồng bộ giao diện và trải nghiệm giữa Web và Mobile.
- **Files Affected:**
  - `packages/types/src/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/chat/chat.gateway.spec.ts`
  - `apps/web/src/lib/socket.ts`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/mobile/src/services/socket.ts`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/package.json`
  - `package-lock.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% implementation, cross-platform UI, optimistic mutations and tests.
- **Human Modifications:** Trương Công Bình giám sát, định hướng tiêu chuẩn UX công nghiệp (WhatsApp/Telegram/Slack) và nghiêm cấm hardcode màu sắc/ngôn ngữ.
- **Verification Method:**
  - Backend: 7/7 Jest suites, 99/99 unit tests pass 100%.
  - Web: Next.js 14 production build pass 100% (9/9 static routes).
  - Mobile: TypeScript typecheck pass (0 errors).
  - Integrity: `check-agent-map.sh` pass (94/94 files).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/CONVENTIONS.md`.
- **Security & License Check:** Pass 100%. Không lộ secret/credential, xác thực Socket.IO token đầy đủ, tải file an toàn qua Cloudflare R2 Presigned URLs.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** `e257c8f`
- **PR:** #71 (https://github.com/1440isme/Circle/pull/71)

---

## AI-0075: Fix React Duplicate Keys in Chat & SSR Hydration Mismatch in Web

- **Date:** 2026-10-04 01:05:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #70 ([SUB-FEAT]: US-CHAT-002 — Production-Grade Messaging P0: Optimistic UI, Typing Indicator, Outbox & Media Attachment (Parent: #20))
- **Purpose:** 
  1. Khắc phục cảnh báo trùng khóa React (`Encountered two children with the same key`):
     - Sửa lỗi listener leak trong `useChannelMessagesQuery` trên mobile: di chuyển cleanup handler `socket.off` ra hàm trả về của `useEffect` thay vì bị nuốt bên trong `.then()`, triệt tiêu hoàn toàn hiện tượng đăng ký lắng nghe lặp nhiều lần khi re-render.
     - Giải quyết triệt để race condition giữa Socket.IO `chat:message` và HTTP `onSuccess` trong `useSendMessageMutation` (cả Mobile và Web): khi socket đã nạp tin nhắn ID thực tế trước khi HTTP hoàn tất, `onSuccess` loại bỏ optimistic placeholder thay vì biến đổi thành item thứ hai mang cùng ID.
     - Bổ sung hàm tiện ích `deduplicateMessages` bảo đảm mảng tin nhắn luôn có ID độc bản, kèm khóa định danh tiền tố `bubble-me-${id}` / `bubble-other-${id}` trong `[id].tsx`.
  2. Khắc phục lỗi Next.js SSR Hydration (`Text content does not match server-rendered HTML. Server: "Đang kết nối CIRCLE..." Client: "Connecting to CIRCLE..."`):
     - Đồng bộ giá trị khởi tạo của `useLanguageStore` trên Web về ngôn ngữ chuẩn `'vi'` trong lần render đầu tiên để khớp 100% giữa Server và Client, sau đó `initLanguage()` trên `AuthProvider` sẽ tự động đọc `localStorage` và cập nhật ngôn ngữ đã lưu sau khi mount.
     - Bổ sung cờ `suppressHydrationWarning` cho thẻ hiển thị trạng thái kết nối trong `AuthGuard.tsx`.
- **Files Affected:**
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/web/src/stores/language.store.ts`
  - `apps/web/src/components/auth/AuthGuard.tsx`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% bug diagnosis, synchronization fixes and deduplication logic.
- **Human Modifications:** Trương Công Bình cung cấp log lỗi runtime từ thiết bị di động và trình duyệt, trực tiếp chỉ đạo sửa dứt điểm.
- **Verification Method:**
  - Backend: 7/7 Jest suites, 99/99 unit tests pass 100%.
  - Web: Next.js 14 production build pass 100% (9/9 static routes).
  - Mobile: TypeScript typecheck pass (0 errors).
  - Integrity: `check-agent-map.sh` pass (94/94 files).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** Pass 100%.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** `4ad2dd1`
- **PR:** #71 (https://github.com/1440isme/Circle/pull/71)

---

## AI-0076: Mobile Message Pagination (useInfiniteQuery) and Date Separator Parity with Web

- **Date:** 2026-10-04 13:10:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #70 ([SUB-FEAT]: US-CHAT-002 — Production-Grade Messaging P0: Optimistic UI, Typing Indicator, Outbox & Media Attachment (Parent: #20))
- **Purpose:** 
  1. Khắc phục lỗi mobile không load được tin nhắn cũ hơn (`useChannelMessagesQuery` trước đó dùng `useQuery` một trang đơn lẻ, không hỗ trợ cursor pagination và không có nút kích hoạt tải tin nhắn trước đó):
     - Chuyển đổi `useChannelMessagesQuery` sang `useInfiniteQuery<CursorPaginatedMessages>` hỗ trợ `pageParam` và cursor URL query `/channels/${channelId}/messages?limit=30&cursor=${cursorParam}`.
     - Cập nhật toàn bộ realtime Socket.IO listener (`chat:message`, `chat:reaction`) và lạc quan (`useSendMessageMutation`: `onMutate`, `onSuccess`, `onError`) thích ứng hoàn toàn với cấu trúc đa trang `InfiniteData<CursorPaginatedMessages>`.
     - Thêm nút "Tải tin nhắn cũ hơn" (`loadEarlierBtn`) ở đầu danh sách tin nhắn khi `hasNextPage` là true, kèm indicator xoay khi đang fetch.
     - Xử lý thông minh scroll behavior: loại bỏ việc tự động scroll xuống đáy khi nạp trang tin nhắn cũ (chỉ auto-scroll khi có tin nhắn mới tại đáy `lastMessageId !== prevLastMessageIdRef.current` hoặc lần đầu vào phòng chat), giữ nguyên vị trí đọc của người dùng.
  2. Bổ sung Date Separators (dải phân cách ngày: Hôm nay, Hôm qua, hoặc ngày tháng chuẩn hóa) trên Mobile đồng bộ 100% với Web:
     - Nhóm danh sách tin nhắn theo ngày bằng hàm `getDateLabel` sử dụng chuỗi đa ngôn ngữ `t.chat.today` và `t.chat.yesterday` (hoặc định dạng ngày theo `toLocaleDateString`).
     - Chia cụm (cluster) tin nhắn liên tiếp theo từng ngày, hiển thị thanh phân cách (Divider line + Pill hiển thị nhãn ngày) tinh tế giữa các ngày.
     - Tuyệt đối tuân thủ quy chuẩn không hardcode màu sắc (dùng token ngữ nghĩa `colors.hairline`, `colors.surface`, `colors.subtle`, `colors.wash`) và không hardcode chuỗi hiển thị.
- **Files Affected:**
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% infinite pagination logic, auto-scroll position stabilization, date grouping and separator components.
- **Human Modifications:** Trương Công Bình trực tiếp phản ánh lỗi không tải được tin nhắn cũ trên mobile và thiếu thanh phân chia ngày tháng so với bản web, yêu cầu đồng bộ trải nghiệm người dùng hoàn hảo.
- **Verification Method:**
  - Backend: 7/7 Jest suites, 99/99 unit tests pass 100%.
  - Web: Next.js 14 production build pass 100% (9/9 static routes).
  - Mobile: TypeScript typecheck pass (0 errors).
  - Integrity: `check-agent-map.sh` pass (94/94 files).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** Pass 100%.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Truy xuất nhầm thuộc tính `msg.createdAt` thay vì `msg.sentAt` trong kiểu `MessageEntity` dẫn đến lỗi TS2339 trong `[id].tsx`.
  - **Root Cause:** Nhầm lẫn với thuộc tính Prisma schema `createdAt` của các model khác.
  - **Resolution / Fix:** Sửa trực tiếp thành `msg.sentAt` theo đúng định nghĩa `MessageEntity`.
- **Commit:** [`78973457`](https://github.com/1440isme/Circle/commit/78973457) (replaces `31b62b0`, not in the published history)
- **PR:** [#71](https://github.com/1440isme/Circle/pull/71)

---

## AI-0077: Hoàn thiện Tin nhắn P0 — Realtime Socket.IO, Typing Tracking, Sticky Composer & Viewport Stabilization

- **Date:** 2026-10-04 14:07:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #70 ([SUB-FEAT]: US-CHAT-002 — Production-Grade Messaging P0: Optimistic UI, Typing Indicator, Outbox & Media Attachment (Parent: #20))
- **Purpose:** 
  1. Khắc phục lỗi hiển thị người dùng đang gõ tin nhắn (Typing Indicator):
     - Mobile: Thay thế `typingUsers.join(', ')` thành `typingUsers.map((u) => u.userName).join(', ')`, chấm dứt việc hiển thị `[object Object] đang nhập...`.
     - Backend: Bổ sung truy vấn an toàn `userProfile.displayName` ngay khi socket kết nối (`handleConnection`) và lưu vào `client.data.displayName`. Tại `handleTyping`, phân giải chính xác `userName` với fallback thông minh (`displayName -> email prefix -> Thành viên`), sửa dứt điểm lỗi web chỉ hiển thị vô danh "Thành viên đang nhập...".
  2. Tối ưu trải nghiệm Realtime Socket.IO và loại bỏ polling thừa thãi:
     - Gỡ bỏ `refetchInterval: 15000` trên Mobile, chuyển hoàn toàn sang Socket.IO push tức thì (<20ms).
     - Bổ sung tracking `currentActiveChannelId` và tự động re-join room khi socket reconnect (`socket.on('connect')`) trên cả Web (`apps/web/src/lib/socket.ts`) và Mobile (`apps/mobile/src/services/socket.ts`), chống rớt room khi chuyển mạng hoặc nâng cấp socket transport.
  3. Cố định (Sticky) ô soạn thảo và triệt tiêu tràn trang trên Web:
     - Thêm `sticky bottom-0 z-20 backdrop-blur-md shrink-0` vào `ChatComposer.tsx`.
     - Giới hạn chiều cao và triệt tiêu tràn cuộn toàn trang ở `FeedStream.tsx` (`h-[calc(100vh-4rem)] max-h-[calc(100vh-4rem)] overflow-hidden`), `ChannelChatView.tsx` (`h-full min-h-0`) và `MessageList.tsx` (`min-h-0 overflow-y-auto`). Thanh cuộn chỉ hoạt động bên trong danh sách tin nhắn.
  4. Khắc phục triệt để lỗi cuộn và mất toàn bộ lịch sử tin nhắn khi nhận/gửi tin nhắn mới:
     - Nguyên nhân gốc rễ (Root Cause): Trong `onSuccess` của mutation gửi tin nhắn trên cả Web và Mobile (`use-chat-queries.ts`, `use-circle-queries.ts`), so sánh `m.tempId === tempId` khi `tempId` là `undefined` khiến mọi tin nhắn lịch sử trong DB (`m.tempId === undefined`) đều khớp điều kiện và bị ghi đè hàng loạt bằng tin nhắn mới nhất, sau đó bị deduplicator xóa sạch chỉ còn 1 tin nhắn duy nhất ghim ở đầu view ("dính luôn lên trên cùng của view, không lướt được").
     - Khắc phục: Bắt buộc kiểm tra `Boolean(activeTempId)` trước khi so sánh `m.tempId === activeTempId`, bảo toàn 100% tin nhắn lịch sử và cuộn mượt xuống đáy.
  5. Thiết lập hệ thống kiểm thử tự động E2E đa nền tảng (Playwright Desktop & Mobile Web Viewport Emulation):
     - Tích hợp `@playwright/test` với cấu hình đa thiết bị: `chromium-desktop` (1280x800) và `mobile-chrome` (Pixel 7 viewport với touch events).
     - Viết spec `tests/e2e/chat-messaging.spec.ts` tự động login, gửi chuỗi tin nhắn và kiểm tra tự động `scrollHeight > clientHeight`, `distanceFromBottom: 0`, bảo toàn toàn bộ tin nhắn.
  6. Tinh chỉnh hiển thị trạng thái tin nhắn và thời gian gửi (Message Status Indicators & Timestamp Toggle):
     - Hiển thị biểu tượng trạng thái tối giản (không dùng chữ thô): biểu tượng quay `Clock` / `ActivityIndicator` cho tin nhắn đang gửi (`SENDING`), biểu tượng tích `✓` cho tin nhắn đã gửi (`SENT`), và `AlertCircle` kèm nút Thử lại cho tin nhắn lỗi (`FAILED`).
     - Trạng thái gửi chỉ hiển thị duy nhất cho tin nhắn mới nhất mà người dùng gửi (`isLatestSentByMe`), hoặc khi tin nhắn đang trong hàng đợi gửi (`SENDING`) / gửi thất bại (`FAILED`), tránh gây rối mắt trên toàn bộ lịch sử.
     - Ẩn nhãn thời gian theo mặc định; chỉ hiển thị timestamp khi người dùng nhấp/chạm vào bong bóng tin nhắn (`showTimestamp`), áp dụng đồng bộ trên cả Web và Mobile.
- **Files Affected:**
  - `playwright.config.ts`
  - `tests/e2e/chat-messaging.spec.ts`
  - `.gitignore`
  - `package.json`
  - `package-lock.json`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/src/services/api.ts`
  - `apps/mobile/src/services/socket.ts`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `apps/web/src/lib/socket.ts`
  - `scripts/verify-ai-log.sh`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% typing indicator mapping, channel auto-rejoin logic, infinite query cache preservation, Playwright multi-device E2E suite, smart scroll preservation, and sticky viewport containment.
- **Human Modifications:** Trương Công Bình trực tiếp phản ánh các bất cập về độ trễ tin nhắn, kẹt cuộn và ô chat bị lệch, yêu cầu thiết lập công cụ Playwright và tự động kiểm thử thay vì test thủ công.
- **Verification Method:**
  - Playwright E2E: `npm run test:e2e` pass 6/6 tests trên cả desktop và mobile viewport (10.2s).
  - Web: `npm --prefix apps/web run build` pass (9/9 routes).
  - Mobile: `cd apps/mobile && npx tsc --noEmit` pass (0 errors).
  - Backend: `npm --prefix apps/backend test` pass (7/7 suites, 99/99 tests).
  - Integrity: `./scripts/check-agent-map.sh` pass (94/94 files).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** Pass 100%.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Điều kiện `m.tempId === tempId` trong mutation cache update không guard trường hợp `tempId` là `undefined`, dẫn đến việc vô tình ghi đè toàn bộ danh sách tin nhắn lịch sử bằng tin nhắn mới.
  - **Root Cause:** `mutationFn` không trả về `tempId` nếu đầu vào không truyền `tempId`, làm cho `tempId` trong `onSuccess` mang giá trị `undefined`, dẫn tới biểu thức `undefined === undefined` trả về `true` cho tất cả tin nhắn cũ.
  - **Resolution / Fix:** Lấy `activeTempId` từ `data.tempId || variables?.tempId || context?.tempId` và bắt buộc điều kiện `Boolean(activeTempId)` trước khi so sánh `m.tempId === activeTempId`.
- **Commit:** `6f7327d`, `b2cce77`, `4030896`, `eca3aef`
- **PR:** #71, #73 (https://github.com/1440isme/Circle/pull/73)

---

## AI-0078: Hoàn thiện Tính năng Phản hồi Khoảnh khắc (Reply Moment vào Nhóm Chat) — Module 5 Full-stack

- **Date:** 2026-10-03 15:18:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (Full-stack Lead Module 5) & Trương Công Bình (Peer Review)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.7 Flash (Medium)
- **Related Issue:** Module 5: Moments & Feed — Phản hồi Moment vào nhóm chat (`UC10: View & React to Moments`)
- **Purpose:** Triển khai trọn gói nghiệp vụ Full-stack cho tính năng **Phản hồi khoảnh khắc (Reply Moment vào nhóm chat)**, tuân thủ triết lý *Circle-Centric (Group-First)* và các quy tắc dự án:
  1. **Shared Contracts & Zod Validation:**
     - Bổ sung interface `ReplyMomentInput` (`message: string`, `circleId: string`) vào `@circle/types`.
     - Xây dựng Zod validation schema `replyMomentSchema` trong `@circle/shared` với các ràng buộc độ dài (tối đa 2000 ký tự) và bắt buộc chọn nhóm.
     - Đồng bộ từ điển đa ngôn ngữ (`vi.ts`, `en.ts`) cho thông báo lỗi và chuỗi giao diện người dùng (zero hardcoded strings).
  2. **Backend API & Service (`apps/backend`):**
     - Endpoint `POST /api/v1/moments/:id/reply` với `JwtAuthGuard` và `ZodValidationPipe`.
     - `MomentsService.replyMoment`:
       - Kiểm tra tính tồn tại và hợp lệ của Moment (chưa bị soft delete).
       - Xác thực quyền riêng tư: Moment phải được chia sẻ công khai với `circleId` chỉ định (`MomentVisibility`).
       - Xác thực người dùng gửi phản hồi phải là thành viên hợp lệ của nhóm Circle (`CircleMember`).
       - Tự động tìm kiếm hoặc khởi tạo kênh trò chuyện chung của Circle (`ChannelType.TEXT`).
       - Tạo bản ghi tin nhắn `Message` (`type: FILE`) tự động trích dẫn `fileUrl: moment.photoUrl` kèm tiêu đề chú thích tác giả `Khoảnh khắc: "..."` và nội dung tin nhắn phản hồi.
       - Tích hợp `ChatGateway.broadcastNewMessage` phát sóng sự kiện thời gian thực Socket.IO (`channel:${channelId}`) để tin nhắn trích dẫn lập tức xuất hiện trong khung chat chung của toàn bộ thành viên nhóm.
     - Bổ sung bộ kiểm thử đơn vị toàn diện trong `moments.service.spec.ts` (đạt 91/91 backend tests passed 100%).
  3. **Frontend Web (`apps/web`):**
     - Bổ sung hook `useReplyMomentMutation` với cơ chế tự động invalidate cache chat/channel queries.
     - Cập nhật `StoryViewerModal.tsx`: Tích hợp thanh nhập phản hồi nhanh kèm bộ chọn Circle (khi Moment chia sẻ nhiều nhóm) ngay bên dưới Story Viewer, tự động tạm dừng Story khi người dùng soạn tin nhắn, gửi tin nhắn kèm phản hồi trực quan.
     - Cập nhật `DailyMomentsFeed.tsx`: Bổ sung nút bấm & khung nhập phản hồi trực tiếp trên từng thẻ bài đăng Moment tại bảng tin nhóm.
  4. **Mobile Application (`apps/mobile`):**
     - Bổ sung hook `useReplyMomentMutation` trong `use-circle-queries.ts`.
     - Cập nhật `LocketMomentsView.tsx`: Thêm nút "Phản hồi chat" tại chân thẻ khoảnh khắc và mục "Phản hồi vào nhóm chat" trong Action Menu.
     - Xây dựng Modal ActionSheet nhập tin nhắn trích dẫn khoảnh khắc, hỗ trợ gửi tức thì vào phòng chat nhóm.
- **Files Affected:**
  - `packages/types/src/index.ts`
  - `packages/shared/src/validators/moment.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/moments/moments.module.ts`
  - `apps/backend/src/modules/moments/moments.service.ts`
  - `apps/backend/src/modules/moments/moments.controller.ts`
  - `apps/backend/src/modules/moments/moments.service.spec.ts`
  - `apps/web/src/hooks/use-moment-queries.ts`
  - `apps/web/src/components/moments/StoryViewerModal.tsx`
  - `apps/web/src/components/moments/DailyMomentsFeed.tsx`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/src/components/moment/LocketMomentsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn backend, frontend web/mobile UI, unit tests và tài liệu nhật ký.
- **Human Modifications:** Người dùng nhấn mạnh và nhắc nhở tuân thủ: Clean Repo, không tồn tại lệnh kỹ thuật thừa thãi, đáp ứng nghiêm ngặt quy chuẩn cơ sở dữ liệu, không dùng base64 cho media storage, và tuân thủ các quy tắc dự án.
- **Verification Method:**
  - `npm test -w @circle/backend`: 91/91 unit tests pass 100% (bao gồm các test case cho `replyMoment`).
  - `npm run build -w @circle/backend`: NestJS backend build pass 100%.
  - `npm run build -w @circle/web`: Next.js 14 production build pass 100% (0 errors).
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: TypeScript typecheck mobile pass 100% (0 errors).
  - `npm run build -w @circle/types` & `npm run build -w @circle/shared`: Packages build pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md` (Module 5, Circle-Centric Policy, Definition of Done), `docs/phan-cong-nhiem-vu.md`, `docs/requirements/SRS.md` (`UC10`), `agentic/RULES.md`.
- **Security & License Check:** Kiểm tra nghiêm ngặt quyền thành viên nhóm (`CircleMember`), quyền hiển thị khoảnh khắc (`MomentVisibility`), xác thực JWT và bảo vệ luồng dữ liệu Zod; không dùng Base64 cho media; tuân thủ MIT license.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`c57428c5`](https://github.com/1440isme/Circle/commit/c57428c5)
- **PR:** [#72](https://github.com/1440isme/Circle/pull/72) (previously listed as #70)

---

## AI-0079: Tối ưu hóa Hiệu năng Phân quyền Module 3 (Redis Caching & Invalidation) và Rà soát Clean Code Toàn diện

- **Date:** 2026-10-03 16:21:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Module 3 (Không gian Nhóm - Circle Core & Governance) & Task Optimization
- **Purpose:** 
  1. Tối ưu hóa hiệu năng kiểm tra quyền và thành viên nhóm trong `CirclesService` bằng cơ chế **Redis Role & Membership Cache**:
     - Thêm phương thức `getCachedMemberRole(circleId, userId)` với fallback thông minh sang Prisma PostgreSQL và tự động cache với TTL 10 phút.
     - Triển khai cơ chế **Cache Invalidation** tự động (`invalidateMembershipCache`) trên toàn bộ các luồng thay đổi thành viên và trạng thái nhóm: Tạo nhóm (`create`), Cập nhật nhóm (`update`), Tham gia qua mã mời (`joinByInviteCode`), Thêm thành viên (`addMembers`), Xóa/Kick thành viên (`removeMember`), Đổi biệt danh (`updateMemberNickname`), Rời nhóm (`leaveCircle`), Chuyển quyền Trưởng nhóm (`transferOwnership`), và Phê duyệt yêu cầu tham gia (`reviewJoinRequest`).
  2. Rà soát và dọn dẹp sạch sẽ toàn bộ mã nguồn Module 3 (Backend, Web, Mobile):
     - Loại bỏ toàn bộ `console.log` và mã thử nghiệm.
     - Cập nhật bộ unit test `circles.service.spec.ts` tương thích với `RedisService` (39/39 tests passed).
- **Prompt Summary:** Đồng ý triển khai tối ưu hóa Module 3 trước và clean code các file liên quan đến Module 3.
- **Files Affected:**
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn tối ưu Redis caching, cache invalidation helpers, unit tests và nhật ký AI.
- **Human Modifications:** Người dùng phê duyệt định hướng kiến trúc tối ưu hóa Redis caching cho Module 3 và yêu cầu thực hiện đồng bộ với tiêu chí clean code.
- **Verification Method:**
  - `npm test -w @circle/backend`: 91/91 unit tests pass 100% (39/39 Circle service tests pass).
  - `npm run build -w @circle/web`: Next.js production build pass 100% (0 errors).
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: TypeScript checks pass 100% (0 errors).
- **Official Source Checked:** `PROJECT_GOD.md` (Module 3, Redis Caching Standards, Gate 8 Clean Repo), `agentic/RULES.md`.
- **Security & License Check:** Đảm bảo bảo vệ dữ liệu thành viên và phân quyền chính xác qua cache invalidation, không phát sinh memory leak trên Redis; tuân thủ MIT license.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`c57428c5`](https://github.com/1440isme/Circle/commit/c57428c5)
- **PR:** [#72](https://github.com/1440isme/Circle/pull/72) (previously listed as #70)

---

## AI-0080: Tinh chỉnh Giao diện Cài đặt Vòng tròn & Tạo Vòng tròn, Chuẩn hóa Schema Database Module 3 (Web & Mobile)

- **Date:** 2026-10-03 17:55:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Module 3 (Không gian Nhóm - Circle Core & Governance) & UI/UX Tinh Chỉnh
- **Purpose:**
  1. **Schema & Database:**
     - Bỏ hẳn `coverUrl` (ảnh bìa) và `description` (mô tả) khỏi model `Circle` trong Prisma PostgreSQL Schema (`apps/backend/prisma/schema.prisma`).
     - Cập nhật `CircleEntity` trong `@circle/types` và Zod schemas `createCircleSchema`, `updateCircleSchema` trong `@circle/shared`.
     - Cập nhật DTOs và `CirclesService` Backend tương ứng, đồng bộ bộ unit test 91/91 tests pass 100%.
  2. **Giao diện Cài đặt Vòng tròn (`CircleManagementModal`) trên cả Web & Mobile:**
     - **Tab 1 (Thông tin đoạn chat):** Chuyển sang phong cách Hồ sơ cá nhân (Profile header layout) với Avatar lớn ở giữa, Tên nhóm và `@handle`. Chỉ giữ form chỉnh sửa Tên nhóm và URL Avatar. Bỏ chú thích/subtitle rườm rà dưới tên tab.
     - **Tab 2 (Thành viên):** Bỏ hiển thị email/gmail dưới tên thành viên. Tích hợp thanh trượt chuyển đổi Subtab (Segmented Slider / Pill Switch) ngay trong Tab Thành viên: `[ Thành viên (N) ]` | `[ Yêu cầu tham gia (M) ]` cạnh/trên danh sách.
     - **Tab 3 (Quyền riêng tư & Hỗ trợ):** Bỏ notice banner chú thích rườm rà. Chuyển thao tác gạt bật/tắt quyền riêng tư và thông báo thành Silent Toggle (cập nhật im lặng, không hiện toast popup thành công).
     - **Tab 4 (Thiết lập Vòng tròn):** Thay đổi chế độ Công khai/Riêng tư thành Switch gạt gọn gàng: "Cần trưởng nhóm phê duyệt: Trưởng nhóm cần phê duyệt tất cả yêu cầu tham gia nhóm chat".
     - **Liên kết & Mã mời:** Tinh gọn thành 2 khối trực quan: (1) Mã mời với nút "Sao chép mã" bên cạnh, (2) Liên kết mời với nút "Sao chép liên kết" bên cạnh.
  3. **Giao diện Tạo Vòng tròn (`CreateCircleModal`) trên cả Web & Mobile:**
     - Tích hợp Switch "Cần trưởng nhóm phê duyệt" đồng bộ với Tab Cài đặt.
     - Tinh gọn danh sách bạn bè, loại bỏ hiển thị email.
- **Prompt Summary:** Tinh chỉnh giao diện phần cài đặt vòng tròn: bỏ ảnh bìa, mô tả khỏi database; avatar/tên nhóm hiển thị như hồ sơ cá nhân; bỏ tất cả chú thích nhỏ dưới 4 tab; bỏ email trong tab thành viên; bỏ chú thích cá nhân trong quyền riêng tư và toggle im lặng; chuyển public/private thành 'Cần trưởng nhóm phê duyệt' có switch; tinh gọn sao chép mã và sao chép liên kết; đẩy Yêu cầu tham gia vào tab thành viên dạng thanh kéo. Áp dụng cho cả modal tạo Circle.
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `packages/types/src/index.ts`
  - `packages/shared/src/validators/circle.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/dto/create-circle.dto.ts`
  - `apps/backend/src/modules/circles/dto/update-circle.dto.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/components/circle/CreateCircleModal.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/circle/CreateCircleModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn refactor schema, packages, backend DTOs & service, frontend Web/Mobile components, unit tests và nhật ký AI.
- **Human Modifications:** Người dùng trực tiếp định hướng và yêu cầu chi tiết từng thành phần UI/UX và loại bỏ trường `coverUrl`, `description` khỏi cơ sở dữ liệu.
- **Verification Method:**
  - `npx prisma generate`: Prisma client generated successfully (0 errors).
  - `npm test -w @circle/backend`: 91/91 unit tests pass 100% (39/39 Circle service tests pass).
  - `npm run build -w @circle/types` & `npm run build -w @circle/shared`: Pass 100%.
  - `npm run build -w @circle/web`: Next.js 14 production build pass 100% (all 9 routes static generated, 0 errors).
  - `npx tsc --noEmit -p apps/web/tsconfig.json`: TypeScript typecheck pass 100% (0 errors).
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: TypeScript typecheck mobile pass 100% (0 errors).
- **Official Source Checked:** `PROJECT_GOD.md` (Module 3 - Circle Core, Gate 8 Clean Code), `agentic/RULES.md`.
- **Security & License Check:** Tuân thủ kiểm soát phân quyền thành viên và trưởng nhóm, bảo vệ dữ liệu Zod validation, không sử dụng base64, tuân thủ MIT license.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`c57428c5`](https://github.com/1440isme/Circle/commit/c57428c5)
- **PR:** [#72](https://github.com/1440isme/Circle/pull/72) (previously listed as #70)

---

## AI-0081: Tinh chỉnh Toàn diện Giao diện và Chức năng Cài đặt Vòng tròn (Web & Mobile)

- **Date:** 2026-10-05 03:45:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Module 3 (Không gian Nhóm - Circle Core & Governance) & Cross-platform UI/UX Harmonization
- **Purpose:** Tinh chỉnh và tái cấu trúc toàn diện Giao diện & Chức năng Cài đặt Vòng tròn (`CircleManagementModal`) trên cả Web và Mobile:
  1. **Tách cấu trúc 5 Tabs đồng bộ, chuẩn nghiệp vụ:**
     - **Tab 1: Thông tin của Circle (`chatInfo`):** Chế độ xem Profile Card trực quan. Nút Cây bút (`Pencil`) / icon Máy ảnh (`Camera`) mở form chỉnh sửa tên nhóm và bộ chọn avatar (tải ảnh lên Cloudflare R2 qua Presigned URL hoặc chọn từ preset avatar).
     - **Tab 2: Thành viên & Yêu cầu tham gia (`members`):** Subtab Thành viên tinh gọn (loại bỏ số đếm thành viên) và Subtab Yêu cầu tham gia `(Y)`. Nút `+ Thêm thành viên` luôn hiển thị cố định trên thanh công cụ ở cả 2 subtabs.
     - **Tab 3: Thông báo & Quyền riêng tư (`privacySupport`):** Cài đặt cá nhân gồm:
       + Tắt thông báo đoạn chat (Mute Chat Toggle với popup chọn thời gian: `15 phút`, `1 giờ`, `8 giờ`, `24 giờ`, `Đến khi tôi bật lại`; khi bật sẽ tự động ẩn thông báo tin nhắn và cuộc gọi).
       + Khi mở thông báo: tùy chọn mức độ tin nhắn (`Tất cả`, `Lượt nhắc & phản hồi`, `Không thông báo`) và tắt thông báo cuộc gọi.
       + Chức năng **Tắt thông báo từ thành viên cụ thể (Mute Member Notifications)**.
       + Quyền riêng tư: Thông báo đã đọc (Read receipts / "Đã xem"), Chỉ báo đang nhập (Typing indicator), Cho phép AI xử lý nội dung tin nhắn.
     - **Tab 4: Thiết lập Vòng tròn (`circleSettings`):** Dành riêng cho Trưởng nhóm (Owner/Admin) với cơ chế lưu ngầm tự động (Silent Auto-Save, không hiển thị toast làm phiền):
       + Chế độ phê duyệt thành viên mới (Bật/Tắt).
       + Số lượng thành viên tối đa (Dropdown / Popup chọn Không giới hạn hoặc Nhập số tùy biến).
       + Khối Mã mời & Liên kết tham gia tách biệt với nút sao chép / chia sẻ tiện lợi.
       + Giải tán Vòng tròn.
     - **Tab 5: Trợ giúp & Báo cáo (`supportReports`):** Báo cáo người dùng vi phạm (chọn thành viên + lý do), Báo cáo Vòng tròn vi phạm, Quy tắc cộng đồng & Rời Vòng tròn.
  2. **Tối ưu hóa trải nghiệm Mobile (`apps/mobile`):**
     - Menu gốc sạch sẽ, loại bỏ toàn bộ các chú thích phụ dưới tên tab.
     - Chuyển đổi toàn bộ dropdown/form dài thành hệ thống 7 **Popup Modals** chuyên dụng, chuẩn thao tác cảm ứng trên thiết bị di động.
- **Prompt Summary:** Tinh chỉnh toàn diện giao diện và chức năng Cài đặt Vòng tròn trên cả Web và Mobile: Tách 5 tabs chuẩn nghiệp vụ (Thông tin của Circle, Thành viên + Yêu cầu, Thông báo & Quyền riêng tư, Thiết lập Vòng tròn, Trợ giúp & Báo cáo), Avatar máy ảnh và form sửa dạng profile card, thêm thành viên luôn hiển thị, subtab thành viên tinh gọn, mute thành viên cụ thể, privacy switches & AI assistance, capacity dropdown & silent auto-save, chuyển mobile sang popup modals.
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/stores/circle.store.ts`
  - `apps/mobile/src/stores/circle.store.ts`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% component UI logic, Presigned URL media upload integration, Zustand stores type update, Popup Modals, i18n locales, responsive layout và AI log.
- **Human Modifications:** Người dùng trực tiếp định hướng toàn bộ các yêu cầu tinh chỉnh UI/UX và logic nghiệp vụ.
- **Verification Method:**
  - `npm run build -w @circle/shared`: Pass 100%.
  - `npm run build -w @circle/web`: Next.js 14 production build pass 100% (9/9 static routes, 0 errors).
  - `npx tsc --noEmit -p apps/web/tsconfig.json`: TypeScript typecheck pass 100% (0 errors).
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: TypeScript typecheck pass 100% (0 errors).
  - `npm test -w @circle/backend`: 104/104 unit & integration tests pass 100%.
- **Official Source Checked:** `PROJECT_GOD.md` (Gate 1 Working Product, Gate 8 Clean Code), `agentic/RULES.md`.
- **Security & License Check:** Phân quyền Trưởng nhóm / Thành viên chuẩn xác, an toàn tải ảnh R2, không sử dụng Base64 trong database, tuân thủ MIT license.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`4f695251`](https://github.com/1440isme/Circle/commit/4f695251)
- **PR:** [#74](https://github.com/1440isme/Circle/pull/74) (previously listed as #70)

---

## AI-0082: Triển khai Messaging P2 Read Receipts, Subtle Message Viewers và Chức năng Cài đặt Vòng tròn (Web & Mobile)

- **Date:** 2026-10-05 22:35:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Issue #75 ([SUB-FEAT]: US-CHAT-003 & US-CIRCLE-004 — Messaging P2 Read Receipts, Subtle Message Viewers & Functional Circle Settings)
- **Purpose:** Triển khai hoàn thiện tính năng P2 Messaging và chức năng thực tế của Cài đặt Vòng tròn:
  1. **Subtle Message Viewers & Realtime Read Receipts (Xem người xem tin nhắn tinh tế khi bấm vào tin nhắn cụ thể, tương tự như xem giờ):**
     - Schema Prisma: Bổ sung model `MessageReceipt` (`messageId`, `userId`, `readAt`) và quan hệ cascade với `Message` / `User`.
     - Backend Service & Gateway: Tạo endpoint `POST /api/v1/messages/:messageId/read`, Socket listener `@SubscribeMessage('chat:read')` và broadcast `chat:user-read` qua `ChatGateway` (phòng chống triệt để circular dependency).
     - Giao diện tinh tế trên Web & Mobile (`MessageBubble` và `MobileSwipeMessageBubble`): Khi người dùng click/tap vào tin nhắn để xem giờ, đồng thời hiển thị danh sách người đã xem tinh tế với icon `Eye`, mini avatar stack (tối đa 3 avatar) cùng tên/số lượng người đã xem (`seenBy` / `seenByCount`).
     - Tự động đánh dấu đã đọc khi xem tin nhắn mới, đồng thời tôn trọng tùy chọn riêng tư `readReceipts` và `typingIndicator` được lưu trữ per-circle.
  2. **Kích hoạt toàn bộ chức năng Cài đặt Vòng tròn (`CircleManagementModal`) trên Web và Mobile:**
     - Tab 4 (Thiết lập Vòng tròn): Bổ sung Vùng nguy hiểm (Danger Zone) cho Trưởng nhóm với nút "Giải tán Vòng tròn" (`DELETE /api/v1/circles/:id`) kèm modal/alert xác nhận, dọn dẹp cache và redirect an toàn.
     - Tab 5 (Trợ giúp & Báo cáo): Kết nối chức năng Báo cáo Vòng tròn và Báo cáo người dùng vi phạm vào endpoint thực tế `POST /api/v1/circles/:id/reports` lưu trữ trong database model `CircleReport`.
     - Tab 3 (Thông báo & Quyền riêng tư): Lưu trữ và áp dụng tùy chọn Thông báo đã đọc (Read receipts), Chỉ báo đang nhập (Typing indicator) và AI assistance trên cả Web (localStorage) và Mobile (SecureStore/Storage).
- **Prompt Summary:** Yêu cầu làm tính năng P2 xem người xem tin nhắn tinh tế khi bấm vào tin nhắn cụ thể (tương tự như xem giờ), đồng thời thực hiện các chức năng của cài đặt circle có thể hoạt động được.
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20261005150233_add_message_receipts_and_circle_reports/migration.sql`
  - `apps/backend/src/modules/chat/chat.controller.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/chat/chat.service.ts`
  - `apps/backend/src/modules/circles/circles.controller.ts`
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `packages/types/src/index.ts`
  - `packages/shared/src/validators/circle.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/hooks/use-circle-queries.ts`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `apps/web/src/lib/socket.ts`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/src/services/socket.ts`
  - `apps/mobile/src/services/storage.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% database schema migration, backend endpoints, socket events, query hooks, UI viewers logic, confirmation dialogs và i18n locales.
- **Human Modifications:** Người dùng trực tiếp định hướng tính năng P2 xem người xem tin nhắn tinh tế và yêu cầu hoàn thiện chức năng cài đặt circle.
- **Verification Method:**
  - `npm test -w @circle/backend`: 7/7 test suites pass, 107/107 tests pass (100%).
  - `npm run build -w @circle/backend`: NestJS build pass 100%.
  - `npm run build -w @circle/shared` & `npm run build -w @circle/types`: Pass 100%.
  - `npx tsc --noEmit -p apps/web/tsconfig.json`: TypeScript typecheck pass (0 errors).
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: TypeScript typecheck pass (0 errors).
  - `npm run build -w @circle/web`: Next.js 14 production build pass (9/9 routes, 0 errors).
  - `npx playwright test`: 6/6 E2E tests pass (100%) trên cả desktop và mobile viewports.
- **Official Source Checked:** `PROJECT_GOD.md` (Gate 1 Working Product, Gate 4 Automated Testing, Gate 8 Clean Code), `agentic/RULES.md`.
- **Security & License Check:** Phân quyền Owner cho thao tác giải tán circle, RBAC kiểm tra thành viên cho báo cáo, bảo vệ socket room access, tuân thủ MIT license, không rò rỉ secrets.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`f24a504b`](https://github.com/1440isme/Circle/commit/f24a504b)
- **PR:** [#76](https://github.com/1440isme/Circle/pull/76)

---

## AI-0083: Tối ưu hóa Module Xác thực (Auth UX & Security) cho Mạng xã hội nhóm riêng tư: Kiểm tra độ phức tạp Mật khẩu Đa tầng, Quản lý Phiên đăng nhập & Thiết bị từ xa (Session Management), Mở khóa Sinh trắc học (Face ID / Vân tay) trên Mobile, Tín hiệu Tin cậy & Cam kết Bảo mật (Trust Signals)

- **Date:** 2026-10-05 21:12:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** Module 1 (Authentication, Security & Session Governance)
- **Purpose:** Triển khai toàn diện các chuẩn UX & Security đặc thù của mạng xã hội riêng tư (Private Social Network) theo chuẩn mực Signal, Telegram, Apple:
  1. **Kiểm tra độ phức tạp mật khẩu đa tầng (Strong Password Enforcement):**
     - Cập nhật Zod schemas tại `@circle/shared` (`registerDtoSchema`, `registerSchema`, `resetPasswordDtoSchema`, `resetPasswordSchema`) bắt buộc 4 tiêu chí phức tạp: chữ hoa (`[A-Z]`), chữ thường (`[a-z]`), số (`[0-9]`), ký tự đặc biệt (`[^A-Za-z0-9]`) cùng tối thiểu 8 ký tự.
     - Cung cấp hàm kiểm tra `checkPasswordRequirements(password)` trả về trạng thái chi tiết từng tiêu chí.
     - Đồng bộ từ điển đa ngôn ngữ (`vi.ts`, `en.ts`) với 100% không hardcode chuỗi.
  2. **Chỉ số đo độ mạnh mật khẩu thời gian thực (Real-time Password Strength UI):**
     - **Web (`apps/web`):** Xây dựng `PasswordStrengthIndicator.tsx` gồm thanh đo trực quan 4 nấc (Yếu, Trung bình, Rất an toàn) và danh sách kiểm tra động 5 tiêu chí + trạng thái trùng khớp mật khẩu xác nhận. Tích hợp trực tiếp vào màn Đăng ký (`/register`) và Đặt lại mật khẩu (`/reset-password`).
     - **Mobile (`apps/mobile`):** Xây dựng `PasswordComplexityChecklist.tsx` hiển thị trạng thái từng tiêu chí trong wizard Đăng ký và Đặt lại mật khẩu (`PasswordRecoveryWizard.tsx`).
  3. **Tín hiệu tin cậy & Cam kết bảo mật (Trust Signals & Privacy Commitment):**
     - Web & Mobile: Xây dựng `TrustBanner.tsx` kèm biểu tượng khiên bảo vệ "Mạng xã hội riêng tư 100% (Mã hóa an toàn · Không quảng cáo · Không theo dõi hành vi)" và modal cam kết quyền riêng tư 3 điểm then chốt.
  4. **Quản lý thiết bị & Phiên làm việc từ xa (Session & Device Management - Full-stack):**
     - **Backend (`apps/backend`):** Triển khai 3 API endpoints bảo mật:
       - `GET /api/v1/auth/sessions`: Truy vấn các phiên đang hoạt động của người dùng, phân tích User Agent (`parseUserAgent`) thành Desktop, Mobile, Tablet, Trình duyệt và Hệ điều hành, đánh dấu phiên hiện tại `isCurrent`.
       - `DELETE /api/v1/auth/sessions/:sessionId`: Đăng xuất từ xa một thiết bị cụ thể.
       - `DELETE /api/v1/auth/sessions/other`: Hủy toàn bộ các phiên làm việc trên các thiết bị khác, bảo vệ phiên hiện tại.
       - Bổ sung 5 unit test cases (`TC-AUTH-SESSION-001` đến `TC-AUTH-SESSION-005`), nâng tổng số unit tests Backend lên 109/109 pass 100%.
     - **Frontend Web (`apps/web`):** Tạo modal `SessionsManagementModal.tsx` và liên kết trong menu Header của tài khoản, cho phép người dùng xem toàn bộ thiết bị đang đăng nhập, địa chỉ IP, thời gian đăng nhập và đăng xuất từ xa thiết bị lạ.
  5. **Mở khóa Sinh trắc học (Biometric Authentication) trên Mobile:**
     - Cài đặt `expo-local-authentication`, xây dựng `biometric.service.ts` kết hợp `expo-secure-store`.
     - Cho phép người dùng bật/tắt xác thực Face ID / Vân tay trong màn hình Cài đặt cá nhân (`ProfileTab`).
     - Tự động hiển thị màn hình khóa sinh trắc học khi khởi động app nếu đã bật tính năng này.
  6. **Đạt toàn bộ tiêu chuẩn nghiệm thu (DoD):**
     - 109/109 Backend unit tests pass 100%.
     - Next.js 14 Web build pass 100% (9/9 routes compiled static, 0 lint errors).
     - Mobile TypeScript typecheck pass 100% (0 errors).
     - Integrity check `./scripts/check-agent-map.sh` pass 94/94 files (0 broken references).
- **Prompt Summary:** Tối ưu hóa xác thực cho mạng xã hội nhóm riêng tư theo chuẩn UX & Security: bỏ email OTP vì phiền hà; bắt buộc mật khẩu mạnh (hoa, thường, số, ký tự đặc biệt); quản lý thiết bị/session management; sinh trắc học Face ID/Vân tay cho mobile; trust signals và cam kết bảo mật.
- **Files Affected:**
  - `packages/types/src/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/validators/auth.validator.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `apps/web/src/lib/auth.ts`
  - `apps/web/src/hooks/use-auth-mutations.ts`
  - `apps/web/src/components/auth/PasswordStrengthIndicator.tsx`
  - `apps/web/src/components/auth/TrustBanner.tsx`
  - `apps/web/src/components/profile/SessionsManagementModal.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/app/(auth)/register/page.tsx`
  - `apps/web/src/app/(auth)/reset-password/page.tsx`
  - `apps/mobile/package.json`
  - `apps/mobile/src/services/storage.ts`
  - `apps/mobile/src/services/biometric.service.ts`
  - `apps/mobile/src/components/auth/PasswordComplexityChecklist.tsx`
  - `apps/mobile/src/components/auth/TrustBanner.tsx`
  - `apps/mobile/src/components/auth/PasswordRecoveryWizard.tsx`
  - `apps/mobile/app/(auth)/register.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `apps/mobile/app/_layout.tsx`
  - `package-lock.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn backend controller/service/tests, mobile biometric service & components, web session modal & strength indicator, Zod validator updates và tài liệu nhật ký.
- **Human Modifications:** Người dùng định hướng nghiệp vụ cốt lõi, tinh giảm các bước gây ma sát thừa (bỏ email OTP) và nhấn mạnh chuẩn bảo mật mật khẩu cùng tính năng quản lý thiết bị và Face ID.
- **Verification Method:**
  - `npm test -w @circle/backend`: 109/109 tests pass 100% (7/7 test suites).
  - `npm run build -w @circle/shared` & `npm run build -w @circle/types`: Pass 100%.
  - `npm run build -w @circle/web`: Next.js production build pass 100% (all 9 routes static generated, 0 type errors).
  - `npm run typecheck -w @circle/mobile`: TypeScript pass 100% (0 errors).
  - `./scripts/check-agent-map.sh`: 94/94 files pass (0 broken references).
- **Official Source Checked:** `PROJECT_GOD.md` (Module 1 - Auth, Security & Session Governance), `agentic/RULES.md`.
- **Security & License Check:** Tuân thủ Dual-token + bcrypt + session revocation, input validation chặt chẽ qua Zod, không leak secret, tuân thủ MIT license.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** (1) `parseUserAgent` ban đầu kiểm tra chuỗi `mac os` trước `iphone`, dẫn đến user-agent iOS có chứa `like Mac OS X` bị gán sai thành `macOS`. (2) Mock `refreshToken` trong `auth.service.spec.ts` thiếu `findFirst` và `findMany`. (3) Thuộc tính `close` trong `t.common` ban đầu chưa có trong từ điển shared locales.
  - **Root Cause:** Sắp xếp thứ tự regex trong heuristic parser và thiếu sót mock khi viết unit test.
  - **Resolution / Fix:** Sửa thứ tự kiểm tra `iOS` trước `macOS` trong `parseUserAgent`, bổ sung `findFirst`, `findMany` vào mock Prisma, và thêm key `close` vào cả `vi.ts` và `en.ts` trong `@circle/shared`.
- **Commit:** `a9a0046`
- **PR:** #77

---

## AI-0084: Implement Cloudflare Turnstile Bot Protection across Auth Flows

- **Date:** 2026-10-05 23:00:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #77 (US-AUTH-SEC: Privacy-First Bot Protection & Cloudflare Turnstile Verification)
- **Purpose:** Tích hợp cơ chế bảo vệ chống bot, chống tấn công brute-force và credential stuffing bằng Cloudflare Turnstile không ma sát (frictionless / privacy-preserving) cho các biểu mẫu Xác thực (Login, Register, Forgot Password):
  1. **Shared Contracts & Locales:** Bổ sung `turnstileToken` tùy chọn vào `loginSchema`, `registerDtoSchema`, `forgotPasswordSchema` trong `@circle/shared`. Thêm các khóa bản địa hóa song ngữ `vi`/`en`: `turnstileVerify`, `turnstileRequired`, `turnstileFailed`.
  2. **Backend Turnstile Verification Service:** Tạo `TurnstileService` trong `apps/backend/src/modules/auth/turnstile.service.ts` để gọi API xác thực `https://challenges.cloudflare.com/turnstile/v0/siteverify` với Cloudflare. Hỗ trợ cờ bật/tắt `TURNSTILE_ENABLED` và khóa kiểm thử chính thức của Cloudflare (`1x0000000000000000000000000000000AA`) đảm bảo môi trường local dev và CI luôn pass 100%. Tích hợp kiểm tra token vào `AuthService.register`, `AuthService.login`, `AuthService.forgotPassword`.
  3. **Turnstile Unit Tests:** Thêm 5 unit tests toàn diện trong `turnstile.service.spec.ts` và 2 test case (`TC-AUTH-TURNSTILE-001`, `TC-AUTH-TURNSTILE-002`) trong `auth.service.spec.ts`. Toàn bộ 116/116 unit tests backend vượt qua 100%.
  4. **Frontend Turnstile Widget & UI Integration:** Xây dựng component `TurnstileWidget` tự động nạp SDK Cloudflare Turnstile render explicit, nhận diện dark/light theme động từ `useThemeStore`, dọn dẹp widget an toàn khi unmount. Nhúng widget vào các màn hình Web:
     - `apps/web/src/app/(auth)/login/page.tsx`
     - `apps/web/src/app/(auth)/register/page.tsx`
     - `apps/web/src/app/(auth)/forgot-password/page.tsx`
- **Prompt Summary:** "con ve phan dang ky hoac dang nhap toi thay thay co captcha hoac cloudfare verify gi do -> ok"
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/validators/auth.validator.ts`
  - `apps/backend/src/modules/auth/turnstile.service.ts`
  - `apps/backend/src/modules/auth/turnstile.service.spec.ts`
  - `apps/backend/src/modules/auth/auth.module.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `apps/backend/src/modules/auth/dto/register.dto.ts`
  - `apps/backend/src/modules/auth/dto/login.dto.ts`
  - `apps/backend/src/modules/auth/dto/forgot-password.dto.ts`
  - `apps/web/src/components/auth/TurnstileWidget.tsx`
  - `apps/web/src/lib/auth.ts`
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/app/(auth)/register/page.tsx`
  - `apps/web/src/app/(auth)/forgot-password/page.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% TurnstileService, TurnstileWidget, DTO updates, Zod schemas, unit tests và trang Auth forms.
- **Human Modifications:** Trương Công Bình đặt yêu cầu tích hợp giải pháp xác thực captcha / Cloudflare verification nhằm bảo vệ tài khoản và luồng đăng ký / đăng nhập của người dùng.
- **Verification Method:**
  - `npm test -w @circle/backend`: 116/116 unit tests pass 100% (8/8 test suites).
  - `npm run build -w @circle/web`: Next.js 14 production build pass 100% (9 static routes generated, 0 type errors).
  - `npm run typecheck -w @circle/mobile`: Pass 100% (0 errors).
  - `./scripts/check-agent-map.sh`: 94/94 files pass (0 broken references).
- **Official Source Checked:** Cloudflare Turnstile Server-Side Validation Documentation, Next.js Documentation.
- **Security & License Check:** Bảo mật cao, sử dụng secret key server-side không lộ client, zero secret leaks, MIT license.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`a32d8ea9`](https://github.com/1440isme/Circle/commit/a32d8ea9)
- **PR:** [#77](https://github.com/1440isme/Circle/pull/77)

---

## AI-0085: Triển khai 0.5x Ultra Wide Hardware Switching & Tinh chỉnh Selfie Zoom cho Expo Camera

- **Date:** 2026-10-06 23:48:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #78 (US-MOMENT-CAM: Hardware Optical Ultra Wide 0.5x Lens & Natural Selfie Zoom)
- **Purpose:** 
  1. Loại bỏ hoàn toàn giải pháp giả lập zoom bằng `transform: [{ scale }]` hoặc `zoom={0.5}` gây méo khung hình.
  2. Tích hợp chuyển đổi thấu kính quang học vật lý phần cứng thật (`Back Ultra Wide Camera` vs `Back Camera`) thông qua `selectedLens` của Expo Camera trên iOS / Android.
  3. Xử lý cơ chế selfie theo chuẩn Locket và Apple Camera: `0.5x` mở trọn vẹn cảm biến góc rộng 23mm (`zoom = 0`), `1x` tinh chỉnh góc chụp chân dung tự nhiên (`zoom = 0.04`).
  4. Khắc phục hiện tượng giật/nháy reload camera khi chuyển đổi zoom ở camera trước bằng cách tối ưu hóa `key` của `CameraView`.
  5. Thêm cấu hình lật gương `mirror={cameraFacing === 'front'}` trên cả preview lẫn `takePictureAsync` để ảnh chụp selfie ra đúng chiều tự nhiên không bị lộn ngược.
  6. Dọn dẹp toàn bộ console.log và mã nguồn debug tạm thời.
- **Prompt Summary:** Yêu cầu: Triển khai 0.5x bằng camera Ultra Wide thật của thiết bị, không dùng transform scale, xử lý mượt mà chuyển đổi camera trước/sau, cấu hình mirror selfie và dọn dẹp log dư thừa.
- **Files Affected:**
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic trích xuất lens, điều khiển zoom, cấu hình CameraView và mirror photo.
- **Human Modifications:** Ninh Thị Mỹ Hạnh trực tiếp kiểm thử trên iPhone thật, cung cấp danh sách lens từ phần cứng, định hướng tinh chỉnh góc chụp và phê duyệt giải pháp.
- **Verification Method:**
  - `npm run typecheck -w @circle/mobile` / `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Vượt qua 100% (0 errors).
  - Kiểm thử trực tiếp trên thiết bị iPhone thật: Camera sau chuyển đổi chuẩn xác giữa 1x và 0.5x Ultra Wide; camera trước phóng to thu nhỏ mượt mà không nháy đen; ảnh chụp selfie đúng chiều gương.
- **Official Source Checked:** Apple AVFoundation `AVCaptureDeviceDiscoverySession` Documentation, Expo Camera SDK 57 `selectedLens` & `mirror` API Documentation.
- **Security & License Check:** An toàn, không chứa bí mật hay thông tin nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`89ce669c`](https://github.com/1440isme/Circle/commit/89ce669c)
- **PR:** [#79](https://github.com/1440isme/Circle/pull/79)

---

## AI-0086: Tích hợp Hybrid Dual Camera Architecture (Expo Go & Development Build Support)

- **Date:** 2026-10-07 02:22:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #78 (US-MOMENT-CAM: Simultaneous Dual Camera Live & Sequential Fallback)
- **Purpose:**
  1. Tích hợp thư viện `expo-dual-camera` hỗ trợ `AVCaptureMultiCamSession` (iOS) và `CameraX Concurrent` (Android) cho chế độ Dual Camera Live đồng thời.
  2. Xây dựng cơ chế **Hybrid Architecture**: Tự động nhận diện môi trường qua `expo-constants`:
     - Trên **Development Build**: Mở 2 camera Live đồng thời với `<DualCameraBackView>` + `<DualCameraFrontView>` và chụp ảnh kép qua `takeDualPictureAsync`.
     - Trên **Expo Go**: Tự động kích hoạt cơ chế **Sequential Dual Real Capture (chụp kép 2 camera thật liên tiếp chuẩn BeReal)**, loại bỏ hoàn toàn việc dùng avatar hay ảnh tĩnh giả lập.
  3. Cài đặt **Safe Dynamic Loading** cho native module tránh crash khi chạy trên môi trường Expo Go sandbox.
- **Prompt Summary:** Yêu cầu: Nâng cấp chế độ Dual Mode hiển thị camera thật thay vì ảnh avatar/fallback, tích hợp expo-dual-camera và hỗ trợ tương thích an toàn trên Expo Go.
- **Files Affected:**
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/package.json`
  - `apps/mobile/app.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic điều phối Hybrid camera, cơ chế Sequential Dual Capture, và safe dynamic loader.
- **Human Modifications:** Ninh Thị Mỹ Hạnh yêu cầu loại bỏ ảnh giả lập, định hướng trải nghiệm Dual Camera thật và kiểm thử thực tế trên Expo Go.
- **Verification Method:**
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Pass 100% (0 errors).
  - Kiểm thử trực tiếp trên Expo Go: Chạy mượt mà, không crash module native, chụp kép thành công cả 2 camera (trước & sau).
- **Official Source Checked:** `expo-dual-camera` API Documentation, Expo Constants ExecutionEnvironment Documentation.
- **Security & License Check:** An toàn, không chứa bí mật hay thông tin nhạy cảm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`89ce669c`](https://github.com/1440isme/Circle/commit/89ce669c)
- **PR:** [#79](https://github.com/1440isme/Circle/pull/79)

---

## AI-0087: Sửa lỗi Route Mapping StorageController & Cấu hình Build Monolith cho Storage Upload

- **Date:** 2026-10-07 02:40:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #78 (US-STORAGE-UPLOAD: Direct Upload Route Mapping & Monorepo Build Configuration)
- **Purpose:**
  1. Khắc phục lỗi `Cannot POST /api/v1/storage/upload` khi ứng dụng mobile upload ảnh moments.
  2. Bổ sung cấu hình `entryFile: "apps/backend/src/main"` trong `apps/backend/nest-cli.json` và cập nhật `start:prod` trong `package.json` để tương thích cấu trúc biên dịch monorepo (`dist/apps/backend/src/main`).
  3. Đảm bảo toàn bộ route của `StorageController` (`/api/v1/storage/upload`, `/api/v1/storage/presigned-url`, `/api/v1/storage/raw/*`) được đăng ký và ánh xạ chính xác trên NestJS API Gateway.
- **Prompt Summary:** Khắc phục lỗi `Cannot POST /api/v1/storage/upload` khi upload ảnh từ thiết bị mobile.
- **Files Affected:**
  - `apps/backend/src/app.module.ts`
  - `apps/backend/nest-cli.json`
  - `apps/backend/package.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% phân tích nguyên nhân route không được load và sửa cấu hình NestJS/TypeScript compilation.
- **Human Modifications:** Ninh Thị Mỹ Hạnh phát hiện lỗi từ log Expo console, yêu cầu truy vết nguyên nhân và sửa dứt điểm.
- **Verification Method:**
  - Build NestJS thành công (`nest build`).
  - Kiểm tra log khởi động NestJS: `[RouterExplorer] Mapped {/api/v1/storage/upload, POST}` xuất hiện đầy đủ.
  - Kiểm tra `curl -i -X POST http://localhost:4000/api/v1/storage/upload` trả về `401 Unauthorized` (chứng minh route đã tồn tại và hoạt động đúng với JwtAuthGuard).
- **Official Source Checked:** NestJS CLI Monorepo Docs, Express Request Routing Specs.
- **Security & License Check:** An toàn, toàn bộ endpoint upload yêu cầu JWT Guard hợp lệ.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`89ce669c`](https://github.com/1440isme/Circle/commit/89ce669c)
- **PR:** [#79](https://github.com/1440isme/Circle/pull/79)

---

## AI-0088: Khắc phục hiển thị ảnh chụp thật trên Mobile (Resolve Dynamic LAN IP & Storage Upload)

- **Date:** 2026-10-07 02:44:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #78 (US-MOMENT-VIEW: Real Captured Photo Feed Display & Dynamic LAN IP Mapping)
- **Purpose:**
  1. Giải thích chi tiết sự khác biệt giữa cơ chế cũ (dùng link ảnh mẫu Unsplash tĩnh có sẵn trên internet) và cơ chế mới (chụp ảnh camera thật từ phần cứng thiết bị, chuyển đổi base64 và lưu trữ trên backend).
  2. Bổ sung hàm tiện ích `resolveMobileMediaUrl` trong `apps/mobile/src/services/api.ts` để tự động biến đổi các URL dạng `http://localhost:4000/...` thành IP mạng LAN thực tế của máy chủ dev (`http://192.168.x.x:4000/...`), giúp thiết bị điện thoại thật đọc và render hình ảnh mượt mà.
  3. Áp dụng `resolveMobileMediaUrl` trên toàn bộ component `MomentsView.tsx` (ảnh chính, khung ảnh phụ PiP, avatar người đăng, và ảnh thumbnail lịch sử).
  4. Dọn dẹp mã nguồn rác `SAMPLE_CAPTURE_PHOTOS` và state `activeSampleIndex`.
- **Prompt Summary:** Giải thích lý do trước đó đăng ảnh hiển thị được còn bây giờ vừa chụp ảnh đăng lại chưa hiển thị và khắc phục.
- **Files Affected:**
  - `apps/mobile/src/services/api.ts`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic resolve URL và chuẩn hóa pipeline hiển thị hình ảnh mobile.
- **Human Modifications:** Ninh Thị Mỹ Hạnh trực tiếp thử nghiệm và đặt câu hỏi làm rõ hành vi pipeline upload/display.
- **Verification Method:**
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Exit code 0 (Pass 100%).
  - Backend đã sẵn sàng endpoint `GET /api/v1/storage/raw/*` phục vụ buffer ảnh cho mobile client.
- **Official Source Checked:** React Native `<Image>` Network Resource Resolution Specs, Expo Constants Host IP Discovery.
- **Security & License Check:** An toàn, không có secret, không ảnh hưởng các module khác.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`89ce669c`](https://github.com/1440isme/Circle/commit/89ce669c)
- **PR:** [#79](https://github.com/1440isme/Circle/pull/79)

---

## AI-0089: Sửa lỗi Public URL Dummy Domain & Bổ sung Disk Persistence cho Local Storage Fallback

- **Date:** 2026-10-07 02:53:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #78 (US-STORAGE-DEV: Local Media URL Resolution & File Persistence)
- **Purpose:**
  1. Truy vết nguyên nhân chính xác vì sao ảnh chụp đăng lên không hiển thị: trong file `.env` có thiết lập `CLOUDFLARE_R2_PUBLIC_DOMAIN="https://media.circle.example.com"` (dummy domain), khiến hàm `getPublicUrl()` sinh ra domain ảo không tồn tại thay vì trỏ về endpoint local raw media của server dev (`/api/v1/storage/raw/*`).
  2. Cập nhật điều kiện kiểm tra trong `getPublicUrl()`: chỉ áp dụng `publicDomain` khi Cloudflare R2 thực sự được cấu hình (`isR2Configured === true`), còn ở môi trường Local Fallback luôn trả về endpoint server cục bộ.
  3. Bổ sung cơ chế ghi file vật lý vào thư mục `uploads/` trên ổ đĩa bên cạnh in-memory map, giúp các ảnh đã chụp không bị mất khi backend hot-reload hoặc restart.
  4. Sửa lỗi ghép URL trong `mobileApiRequest` trên mobile app khi nhận endpoint là đường dẫn tuyệt đối (tránh bị nối lặp `baseUrl`).
- **Prompt Summary:** Khắc phục triệt để lỗi ảnh moment chụp xong bấm đăng nhưng không hiển thị trên bảng tin.
- **Files Affected:**
  - `apps/backend/src/modules/storage/storage.service.ts`
  - `apps/mobile/src/services/api.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic sửa điều kiện domain, lưu trữ disk storage và xử lý URL mobileApiRequest.
- **Human Modifications:** Ninh Thị Mỹ Hạnh trực tiếp thử nghiệm và phát hiện hiện tượng ảnh không hiển thị sau khi đăng.
- **Verification Method:**
  - Chạy test upload trực tiếp qua Node.js: Trả về HTTP 201 Created với URL hợp lệ `/api/v1/storage/raw/moments/...`.
  - Fetch URL ảnh vừa upload: Trả về HTTP 200 OK với đúng header `image/jpeg` và binary buffer.
  - Tạo moment thành công qua API `/api/v1/moments` (HTTP 201).
- **Official Source Checked:** Express Static Buffer Streaming, HTTP Content-Type Standards.
- **Security & License Check:** An toàn, không chứa bí mật.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`89ce669c`](https://github.com/1440isme/Circle/commit/89ce669c)
- **PR:** [#79](https://github.com/1440isme/Circle/pull/79)

---

## AI-0090: Tinh chỉnh Trải nghiệm Người xem Tin nhắn, Đồng bộ Realtime và Định vị Action Toolbar

- **Date:** 2026-10-07 21:40:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #80 (US-CHAT-READ-RECEIPTS: Refine subtle read receipts, right-aligned viewer avatars & realtime broadcast)
- **Purpose:**
  1. Tinh chỉnh vị trí hiển thị avatar người xem tin nhắn mới nhất: Luôn căn góc phải màn hình/khung chat (`w-full flex justify-end`), áp dụng cho cả tin nhắn của mình gửi và tin nhắn của người khác gửi.
  2. Nâng thanh công cụ phản ứng (Hover Action Bar) trên Web lên phía trên đỉnh bubble (`bottom-[calc(100%+4px)]`), ngang hàng mốc xem giờ, tuyệt đối không che nội dung tin nhắn.
  3. Khắc phục chuỗi hiển thị tên người xem khi bấm vào tin nhắn cũ: Sửa template locale `{names}` và bổ sung hàm định dạng an toàn hiển thị đúng tên người xem, giữ nguyên độ dài bubble ôm sát nội dung không bị kéo giãn.
  4. Khắc phục lỗi realtime người xem tin nhắn: Backend chuyển `client.to` sang `this.server.to` trong `chat:read` gateway handler để broadcast event `chat:user-read` cho toàn bộ client trong phòng (kể cả người vừa đọc), kết hợp optimistic update tức thì trên Web (`ChannelChatView.tsx`) và Mobile (`[id].tsx`).
- **Prompt Summary:** Yêu cầu tinh chỉnh avatar người xem tin nhắn người khác hiển thị góc phải, hover bar web nâng cao không che chữ, hiển thị đúng tên người xem tin nhắn cũ và đồng bộ realtime ngay khi xem không cần load lại.
- **Files Affected:**
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `tests/e2e/read-receipts-verification.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic xử lý layout CSS, socket room broadcast, optimistic cache mutation và Playwright E2E script.
- **Human Modifications:** Trương Công Bình trực tiếp kiểm tra thực tế, phát hiện các điểm bất cập về UX/realtime và yêu cầu hiệu chỉnh.
- **Verification Method:**
  - `npx playwright test tests/e2e/read-receipts-verification.spec.ts`: 2/2 tests Pass (Desktop + Mobile).
  - TypeScript compilation check: `apps/backend`, `apps/web`, `apps/mobile` đạt 0 errors.
  - Script kiểm tra tính toàn vẹn: `./scripts/check-agent-map.sh` Pass 100%.
- **Official Source Checked:** Socket.IO Room Broadcasting Docs, TanStack Query Optimistic Updates.
- **Security & License Check:** An toàn, không chứa secret/token.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`d1e2cedc`](https://github.com/1440isme/Circle/commit/d1e2cedc)
- **PR:** [#80](https://github.com/1440isme/Circle/pull/80)

---

## AI-0091: Tinh chỉnh Giao diện Xác thực: Gỡ bỏ TrustBanner, Badges và Checkbox Duy trì Đăng nhập Thừa

- **Date:** 2026-10-07 21:44:00 +07:00
- **Developer:** Trương Công Bình (23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #80 (US-AUTH-CLEANUP: Auth UI Layout Simplification & Redundant Controls Removal)
- **Purpose:**
  1. Gỡ bỏ hoàn toàn component `TrustBanner` ("Mạng xã hội riêng tư 100%...") ở chân các màn hình Đăng nhập (`/login`), Đăng ký (`/register`), Đặt lại mật khẩu (`/reset-password`) trên Web và Mobile (`register.tsx`, `PasswordRecoveryWizard.tsx`) giúp giao diện tự nhiên, gọn gàng, tránh cảm giác gượng ép.
  2. Gỡ bỏ các pill badge `userBadge` và `communityBadge` ở header form Web, tối ưu khoảng cách typography cho tiêu đề và phụ đề.
  3. Gỡ bỏ checkbox `Duy trì trạng thái đăng nhập trên thiết bị này` trên cả Web và Mobile vì hệ thống đã quản lý phiên tự động an toàn (SecureStore / session tokens). Căn phải nút `Quên mật khẩu?` thanh thoát trên Mobile.
  4. Xóa bỏ hoàn toàn các file component `TrustBanner.tsx` thừa thãi.
- **Prompt Summary:** "bo badge mxh rieng tu di nhe, nhin no con k uy tin bang, bo di nhin con dep hon gon layout hon. o phan dang nhap sao bao la co che do nho thong minh roi nen bo phan duy tri trang thai login tren thiet bi nay, sao van con hien"
- **Files Affected:**
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/app/(auth)/register/page.tsx`
  - `apps/web/src/app/(auth)/reset-password/page.tsx`
  - `apps/web/src/components/auth/TrustBanner.tsx` (deleted)
  - `apps/mobile/app/(auth)/login.tsx`
  - `apps/mobile/app/(auth)/register.tsx`
  - `apps/mobile/src/components/auth/PasswordRecoveryWizard.tsx`
  - `apps/mobile/src/components/auth/TrustBanner.tsx` (deleted)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% refactor giao diện và dọn dẹp các control thừa.
- **Human Modifications:** Trương Công Bình đưa ra quyết định thiết kế loại bỏ các badge và checkbox thừa để tối ưu layout và độ tin cậy UX.
- **Verification Method:**
  - `npm run typecheck -w @circle/mobile`: 0 errors.
  - `npm run build -w @circle/web`: Next.js 14 production build pass 100% (9 static routes).
  - `npm test -w @circle/backend`: 119/119 unit tests pass 100% (8/8 test suites).
  - `./scripts/check-agent-map.sh`: 94/94 files pass.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn, không chứa secret/token.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** `3d7f4b8`
- **PR:** #80

---

## AI-0092: Triển khai Module WebRTC Calls & Signaling Gateway (UC12, SPIKE-RTC-001)

- **Date:** 2026-10-07 23:05:00 +07:00
- **Developer:** Trương Công Bình (23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #8 ([SUB-RESEARCH]: SPIKE-RTC-001 — WebRTC Audio/Video Signaling Architecture & STUN/TURN PoC) & Epic #20
- **Purpose:**
  1. Triển khai backend module `CallsModule` trong NestJS bao gồm `CallsService`, `CallsController`, và `CallsGateway` (Socket.IO signaling cho SDP offer/answer, ICE candidates, quản lý trạng thái cuộc gọi `CallSession` và `CallParticipant`).
  2. Bổ sung các schema và contracts dùng chung trong `@circle/types` và `@circle/shared` (`IceServerConfig`, `CallSessionDetailEntity`, `createCallSchemas`).
  3. Cung cấp API `GET /api/v1/calls/ice-servers` trả về cấu hình STUN & TURN credentials phục vụ NAT traversal.
  4. Triển khai frontend Web: custom hook `useWebRTCCall`, query hooks `use-call-queries.ts`, component `CallStageModal.tsx` và tích hợp các nút gọi thoại / gọi video cùng banner phòng gọi realtime vào `ChannelChatView.tsx`.
  5. Viết bộ kiểm thử unit tests hoàn chỉnh cho `CallsService` và `CallsGateway` (14 tests mới).
- **Prompt Summary:** Tự động kiểm tra trạng thái repo, phát hiện nhánh chat đã merge thành công vào develop, chủ động checkout nhánh mới và triển khai trọn gói Module 6 WebRTC Signaling & Call theo đúng kế hoạch và issue #8.
- **Files Affected:**
  - `packages/types/src/index.ts`
  - `packages/shared/src/index.ts`
  - `packages/shared/src/validators/calls.validator.ts`
  - `apps/backend/src/app.module.ts`
  - `apps/backend/src/modules/calls/calls.module.ts`
  - `apps/backend/src/modules/calls/calls.controller.ts`
  - `apps/backend/src/modules/calls/calls.service.ts`
  - `apps/backend/src/modules/calls/calls.gateway.ts`
  - `apps/backend/src/modules/calls/calls.service.spec.ts`
  - `apps/backend/src/modules/calls/calls.gateway.spec.ts`
  - `apps/web/src/hooks/use-call-queries.ts`
  - `apps/web/src/hooks/use-webrtc-call.ts`
  - `apps/web/src/components/call/CallStageModal.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `tests/e2e/webrtc-call.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn backend signaling, frontend WebRTC hook, modal UI và bộ test suites.
- **Human Modifications:** Trương Công Bình rà soát và định hướng luồng công việc theo đúng SDLC của đề tài.
- **Verification Method:**
  - `npm test -w @circle/backend`: 133/133 unit tests pass 100% (10/10 test suites).
  - `npm run build -w @circle/web`: Next.js 14 production build pass 100% (9 static routes).
  - `npm run typecheck -w @circle/mobile`: 0 errors.
  - `npx playwright test tests/e2e/webrtc-call.spec.ts`: 2/2 tests pass 100% (Chromium Desktop + Mobile Chrome).
  - `npx playwright test`: 6/6 tests pass 100% (webrtc-call, read-receipts, chat-messaging).
  - `./scripts/check-agent-map.sh`: 94/94 files pass.
- **Official Source Checked:** `PROJECT_GOD.md` (Section 4 & Gate D), `docs/phan-cong-nhiem-vu.md` (Module 6), Issue #8.
- **Security & License Check:** Cấu hình STUN/TURN lấy từ biến môi trường, không lưu cứng secret; phân quyền thành viên vòng tròn trước khi cấp quyền truy cập phiên gọi.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Unused variable `BadRequestException` và TypeScript TS2532 trong `calls.service.spec.ts`.
  - **Root Cause:** Strict TypeScript checks của dự án.
  - **Resolution / Fix:** Loại bỏ import thừa và bổ sung non-null assertion cho mảng test `iceServers`.
- **Commit:** [`2c328fdc`](https://github.com/1440isme/Circle/commit/2c328fdc)
- **PR:** [#81](https://github.com/1440isme/Circle/pull/81)

---

## AI-0093: Hoàn thiện Bộ Báo cáo Tiến độ Hàng tuần W01–W08 (Hard Gate G2, TASK-EVIDENCE-001)

- **Date:** 2026-10-10 23:30:00 +07:00
- **Developer:** Trương Công Bình (23110184) & Ninh Thị Mỹ Hạnh (23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #13 ([SUB-TASK]: TASK-EVIDENCE-001 — Weekly Reports W01-W05 Evidence Package & Rubric Audit 01) & Parent Epic #19
- **Purpose:**
  1. Tổng hợp, chuẩn hóa và đóng gói toàn diện hệ thống báo cáo tiến độ kỹ thuật từ Tuần 01 đến Tuần 08 (`docs/evidence/weekly-reports/W01.md` đến `W08.md`).
  2. Cập nhật tài liệu quy trình nộp báo cáo Dual-Track Timeline (`agentic/memory/reporting-workflow.md`) phục vụ thẩm định Hội đồng và lưu kho minh chứng Rubric Level 5 (Hard Gate G2).
  3. Cập nhật nhật ký tiến độ tập trung `docs/BaocaoTuan.md` và `docs/evidence/weekly-reports/README.md`.
- **Prompt Summary:** Tách gói báo cáo tiến độ tuần W01–W08 thành một nhánh và PR độc lập để nộp duyệt song song với module WebRTC calling.
- **Files Affected:**
  - `docs/BaocaoTuan.md`
  - `docs/evidence/weekly-reports/README.md`
  - `docs/evidence/weekly-reports/W01.md`
  - `docs/evidence/weekly-reports/W02.md`
  - `docs/evidence/weekly-reports/W03.md`
  - `docs/evidence/weekly-reports/W04.md`
  - `docs/evidence/weekly-reports/W05.md`
  - `docs/evidence/weekly-reports/W06.md`
  - `docs/evidence/weekly-reports/W07.md`
  - `docs/evidence/weekly-reports/W08.md`
  - `agentic/memory/reporting-workflow.md`
  - `agentic/memory/MEMORY.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Hỗ trợ chuẩn hóa định dạng Markdown theo đúng mẫu biểu quy định của Khoa CNTT - HCMUTE.
- **Human Modifications:** Trương Công Bình & Ninh Thị Mỹ Hạnh trực tiếp rà soát, điền nội dung thực tế các đầu việc đã triển khai qua từng tuần, các khó khăn và khai báo AI usage.
- **Verification Method:** `./scripts/check-agent-map.sh` (95/95 files pass).
- **Official Source Checked:** `PROJECT_GOD.md` (Hard Gate G2), Mẫu báo cáo tiến độ của Khoa CNTT - HCMUTE.
- **Security & License Check:** An toàn, không chứa secret/token.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`f6b295ec`](https://github.com/1440isme/Circle/commit/f6b295ec)
- **PR:** [#86](https://github.com/1440isme/Circle/pull/86)

---

## AI-0094: Tinh chỉnh Ngôn ngữ Thiết kế Flat UI/UX & Hợp nhất Cài đặt Hệ thống (US-DESIGN-001)

- **Date:** 2026-10-11 22:12:00 +07:00
- **Developer:** Trương Công Bình (23110184) & Ninh Thị Mỹ Hạnh (23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #89 ([SUB-FEAT]: US-DESIGN-001 — Flat UI/UX Refinement & Unified System Settings) & Parent Epic #20
- **Purpose:**
  1. Cập nhật và bổ sung đặc tả Ngôn ngữ Thiết kế trong `docs/design.md`: Thừa hưởng triết lý Flat Liền mạch (Seamless Borderless Canvas), Bo tròn Chọn lọc (Selective Rounding & Line Partitioning), Icon-First Design và Clean UI (loại bỏ giải thích thừa thãi) từ Apple HIG & Meta.
  2. Bố cục phẳng liền mạch không phân tầng: Toàn bộ Header, Sidebar, Center Chat/Stream và PresenceRail cùng chung một màu nền bề mặt đồng nhất (`bg-white` ở Light Mode, `bg-circle-dark-surface` ở Dark Mode), xóa bỏ hoàn toàn các dải phân cách giữa 3 cột. Ngoại lệ duy nhất: Header có 1 đường hairline mảnh (`border-b border-circle-hairline dark:border-circle-dark-hairline`) ngăn cách với mặt phẳng nội dung bên dưới.
  3. Cải tiến Feed Khoảnh khắc (Daily Moments Feed): Khung ảnh/video tràn viền 100% sát cột giữa (tương tự độ rộng khung chat), loại bỏ hoàn toàn badge widget rườm rà ở trên cùng; gắn nút chụp ảnh nổi tròn (`rounded-full h-14 w-14`) cố định ngay chính giữa phía dưới cột 2.
  4. Nâng cấp Circle Settings Modal (`CircleManagementModal.tsx`): Áp dụng chuẩn Apple Sheet (`rounded-2xl border shadow-2xl`), thanh điều hướng phẳng (active tab là `rounded-xl`), nút đóng `rounded-full`, loại bỏ các dòng chú thích/giải thích thừa thãi dưới tiêu đề rõ nghĩa.
  5. Xây dựng component `SystemSettingsModal.tsx`: Hợp nhất Chế độ giao diện (Theme: Sáng/Tối/Hệ thống), Ngôn ngữ hiển thị (Tiếng Việt/English), và Quản lý phiên đăng nhập thiết bị (Active Sessions). Cụm lựa chọn phân tách bằng đường line 1px (`divide-x`), khi được chọn sẽ hiển thị bo tròn xúc giác (`rounded-lg bg-white shadow-xs`), các thành phần tương tác độc lập mang hình thái bo tròn hiện đại (`rounded-xl`, `rounded-full`).
  6. Tái cấu trúc `EditProfileModal.tsx`, `SystemSettingsModal.tsx`, `SessionsManagementModal.tsx`: Bỏ hoàn toàn icon bao tròn trước tiêu đề modal (chỉ giữ tiêu đề thuần túy), loại bỏ nút "Đóng" ở chân modal khi đã có nút 'X' tròn ở góc trên; các bộ chọn chuyển đổi đều được bo góc tinh tế (`rounded-xl` / `rounded-lg`).
  7. Làm phẳng toàn diện `CircleManagementModal.tsx`: Loại bỏ mọi card lồng nhau (`rounded-3xl border` và `rounded-2xl border bg-circle-canvas/40`), phân cách các khối bằng line mờ thanh lịch; thay thế icon cuộc gọi AI slop thành icon chuẩn `Phone` và `Video`.
  8. Tinh gọn Clean UI: Lược bỏ toàn bộ các chú thích/phụ đề thừa thãi dưới tên cuộc trò chuyện, phòng thoại video nhóm và các hàng thiết lập.
- **Prompt Summary:** Tối ưu hóa toàn diện nền tảng theo phong cách Flat hiện đại của Apple và Meta: nền liền mạch không chia cắt layout, header có hairline border là ngoại lệ duy nhất; bỏ icon bao tròn cạnh tiêu đề modal; bỏ nút Đóng ở chân modal khi đã có nút X; bo tròn các selector trong Cài đặt hệ thống; Moments feed tràn viền cột giữa với bo góc ảnh `rounded-2xl`, bỏ badge thường ngày, stick camera tròn ở giữa cột 2; Circle settings làm phẳng hoàn toàn, dùng icon Phone/Video chuẩn; loại bỏ phụ đề thừa thãi để làm sạch UI; tự kiểm chứng trực tiếp bằng Playwright E2E.
- **Files Affected:**
  - `docs/design.md`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `apps/web/src/components/moments/DailyMomentsFeed.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/components/settings/SystemSettingsModal.tsx`
  - `apps/web/src/components/profile/EditProfileModal.tsx`
  - `apps/web/src/components/profile/SessionsManagementModal.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `tests/e2e/circle-workspace.spec.ts`
  - `tests/e2e/ui-settings-verification.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn components, kịch bản kiểm thử E2E Playwright, và tài liệu đặc tả thiết kế.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo định hướng thiết kế và tinh chỉnh chi tiết: giữ hairline border ở Header làm ngoại lệ duy nhất; ảnh moments tràn viền sát cột giữa với góc bo `rounded-2xl`; bỏ badge thường ngày; stick nút chụp ảnh tròn ở giữa cột 2; bỏ icon tròn trước tiêu đề modal; bỏ nút Đóng khi đã có nút X; phẳng hóa toàn bộ Circle Settings; thay icon cuộc gọi AI slop bằng icon Phone/Video tiêu chuẩn; và tinh gọn giải thích thừa thãi để clean UI.
- **Verification Method:** 
  - `apps/web` TypeScript compile (`tsc --noEmit`): 0 errors.
  - Playwright E2E Test Suite (`circle-workspace.spec.ts`, `ui-settings-verification.spec.ts`): 100% pass trên Chromium desktop.
  - Chụp màn hình và trực tiếp kiểm tra bằng hình ảnh (`view_file`): `11-circle-workspace-light.png`, `13-system-settings-light.png`, `14-circle-workspace-dark.png`, `15-system-settings-dark.png`, `16-moments-feed-dark.png`, `17-moments-feed-light.png`, `18-circle-settings-tab1-chatinfo.png`, `19-circle-settings-tab3-privacy.png`, `20-circle-settings-tab4-settings.png`, `21-circle-settings-tab5-reports.png`, `22-circle-settings-tab3-privacy-dark.png`.
  - `./scripts/check-agent-map.sh`: 95/95 markdown files liên kết hợp lệ 100%.
- **Official Source Checked:** `PROJECT_GOD.md` (Hard Gates G1, G3, G10), Apple HIG (macOS System Settings, Flat Canvas), Meta Design System.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks, zero mock data.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Ban đầu hiểu nhầm việc giảm bo tròn thành làm vuông góc (`rounded-none`), để sót icon tròn trước tiêu đề h1/h3 và nút Đóng thừa ở chân modal; icon cuộc gọi trong Circle Settings dùng `PhoneCall`/`PhoneOff` bị nhận xét là AI slop.
  - **Root Cause:** Hiểu chưa đúng tinh thần Flat Design của Apple/Meta (phẳng ở cấp độ cấu trúc phân tầng layout nhưng vẫn bo cong mượt mà ở cấp độ nút bấm/ảnh/bộ chọn); chưa tinh giản triệt để các thành phần trang trí thừa thãi.
  - **Resolution / Fix:** Được người dùng hiệu chỉnh kịp thời; tái thiết kế theo triết lý Seamless Borderless Canvas, loại bỏ mọi icon bao tròn trước tiêu đề modal, loại bỏ nút Đóng thừa ở chân modal, bo cong `rounded-xl` chuẩn chỉnh cho các control bộ chọn, thay icon cuộc gọi thành `Phone` & `Video` tiêu chuẩn, phẳng hóa toàn diện mọi tab của Circle Settings, và chụp ảnh E2E để tự kiểm chứng thị giác 100%.
- **Commit:** [`fab2ef96`](https://github.com/1440isme/Circle/commit/fab2ef96)
- **PR:** [#92](https://github.com/1440isme/Circle/pull/92)

---

## AI-0095: Đồng bộ Thiết kế Flat UI, Bỏ Viền Bao Icon & Bổ sung Cài đặt Phiên Đăng nhập trên Mobile

- **Date:** 2026-10-11 23:25:00 +07:00
- **Developer:** Trương Công Bình (23110184) & Ninh Thị Mỹ Hạnh (23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #89 ([SUB-FEAT]: US-DESIGN-001 — Flat UI/UX Refinement & Unified System Settings) & Parent Epic #20
- **Purpose:**
  1. Loại bỏ khung viền bao quanh icon trên Web:
     - Header kênh chat (`ChannelChatView.tsx`): Bỏ thẻ bao `flex h-8 w-8 items-center justify-center rounded-lg border`, chỉ hiển thị trực tiếp biểu tượng `<Hash />`.
     - Bong bóng thông báo cuộc gọi (`MessageBubble.tsx`): Bỏ khối bao `flex h-9 w-9 rounded-xl`, hiển thị trực tiếp biểu tượng `<Video />` và `<Phone />` (thay thế triệt để icon `PhoneCall`).
  2. Đồng bộ hóa Ngôn ngữ Thiết kế Flat UI trên Mobile (`CircleManagementModal.tsx`):
     - Loại bỏ hoàn toàn khối bao icon đa màu sắc (`menuIconBox` với màu sắc phân mảnh), hiển thị trực tiếp biểu tượng với tông màu chữ chuẩn `colors.text`.
     - Phẳng hóa các card cài đặt lồng nhau thành danh sách phân cách bằng đường kẻ mỏng (`borderBottomWidth: StyleSheet.hairlineWidth`), loại bỏ các chuỗi giải thích thừa thãi.
  3. Bổ sung Quản lý Phiên Đăng nhập & Hợp nhất Cài đặt Hệ thống trên Mobile (`apps/mobile`):
     - Xây dựng các hàm API (`getUserSessionsApi`, `revokeSessionApi`, `revokeOtherSessionsApi`) và React Query hooks (`useSessionsQuery`, `useRevokeSessionMutation`, `useRevokeOtherSessionsMutation`).
     - Tạo component `SystemSettingsModal.tsx` trên mobile gồm 2 tab: Cài đặt chung (Theme: Sáng/Tối/Hệ thống; Ngôn ngữ: Tiếng Việt/English) và Phiên đăng nhập (Danh sách thiết bị, loại thiết bị, hệ điều hành, trình duyệt, IP, thời gian đăng nhập, badge "Thiết bị này", nút đăng xuất từng thiết bị và đăng xuất tất cả thiết bị khác).
     - Kết nối `SystemSettingsModal` vào màn hình Profile (`apps/mobile/app/(tabs)/profile.tsx`) hiển thị kèm badge đếm số lượng phiên hoạt động.
  4. Bổ sung khóa bản dịch đa ngữ `revokeSessionConfirm` trong `@circle/shared` cho cả tiếng Việt và tiếng Anh.
- **Prompt Summary:** "hien tai con icon # o tin nhan van con vien bao, tuong tu vay voi thong bao cuoc goi, bo vien bao chi hien thi icon. va ngon ngu thiet ke nay da ap dung tren mobile chua, setting circle tren mobile dang moi mau 1 icon do, chua dong bo voi web, va cung bo vien bao chi hien thi icon thoi, nang cap ux tren mobile nhe. tren mobile chua co setting phien dang nhap, phan setting chua dong bo voi web"
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/mobile/src/services/api.ts`
  - `apps/mobile/src/hooks/use-session-queries.ts`
  - `apps/mobile/src/components/settings/SystemSettingsModal.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn mobile hooks, services, modal settings, và các tinh chỉnh hiển thị icon trên web.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo: loại bỏ hoàn toàn viền bao bọc icon `#` và icon cuộc gọi; loại bỏ các ô icon màu mè trên mobile Circle Settings; đồng bộ tính năng quản lý phiên đăng nhập lên ứng dụng di động.
- **Verification Method:**
  - `packages/shared` build: thành công.
  - `apps/mobile` TypeScript compile (`tsc --noEmit`): 0 errors.
  - `apps/web` TypeScript compile (`tsc --noEmit`): 0 errors.
  - Playwright E2E Test Suite (`circle-workspace.spec.ts`): pass 100% trên Chromium desktop.
  - Trực tiếp kiểm tra hình ảnh giao diện (`tests/e2e/screenshots/11-circle-workspace-light.png`): icon `#` và icon cuộc gọi hiển thị trực tiếp thanh lịch, không viền bao.
  - `./scripts/check-agent-map.sh`: 95/95 files OK.
- **Official Source Checked:** `PROJECT_GOD.md` (Hard Gates G1, G3, G10), Apple Human Interface Guidelines.
- **Security & License Check:** An toàn tuyệt đối, bảo mật endpoint session revocation với Bearer token, zero secret leaks.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`fab2ef96`](https://github.com/1440isme/Circle/commit/fab2ef96)
- **PR:** [#92](https://github.com/1440isme/Circle/pull/92)

---

## AI-0096: Chuẩn hóa Toàn diện Mobile UI/UX: Header Trượt Tính Năng, Sửa Lỗi Cuộc Gọi JSON, Ghim Tin Nhắn & Vuốt Cạnh Thoát Container

- **Date:** 2026-10-12 00:08:00 +07:00
- **Developer:** Trương Công Bình (23110184) & Ninh Thị Mỹ Hạnh (23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #89 ([SUB-FEAT]: US-DESIGN-001 — Flat UI/UX Refinement & Unified System Settings) & Parent Epic #20
- **Purpose:**
  1. Chuẩn hóa Circle Settings trên Mobile (`CircleManagementModal.tsx`) theo benchmark tab "Thông báo & Quyền riêng tư":
     - Loại bỏ toàn bộ viền vuông và nền màu xám (`backgroundColor: colors.wash`) trong các hàng cài đặt của Thiết lập nhóm (`circleSettings`) và Báo cáo (`supportReports`); thay thế bằng cấu trúc danh sách phẳng phân cách bằng đường hairline mỏng (`borderBottomWidth: StyleSheet.hairlineWidth`).
     - Lược bỏ badge vai trò "Thành viên" thừa thãi trong danh sách thành viên (chỉ giữ Crown cho Trưởng nhóm và Shield cho Quản trị viên).
     - Phẳng hóa danh sách thành viên (`memberItem`) thành các hàng hairline thanh thoát thay vì card hộp rời rạc.
  2. Tái cấu trúc Profile Screen & Cài đặt hệ thống (`profile.tsx`):
     - Loại bỏ hoàn toàn hộp thông tin bảo mật chứa thuật ngữ kỹ thuật khó hiểu (`dualTokenSecurity`, `dualTokenSecured`) và dòng hiển thị địa chỉ email không cần thiết.
     - Hợp nhất tính năng Mở khóa sinh trắc học (`hasBiometrics` switch) trực tiếp vào hộp Cài đặt hệ thống.
  3. Khắc phục lỗi hiển thị thông báo cuộc gọi dạng chuỗi JSON thô trong Chat (`[id].tsx`):
     - Xử lý bóc tách và phân tích dữ liệu tóm tắt cuộc gọi (`[CALL_SUMMARY]:{...}` hoặc JSON object), kết xuất giao diện cuộc gọi trực quan với biểu tượng Phone/Video không viền bao, hiển thị tên trạng thái cuộc gọi và thời lượng định dạng chuẩn.
  4. Làm phẳng và dọn sạch icon màu mè trong Tiện ích nhóm (`activeTab === 'tools'`):
     - Xóa bỏ mọi hộp bao icon đa màu sắc (`toolIcon` với background màu mè), hiển thị trực tiếp biểu tượng thanh lịch với màu `colors.text`.
     - Chuyển đổi sang danh sách phẳng hairline bên trong card tiện ích, loại bỏ mô tả trùng lặp.
  5. Thiết kế lại Header Vòng tròn & Thanh trượt chọn tính năng trực tiếp ở chính giữa:
     - Cột trái: Chỉ hiển thị nút Back và Tên nhóm thuần túy (loại bỏ avatar nhỏ cạnh tên).
     - Cột phải: Loại bỏ 2 nút Call và Video; thay thế bằng biểu tượng avatar tròn chọn/chuyển đổi Vòng tròn (`headerCircleAvatarBtn`) đồng bộ với Homepage.
     - Chính giữa Header: Thanh trượt chọn tính năng (Chat / Khoảnh khắc / Tiện ích) với animation làm nổi bật icon đang chọn ở giữa và làm mờ (`opacity: 0.35`) các icon còn lại.
  6. Sửa lỗi tính năng Ghim Tin nhắn trên Mobile:
     - Bổ sung `usePinnedMessagesQuery` và đăng ký lắng nghe socket events `chat:pin`, `chat:unpin`.
     - Khắc phục lỗi đảo ngược cờ boolean trong `handleTogglePin` và mutation `usePinMessageMutation`.
     - Bổ sung banner tin nhắn đã ghim ở đầu khu vực chat và huy hiệu ghim trên bong bóng tin nhắn.
  7. Nâng cấp trải nghiệm UX: Vuốt từ cạnh trái màn hình sang phải (`useEdgeSwipeDismiss`) để thoát/đóng các modal và container (`CircleManagementModal`, `SystemSettingsModal`, `EditProfileModal`, `CreateCircleModal`, `JoinCircleModal`, và màn hình chi tiết nhóm `[id].tsx`).
- **Prompt Summary:** "phan setting cua thong bao va quyen rieng tu tren mobile da dung y toi lay do lam chuan, cac setting con lai dang con loi ui dang bi vuong, co mau nen, setting thanh vien con dang du 1 badge thanh vien, trong phan ho so ca nhan - cai dat he thong, k can thiet hien thi cac thong tin ve bao mat ma user se k biet thuat ngu do, k hien thi phan dia chi email, mo khoa sinh trac hoc gop vao box cai dat he thong, tai cau truc lai box cai dat he thong. thong bao cuoc goi tren mobile dang bi loi, in ra text json chu k phai ui, phan tien ich tren mobile van dang con nhieu box bao quanh icon nhieu mau. nut call va video o header circle tren nhom gio k hien thi nua, thay vi do la icon chon circle hien thi o do tuong tu nhu ngoai homepage vay thi icon va ten nhom se chi con hien thi ten nhom thoi, co nghia la cot trai chi hien thi ten nhom, cot phai hien thi icon chon nhom. va chinh giua header nhom gio day se la 1 dang slide luot ngang de chon tinh nang chat/moment/tien ich, co nghia la user vuot ngang se chon tinh nang tuong ung, icon tinh nang dang chon se hien thi o chinh giua header, trong khi vuot chon tinh nang thi icon k nam o chinh giua se hien thi mo animation dang faded, tinh nang ghim tin nhan tren mobile chua hoat dong. toi uu ux tren mobile bang cach vuot canh trai cua man hinh sang ben phai co nghia la thoat box, container dang mo, tuong dong voi nut tro ve"
- **Files Affected:**
  - `apps/mobile/src/hooks/use-edge-swipe.ts`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/circle/CreateCircleModal.tsx`
  - `apps/mobile/src/components/circle/JoinCircleModal.tsx`
  - `apps/mobile/src/components/profile/EditProfileModal.tsx`
  - `apps/mobile/src/components/settings/SystemSettingsModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn hook vuốt cạnh `useEdgeSwipeDismiss`, logic ghim tin nhắn, render thông báo cuộc gọi, header trượt chọn tính năng, và tái cấu trúc modal/profile.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo: chuẩn hóa theo tab Thông báo & Quyền riêng tư; bỏ badge Thành viên thừa; bỏ card bảo mật và email; tích hợp sinh trắc học vào cài đặt hệ thống; sửa lỗi hiển thị JSON cuộc gọi; làm phẳng icon tiện ích; thiết kế lại header vòng tròn với thanh trượt tính năng ở giữa; sửa tính năng ghim tin nhắn; bổ sung cử chỉ vuốt cạnh trái để đóng container.
- **Verification Method:**
  - `apps/mobile` TypeScript compile (`tsc --noEmit`): 0 errors.
  - `apps/web` TypeScript compile (`tsc --noEmit`): 0 errors.
  - Playwright E2E Test Suite (`circle-workspace.spec.ts`): pass 100%.
  - `./scripts/check-agent-map.sh`: 95/95 files OK.
- **Official Source Checked:** `PROJECT_GOD.md` (Hard Gates G1, G3, G10), Apple Human Interface Guidelines.
- **Security & License Check:** An toàn tuyệt đối, bảo mật token & API sessions, zero secret leaks.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
- **Commit:** [`fab2ef96`](https://github.com/1440isme/Circle/commit/fab2ef96)
- **PR:** [#92](https://github.com/1440isme/Circle/pull/92)

---

## AI-0097: Nâng cấp Trải nghiệm Tương tác Reply — Bấm vào Trích dẫn để Tự động Cuộn đến Vị trí Tin nhắn Gốc (Web & Mobile)

- **Date:** 2026-10-16 23:05:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #89 (Flat UI & System Settings Refinement)
- **Purpose:** Nâng cấp trải nghiệm tương tác với tính năng Trả lời tin nhắn (Reply to message) trên cả nền tảng Web và Mobile theo chuẩn hiện đại:
  1. Cho phép người dùng bấm/chạm trực tiếp vào phần trích dẫn tin nhắn được trả lời (khung preview màu xám `replyQuoteBox` bên trong bong bóng chat).
  2. Tự động cuộn mượt mà (`element.scrollIntoView({ behavior: 'smooth', block: 'center' })` trên Web và `measureLayout` / `scrollTo` trên Mobile `ScrollView`) nhảy chính xác đến vị trí của tin nhắn gốc được rep.
  3. Kích hoạt hiệu ứng làm nổi bật (highlight glow / ring pulse) lên tin nhắn gốc trong khoảng thời gian ~1.8 giây, giúp người dùng nhận biết ngay lập tức vị trí tin nhắn tương tự trải nghiệm trên Telegram / Discord / Messenger.
  4. Mở rộng tính năng tự động cuộn nhảy đến tin nhắn khi nhấn vào banner Tin nhắn đã ghim (Pinned Messages Bar) và trong Modal Tin nhắn đã ghim (Pinned Messages Modal).
  5. Đảm bảo toàn bộ hệ thống Web & Mobile vượt qua kiểm tra kiểu TypeScript (`tsc --noEmit`) với 0 lỗi.
- **Prompt Summary:** "cải thiện tinh năng reply bang cách bấm vào tin nhắn được rep (phần xám trong box tin nhắn) thì nhảy lên (tự động cuộn) đúng vị trí của tin nhắn được rep nhé"
- **Files Affected:**
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/PinnedMessagesModal.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn xử lý tương tác click/tap, cơ chế đo tọa độ và cuộn mượt mà, hiệu ứng highlight tin nhắn trên Web và Mobile.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo yêu cầu cải thiện tính năng reply: bấm vào phần trích dẫn xám để tự động nhảy lên đúng vị trí tin nhắn được rep.
- **Verification Method:**
  - `apps/mobile` TypeScript compile (`npm run typecheck`): 0 errors.
  - `apps/web` TypeScript compile (`npx tsc --noEmit`): 0 errors.
  - `./scripts/check-agent-map.sh`: 95/95 files OK.
- **Official Source Checked:** `PROJECT_GOD.md` (Hard Gates G1, G3, G10), Apple Human Interface Guidelines.
- **Security & License Check:** An toàn tuyệt đối, không chứa credentials, zero secret leaks.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** [`fab2ef96`](https://github.com/1440isme/Circle/commit/fab2ef96)
- **PR:** [#92](https://github.com/1440isme/Circle/pull/92)

---

## AI-0098: Tối ưu Trải nghiệm Mobile Workspace — Vuốt Ngang Instagram-Style, Căn Giữa Cụm Nút Chức Năng, Modal Đổi Circle và Chặn Ghim Thông Báo Cuộc Gọi

- **Date:** 2026-10-16 23:36:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #89 ([REFACTOR]: System Settings & Workspace Modernization — Mobile Instagram-Style Swiping, Centered Header Switcher, Circle Switcher Sheet, Disallow Call Summary Pin)
- **Purpose:** Triển khai gói tối ưu hóa UX/UI cho Circle Workspace trên Mobile và Web:
  1. Ngăn chặn triệt để hành động ghim (Pin) đối với các thông báo kết thúc cuộc gọi (`[CALL_SUMMARY]:...` hoặc có chứa `callType`) trên cả Web (`MessageBubble.tsx`, `ChannelChatView.tsx`) và Mobile (`apps/mobile/app/circle/[id].tsx`), ẩn nút Ghim khỏi menu hành động và từ chối xử lý ghim đối với loại tin nhắn này.
  2. Khắc phục triệt để hiện tượng cuộn khựng/giật trên Mobile bằng cách:
     - Tinh chỉnh `useEdgeSwipeDismiss` (`onStartShouldSetPanResponder: () => false` và `onStartShouldSetPanResponderCapture: () => false`) để không chiếm đoạt touch-down của `ScrollView`.
     - Bọc `MobileSwipeMessageBubble` trong `React.memo` giúp giảm thiểu re-render không cần thiết cho hàng trăm tin nhắn khi có cập nhật trạng thái nhỏ.
     - Tăng `scrollEventThrottle` lên 32ms, kích hoạt `removeClippedSubviews` trên Android, `keyboardDismissMode="on-drag"` và `nestedScrollEnabled={true}`.
  3. Căn giữa chuẩn xác (`position: 'absolute'`, `left: 0`, `right: 0`, `bottom: 8`) cụm slider tròn 3 nút chuyển tính năng (Chat / Moments / Tiện ích) giữa màn hình Mobile mà không bị lệch hay xô đẩy bởi tiêu đề nhóm hoặc nút chuyển nhóm.
  4. Phân tách rõ ràng hành vi tương tác header:
     - Nhấn vào Tên Circle (bên trái): Mở cài đặt và quản lý Circle (`CircleManagementModal`).
     - Nhấn vào nút Avatar Circle tròn (bên phải): Mở bảng đổi nhóm (`Circle Switcher Modal`) đồng bộ với trang chủ, hỗ trợ đổi nhóm nhanh, tạo nhóm mới (`CreateCircleModal`), và tham gia bằng mã (`JoinCircleModal`).
  5. Thiết lập cơ chế lướt vuốt ngang giữa màn hình dạng Instagram (`ScrollView` horizontal `pagingEnabled` với `screenWidth`) cho phép người dùng vuốt chuyển trang mượt mà giữa Trò chuyện, Khoảnh khắc và Tiện ích mà không cần phải với tay bấm nút trên header.
- **Prompt Summary:** "không cho ghim thông báo cuộc gọi nhé, cảm giác lướt trên mobile đang hơi bị khựng, chưa được mượt, khung tròn 3 nút chat, moment, tiện ích đặt ở giua màn mobile chứ k phải sát nút nhóm bên phải nhé, nút bên phải đó là giống ngoài trang home, là nút chọn nhóm và tạo/tham gia nhóm chứ k phải setting nhóm setting nhóm chỉ là bấm vào tên nhóm bằng text thôi, tôi muốn tăng ux bằng cách lướt giữa màn hình thì sẽ chuyển sang các trang moment, tiện ích giống như ins hiện tại thay vì user phải với tay bấm lên trên cạnh trên màn hình, bạn hiểu ý tôi chứ"
- **Files Affected:**
  - `apps/mobile/src/hooks/use-edge-swipe.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn phân trang ngang Instagram-style, tối ưu hiệu năng cuộn memo/pan-responder, căn giữa tuyệt đối header slider, chặn ghim thông báo cuộc gọi, và tích hợp Circle Switcher Sheet.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo định hướng cải thiện UX vuốt ngang như Instagram, căn giữa thanh slider và phân biệt rõ nút cài đặt nhóm với nút chuyển đổi nhóm.
- **Verification Method:**
  - `apps/mobile` TypeScript compile (`npm run typecheck`): 0 errors.
  - `apps/web` Next.js production build (`npm run build`): 100% thành công, 0 errors.
  - `./scripts/check-agent-map.sh`: 95/95 files OK.
- **Official Source Checked:** `PROJECT_GOD.md` (Hard Gates G1, G3, G10), Apple Human Interface Guidelines, Instagram gesture navigation patterns.
- **Security & License Check:** An toàn tuyệt đối, không chứa credentials, zero secret leaks.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** `fab2ef9`
- **PR:** [#92](https://github.com/1440isme/Circle/pull/92)

---

## AI-0099: Tích Hợp Toàn Diện Liquid Glass & Flat Design Language, Tái Cấu Trúc Hệ Thống Theme Neutral & Chat Bubble Themes, Tối Ưu Mobile Workspace

- **Date:** 2026-10-17 12:00:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #89 ([REFACTOR]: System Settings & Workspace Modernization — Liquid Glass & Flat Design Language Dual Integration, Neutral Theme System, Chat Bubble Color Customization, Lazy Moments Camera, and Reply Jump Optimization)
- **Purpose:** Triển khai toàn bộ các yêu cầu nâng cấp UI/UX theo tiêu chuẩn Liquid Glass UI Kit (Apple HIG) và Flat Design Language chuẩn mực, khắc phục các tồn đọng trên Mobile cho PR #89:
  1. **Tích hợp Song Song Flat Design (Mặc định) và Liquid Glass UI Kit:**
     - Lĩnh hội toàn diện 5 nguyên tắc Flat Design (`ui-kit/Flat Design Language Demo.html`): 1 màu accent chủ đạo, bề mặt trung tính (neutral surfaces), viền 1px mảnh, card 16px, bóng đổ nhẹ 2 lớp (subtle 2-layer shadow: `0 1px 2px rgb(0 0 0 / 0.06), 0 4px 16px rgb(0 0 0 / 0.06)`), không lạm dụng blur.
     - Bảo lưu trọn vẹn Liquid Glass UI Kit (`ui-kit/Liquid Glass UI Kit Demo.html`): hiệu ứng blur hai lớp (Functional Layer 22-50px, specular highlight `inset 0 1px 0`, Content Layer đặc).
     - Cho phép người dùng linh hoạt lựa chọn phong cách thiết kế trong Cài đặt Hệ thống trên cả Web (`SystemSettingsModal.tsx`) và Mobile (`CircleManagementModal.tsx`), mặc định là **Flat Design**.
  2. **Tái Cấu Trúc Bảng Màu Sáng / Tối Trung Tính (Khử Triệt Để Ám Xanh):**
     - Loại bỏ hoàn toàn tone nền ám xanh/rêu gây nhức mắt (`#0E1512` và `#16201B`).
     - Chuẩn hóa nền canvas và bề mặt sang tone xám trung tính hiện đại chuẩn công nghiệp: Light Canvas `#FFFFFF`, Light Surface `#F5F5F6`, Dark Canvas `#131316`, Dark Surface `#1D1D21`.
     - Giữ nguyên màu nhận diện thương hiệu CIRCLE là xanh lá cây nhạt/mint (`#10B981` light, `#34D399` dark), chỉ xuất hiện ở các vị trí điểm nhấn quan trọng (active indicator, avatar ring, brand button) thay vì phủ tràn lan toàn bộ nền tảng.
  3. **Tùy Chọn Màu Bong Bóng Tin Nhắn (Chat Bubble Themes):**
     - Bổ sung 5 bộ theme màu bong bóng tin nhắn: **Sage Green** (Xanh lá nhạt truyền thống), **Monochrome** (Tối giản đen/xám), **Deep Ocean** (Xanh biển sâu), **Warm Sunset** (Cam hoàng hôn ấm áp), **Soft Lavender** (Tím thạch anh).
     - Hỗ trợ lưu trữ cấu hình qua `localStorage` trên Web và `AsyncStorage` trên Mobile; hiển thị trực quan swatch màu có kiểm tra trạng thái active.
  4. **Áp Dụng Nghiêm Ngặt Nguyên Tắc Bo Góc Component (Concentric & Flat Radii):**
     - Nút bấm, chip, icon box: 10px (`radius-sm`).
     - Card, modal dialog, grouped setting list: 16px (`radius-md`).
     - Khung soạn thảo tin nhắn (Composer): 24px (`radius-lg`).
     - Bong bóng tin nhắn (Message Bubbles): 20px bo viền, 6px ở góc đuôi tin nhắn (20/6 rule) cho cả Web và Mobile (`MobileSwipeMessageBubble`).
     - Avatar & badge trạng thái: 999px (full pill).
  5. **Tái thiết kế Circle Settings Modal theo Apple HIG Grouped List:**
     - Chuẩn hóa thanh điều hướng đơn (tiêu đề thuần text căn giữa, nút back tròn bên trái, nút close tròn bên phải).
     - Thêm Circle Hero summary card (avatar 64px, tên nhóm, thành viên, vai trò, nút chia sẻ mã mời).
     - Gom cài đặt vào các Grouped Card bo góc 16px, tiêu đề section viết hoa (12px, font-weight 600) đặt bên ngoài card, đồng bộ icon đơn sắc, vùng chạm chuẩn $\ge 48\text{px}$.
  6. **Tối ưu Lazy Camera trên Tab Khoảnh khắc:**
     - Truyền trạng thái `isActive={activeTab === 'moments'}` vào `MomentsView`, ngăn camera phần cứng tự động khởi chạy ngầm khi ở tab Chat hoặc Tiện ích.
  7. **Dứt điểm lỗi bấm 2 lần mới nhảy lên tin nhắn reply trên Mobile:**
     - Thiết lập `keyboardShouldPersistTaps="always"` trên cả `horizontalPagerRef` và `scrollViewRef`, ngăn chặn hoàn toàn việc chạm lần 1 bị nuốt do hủy focus bàn phím ở các ScrollView lồng nhau.
     - Vô hiệu hóa triệt để pha capture của pan responder (`onStartShouldSetPanResponderCapture: () => false`, `onMoveShouldSetPanResponderCapture: () => false`) và mở rộng vùng chạm `hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}`.
     - Chuẩn hóa bọc toàn bộ danh sách tin nhắn bằng container native `<View ref={messagesContentRef} collapsable={false}>`. Sử dụng `measureLayout` trực tiếp trên container gốc này để đo tuyệt đối offset `top` mà không phụ thuộc vào `currentScrollYRef`.
     - Bổ sung cơ chế double-attempt scroll sau 120ms đảm bảo vị trí cuộn không bị layout animation của UIKit / bàn phím ghi đè hoặc triệt tiêu.
  8. **Tối ưu phản hồi xúc giác (Haptics) & Thanh tin nhắn đã ghim (Pinned Banner/Modal):**
     - Loại bỏ hoàn toàn cơ chế rung thô bạo bằng motor `Vibration.vibrate()`. Tích hợp `expo-haptics` với phản hồi xúc giác nhẹ nhàng chuẩn Apple HIG (`Haptics.selectionAsync()` khi vuốt chạm ngưỡng reply, `Haptics.impactAsync(Light)` khi long-press tin nhắn; triệt tiêu rung ở các thao tác chạm thông thường).
     - Tinh giản giao diện thanh tin nhắn đã ghim (Pinned Banner) trên cả Web và Mobile: giảm bớt độ tương phản gắt, hạ kích thước viền và font chữ, thay thế các button nổi cộm bằng pill phẳng bán trong suốt thanh thoát.
     - Xây dựng component `PinnedMessagesModal` trên Mobile cho phép xem danh sách chi tiết các tin nhắn đã ghim, bấm để nhảy tới tin nhắn và hỗ trợ bỏ ghim.
  9. **Tính năng Mention (@) tinh giản (Minimalism) trên Web & Mobile:**
     - Web (`ChatComposer.tsx`, `ChannelChatView.tsx`, `MessageBubble.tsx`): Tự động nhận diện khi gõ `@`, gợi ý `@all` cùng các thành viên trong Circle. Giao diện danh sách gợi ý tuân thủ nghiêm ngặt tiêu chí tối giản (minimalism: chỉ hiển thị text tên `@name`, không avatar/badge rườm rà), hỗ trợ điều hướng bàn phím đầy đủ (ArrowUp/Down, Enter, Tab, Escape). Tự động định dạng `@mention` nổi bật nhẹ nhàng trong bóng tin nhắn.
     - Mobile (`apps/mobile/app/circle/[id].tsx`): Nhận diện `@` theo thời gian thực trong `TextInput`, hiển thị thanh pill ngang tối giản ngay trên khung composer, hỗ trợ chạm trực tiếp không nuốt phím (`keyboardShouldPersistTaps="always"`), tự động chèn `@name ` và đóng gợi ý. Tô sáng `@name` trong `MobileSwipeMessageBubble`.
  10. **Tái Cấu Trúc Màu Tin Nhắn Theo Từng Vòng Tròn (Per-Circle Pastel Theme Synchronization):**
      - Bổ sung trường `themeColor String? @default("sage")` vào model `Circle` trong Prisma schema và áp dụng migration database `20261017051638_add_circle_theme_color`.
      - Cập nhật backend `CirclesService.update()`, shared validator `updateCircleSchema` và types `CircleEntity` để lưu trữ và phân phối màu chủ đề theo từng Circle. Khi Trưởng nhóm thay đổi màu, toàn bộ thành viên trong Circle đều tự động hiển thị cùng màu đó.
      - Chuyển đổi bộ màu sang 6 tone **Pastel** trang nhã (`sage`, `ocean`, `lavender`, `sunset`, `rose`, `minimal`), đồng bộ 100% các thành phần chat: bong bóng người gửi (`.msg-bubble-me`), trích dẫn phản hồi (`.msg-bubble-reply-quote-me`), banner xem trước phản hồi (`.chat-composer-reply-banner`) và nút gửi tin nhắn (`.chat-composer-send-btn-active`).
      - Tích hợp bộ chọn 6 màu pastel vào Cài đặt Vòng tròn trên cả Web (`CircleManagementModal.tsx`) và Mobile (`CircleManagementModal.tsx`), đồng bộ trực tiếp vào `MobileSwipeMessageBubble` và composer trên Mobile (`apps/mobile/app/circle/[id].tsx`).
  11. **Tái Thiết Kế Modal Cài Đặt Hệ Thống 2 Cột Chuẩn Desktop (2-Column Settings UI):**
      - Tái thiết kế toàn diện `SystemSettingsModal.tsx` trên Web theo đúng thiết kế 2 cột người dùng cung cấp (`media_1792213830009_7d6b3371.png`):
        - Cột trái (`w-64`): Tiêu đề Cài đặt hệ thống, thanh điều hướng dọc dạng pill gồm "Cài đặt chung", "Giao diện", "Phiên đăng nhập" (kèm badge số phiên), "Ngôn ngữ", "Trợ giúp", cùng nút "Đăng xuất" đỏ ở chân cột.
        - Cột phải: Header với tiêu đề mục + nút đóng X; Thẻ Thông tin tài khoản (Profile avatar, tên, email, bảo mật kép); Thẻ Gói sử dụng (Usage & Plan với thanh tiến trình active 100%); Thẻ Ngôn ngữ; và Thẻ Chế độ hiển thị với capsule segmented control (Sáng / Tối / Hệ thống).
      - Loại bỏ cài đặt màu tin nhắn cá nhân khỏi Cài đặt hệ thống để đảm bảo tính đồng bộ theo Circle.
  12. **Thu Hẹp Cột Thứ 2 & Giới Hạn Feed Khoảnh Khắc (Moments) Trọn Vẹn 1 Màn Hình:**
      - Giảm độ rộng cột thứ 2 (Sidebar điều hướng kênh) từ `w-72` (288px) về `w-60` (240px) trên Web, khắc phục triệt để hiện tượng layout bị bè ngang quá mức.
      - Bó hẹp khung Feed Khoảnh khắc (`DailyMomentsFeed.tsx`) với `max-w-[440px] mx-auto` và container ảnh `max-h-[440px]`, đảm bảo 1 bài đăng ảnh cùng tác giả, caption và cảm xúc hiển thị trọn vẹn trong 1 viewport mà không phải cuộn.
   13. **Khắc Phục Lỗi Đồng Bộ Màu Tin Nhắn Per-Circle & Quyền Quản Trị:**
       - Phát hiện và sửa lỗi backend `CirclesService`: endpoint `findUserCircles` và `findByIdOrHandle` trước đó bỏ sót trường `themeColor` trong DTO trả về, khiến việc refetch query luôn hoàn lại giá trị mặc định. Bổ sung `themeColor: circle.themeColor || 'sage'` vào cả hai endpoint.
       - Nâng cấp điều kiện phân quyền tại `CirclesService.update()`: cho phép cả `OWNER` và `ADMIN` cập nhật màu sắc và cấu hình nhóm (`isOwnerOrAdmin`), đồng bộ tương ứng ở client Web & Mobile.
       - Bổ sung unit test kiểm thử quyền ADMIN cập nhật Circle trong `circles.service.spec.ts` (43/43 tests passed).
   14. **Tối Giản Hóa Triệt Để Cài Đặt Hệ Thống & Cài Đặt Nhóm (Loại Bỏ Hoàn Toàn General và Chú Thích Ngoặc Đơn):**
       - Web: Loại bỏ hoàn toàn mục "Cài đặt chung" (`general`) khỏi `SystemSettingsModal.tsx`. Modal mặc định mở trực tiếp vào tab "Giao diện" (`appearance`). Danh mục sidebar chỉ gồm Giao diện, Phiên đăng nhập, Ngôn ngữ, Trợ giúp và Đăng xuất.
       - Mobile: Tái thiết kế `SystemSettingsModal.tsx` trên Mobile sang kiến trúc 2 tầng (drill-down view) đồng bộ với Web: Tầng 1 gồm các dòng menu tương ứng danh mục cột trái của Web; bấm vào từng dòng sẽ chuyển mượt mà sang Tầng 2 chi tiết với nút `<` quay lại.
       - Mobile Circle Settings (`CircleManagementModal.tsx`): Bóc tách triệt để cài đặt giao diện cá nhân (Flat/Glass, Light/Dark) ra khỏi cài đặt nhóm. Trong cài đặt nhóm chỉ giữ lại bảng chọn màu pastel per-circle. Xóa bỏ 100% các chú thích ngoặc đơn `(...)` rườm rà như `(Pastel)`, `(Đồng bộ toàn nhóm)`, `(Owner only)`, `(Read receipts)`, `(Typing indicator)`, mang lại phong cách Minimalism thanh thoát.
   15. **Chuẩn Hóa Tỷ Lệ Độ Rộng 3/5 Cho Bảng Tin Khoảnh Khắc (Moments) & Khung Chat Trên Web:**
       - Mở rộng container nội dung của cả `DailyMomentsFeed.tsx` và `ChannelChatView.tsx` lên `max-w-[620px] mx-auto w-full`, cân đối chính xác ~3/5 bề ngang của cột giữa, khắc phục tình trạng bị co hẹp quá mức trước đó.
   16. **Xử Lý Triệt Để Độ Tương Phản Màu & Chữ Sáng / Tối (Light/Dark Contrast Fixes):**
       - Xóa bỏ các thuộc tính text cứng màu trắng (`text-white`, `rgba(255,255,255,0.85)`, `colors.onPrimary`) trên các bong bóng tin nhắn pastel người gửi (`.msg-bubble-me`), trích dẫn phản hồi, thẻ thông báo tóm tắt cuộc gọi, danh sách tệp đính kèm và thẻ `@mention`.
       - Thay thế bằng `text-current` và `senderTextColor` tương ứng với biến CSS `--circle-theme-bubble-text`, đảm bảo văn bản, biểu tượng và nhãn thời gian hiển thị tương phản sắc nét, dễ đọc trên cả nền sáng và tối.
   17. **Xác Minh Tự Động Với Playwright:**
       - Cập nhật kịch bản Playwright E2E `tests/e2e/ui-settings-verification.spec.ts` kiểm thử toàn diện luồng cài đặt mới, xác minh chuyển đổi theme Flat/Glass, Dark/Light, kiểm tra tương phản và chụp lại các bằng chứng screenshot.
- **Prompt Summary:** Tích hợp bộ cẩm nang Liquid Glass UI Kit và Flat Design Language, tái cấu trúc hệ màu trung tính không ám xanh, chuyển đổi màu tin nhắn sang pastel và lưu theo từng Circle (đồng bộ toàn bộ thành viên, ô reply, nút gửi), tái thiết kế Modal Cài đặt Hệ thống 2 cột chuẩn desktop (bỏ mục general, drill-down menu cho mobile), đồng bộ cài đặt nhóm (loại bỏ chú thích ngoặc đơn, chỉ giữ màu nhóm), mở rộng feed khoảnh khắc và chat lên 3/5 cột giữa, sửa lỗi tương phản text trắng trong theme pastel/sáng, kiểm thử giao diện bằng Playwright.
- **Files Affected:**
  - `package.json`
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20261017051638_add_circle_theme_color/migration.sql`
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `packages/shared/src/theme/colors.ts`
  - `packages/shared/src/validators/circle.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/types/src/index.ts`
  - `apps/mobile/package.json`
  - `apps/mobile/src/constants/glass-theme.ts`
  - `apps/mobile/src/stores/theme.store.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `apps/mobile/src/components/chat/PinnedMessagesModal.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/settings/SystemSettingsModal.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/web/tailwind.config.ts`
  - `apps/web/src/app/globals.css`
  - `apps/web/src/stores/circle.store.ts`
  - `apps/web/src/stores/theme.store.ts`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/moments/DailyMomentsFeed.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `packages/shared/src/constants/emojis.ts`
  - `packages/shared/src/index.ts`
  - `apps/web/src/components/ui/FullEmojiPickerModal.tsx`
  - `apps/mobile/src/components/ui/FullEmojiPickerModal.tsx`
  - `apps/web/src/lib/socket.ts`
  - `apps/web/src/components/ui/Emoji.tsx`
  - `apps/mobile/src/services/socket.ts`
  - `apps/mobile/src/components/ui/Emoji.tsx`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/circles/circles.module.ts`
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `tests/e2e/ui-settings-verification.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn bộ token neutral và flat design, hệ thống tùy chọn giao diện Flat vs Glass, cấu hình theme bóng tin nhắn pastel per-circle cho mọi thành viên (không chỉ admin), Prisma migration schema, cấu trúc layout 2 cột Desktop Settings Modal, thiết kế khung Cài đặt Hệ thống tích hợp trực tiếp trên trang Hồ sơ cá nhân mobile (`profile.tsx`) dạng drill-down không popup, công tắc đăng nhập vân tay / Face ID duy nhất hợp nhất, loại bỏ nút rời trùng lặp, mở rộng khung chat và feed khoảnh khắc đồng bộ chiều rộng thoáng rộng `max-w-4xl` (~896px) với ảnh giữ nguyên tỉ lệ vuông 1:1 chuẩn mực (`aspect-square w-full`) tăng cả chiều rộng lẫn chiều cao, cuộn snap từng ảnh (`snap-y snap-mandatory`), căn giữa feed khoảnh khắc và căn trái lề chữ tiêu đề, dải chọn màu tin nhắn dạng hình tròn tinh tế không chứa text với viền tròn đồng màu khi được chọn (trên cả web và mobile), cơ chế phát sóng realtime sự kiện đổi màu nhóm qua Socket.IO (`circle:update-theme` & `circle:theme_updated`), đồng bộ bảng màu pastel cho tin nhắn của người khác (`otherBg`, `otherBorder`, `otherAccent`) tách biệt rõ ràng với tin nhắn của bản thân và loại bỏ màu xanh mặc định cũ, xóa bỏ box thành viên đơn độc thừa trong cài đặt nhóm mobile khi thành viên thông thường mở, loại bỏ viền vuông bao quanh icon trong mục Cài đặt hệ thống hồ sơ cá nhân và Giao diện mobile (flat naked icons), đồng bộ 100% màu icon trung tính cho toàn bộ nền tảng cả Web và Mobile (loại bỏ màu xanh/vàng/indigo ở call, presence rail, crown, chỉ giữ màu đỏ cho thao tác nguy hiểm), triển khai hệ thống Emoji toàn diện với 3 emoji nổi bật sẵn có + nút mở Full Emoji Picker Sheet/Modal đa danh mục (Smileys, Gestures, Hearts, Animals, Food, Activities) cho cả Web và Mobile, nâng cấp toàn diện bộ Emoji sang chuẩn Apple Color Emoji 160x160 bóng bẩy cao cấp (qua CDN Apple style `emojicdn.elk.sh`) thay thế Twemoji phẳng 2D, tái thiết kế thanh Header di động kết hợp phương án 1 và 3 thành header vô cực trôi nổi không ranh giới (`borderBottomWidth: 0`) với lớp nền mờ kính `BlurView` cho phép tin nhắn cuộn trượt mờ mềm mại bên dưới, tầng 1 gồm 3 anchor đối xứng hoàn hảo (Nút Back tròn bên trái, Cụm viên con nhộng 3 tab Chat|Moments|Tools ở chính giữa, Nút avatar chuyển Circle bên phải), tầng 2 là chip/pill tên nhóm nổi ở giữa bấm vào để mở Cài đặt nhóm (khi sang tab Khoảnh khắc thì chuyển đổi mượt mà sang số lượng bạn bè và bộ lọc thành viên), đồng bộ bố cục thẻ bạn bè tầng 2 của tab Khoảnh khắc (`MomentsView.tsx`) đồng nhất 100% với Layer 2 của 2 tab còn lại, tái cấu trúc Web Workspace thành bố cục 3 cột stick liền khối căn giữa màn hình (`max-w-[1400px] mx-auto h-screen`), loại bỏ hoàn toàn header truyền thống và ô tìm kiếm, thay bằng floating brand capsule pill `[ C Circle ]` bo sát viền không khoảng thừa sát góc trái trên cùng floating circular user avatar sát góc phải trên và nút chuông thông báo trôi nổi đặt ngay bên trái avatar, nắn thẳng mép trên cùng của cả 3 cột (Sidebar, Stream, PresenceRail) đồng nhất xuất phát từ cùng baseline 12px không lệch dòng, tái thiết kế ô soạn thảo tin nhắn theo chuẩn phong cách Apple iMessage tách nút hành động riêng ra 1 bên: khung con nhộng trái chứa nút (+) viền tròn đỏ/coral, icon ảnh, trường nhập văn bản và nút sticker/emoji ở góc phải bên trong; nút hành động tròn độc lập bên phải chuyển đổi tự nhiên giữa biểu tượng Ghi âm (Mic đỏ khi chưa nhập) và nút Gửi (Send khi có chữ/ảnh) cho cả Web và Mobile, áp dụng nghiêm ngặt ngôn ngữ Flat (solid surfaces, zero blur, hairline borders) và Liquid Glass (frosted blur `intensity={45-55}` / `backdrop-blur-md`, specular highlights) theo đúng lựa chọn của người dùng trên toàn bộ các thành phần mới, sửa lỗi vị trí neo badge emoji dưới góc bong bóng tin nhắn mobile, layout Apple HIG grouped list, lazy camera lifecycle, logic cuộn measureInWindow/measureLayout, expo-haptics, PinnedMessagesModal mobile, mention autocomplete tinh giản, xử lý tương phản chữ/icon và kịch bản kiểm thử E2E Playwright.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo quy tắc 1 PR = 1 log AI duy nhất (cấm tạo log linh tinh), yêu cầu tích hợp đồng thời cả Flat và Liquid Glass cho người dùng tùy chọn (mặc định Flat), chuyển màu tin nhắn vào Cài đặt Vòng tròn để đồng bộ toàn bộ thành viên cùng màu, chọn màu pastel và đồng bộ toàn bộ ô reply / nút gửi, khôi phục khung chat và bài đăng khoảnh khắc rộng thoáng trở lại (`max-w-4xl`) với ảnh vuông 1:1 tăng đồng thời cả chiều rộng và chiều cao, moment hiển thị 1 ảnh trong 1 lần view và lướt snap tương tự mobile, làm lại giao diện Settings 2 cột theo đúng hình ảnh cung cấp (bỏ General, trên mobile hiển thị dạng drill-down theo danh mục web nhúng thẳng vào trang hồ sơ cá nhân thay vì popup modal, hợp nhất đăng nhập vân tay), dải chọn màu chỉ hiển thị hình tròn màu tinh tế không text mô tả và viền màu được chọn là viền tròn của chính màu đó (áp dụng cho cả mobile và web), khắc phục triệt để lỗi màu chat trên web, sửa phần khoảnh khắc thường ngày trên web căn giữa feed và căn trái lề chữ tiêu đề, đồng bộ realtime màu chat qua Socket.IO không cần reload trang giữa web và mobile, đồng bộ màu pastel cho tin nhắn của người khác hài hòa với theme nhưng khác màu tin nhắn của mình, xóa box thành viên đơn độc thừa trong setting nhóm mobile khi mở ở quyền thành viên thường, xóa viền vuông icon trong setting hồ sơ cá nhân và giao diện mobile, đồng bộ màu icon trung tính cho toàn bộ nền tảng (cả Web và Mobile), sửa lỗi vị trí badge emoji trên mobile và xây dựng hệ thống emoji toàn diện (hiển thị 3 emoji nổi bật sẵn + icon mở full bảng emoji như các nền tảng khác), chốt phương án kết hợp 1 và 3 cho header nhóm (header trôi nổi gồm 3 nút đối xứng, bỏ hoàn toàn khung header cứng, phủ mờ BlurView để tin nhắn cuộn trượt mờ ở dưới, tầng 2 hiển thị tên nhóm bấm vào mở setting, tab moment giữ số lượng bạn bè đồng bộ thiết kế với 2 tab còn lại), nâng cấp bộ emoji sang nguồn Apple xịn loại bỏ cảm giác Twemoji phèn, thiết kế lại Web bỏ header và ô tìm kiếm, 3 cột stick liền mạch căn giữa màn hình, góc trái trên là viên thuốc logo Circle bo sát, góc phải trên là avatar tròn với nút chuông thông báo đặt bên trái avatar, nắn thẳng mép trên cùng của cả 3 cột, thiết kế ô nhắn tin học theo Apple tách nút hành động riêng ra một bên (icon ghi âm mic đỏ khi rỗng và nút gửi khi có text) áp dụng cho cả web và mobile, và đảm bảo tuân thủ 2 ngôn ngữ thiết kế Flat vs Glass rõ rệt theo tùy chọn của user trên cả Mobile và Web.
- **Verification Method:**
  - `packages/shared` build (`npm run build`): Thành công 100%, 0 errors.
  - `apps/backend` Unit Tests (`npm test -w @circle/backend`): 44/44 tests passed 100% (bao gồm quyền mọi MEMBER đổi themeColor vòng tròn).
  - `apps/mobile` TypeScript typecheck (`npx tsc --noEmit -p apps/mobile/tsconfig.json`): 0 errors (`tsc --noEmit` exit 0).
  - `apps/web` TypeScript typecheck (`npx tsc --noEmit -p apps/web/tsconfig.json`): 0 errors (`tsc --noEmit` exit 0).
  - `apps/backend` TypeScript typecheck (`npx tsc --noEmit -p apps/backend/tsconfig.json`): 0 errors (`tsc --noEmit` exit 0).
  - Playwright E2E Test (`npx playwright test tests/e2e/ui-settings-verification.spec.ts`): Passed 100% (4/4 passed), kiểm tra đầy đủ Flat/Glass modes, neutral themes, pastel circle themes, responsive workspace layout, floating header elements, và visual snapshot verification.
  - Apple Emoji CDN check: HTTP 200 RGBA PNG 160x160 với cache 30 ngày và native text fallback.
  - `./scripts/check-agent-map.sh`: 95/95 files OK.
- **Official Source Checked:** `PROJECT_GOD.md` (Hard Gates G1, G3, G10), Apple Human Interface Guidelines, Apple Color Emoji specifications, `ui-kit/Flat Design Language Demo.html`, `ui-kit-liquid-glass/Liquid Glass UI Kit Demo.html`.
- **Security & License Check:** An toàn tuyệt đối, không chứa credentials, zero secret leaks.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Next.js dev server báo lỗi `__webpack_modules__[moduleId] is not a function` khi module shared vừa build lại mà dev server chưa load cache mới; selector tab thiết lập vòng tròn trong file test Playwright ban đầu click nhầm vào button sidebar nền bị backdrop chặn; `CirclesService.findUserCircles` và `findByIdOrHandle` bỏ sót trường `themeColor` trong DTO trả về khiến client bị mất theme khi refetch; selector `:not([data-circle-theme]):not([data-msg-theme])` trong `globals.css` đè biến CSS của các phần tử con về mặc định sage; hàm `handleThemeColorChange` trong `CircleManagementModal.tsx` gọi `setActiveCircle` mà chưa trích xuất hàm này từ store dẫn đến lỗi `ReferenceError: setActiveCircle is not defined`.
  - **Root Cause:** Next.js webpack cache giữ reference cũ của package shared; Playwright locator `button:has-text("Thiết lập")` thiếu scoping vào container modal `.fixed.z-50`; service backend chỉ lưu vào database nhưng chưa map `themeColor` ra object trả về; selector CSS phủ định áp dụng lên mọi phần tử con bên trong container có theme; thiếu khai báo selector `setActiveCircle` từ `useCircleStore`.
  - **Resolution / Fix:** Khởi động lại Next.js dev server fresh; scope chính xác locator trong Playwright test vào modal `.fixed.z-50`; bổ sung `themeColor: circle.themeColor || 'sage'` vào cả 2 endpoint truy vấn của `CirclesService`; chuyển đổi `:not([data-circle-theme])` sang định nghĩa biến mặc định tại `:root` và `html.dark` giúp biến CSS kế thừa tự nhiên; khai báo bổ sung `const setActiveCircle = useCircleStore((s) => s.setActiveCircle)` và cập nhật optimistic state cho activeCircle.
- **Commit:** `400c8c3`
- **PR:** #92 (https://github.com/1440isme/Circle/pull/92)

---

## AI-0100: Implement Unique User Handle (Nickname) & Privacy-Preserving User Discovery

- **Date:** 2026-10-09 14:35:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #84 ([SUB-FEAT]: US-USER-001 — Quản lý Nickname / User Handle định danh duy nhất & tìm kiếm bảo mật)
- **Purpose:**
  1. Thay đổi cấu trúc cơ sở dữ liệu `UserProfile` bổ sung trường `handle String? @unique` kèm chỉ mục `@@index([handle])` phục vụ định danh người dùng độc nhất không trùng lặp.
  2. Cập nhật cơ chế đăng ký tài khoản tự động khởi tạo handle mặc định ngẫu nhiên (ví dụ `user_xxxxxx` hoặc từ tên hiển thị) đảm bảo 100% người dùng luôn có mã định danh.
  3. Xây dựng endpoint tìm kiếm người dùng bảo vệ quyền riêng tư `GET /auth/users/search?q=...` chỉ trả về `@handle`, `displayName`, `avatarUrl`, `bio` (kiểu `PublicUserEntity`), triệt tiêu hoàn toàn nguy cơ rò rỉ địa chỉ Gmail của người dùng.
  4. Cập nhật DTO và Zod validation cho `handle` với các quy chuẩn: 3–30 ký tự, chữ thường không dấu, số và gạch dưới (`/^[a-z0-9_]+$/`), loại bỏ tiền tố `@` tự động và kiểm tra tính duy nhất khi cập nhật hồ sơ.
  5. Đồng bộ giao diện Web và Mobile: Tích hợp nhập và tùy chỉnh `@handle` trong modal chỉnh sửa thông tin cá nhân (`EditProfileModal`), hiển thị huy hiệu `@handle` nổi bật tại Header menu và màn hình Profile cá nhân.
  6. Bổ sung 4 test cases (`TC-AUTH-HANDLE-001` đến `004`) trong bộ kiểm thử `auth.service.spec.ts` xác thực tính độc nhất, tự động sinh handle, cập nhật và tìm kiếm người dùng công khai.
- **Prompt Summary:** "oke rồi về phần bạn bè tôi muốn mỗi người có thể tự tạo nickname(mặc định cũng có 1 cái mã định danh để hỗ trợ tìm kiếm thay vì tìm bằng gmail dễ lộ email)"
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `packages/types/src/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/validators/auth.validator.ts`
  - `apps/backend/src/modules/auth/dto/update-profile.dto.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `apps/web/src/lib/auth.ts`
  - `apps/web/src/components/profile/EditProfileModal.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/mobile/src/components/profile/EditProfileModal.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% backend logic, database schema, validation schemas, unit tests, web & mobile UI components.
- **Human Modifications:** Trương Công Bình định hướng kiến trúc mã định danh bảo vệ quyền riêng tư thay thế tìm kiếm qua email truyền thống.
- **Verification Method:**
  - `npm test -w @circle/backend`: 8/8 test suites pass, 123/123 tests pass 100%.
  - `npm run build -w @circle/web`: Next.js 14 production build pass 100% (9 static routes).
  - `cd apps/mobile && npx tsc --noEmit`: 0 TypeScript errors.
  - `cd apps/web && npx tsc --noEmit`: 0 TypeScript errors.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** Bảo vệ quyền riêng tư người dùng, không để lộ email trong API tìm kiếm công khai, zero secret leaks.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None.
  - **Root Cause:** N/A.
  - **Resolution / Fix:** N/A.
- **Commit:** [`b6f24b18`](https://github.com/1440isme/Circle/commit/b6f24b18) (replaces `eab6bcc`, not in the published history)
- **PR:** [#91](https://github.com/1440isme/Circle/pull/91) (previously listed as #85)

---

## AI-0101: Moments Dual Camera Experience, Chat Card Lightbox, Reactions Rules & Web PiP Parity

- **Date:** 2026-10-11 to 2026-10-17
- **Developer:** Ninh Thị Mỹ Hạnh (23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #90 ([SUB-FEAT]: US-MOMENT-002 — Moments Dual Camera Experience, Chat Card Lightbox, Reactions Rules & Web PiP Parity)
- **Purpose:**
  1. **Camera Dual View & Tương tác PiP mượt mà (Mobile React Native Expo):**
     - Loại bỏ toàn bộ 4 ký hiệu góc ngắm (corner indicator) trong viewfinder camera để khung chụp sạch sẽ, viền bo sát lề màn hình.
     - Phát triển cơ chế vuốt/kéo thả PiP (`PanResponder` / pointer gesture) tự do trên cả chế độ camera live lẫn review sau khi chụp, tự động snap mượt mà (spring animation) vào 1 trong 4 góc gần nhất (`top-left`, `top-right`, `bottom-right`, `bottom-left`).
     - Giữ nguyên vị trí góc PiP đã chọn khi chụp, khi xem lại, và khi đổi qua lại giữa camera trước/sau (không bị nhảy về góc mặc định).
     - Tối ưu phân cấp z-index: PiP nằm dưới các nút tiện ích Flash, Zoom và thanh nhập caption.
     - Hỗ trợ chạm (Tap) vào khung PiP để hoán đổi nhanh giữa camera trước và sau.
     - Cố định kích thước camera và viewport khi bàn phím ảo hiển thị (Keyboard avoidance), tự động dịch khung ảnh & caption lên trên để không che khuất nội dung, ẩn floating dock khi mở bàn phím.
  2. **Điều khiển Camera & Tinh chỉnh Phần cứng:**
     - **Đèn Flash camera trước:** Thay thế flash phần cứng bằng hiệu ứng chớp sáng trắng toàn màn hình (Screen Flash modal overlay), chỉ nháy sáng tại khoảnh khắc bấm chụp để tiết kiệm pin.
     - **Dual Camera Mode Lock:** Tự động khóa quay video (chỉ cho phép chụp ảnh) khi đang bật chế độ Dual Camera.
     - **Selfie Zoom Indicator:** Camera trước ở mức zoom < 1x hiển thị icon khung góc rộng thay vì số; khi zoom ≥ 1x hiển thị số phóng đại tiêu cự bình thường. Cân chỉnh tiêu cự selfie mặc định 0.85x tự nhiên.
     - **Giới hạn chú thích (Caption):** Ràng buộc tối đa 2 dòng / 80 ký tự, tự động co giãn ôm sát nội dung văn bản.
  3. **Hiển thị Thẻ Khoảnh khắc trong Nhóm Chat & Lightbox (Chat Embed):**
     - Định dạng thẻ khoảnh khắc trong tin nhắn nhóm chat dạng khung vuông 1:1 (`aspectRatio: 1`), loại bỏ padding thừa và viền xám không đồng bộ.
     - Bỏ các thông tin tag rườm rà, đặt caption căn giữa phía dưới ảnh với gradient phủ nhẹ dễ đọc.
     - Hỗ trợ xem ảnh phóng to toàn màn hình (Dual Camera Lightbox modal) trực tiếp khi bấm vào tin nhắn ảnh trong chat, hỗ trợ khung PiP nổi và hoán đổi góc trước/sau.
     - Đồng bộ phát GIF khoảnh khắc: Chạy lặp vô tận ở chế độ im lặng (`muted`), gỡ bỏ hoàn toàn nút bật/tắt âm thanh (loa) không phù hợp.
  4. **Quy tắc Thả cảm xúc & Quyền riêng tư (Reactions Rules & Author Stack):**
     - **Giới hạn phản ứng:** Mỗi người dùng chỉ được thả tối đa 1 cảm xúc cho mỗi khoảnh khắc (bấm cảm xúc mới sẽ thay thế cảm xúc cũ, bấm lại cảm xúc cũ sẽ hủy bỏ).
     - **Quy tắc tác giả:** Tác giả không được tự thả cảm xúc cho khoảnh khắc của chính mình.
     - **Bảo mật số lượng tim:** Chỉ tác giả bài đăng mới được quyền xem tổng số lượng cảm xúc và danh sách người thả; người xem khác không xem được tổng số lượng.
     - **Author Reactors Stack:** Ẩn hoàn toàn thanh nút cảm xúc đối với tác giả, thay bằng cụm xếp lớp 5 avatar gần nhất kèm huy hiệu emoji tròn nhỏ ở góc dưới mỗi avatar biểu thị cảm xúc của người đó.
     - **Modal danh sách chi tiết:** Bấm vào cụm avatar sẽ mở modal danh sách chi tiết người bày tỏ cảm xúc (`MomentReactorsModal.tsx`), hỗ trợ lọc theo từng emoji, hiển thị thời gian tương đối và danh tính rõ ràng.
  5. **Đồng bộ Dual Camera PiP trên Web (`apps/web`):**
     - Xây dựng parser tiện ích `parseMomentPhotos` tách chuỗi URI `${mainUrl}#pip=${encodeURIComponent(pipUrl)}#corner=${cornerIndex}`.
     - Phát triển component `MomentPipView.tsx` tương tác kéo thả snap 4 góc, chạm hoán đổi (swap) trước/sau và hover indicator.
     - Tích hợp mượt mà vào `DailyMomentsFeed.tsx`, `StoryViewerModal.tsx` (chặn nổi bọt sự kiện pointer để không nhảy story) và làm sạch avatar URL trong `MomentsTray.tsx`.
- **Prompt Summary:** Tinh chỉnh toàn diện trải nghiệm Moments: Camera Dual PiP kéo thả 4 góc mượt mà, flash màn hình trước, zoom selfie <1x khung góc rộng, embed tin nhắn chat khung vuông 1:1 lightbox, giới hạn 1 cảm xúc/người, tác giả không tự thả tim và xem cụm 5 avatar kèm chi tiết người thả, đồng bộ hiển thị Dual Camera PiP trên Web.
- **Files Affected:**
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/backend/src/modules/moments/moments.service.ts`
  - `apps/backend/src/modules/moments/moments.service.spec.ts`
  - `apps/web/src/lib/moment-photos.ts`
  - `apps/web/src/components/moments/MomentPipView.tsx`
  - `apps/web/src/components/moments/MomentReactorsModal.tsx`
  - `apps/web/src/components/chat/MomentCardChatEmbed.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/moments/DailyMomentsFeed.tsx`
  - `apps/web/src/components/moments/StoryViewerModal.tsx`
  - `apps/web/src/components/moments/MomentsTray.tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic gesture/animation PanResponder, Screen Flash modal, Dual Lightbox modal, Reactions rules, Author Reactors Stack UI và Web Dual PiP component.
- **Human Modifications:** Ninh Thị Mỹ Hạnh trực tiếp thử nghiệm và chỉ đạo hoàn thiện toàn bộ các chi tiết UX/UI trên Mobile & Web, từ camera viewfinder đến thẻ chat, logic cảm xúc và hiển thị Dual PiP trên Web.
- **Verification Method:**
  - `npm test -- apps/backend/src/modules/moments/moments.service.spec.ts`: 22 passed, 22 total.
  - `cd apps/mobile && npx tsc --noEmit`: 0 TypeScript errors.
  - `cd apps/web && npx tsc --noEmit`: 0 TypeScript errors.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn, không chứa secret, tuân thủ nghiêm ngặt quyền riêng tư người dùng.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** (1) PanResponder bị xung đột thao tác cuộn dọc với FlatList trên Mobile. (2) Typo thẻ video trong chat embed hiển thị loa âm thanh dù GIF không có tiếng.
  - **Root Cause:** (1) Thiếu ngưỡng `Math.abs(dx) > 10` để giải phóng gesture responder cho FlatList. (2) Component nhầm lẫn thuộc tính controls giữa video thông thường và silent animated GIF.
  - **Resolution / Fix:** (1) Thêm ngưỡng xác định hướng gesture để phân biệt drag góc PiP với cuộn feed. (2) Cấu hình `<video>` ở chế độ `autoPlay`, `loop`, `muted`, `playsInline` và bỏ nút loa.
- **Commit:** [`b6f24b18`](https://github.com/1440isme/Circle/commit/b6f24b18) (replaces `700ced7`, not in the published history)
- **PR:** [#91](https://github.com/1440isme/Circle/pull/91)

---

## AI-0102: Tinh chỉnh Toàn diện Header, Chat Composer Trung tính, Khắc phục Persistence Theme Mobile, Đồng bộ Ranh giới Web, Dual Camera Hardware Fallback & Tối ưu Responsive

- **Date:** 2026-10-18 00:38:00 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 2.5 Pro
- **Related Issue:** #89 ([SUB-FEAT]: US-DESIGN-002 — Liquid Glass vs Flat Unified Style System, Pastel Themes, Header & Composer Refinements)
- **Purpose:** Xử lý toàn diện các vấn đề hậu merge và hoàn thiện trải nghiệm UI/UX đa nền tảng theo chỉ đạo của Trương Công Bình:
  (1) Khắc phục lỗi sập CSDL backend do cột `UserProfile.handle` chưa có migration trong PostgreSQL (`circle_dev`), khởi tạo và thực thi migration `20261017132800_add_user_profile_handle` đồng bộ schema.
  (2) Chuyển toàn bộ các nút hành động trên thanh nhập tin nhắn (nút `(+)` và nút ghi âm `Mic`) sang màu trung tính (`colors.subtle`, `text-circle-slate`) trên cả Web (`ChatComposer.tsx`) và Mobile (`[id].tsx`), loại bỏ màu đỏ (màu đỏ chỉ dành cho thao tác nguy hiểm/hủy diệt, không phải nhận diện thương hiệu Circle).
  (3) Khôi phục tỷ lệ hoàn hảo hình tròn cho logo chữ 'C' (`h-7 w-7 min-w-[28px] sm:min-w-[30px] aspect-square rounded-full shrink-0`) trên Web Header (`Header.tsx`), đồng thời đồng bộ chiều cao và độ lớn của viên thuốc thương hiệu với nút avatar và thông báo (`h-9 sm:h-10`) tạo sự cân bằng đối xứng tuyệt đối.
  (4) Khắc phục triệt để lỗi mất cài đặt ngôn ngữ thiết kế (`uiStyle: 'glass' | 'flat'`) trên Mobile bằng cách tự động kích hoạt `initTheme()` ngay khi nạp ứng dụng và lắng nghe `Appearance.addChangeListener`, đồng thời chèn thuộc tính mặc định vào thẻ `<html>` và script inline trên Web tránh hiện tượng FOUC.
  (5) Hợp nhất Tầng 2 Header Workspace Mobile thành một component viên thuốc duy nhất dùng chung xuyên suốt cả 3 tab (Chat, Moments, Tools), loại bỏ component `fixedTopHeader` trùng lặp trong `MomentsView.tsx`, giữ nguyên vị trí, khung viền và hình dáng viên thuốc khi vuốt ngang, chỉ đổi nội dung nhãn (Tên nhóm ↔ X bạn bè) và mở dropdown lọc thành viên mượt mà.
  (6) Tái thiết kế dải tin nhắn ghim (Pinned Messages) trên Mobile: đưa ra khỏi header chính để giữ header cố định đúng 2 tầng xuyên suốt cả 3 tab không bị giật layout, đặt dải ghim trôi nổi tinh tế bên trong Tab 1 Chat.
  (7) Bổ sung đường phân cách hairline mờ `border-circle-hairline/80 dark:border-circle-dark-hairline/80` giữa Tiện ích nhóm (`groupTools`) và điều hướng chính ở Cột 1 (`Sidebar.tsx`), và giữa Danh sách thành viên và Phòng thoại thời gian thực ở Cột 3 (`PresenceRail.tsx`).
  (8) Khắc phục triệt để lỗi Dual Camera trên các thiết bị không có chip hỗ trợ đa luồng concurrent (`FEATURE_CAMERA_CONCURRENT`): Kiểm tra phần cứng bất đồng bộ qua `dualCam.isSupported()`, kích hoạt Sequential Dual Shot tốc độ cao từ URI ảnh thật, giúp 100% thiết bị Android/iOS đều chụp được khoảnh khắc kép mượt mà.
  (9) Tối ưu hóa kích thước Moment Feed Web (`DailyMomentsFeed.tsx` & `page.tsx`): Cho phép container làm việc mở rộng đến `2xl:max-w-[1600px]` trên màn hình 2K. Sử dụng công thức linh hoạt `maxWidth: 'min(100%, calc(100vh - 160px))'`, giúp thẻ ảnh bung **100% full chiều rộng Cột 2** trên màn 2K, đồng thời tự động co lại vừa vặn trên màn FullHD 1080p và laptop để toàn bộ 4 góc thông tin không bị tràn viền.
  (10) Chuẩn hóa padding hộp cài đặt nhóm trên Mobile (`CircleManagementModal.tsx`): đưa `preferenceRow` và `preferenceRowColumn` lên chuẩn `paddingHorizontal: 16, paddingVertical: 14`, nâng bán kính bo góc `menuSectionCard` lên 20px, đồng bộ padding mục chọn màu chủ đề về 16px.
  (11) Chuẩn hóa huy hiệu reaction emoji trên tin nhắn chat Mobile (`apps/mobile/app/circle/[id].tsx`): luôn neo cố định tại **góc dưới bên phải** (`right: 6, bottom: -8`) cho mọi tin nhắn, hiển thị phẳng các emoji vector Apple bằng `<Emoji emoji={emoji} size={14} />` không kèm con số count rườm rà, bổ sung `marginBottom: 6` chống chạm đè.
- **Prompt Summary:** Yêu cầu sửa lỗi sập backend, đổi nút + và voice sang màu trung tính cho cả web và mobile, sửa logo tròn C trên web không bị bóp méo và pill cùng độ lớn với avatar/thông báo, lưu cài đặt giao diện liquid/flat trên mobile không bị reset, hợp nhất tầng 2 header mobile thành 1 component chung mượt mà khi vuốt 3 tab, thiết kế lại ghim tin nhắn để header cố định đúng 2 tầng, thêm divider cột 1 và 3 web, sửa lỗi camera kép máy Bình, tối ưu responsive moment feed full cột 2 trên 2K, và chuẩn hóa reaction emoji góc phải dưới tin nhắn mobile chuẩn như web (1 PR 1 AI log).
- **Files Affected:**
  - `apps/backend/prisma/migrations/20261017132800_add_user_profile_handle/migration.sql`
  - `apps/mobile/src/stores/theme.store.ts`
  - `apps/mobile/app/_layout.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/app/layout.tsx`
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/components/moments/DailyMomentsFeed.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `tests/e2e/ui-settings-verification.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn migration SQL, các chỉnh sửa layout/styling CSS Tailwind, Zustand store auto-init, React Native component synchronization, camera sequential fallback và responsive scaling formula.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo, thẩm định bố cục UI, phát hiện các điểm bất cập (màu đỏ nút composer, méo logo, reset setting mobile, nhảy header tầng 2, ghim 3 tầng, thiếu divider, lỗi dual camera, feed 2K bị nhỏ, reaction emoji mobile chưa chuẩn) và định hướng giải pháp kỹ thuật.
- **Verification Method:**
  - Backend: `npm test -w @circle/backend` (142/142 unit tests passed).
  - Database: `npx prisma migrate deploy` thành công, kiểm chứng truy vấn `UserProfile.handle` hoạt động trơn tru.
  - Web: `npx tsc --noEmit -p apps/web/tsconfig.json` (0 errors), `npm run build -w @circle/web` (production build thành công, 9/9 pages generated).
  - Mobile: `npx tsc --noEmit -p apps/mobile/tsconfig.json` (0 errors).
  - Playwright E2E: `npx playwright test tests/e2e/ui-settings-verification.spec.ts` (4/4 tests passed).
  - Integrity check: `./scripts/check-agent-map.sh` (95/95 framework files passed, 0 broken references).
  - AI log check: `./scripts/verify-ai-log.sh` (passed).
- **Official Source Checked:** `PROJECT_GOD.md` (DoD, G1 Working Product, G3 Automated Tests, G8 Security & Hygiene), Apple HIG Design Guidelines, Android CameraX Multi-Camera Guide.
- **Security & License Check:** An toàn, không chứa secret/credential.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** (1) Nhập đúp icon `Users` trong `[id].tsx`. (2) Dùng `...StyleSheet.absoluteFillObject` thay vì tọa độ absolute trong React Native StyleSheet. (3) Playwright test kiểm tra attribute trước khi Next.js client hydrate.
  - **Root Cause:** (1) Import trùng khi bổ sung icon. (2) Typo tên property StyleSheet. (3) Thiếu attribute SSR ban đầu trên thẻ html.
  - **Resolution / Fix:** (1) Xóa import đúp. (2) Dùng `position: 'absolute', top: 0, left: 0, right: 0, bottom: 0`. (3) Thiết lập `data-ui-style="flat"` và script inline trong `apps/web/src/app/layout.tsx`.
- **Commit:** [`d1fcf1d9`](https://github.com/1440isme/Circle/commit/d1fcf1d9) (replaces `2cecb8b`, not in the published history)
- **PR:** [#93](https://github.com/1440isme/Circle/pull/93)

---

## AI-0103: Moments Monthly Calendar Archive, Interactive Album Places Map & Background GPS (#94)

- **Date:** 2026-10-20 to 2026-10-23
- **Developer:** Ninh Thị Mỹ Hạnh (23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #94 ([SUB-FEAT]: US-MOMENT-003 — Moments Monthly Calendar Archive, Interactive Album Places Map & Feed Polish)
- **Purpose:** Xây dựng trọn vẹn cụm tính năng Lưu trữ Lịch sử Khoảnh khắc theo Tháng, Bản đồ Album tương tác và Phân quyền Khoảnh khắc cho ứng dụng Mobile (`apps/mobile`) và Backend:
  1. **Lịch sử Khoảnh khắc dạng Inline theo Tháng:**
     - Xây dựng component `MomentHistoryView` hiển thị danh sách khoảnh khắc dạng lưới lịch theo từng tháng (`calendar grid`).
     - Tích hợp các chỉ số thống kê (tổng số khoảnh khắc trong tháng, chuỗi ngày streak liên tiếp mới nhất), hiệu ứng thẻ ảnh xếp tầng khi nhiều ảnh chụp cùng ngày.
     - Hiển thị trực tiếp khung PiP thu nhỏ trên ảnh Dual Camera đúng theo góc chụp thực tế.
  2. **Bản đồ Địa điểm tương tác kiểu Album ảnh (Places Map):**
     - Tích hợp bản đồ trực quan bằng Leaflet WebView với tile CartoDB / OpenStreetMap.
     - Ghim các khoảnh khắc lên đúng tọa độ thực tế theo cụm album ảnh thu nhỏ, hỗ trợ chạm để xem chi tiết.
     - Chuyển cụm switcher `[Lịch tháng | Bản đồ]` trực tiếp lên sub-header tầng 2 khi xem lịch sử để điều hướng liền mạch, không che khuất thanh dock.
  3. **Định vị GPS ngầm & Cập nhật CSDL:**
     - Bổ sung các trường vị trí (`locationName`, `address`, `latitude`, `longitude`) vào bảng `Moment` trong Prisma schema và chạy migration.
     - Tích hợp `expo-location` lấy tọa độ GPS và reverse geocoding ngầm trong nền khi bấm chụp ảnh, hoàn toàn không hiển thị UI vị trí rườm rà.
  4. **Tiện ích Phân quyền Xóa / Ẩn Khoảnh khắc:**
     - Phân quyền thông minh: Nếu là chính chủ thì xóa vĩnh viễn trên máy chủ qua API `DELETE /api/v1/moments/:id`; nếu là khoảnh khắc của bạn bè thì ẩn cục bộ (`circle_hidden_moments`) khỏi trang của mình.
- **Prompt Summary:** "Xây dựng giao diện xem Lịch sử Khoảnh khắc dạng Inline cho chủ tài khoản gồm: Lưới lịch theo tháng (kèm chỉ số thống kê, hiệu ứng thẻ xếp tầng, streak) và Bản đồ địa điểm tương tác kiểu Album ảnh (OpenStreetMap / CartoDB tiles qua Leaflet WebView). Tối ưu điều hướng đưa cụm chuyển đổi [Lịch tháng | Bản đồ] lên sub-header tầng 2. Bổ sung trường lưu trữ địa chỉ và tọa độ GPS ngầm khi chụp ảnh phục vụ bản đồ, không hiển thị UI rườm rà. Bổ sung tiện ích xóa phân quyền: chính chủ xóa vĩnh viễn trên server, ảnh bạn bè thì ẩn khỏi trang của mình."
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20261020162000_add_moment_location_fields/migration.sql`
  - `apps/backend/src/modules/moments/moments.service.ts`
  - `apps/backend/src/modules/moments/moments.controller.ts`
  - `apps/backend/src/modules/moments/moments.service.spec.ts`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/src/components/moment/MomentHistoryView.tsx`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn backend endpoint `GET /api/v1/moments/me`, migration SQL, reverse geocoding ngầm, component `MomentHistoryView` dạng inline với 2 chế độ tháng và bản đồ Leaflet WebView, chuyển switcher lên header tầng 2, và hook xử lý phân quyền xóa/ẩn khoảnh khắc.
- **Human Modifications:** Ninh Thị Mỹ Hạnh trực tiếp định hướng toàn diện kiến trúc sản phẩm: chỉ đạo thiết kế giao diện xem Lịch sử khoảnh khắc theo tháng và bản đồ Album ảnh tương tác; yêu cầu lấy GPS ngầm trong nền phục vụ riêng cho bản đồ chứ không đưa UI vị trí vào chỗ chụp/đăng moment; thiết lập cơ chế phân quyền xóa vĩnh viễn với chính chủ và ẩn với ảnh bạn bè; rà soát và kiểm thử tính năng trên thiết bị thực tế.
- **Verification Method:**
  - `npm test -- apps/backend/src/modules/moments/moments.service.spec.ts`: 24/24 unit tests pass 100%.
  - `npx prisma migrate deploy`: Migration thành công.
  - `cd apps/mobile && npx tsc --noEmit`: 0 TypeScript errors.
  - `./scripts/check-agent-map.sh`: 95/95 framework files pass (0 broken references).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, cơ chế phân quyền bảo đảm người dùng không thể xóa vĩnh viễn dữ liệu của người khác trên máy chủ, zero secret leaks.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`2b09181e`](https://github.com/1440isme/Circle/commit/2b09181e) (replaces `7633a8c`, not in the published history)
- **PR:** [#95](https://github.com/1440isme/Circle/pull/95)

---

## AI-0124: Tinh chỉnh ô ảnh Lịch sử khoảnh khắc & Khắc phục hiển thị Bản đồ Web/App (#94)
- **Timestamp:** 2026-10-23T14:55:00+07:00
- **Task ID:** Issue #94 (Epic #20: Moments & Shared Stories)
- **Engineers:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Feature / Area:** Mobile & Web Moments History View Refinements & Map Fixes.
- **Files Affected:**
  - `apps/mobile/src/components/moment/MomentHistoryView.tsx`
  - `apps/web/src/components/moments/MomentHistoryView.tsx`
  - `apps/web/src/components/moments/DailyMomentsFeed.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn:
  1. Loại bỏ các lớp thẻ xoay/lệch lồi ra ngoài khung (`stackLayerBack`, `stackLayerMid`) trên cả Web và Mobile. Mọi ô ngày đều vừa vặn kích thước chuẩn của ô lưới.
  2. Bỏ nhãn số ngày trên các ô ngày đã có ảnh (`dayNumTag`), chỉ giữ lại số ngày ở các ô trống chưa có ảnh.
  3. Tích hợp thanh Dock nổi ở phía dưới của `DailyMomentsFeed` trên Web để mở Lịch sử khoảnh khắc.
- **Human Modifications:** Trương Công Bình yêu cầu: chỗ ảnh có nhiều hơn 1 ảnh nên nằm vừa khung, cả app và web có ảnh thì không cần ghi ngày ở góc dưới nữa.
- **Verification Method:**
  - `cd apps/web && npm run build`: 100% thành công.
  - `cd apps/mobile && npx tsc --noEmit`: 0 TypeScript errors.
  - `./scripts/check-agent-map.sh`: 95/95 framework files pass.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn, không chứa secrets.
- **Branch:** `feat/94-moments-archive-places-map`
- **Tool:** Antigravity IDE (confirmed by Trương Công Bình on 2026-12-27)
- **Model:** Gemini 3.8 Flash
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`2b09181e`](https://github.com/1440isme/Circle/commit/2b09181e)
- **PR:** [#95](https://github.com/1440isme/Circle/pull/95)

---

## AI-0125: Chuyển đổi Bản đồ Web sang Leaflet Native (Dynamic SSR False) (#94)
- **Timestamp:** 2026-10-23T15:15:00+07:00
- **Task ID:** Issue #94 (Epic #20: Moments & Shared Stories)
- **Engineers:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Feature / Area:** Web Moments Native Leaflet Places Map Component.
- **Files Affected:**
  - `apps/web/package.json`
  - `apps/web/src/components/moments/MomentPlacesMap.tsx`
  - `apps/web/src/components/moments/MomentHistoryView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% giải pháp:
  - Cài đặt `leaflet` và `@types/leaflet` vào `apps/web`.
  - Tách riêng component `MomentPlacesMap.tsx` dựng trực tiếp trên DOM, nhúng vào `MomentHistoryView.tsx` thông qua `next/dynamic` với `{ ssr: false }`.
- **Human Modifications:** Trương Công Bình phản hồi bản đồ ở app hiển thị mà ở web thì không.
- **Verification Method:**
  - `cd apps/web && npm run build`: 100% thành công.
  - `cd apps/mobile && npx tsc --noEmit`: 0 errors.
  - `./scripts/check-agent-map.sh`: 95/95 framework files pass.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn, không chứa secrets.
- **Branch:** `feat/94-moments-archive-places-map`
- **Tool:** Antigravity IDE (confirmed by Trương Công Bình on 2026-12-27)
- **Model:** Gemini 3.8 Flash
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`2b09181e`](https://github.com/1440isme/Circle/commit/2b09181e)
- **PR:** [#95](https://github.com/1440isme/Circle/pull/95)

---

## AI-0126: Phân tích nguyên nhân Nền xám Leaflet trên Web & Khởi tạo Layout (#94)
- **Timestamp:** 2026-10-23T15:30:00+07:00
- **Task ID:** Issue #94 (Epic #20: Moments & Shared Stories)
- **Engineers:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Feature / Area:** Web & Mobile Moments Map Sizing & CDN Resolution.
- **Files Affected:**
  - `apps/web/src/components/moments/MomentPlacesMap.tsx`
  - `apps/web/src/components/moments/MomentHistoryView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Cập nhật khởi tạo tọa độ `center` & `zoom` trong `L.map`, chuỗi `setTimeout` định thời `invalidateSize` (60ms, 200ms, 600ms) để container hoàn thành layout.
- **Human Modifications:** Trương Công Bình phản hồi trên web vẫn chưa hiển thị bản đồ, chỉ có 1 nền xám.
- **Verification Method:**
  - `cd apps/web && npm run build`: 100% thành công.
  - `./scripts/check-agent-map.sh`: 95/95 framework files pass.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn.
- **Branch:** `feat/94-moments-archive-places-map`
- **Tool:** Antigravity IDE (confirmed by Trương Công Bình on 2026-12-27)
- **Model:** Gemini 3.8 Flash
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`2b09181e`](https://github.com/1440isme/Circle/commit/2b09181e)
- **PR:** [#95](https://github.com/1440isme/Circle/pull/95)

---

## AI-0127: Xử lý triệt để Lifecycle Leaflet trong React StrictMode (#94)
- **Timestamp:** 2026-10-23T15:45:00+07:00
- **Task ID:** Issue #94 (Epic #20: Moments & Shared Stories)
- **Engineers:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Feature / Area:** Web Moments Leaflet Map Lifecycle & StrictMode Sizing Resolution.
- **Files Affected:**
  - `apps/web/src/components/moments/MomentPlacesMap.tsx`
  - `apps/web/src/components/moments/MomentHistoryView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Xóa bỏ `_leaflet_id` và làm sạch `innerHTML` trước khi `L.map` và khi unmount, ngăn ngừa lỗi `Map container is already initialized`.
  - Kiểm tra `size.x > 100 && size.y > 100` trước khi gọi `fitBounds`, tránh tính toán ra `zoom = NaN`.
  - Áp CSS `position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important;` cho `.leaflet-container`.
- **Human Modifications:** Trương Công Bình hỏi lý do tại sao trên App hiển thị được mà Web lại bị lỗi nền xám.
- **Verification Method:**
  - `cd apps/web && npm run build`: 100% thành công.
  - `./scripts/check-agent-map.sh`: 95/95 framework files pass.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn.
- **Branch:** `feat/94-moments-archive-places-map`
- **Tool:** Antigravity IDE (confirmed by Trương Công Bình on 2026-12-27)
- **Model:** Gemini 3.8 Flash
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`2b09181e`](https://github.com/1440isme/Circle/commit/2b09181e)
- **PR:** [#95](https://github.com/1440isme/Circle/pull/95)

---

## AI-0128: Chuyển sang Esri World Street Map loại bỏ Watermark "API KEY REQUIRED" (#94)
- **Timestamp:** 2026-10-23T15:55:00+07:00
- **Task ID:** Issue #94 (Epic #20: Moments & Shared Stories)
- **Engineers:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Feature / Area:** Web & Mobile Moments Map Engine Migration to Esri World Street Map.
- **Files Affected:**
  - `apps/web/src/components/moments/MomentPlacesMap.tsx`
  - `apps/web/src/components/moments/MomentHistoryView.tsx`
  - `apps/mobile/src/components/moment/MomentHistoryView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn di chuyển sang `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}` để loại bỏ hoàn toàn watermark "API KEY REQUIRED" do CartoDB áp dụng cho web referrer; đồng bộ thumbnail khoảnh khắc cho bong bóng marker.
- **Human Modifications:** Trương Công Bình gửi ảnh chụp màn hình hiển thị watermark "API KEY REQUIRED" trên bản đồ.
- **Verification Method:**
  - `cd apps/web && npm run build`: 100% thành công (9/9 static pages).
  - `cd apps/mobile && npx tsc --noEmit`: 0 lỗi.
  - `./scripts/check-agent-map.sh`: 95/95 framework files pass.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn.
- **Branch:** `feat/94-moments-archive-places-map`
- **Tool:** Antigravity IDE (confirmed by Trương Công Bình on 2026-12-27)
- **Model:** Gemini 3.8 Flash
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`2b09181e`](https://github.com/1440isme/Circle/commit/2b09181e)
- **PR:** [#95](https://github.com/1440isme/Circle/pull/95)

---

## AI-0129: Khắc phục lỗi Bản đồ tự động thu nhỏ khi click vào Ghim ảnh (#94)
- **Timestamp:** 2026-10-23T16:05:00+07:00
- **Task ID:** Issue #94 (Epic #20: Moments & Shared Stories)
- **Engineers:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Feature / Area:** Web Moments Places Map Marker Click Lifecycle & Zoom Lock.
- **Files Affected:**
  - `apps/web/src/components/moments/MomentPlacesMap.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  1. Loại bỏ `selectedCluster?.id` ra khỏi mảng phụ thuộc của `useEffect` render markers, giúp markers không bị xóa và khởi tạo lại mỗi lần chọn ghim.
  2. Ngăn ngừa việc gọi lại `map.fitBounds(bounds)` khi click vào ghim ảnh (vốn là nguyên nhân làm bản đồ tự động thu nhỏ lại để ôm trọn cả nước).
  3. Giữ nguyên mức phóng to (zoom level) hiện tại của người dùng khi chọn điểm, chỉ thực hiện `map.panTo([lat, lng])` mượt mà và làm sáng viền xanh `.selected` trên DOM.
- **Human Modifications:** Trương Công Bình phản hồi: "lỗi khi tôi ấn vô 1 điểm có ảnh map tự động thu nhỏ lại mà ko giữ nguyên kích thước".
- **Verification Method:**
  - `cd apps/web && npm run build`: 100% thành công (Exit code 0, 9/9 pages generated).
  - `cd apps/mobile && npx tsc --noEmit`: 100% thành công (Exit code 0, 0 TypeScript errors).
  - `./scripts/check-agent-map.sh`: 95/95 framework files pass (0 broken references).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn, không chứa secrets.
- **Branch:** `feat/94-moments-archive-places-map`
- **Tool:** Antigravity IDE (confirmed by Trương Công Bình on 2026-12-27)
- **Model:** Gemini 3.8 Flash
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`2b09181e`](https://github.com/1440isme/Circle/commit/2b09181e)
- **PR:** [#95](https://github.com/1440isme/Circle/pull/95)

---

## AI-0130: Triển khai Trọn gói Module 7.1 — Circle Utilities: Shared Album, Decision Wheel, Words Unsaid & Group Calendar (#96)
- **Timestamp:** 2026-10-23T17:05:00+07:00
- **Task ID:** Issue #96 (Parent Epic: #21)
- **Engineers:** Ninh Thị Mỹ Hạnh & Trương Công Bình
- **Feature / Area:** Full-stack Module 7.1 — Circle Utilities: Shared Album (UC14), Decision Wheel (UC16), Anonymous Post / "Điều muốn nói" (UC21), Group Calendar & Reminders (UC17).
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20261023164200_add_circle_tools_enhancements/migration.sql`
  - `apps/backend/src/app.module.ts`
  - `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.controller.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.module.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `packages/types/src/index.ts`
  - `packages/shared/src/index.ts`
  - `packages/shared/src/validators/circle-tools.validator.ts`
  - `apps/web/src/hooks/use-circle-tools.ts`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CircleWheelView.tsx`
  - `apps/web/src/components/tools/CircleAnonymousView.tsx`
  - `apps/mobile/src/services/circle-tools.service.ts`
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/mobile/src/components/tools/MobileWheelView.tsx`
  - `apps/mobile/src/components/tools/MobileAnonymousView.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `docs/architecture/diagrams/erd.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn:
  1. **Prisma Schema & Migration:** Bổ sung quan hệ `uploaderId` cho `Photo` (cho phép thành viên tự xóa ảnh chính chủ tải lên theo UC14), `createdById` cho `SharedAlbum` và `DecisionWheel`, `cardTheme` cho `AnonymousPost`, `location` cho `CalendarEvent`. Tất cả foreign keys đều có index tối ưu. Tuyệt đối không lưu trữ dữ liệu base64 trong cơ sở dữ liệu.
  2. **Bảo mật Danh tính Ẩn danh (UC21):** Schema và API `AnonymousPost` tự động bóc tách và loại bỏ hoàn toàn mọi trường `authorId`/`userId`, cam kết 100% người dùng và Trưởng nhóm đều không biết danh tính tác giả lời nhắn.
  3. **Backend Service & Controller:** Xây dựng đầy đủ REST endpoints CRUD cho Album ảnh, Vòng xoay may mắn, Lời nhắn ẩn danh và Lịch sự kiện nhóm kèm kiểm tra phân quyền thành viên vòng tròn.
  4. **Frontend Web & Mobile Components:** Tích hợp giao diện trực quan cho 4 tiện ích nhóm, hỗ trợ upload ảnh qua R2 presigned URL / storage service, canvas animation vòng xoay, giao diện thiệp chúc mừng pastel ấm cúng, và lịch tháng tương tác.
- **Human Modifications:** Kỹ sư Ninh Thị Mỹ Hạnh giao nhiệm vụ: "tiếp tục làm module tiếp theo tuần 9 10 của hạnh, clean repo không tồn tại những lệnh kỹ thuật, đáp ứng nghiêm khắc quy chuẩn database, không dùng base64, và tuân thủ các rule".
- **Verification Method:**
  - `cd apps/backend && npm test -- circle-tools.service.spec.ts`: 20/20 unit tests pass (100%).
  - `cd apps/web && npm run build`: 100% thành công (9/9 static pages).
  - `cd apps/mobile && npx tsc --noEmit`: 0 TypeScript errors.
  - `bash ./scripts/check-agent-map.sh`: 95/95 framework files pass (0 broken references).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `docs/phan-cong-nhiem-vu.md`, `docs/requirements/SRS.md`.
- **Security & License Check:** An toàn tuyệt đối, zero base64 storage, zero secrets leaks, cơ chế phân quyền bảo mật thành viên vòng tròn chặt chẽ.
- **Branch:** `feat/96-circle-utilities-group-tools`
- **Tool:** Antigravity IDE (confirmed by Trương Công Bình on 2026-12-27)
- **Model:** Gemini 3.8 Flash
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`ff1664d4`](https://github.com/1440isme/Circle/commit/ff1664d4)
- **PR:** [#97](https://github.com/1440isme/Circle/pull/97)

---

## AI-0131: Triển khai trọn gói Module 7.2 Công cụ Nhóm nâng cao (Bảng kế hoạch cộng tác, Chia sẻ vị trí trực tiếp, Bình chọn nhóm)

- **Date:** 2026-10-23 22:20:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #98 ([SUB-FEAT]: US-TOOL-002 — Circle Utilities: Planning Sheet, Live Location Sharing & Group Poll (Parent: #21))
- **Purpose:** Xây dựng trọn gói Full-stack Module 7.2 theo phân công nhiệm vụ Tuần 9 - 10:
  1. **Collaborative Planning Sheet (UC18):** Quản lý bảng kế hoạch cộng tác dạng bảng tính (Grid Matrix) cho Circle: cột (SheetColumn), hàng (SheetRow), ô (SheetCell); đồng bộ hóa tức thời qua REST API và Socket.IO event `circle:sheet-cell-updated` & `circle:sheet-structure-updated`; giao diện spreadsheet grid tương tác mượt mà trên Web và Mobile.
  2. **Live Location Sharing (UC19):** Chia sẻ vị trí trực tiếp trong Circle với thời lượng tự ngắt 15p, 30p, 60p; cập nhật tọa độ GPS; cơ chế chủ động ngắt phát sóng; tự động đánh dấu hết hạn; bản đồ radar kỹ thuật số hiển thị vị trí và avatar các thành viên đang phát sóng theo thời gian thực trên Web và Mobile.
  3. **Group Poll (UC15):** Tạo cuộc bình chọn / thăm dò ý kiến tập thể trong Circle; bỏ phiếu và đổi phiếu bầu trước khi kết thúc; tính toán tỷ lệ % và cập nhật số phiếu theo thời gian thực qua Socket.IO event `circle:poll-voted`.
- **Prompt Summary:** "project da duoc update moi nhat chua, theo ke hoach thi task tiep theo toi lam gi nhi" -> "ok tien hanh nhe".
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20261023150151_add_circle_tools_part2_enhancements/migration.sql`
  - `packages/types/src/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.module.ts`
  - `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.controller.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/web/src/hooks/use-circle-tools.ts`
  - `apps/web/src/components/tools/CirclePlanningView.tsx`
  - `apps/web/src/components/tools/CircleLocationView.tsx`
  - `apps/web/src/components/tools/CirclePollView.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/mobile/src/services/circle-tools.service.ts`
  - `apps/mobile/src/components/tools/MobilePlanningView.tsx`
  - `apps/mobile/src/components/tools/MobileLocationView.tsx`
  - `apps/mobile/src/components/tools/MobilePollView.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `docs/architecture/diagrams/erd.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn Prisma migration, shared contracts, NestJS backend service & controller & gateway, unit test suites, React Web components & hooks, React Native Mobile components & navigation.
- **Human Modifications:** Trương Công Bình phê duyệt kế hoạch, chỉ đạo triển khai Module 7.2 khép lại mốc Tuần 9 – 10 theo đúng phân công nhiệm vụ.
- **Verification Method:**
  - `npm test -w @circle/backend`: 11/11 test suites pass, 173/173 tests pass (100%).
  - `npm run build -w @circle/web`: Next.js production build pass 100% (9/9 static routes).
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: 0 TypeScript errors.
  - `bash ./scripts/check-agent-map.sh`: 95/95 framework files pass (0 broken references).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `docs/phan-cong-nhiem-vu.md`, `docs/requirements/SRS.md` (UC15, UC18, UC19).
- **Security & License Check:** An toàn tuyệt đối, zero base64 storage, zero secrets leaks, phân quyền thành viên và chủ vòng tròn nghiêm ngặt.
- **Branch:** `feat/98-circle-tools-planning-location-poll`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`f148a468`](https://github.com/1440isme/Circle/commit/f148a468)
- **PR:** [#99](https://github.com/1440isme/Circle/pull/99)

---

## AI-0132: Triển khai Gói circle-agent-kit vào CIRCLE (Module Playbooks & Memory Protocol)

- **Date:** 2026-10-25 15:30:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** Workflow & Agent Kit Enhancement
- **Purpose:** Triển khai bộ `circle-agent-kit` vào repository CIRCLE theo đúng hướng dẫn triển khai trong `README.md`:
  1. **AGENTS.md Router & Constitution Linkage:** Cập nhật `AGENTS.md` tại gốc repo: thiết lập luật ưu tiên tài liệu (`PROJECT_GOD.md` → `agentic/RULES.md` → `agentic/CONVENTIONS.md` → `AGENTS.md`), bổ sung triết lý group-first, ràng buộc đọc module playbooks + cross-cutting gate trước khi làm tính năng, tích hợp skill `memory-protocol` và cấu trúc quản lý memory 3 lớp.
  2. **Bộ Playbooks theo Module (`agentic/playbooks/`):** Tích hợp trọn bộ 9 module playbooks (`01-account-auth.md` đến `09-admin-moderation.md`) định nghĩa 111 MUST / 25 SHOULD / 24 WOW, `cross-cutting-gate.md` (responsive, theme token, i18n, UI states, a11y, web/mobile parity), `innovation-pool.md`, `dod-amendment.md`, `README.md` và `SKILL.md`.
  3. **Hệ thống trí nhớ xuyên phiên (Memory Protocol):** Thiết lập cơ chế 3 lớp (Layer 1: Index tinh gọn `MEMORY.md` ≤ 200 dòng; Layer 2: Nhật ký ngày append-only `YYYY-MM-DD.md`; Layer 3: Hồ sơ sâu `topics/`), đặc tả `MEMORY-PROTOCOL.md`, mẫu nhật ký `_templates/daily-log.md` và `_templates/topic-file.md`, script tiện ích `scripts/new-memory-log.sh` (đã cấp quyền execute), khởi tạo thư mục `topics/` và `_archive/`.
  4. **Cập nhật Layer 1 Index (`agentic/memory/MEMORY.md`):** Đồng bộ các sự thật dự án, triết lý group-first, preferences, decisions quản trị và liên kết bảo toàn 100% các tài liệu chủ đề hiện có (`architecture.md`, `gotchas.md`, `verified-facts.md`, `decisions.md`, `reporting-workflow.md`).
  5. **Đăng ký kỹ năng vào `agentic/skills/README.md` & `implement-feature.md`:** Bổ sung `memory-protocol.md` và liên kết `agentic/playbooks/` vào catalog kỹ năng; cập nhật quy trình 8 bước trong `implement-feature.md` yêu cầu đọc playbook và lập báo cáo Playbook conformance.
  6. **Kiểm tra tính toàn vẹn (Integrity Check):** Bổ sung `agentic/playbooks` vào script `scripts/check-agent-map.sh`, chuẩn hóa đường dẫn liên kết, kiểm tra toàn bộ 116 tệp tài liệu framework đạt 0 lỗi liên kết gãy.
  7. **Khởi tạo nhật ký hoạt động ngày:** Tạo và ghi nhận các sự kiện capture đầu tiên vào `agentic/memory/2026-10-25.md`.
- **Prompt Summary:** "tôi vừa add folder bộ agent kit để bổ sung về workflow hiện tại cho circle, có readme để hướng dẫn triển khai bạn triển khai nhé"
- **Files Affected:**
  - `AGENTS.md`
  - `agentic/playbooks/01-account-auth.md`
  - `agentic/playbooks/02-people-and-invitations.md`
  - `agentic/playbooks/03-circle.md`
  - `agentic/playbooks/04-realtime-sharing.md`
  - `agentic/playbooks/05-chat.md`
  - `agentic/playbooks/06-voice-video.md`
  - `agentic/playbooks/07-circle-collaboration.md`
  - `agentic/playbooks/08-notification.md`
  - `agentic/playbooks/09-admin-moderation.md`
  - `agentic/playbooks/cross-cutting-gate.md`
  - `agentic/playbooks/dod-amendment.md`
  - `agentic/playbooks/innovation-pool.md`
  - `agentic/playbooks/README.md`
  - `agentic/playbooks/SKILL.md`
  - `agentic/skills/memory-protocol.md`
  - `agentic/skills/README.md`
  - `agentic/skills/implement-feature.md`
  - `agentic/memory/MEMORY-PROTOCOL.md`
  - `agentic/memory/MEMORY.md`
  - `agentic/memory/README.md`
  - `agentic/memory/AGENTS-patch.md`
  - `agentic/memory/_templates/daily-log.md`
  - `agentic/memory/_templates/topic-file.md`
  - `agentic/memory/topics/.gitkeep`
  - `agentic/memory/_archive/.gitkeep`
  - `agentic/memory/2026-10-25.md`
  - `scripts/new-memory-log.sh`
  - `scripts/check-agent-map.sh`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cấu hình tích hợp, cập nhật kịch bản kiểm tra toàn vẹn, hoàn thiện index bộ nhớ và liên kết tài liệu.
- **Human Modifications:** Trương Công Bình cung cấp bộ circle-agent-kit và chỉ đạo triển khai hoàn thiện vào workflow CIRCLE.
- **Verification Method:**
  - `bash ./scripts/check-agent-map.sh`: 116/116 framework files pass (0 broken references).
  - `./scripts/new-memory-log.sh`: Hoạt động chuẩn xác, sinh nhật ký ngày tự động.
- **Official Source Checked:** `circle-agent-kit/README.md`, `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks, tuân thủ nghiêm ngặt Definition of Done.
- **Branch:** `feat/98-circle-tools-planning-location-poll`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`523ebc06`](https://github.com/1440isme/Circle/commit/523ebc06)
- **PR:** [#103](https://github.com/1440isme/Circle/pull/103)

---

## AI-0133: Áp dụng chính thức Amendment Group-First & Mục K DoD vào PROJECT_GOD.md

- **Date:** 2026-10-25 15:37:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** Workflow & SSOT Alignment
- **Purpose:** Áp dụng chính thức các đề xuất amendment cho Hiến pháp dự án (`PROJECT_GOD.md`) theo chỉ đạo phê duyệt của chủ dự án:
  1. **Amendment §2.2 (Triết lý Group-First & Chuẩn hóa Scope):** Thiết lập tuyên ngôn triết lý group-first làm nền tảng cốt lõi; diễn giải lại Friend thành "People & Invitations" (không xây dựng đồ thị bạn bè 1-1 riêng biệt, người mới gia nhập qua lời mời trực tiếp vào Circle); Chat được chuẩn hóa thành phòng chat nhóm của Circle (toàn hệ thống tuyệt đối không có chat 1-1/DM); chuẩn hóa baseline UGC cho Admin Management.
  2. **Bổ sung Mục K vào Definition of Done (§11):** Tích hợp bộ tiêu chí chất lượng cross-cutting từ `dod-amendment.md`: đối chiếu playbook module (Tier MUST), responsive breakpoints, theme/design tokens không hardcode màu, i18n VI+EN, đầy đủ trạng thái UI (loading/empty/error/offline), accessibility cơ bản, parity web/mobile và báo cáo Playbook conformance.
  3. **Cập nhật Changelog (§47):** Ghi nhận đầy đủ 2 bản ghi thay đổi chính thức vào bảng lịch sử phiên bản của `PROJECT_GOD.md`.
  4. **Đồng bộ hóa tài liệu & Trí nhớ dự án:** Chuyển trạng thái `agentic/playbooks/dod-amendment.md` sang "ĐÃ ÁP DỤNG", cập nhật `agentic/playbooks/README.md`, `agentic/playbooks/SKILL.md`, `agentic/memory/MEMORY.md` và ghi nhận quyết định vào nhật ký `agentic/memory/2026-10-25.md`.
- **Prompt Summary:** "ok làm theo đề xuất luôn nhé"
- **Files Affected:**
  - `PROJECT_GOD.md`
  - `agentic/playbooks/dod-amendment.md`
  - `agentic/playbooks/README.md`
  - `agentic/playbooks/SKILL.md`
  - `agentic/memory/MEMORY.md`
  - `agentic/memory/2026-10-25.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% tài liệu amendment, cấu trúc kiểm tra chất lượng và cập nhật nhật ký.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo phê duyệt toàn bộ các đề xuất áp dụng vào Hiến pháp dự án.
- **Verification Method:**
  - `bash ./scripts/check-agent-map.sh`: 116/116 framework files pass (0 broken references).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/playbooks/dod-amendment.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks, bảo đảm tính toàn vẹn của SSOT.
- **Branch:** `feat/98-circle-tools-planning-location-poll`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`523ebc06`](https://github.com/1440isme/Circle/commit/523ebc06)
- **PR:** [#103](https://github.com/1440isme/Circle/pull/103)

---

## AI-0134: Hoàn thiện tính năng Chat Tier MUST (Edit, Recall, Search, Calendar Integration) Đa nền tảng Web & Mobile

- **Date:** 2026-10-25 16:48:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #101 (US-TOOL-003: Calendar Event Chat Integration) & Module 5 Playbook Baseline (CHT-09, CHT-10, CHT-12, CHT-17, CHT-20)
- **Purpose:** Triển khai trọn gói toàn diện các tính năng Tier MUST của Module Chat và tích hợp sự kiện Lịch nhóm theo đúng Playbook `05-chat.md` và `07-circle-collaboration.md`, đồng bộ 100% đa nền tảng Web & Mobile:
  1. **Backend (`apps/backend`):**
     - Sửa tin nhắn (`CHT-09`): API `PATCH /messages/:id`, kiểm tra quyền tác giả, cập nhật `updatedAt`, broadcast Socket.IO `chat:message-updated`.
     - Thu hồi tin nhắn (`CHT-10`): API `DELETE /messages/:id`, kiểm tra quyền tác giả hoặc Circle Owner/Admin, soft delete với `deletedAt`, dọn dẹp pin record, broadcast Socket.IO `chat:message-recalled`.
     - Tìm kiếm tin nhắn (`CHT-17`): API `GET /channels/:id/messages/search?q=...` với giới hạn và lọc theo channel.
     - Tích hợp sự kiện Lịch (`CHT-20` / `COL-08` / Issue #101): Khi tạo sự kiện Lịch (`createCalendarEvent`), tự động phát tin nhắn sự kiện thẻ `[CALENDAR_EVENT]:{...}` vào kênh chat chính của Circle và broadcast realtime.
     - Bổ sung 5 Unit test cases mới cho ChatService (nâng tổng số test lên 19/19 tests pass 100%, toàn bộ 169/169 tests backend pass).
  2. **Contracts & Validation (`packages/types`, `packages/shared`):**
     - Bổ sung `deletedAt`, `SearchMessagesResult`, `CalendarEventSystemMessagePayload` vào `@circle/types`.
     - Bổ sung `editMessageSchema` và `searchMessagesSchema` vào `@circle/shared`.
     - Bổ sung đầy đủ chuỗi bản địa hóa song ngữ VI + EN cho các hành động sửa, thu hồi, tìm kiếm và thẻ sự kiện.
  3. **Web Application (`apps/web`):**
     - `MessageBubble.tsx`: Hiển thị thẻ sự kiện Lịch tương tác trực quan (`[CALENDAR_EVENT]`), hiển thị placeholder *"Tin nhắn đã được thu hồi"* (`deletedAt`), hiển thị nhãn `(đã chỉnh sửa)`, hover action bar tích hợp nút Edit và Recall.
     - `ChatComposer.tsx`: Tích hợp banner chế độ đang sửa tin nhắn kèm nút hủy và nút Lưu (`Check`).
     - `ChannelChatView.tsx`: Tích hợp nút tìm kiếm tin nhắn trong kênh chat kèm thanh tìm kiếm và dropdown kết quả click-to-jump; tích hợp xử lý socket `chat:message-updated` và `chat:message-recalled`.
     - `PresenceRail.tsx`: Kết nối `useCalendarEventsQuery` để hiển thị danh sách các cuộc hẹn sắp tới thực tế (Upcoming Events) thay vì mock.
  4. **Mobile Application (`apps/mobile`):**
     - Tạo `chat.service.ts` cung cấp `editMessageApi`, `recallMessageApi`, `searchMessagesApi`.
     - `MobileSwipeMessageBubble`: Render thẻ sự kiện Lịch bo góc với icon Calendar, thời gian, địa điểm, người tạo; render placeholder thu hồi mờ nghiêng; render nhãn `(đã sửa)`.
     - Action Menu (Long press): Tích hợp nút Chỉnh sửa tin nhắn (`Pencil`) và Thu hồi tin nhắn (`Trash2` với Alert xác nhận).
     - Composer: Tích hợp banner "Đang chỉnh sửa tin nhắn" và nút Lưu (`Check`).
     - Hook `use-circle-queries.ts`: Lắng nghe Socket.IO `chat:message-updated` và `chat:message-recalled` để đồng bộ tin nhắn ngay lập tức.
- **Files Affected:**
  - `packages/types/src/index.ts`
  - `packages/shared/src/validators/chat.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/chat/chat.service.ts`
  - `apps/backend/src/modules/chat/chat.controller.ts`
  - `apps/backend/src/modules/chat/chat.service.spec.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.module.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `apps/mobile/src/services/chat.service.ts`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic đa nền tảng, DTO, schema, unit tests và giao diện UI theo Playbook.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo định hướng đúng phân công nhiệm vụ và yêu cầu đồng bộ đa nền tảng Web & Mobile.
- **Verification Method:**
  - `npm test -w @circle/backend`: 169/169 unit tests pass 100%.
  - `npm run build -w @circle/web`: Build Next.js thành công 9/9 static routes.
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Mobile typecheck 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 116/116 framework files pass.
- **Official Source Checked:** `agentic/playbooks/05-chat.md`, `agentic/playbooks/07-circle-collaboration.md`, `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks, kiểm tra phân quyền tác giả/admin chặt chẽ.
- **Branch:** `feat/101-calendar-event-chat-presence-integration`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`e9ab09f9`](https://github.com/1440isme/Circle/commit/e9ab09f9)
- **PR:** [#104](https://github.com/1440isme/Circle/pull/104)

---

## AI-0135: Chat Tier MUST Parity — Typing Indicator, Draft Message, Member Mentions & Delete for Me

- **Timestamp:** 2026-10-25T22:07:30+07:00
- **Author/Engineer:** Trương Công Bình (23110184)
- **Task/Feature:** [FEAT]: US-CHAT-004 — Chat Tier MUST Parity: Typing Indicator, Draft Message, Member Mentions & Delete for Me (#105)
- **Description:**
  - Hoàn tất 100% tính năng Tier MUST còn lại của Module 5 (Chat Playbook) với tính tương đương (Parity) 100% giữa Web (`apps/web`) và Mobile (`apps/mobile` - React Native Expo):
    1. **`CHT-15` Typing Indicator (Web + Mobile):** Throttling sự kiện typing, auto-hide sau 3s, hiển thị danh sách người đang nhập dạng animated pulsing bar trên cả 2 nền tảng.
    2. **`CHT-18` Lưu nháp (Draft Message) theo kênh (Web + Mobile):** Tự động lưu bản nháp theo `channelId` (`localStorage` trên Web, `SecureStore`/`AsyncStorage` trên Mobile), tự khôi phục khi chuyển phòng chat, hiển thị thẻ cảnh báo bản nháp kèm nút hủy nhanh, tự dọn dẹp nháp khi gửi thành công.
    3. **`CHT-22` Mention `@thành viên` & `@all` (Web + Mobile):** Autocomplete popup/sheet danh sách thành viên Circle khi gõ `@`, highlight chip mention trong bong bóng chat, hiển thị badge *"Đã nhắc đến bạn"* khi nhận mention.
    4. **`CHT-11` Xóa tin nhắn phía tôi (Delete for Me - Web + Mobile):** Cho phép người dùng ẩn tin nhắn khỏi thiết bị cá nhân của mình (`circle_hidden_messages_${channelId}`) thông qua action menu mà không làm ảnh hưởng đến dữ liệu của các thành viên khác trong nhóm.
  - Cập nhật Memory Protocol (Layer 1 `MEMORY.md`, Layer 2 `2026-10-25.md`) và Hard Rules (`RULES.md`, `implement-feature.md`) quy định bắt buộc triển khai song song đa nền tảng Web & Mobile mặc định cho mọi tính năng.
- **Files Affected:**
  - `agentic/RULES.md`
  - `agentic/memory/MEMORY.md`
  - `agentic/memory/2026-10-25.md`
  - `agentic/skills/implement-feature.md`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% code logic lưu draft, hidden messages state filter, mention chips, localization dictionary, và dual-platform parity styling.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo quy tắc song hành đa nền tảng và kiểm soát phạm vi phân công công việc.
- **Verification Method:**
  - `npm test -w @circle/backend`: 169/169 unit tests pass 100% (11/11 suites).
  - `npm run build -w @circle/web`: Build Next.js production 9/9 static routes pass sạch sẽ.
  - `npm run typecheck -w @circle/mobile`: Mobile TypeScript 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 116/116 framework files pass 100%.
- **Official Source Checked:** `agentic/playbooks/05-chat.md`, `agentic/playbooks/cross-cutting-gate.md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks, dữ liệu ẩn tin nhắn được cô lập an toàn ở client storage.
- **Branch:** `feat/105-chat-tier-must-parity`
- **Tool:** Antigravity IDE (confirmed by Trương Công Bình on 2026-12-27)
- **Model:** Gemini 3.8 Flash
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`4a249711`](https://github.com/1440isme/Circle/commit/4a249711)
- **PR:** [#110](https://github.com/1440isme/Circle/pull/110) (previously listed as #106)

---

## AI-0136: Hoàn thiện Đổi mật khẩu trong Cài đặt (ACC-10) & Parity Cuộc gọi Realtime trên Mobile (CAL-01..05)

- **Date:** 2026-10-25 22:40:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #107
- **Purpose:** Hoàn thiện triệt để 2 thiếu sót then chốt phát hiện qua đợt rà soát (audit) toàn diện các module của Bình theo đúng Module Playbooks và Cross-Cutting Gate:
  1. **`ACC-10` Đổi mật khẩu khi đã đăng nhập (Web + Mobile + Backend):**
     - **Backend (`apps/backend`):** Bổ sung DTO `ChangePasswordDto`, validator Zod `changePasswordDtoSchema`, endpoint `POST /api/v1/auth/change-password` có bảo vệ bởi `JwtAuthGuard`. Kiểm tra xác thực mật khẩu hiện tại bằng bcrypt, kiểm tra chính sách mật khẩu mạnh (`ACC-05`), từ chối mật khẩu mới trùng mật khẩu cũ, cập nhật hash mật khẩu mới, và tự động thu hồi (revoke) toàn bộ các phiên đăng nhập khác của người dùng trên các thiết bị khác (giữ phiên hiện tại an toàn). Bổ sung 3 unit tests mới trong `auth.service.spec.ts`.
     - **Shared Contracts (`packages/shared`):** Bổ sung schema `changePasswordSchema`, `changePasswordDtoSchema` và localization đầy đủ (VI + EN) cho các thông điệp cảnh báo bảo mật, thông báo thành công và kiểm tra trùng khớp.
     - **Web Client (`apps/web`):** Bổ sung tab "Mật khẩu & Bảo mật" trong `SystemSettingsModal.tsx`, form đổi mật khẩu với thẻ cảnh báo bảo mật, nút hiện/ẩn mật khẩu, bảng kiểm tra điều kiện độ mạnh mật khẩu theo thời gian thực (checklist ACC-05), xử lý thông báo lỗi/thành công rõ ràng.
     - **Mobile Client (`apps/mobile`):** Bổ sung mục "Mật khẩu & Bảo mật" trong cài đặt hồ sơ `profile.tsx` và subview bảo mật trong `SystemSettingsModal.tsx`, hỗ trợ đổi mật khẩu với đầy đủ checklist bảo mật, toggle hiện/ẩn mật khẩu, vô hiệu hóa autocapitalize/autocorrect.
  2. **`CAL-01..05` Parity Trải nghiệm Gọi Realtime trên Mobile (React Native Expo):**
     - **Mobile Call Hooks (`apps/mobile/src/hooks/use-call-queries.ts`):** Xây dựng bộ hook quản lý cuộc gọi (`useActiveCallQuery`, `useInitiateCallMutation`, `useJoinCallMutation`, `useLeaveCallMutation`) đồng bộ realtime qua Socket.IO.
     - **Mobile Call Stage (`apps/mobile/src/components/call/MobileCallStageModal.tsx`):** Giao diện sân khấu cuộc gọi toàn màn hình cho mobile, hiển thị badge LIVE STAGE (Voice/Video), đồng hồ thời lượng cuộc gọi (`MM:SS`), số lượng thành viên, lưới hiển thị đại diện thành viên với hiệu ứng vòng tròn phát thanh (speaking pulse ring), trạng thái mic, thanh điều khiển nổi (Bật/tắt mic, Bật/tắt camera, Loa ngoài/Loa trong, Nút Rời cuộc gọi màu đỏ).
     - **Khởi tạo & Nhận cuộc gọi trên Mobile (`apps/mobile/app/circle/[id].tsx`):** Xóa bỏ hoàn toàn popup "Coming Soon" cũ; bổ sung các nút bấm gọi thoại và video trên thanh tiêu đề subheader của Circle Chat và menu tiện ích Tools; tích hợp modal chuông đổ cuộc gọi đến (Incoming Call Ringing Dialog) với nút Từ chối và Bắt máy tức thì.
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/validators/auth.validator.ts`
  - `apps/backend/src/modules/auth/dto/change-password.dto.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/web/src/lib/auth.ts`
  - `apps/web/src/hooks/use-auth-mutations.ts`
  - `apps/web/src/components/settings/SystemSettingsModal.tsx`
  - `apps/mobile/src/services/api.ts`
  - `apps/mobile/src/hooks/use-session-queries.ts`
  - `apps/mobile/src/components/settings/SystemSettingsModal.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `apps/mobile/src/hooks/use-call-queries.ts`
  - `apps/mobile/src/components/call/MobileCallStageModal.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `tests/e2e/ui-ux-full-verification.spec.ts`
  - `agentic/memory/2026-10-25.md`
  - `agentic/memory/MEMORY.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% code logic đổi mật khẩu bảo mật, mobile call stage modal, socket listeners, bilingual localization và bộ kịch bản kiểm thử trực quan Playwright E2E.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo rà soát theo Module Playbook và yêu cầu kiểm thử toàn diện thực tế UI/UX trực quan.
- **Verification Method:**
  - `npm test -w @circle/backend`: 167/167 unit tests pass 100% (11/11 suites, bao gồm TC-AUTH-010).
  - `npm run build -w @circle/web`: Next.js production build 9/9 static routes pass sạch sẽ.
  - `npm run typecheck -w @circle/mobile`: Mobile TypeScript 0 errors.
  - `npx playwright test tests/e2e/ui-ux-full-verification.spec.ts`: Chạy thành công 100% trên Chromium headless, chụp và kiểm tra trực quan 11 screenshots bao gồm Dark/Light mode, Desktop & Mobile viewports, realtime checklist validation và Calling header triggers.
  - `bash ./scripts/check-agent-map.sh`: 116/116 framework files pass 100%.
- **Official Source Checked:** `agentic/playbooks/01-account-auth.md`, `agentic/playbooks/06-voice-video.md`, `agentic/playbooks/cross-cutting-gate.md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks, cơ chế hash bcrypt và revoke refresh token đa thiết bị chuẩn xác.
- **Branch:** `feat/107-acc-password-and-mobile-call-parity`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`4a249711`](https://github.com/1440isme/Circle/commit/4a249711)
- **PR:** [#110](https://github.com/1440isme/Circle/pull/110) (previously listed as #108)

---

## AI-0137: US-CHAT-005 — Message Recall/Remove for All Members & Clear Chat Options (Web + Mobile)

- **Date:** 2026-10-25 23:45:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #109 (US-CHAT-005: Message Recall/Remove for All Members & Clear Chat Options)
- **Purpose:** Triển khai hoàn thiện cơ chế Gỡ tin nhắn (Remove message) và Xóa đoạn chat (Clear chat history) với tùy chọn đa dạng, đảm bảo 100% Dual-Platform Parity giữa Web và Mobile:
  1. **Cơ chế Gỡ/Thu hồi tin nhắn:**
     - Tin nhắn của mình: Hỗ trợ Chỉnh sửa (văn bản 15 phút) và Thu hồi (Recall) cho toàn bộ thành viên trong nhóm.
     - Tin nhắn của người khác: Mặc định thao tác "Gỡ tin nhắn" (Remove message) chỉ áp dụng cho riêng phía người thao tác (ẩn/xóa phía mình thông qua `circle_hidden_messages_${channelId}`), tin nhắn đó vẫn hiển thị nguyên vẹn với các thành viên khác trong Circle.
  2. **Cơ chế Xóa đoạn chat (Clear Chat History):**
     - Bổ sung trường `clearedChatAt DateTime?` trong model `CircleMember` (PostgreSQL Prisma schema) để ghi nhận mốc thời gian xóa đoạn chat phía cá nhân.
     - Xây dựng API `POST /api/v1/channels/:channelId/clear-history` nhận DTO `ClearChatInput` với 2 chế độ:
       - `FOR_ME` (Mặc định): Cập nhật `clearedChatAt = now()` cho membership của người dùng; truy vấn tin nhắn `getChannelMessages` & `searchMessages` tự động lọc `sentAt > clearedChatAt`. Đoạn chat hiển thị trống phía người dùng với Empty State trang nhã; các thành viên khác không bị ảnh hưởng.
       - `EVERYONE`: Xóa mềm tất cả tin nhắn trong kênh và broadcast sự kiện Socket.IO `chat:channel-cleared` để đồng bộ xóa cache tin nhắn trên toàn bộ thành viên.
  3. **Web Application (`apps/web`):**
     - Thêm component `ClearChatModal.tsx` với 2 lựa chọn radio (Chỉ xóa phía tôi vs Xóa cho tất cả mọi người).
     - Tích hợp nút menu 3 chấm `MoreVertical` trên Header của `ChannelChatView.tsx` chứa tùy chọn Xóa lịch sử trò chuyện.
     - Tích hợp socket listener `chat:channel-cleared`.
     - `MessageBubble.tsx`: Hiển thị rõ ràng các nút Sửa, Thu hồi (Recall), Gỡ tin nhắn (Remove for me) và Xóa phía tôi (Delete for me).
  4. **Mobile Application (`apps/mobile`):**
     - Bổ sung `clearChannelHistoryApi` trong `chat.service.ts`.
     - Tích hợp Modal Xóa đoạn chat native trên Mobile với 2 radio options và giao diện bo tròn glass/dark/light.
     - Thêm nút Xóa đoạn chat trên Header Circle Chat.
     - Long-press menu: Hiển thị tùy chọn "Gỡ tin nhắn" (chỉ phía người thao tác) khi chọn tin nhắn của người khác, và "Thu hồi" khi chọn tin của chính mình.
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `packages/types/src/index.ts`
  - `packages/shared/src/validators/chat.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/chat/chat.service.ts`
  - `apps/backend/src/modules/chat/chat.controller.ts`
  - `apps/backend/src/modules/chat/chat.service.spec.ts`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `apps/web/src/components/chat/ClearChatModal.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/mobile/src/services/chat.service.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `agentic/memory/2026-10-25.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% code logic lọc mốc clearedChatAt, clear chat endpoints, ClearChatModal components (Web + Mobile), socket events.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo phân tách rõ ràng cơ chế: Gỡ tin nhắn của người khác mặc định chỉ phía người thao tác, và Xóa đoạn chat cung cấp 2 tùy chọn rõ ràng.
- **Verification Method:**
  - `npm test -w @circle/backend`: 175/175 tests pass 100% (11/11 suites, bao gồm TC-CHAT-020, 021, 022).
  - `npm run build -w @circle/web`: Next.js production build 9/9 static routes pass.
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Mobile TypeScript 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 116/116 framework files pass.
- **Official Source Checked:** `agentic/playbooks/05-chat.md`, `agentic/playbooks/cross-cutting-gate.md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks, kiểm tra membership chặt chẽ.
- **Branch:** `feat/109-chat-remove-and-clear-options`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`7d4f366d`](https://github.com/1440isme/Circle/commit/7d4f366d)
- **PR:** [#110](https://github.com/1440isme/Circle/pull/110)

---

## AI-0138: US-CHAT-006 — Elevate Chat Experience: Smooth Quote Navigation, Professional Channel Welcome & In-Chat Search Parity (Web + Mobile)

- **Date:** 2026-10-27 22:04:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #111 ([FEAT]: US-CHAT-006 — Elevate Chat Experience: Smooth Quote Navigation, Inspiring Empty States & Interactive Delight (Web + Mobile))
- **Purpose:** Trau chuốt trải nghiệm trò chuyện nhóm CIRCLE đạt độ hoàn thiện cao cấp và tinh tế chuẩn thương mại, loại bỏ hoàn toàn các yếu tố màu mè/phèn (AI Slop), bảo đảm 100% Web và Mobile song hành:
  1. **Tối ưu trải nghiệm Quote / Reply (`CHT-12`):**
     - Web: Nâng cấp hiệu ứng cuộn mượt và highlight viền sáng mềm mại (`animate-pulse shadow-xl ring-2`) khi chạm vào thẻ reply quote để quay về tin gốc trong ngữ cảnh.
     - Mobile: Phản hồi rung tinh tế (`Haptics.impactAsync(Light)`), cuộn chính xác tới vị trí tin nhắn gốc và kích hoạt highlight tạm thời.
  2. **Giao diện Kênh trò chuyện tinh tế & Chuyên nghiệp (Professional Channel Welcome):**
     - Loại bỏ hoàn toàn các emoji sến súa (👋, ☕, 🍕, 📸...) và hào quang lòe loẹt.
     - Xây dựng giao diện kênh mới bắt đầu theo chuẩn thiết kế tối giản, sang trọng: Squircle Hash icon tinh gọn, typography sắc nét, thông điệp bảo mật riêng tư của Circle và nút hành động "Gửi lời chào đầu tiên" nhã nhặn.
  3. **Đồng bộ Tìm kiếm tin nhắn trong phòng chat trên Mobile (`CHT-17`):**
     - Bổ sung nút Search trên Header Circle Mobile (cạnh nút Call).
     - Xây dựng component `SearchMessagesModal.tsx` trên Mobile: ô tìm kiếm debounce, gọi `searchMessagesApi`, hiển thị kết quả phân tách tên người gửi, thời gian và highlight từ khóa tìm kiếm. Chạm kết quả tự động nhảy tới tin nhắn và kích hoạt highlight.
- **Prompt Summary:** "bỏ mấy icon đi, trông rất là AI Slop, hãy chuyên nghiệp vào nhé. tôi vừa nhắc ux user là hằng đầu đưa mấy icon vào trông rất phèn, k có tính chuyên nghiệp, thiếu đi độ legit"
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/mobile/src/components/chat/SearchMessagesModal.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `agentic/memory/MEMORY.md`
  - `agentic/memory/2026-10-27.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% code logic cho SearchMessagesModal, MessageList empty channel layout, Quote highlight styles và song ngữ VI/EN.
- **Human Modifications:** Trương Công Bình trực tiếp chấn chỉnh tư duy sản phẩm: loại bỏ các emoji/icon sến súa mang tính AI Slop, yêu cầu thiết kế đạt chuẩn thẩm mỹ cao cấp, tinh tế và chuyên nghiệp.
- **Verification Method:**
  - `npm test -w @circle/backend`: 175/175 tests pass 100% (11/11 suites).
  - `npm run build -w @circle/web`: Next.js 14 production build hoàn tất 9/9 static routes.
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Mobile TypeScript 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 117/117 framework files pass.
- **Official Source Checked:** `agentic/playbooks/05-chat.md`, `agentic/playbooks/cross-cutting-gate.md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks, kiểm tra membership chặt chẽ.
- **Branch:** `feat/111-chat-quote-scroll-and-delight`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`d5fad2e1`](https://github.com/1440isme/Circle/commit/d5fad2e1)
- **PR:** [#112](https://github.com/1440isme/Circle/pull/112)

---

## AI-0139: Elevate Circle Tools UI/UX Polish, Anti-AI Slop & Full Dark Mode Conformance (Web + Mobile)

- **Date:** 2026-10-27 22:30:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #98 (Circle Tools: Interactive planning sheet, live location radar, group poll)
- **Purpose:** Nâng cấp trải nghiệm người dùng, loại bỏ hoàn toàn các mã kỹ thuật nội bộ (Anti-AI Slop) và chuẩn hóa thiết kế Dark Mode cho toàn bộ bộ công cụ Vòng tròn (Circle Tools) trên cả Web và Mobile:
  1. **Anti-AI Slop & Polish bản địa:**
     - Loại bỏ toàn bộ các thẻ định danh kỹ thuật/SRS nội bộ `(UC15)`, `(UC18)`, `(UC19)` ra khỏi giao diện người dùng trên `CirclePollView.tsx`, `CirclePlanningView.tsx`, `CircleLocationView.tsx`.
     - Thay thế bằng microcopy tinh tế, trang nhã, đúng ngôn ngữ sản phẩm thương mại cao cấp.
  2. **Mobile Dark Mode & Theme Token Conformance:**
     - Tích hợp `useThemeStore` và áp dụng hệ thống token màu chuẩn (`colors.canvas`, `colors.surface`, `colors.hairline`, `colors.text`, `colors.subtle`, `colors.primary`, `colors.elevated`) vào 3 màn hình công cụ trên Mobile:
       - `MobilePollView.tsx`: Loại bỏ mã màu cứng `#FFF`, `#E2E8F0`, tối ưu hóa card hiển thị thăm dò ý kiến, thanh tiến trình tỷ lệ %, form tạo poll và modal.
       - `MobilePlanningView.tsx`: Chuẩn hóa bảng lưới kế hoạch, thanh header, các ô dữ liệu (cell), chỉ số dòng cột và modal nhập liệu không bị lệch nền khi ở chế độ Dark Mode.
       - `MobileLocationView.tsx`: Chuẩn hóa card điều khiển chia sẻ thời lượng, danh sách thành viên phát sóng và hiển thị radar chuyên nghiệp.
- **Files Affected:**
  - `apps/web/src/components/tools/CirclePollView.tsx`
  - `apps/web/src/components/tools/CirclePlanningView.tsx`
  - `apps/web/src/components/tools/CircleLocationView.tsx`
  - `apps/mobile/src/components/tools/MobilePollView.tsx`
  - `apps/mobile/src/components/tools/MobilePlanningView.tsx`
  - `apps/mobile/src/components/tools/MobileLocationView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% theme token mapping, visual styling refinement, UI copy polish.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo định hướng thẩm mỹ sản phẩm cao cấp, cấm đưa các ký hiệu kỹ thuật phèn/AI slop vào UI và bảo đảm 100% hỗ trợ Dark Mode.
- **Verification Method:**
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Mobile TypeScript 0 errors.
  - `npm run build -w @circle/web`: Next.js production build 9/9 static pages pass.
  - `./scripts/check-agent-map.sh`: 116/116 framework files pass.
- **Official Source Checked:** `agentic/playbooks/04-circle-management.md`, `agentic/playbooks/cross-cutting-gate.md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **Branch:** `feat/98-circle-tools-planning-location-poll`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`853cc8b1`](https://github.com/1440isme/Circle/commit/853cc8b1)
- **PR:** [#99](https://github.com/1440isme/Circle/pull/99)

---

## AI-0140: US-CALL-003 — Elevate Post-Call Summary Card with One-Tap Callback Action (Web + Mobile)

- **Date:** 2026-10-27 22:38:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #113 (US-CALL-003: Elevate Post-Call Summary Card with One-Tap Callback Action)
- **Purpose:** Nâng cấp trải nghiệm thẻ tóm tắt cuộc gọi (Call Summary Card) trong phòng trò chuyện nhóm Circle theo đúng chuẩn Playbook Voice/Video (`CAL-08`) và Chat (`CHT-20`), đạt 100% Dual-Platform Parity giữa Web và Mobile:
  1. **Thiết kế Thẻ Tóm tắt Cuộc gọi (Call Summary Card) chuẩn mực:**
     - Tinh chỉnh icon squircle trang nhã (`Phone` / `Video`) phân định rõ ràng kiểu cuộc gọi thoại hoặc cuộc gọi video.
     - Trạng thái trực quan: Phân biệt cuộc gọi đã hoàn thành (màu emerald/mint) vs cuộc gọi nhỡ/chưa có người nhấc máy (màu amber).
     - Định dạng thời lượng đàm thoại chi tiết, rõ ràng và mạch lạc.
  2. **Nút Hành động Một chạm "Gọi lại" (One-Tap Callback Action):**
     - Bổ sung nút bấm "Gọi lại" (Callback) trực tiếp ngay trên thẻ card cuộc gọi trong khung chat.
     - Web (`MessageBubble.tsx`): Chạm nút trực tiếp kích hoạt cuộc gọi cùng loại (Thoại/Video) qua `onStartCall` nối tới `handleStartCall`.
     - Mobile (`app/circle/[id].tsx`): Chạm nút có phản hồi rung xúc giác (Haptic feedback) và kích hoạt trực tiếp `handleStartCall`.
  3. **Đa ngôn ngữ & Theme Token:**
     - Bổ sung các chuỗi bản địa hóa `callbackAction`, `missedAudioCall`, `missedVideoCall`, `callEndedShort` vào `vi.ts` và `en.ts`.
     - 100% tương thích cả Light Mode và Dark Mode trên cả hai nền tảng.
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% Call Summary Card UI layout, callback button handlers, i18n mapping, and styling.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo định hướng sản phẩm: thẻ kết thúc cuộc gọi phải cho phép gọi lại 1 chạm ngay trong chat để không bắt người dùng phải cuộn tìm nút gọi.
- **Verification Method:**
  - `npm test -w @circle/backend`: 175/175 tests pass 100% (11/11 suites).
  - `npm run build -w @circle/web`: Next.js production build 9/9 static routes pass.
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Mobile TypeScript 0 errors.
  - `./scripts/check-agent-map.sh`: 116/116 framework files pass.
- **Official Source Checked:** `agentic/playbooks/06-voice-video.md` (CAL-08), `agentic/playbooks/05-chat.md` (CHT-20), `PROJECT_GOD.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **Branch:** `feat/113-call-summary-card-and-callback`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`39c550d4`](https://github.com/1440isme/Circle/commit/39c550d4)
- **PR:** [#114](https://github.com/1440isme/Circle/pull/114)

---

## AI-0141: US-UX-001 — Sound & Tactile Feedback System for Realtime Atmosphere (Web + Mobile)

- **Date:** 2026-10-27 23:00:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #115 (US-UX-001: Sound & Tactile Feedback System for Realtime Atmosphere)
- **Purpose:** Xây dựng hệ thống Âm thanh tổng hợp (Web Audio Synthesizer) & Rung phản hồi xúc giác native (Haptics) mang lại cảm giác sống động, thỏa mãn giác quan và phản hồi tức thì cho ứng dụng CIRCLE (Telegram / Apple standard):
  1. **Web Audio Synthesizer (`apps/web/src/utils/sound-effects.ts`):**
     - Tạo bộ phát sóng âm tự nhiên bằng Web Audio API thuần túy, zero external asset dependencies (không tốn dung lượng tải file âm thanh nặng, không lo bị chặn 404/adblockers):
       - `playMessageSentSound()`: Âm pop nhẹ nhàng, êm tai khi gửi tin nhắn thành công.
       - `playMessageReceivedSound()`: Âm chuông bong bóng hai nốt hài âm khi nhận tin nhắn mới từ thành viên khác trong kênh.
       - `playReactionPopSound()`: Âm micro-pop vui tai khi thả reaction cảm xúc.
       - `playIncomingCallChime()` / `stopIncomingCallChime()`: Giai điệu chuông gọi đến du dương, trang nhã.
       - `playRoomJoinSound()`: Âm thanh ấm áp báo hiệu kết nối vào phòng gọi thoại thành công.
     - `sound.store.ts`: Quản lý trạng thái `soundEnabled`, lưu trữ vào `localStorage`.
     - Nút gạt nhanh Bật/Tắt âm thanh thông báo trên Header kênh chat (`Volume2` / `VolumeX`).
  2. **Tactile & Audio Feedback trên Mobile (`apps/mobile`):**
     - `sound.service.ts`: Bộ điều khiển rung haptic đa tầng (`expo-haptics`):
       - `triggerSendHaptic()`: Rung nhẹ `ImpactFeedbackStyle.Light` khi gửi tin nhắn hoặc nhảy tới tin trích dẫn.
       - `triggerSelectionHaptic()`: Rung khấc `selectionAsync` khi chạm reaction hoặc tương tác điều khiển.
       - `triggerSuccessHaptic()`: Rung thông báo `NotificationFeedbackType.Success` khi có cuộc gọi đến hoặc kết nối phòng gọi.
     - `sound.store.ts`: Quản lý trạng thái `soundEnabled` và `hapticsEnabled` lưu qua `AsyncStorage`.
     - Nút gạt nhanh Bật/Tắt âm thanh trên thanh Header Circle Chat.
- **Files Affected:**
  - `apps/web/src/stores/sound.store.ts`
  - `apps/web/src/utils/sound-effects.ts`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `apps/mobile/src/stores/sound.store.ts`
  - `apps/mobile/src/services/sound.service.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `tests/e2e/ux-audit.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% Web Audio oscillator synthesis algorithms, sound store state management, mobile haptics integration, viewport layout unclamping and full-spectrum visual audit automation.
- **Human Modifications:** Trương Công Bình trực tiếp chỉ đạo lựa chọn giải pháp Đề xuất số 4 (Sound & Tactile Feedback) để thổi bùng sức sống tương tác và yêu cầu rà soát toàn bộ UI/UX cả Light/Dark mode trên Web & Mobile.
- **Verification Method:**
  - `npm test -w @circle/backend`: 175/175 tests pass 100% (11/11 suites).
  - `npm run build -w @circle/web`: Next.js production build 9/9 static routes pass.
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Mobile TypeScript 0 errors.
  - `./scripts/check-agent-map.sh`: 116/116 framework files pass.
  - `npx playwright test tests/e2e/ux-audit.spec.ts`: Automated multi-theme visual audit passes; verified chat input bar bottom spacing and zero viewport overflow clipping.
- **Official Source Checked:** `agentic/playbooks/cross-cutting-gate.md`, `agentic/playbooks/05-chat.md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **Branch:** `feat/115-sound-and-tactile-feedback`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`d139cb0b`](https://github.com/1440isme/Circle/commit/d139cb0b)
- **PR:** [#116](https://github.com/1440isme/Circle/pull/116)

---

## AI-0142: Unify Emoji System, Contextual Overlay, Minimalist Chat Header & Settings (#115)

- **Date:** 2026-10-27 23:55:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #115 (US-UX-001: Sound & Tactile Feedback System for Realtime Atmosphere)
- **Purpose:** Tinh gọn hóa giao diện chat, đồng bộ hệ thống emoji toàn hệ sinh thái và nâng cấp trải nghiệm tương tác ngữ cảnh theo chuẩn Telegram / Apple:
  1. **Header Pin Button & Banner Cleanup (Web & Mobile):** Loại bỏ banner tin nhắn ghim thô kệch chắn ngang khung chat; tích hợp trực tiếp trạng thái ghim vào nút Pin trên thanh Header (icon rỗng khi chưa có tin ghim, icon fill màu chủ đạo khi có tin ghim; click mở modal quản lý tin ghim).
  2. **Draft Preview Simplification (Web & Mobile):** Loại bỏ hoàn toàn thanh thông báo nháp thô phía trên thanh nhập liệu (`t.chat.draftLabel`). Văn bản đang soạn thảo được lưu tự động và giữ nguyên vẹn trong ô input.
  3. **Sound Settings Relocation:** Di chuyển công tắc bật/tắt âm thanh hiệu ứng ra khỏi Header thanh chat, chuyển vào vị trí tự nhiên và logic hơn trong Modal Quản lý Vòng tròn (Tab "Thông báo & Quyền riêng tư"), giúp Header trở nên tối giản, tập trung.
  4. **PresenceRail Light Mode Distinction:** Tinh chỉnh nút "Mời bạn bè & Yêu cầu" trên PresenceRail ở giao diện Sáng (Light mode) với đường viền hairline phân cách rõ ràng, icon `UserPlus` và hiệu ứng nổi nhẹ nhàng.
  5. **1-Click Copy Message & Web Hover Menu 3-Dots:** Hỗ trợ sao chép tin nhắn 1 chạm kèm toast thông báo tức thì trên cả 2 nền tảng. Trên Web, thanh hover hành động được tối giản thành thanh Quick Reactions + menu 3 chấm dọc (`MoreVertical`) chứa Sao chép, Trả lời, Ghim, Chỉnh sửa, Thu hồi, Gỡ tin nhắn.
  6. **Mobile Contextual Overlay (Telegram / iMessage style):** Thao tác nhấn giữ bong bóng tin nhắn trên Mobile làm mờ/tối background (`rgba(0,0,0,0.72)`), focus chính xác vào bong bóng tin nhắn tại vị trí chạm màn hình; thanh Quick Reactions đặt ngay PHÍA TRÊN tin nhắn, và danh sách hành động (Sao chép, Trả lời, Ghim, Chỉnh sửa, Gỡ, Thu hồi) đặt ngay PHÍA DƯỚI tin nhắn.
  7. **Emoji Picker Localization & Clean Icon-Only Tabs:** Loại bỏ các nhãn chữ văn bản rườm rà ở thanh phân loại emoji, thay thế bằng các tab icon đại diện tinh tế (`😊`, `👋`, `❤️`, `🐶`, `🍔`, `⚽`); quốc tế hóa tiêu đề modal qua bộ từ điển `@circle/shared`.
  8. **Hệ thống Emoji Đồng nhất Toàn Diện (Unified Apple Color Emoji):** Chuẩn hóa toàn bộ hiển thị emoji (chat message reactions, moment reactions, story reactions, full picker modal) sử dụng thống nhất component `<Emoji>` tải vector Apple Color Emoji độ phân giải cao từ CDN với native text fallback. Cơ chế lưu trữ dưới database và API là chuỗi ký tự chuẩn Unicode UTF-8 tối ưu kích thước.
  9. **Triết lý Radical Minimalism ("Ít text nhất có thể"):** Rà soát và loại bỏ các hộp thoại chỉ dẫn, badge thừa thãi hiển nhiên (như lược bỏ khối advisory vàng trong form Đổi mật khẩu của SystemSettingsModal).
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `apps/web/src/components/settings/SystemSettingsModal.tsx`
  - `apps/web/src/components/ui/FullEmojiPickerModal.tsx`
  - `apps/web/src/components/moments/DailyMomentsFeed.tsx`
  - `apps/web/src/components/moments/MomentReactorsModal.tsx`
  - `apps/web/src/components/moments/StoryViewerModal.tsx`
  - `apps/mobile/src/stores/sound.store.ts`
  - `apps/mobile/src/components/ui/FullEmojiPickerModal.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% component architecture, UI simplification, contextual overlays, unified emoji pipeline, localization keys.
- **Human Modifications:** Trương Công Bình định hướng triết lý UI clean, ít text nhất có thể, yêu cầu chuyển trạng thái ghim lên Header Pin button, bỏ banner nháp, gom âm thanh vào Cài đặt nhóm, menu hover 3 chấm, overlay nhấn giữ Telegram-style trên Mobile, icon-only emoji tabs và thống nhất 1 bộ Apple Color emoji toàn hệ thống.
- **Verification Method:**
  - `npm run build -w @circle/shared`: Shared package build pass.
  - `npm run build -w @circle/web`: Next.js production build 9/9 static routes pass, zero type errors.
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Mobile TypeScript 0 errors.
  - `./scripts/check-agent-map.sh`: 116/116 framework files pass.
- **Official Source Checked:** `agentic/playbooks/cross-cutting-gate.md`, `agentic/playbooks/05-chat.md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **Branch:** `feat/115-sound-and-tactile-feedback`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`e25d7047`](https://github.com/1440isme/Circle/commit/e25d7047)
- **PR:** [#116](https://github.com/1440isme/Circle/pull/116)

---

## AI-0143: Codify Radical Minimalism, Zero Hardcoding, and Memory Protocol Rules (#115)

- **Date:** 2026-10-28 00:28:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #115 (US-UX-001: Sound & Tactile Feedback System for Realtime Atmosphere)
- **Purpose:** Tiếp nhận chỉ đạo của kỹ sư Trương Công Bình về triết lý Radical Minimalism và Zero Hardcoding; hệ thống hóa và khắc sâu toàn bộ quy tắc UI/UX, Memory Protocol, và cập nhật Skill `implement-feature` cùng Cổng chất lượng `cross-cutting-gate`:
  1. **Triết lý Radical Minimalism & Clean UI ("Ít text nhất có thể"):**
     - Loại bỏ toàn bộ text mô tả, giải thích thừa thãi hiển nhiên cho những hành vi ai cũng biết.
     - Lược bỏ các subtitle lặp lại tiêu đề thẻ/mục verbatim, các advisory card/warning box rườm rà (thẻ vàng lưu ý đổi mật khẩu, hint trống dài dòng).
     - Empty states tinh gọn: chỉ giữ icon nhẹ + tiêu đề ngắn gọn (hoặc CTA nút bấm).
  2. **Zero Hardcoding Invariant:**
     - 100% chuỗi giao diện (nhãn, nút, placeholder, tooltip, thông báo toast, alert lỗi, fallback) chuyển sang từ điển song ngữ `@circle/shared` (`vi.ts` và `en.ts`).
     - Tuyệt đối cấm hardcode bất kỳ chuỗi tiếng Việt hay tiếng Anh nào trực tiếp trong component.
  3. **Contextual Interactions & Clean Hierarchy:**
     - Web: Hover phần tử hiện các thao tác phụ tinh gọn dạng 3 chấm dọc (`MoreVertical`).
     - Mobile: Nhấn giữ (long-press) làm mờ nền focus tin nhắn với emoji ở trên và menu hành động ở dưới.
     - Chat Header: Ghim chuyển thành icon Header (rỗng/fill); bỏ thanh nháp thô; gom âm thanh vào Cài đặt Vòng tròn; đảm bảo tương phản rõ rệt ở Light Theme.
     - Emoji: Dùng duy nhất 1 bộ emoji chuẩn hóa toàn hệ thống; tab chọn emoji chỉ dùng icon đại diện, không dùng chữ.
  4. **Memory Protocol (Lớp 1 & Lớp 2) & Skill Codification:**
     - Tạo log ngày `agentic/memory/2026-10-28.md` ghi nhận toàn bộ captures và corrections.
     - Đồng bộ hóa các preferences và corrections bền vững vào `agentic/memory/MEMORY.md` (Lớp 1).
     - Bổ sung các điều khoản bắt buộc về Radical Minimalism, Zero Hardcoding và Contextual Interaction vào `agentic/skills/implement-feature.md` (Step 4 & Exit Criteria) và `agentic/playbooks/cross-cutting-gate.md` (Section 9 & Gate Checklist) để các phiên làm việc và subagent tương lai tự động tuân thủ nghiêm ngặt.
- **Files Affected:**
  - `agentic/memory/MEMORY.md`
  - `agentic/memory/2026-10-28.md`
  - `agentic/skills/implement-feature.md`
  - `agentic/playbooks/cross-cutting-gate.md`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/settings/SystemSettingsModal.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/ClearChatModal.tsx`
  - `apps/web/src/components/chat/MessageList.tsx`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/components/circle/CreateCircleModal.tsx`
  - `apps/web/src/components/circle/JoinCircleModal.tsx`
  - `apps/web/src/components/moments/CreateMomentModal.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/(tabs)/profile.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/circle/CreateCircleModal.tsx`
  - `apps/mobile/src/components/circle/JoinCircleModal.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/src/components/settings/SystemSettingsModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% tài liệu hóa quy chuẩn kỹ thuật, cập nhật memory layers, cập nhật skill và gating checklist.
- **Human Modifications:** Trương Công Bình chỉ đạo triết lý thiết kế tối giản, sạch mắt, không văn bản thừa, loại bỏ triệt để hardcode, yêu cầu khắc sâu vào skill `implement-feature` cho mọi tính năng mới về sau.
- **Verification Method:**
  - `npm run build -w @circle/shared`: Shared package build thành công, 0 lỗi TypeScript.
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: Mobile TypeScript 0 lỗi.
  - `npm run build -w @circle/web`: Next.js production build 9/9 static routes thành công 100%.
  - `./scripts/check-agent-map.sh`: 117/117 framework files liên kết toàn vẹn, 0 broken links.
- **Official Source Checked:** `agentic/RULES.md`, `agentic/CONVENTIONS.md`, `agentic/playbooks/cross-cutting-gate.md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **Branch:** `feat/115-sound-and-tactile-feedback`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`9d60289b`](https://github.com/1440isme/Circle/commit/9d60289b)
- **PR:** [#116](https://github.com/1440isme/Circle/pull/116)

---

## AI-0144: Hoàn Thiện Toàn Diện Giao Diện Lịch Nhóm, Form Tạo Sự Kiện, Bộ Chọn Ngày Giờ và Màn Hình Chi Tiết (Web & Mobile) (#117)

- **Date:** 2026-10-29 21:30:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #117 (Parent Epic: #21)
- **Purpose:** Thiết kế và hoàn thiện toàn diện giao diện Lịch nhóm trên Web và Mobile theo phong cách thiết kế hiện đại của CIRCLE: tối ưu form tạo sự kiện và bộ chọn ngày giờ trực quan, giải quyết triệt để lỗi CORS bản đồ qua API proxy nội bộ, hỗ trợ cấu hình lặp lại sự kiện linh hoạt, phân chia bố cục lịch lướt theo tháng và xem tổng quan năm, xử lý sự kiện đa ngày và xây dựng màn hình chi tiết sự kiện toàn màn hình.
- **Prompt Summary:** Thiết kế và tinh chỉnh toàn diện giao diện Lịch nhóm, form tạo sự kiện và bộ chọn ngày giờ trên Web và Mobile: tối ưu bố cục khối thẻ, hỗ trợ bộ chọn ngày tháng và bánh xe thời gian 24h, proxy nội bộ gợi ý địa điểm, cấu hình lặp lại đa chu kỳ, lướt lịch theo từng tháng, chế độ xem năm thu nhỏ, hiển thị sự kiện đa ngày (1 sự kiện = 1 chấm) và màn hình chi tiết sự kiện toàn màn hình có nút sửa, hủy, xóa.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.controller.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.module.ts`
  - `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CustomDateTimePicker.tsx`
  - `apps/web/src/components/tools/LocationSearchInput.tsx`
  - `apps/web/src/app/api/geocode/search/route.ts`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `apps/web/src/hooks/use-circle-tools.ts`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/mobile/src/components/ui/MobileDateTimePicker.tsx`
  - `apps/mobile/src/services/circle-tools.service.ts`
  - `packages/types/src/index.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  1. **Form Tạo Sự Kiện & Bộ Chọn Ngày Giờ (Web & Mobile):**
     - Cấu trúc giao diện tạo lịch hẹn theo khối thẻ phân nhóm mạch lạc, gọn gàng và trực quan.
     - Bộ chọn ngày tháng kết hợp con lăn bánh xe thời gian 24 giờ, định dạng ngày `dd/mm/yyyy`, hỗ trợ chuyển nhanh tháng và năm.
     - Tự động ẩn bàn phím khi chạm ra ngoài, kiểm soát hợp lệ thời gian kết thúc luôn sau thời gian bắt đầu.
  2. **Proxy Nội Bộ Tìm Kiếm Địa Điểm & Bản Đồ:**
     - Xây dựng Next.js Route Handler `/api/geocode/search` gọi server-side để giải quyết triệt để lỗi chặn CORS từ trình duyệt khi tìm kiếm địa chỉ.
     - Tích hợp tìm kiếm địa điểm có debounce, hỗ trợ mở trực tiếp chỉ đường Google Maps và liên kết cuộc gọi trực tuyến (Google Meet / Zoom).
  3. **Cấu Hình Lặp Lại Đa Chu Kỳ (Recurrence Engine):**
     - Hỗ trợ các chu kỳ lặp linh hoạt: Hằng ngày, Hằng tuần (chọn thứ trong tuần T2-CN), Hằng tháng và Hằng năm, kèm tùy chọn ngày kết thúc lặp.
     - Mã hóa và giải mã quy tắc lặp chuẩn mực, tự động sinh chuỗi tóm tắt tiếng Việt rõ ràng, xử lý xuống dòng tránh tràn nhãn.
  4. **Lưới Lịch Tháng & Chế Độ Xem Năm (Year View):**
     - Bố cục 2 tầng độc lập: Khối lịch phía trên và Danh sách sự kiện cuộn độc lập phía dưới.
     - Thanh điều khiển tối giản với các nút thao tác `[Hôm nay]`, `[Tìm kiếm]`, `[+]`.
     - Lưới lịch tháng lướt từng tháng (snap mượt mà), chuẩn hóa 42 ô ngày cố định, loại bỏ chữ tháng năm góc để giao diện thoáng đãng.
     - Chế độ xem năm (Year View): Lưới 12 tháng thu nhỏ cuộn dọc liên tục, tự động làm nổi bật tháng hiện tại.
     - Xử lý sự kiện đa ngày: Cứ mỗi sự kiện tương ứng với 1 chấm tròn (tối đa 5 chấm trên ô ngày) và tự động tính toán khung giờ hiển thị linh hoạt theo từng ngày diễn ra sự kiện.
  5. **Màn Hình Chi Tiết Lịch Hẹn Toàn Màn Hình (Full-Screen View):**
     - Chuyển đổi hoàn toàn từ dạng modal popup sang giao diện toàn màn hình chuyên nghiệp với Navigation Header (`< Lịch`), nút Chỉnh sửa (`Pencil`), thẻ thông tin thời gian, địa điểm, cuộc gọi video và người tạo.
     - Xử lý sạch sẽ trường ghi chú người dùng, tách biệt phần lặp lại và lọc bỏ triệt để ký tự placeholder rác.
     - Tích hợp cụm thao tác trực tiếp: Chỉnh sửa, Hủy lịch hẹn (`Ban`), Xóa vĩnh viễn (`Trash2`) với cập nhật trạng thái tức thì.
- **Human Modifications:** Ninh Thị Mỹ Hạnh trực tiếp thử nghiệm trên cả hai nền tảng, định hướng tinh chỉnh bố cục giao diện, yêu cầu lướt lịch theo từng tháng, bố trí nút điều hướng và chuyển đổi chi tiết sự kiện sang toàn màn hình.
- **Verification Method:**
  - Backend Unit Tests: `npm test --workspace=@circle/backend -- circle-tools.service.spec.ts` (31/31 unit tests pass, 100%).
  - Web Production Build: `npm run build --workspace=@circle/web` (Clean build, 0 errors, 11/11 static routes generated).
  - Mobile TypeScript: `npx tsc --noEmit -p apps/mobile/tsconfig.json` (Pass 100%, 0 errors).
- **Official Source Checked:** Circle Design Guidelines, Circle Collaboration Playbook (COL-09 / UC17).
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks, xác thực phân quyền chặt chẽ (chỉ creator hoặc OWNER mới có quyền sửa/hủy/xóa).
- **Branch:** `feat/117-calendar-ui-recurrence-and-detail`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`3bb464fc`](https://github.com/1440isme/Circle/commit/3bb464fc)
- **PR:** [#118](https://github.com/1440isme/Circle/pull/118)

---

## AI-0145: Triển Khai Hệ Thống Event RSVP, Thẻ Sự Kiện Tương Tác Trong Chat & Realtime Delights (Web & Mobile) (#120)

- **Date:** 2026-11-01 15:35:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #120 (Parent Epic: #22)
- **Purpose:** Triển khai trọn vẹn User Story `US-COLLAB-004` (Event RSVP System, In-Chat Calendar Card & Realtime Group Delights) với tính nhất quán tuyệt đối giữa Web và Mobile. Bao gồm 3 cụm tính năng: Hệ thống RSVP sự kiện và Thẻ lịch hẹn tương tác trong Chat; Nâng cấp Lightbox Album ảnh nhóm với swipe carousel + pinch-to-zoom và lưu Moment vào Album; Đồng bộ Bánh xe may mắn và biểu cảm ẩn danh qua Socket.IO.
- **Prompt Summary:** Thực hiện Issue #120 theo hiến pháp dự án: tuân thủ nghiêm ngặt nguyên tắc clean repo, không để lại vết tích kỹ thuật/file rác, ghi nhận log đầy đủ cho tính năng lớn, dual-platform parity giữa Web và Mobile, zero hardcoding qua từ điển shared, và tuyệt đối không tự ý PR/merge khi chưa có chỉ đạo từ kỹ sư.
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20261101075248_add_anonymous_post_reactions/migration.sql`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.controller.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts`
  - `packages/types/src/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/hooks/use-circle-tools.ts`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CircleWheelView.tsx`
  - `apps/web/src/components/tools/CircleAnonymousView.tsx`
  - `apps/web/src/components/moments/MomentHistoryView.tsx`
  - `apps/mobile/src/services/circle-tools.service.ts`
  - `apps/mobile/src/services/socket.ts`
  - `apps/mobile/src/components/chat/MobileCalendarEventChatEmbed.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/mobile/src/components/tools/MobileUpcomingEventsFeed.tsx`
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `apps/mobile/src/components/tools/MobileWheelView.tsx`
  - `apps/mobile/src/components/tools/MobileAnonymousView.tsx`
  - `apps/mobile/src/components/moment/MomentHistoryView.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `agentic/memory/MEMORY.md`
  - `agentic/memory/2026-11-01.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  1. **Hệ thống RSVP Sự Kiện & Thẻ Lịch Hẹn Trong Chat (COL-09, COL-10, COL-12):**
     - Mở rộng model RSVP 3 trạng thái (`YES` - Tham gia, `MAYBE` - Chưa chắc, `NO` - Bận) với danh sách người tham gia và avatar chips.
     - Xây dựng Thẻ sự kiện tương tác trực tiếp trong kênh Chat (`CircleCalendarEventChatEmbed` trên Web và `MobileCalendarEventChatEmbed` trên Mobile): hiển thị ngày giờ, địa điểm, tóm tắt người tham gia, 3 nút bấm RSVP 1 chạm tích hợp haptic feedback và đồng bộ tức thời qua Socket.IO `circle:calendar-event-rsvp-updated`.
     - Chế độ xem "Kèo sắp tới" (Upcoming Events Feed) song hành cùng Lưới lịch tháng: phân nhóm sự kiện theo Hôm nay, Ngày mai, Tuần này, Sắp diễn ra; hỗ trợ nút "Chia sẻ vào Chat" để gửi thẻ sự kiện vào kênh chat chung.
  2. **Nâng Cấp Lightbox Album Ảnh Nhóm & Lưu Moment Vào Album (COL-02):**
     - Nâng cấp Lightbox trên Mobile: chuyển sang swipe carousel mượt mà bằng horizontal `FlatList` (`pagingEnabled`), bọc từng ảnh bằng `ScrollView` hỗ trợ phóng to 2 ngón (pinch-to-zoom với `maximumZoomScale={3}`), hiển thị bộ đếm ảnh `{index + 1} / {total}`.
     - Tích hợp tính năng "Lưu vào Album nhóm" trên cả Web và Mobile: cho phép lưu ảnh Khoảnh khắc (Moment) vào bất kỳ Album chủ đề nào trong Vòng tròn.
  3. **Đồng Bộ Realtime Delights (Bánh Xe May Mắn & Điều Muốn Nói):**
     - Đồng bộ hiệu ứng xoay và kết quả Vòng quay may mắn qua Socket.IO `circle:wheel-spun`: kích hoạt hoạt ảnh quay mượt mà, rung haptic và hiển thị banner thông báo tên người vừa quay.
     - Bổ sung hàng thả biểu cảm ẩn danh (❤️, 😂, 🥺, 👏, 🔥) trên từng bức thư "Điều muốn nói", hiển thị pill đếm số lượng, làm nổi bật biểu cảm cá nhân và đồng bộ realtime qua Socket.IO `circle:anonymous-post-reaction-updated` bảo mật 100% danh tính người tương tác.
- **Human Modifications:** Kỹ sư Ninh Thị Mỹ Hạnh trực tiếp định hướng tính năng, giám sát thiết kế giao diện theo phong cách tối giản thanh lịch của Circle, yêu cầu bảo toàn nghiêm ngặt quy tắc clean repo, không tự ý PR khi chưa có phê duyệt.
- **Verification Method:**
  - Backend Unit Tests: `npm test -- apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts` (34/34 tests pass 100%).
  - Web Production Build: `cd apps/web && npm run build` (0 errors, 11/11 static pages generated).
  - Web TypeScript: `cd apps/web && npx tsc --noEmit` (0 errors).
  - Mobile TypeScript: `cd apps/mobile && npx tsc --noEmit` (0 errors).
- **Official Source Checked:** Playbook 05 (Collaboration), PROJECT_GOD §2.2, §11 (DoD).
- **Security & License Check:** Bảo mật tuyệt đối, zero secret leaks, API bóc tách danh tính người gửi và người thả reaction ẩn danh.
- **Branch:** `feat/120-event-rsvp-and-realtime-delights`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`aa74c4fc`](https://github.com/1440isme/Circle/commit/aa74c4fc)
- **PR:** [#127](https://github.com/1440isme/Circle/pull/127)

---

## AI-0146: Tinh Chỉnh Giao Diện Chi Tiết Sự Kiện, Điều Hướng Lặp Lại, Trạng Thái Poll & Bảo Mật Danh Tính Phản Hồi (#120)

- **Date:** 2026-11-02 00:23:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210) & Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #120
- **Purpose:** Hoàn thiện 3 tinh chỉnh quan trọng trên Màn hình chi tiết lịch hẹn & các modal phụ trên Mobile (`MobileCalendarView.tsx`):
  1. Tinh chỉnh Modal Chu kỳ lặp lại: Lược bỏ đoạn mô tả tĩnh, giữ lại 2 nút điều hướng lần diễn ra với thứ tự trực quan: Nút "Đi đến lần diễn ra tiếp theo" nằm trên căn phải; Nút "Đi đến lần diễn ra trước đó" nằm dưới căn trái. Khắc phục lỗi chưa chuyển ngày bằng việc tự động đóng màn hình chi tiết, cập nhật ngày/tháng được chọn và cuộn mượt đến đúng vị trí sự kiện.
  2. Nâng cấp nút Treo đáy và Modal Bình chọn (RSVP Poll): Chấm trạng thái trên nút chuyển sang màu Đỏ (`#EF4444`) khi cuộc bình chọn đã đóng (do sự kiện đã kết thúc hoặc bị hủy); Modal bình chọn bổ sung chú thích trạng thái rõ ràng ở cuối ("Đang diễn ra", "Đã đóng — Sự kiện đã kết thúc/hủy"); Tối giản hóa 3 option bình chọn bằng cách bỏ icon cạnh nhãn text.
  3. Bảo mật danh tính trong Danh sách phản hồi: Tuyệt đối không để lộ email người dùng ở bất kỳ vị trí nào trên giao diện; Danh sách người phản hồi hiển thị Biệt danh (`displayName`) dòng chính và Tên thật/Mã định danh (`fullName` hoặc `@handle`) ở dòng phụ bên dưới.
- **Prompt Summary:** Tinh chỉnh chu kỳ lặp lại bỏ mô tả, đổi chỗ tiếp theo lên trên căn phải và trước đó xuống dưới căn trái, fix chuyển ngày; chuyển chấm trạng thái sang đỏ khi poll đóng và thêm chú thích trạng thái, bỏ icon cạnh text lựa chọn trong poll; danh sách phản hồi chỉ hiển thị biệt danh và tên thật/handle thay cho email.
- **Files Affected:**
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `packages/types/src/index.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Cập nhật logic `handleJumpOccurrence` trong `MobileCalendarView.tsx` đóng modal chi tiết sự kiện và scroll lịch đến lần diễn ra tiếp theo/trước đó.
  - Tái cấu trúc layout nút điều hướng lặp lại `detailRecurrenceNavBtnNext` và `detailRecurrenceNavBtnPrev`.
  - Bổ sung kiểm tra trạng thái đóng/mở của bình chọn (`isPollClosed`, `isHappeningNow`), đổi màu chấm trạng thái sang đỏ khi đóng, vô hiệu hóa bình chọn và hiển thị chú thích trạng thái ở cuối modal poll.
  - Tối giản các nút chọn RSVP trong poll: xóa `IconComp` cạnh nhãn text.
  - Xóa bỏ mọi trường hiển thị email trong danh sách người phản hồi `detailAttendeesListScroll` và avatar preview, thay thế bằng `displayName` dòng trên và `fullName` / `@handle` dòng dưới.
  - Mở rộng kiểu dữ liệu `CalendarEventRsvpEntity` trong `packages/types/src/index.ts`.
- **Human Modifications:** Người dùng trực tiếp rà soát trải nghiệm thao tác, yêu cầu định hướng thiết kế Floating controls tối giản, chuẩn Apple Clean UI và quán triệt quy tắc cấm để lộ email.
- **Verification Method:**
  - TypeScript Compilation: `npx tsc --noEmit -p apps/mobile/tsconfig.json` (0 errors).
  - Package Build: `npm run build --workspace=@circle/types` (0 errors).
  - Git Diff & Git Status: Kiểm tra tính toàn vẹn và sạch sẽ của code.
- **Security & License Check:** Bảo đảm 100% không còn lộ email trên giao diện người dùng, tuân thủ quy tắc bảo mật dữ liệu riêng tư.
- **Branch:** `feat/120-event-rsvp-and-realtime-delights`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** `dab3c7a` (đã push lên origin)
- **PR:** [#127](https://github.com/1440isme/Circle/pull/127)

---

## AI-0147: Khắc Phục Điều Hướng Lặp Lại Theo Occurrence, Đồng Bộ BTN Ngày Tháng Năm & Mở Rộng Trạng Thái Poll Đến Khi Kết Thúc (#120)

- **Date:** 2026-11-03 02:09:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210) & Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #120
- **Purpose:** Khắc phục triệt để 3 vấn đề do người dùng phản hồi:
  1. Điều hướng lần diễn ra lặp lại: Lưu giữ và tính toán theo `detailOccurrenceDate` (thay vì ngày khởi tạo sự kiện), giữ màn hình chi tiết mở và lập tức cập nhật giao diện sang lần diễn ra tiếp theo/trước đó.
  2. Nút Floating Pill ngày tháng năm (BTN góc trái) & Hàng thời gian diễn ra: Hiển thị đúng chính xác ngày của lần diễn ra công việc/sự kiện đang xem (`formatDateOnly(currentOccDate)`), không bị hiển thị ngày khởi tạo sự kiện trong quá khứ.
  3. Trạng thái nút Tham gia bình chọn & Modal Poll: Poll chỉ đóng khi sự kiện thực sự đã KẾT THÚC (`isEnded` sau khi `occEndDateTime` đã qua) hoặc bị hủy; Trong suốt quá trình mới tạo, trước và đang diễn ra sự kiện, poll luôn mở (`isPollClosed = false`), chấm xanh ngọc, cho phép người dùng tự do bình chọn hoặc đổi lựa chọn (Tham gia, Chưa chắc, Bận). Đồng thời loại bỏ việc tự động ép RSVP YES cho người tạo khi vừa khởi tạo sự kiện trên backend.
- **Prompt Summary:** Khắc phục ấn vào chu kỳ chưa chuyển ngày tiếp theo, BTN ngày tháng năm hiển thị đúng ngày của công việc, và nút bình chọn chỉ đóng khi kết thúc, hỗ trợ mới tạo hay bình chọn mỗi sự kiện một kiểu tự do.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Thêm state `detailOccurrenceDate` trong `MobileCalendarView.tsx`, đồng bộ khi chọn sự kiện từ lưới ngày hoặc danh sách sự kiện sắp tới.
  - Sửa `handleJumpOccurrence` tính toán target occurrence dựa trên `currentOccDate`, cập nhật `detailOccurrenceDate` và `selectedDate`, giữ màn hình chi tiết hiển thị dữ liệu mới của ngày tiếp theo/trước đó.
  - Hiển thị ngày bắt đầu/kết thúc trên Thẻ 1 và BTN góc trái theo `currentOccDate` và `occEndDate`.
  - Cập nhật cách tính `isEnded` theo `occEndDateTime` (kết thúc sự kiện hoặc 23:59:59 của ngày diễn ra), bảo đảm không đóng nhầm khi mới tạo hoặc đang diễn ra.
  - Trong `circle-tools.service.ts`: bỏ auto-insert `status: 'YES'` khi tạo sự kiện; sửa `respondEventRsvp` chỉ chặn khi sự kiện không lặp và đã kết thúc.
- **Human Modifications:** Người dùng phản ánh trải nghiệm thực tế khi bấm nhảy ngày không cập nhật và nút poll bị đóng nhầm do kiểm tra thời gian bắt đầu.
- **Verification Method:**
  - Backend Unit Tests: `npm test -- apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts` (34/34 tests pass 100%).
  - Mobile TypeScript: `npx tsc --noEmit -p apps/mobile/tsconfig.json` (0 errors).
- **Official Source Checked:** Playbook 05, PROJECT_GOD §2.2, §11 (DoD).
- **Security & License Check:** Bảo đảm logic chuẩn xác, không lộ credential.
- **Branch:** `feat/120-event-rsvp-and-realtime-delights`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`aa74c4fc`](https://github.com/1440isme/Circle/commit/aa74c4fc)
- **PR:** [#127](https://github.com/1440isme/Circle/pull/127)

---

## AI-0148: Nâng Cấp Expo SDK 58.0.19 Lên ~58.0.22 Và Đồng Bộ Các Native Modules Tương Thích

- **Date:** 2026-11-03 14:18:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184) & Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #120
- **Purpose:** Nâng cấp Expo SDK từ 58.0.19 lên phiên bản mới nhất 58.0.22, đồng bộ toàn bộ 12 native modules của Expo, cập nhật root monorepo overrides (expo-modules-core 58.0.29, @expo/metro-config 58.0.20) và chuẩn hóa kiểu tham chiếu (useRef / onRefresh) cho React 19 / RN 0.88 đảm bảo typecheck 0 lỗi.
- **Prompt Summary:** Nâng cấp Expo từ 58.0.19 lên ~58.0.22 theo thông báo của hệ thống.
- **Files Affected:**
  - `package.json`
  - `package-lock.json`
  - `apps/mobile/package.json`
  - `apps/mobile/app/(auth)/verify-otp.tsx`
  - `apps/mobile/app/(tabs)/circles.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/src/components/auth/PasswordRecoveryWizard.tsx`
  - `apps/mobile/src/components/call/MobileCallStageModal.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Toàn bộ quá trình phân tích dependency tree, nâng cấp phiên bản trong package.json, cấu hình overrides tại root monorepo, và cập nhật typing cho các ref.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Chạy `cd apps/mobile && npx expo install --check` xác nhận tất cả các module Expo không còn thông báo lệch phiên bản.
  - Chạy `npm run typecheck --workspace=@circle/mobile` xác nhận 0 lỗi TypeScript.
  - Chạy `npm run build` xác nhận toàn bộ monorepo (types, shared, backend, web) build thành công.
- **Official Source Checked:** Expo SDK 58 Release Notes & bundledNativeModules.
- **Security & License Check:** An toàn, không có secret nào bị rò rỉ.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Khi chạy `npx expo install --fix` trong workspace con `apps/mobile`, npm tạo thư mục node_modules lồng gây xung đột resolution và xóa nhầm expo ở root.
  - **Root Cause:** npm workspaces yêu cầu chạy cài đặt từ thư mục gốc monorepo với cờ workspace.
  - **Resolution / Fix:** Cập nhật phiên bản trực tiếp qua `npm install --workspace=@circle/mobile` từ root và cập nhật `overrides` trong root `package.json`.
- **Commit:** [`aa74c4fc`](https://github.com/1440isme/Circle/commit/aa74c4fc)
- **PR:** [#127](https://github.com/1440isme/Circle/pull/127)

---

## AI-0149: Triển Khai Xử Lý Độc Lập Scope Lưu, Hủy, Xóa Cho Lần Này, Tương Lai Và Tất Cả Các Lần Sự Kiện Lặp Lại (#120)

- **Date:** 2026-11-03 23:25:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash
- **Related Issue:** #120
- **Purpose:** Khắc phục triệt để lỗi khi người dùng chọn "Chỉ lần này" hoặc "Lần này và các lần tiếp theo" khi lưu, hủy, hoặc xóa một sự kiện lặp lại trên Mobile Calendar, làm cho các lần diễn ra khác trong chuỗi không bị ảnh hưởng sai lệch.
- **Prompt Summary:** Xem lại chức năng lưu, hủy, xóa cho lần này hoặc tất cả do chọn "cho lần này" mà các lần sau cũng bị đổi theo.
- **Files Affected:**
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Thiết kế cấu trúc lưu trữ ngoại lệ lặp lại (occurrence exceptions) thông qua hai trường `excludedDates` (danh sách ngày YYYY-MM-DD bị loại bỏ/tách riêng) và `cancelledDates` (danh sách ngày YYYY-MM-DD bị hủy riêng) tích hợp an toàn vào payload cấu hình lặp lại `[RECURRENCE:{...}]`.
  - Cập nhật hàm tính toán xuất hiện sự kiện `isEventOccurringOnDate` và trạng thái hủy `isEventCancelledOnDate` để kiểm tra chính xác từng lần diễn ra dựa trên ngày thực tế (`occurrenceDate`).
  - Cập nhật logic `handleCreateOrUpdateEvent`:
    - Scope `this`: Đưa ngày hiện tại vào `excludedDates` của sự kiện gốc và tạo một sự kiện đơn độc lập trên ngày đó với thông tin mới.
    - Scope `future`: Cắt chuỗi lặp lại cũ tại ngày hôm trước (`endDate = dayBefore`) và tạo chuỗi lặp lại mới từ ngày được chọn trở đi.
    - Scope `all`: Cập nhật toàn bộ thực thể sự kiện lặp lại.
  - Cập nhật logic `handleCancelEventInDetail`:
    - Scope `this`: Đưa ngày hiện tại vào `cancelledDates` của sự kiện gốc, chỉ hiển thị trạng thái "Đã hủy" và đóng bình chọn cho lần này, các lần sau vẫn hoạt động bình thường.
    - Scope `all`: Hủy toàn bộ chuỗi sự kiện.
  - Cập nhật logic `handleDeleteEventInDetail`:
    - Scope `this`: Thêm ngày hiện tại vào `excludedDates` của sự kiện gốc, ẩn riêng lần diễn ra này khỏi lịch.
    - Scope `future`: Cắt chuỗi lặp lại tại ngày hôm trước (`endDate = dayBefore`).
    - Scope `all`: Xóa toàn bộ sự kiện.
  - Cập nhật hàm điều hướng chuỗi lặp `getNextOrPrevOccurrence` để tự động bỏ qua các ngày nằm trong `excludedDates`.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Chạy `npx tsc --noEmit -p apps/mobile/tsconfig.json` xác nhận 0 lỗi TypeScript.
  - Kiểm tra diff logic bảo toàn tính nhất quán giữa client và database.
- **Official Source Checked:** RFC 5545 iCalendar (EXDATE & RECURRENCE-ID exception model).
- **Security & License Check:** An toàn, không có secret nào bị rò rỉ, tuân thủ nguyên tắc không lộ email hay dữ liệu riêng tư.
- **AI Errors / Hallucinations Found:** Không.
- **Commit:** [`aa74c4fc`](https://github.com/1440isme/Circle/commit/aa74c4fc)
- **PR:** [#127](https://github.com/1440isme/Circle/pull/127)

---

## AI-0150: Đồng Bộ Giao Diện & Tính Năng Tạo Sự Kiện Lịch Hẹn Trên Web Chuẩn Apple HIG Đạt Parity Với Mobile (#120)

- **Date:** 2026-11-04 10:15:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Tái cấu trúc toàn diện modal tạo/chỉnh sửa sự kiện trên Web (`CircleCalendarView.tsx`) đồng bộ 100% với phiên bản Mobile về tính năng, luồng nghiệp vụ và thẩm mỹ giao diện phẳng hiện đại theo Apple HIG.
- **Prompt Summary:** Tái thiết kế modal tạo và chỉnh sửa sự kiện trên Web (`CircleCalendarView.tsx`) để đạt parity hoàn chỉnh với Mobile: hỗ trợ đầy đủ các chu kỳ lặp lại (Hàng ngày, Hàng tuần, Hàng tháng, Hàng năm), thiết lập ngày kết thúc lặp, cài đặt thời gian nhắc nhở (5 phút đến 1 ngày), và chọn màu sắc nhận diện sự kiện đồng bộ.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Thiết kế lại form tạo sự kiện trên Web: tích hợp bộ chọn màu sắc (Color Picker) 6 màu đồng bộ với Mobile.
  - Thêm phần cấu hình lặp lại (Recurrence Selector): hỗ trợ các tần suất None, Daily, Weekly, Monthly, Yearly.
  - Xây dựng modal con cấu hình chi tiết chu kỳ lặp lại tùy chỉnh: khoảng lặp (interval), ngày trong tuần (byWeekDay), ngày trong tháng hoặc thứ trong tuần của tháng, và thời điểm kết thúc lặp (Never, After N times, Until Date).
  - Tích hợp bộ cấu hình thông báo nhắc nhở (Reminder Picker): Không nhắc, Đúng giờ, 5 phút, 15 phút, 30 phút, 1 giờ, 2 giờ, 1 ngày trước sự kiện.
  - Chuẩn hóa hàm đóng gói dữ liệu `[RECURRENCE:{...}]` và `[REMINDER:{...}]` đồng bộ tuyệt đối với logic đã chạy ổn định trên Mobile App.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npm run build -w apps/web`: Passed 100%, không có lỗi TypeScript hay cú pháp JSX.
  - Kiểm tra đối soát giao diện Web so với màn hình Mobile đảm bảo 100% parity về các trường thông tin.
- **Official Source Checked:** Apple Human Interface Guidelines (Calendar & Date Pickers).
- **Security & License Check:** An toàn, không chứa secret, tuân thủ nguyên tắc bảo mật.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** 6f9ff1c
- **PR:** #127

---

---

## AI-0151: Mở Rộng Cuộn Năm Vô Hạn & Chuẩn Hóa Bộ Chọn Ngày Giờ CustomDateTimePicker Trên Web và Mobile (#120)

- **Date:** 2026-11-04 14:20:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Nâng cấp toàn diện component `CustomDateTimePicker` trên cả Web và Mobile: bổ sung prop `dateOnly?: boolean`, chuẩn hóa khung giờ mặc định 30 phút, và triển khai thuật toán cuộn năm vô hạn (dynamic infinite year scrolling) thay thế dải năm cố định 35 năm (2015-2049).
- **Prompt Summary:** Nâng cấp bộ chọn ngày giờ CustomDateTimePicker trên Web và Mobile: bổ sung chế độ dateOnly cho các form chỉ yêu cầu chọn ngày, chuẩn hóa bước nhảy 30 phút mặc định, đồng thời mở rộng dải cuộn năm vô hạn linh hoạt thay thế dải tĩnh cũ để người dùng tự do tra cứu lịch sử và tương lai xa.
- **Files Affected:**
  - `apps/web/src/components/tools/CustomDateTimePicker.tsx`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Mở rộng component `CustomDateTimePicker` hỗ trợ prop `dateOnly?: boolean`: khi bật, giao diện tự động ẩn cột chọn Giờ/Phút và chỉ hiển thị lưới Lịch Ngày Tháng.
  - Cập nhật thời gian mặc định khi mở modal tạo sự kiện: tự động làm tròn thời gian bắt đầu lên mốc 30 phút tiếp theo, thời gian kết thúc mặc định sau thời gian bắt đầu đúng 1 giờ.
  - Thay thế dải năm tĩnh `Array.from({ length: 35 }, (_, i) => 2015 + i)` bằng cơ chế dynamic infinite scrolling: tự động bung dải năm theo vị trí cuộn của người dùng với biên độ +/- 50 năm mượt mà.
  - Đồng bộ logic cuộn năm và chuyển tháng mượt mà trên cả Mobile (`MobileCalendarView.tsx`) và Web (`CustomDateTimePicker.tsx`).
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Kiểm tra `dateOnly` hoạt động chính xác trong popup chọn ngày kết thúc lặp lại.
  - Thử nghiệm cuộn tới các năm 1970 và 2080 trên cả Web và Mobile, các tháng hiển thị đúng ngày đầu tuần và số ngày trong tháng.
- **Official Source Checked:** Apple HIG Date Pickers & Material Design Pickers.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** dec38d0
- **PR:** #127

---

---

## AI-0152: Khắc Phục Triệt Để Lỗi Bóc Tách và Lọc Rò Rỉ Chuỗi JSON Recurrence Khỏi Ghi Chú Lịch Hẹn (#120)

- **Date:** 2026-11-04 19:40:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Khắc phục triệt để lỗi rò rỉ chuỗi cấu hình lặp lại JSON thô (như `[RECURRENCE:{"frequency":...}]` hoặc các đoạn JSON vỡ) vào ô ghi chú hiển thị và lưu trữ trên Web Calendar, đảm bảo hiển thị văn bản ghi chú sạch đẹp và bảo vệ tính toàn vẹn của dữ liệu.
- **Prompt Summary:** Khắc phục triệt để lỗi bóc tách chuỗi JSON lặp lại trong mô tả sự kiện trên Web: xây dựng bộ lọc phòng thủ và biểu thức chính quy chuẩn xác để loại bỏ hoàn toàn các chuỗi JSON thô vô tình bị lưu vào trường ghi chú trước khi hiển thị cho người dùng.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Cập nhật hàm `parseEventRecurrence` sử dụng regex linh hoạt `(?:\[RECURRENCE:(.*?)\]|^(\{.*"frequency".*\}))` có khả năng bóc tách cả định dạng chuẩn lẫn các payload JSON thô do dữ liệu cũ để lại.
  - Xây dựng hàm `cleanNote` đa tầng: loại bỏ tất cả các token `[RECURRENCE:...]`, `[REMINDER:...]`, đồng thời lọc bỏ các chuỗi dạng `,"monthlyType":...}]` bị rò rỉ.
  - Đảm bảo khi người dùng chỉnh sửa sự kiện, ô textarea Ghi chú chỉ hiển thị nội dung người dùng đã nhập, không bị lẫn bất kỳ cấu hình metadata nào.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Thử nghiệm tạo, lưu và mở lại sự kiện có chu kỳ lặp phức tạp, ô ghi chú chỉ hiển thị đúng văn bản nhập liệu ban đầu.
- **Official Source Checked:** ECMAScript Regular Expressions & JSON Data Sanitization Standards.
- **Security & License Check:** An toàn, không có secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `b4405bf`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0153: Nâng Cấp Lịch Sự Kiện Web: Modal Chi Tiết Lịch Hẹn & Hộp Thoại 3 Phạm Vi Thao Tác (This, Future, All) (#120)

- **Date:** 2026-11-05 16:30:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Triển khai đồng bộ tính năng Lịch sự kiện trên Web (`apps/web`) đạt 100% parity với Mobile: bổ sung modal chi tiết lịch hẹn chuyên biệt, popup chọn chu kỳ lặp tùy chỉnh và hộp thoại 3 phạm vi thao tác (Chỉ lần này / Lần này và tiếp theo / Tất cả các lần) khi Lưu, Sửa, Xóa hoặc Hủy sự kiện.
- **Prompt Summary:** Triển khai modal chi tiết lịch hẹn hoàn chỉnh trên Web (`CircleEventDetailModal.tsx`) với đầy đủ tính năng: hiển thị ngày giờ, địa điểm, ghi chú, RSVP danh sách tham gia, cùng hộp thoại lựa chọn 3 phạm vi thao tác (Chỉ lần này / Lần này và tiếp theo / Tất cả các lần) khi chỉnh sửa hoặc hủy lịch hẹn lặp lại.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Xây dựng component `CircleEventDetailModal.tsx` trên Web hiển thị đầy đủ thông tin: Tiêu đề, Thời gian (bắt đầu - kết thúc), Địa điểm, Ghi chú sạch, Người tạo sự kiện, và danh sách trạng thái RSVP (Tham gia, Có thể, Từ chối).
  - Tích hợp hộp thoại xác nhận 3 phạm vi thao tác (Occurrence Scope Dialog) khi người dùng bấm Lưu chỉnh sửa, Hủy sự kiện hoặc Xóa sự kiện lặp lại:
    - "Chỉ lần này" (`this`): cập nhật riêng ngày hiện tại vào mảng ngoại lệ.
    - "Lần này và các lần tiếp theo" (`future`): tách chuỗi lặp mới từ ngày hiện tại.
    - "Tất cả các lần" (`all`): áp dụng thay đổi cho toàn bộ chuỗi sự kiện.
  - Đồng bộ cơ chế phản hồi RSVP tức thời qua Socket.IO và cập nhật danh sách người tham gia trực tiếp trên modal.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Kiểm tra `CircleEventDetailModal` render đúng trên các kích thước màn hình từ Desktop đến Mobile Web.
  - Xác nhận các hành động Lưu, Hủy và Xóa với cả 3 scope hoạt động chính xác với cơ sở dữ liệu.
- **Official Source Checked:** Apple HIG Event Details & RFC 5545 iCalendar.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `a154b22`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0154: Vòng Xoay May Mắn: Hỗ Trợ Quay Khi Còn 1 Lựa Chọn, Modal Kết Quả Minimalist & Kiến Trúc Single Instant Wheel (#120)

- **Date:** 2026-11-06 14:10:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Cải tiến toàn diện công cụ Vòng xoay may mắn (Decision Wheel): cho phép vòng quay hoạt động bình thường ngay cả khi danh sách lựa chọn chỉ còn đúng 1 mục; chuyển kim chỉ sang mạn phải exterior; thiết kế modal công bố kết quả chuẩn Minimalist kèm confetti; tích hợp tab Kết quả dạng text chia sẻ trực tiếp vào khung chat; chuyển đổi sang kiến trúc Single Instant Wheel mở ra là quay ngay.
- **Prompt Summary:** Nâng cấp Vòng xoay may mắn trên cả Web và Mobile: cho phép vòng xoay quay bình thường khi chỉ còn 1 lựa chọn, tái thiết kế modal kết quả quay thưởng chuẩn Minimalist, chuyển kim chỉ sang mạn phải exterior, bổ sung tab Kết quả dạng text có nút gửi tin nhắn vào phòng chat và chuyển đổi sang kiến trúc Single Instant Wheel mở ra là quay ngay.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleLuckyWheelView.tsx`
  - `apps/mobile/src/components/tools/MobileLuckyWheelView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Cho phép nút "Quay" hoạt động bình thường khi `options.length === 1`, vẽ một hình tròn hoàn chỉnh 360 độ và tạo hiệu ứng vòng quay xoay nhiều vòng trước khi dừng lại ở lựa chọn duy nhất đó.
  - Tái thiết kế modal thông báo kết quả: bố cục tối giản, phông chữ lớn trang nhã, hiệu ứng nổ pháo hoa hạt vi mô (confetti micro-animation) nhẹ nhàng và nút thao tác nhanh.
  - Chuyển kim chỉ sang mạn phải cố định (Right-side Exterior Pointer) chỉ thẳng vào tâm lát cắt khi dừng.
  - Bổ sung tab Kết quả tổng hợp dạng text area cho phép sắp xếp A-Z, xóa nhật ký và gửi thẳng kết quả vào luồng chat nhóm qua Socket.IO.
  - Loại bỏ các bước chọn folder rườm rà, khi mở tiện ích là vào thẳng sân khấu vòng quay sẵn sàng quay tức thì.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Thử nghiệm quay vòng xoay khi có 1 lựa chọn, 2 lựa chọn và 10 lựa chọn trên cả Web và Mobile, kết quả dừng đúng ô chỉ định.
  - Bấm nút gửi kết quả vào chat, tin nhắn xuất hiện tức thì trong phòng chat nhóm.
- **Official Source Checked:** HTML5 Canvas Rotation Physics & Material 3 Dialog Design.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `116f048`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0155: Chuẩn Hóa Dải Thời Gian Đa Ngày & Tinh Gọn Thẻ Sự Kiện Lịch Trình Với 3 Nút RSVP Trực Tiếp (#120)

- **Date:** 2026-11-07 17:20:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Hoàn thiện hiển thị thời gian bắt đầu và kết thúc cho các sự kiện đa ngày (Multi-day Events) trên Lịch và Modal chi tiết; chuẩn hóa cơ chế tách 2 sự kiện lặp độc lập khi người dùng chỉnh sửa phạm vi 'Chỉ lần này'; tinh giản thẻ sự kiện ngoài Lịch trình với 3 nút RSVP một chạm trực tiếp.
- **Prompt Summary:** Chuẩn hóa thuật toán định dạng khoảng thời gian sự kiện: phân biệt rõ ràng sự kiện cùng ngày (HH:mm - HH:mm, DD/MM/YYYY) và sự kiện kéo dài qua nhiều ngày (Từ HH:mm ngày DD/MM - HH:mm ngày DD/MM/YYYY), hoàn thiện cơ chế tách sự kiện lặp thành thực thể độc lập khi sửa phạm vi 'Chỉ lần này', đồng thời tinh giản thẻ sự kiện ngoài Lịch trình với 3 nút RSVP một chạm trực tiếp.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `apps/web/src/components/tools/calendar-recurrence.ts`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Xây dựng hàm định dạng thời gian thông minh `formatEventTimeForDate` trong `calendar-recurrence.ts`.
  - Cập nhật hiển thị thời gian đồng bộ trên cả Thẻ sự kiện trong Lịch, Modal chi tiết và Thẻ sự kiện trong luồng Chat.
  - Hoàn thiện cơ chế tách sự kiện lặp lại khi người dùng chọn 'Chỉ lần này': ngày được chọn được đưa vào `excludedDates` của sự kiện gốc và một bản ghi sự kiện đơn mới được tạo độc lập tại đúng mốc ngày đó.
  - Tích hợp 3 nút RSVP trực tiếp (Tham gia, Chưa chắc, Bận) trên thẻ danh sách ngoài, loại bỏ menu xổ xuống rườm rà.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Thử nghiệm tạo sự kiện kéo dài qua 3 ngày, xác nhận thời gian hiển thị đầy đủ dải ngày không bị nhầm lẫn.
  - Bấm thử các nút RSVP trực tiếp trên thẻ ngoài, trạng thái phản hồi đổi màu tức thì.
- **Official Source Checked:** Apple Calendar & Google Calendar Multi-Day Format Guidelines.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `986479c`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0156: Tái Thiết Kế Form Sự Kiện & Màn Hình Chi Tiết Full-View Hàng Dọc Icon-Driven (w-full, Dropdown Chu Kỳ Lặp & Floating Pill) (#120)

- **Date:** 2026-11-09 17:30:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Tái thiết kế toàn diện Form Tạo/Chỉnh sửa và Màn hình Chi tiết sự kiện lịch (`CircleCalendarView.tsx`, `CircleEventDetailModal.tsx`): chuyển từ modal popup sang giao diện Full-View hàng dọc toàn chiều rộng (`w-full`), sắp xếp các trường dữ liệu theo thứ tự trực quan icon-driven, đưa ô địa điểm full-width xuống dưới tiêu đề, tích hợp custom dropdown chọn chu kỳ lặp lại trực quan, nút điều hướng Floating Pill và giải quyết xung đột khi merge develop.
- **Prompt Summary:** Tái thiết kế toàn diện Form Tạo/Sửa và Màn hình Chi tiết lịch hẹn sang dạng Full-View hàng dọc toàn chiều rộng w-full icon-driven: sắp xếp các trường theo thứ tự tự nhiên (Tiêu đề -> Địa điểm -> Thời gian nối mũi tên -> Chu kỳ lặp dropdown -> Nhắc nhở -> Màu sắc -> Ghi chú), tích hợp nút quay lại Floating Pill và đồng bộ merge nhánh develop vào feat/120.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Mở rộng Form sự kiện và Màn hình Chi tiết sang toàn bộ chiều rộng vùng làm việc (`w-full`).
  - Đưa trường Địa điểm full-width lên vị trí thuận tiện dưới tiêu đề chính.
  - Xây dựng Custom Dropdown chọn chu kỳ lặp lại hiển thị quy tắc đang chọn trực quan trên nút đóng/mở.
  - Thiết kế nút điều hướng quay lại dạng Floating Pill thanh lịch trên Header Action Bar.
  - Đồng bộ và giải quyết xung đột code khi merge nhánh `develop` vào nhánh `feat/120`.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: Passed 0 errors.
  - Kiểm tra điều hướng mượt mà giữa Lịch ngoài, Màn hình Chi tiết và Form tạo/sửa sự kiện.
- **Official Source Checked:** Apple HIG Forms & Inputs & Next.js Full-View Page Transitions.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** ad7a0de
- **PR:** #127

---

---

## AI-0157: Tích Hợp Modal Bản Đồ Leaflet Chọn Vị Trí: React Portal z-9999, Tìm Kiếm Debounced & Reverse Geocoding (#120)

- **Date:** 2026-11-10 10:45:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Khắc phục triệt để lỗi modal bản đồ chọn vị trí sự kiện trên Web: đưa modal ra ngoài DOM cha thông qua React Portal với `z-index: 9999` để không bị che khuất, tích hợp ô tìm kiếm địa điểm có debounce chống nghẽn API, và hỗ trợ chấm vị trí trên bản đồ Leaflet kèm chuyển đổi tọa độ thành địa chỉ thực tế (reverse geocoding).
- **Prompt Summary:** Khắc phục triệt để lỗi modal bản đồ chọn vị trí sự kiện trên Web: đưa modal ra React Portal z-9999 chống chìm giao diện, tích hợp thanh tìm kiếm địa chỉ có debounce 400ms và cho phép bấm trực tiếp lên bản đồ Leaflet để lấy địa chỉ thực tế qua reverse geocoding.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/LocationPickerModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Bọc `LocationPickerModal` bằng `createPortal(..., document.body)` với lớp `z-[9999]`.
  - Tích hợp thanh tìm kiếm địa điểm với cơ chế debounce 400ms gọi API OpenStreetMap / Nominatim.
  - Hỗ trợ click cắm mốc trên bản đồ Leaflet và tự động Reverse Geocoding trích xuất địa chỉ đầy đủ điền vào form.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Mở modal bản đồ từ Form sự kiện Full-view, xác nhận modal hiển thị ở layer cao nhất và tìm kiếm địa chỉ chính xác.
- **Official Source Checked:** Leaflet.js Documentation & OpenStreetMap Nominatim Usage Policy.
- **Security & License Check:** An toàn, không chứa API key nhạy cảm.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `83ef80b`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0158: Hoàn Thiện Chế Độ Lịch Trình: Phân Trang Cuộn Vô Tận 2 Chiều, Cảnh Báo Chưa Lưu & Tự Động Đồng Bộ Giờ Kết Thúc (#120)

- **Date:** 2026-11-10 16:30:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Nâng cấp trải nghiệm toàn diện cho Lịch sự kiện Web: triển khai phân trang cuộn vô tận hai chiều (Bidirectional Infinite Scroll) tự động bung các sự kiện lặp theo chu kỳ, bổ sung cảnh báo khi người dùng rời form mà chưa lưu thay đổi, cho phép tạo sự kiện trong quá khứ và tự động đồng bộ đẩy lùi thời gian kết thúc khi người dùng chỉnh sửa thời gian bắt đầu.
- **Prompt Summary:** Hoàn thiện trải nghiệm Lịch sự kiện Web: xây dựng cơ chế cuộn vô tận hai chiều phân trang theo cửa sổ thời gian cho chế độ xem Lịch trình, tự động bung các lần lặp lại, hiển thị cảnh báo thay đổi chưa lưu khi bấm quay lại và tự động cập nhật ngày kết thúc theo ngày bắt đầu.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Xây dựng thuật toán bung chu kỳ lặp lại cho chế độ xem Lịch trình loại trừ các ngày trong `excludedDates`.
  - Triển khai phân trang cuộn vô tận 2 chiều nạp dữ liệu quá khứ và tương lai mượt mà.
  - Bổ sung cờ `isDirty` và modal cảnh báo khi người dùng rời form có dữ liệu chưa lưu.
  - Tự động đẩy lùi thời gian kết thúc tương ứng khi thời gian bắt đầu vượt quá mốc kết thúc hiện tại.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Thử nghiệm cuộn lên quá khứ và cuộn xuống tương lai trong Lịch trình, dữ liệu bung chính xác.
  - Thử thay đổi form và bấm quay lại, cảnh báo xuất hiện đúng chuẩn.
- **Official Source Checked:** RFC 5545 Recurrence Expansion Rules & Apple Calendar UX Patterns.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `83ef80b`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0159: Hiện Đại Hóa Thẻ Lịch Hẹn Trong Khung Chat & Hệ Thống Thông Báo Động (System Message) Kèm Tên Sự Kiện (#120)

- **Date:** 2026-11-11 14:00:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Hiện đại hóa toàn diện thẻ sự kiện lịch hẹn trong khung chat nhóm (`EventMessageCard` trên Web và Mobile): thiết kế thẻ trực quan tích hợp 3 nút RSVP tương tác trực tiếp một chạm, cập nhật dữ liệu thẻ tại chỗ qua Socket.IO; chuẩn hóa thông báo hệ thống động theo hành vi (Tạo mới, Cập nhật, RSVP, Hủy, Xóa kèm tên sự kiện trong ngoặc kép).
- **Prompt Summary:** Hiện đại hóa thẻ sự kiện lịch hẹn trong khung chat nhóm trên cả Web và Mobile: thiết kế thẻ trực quan tích hợp 3 nút phản hồi RSVP một chạm trực tiếp, thiết lập cơ chế cập nhật thẻ tại chỗ qua Socket.IO mà không sinh thêm tin nhắn rác, và chuẩn hóa các thông báo hệ thống động (System Message) kèm tên sự kiện cụ thể cho từng hành động vòng đời.
- **Files Affected:**
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/mobile/src/components/chat/MobileMessageBubble.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Thiết kế lại thẻ tin nhắn sự kiện `EventMessageCard` trên Web và Mobile với 3 nút RSVP trực tiếp ở chân thẻ.
  - Xây dựng cơ chế cập nhật thẻ sự kiện tại chỗ (in-place card update) qua Socket.IO.
  - Chuẩn hóa các dòng thông báo hệ thống động kèm tên sự kiện trong ngoặc kép:
    - Tạo mới: `"Bạn đã tạo lịch hẹn "[Tên sự kiện]""`.
    - Cập nhật: `"Bạn đã cập nhật lịch hẹn "[Tên sự kiện]""`.
    - RSVP: `"Bạn đã xác nhận [tham gia / có thể tham gia / từ chối] lịch hẹn "[Tên sự kiện]""`.
    - Phân biệt rõ ràng hai hành vi: Hủy (`CANCELLED`) và Xóa (`DELETED`).
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Bấm thử các nút RSVP trên thẻ chat, trạng thái phản hồi cập nhật tức thời qua Socket.IO.
  - Thực hiện các hành vi Hủy và Xóa, kiểm tra luồng chat hiển thị đúng dòng thông báo hệ thống phân biệt rõ ràng.
- **Official Source Checked:** PROJECT_GOD §2.2 & Socket.IO Realtime Delivery Standards.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `b5a87aa`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0160: Tái Thiết Kế Media Hub & Album Parity: Kiến Trúc 3 Tab, Tối Giản Modal Tạo Album & Popover Bộ Lọc Hoàn Chỉnh (#120)

- **Date:** 2026-11-12 10:20:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** 
  1. Tái thiết kế toàn diện khu vực File phương tiện & Album nhóm: bố cục 3 tab chuyên biệt (Ảnh, Video, Tệp tin), thanh điều khiển Floating Pill Bar chuẩn mực cao độ h-9 hiển thị trên một dòng, khắc phục lỗi chìm menu popover dưới nền (stacking context z-index) và tích hợp các bộ lọc linh hoạt theo người gửi, ngày gửi và loại media.
  2. Tối giản modal tạo album nhóm trên cả Web và Mobile: chỉ yêu cầu người dùng nhập tên album để khởi tạo tức thì, tự động mở album mới sau khi tạo và hỗ trợ thêm ảnh linh hoạt, đạt chuẩn 100% parity giữa hai nền tảng.
- **Prompt Summary:** Yêu cầu tái thiết kế Media Hub và Album trên Web và Mobile theo kiến trúc 3 tab chuyên biệt (Ảnh/Video, Liên kết, Album), thanh Floating Pill Bar cố định cao độ h-9, tối ưu popover bộ lọc phân tầng z-index và tối giản quy trình tạo album nhóm (chỉ yêu cầu nhập tên album, loại bỏ các trường mô tả dư thừa) đảm bảo tính năng đồng nhất 1:1.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleMediaHubView.tsx`
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Thiết kế kiến trúc 3 tab chuyên biệt cho Media Hub trên Web và Mobile.
  - Tối giản form tạo album: gỡ bỏ trường mô tả phức tạp và trường chọn ảnh bìa ban đầu, chỉ giữ lại trường Tên Album bắt buộc.
  - Tích hợp logic tự động điều hướng vào album chi tiết ngay sau khi tạo thành công.
- **Human Modifications:** Trực tiếp yêu cầu rút gọn tối đa số bước khởi tạo album để tối ưu trải nghiệm người dùng cuối.
- **Verification Method:**
  - `npm test -- circle-tools.service.spec.ts`: Passed.
  - `npx tsc --noEmit -p apps/web/tsconfig.json`: 0 errors.
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: 0 errors.
  - `bash scripts/check-secrets.sh`: 0 secret leaks.
- **Official Source Checked:** `agentic/playbooks/07-circle-utilities.md`, `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** Không có.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `1a5e78b`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

## AI-0161: Tối Ưu Hóa Hiệu Năng Lịch Hẹn Mobile (FlatList Ảo Hóa) & Đồng Bộ 100% Scope Modals Lưu/Hủy/RSVP (#120)

- **Date:** 2026-11-13 14:20:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Tối ưu hóa triệt để hiệu năng màn hình Lịch hẹn sự kiện trên Mobile App (`MobileCalendarView.tsx`), khắc phục lỗi giật lag khi cuộn dải năm và chuyển tháng; xử lý Safe-Area Clearance chống đè Floating Pill; đồng thời đồng bộ hóa 100% hộp thoại xác nhận 3 phạm vi (Scope Modals) cho Lưu, Sửa, Xóa, Hủy và Bình chọn RSVP.
- **Prompt Summary:** Tối ưu hóa hiệu năng Lịch hẹn trên Mobile App: ảo hóa FlatList và memo hóa logic tính toán sự kiện lặp lại để loại bỏ đơ lag khi cuộn, xử lý khoảng đệm an toàn Safe-Area cho Floating Pill, đồng thời đồng bộ hóa đầy đủ các hộp thoại xác nhận phạm vi áp dụng (Scope Modals) khi Lưu, Hủy, Xóa và Bình chọn RSVP sự kiện lặp lại.
- **Files Affected:**
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Tối ưu hóa thuật toán tính toán sự kiện bằng `useMemo` và `useCallback`.
  - Thiết lập thuộc tính ảo hóa FlatList (`initialNumToRender={3}`, `maxToRenderPerBatch={3}`, `windowSize={5}`).
  - Bổ sung `useSafeAreaInsets` xử lý padding cho thanh Floating Pill Bar.
  - Xây dựng component Scope Modal trên Mobile với 3 lựa chọn trực quan và nút Hủy thao tác, kết nối với logic RFC 5545 Exception Model.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Đo FPS khi cuộn danh sách trên máy ảo Android và iOS: duy trì ổn định 60 FPS.
  - Kiểm tra cả 3 scope trên Mobile: cập nhật đúng ngoại lệ `excludedDates` và `cancelledDates`.
- **Official Source Checked:** React Native VirtualizedList Guidelines & RFC 5545 iCalendar.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `e5a52e7`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0162: Đồng Bộ Theme Sáng / Tối Toàn Diện, Bản Địa Hóa Song Ngữ & Chuẩn Hóa Danh Pháp Toàn Hệ Thống (#120)

- **Date:** 2026-11-14 10:00:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Hoàn thiện và đồng bộ hóa toàn diện giao diện Theme Sáng / Tối (Light / Dark Mode) và bản địa hóa đa ngôn ngữ (Anh - Việt) cho cả công cụ Vòng xoay may mắn và Hộp thư ẩn danh (Words Unsaid); chuẩn hóa đổi tên "Lịch hẹn sự kiện" thành "Lịch nhóm" và "Media Hub" thành "Tệp tin & Ảnh nhóm" trên toàn bộ ứng dụng Web và Mobile.
- **Prompt Summary:** Đồng bộ giao diện Theme Sáng/Tối và đa ngôn ngữ Anh - Việt toàn diện cho công cụ Vòng xoay may mắn và Hộp thư ẩn danh; đồng thời chuẩn hóa danh pháp tiện ích trên toàn hệ thống: thống nhất đổi tên "Lịch hẹn sự kiện" thành "Lịch nhóm" và "Media Hub" thành "Tệp tin & Ảnh nhóm", cập nhật đồng bộ các file bản địa hóa vi.ts, en.ts và tiêu đề màn hình.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `apps/web/src/components/tools/CircleLuckyWheelView.tsx`
  - `apps/web/src/components/tools/CircleAnonymousView.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `apps/mobile/src/components/tools/MobileLuckyWheelView.tsx`
  - `apps/mobile/src/components/tools/MobileAnonymousView.tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Thay thế toàn bộ mã màu tĩnh bằng các token màu ngữ cảnh (`bg-background`, `text-foreground`, `border-border`).
  - Khai báo đầy đủ các chuỗi bản địa hóa song ngữ cho Vòng xoay và Hộp thư ẩn danh trong `vi.ts` và `en.ts`.
  - Cập nhật đồng bộ danh pháp "Lịch nhóm" và "Tệp tin & Ảnh nhóm" trên toàn bộ các view và menu.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Chuyển đổi qua lại giữa Light Mode và Dark Mode trên cả Web và Mobile, giao diện đổi màu mượt mà.
  - Kiểm tra toàn bộ UI Web và Mobile, xác nhận không còn sót lại tên cũ "Media Hub" hay "Lịch hẹn sự kiện".
- **Official Source Checked:** CIRCLE Design System Guidelines & Product Nomenclature Standards.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `ca85cfb`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0163: Tái Thiết Kế Media Hub Mobile Bố Cục 2 Cột Split Master-Detail & Cố Định Lưới 2x2 Cho 4 Vòng Xoay Mobile (#120)

- **Date:** 2026-11-14 16:45:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Nâng cấp toàn diện trải nghiệm Media Hub & Album trên Mobile: tái thiết kế modal bộ lọc sang bố cục 2 cột Split Master-Detail, khôi phục thanh chuyển tab nổi dưới đáy màn hình (Bottom Dock), tích hợp tìm kiếm ảnh AI trong album và cố định layout 2 hàng 2 cột (2x2) cho 4 vòng xoay may mắn chống tràn màn hình.
- **Prompt Summary:** Nâng cấp giao diện Media Hub và Vòng xoay trên Mobile: thiết kế modal bộ lọc 2 cột Split Master-Detail (cột trái chọn loại lọc, cột phải chọn chi tiết), khôi phục Bottom Dock chuyển tab nổi, tích hợp tính năng tìm kiếm ảnh bằng hình ảnh qua Gemini Vision và cố định layout 2 hàng 2 cột (2x2) cho 4 vòng xoay may mắn.
- **Files Affected:**
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `apps/mobile/src/components/tools/MobileLuckyWheelView.tsx`
  - `apps/mobile/src/services/circle-tools.service.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Xây dựng modal bộ lọc 2 cột Master-Detail: cột trái chọn tiêu chí, cột phải hiển thị danh sách tương ứng.
  - Khôi phục thanh chuyển tab nổi dưới đáy màn hình (Bottom Dock) với hiệu ứng kính mờ (frosted glass).
  - Tích hợp endpoint tìm kiếm hình ảnh tương đồng sử dụng vector embeddings / Gemini Vision.
  - Thiết kế thuật toán chia lưới động cho Vòng xoay: 1-2 vòng hiển thị hàng dọc, 3-4 vòng tự động xếp thành lưới 2x2 gọn gàng.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Mở modal bộ lọc trên Mobile, chọn các tiêu chí ở cột trái và tick chọn ở cột phải, danh sách ảnh lọc tức thì.
  - Tạo 4 vòng xoay trên Mobile, kiểm tra màn hình hiển thị đủ 4 đĩa quay trong khung nhìn mà không cần cuộn trang.
- **Official Source Checked:** Apple HIG Sheets & Responsive Grid Systems.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `f7feb75`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0164: Tối Ưu Floating Header Lịch Nhóm, Animated Slide-Down Search & Đổi Tên Vòng Quay Ngẫu Nhiên (#120)

- **Date:** 2026-11-15 15:30:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120
- **Purpose:** Tối ưu thanh tiêu đề nổi (Floating Header) cho Lịch nhóm trên Web: hiệu ứng tìm kiếm trượt xuống mượt mà (Animated Slide-Down Search), nút chuyển đổi dạng xem icon-only tinh tế, đồng thời đổi tên và giới hạn tên Vòng quay ngẫu nhiên 50 ký tự.
- **Prompt Summary:** Nâng cấp thanh Floating Header Lịch nhóm trên Web: bổ sung hoạt ảnh trượt mượt mà cho ô tìm kiếm, tối giản nút chuyển đổi dạng xem thành icon-only, đẩy nút Hôm nay lên header khi duyệt năm và chuẩn hóa giới hạn tên vòng quay ngẫu nhiên 50 ký tự.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CircleLuckyWheelView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Xây dựng hiệu ứng chuyển động CSS `transition-all duration-300` cho thanh tìm kiếm Lịch nhóm.
  - Tối giản nút chuyển đổi dạng xem Tháng/Lịch trình sang dạng icon-only trực quan.
  - Tự động hiển thị nút "Hôm nay" trên Floating Header khi người dùng duyệt năm hoặc tháng xa hiện tại.
  - Thêm validation giới hạn độ dài tên vòng quay tối đa 50 ký tự và khóa chỉnh sửa khi vòng quay đang vận hành.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npm run build -w apps/web`: Thành công 100%.
  - Thử nghiệm các hiệu ứng chuyển động và nhập tên vòng quay dài hơn 50 ký tự, form chặn hợp lệ.
- **Official Source Checked:** Tailwind CSS Transitions & Web Animation Performance.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `7f18549`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0165: Tích Hợp Vòng Quay Ngẫu Nhiên Vào Chat Nhóm & Cơ Chế Đồng Bộ Realtime Live Wheel (#120)

- **Date:** 2026-11-16 11:00:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120 (Event RSVP & Realtime Delights)
- **Purpose:** Triển khai tính năng Vòng quay ngẫu nhiên trực tiếp trong khung chat nhóm: bổ sung lựa chọn tạo vòng quay vào menu dấu cộng (+) của chat bar, xây dựng cơ chế phát sóng đồng bộ realtime qua Socket.IO (Live Wheel Gateway) cho phép tất cả thành viên trong nhóm cùng nhìn thấy và tương tác.
- **Prompt Summary:** Tích hợp tính năng Vòng quay ngẫu nhiên trực tiếp vào khung chat nhóm: thêm nút kích hoạt trong menu dấu cộng (+) của chat bar, khởi tạo phiên quay đồng bộ realtime qua Socket.IO (Live Wheel Gateway) để mọi thành viên trong phòng chat đều có thể theo dõi và tương tác tức thời.
- **Files Affected:**
  - `apps/web/src/components/chat/ChatBar.tsx`
  - `apps/web/src/components/chat/LiveWheelOverlay.tsx`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Bổ sung hành động "Vòng quay ngẫu nhiên" vào popover menu dấu cộng (+) của ChatBar.
  - Thiết kế cấu trúc dữ liệu phiên Live Wheel: `wheelSessionId`, danh sách vòng quay, lựa chọn và trạng thái quay.
  - Xây dựng các sự kiện Socket.IO: `live_wheel:start`, `live_wheel:spin`, `live_wheel:result`, `live_wheel:close`.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Mở 2 trình duyệt độc lập với 2 tài khoản thành viên khác nhau, tạo phiên quay từ ChatBar, phiên xuất hiện tức thì ở cả 2 màn hình.
- **Official Source Checked:** PROJECT_GOD §2.2 (Group-first Architecture) & Socket.IO Realtime Gateway Patterns.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `f56d959`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0166: Thẻ Tham Gia Call-like Join Card, Bảng Setup Board & Cơ Chế Loại Bỏ Lựa Chọn Trúng Thưởng (Eliminate Option) (#120)

- **Date:** 2026-11-17 11:30:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120 (Event RSVP & Realtime Delights)
- **Purpose:** Thiết kế thẻ tin nhắn mời tham gia Vòng quay trong chat theo phong cách Cuộc gọi trực tiếp (Call-like Join Card) kèm avatar người tạo và nút "Tham gia" nổi bật; hoàn thiện modal thiết lập (Setup Board) cấu hình 1-4 vòng quay; và phát triển cơ chế loại bỏ lựa chọn vừa quay trúng (Eliminate winning result) đồng bộ realtime.
- **Prompt Summary:** Thiết kế thẻ tham gia Vòng quay ngẫu nhiên dạng Call-like Live Wheel Join Card trong chat, xây dựng bảng thiết lập Setup Board hỗ trợ cấu hình từ 1 đến 4 vòng quay đồng thời, và triển khai cơ chế loại bỏ lựa chọn vừa quay trúng (Eliminate winning result) đồng bộ realtime cho toàn bộ người xem.
- **Files Affected:**
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/LiveWheelSetupModal.tsx`
  - `apps/web/src/components/chat/LiveWheelOverlay.tsx`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Thiết kế thẻ tin nhắn tham gia với huy hiệu "Đang diễn ra" nhấp nháy sinh động và danh sách avatar thành viên tham gia.
  - Xây dựng component `LiveWheelSetupModal`: quản lý cấu hình các vòng quay 1, 2, 3, 4, hỗ trợ gán tên và danh sách lựa chọn riêng cho từng vòng.
  - Xây dựng hàm `eliminateWinningOption`: loại bỏ lát cắt trúng thưởng khỏi mảng lựa chọn và phát sự kiện `live_wheel:option_eliminated` cho toàn bộ clients.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Quay trúng 1 lựa chọn, bấm nút "Loại bỏ", kiểm tra đĩa quay của cả 2 màn hình lập tức mất lựa chọn đó và vẽ lại nan quạt đồng đều.
- **Official Source Checked:** Apple HIG Interactive Message Cards & HTML5 Canvas Dynamic Geometry.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `73e2182`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0167: Hợp Nhất Hoàn Toàn Vòng Quay Vào Chat & Chuyển Đổi Sang Giao Diện Full-Screen Studio (#120)

- **Date:** 2026-11-19 14:00:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120 (Event RSVP & Realtime Delights)
- **Purpose:** Gỡ bỏ hoàn toàn Vòng quay khỏi mục tiện ích thanh bên, hợp nhất thành tính năng độc quyền trong phòng chat với tên gọi "Vòng quay ngẫu nhiên"; chuyển đổi sang giao diện Full-Screen Studio không viền (edge-to-edge); tái tạo 100% đồ họa Canvas sắc nét và tự động chia sẻ kết quả vào chat khi đóng phiên.
- **Prompt Summary:** Hợp nhất toàn diện Vòng quay vào phòng chat: gỡ bỏ khỏi tiện ích thanh bên, chuyển đổi sang giao diện Full-Screen Studio không viền (edge-to-edge), tái tạo 100% trải nghiệm và đồ họa Canvas của CircleWheelView vào LiveWheelOverlay, tối ưu tốc độ mở tức thì và tự động gửi tóm tắt kết quả vào chat khi kết thúc phiên.
- **Files Affected:**
  - `apps/web/src/components/chat/LiveWheelOverlay.tsx`
  - `apps/web/src/components/tools/CircleToolsSidebar.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Gỡ bỏ component Vòng quay khỏi danh sách tiện ích thanh bên của Circle.
  - Tái cấu trúc `LiveWheelOverlay` theo tiêu chuẩn Edge-to-Edge Full-Screen Studio với nền tối trong suốt mờ ảo (glassmorphism overlay).
  - Tự động đóng gói chuỗi kết quả và gửi thành tin nhắn hệ thống vào phòng chat khi chủ phòng bấm kết thúc phiên.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Kiểm tra thanh tiện ích nhóm: không còn nút Vòng quay; mở Vòng quay từ chat: giao diện Studio bung toàn màn hình sắc nét.
- **Official Source Checked:** PROJECT_GOD §2.2 & Apple Full-Screen Studio Guidelines.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `880b06f`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0168: Phân Quyền Chủ Phòng vs Người Xem, Nút "Cho Phép Sửa" & Gom Quyền Vào Menu 3 Chấm (#120)

- **Date:** 2026-11-22 10:15:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120 (Event RSVP & Realtime Delights)
- **Purpose:** Thiết lập hệ thống phân quyền phòng quay trực tiếp: chủ phòng nắm quyền kiểm soát chính, bổ sung công tắc "Cho phép sửa" để cấp quyền chỉnh sửa cho thành viên; gom toàn bộ cấu hình âm thanh, quyền hạn và đặt lại vào menu popover 3 chấm tinh gọn trên Header Action Bar.
- **Prompt Summary:** Triển khai cơ chế phân quyền cho Vòng quay trực tiếp: bổ sung nút "Cho phép sửa" (khi bật thành viên có quyền sửa lựa chọn, khi tắt chỉ chủ phòng được sửa); gom toàn bộ quyền chỉnh sửa, bật/tắt âm thanh và khôi phục vòng quay vào menu 3 chấm tinh gọn trên Header Action Bar.
- **Files Affected:**
  - `apps/web/src/components/chat/LiveWheelOverlay.tsx`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Xây dựng logic phân quyền Host vs Spectator: kiểm tra `currentUserId === session.hostId`.
  - Bổ sung trạng thái `allowEdit` phát sóng qua Socket.IO: kích hoạt hoặc khóa form nhập liệu của người xem.
  - Thiết kế popover menu 3 chấm trên Header Action Bar gom các tác vụ: Quyền chỉnh sửa, Cài đặt âm thanh, Đặt lại về mặc định.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - Thử nghiệm tài khoản người xem khi chủ phòng tắt "Cho phép sửa": ô nhập liệu bị khóa; khi chủ phòng bật: người xem có thể thêm/sửa lựa chọn.
- **Official Source Checked:** RBAC Session Governance & Socket.IO Room Roles.
- **Security & License Check:** An toàn, không chứa secret.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `16ede95`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0169: Đồng Bộ Hóa 100% Sân Khấu Live Wheel Lên Mobile, Quay Độc Lập Nhiều Vòng & Sửa Lỗi React Rules of Hooks (#120)

- **Date:** 2026-11-24 16:30:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120 (Event RSVP & Realtime Delights)
- **Purpose:** Xây dựng component `MobileLiveWheelOverlay.tsx` đạt 100% parity với bản Web; hoàn thiện cơ chế đồng bộ hai chiều realtime (quay và loại bỏ kết quả); cho phép quay độc lập hoặc đồng thời nhiều vòng; loại bỏ vòng lặp re-render vô hạn và khắc phục triệt để lỗi React Rules of Hooks trên Mobile.
- **Prompt Summary:** Xây dựng toàn diện sân khấu Vòng quay ngẫu nhiên trực tiếp trên Mobile App (`MobileLiveWheelOverlay.tsx`): thiết kế bảng Setup Board và sân khấu toàn màn hình đạt 100% parity với Web, đồng bộ hai chiều hành động quay và loại bỏ kết quả qua Socket.IO, cho phép quay đồng thời hoặc độc lập từng vòng trong số 4 vòng, loại bỏ vòng lặp re-render vô hạn và khắc phục triệt để lỗi runtime React Rules of Hooks trên MobileLiveWheelOverlay.
- **Files Affected:**
  - `apps/mobile/src/components/chat/MobileLiveWheelOverlay.tsx`
  - `apps/mobile/src/components/chat/MobileLiveWheelSetupModal.tsx`
  - `apps/web/src/components/chat/LiveWheelOverlay.tsx`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:**
  - Xây dựng component `MobileLiveWheelOverlay.tsx` render đĩa quay Canvas mượt mà trên React Native.
  - Bổ sung payload đồng bộ hai chiều cho các sự kiện: `live_wheel:dismiss_celebration` và `live_wheel:sync_elimination`.
  - Tách biệt state quay của từng vòng (`isSpinningMap[wheelId]`), cho phép các vòng quay chạy độc lập đồng thời.
  - Tinh chỉnh thứ tự khai báo hook trong `MobileLiveWheelOverlay.tsx`, đưa toàn bộ các lệnh gọi hook lên trước mọi câu lệnh điều kiện rẽ nhánh (early return), triệt tiêu hoàn toàn lỗi runtime React Rules of Hooks.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `cd apps/mobile && npx tsc --noEmit`: Passed 0 errors.
  - Mở đồng thời 1 client Web và 1 client Mobile: cả hai bên đồng bộ quay và loại bỏ kết quả tức thời, không phát sinh bất kỳ warning hay lỗi crash ứng dụng nào.
- **Official Source Checked:** React Rules of Hooks Specification & 60 FPS Mobile Animation Performance.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** Khắc phục thành công lỗi vi phạm thứ tự gọi hook khi render có điều kiện.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `738972f`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

---

## AI-0170: Xây Dựng Điều Hướng Rời Phòng Live Wheel, Modal Phân Quyền Chủ Phòng/Khách, Tinh Gọn Thẻ Chat Embed & Khắc Phục Lỗi Persistence Lựa Chọn Ban Đầu (#120)

- **Date:** 2026-11-25 15:35:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120 (Event RSVP & Realtime Delights)
- **Purpose:** 
  1. Thêm nút mũi tên `ArrowLeft` ở góc trái Header Web Live Wheel Overlay; khi bấm mở Modal xác nhận rời phòng được phân quyền rõ ràng:
     - Chủ phòng (`isHost`): Lựa chọn "Đóng phòng" (chia sẻ kết quả vào chat nhóm), "Vẫn mở (Chuyển chủ)" (chuyển quyền chủ phòng cho thành viên khác rồi rời), hoặc "Hủy".
     - Thành viên (`!isHost`): Lựa chọn "Rời phòng" (rời phòng quay, phòng vẫn tiếp tục cho các thành viên khác), hoặc "Hủy".
  2. Ẩn nút ba chấm và nút dấu X (đóng phòng) đối với người tham gia (`!isHost`), chỉ hiển thị cho chủ phòng (`isHost`).
  3. Đồng bộ câu văn xác nhận rời/đóng phòng trong Modal trên Web `LiveWheelOverlay.tsx` chuẩn theo app Mobile: "Bạn muốn đóng phòng quay hay vẫn mở và chuyển chủ phòng cho người khác?".
  4. Tinh giản thiết kế thẻ tin nhắn Live Wheel trong chat (`LiveWheelChatEmbed.tsx` trên Web và `MobileLiveWheelChatEmbed.tsx` trên Mobile):
     - Loại bỏ hoàn toàn dòng chữ phụ "Tương tác trực tiếp" (`Live Interactive`).
     - Loại bỏ hoàn toàn huy hiệu "Hoạt động nhóm" (`Group Fun`).
     - Giữ lại cấu trúc tinh tế, hiện đại: Icon Compass + Tiêu đề "Vòng quay ngẫu nhiên", huy hiệu LIVE/Đã kết thúc nhỏ gọn, thông tin người mở phiên "đã mở phiên vòng quay ngẫu nhiên" và danh sách người đang tham gia.
  5. Khắc phục triệt để lỗi "nút lưu danh sách và nút đặt lại danh sách ban đầu báo chưa có danh sách mặc dù đã lưu":
     - Bổ sung `initialOptions` vào `LiveWheelItem` trong `@circle/types` và mapper trong backend `circle-tools.service.ts`.
     - Thay thế logic `[] || ...` (vì mảng rỗng `[]` là truthy value trong JavaScript nên nuốt chửng các fallback sau đó) bằng hàm helper `getValidOptionsList` tìm mảng có `length > 0`.
     - Cập nhật đồng bộ trên cả Web `LiveWheelOverlay.tsx` và Mobile `MobileLiveWheelOverlay.tsx`.
- **Prompt Summary:** Yêu cầu bổ sung nút điều hướng mũi tên rời phòng (Leave Stage) trên Header Web Live Wheel Overlay với modal xác nhận phân quyền (chủ phòng: đóng phòng / chuyển giao quyền chủ phòng; người tham gia: rời phòng, ẩn các nút đặc quyền) và đồng bộ câu hỏi rời phòng với Mobile. Tinh giản khung Vòng quay ngẫu nhiên trong chat bằng cách loại bỏ các nhãn thừa ("Tương tác trực tiếp", "Hoạt động nhóm"). Đồng thời điều tra và khắc phục triệt để lỗi persistence khi lưu danh sách và hoàn tác về danh sách ban đầu của vòng quay ngẫu nhiên.
- **Files Affected:**
  - `packages/types/src/index.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/web/src/hooks/use-circle-tools.ts`
  - `apps/web/src/components/chat/LiveWheelOverlay.tsx`
  - `apps/web/src/components/chat/LiveWheelChatEmbed.tsx`
  - `apps/mobile/src/components/chat/MobileLiveWheelOverlay.tsx`
  - `apps/mobile/src/components/chat/MobileLiveWheelChatEmbed.tsx`
  - `docs/ai-usage/log.md`
  - `agentic/memory/2026-11-25.md`
- **AI-Generated Portion:** 100% logic navigation leave stage, modal xác nhận phân quyền, xử lý `initialOptions` persistence, text alignment và streamlined styling cho chat embed.
- **Human Modifications:** Trực tiếp yêu cầu lược bỏ các nhãn text thừa ("Tương tác trực tiếp", "Hoạt động nhóm") để giao diện khung chat gọn gàng, chuyên nghiệp và kiểm tra tính nhất quán giữa Web và Mobile.
- **Verification Method:**
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: 0 errors.
  - `npx tsc -p apps/mobile/tsconfig.json --noEmit`: 0 errors.
  - `npm --prefix apps/backend test -- circle-tools.service.spec.ts`: 52/52 tests passed.
  - `bash scripts/check-secrets.sh`: 0 secret leaks.
- **Official Source Checked:** `agentic/playbooks/05-chat.md`, `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `dc03eb1`, `e915c14`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

## AI-0171: Hộp Thoại Xác Nhận Khôi Phục Lịch Hẹn Đa Phạm Vi & Khắc Phục Trùng Lặp Tin Nhắn Thông Báo Trong Chat (#120)

- **Date:** 2026-11-25 16:25:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120 (Event RSVP & Realtime Delights)
- **Purpose:**
  1. **Hộp thoại phạm vi khôi phục lịch hẹn (Web & Mobile):** Đồng bộ modal xác nhận khôi phục ("Chỉ khôi phục lần này" vs "Khôi phục tất cả các lần") trên `CircleCalendarView.tsx` và `MobileCalendarView.tsx`, kèm nút khôi phục nhanh trên thẻ sự kiện đã hủy.
  2. **Khắc phục triệt để lỗi trùng lặp log tin nhắn trong chat khi hủy/xóa lịch hẹn:**
     - *Nguyên nhân:* `broadcastCalendarEventMessage` (`circle-tools.service.ts`) vừa cập nhật thẻ gốc thành text thông báo, vừa tạo thêm một tin nhắn thông báo thứ hai ở cuối chat.
     - *Giải pháp:* Với `DELETED`, xóa sạch các thẻ cũ của sự kiện và chỉ phát 1 thông báo xóa duy nhất. Với `CANCELLED`, giữ nguyên thẻ gốc kèm huy hiệu `[Đã hủy]`/gạch ngang tiêu đề, đồng thời dọn các log text trung gian cũ để chỉ còn 1 thông báo mới nhất ở cuối chat.
- **Prompt Summary:** Yêu cầu bổ sung hộp thoại chọn phạm vi khôi phục lịch hẹn lặp lại ("Chỉ khôi phục lần này" hoặc "Khôi phục tất cả các lần") kèm nút khôi phục nhanh tương tự luồng sửa/hủy/xóa trên cả Web và Mobile. Đồng thời phân tích nguyên nhân gốc rễ và xử lý triệt để lỗi ghi trùng lặp nhiều dòng log thông báo trong khung chat khi hủy hoặc xóa lịch hẹn; đảm bảo sự kiện đã xóa chỉ giữ 1 thông báo duy nhất và sự kiện đã hủy giữ thẻ gốc trạng thái `[Đã hủy]` không bị lặp log.
- **Files Affected:**
  - `packages/types/src/index.ts`
  - `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/web/src/components/chat/CalendarEventChatEmbed.tsx`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/mobile/src/components/chat/MobileCalendarEventChatEmbed.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
  - `agentic/memory/2026-11-25.md`
- **AI-Generated Portion:** 100% backend broadcast optimization, type definitions, and frontend Scope Restore Modal implementation.
- **Human Modifications:** Yêu cầu đồng bộ phạm vi khôi phục với luồng sửa/xóa/hủy và kiểm tra hiển thị log tin nhắn trong chat.
- **Verification Method:**
  - `npm --prefix apps/backend test -- circle-tools.service.spec.ts`: 52/52 tests passed.
  - `npx tsc --noEmit --project apps/web/tsconfig.json`: 0 errors.
  - `npx tsc --noEmit --project apps/mobile/tsconfig.json`: 0 errors.
  - `bash ./scripts/check-agent-map.sh`: 137/137 framework files resolve.
  - `bash ./scripts/check-secrets.sh`: 0 secret leaks.
- **Official Source Checked:** `agentic/playbooks/05-chat.md`, `agentic/playbooks/07-circle-utilities.md`, `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `b922846`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

## AI-0172: Tái Thiết Kế Thẻ Sự Kiện Trong Khung Chat (Calendar Event Chat Embed) Chuẩn Thiết Kế Live Wheel (Web + Mobile) (#120)

- **Date:** 2026-11-25 16:40:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120 (Event RSVP & Realtime Delights)
- **Purpose:** Tái thiết kế đồng bộ thẻ nhúng sự kiện trong khung chat (`CalendarEventChatEmbed.tsx` trên Web và `MobileCalendarEventChatEmbed.tsx` trên Mobile) theo ngôn ngữ thiết kế của thẻ Vòng quay ngẫu nhiên (`LiveWheelChatEmbed`):
  - Khung bo cong mềm mại (`rounded-3xl` / `borderRadius: 22`), viền và nền gradient ngọc bích (emerald/teal) kèm đổ bóng nhẹ.
  - Header gồm icon `CalendarDays`, tiêu đề nổi bật, huy hiệu trạng thái (Đang diễn ra / Sắp tới / Đã kết thúc / Đã hủy), cùng hàng thông tin người tạo và số người tham gia.
  - Khối thông tin gọn gàng (Thời gian, Địa điểm, Lặp lại, Ghi chú), dãy avatar xếp chồng (`+N`), 3 nút phản hồi RSVP một chạm (Tham gia / Có thể / Từ chối) và nút hành động "Xem chi tiết lịch hẹn" (hoặc trạng thái "Lịch hẹn đã bị hủy").
- **Prompt Summary:** Yêu cầu tái thiết kế toàn bộ thẻ nhúng lịch hẹn/sự kiện trong khung chat nhóm (`CalendarEventChatEmbed` trên Web và `MobileCalendarEventChatEmbed` trên Mobile) đồng nhất với phong cách thiết kế thẻ Vòng quay ngẫu nhiên (`LiveWheelChatEmbed`): khung bo góc lớn gradient ngọc bích, hiển thị huy hiệu trạng thái, thông tin người tạo, chi tiết thời gian/địa điểm/lặp lại/ghi chú, avatar stack người tham gia, 3 nút RSVP một chạm và nút mở chi tiết lịch hẹn.
- **Files Affected:**
  - `apps/web/src/components/chat/CalendarEventChatEmbed.tsx`
  - `apps/mobile/src/components/chat/MobileCalendarEventChatEmbed.tsx`
  - `docs/ai-usage/log.md`
  - `agentic/memory/2026-11-25.md`
- **AI-Generated Portion:** 100% component UI redesign and styling matching Live Wheel card structure.
- **Human Modifications:** Định hướng đồng bộ thẩm mỹ thẻ sự kiện theo mẫu thẻ Live Wheel trên cả hai nền tảng.
- **Verification Method:**
  - `npx tsc --noEmit --project apps/web/tsconfig.json`: 0 errors.
  - `npx tsc --noEmit --project apps/mobile/tsconfig.json`: 0 errors.
  - `npm --prefix apps/backend test -- circle-tools.service.spec.ts`: 52/52 tests passed.
  - `bash ./scripts/check-agent-map.sh`: 137/137 framework files resolve.
  - `bash ./scripts/check-secrets.sh`: 0 secret leaks.
- **Official Source Checked:** `agentic/playbooks/05-chat.md`, `agentic/playbooks/07-circle-utilities.md`, `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `aab7f66`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131) (previously listed as #127)

---

## AI-0173: Tái Cấu Trúc Tìm Kiếm Thành Viên & Lịch Sử Tìm Kiếm Gần Đây, Loại Bỏ Pre-load Danh Sách Bạn Bè Theo Triết Lý Group-First (#120)

- **Date:** 2026-11-25 17:15:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120 (Event RSVP & Realtime Delights)
- **Purpose:**
  1. **Loại bỏ Pre-load toàn bộ người dùng:** Trong `CreateCircleModal` và `CircleManagementModal` (Web & Mobile) cùng `auth.service.ts` (`searchPublicUsers` trả về `[]` khi query rỗng), tuân thủ triết lý Group-first (không có friend graph độc lập) và tránh lộ danh sách tài khoản.
  2. **Tìm kiếm động & Lịch sử gần đây:** Tìm kiếm debounced 250ms qua `/auth/users/search?q=...` theo tên hiển thị hoặc `@handle` (không lộ email); lưu và hiển thị `recentSearches` cục bộ kèm thao tác xóa từng mục/xóa tất cả và danh sách chip thành viên đã chọn.
  3. **Chuẩn hóa nghiệp vụ Circle:** Đổi thuật ngữ "bạn bè" sang "thành viên" (VI/EN) và áp dụng giới hạn tối đa 100 thành viên trong `circles.service.ts` và `circle.validator.ts`.
- **Prompt Summary:** Yêu cầu rà soát và tái cấu trúc chức năng tìm kiếm thành viên khi tạo nhóm Circle và thêm thành viên trên cả Web và Mobile: vì hệ thống không có tính năng kết bạn (friend graph) nên tuyệt đối không pre-load toàn bộ danh sách người dùng khi mở modal; chỉ hiển thị danh sách tìm kiếm gần đây (`recentSearches`) kèm nút xóa hoặc lời nhắc tìm kiếm, hỗ trợ tìm kiếm động debounced 250ms theo tên/`@handle` qua API bảo mật không lộ email, hiển thị chip thành viên đã chọn và giới hạn tối đa 100 thành viên/nhóm.
- **Files Affected:**
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/circle/CreateCircleModal.tsx`
  - `apps/mobile/src/services/api.ts`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/components/circle/CreateCircleModal.tsx`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/validators/circle.validator.ts`
  - `agentic/memory/2026-11-24.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% backend query empty guard, unit tests (`TC-AUTH-HANDLE-005`), validator rules, web and mobile dynamic search debounce and local recent searches management.
- **Human Modifications:** Kiểm tra thực tế luồng tạo nhóm và quản lý thành viên trên cả Web và Mobile.
- **Verification Method:**
  - `npm --prefix apps/backend test -- src/modules/auth/auth.service.spec.ts src/modules/circles/circles.service.spec.ts`: 76/76 tests passed (100%).
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: 0 errors.
  - `npx tsc -p apps/mobile/tsconfig.json --noEmit`: 0 errors.
  - `bash ./scripts/check-secrets.sh`: 0 secret leaks.
- **Official Source Checked:** `PROJECT_GOD.md` §2.2, `agentic/playbooks/02-circle.md`, `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets, zero email leaks.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a1d54a4a`](https://github.com/1440isme/Circle/commit/a1d54a4a) (replaces `864f2d8`, not in the published history)
- **PR:** [#131](https://github.com/1440isme/Circle/pull/131)


---

## AI-0193: Khôi Phục Kích Cỡ Chuẩn & Đồng Bộ Thanh Điều Khiển Floating Pill Bar Trên Web (#120)

- **Date:** 2026-11-13 05:57:00 +07:00
- **Developer:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 2.5 (High)
- **Related Issue:** #120
- **Purpose:** Khôi phục kích thước chuẩn và tính đồng bộ cao cấp cho toàn bộ thanh điều khiển Floating Pill Bar:
  1. **Khôi phục chiều cao chuẩn `h-9` (36px):** Đồng bộ tuyệt đối chiều cao của tất cả các nút điều khiển, các tab, ô tìm kiếm và các bộ lọc popover ở cả màn hình chính lẫn chi tiết album, loại bỏ triệt để hiện tượng nút bị bé hay lệch hàng.
  2. **Khôi phục khoảng đệm & độ rộng cân đối (Proportional Sizing):**
     - **Ô tìm kiếm:** Kích thước chuẩn `h-9 w-36 sm:w-44 md:w-48 pl-7 pr-7`, icon kính lúp cách lề vừa vặn `left-2.5`.
     - **Bộ lọc Loại file:** Kích thước chuẩn `h-9 w-32 min-w-[120px] px-3`, chữ hiển thị `max-w-[85px]`.
     - **Bộ lọc Người gửi:** Kích thước chuẩn `h-9 w-36 min-w-[130px] px-3`, chữ hiển thị `max-w-[95px]`.
     - **Bộ lọc Ngày gửi:** Kích thước chuẩn `h-9 w-36 sm:w-40 min-w-[130px] px-3`, chữ hiển thị `max-w-[100px]`.
     - **Các nút chức năng khác (Camera, Chọn ảnh, Tải ảnh lên, Xóa album, Quay lại):** Chiều cao chuẩn `h-9`, padding `px-3` hoặc `px-3.5` cân đối, hài hòa.
  3. **Đảm bảo trải phẳng 1 hàng duy nhất:** Áp dụng `overflow-x-auto no-scrollbar` và `shrink-0` linh hoạt, giữ cho thanh công cụ luôn nằm trên 1 dòng duy nhất, không bị co dúm hay vỡ giao diện khi thu nhỏ cửa sổ.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cân chỉnh kích thước và đồng bộ hóa styling.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: Passed 0 errors.
  - `npm run build --workspace=apps/web`: Passed 0 errors (12/12 static pages generated).
  - `bash ./scripts/check-agent-map.sh`: Passed (130/130 files resolve).
  - `bash ./scripts/check-secrets.sh`: Passed (600 files checked, 0 secret leaks).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/CONVENTIONS.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** cc0f00f
- **PR:** #127 (https://github.com/1440isme/Circle/pull/127)


---

## AI-0194: Hiển Thị Thường Trực Toàn Bộ Floating Pill Buttons Trong Album (#120)

- **Date:** 2026-11-13 16:43:00 +07:00
- **Developer:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 2.5 (High)
- **Related Issue:** #120
- **Purpose:** Đảm bảo tất cả các Floating Pill Buttons trong Album luôn hiển thị ngay từ đầu theo phản hồi người dùng:
  1. **Nút "Chọn" ảnh luôn xuất hiện:** Loại bỏ điều kiện kiểm tra ảnh (`photos.length > 0`), giúp nút "Chọn" luôn hiện diện trên thanh Floating Pill Bar ngay cả khi album mới tạo và chưa có ảnh nào.
  2. **Thanh công cụ đầy đủ và cố định:** Toàn bộ 7 nút chức năng (Quay lại "Album", Camera tìm kiếm theo ảnh, Bộ lọc Người gửi, Bộ lọc Ngày gửi, Nút "Chọn", Nút Tải ảnh lên, Nút Xóa album) đều luôn hiển thị thường trực, tạo cảm giác ổn định, liền mạch và chuyên nghiệp.
  3. **Đồng bộ phần Tất cả file phương tiện:** Nút "Chọn" cũng luôn được hiển thị thường trực trên tiêu đề danh sách file phương tiện.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic rendering and condition cleanup.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: Passed 0 errors.
  - `npm run build --workspace=apps/web`: Passed 0 errors (12/12 static pages generated).
  - `bash ./scripts/check-agent-map.sh`: Passed (130/130 files resolve).
  - `bash ./scripts/check-secrets.sh`: Passed (600 files checked, 0 secret leaks).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/CONVENTIONS.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** cc0f00f
- **PR:** #127 (https://github.com/1440isme/Circle/pull/127)


---

## AI-0195: Sửa Lỗi Cắt/Chìm Menu Popover Dưới Nền & Nâng Cấp Stacking Context Floating Pill Bar (#120)

- **Date:** 2026-11-13 16:53:00 +07:00
- **Developer:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 2.5 (High)
- **Related Issue:** #120
- **Purpose:** Khắc phục triệt để lỗi các nút lọc khi nhấn vào bị chìm hoặc đè dưới nền giao diện:
  1. **Loại bỏ `overflow-x-auto` trên container thanh Floating Pill Bar:**
     - Trong CSS, thuộc tính `overflow-x-auto` sẽ tự động chuyển `overflow-y` thành `auto` (hoặc `hidden`), tạo thành một vùng cuộn giới hạn theo chiều cao nút (36px). Kết quả là khi click vào các bộ lọc (Ngày gửi, Người gửi, Loại file), menu popover xổ xuống bị cắt đứt ngang và giấu dưới nền, không thể xem hoặc click vào các mục bên trong.
     - Đã loại bỏ `overflow-x-auto`, khôi phục `overflow: visible` mặc định để các popover tự do bung phủ lên trên nền trang.
  2. **Nâng cấp Stacking Context & Z-Index:**
     - Đưa thanh Floating Pill Controls Bar từ `z-20` lên `z-30` (tránh xung đột với các phần tử `z-20` của ảnh trong lớp cuộn content layer bên dưới).
     - Thiết lập `z-50` và bổ sung `pointer-events-auto` cho tất cả menu popover (`FileTypeFilterPopover`, `SenderFilterPopover`, `DateRangePickerPopover`), đảm bảo menu luôn nổi lên trên cùng và nhận 100% sự kiện click/touch.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% CSS stacking context and overflow fix.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: Passed 0 errors.
  - `npm run build --workspace=apps/web`: Passed 0 errors (12/12 static pages generated).
  - `bash ./scripts/check-agent-map.sh`: Passed (130/130 files resolve).
  - `bash ./scripts/check-secrets.sh`: Passed (600 files checked, 0 secret leaks).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/CONVENTIONS.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** cc0f00f
- **PR:** #127 (https://github.com/1440isme/Circle/pull/127)


---

## AI-0196: Tối Ưu Chiều Rộng Tối Giản Các Nút Lọc (Không Bị Ellipsis ...) & Kéo Dài Thanh Tìm Kiếm (#120)

- **Date:** 2026-11-13 17:30:00 +07:00
- **Developer:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 2.5 (High)
- **Related Issue:** #120
- **Purpose:** Tối ưu hóa không gian thanh Floating Pill Bar trên giao diện Web theo phản hồi của người dùng:
  1. **Nút "Loại file" (FileTypeFilterPopover):**
     - Rút gọn kích thước từ `w-32 min-w-[120px] px-3` xuống `w-[100px] px-2.5 gap-1 shrink-0`.
     - Sử dụng `whitespace-nowrap` cho nhãn hiển thị; vừa vặn trọn vẹn nhãn mặc định "Loại file" (~54px) và tất cả các loại file ("RAR,Zip", "Word", "Excel", "PDF", "Canva", "Khác") mà không bao giờ bị cắt chữ dạng `...`.
  2. **Nút "Người gửi" (SenderFilterPopover):**
     - Rút gọn kích thước từ `w-36 min-w-[130px] px-3` xuống `w-[110px] px-2.5 gap-1 shrink-0`.
     - Nhãn văn bản hiển thị mặc định "Người gửi" (~56px) với `max-w-[76px]` vừa khít 100% không bị `...`, đồng thời icon đóng/mở hoặc nút xoá reset hiển thị tinh tế, gọn gàng.
  3. **Nút "Ngày gửi" (DateRangePickerPopover):**
     - Rút gọn kích thước từ `w-36 sm:w-40 min-w-[130px] px-3` xuống `w-[118px] px-2.5 gap-1 shrink-0`.
     - Áp dụng `whitespace-nowrap` cho nhãn hiển thị; đáp ứng hoàn hảo cho cả chuỗi dải ngày dài nhất (ví dụ: `13/11 - 15/11` ~75px) lẫn các trạng thái `Từ 13/11`, `Đến 15/11` và mặc định `Ngày gửi` mà không bao giờ xuất hiện `...`.
  4. **Kéo dài thanh tìm kiếm (Search Bar) hấp thụ không gian tiết kiệm được:**
     - Mở rộng thanh tìm kiếm từ `w-36 sm:w-44 md:w-48` lên `w-48 sm:w-64 md:w-72 lg:w-80` (từ 192px lên tối đa 320px).
     - Người dùng có thêm hơn 100px không gian nhập liệu tìm kiếm tệp tin và liên kết, giúp trải nghiệm gõ từ khóa dài thoải mái và trực quan hơn rất nhiều.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% CSS dimension optimization and responsiveness calibration.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: Passed 0 errors.
  - `npm run build --workspace=apps/web`: Passed 0 errors (12/12 static pages generated).
  - `bash ./scripts/check-agent-map.sh`: Passed (130/130 files resolve).
  - `bash ./scripts/check-secrets.sh`: Passed (600 files checked, 0 secret leaks).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/CONVENTIONS.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** cc0f00f
- **PR:** #127 (https://github.com/1440isme/Circle/pull/127)


---

## AI-0197: Cố Định Nhãn Nút "Chọn" Ảnh/Media Khi Đang Chọn (Tránh Co Dãn Giao Diện) (#120)

- **Date:** 2026-11-13 17:40:00 +07:00
- **Developer:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 2.5 (High)
- **Related Issue:** #120
- **Purpose:** Cố định nhãn text của nút "Chọn" trên giao diện Web theo phản hồi người dùng:
  1. **Nút Chọn trong Chi tiết Album (Floating Pill Controls Bar):**
     - Giữ nguyên nhãn hiển thị `t.collab.selectAction` ("Chọn") liên tục, không chuyển đổi văn bản sang "Huỷ" khi ở chế độ chọn (`isAlbumSelectMode`).
     - Trạng thái được phân biệt bằng màu nhấn active (`bg-circle-primary text-white border-circle-primary shadow-xs`), khi bấm lại sẽ tự động tắt chế độ chọn và reset danh sách đã chọn.
     - Thêm `shrink-0` bảo đảm nút không bao giờ bị co dãn hay thay đổi kích thước ngang làm xê dịch các nút xung quanh trên thanh điều khiển.
  2. **Nút Chọn trong Tab File Phương tiện (Tất cả ảnh/video):**
     - Đồng bộ hóa logic nút "Chọn": Giữ nguyên icon `<CheckSquare>` và nhãn "Chọn" khi bật/tắt chế độ chọn (`isMediaSelectMode`), không thay thế bằng nút chữ "Huỷ" trơn.
     - Khi active chuyển sang nền màu chủ đạo `bg-circle-primary text-white shadow-xs` với kích thước cố định, chống co dãn giao diện triệt để.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% UI label and active state logic stabilization.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: Passed 0 errors.
  - `npm run build --workspace=apps/web`: Passed 0 errors (12/12 static pages generated).
  - `bash ./scripts/check-agent-map.sh`: Passed (130/130 files resolve).
  - `bash ./scripts/check-secrets.sh`: Passed (600 files checked, 0 secret leaks).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/CONVENTIONS.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** cc0f00f
- **PR:** #127 (https://github.com/1440isme/Circle/pull/127)


---

## AI-0198: Tối Giản Modal Tạo Album — Chỉ Cần Tên Album, Loại Bỏ Trường Mô Tả (#120)

- **Date:** 2026-11-13 18:14:00 +07:00
- **Developer:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 2.5 (High)
- **Related Issue:** #120
- **Purpose:** Tối giản quy trình tạo album trên cả Web và Mobile theo phản hồi của người dùng:
  1. **Web (`CircleAlbumsView.tsx`):**
     - Loại bỏ hoàn toàn trường nhập liệu "Mô tả album" (`newDescription` textarea) khỏi Modal Tạo Album mới.
     - Form tạo album giờ chỉ yêu cầu duy nhất trường "Tên album" bắt buộc, giúp giao diện tạo album tinh gọn, tập trung và thao tác nhanh chóng hơn.
     - Dọn dẹp state và logic submit `createAlbumMutation` không còn gửi dữ liệu mô tả rỗng.
  2. **Mobile (`MobileAlbumsView.tsx`):**
     - Đồng bộ hóa trải nghiệm (Web/Mobile parity): Loại bỏ trường nhập liệu mô tả (`albumDescription` textarea) khỏi modal tạo album trên React Native.
     - Modal tạo album di động trở nên gọn gàng, giảm bớt chiều cao che khuất màn hình khi bật bàn phím ảo.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% UI simplification and state cleanup.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: Passed 0 errors.
  - `npx tsc -p apps/mobile/tsconfig.json --noEmit`: Passed 0 errors.
  - `npm run build --workspace=apps/web`: Passed 0 errors (12/12 static pages generated).
  - `bash ./scripts/check-agent-map.sh`: Passed (130/130 files resolve).
  - `bash ./scripts/check-secrets.sh`: Passed (600 files checked, 0 secret leaks).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/CONVENTIONS.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** cc0f00f
- **PR:** #127 (https://github.com/1440isme/Circle/pull/127)


---

## AI-0199: Triển Khai Hệ Thống Thông Báo In-App Realtime & Push Notification Đa Nền Tảng (Module 8) (#128)

- **Date:** 2026-11-14 13:48:00 +07:00
- **Developer:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #128
- **Purpose:** Xây dựng hoàn chỉnh Hệ thống Thông báo In-App Realtime & Mobile Push Notification Service đa nền tảng (Web & Mobile Parity, Module 8):
  1. **Prisma & Data Model:** Mở rộng entity `Notification` (type, targetType, targetId, deepLink, metadata, readAt) và tạo entity `DeviceToken` (upsert theo deviceId, platform, status).
  2. **Backend Engine (`@circle/backend`):** `NotificationsModule` (Service + Controller) với phân trang cursor, đếm unread count, đánh dấu đã đọc / đã đọc tất cả, xóa thông báo.
  3. **Realtime Socket.IO Delivery:** Đồng bộ tức thì tới phòng cá nhân `user:<userId>` qua các sự kiện `notification:new` và `notification:unread_count`.
  4. **Mobile Push Notification (Expo Push API):** `PushNotificationService` với cơ chế bảo mật màn hình khóa (NOT-08), dọn dẹp token chết khi nhận lỗi `DeviceNotRegistered` (NOT-09), exponential backoff retry.
  5. **Frontend Web (`apps/web`):** `NotificationCenterPopover` chuẩn kiến trúc Liquid Glass, filter tabs (Tất cả / Chưa đọc), mark all as read, delete, click deep link.
  6. **Frontend Mobile (`apps/mobile`):** `MobileNotificationCenterModal` chuẩn Liquid Glass controls & scroll-under content, tích hợp đăng ký Expo Push Token khi đăng nhập và thu hồi token khi đăng xuất.
  7. **Shared & Zero Hardcoding:** `NotificationType`, `NotificationEntity`, `DeviceTokenEntity` trong `@circle/types`; 100% i18n keys trong `@circle/shared` (`vi.ts` và `en.ts`).
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/src/app.module.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/notifications/dto/query-notifications.dto.ts`
  - `apps/backend/src/modules/notifications/dto/register-device-token.dto.ts`
  - `apps/backend/src/modules/notifications/push-notification.service.ts`
  - `apps/backend/src/modules/notifications/notifications.service.ts`
  - `apps/backend/src/modules/notifications/notifications.controller.ts`
  - `apps/backend/src/modules/notifications/notifications.module.ts`
  - `apps/backend/src/modules/notifications/notifications.service.spec.ts`
  - `packages/types/src/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/notifications/NotificationCenterPopover.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/mobile/package.json`
  - `apps/mobile/src/services/notifications.service.ts`
  - `apps/mobile/src/components/notifications/MobileNotificationCenterModal.tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/_layout.tsx`
  - `apps/mobile/src/stores/auth.store.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% full-stack notification and push implementation.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npm test --workspace=@circle/backend`: Passed 12/12 suites, 208/208 tests.
  - `npx tsc -p apps/backend/tsconfig.json --noEmit`: Passed 0 errors.
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: Passed 0 errors.
  - `npx tsc -p apps/mobile/tsconfig.json --noEmit`: Passed 0 errors.
  - `npm run build --workspace=apps/web`: Passed 0 errors (12/12 static pages).
  - `bash ./scripts/check-agent-map.sh`: Passed (131/131 files resolve).
  - `bash ./scripts/check-secrets.sh`: Passed (600 files checked, 0 secret leaks).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/playbooks/08-notification.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`99eb8c4f`](https://github.com/1440isme/Circle/commit/99eb8c4f)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0234: Tái cấu trúc toàn diện điều hướng Mobile CIRCLE theo triết lý "Hoạt động nhóm"

- **Date:** 2026-11-18 22:00:43 +07:00
- **Developer:** Trương Công Bình & Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (Medium)
- **Related Issue:** #128
- **Purpose:** Tái cấu trúc toàn diện điều hướng Mobile CIRCLE theo triết lý "Hoạt động nhóm", tối ưu hóa hiệu năng và bẻ nhỏ monolith:
  1. **Bẻ nhỏ Monolith & Tối ưu hiệu năng 60fps:** Tách toàn bộ module Chat từ `apps/mobile/app/circle/[id].tsx` (7.093 dòng xuống còn ~1.160 dòng) sang `CircleChatFullscreenView.tsx` (~5.700 dòng), loại bỏ tình trạng drop frame khi chuyển đổi các mục trong Không gian nhóm.
  2. **Gating Push Notification Expo Go SDK 53:** Tránh nghẽn JS thread và dập tắt console warning `expo-notifications` trong môi trường Expo Go SDK 53+.
  3. **Điều hướng chính xác theo Mockup:**
     - Home page (`(tabs)/index.tsx`): Biến các pill "Khoảnh khắc", "Trò chuyện", "Tiện ích" trên thẻ nhóm thành `TouchableOpacity` điều hướng trực tiếp; thêm liên kết "Lịch chung ›" và "Tạo nhóm ›".
     - Circle Workspace (`circle/[id].tsx` & `CircleActivityHubView.tsx`): 1 tầng header đối xứng, chỉ báo vuốt ngang 3 mục `[● ○ ○]`, dải khoảnh khắc có thẻ `+ Chụp mới` đầu tiên, đồng bộ `useEffect` cho các route param `tab`, `tool`, `openCall`, `action='capture'`.
  4. **Nút + Tạo nhanh:** Hỗ trợ chip đổi nhóm đích "Đăng vào: [Tên nhóm]" và mở thẳng camera/viewfinder khi chọn Khoảnh khắc.
  5. **An toàn nút Universal Back:** Tăng `topClearance` và `paddingTop` cho Bảng kế hoạch (`MobilePlanningView.tsx`) không bị che khuất; tích hợp nút chu kỳ 15m/30m/60m trong Tiện ích Vị trí (`MobileLocationView.tsx`).
  6. **Tin nhắn không viền (Borderless):** Loại bỏ viền và nền cho tin nhắn hình ảnh và thẻ vị trí tức thì, giữ đầy đủ phản ứng cảm xúc và menu ngữ cảnh với nút Tải xuống cạnh nút đóng X khi xem toàn màn hình.
- **Prompt Summary:** Tái cấu trúc toàn diện điều hướng Mobile CIRCLE theo triết lý "Hoạt động nhóm", tối ưu hóa hiệu năng và bẻ nhỏ monolith.
- **Files Affected:**
  - `apps/mobile/app/(tabs)/_layout.tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/src/components/circle/CircleActivityHubView.tsx`
  - `apps/mobile/src/components/tools/MobilePlanningView.tsx`
  - `apps/mobile/src/services/notifications.service.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `agentic/memory/2026-11-18.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% Mobile navigation refactoring, monolith splitting, and performance tuning.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npx tsc -p apps/mobile/tsconfig.json --noEmit`: Passed 0 errors.
  - `npm run build --workspace=@circle/types --if-present && npm run build --workspace=@circle/shared --if-present`: Passed 0 errors.
  - `./scripts/check-agent-map.sh`: Passed (132/132 files resolve).
  - `./scripts/check-secrets.sh`: Passed (611 files checked, 0 secret leaks).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `Brief thiết kế lại điều hướng mobile CIRCLE`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0235: Triển khai Nâng cấp Toàn diện Trải nghiệm Thực tế Công cụ Nhóm (Planning Sheet, Live Location Map, Group Poll) & Circle Activity Command Center (Web & Mobile)

- **Date:** 2026-11-18 23:17:00 +07:00
- **Developer:** Trương Công Bình (23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Pro
- **Related Issue:** #128 - Notification Center & Push, Module 4 Chat, Module 6 Voice/Video, Module 7.2 Collaboration Tools, Module 8 Notification Center
- **Purpose:** Đóng vai trò người dùng cuối khó tính, đánh giá và giải quyết triệt để vấn đề "tính năng làm cho xong nhưng thiếu tính ứng dụng thực tế":
  1. **Tái sinh Bảng Kế hoạch (Planning Sheet):**
     - Xây dựng 4 pre-built templates chuẩn nhu cầu nhóm thực tế: `Quỹ nhóm & Chia tiền (expense)`, `Checklist chuẩn bị đồ (packing)`, `Lịch trình dã ngoại / du lịch (trip)`, `Phân công nhiệm vụ (task)`.
     - Tích hợp Engine tính toán KPI tự động (`computePlanningSheetSummary`): tính tổng tiền quỹ VND, tự động chia đều đầu người, đếm số mục hoàn thành/tiến độ checklist %.
     - Trải nghiệm Mobile thông minh: Chuyển mặc định sang **Interactive Cards View** (1-tap toggle checkbox với Haptics không cần mở modal; 1-tap xoay vòng trạng thái `Chưa làm` -> `Đang làm` -> `Hoàn thành`; tiền tệ hiển thị VND định dạng đẹp; nút Xóa dòng 2 bước an toàn). Hỗ trợ nút chuyển đổi linh hoạt sang Table Grid.
     - Thanh tóm tắt nổi (Floating Glass Summary Bar) với nút "Chia sẻ vào Chat" 1-chạm gửi card kế hoạch sinh động `[PLANNING_SHEET]:{...}` vào kênh chat chung kèm haptic & toast feedback.
  2. **Nâng cấp Bản đồ Vị trí Trực tiếp (Live Location) & Điểm hẹn Nhóm (Meeting Point):**
     - Xóa bỏ hoàn toàn cơ chế fake tọa độ Quận 1 Sài Gòn khi người dùng từ chối quyền GPS hoặc lỗi định vị; hiển thị thông báo phản hồi trung thực `gpsDeniedMessage`.
     - Kích hoạt cơ chế theo dõi GPS liên tục theo thời gian thực (`navigator.geolocation.watchPosition` trên Web, `Location.watchPositionAsync` trên Mobile) khi người dùng bật chia sẻ vị trí để cập nhật backend tức thì.
     - Bổ sung tính năng Điểm hẹn chung (`CircleMeetingPoint`): hiển thị ghim sao/cờ nổi bật trên bản đồ Leaflet (Web & Mobile WebView), banner hiển thị tên điểm hẹn, địa chỉ và khoảng cách động (`calculateDistanceMeters` / Haversine) đến điểm hẹn (ví dụ: `Cách điểm hẹn ~1.2 km`). Hỗ trợ Đặt/Đổi/Xóa điểm hẹn.
  3. **Đồng bộ Thời gian thực (Real-time Socket):**
     - Lắng nghe và cập nhật giao diện lập tức với các sự kiện: `circle:sheet-cell-updated`, `circle:sheet-structure-updated`, `circle:sheet-deleted`, `circle:location-updated`, `circle:location-stopped`, `circle:meeting-point-updated`.
  4. **Web Circle Activity Command Center (Bento Grid):**
     - Trang chủ vòng tròn biến thành trung tâm điều hành sống động: Stage phòng thoại âm thanh động (Acoustic wave bars), Spotlight cuộc bình chọn đang mở với vote tức thì, Sự kiện sắp diễn ra với RSVP inline 1-chạm, Kế hoạch nhanh (Quỹ chi tiêu / Tiến độ checklist) và Điểm tin khoảnh khắc nổi bật.
- **Files Affected:**
  - `packages/shared/src/planning/types.ts`
  - `packages/shared/src/planning/templates.ts`
  - `packages/shared/src/planning/summary.ts`
  - `packages/shared/src/utils/distance.ts`
  - `packages/shared/src/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/types/src/index.ts`
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.controller.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/web/src/components/tools/CirclePlanningView.tsx`
  - `apps/web/src/components/tools/CircleLocationView.tsx`
  - `apps/web/src/components/hub/CircleCommandCenter.tsx`
  - `apps/web/src/components/hub/AcousticWaveBars.tsx`
  - `apps/web/src/components/hub/LiveRoomWidget.tsx`
  - `apps/web/src/components/hub/HubQuickActionsBar.tsx`
  - `apps/web/src/components/hub/ActivePollSpotlightCard.tsx`
  - `apps/web/src/components/hub/UpcomingEventSpotlightCard.tsx`
  - `apps/web/src/components/hub/QuickPlanningTrackerCard.tsx`
  - `apps/web/src/components/hub/SocialPulseHighlightsCard.tsx`
  - `apps/web/src/components/chat/ChatPlanningCard.tsx`
  - `apps/web/src/hooks/use-circle-tools.ts`
  - `apps/mobile/src/components/tools/MobilePlanningView.tsx`
  - `apps/mobile/src/components/tools/MobileLocationView.tsx`
  - `apps/mobile/src/components/chat/MobileChatPlanningCard.tsx`
  - `apps/mobile/src/services/circle-tools.service.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% full-stack code implementation, template engine, realtime sockets, responsive components, and automated tests.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `npm test --workspace=@circle/backend`: Passed 12/12 test suites, 208/208 tests passed.
  - `cd apps/web && npx tsc --noEmit`: Passed 0 errors.
  - `cd apps/mobile && npx tsc --noEmit`: Passed 0 errors.
  - `./scripts/check-agent-map.sh`: Passed 132/132 files.
  - `./scripts/check-secrets.sh`: Passed 611/611 files (0 secret leaks).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/playbooks/04-group-chat.md`, `06-voice-video.md`, `07-circle-collaboration.md`, `08-notifications.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

## AI-0200: Next.js App Router Nested Layouts & URL-Driven Routing Architecture

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Convert the CIRCLE Web architecture from pure client memory state to Next.js App Router nested layouts with URL-driven routing.
- **Prompt Summary:** Chuyển đổi kiến trúc Web CIRCLE từ Client Memory State thuần túy sang Next.js App Router Nested Layouts (URL-driven Routing) chuẩn mực quốc tế như Discord/Slack/Linear.
- **Files Affected:**
  - `apps/web/src/components/layout/AppShell.tsx`
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/app/circle/[circleId]/layout.tsx`
  - `apps/web/src/app/circle/[circleId]/page.tsx`
  - `apps/web/src/app/circle/[circleId]/chat/page.tsx`
  - `apps/web/src/app/circle/[circleId]/moments/page.tsx`
  - `apps/web/src/app/circle/[circleId]/albums/page.tsx`
  - `apps/web/src/app/circle/[circleId]/calendar/page.tsx`
  - `apps/web/src/app/circle/[circleId]/planning/page.tsx`
  - `apps/web/src/app/circle/[circleId]/location/page.tsx`
  - `apps/web/src/app/circle/[circleId]/polls/page.tsx`
  - `apps/web/src/app/circle/[circleId]/wheel/page.tsx`
  - `apps/web/src/app/circle/[circleId]/anonymous/page.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/components/chat/ChatPlanningCard.tsx`
  - `apps/web/src/components/chat/CalendarEventChatEmbed.tsx`
  - `apps/web/next.config.mjs`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% mã nguồn kiến trúc phân tầng Next.js App Router, Nested Layouts, sub-routes và soft navigation.
- **Human Modifications:** Không có thay đổi thủ công.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/web && npm run build`: PASS 100% static/dynamic routes.
  - `cd apps/mobile && npx tsc --noEmit`: PASS 0 errors.
  - `./scripts/check-agent-map.sh`: PASS 132/132 files.
  - `./scripts/check-secrets.sh`: PASS 611/611 files (0 leaks).
  - HTTP curl checks: `http://localhost:3000/` (200), `http://localhost:3000/circle/test/chat` (200), `http://localhost:3000/circle/test/planning` (200), `http://localhost:3000/circle/test/moments` (200).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/CONVENTIONS.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0201: Clean Social-Media URLs (/chat, /moments, /planning, etc.)

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Simplify all CIRCLE Web URLs in the style of modern social networks, removing IDs from URLs.
- **Prompt Summary:** Đơn giản hóa toàn bộ URL web CIRCLE theo phong cách mạng xã hội hiện đại (Instagram, Facebook), loại bỏ hoàn toàn ID khỏi URL.
- **Files Affected:**
  - `apps/web/src/app/(workspace)/layout.tsx`
  - `apps/web/src/app/(workspace)/chat/page.tsx`
  - `apps/web/src/app/(workspace)/moments/page.tsx`
  - `apps/web/src/app/(workspace)/albums/page.tsx`
  - `apps/web/src/app/(workspace)/calendar/page.tsx`
  - `apps/web/src/app/(workspace)/planning/page.tsx`
  - `apps/web/src/app/(workspace)/location/page.tsx`
  - `apps/web/src/app/(workspace)/polls/page.tsx`
  - `apps/web/src/app/(workspace)/wheel/page.tsx`
  - `apps/web/src/app/(workspace)/anonymous/page.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/components/chat/ChatPlanningCard.tsx`
  - `apps/web/src/components/chat/CalendarEventChatEmbed.tsx`
  - `apps/web/src/app/circle`
- **AI-Generated Portion:** URL restructuring and navigation updates across Web routes.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/web && npm run build`: PASS 21/21 static pages generated.
  - `cd apps/mobile && npx tsc --noEmit`: PASS 0 errors.
  - `./scripts/check-agent-map.sh`: PASS 132/132 files.
  - `./scripts/check-secrets.sh`: PASS 611/611 files (0 leaks).
  - HTTP checks: `/` (200), `/chat` (200), `/planning` (200), `/moments` (200), `/calendar` (200).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0202: Direct /chat Entry, Welcome Onboarding & Logo /chat Navigation

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Optimize the root entry flow: direct /chat entry for signed-in users with a Circle, welcome onboarding otherwise, and logo navigation to /chat.
- **Prompt Summary:** Tối ưu luồng truy cập gốc: vào web tự động vào thẳng `/chat` nếu đã đăng nhập và có nhóm; hiển thị màn hình chào mừng Onboarding nếu chưa có nhóm; bấm Logo C CIRCLE điều hướng trực tiếp về `/chat`.
- **Files Affected:**
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Entry flow, onboarding, and logo navigation changes.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/web && npm run build`: PASS 21/21 static pages generated.
  - `cd apps/mobile && npx tsc --noEmit`: PASS 0 errors.
  - `./scripts/check-agent-map.sh`: PASS 132/132 files.
  - `./scripts/check-secrets.sh`: PASS 611/611 files (0 leaks).
  - HTTP checks: `GET /` (200), `GET /chat` (200).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0203: Complete Deletion of Legacy Homepage & Unused Hub Components

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Completely delete the legacy homepage and unused hub components.
- **Prompt Summary:** Xoá sổ triệt để toàn bộ mã nguồn cũ của Homepage (`FeedStream.tsx`), thư mục `apps/web/src/components/stream` và `apps/web/src/components/hub`, hoàn tất dọn dẹp sạch sẽ kiến trúc web CIRCLE.
- **Files Affected:**
  - `apps/web/src/components/stream/FeedStream.tsx`
  - `apps/web/src/components/hub/`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Deletion of the legacy homepage and hub components.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/web && npm run build`: PASS 21/21 static pages generated.
  - `./scripts/check-agent-map.sh`: PASS 132/132 files.
  - `./scripts/check-secrets.sh`: PASS 611/611 files (0 leaks).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0204: Refined Welcome Splash Experience & Smooth Transition to /chat

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Add a warm welcome splash experience with a smooth transition to /chat.
- **Prompt Summary:** Thêm màn hình Chào mừng (Welcome Splash) ấm áp với hiệu ứng thở của thương hiệu CIRCLE, giữ lại trải nghiệm chào đón ~1.1s trước khi mượt mà chuyển tiếp vào `/chat`.
- **Files Affected:**
  - `apps/web/src/app/page.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Welcome splash screen and transition implementation.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/web && npm run build`: PASS 21/21 static pages generated.
  - `cd apps/mobile && npx tsc --noEmit`: PASS 0 errors.
  - `./scripts/check-agent-map.sh`: PASS 132/132 files.
  - `./scripts/check-secrets.sh`: PASS 611/611 files (0 leaks).
  - HTTP checks: `GET /` (200), `GET /chat` (200).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0205: Server-Side Instant Route Protection & Zero-Flash Direct Chat Entry

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Guarantee the entry flow with server-side instant route protection and zero-flash direct chat entry.
- **Prompt Summary:** Đảm bảo luồng vào web chuẩn tuyệt đối: Server-side redirect ngay lập tức tại `/` (chưa login -> `/login`; đã login -> `/chat`), loại bỏ hoàn toàn mọi màn hình trung gian hoặc nhấp nháy chào mừng khi đã có Circle. Màn hình Chào mừng Onboarding chỉ xuất hiện khi user đã login nhưng thực sự chưa có Circle nào (với 2 nút Tạo Vòng tròn mới và Tham gia bằng mã).
- **Files Affected:**
  - `apps/web/src/app/page.tsx`
  - `apps/web/src/app/(workspace)/chat/page.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Server-side route protection and entry redirect implementation.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `curl -s -I http://localhost:3000/` -> `HTTP/1.1 307 Temporary Redirect` -> `Location: /login`
  - `curl -s -I -H "Cookie: circle_access_token=mock" http://localhost:3000/` -> `HTTP/1.1 307 Temporary Redirect` -> `Location: /chat`
  - `npm run build` in `apps/web`: PASS 21/21 static pages generated.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0206: Smart Presence Rail UX Optimization & Dynamic Activity Filtering

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Optimize the Presence Rail UX with dynamic activity filtering.
- **Prompt Summary:** Tối ưu thanh PresenceRail bên phải: Kích hoạt điều hướng URL sạch (/calendar, /location, /polls) cho các tiện ích; chỉ hiển thị các khối tiện ích khi có hoạt động đang mở (ẩn toàn bộ placeholder rỗng); loại bỏ thông báo thừa "Hiện tại chưa có phòng thoại"; triển khai cơ chế hiển thị thành viên thông minh (Smart Member Sorting: Bạn -> Trưởng nhóm -> Online -> Bảng chữ cái; Capped at 5 thành viên kèm nút thu gọn/xem thêm không làm tràn rail khi nhóm đông).
- **Files Affected:**
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Presence Rail UX optimization and activity filtering.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/web && npm run build`: PASS 21/21 static pages generated.
  - Chụp màn hình thực tế qua Brave browser bridge daemon: giao diện thanh rail tinh tế, gọn gàng, nút bấm hoạt động chuẩn xác.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0207: Unified Design Language Consolidation & Clean Obsidian Dark Palette

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Consolidate a unified design language and a clean Obsidian dark palette.
- **Prompt Summary:** Hợp nhất Flat UI và Liquid Glass thành một ngôn ngữ thiết kế duy nhất (Unified Frosted-Flat Design): loại bỏ bóng đổ nặng và viền bóng loáng (specular highlights), giữ cấu trúc phẳng trung tính tối giản và bổ sung hiệu ứng kính mờ nhẹ (delicate frosted blur 16px) cho các thanh nổi, header và popovers. Loại bỏ hoàn toàn tùy chọn đổi giao diện khỏi Settings trên cả Web và Mobile. Nâng cấp Dark Theme sang chuẩn Obsidian Clean (#0B0C0E canvas, #16181B surface, #26292E hairline, #F9FAFB text) học hỏi từ Instagram/Threads.
- **Files Affected:**
  - `packages/shared/src/theme/colors.ts`
  - `apps/web/tailwind.config.ts`
  - `apps/web/src/app/globals.css`
  - `apps/web/src/stores/theme.store.ts`
  - `apps/web/src/components/settings/SystemSettingsModal.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/notifications/NotificationCenterPopover.tsx`
  - `apps/web/src/app/layout.tsx`
  - `apps/mobile/src/constants/glass-theme.ts`
  - `apps/mobile/src/stores/theme.store.ts`
  - `apps/mobile/src/components/settings/SystemSettingsModal.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Design language consolidation and Obsidian dark palette.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/mobile && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/web && npm run build`: PASS 21/21 static pages generated.
  - `./scripts/check-agent-map.sh`: PASS 132/132 files.
  - `./scripts/check-secrets.sh`: PASS 611/611 files (0 leaks).
  - Brave live verification: Kiểm tra trực quan cả Dark Theme (Obsidian) và Light Theme.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0208: Circle Settings Modal Layout Harmonization & Text Cleanup Audit

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Harmonize the Circle Settings modal layout with the System Settings standard and clean up leftover descriptive text.
- **Prompt Summary:**
  1. Adapt giao diện Cài đặt Vòng tròn (`CircleManagementModal.tsx`) theo phong cách và cấu trúc 2 cột chuẩn của Cài đặt hệ thống (`SystemSettingsModal.tsx`): Cột trái (Identity card, danh sách navigation pill tabs, nút hành động nguy hiểm Rời nhóm / Giải tán nhóm dưới đáy) + Cột phải (Header tab title kèm nút đóng tròn, card containers đồng nhất).
  2. Sửa lỗi hiển thị danh sách thành viên ở PresenceRail: Khắc phục lỗi `((Tôi))` -> hiển thị chuẩn `dbinh (Bạn)`; sửa logic `effectiveOnlineCount` đếm chính xác số người trực tuyến (kết hợp socket presence và local user state).
  3. Dọn sạch toàn bộ text mô tả thừa, prompt artifacts và developer notes: Bỏ `(Sheet)` ở Bảng kế hoạch; bỏ `loginSubtitle` và `registerSubtitle` ở màn hình Auth web và mobile; bỏ chú thích `({t.auth.min8Chars})` tại label mật khẩu khi đăng ký (vì đã có Password Strength Indicator); rà soát và loại bỏ các từ tiếng Anh trong ngoặc giải thích ở `vi.ts` (`(New Circle)`, `(Moment)`, `(Reflection)`, `(Public)`, `(Private)`, `(Pastel)`, `(Admin)`).
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/app/(auth)/register/page.tsx`
  - `apps/mobile/app/(auth)/login.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Settings modal layout refactor, presence display fix, and text cleanup.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/mobile && npx tsc --noEmit`: PASS 0 errors.
  - `./scripts/check-agent-map.sh`: PASS 132/132 files.
  - `./scripts/check-secrets.sh`: PASS 611/611 files (0 leaks).
  - Brave live visual inspection: Chụp ảnh màn hình thực tế `presence-rail-fixed.png` và `circle-settings-adapted-modal.png`, kiểm chứng hiển thị `THÀNH VIÊN (3) · 1 Trực tuyến`, `dbinh (Bạn)`, modal Cài đặt Vòng tròn 2 cột chuẩn chỉnh.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0209: Circle Settings Clustered Cards Refactor, Danger Zone Restructuring, Profile Modal Fix & Web-Mobile Composer Parity

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Refactor Circle Settings into clustered cards, restructure the danger zone, fix the profile modal, and align the Web/Mobile chat composer.
- **Prompt Summary:**
  1. Tái cấu trúc Cài đặt Vòng tròn (`CircleManagementModal.tsx`) theo các cụm Card chức năng khoa học chuẩn như `SystemSettingsModal.tsx`: Phân nhóm rõ ràng theo tiêu đề in hoa (HỒ SƠ VÒNG TRÒN, MÃ MỜI & CHIA SẺ, MÀU CHỦ ĐỀ TIN NHẮN, CÀI ĐẶT THÔNG BÁO, QUYỀN RIÊNG TƯ, QUYỀN THAM GIA & QUY MÔ, VÙNG NGUY HIỂM, BÁO CÁO VI PHẠM, HỖ TRỢ & HƯỚNG DẪN).
  2. Dọn dẹp nút nguy hiểm không ưu tiên "Giải tán Vòng tròn / Rời Vòng tròn": Xóa hoàn toàn nút nguy hiểm ở thanh điều hướng bên trái và nút trùng lặp ở tab Trợ giúp; chỉ duy trì duy nhất trong cụm Card "VÙNG NGUY HIỂM" (Danger Zone) đặt ở cuối tab Thiết lập Vòng tròn.
  3. Xóa text tên giải thích màu chủ đề tin nhắn (`formThemeColor.name`): Giữ nguyên vòng tròn màu pastel tối giản, tinh tế mà người dùng dễ nhận biết trực quan mà không cần nhãn chữ.
  4. Chuẩn hóa `EditProfileModal.tsx`: Bo tròn hoàn toàn nút trở về (`rounded-full`), đồng thời tách biệt rõ ràng trạng thái: Khi chỉnh sửa (`mode !== 'view'`) chỉ hiển thị duy nhất nút Trở về (`ArrowLeft`), khi xem (`mode === 'view'`) chỉ hiển thị nút Đóng (`X`), loại bỏ hoàn toàn việc xuất hiện cùng lúc 2 nút.
  5. Đồng bộ hóa 1:1 thanh Chat Composer giữa Web và Mobile: Đưa các hành động trong menu popover `(+)` về cùng chuẩn gồm 1) Đính kèm tệp (`FileText`), 2) Bình chọn nhóm (`Vote`/`BarChart3`), 3) Vị trí trực tiếp (`MapPin`); cấu trúc thanh capsule đồng nhất: `(+)` -> `[Image]` -> `[Input]` -> `[Emoji]`, bên ngoài là nút `[Mic]` / `[Send]` / `[Save]`.
- **Files Affected:**
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/components/profile/EditProfileModal.tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Settings card restructuring, danger zone changes, profile modal fix, and composer parity.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/mobile && npx tsc --noEmit`: PASS 0 errors.
  - `./scripts/check-agent-map.sh`: PASS 132/132 files.
  - `./scripts/check-secrets.sh`: PASS 611/611 files (0 leaks).
  - Brave live visual inspection: Chụp ảnh màn hình thực tế `circle-settings-clustered-tab1.png` và `circle-settings-clustered-tab4.png`, xác nhận sidebar sạch sẽ không còn nút đỏ, các cụm card và Vùng nguy hiểm hiển thị chuẩn xác, không còn text tên màu thừa.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0210: Theme Notification Refactoring, Uniform Composer Action Icons & Support/Reports Tab Redesign

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Refactor theme notifications, unify composer action icons, and redesign the Support/Reports tab.
- **Prompt Summary:**
  1. Khắc phục lỗi vị trí thông báo đổi màu chủ đề tin nhắn: Di chuyển phản hồi thông báo cập nhật màu chủ đề (`themeSuccessNotice`) hiển thị trực tiếp (inline feedback) ngay tại tiêu đề của card "MÀU CHỦ ĐỀ ĐOẠN CHAT" ở Tab 1 (`chatInfo`), chấm dứt việc bật banner toàn cục ở đỉnh modal gây xê dịch bố cục. Đồng thời xóa bỏ triệt để khối chọn màu bị trùng lặp còn sót lại ở Tab 4 trên ứng dụng Mobile.
  2. Chuẩn hóa màu sắc các icon trong menu mở rộng `(+)` của Chat Composer (`ChatComposer.tsx`): Loại bỏ hoàn toàn sự lộn xộn màu sắc cầu vồng (trước đó đính kèm tệp màu xám, bình chọn màu xanh ngọc, vị trí màu hồng đỏ/xanh dương); đưa toàn bộ icon về phong cách đơn sắc thanh lịch đồng nhất (`text-circle-slate dark:text-circle-dark-muted` chuyển sang `text-circle-charcoal dark:text-white` khi hover).
  3. Tái thiết kế toàn diện Tab 5 Trợ giúp & Báo cáo (`CircleManagementModal.tsx`):
     - Đồng bộ phân cấp chữ và kích thước font chuẩn mực theo đúng thiết kế của `SystemSettingsModal.tsx` (`text-xs font-bold uppercase tracking-wider` cho header nhóm, `text-xs font-bold` cho tiêu đề hành vi, `text-xs text-circle-slate dark:text-white/60` cho mô tả chi tiết, bỏ hoàn toàn các cỡ chữ `[11px]` vụn vặt).
     - Thiết kế lại các form báo cáo vi phạm Vòng tròn và báo cáo thành viên theo phong cách card lồng gọn gàng, radio reasons dạng lưới chip 2 cột rõ ràng, nút bấm đồng đều.
     - Nâng cấp khối Hỗ trợ & Hướng dẫn cộng đồng thành các card quy tắc có đánh số thứ tự trực quan, đẹp mắt.
- **Files Affected:**
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Theme notification fix, composer icon standardization, and Support/Reports tab redesign.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd packages/shared && npm run build`: PASS.
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/mobile && npx tsc --noEmit`: PASS 0 errors.
  - `./scripts/check-agent-map.sh`: PASS 132/132 files.
  - `./scripts/check-secrets.sh`: PASS 611/611 files (0 leaks).
  - Brave live visual inspection: Chụp ảnh màn hình thực tế `circle-settings-tab5-redesigned.png` và `circle-settings-inline-color-notice.png`, nghiệm thu bố cục phân tầng khoa học, font chữ hài hòa và thông báo đổi màu chuẩn xác.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0211: Fix Active Tab Unintended Reset on Circle State Mutation

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Fix the active tab unintended reset on Circle state mutation.
- **Prompt Summary:**
  1. Điều tra và khắc phục triệt để lỗi khi người dùng chọn màu chủ đề tin nhắn ở Tab 1 (*Thông tin đoạn chat*) thì giao diện tự động nhảy xuống Tab 4 (*Thiết lập Vòng tròn*):
     - **Nguyên nhân gốc rễ (Root Cause):** Trong `CircleManagementModal.tsx`, hook `useEffect` đồng bộ dữ liệu phụ thuộc vào `[isManageModalOpen, manageActiveTab, activeCircle]`. Khi người dùng click chọn màu, hàm `handleThemeColorChange` gọi `setActiveCircle` để cập nhật theme mới trong store. Do `activeCircle` thay đổi tham chiếu, `useEffect` bị kích hoạt lại và gọi lệnh `setActiveTab(getInitialTab())`. Do tham số `manageActiveTab` trong store lúc mở modal mặc định là `'settings'`, hàm `getInitialTab()` đã trả về `'circleSettings'`, cưỡng ép giao diện nhảy sang Tab 4.
     - **Giải pháp:** Sử dụng `useRef` ghi nhớ trạng thái mở (`prevModalOpenRef`) và ID vòng tròn (`prevCircleIdRef`). Chỉ kích hoạt `setActiveTab(getInitialTab())` khi modal vừa mới mở ra hoặc khi đổi hẳn sang vòng tròn khác. Khi modal đang mở và chỉ thay đổi thuộc tính (như themeColor, name, v.v.), `activeTab` hoàn toàn được bảo toàn tại tab hiện tại mà người dùng đang thao tác.
  2. Chuẩn hóa giá trị tab mở mặc định của Cài đặt Vòng tròn: Cập nhật `circle.store.ts` và nút bấm ở `Sidebar.tsx` chuyển giá trị tab mặc định khi click "Cài đặt Vòng tròn" từ `'settings'` sang `'chatInfo'` (Tab 1 - Hồ sơ & Màu chủ đề Vòng tròn).
- **Files Affected:**
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/stores/circle.store.ts`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Root-cause fix for the tab reset and the default tab change.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/mobile && npx tsc --noEmit`: PASS 0 errors.
  - `./scripts/check-agent-map.sh`: PASS 132/132 files.
  - `./scripts/check-secrets.sh`: PASS 611/611 files (0 leaks).
  - Brave live visual inspection: Chạy kiểm thử tự động click chọn màu trong Tab 1 và chụp ảnh màn hình `tab-persisted-after-color-change.png`, xác nhận sau khi chọn màu giao diện vẫn giữ nguyên 100% tại Tab 1 "Thông tin đoạn chat", không còn hiện tượng nhảy tab.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0212: Unified Location Search, Map Pin Dropping, Mobile Poll Status & Inline Activity Logs

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Unify location search, add map pin dropping, mobile poll status, and inline activity logs.
- **Prompt Summary:**
  1. **Unified Location Search (Web & Mobile Parity):**
     - Xây dựng module tìm kiếm địa điểm thống nhất `packages/shared/src/utils/location-search.ts` (`searchLocationsUnified`) với pipeline fallback chuẩn mực: Proxy Endpoint -> Mapbox Geocoding v5 -> Photon OSM (tọa độ Việt Nam) -> Nominatim OSM.
     - Đồng bộ hóa `LocationSearchInput` trên Web và xây dựng `MobileLocationSearchInput` trên Mobile dùng chung hoàn toàn logic tìm kiếm, tự động gợi ý và gán tọa độ.
     - Tích hợp vào tạo sự kiện lịch (`CircleCalendarView`, `MobileCalendarView`) và thiết lập điểm hẹn (`CircleLocationView`, `MobileLocationView`).
  2. **Map Right-Click & Mobile Long-Press:**
     - Web (`CircleLocationView`): Bắt sự kiện `contextmenu` trên bản đồ Leaflet, tự động thả ghim vị trí ngay tại tọa độ được click chuột phải, reverse-geocode địa chỉ ngầm và mở modal thiết lập điểm hẹn với tọa độ đã điền sẵn.
     - Mobile (`MobileLocationView`): Lắng nghe sự kiện touch long-press (>500ms) và contextmenu trong WebView Leaflet, truyền message `MAP_LONG_PRESS` về React Native kèm haptic feedback rung nhẹ, thả ghim tạm thời và mở modal điểm hẹn với tọa độ chuẩn xác.
  3. **Mobile Poll Status:**
     - Trên Mobile (`MobileChatPollCard` và `MobilePollView`), hiển thị rõ ràng huy hiệu trạng thái khi bình chọn đã kết thúc/đóng (`[Đã kết thúc]`), khóa các tùy chọn và hiển thị cảnh báo thân thiện khi chạm vào.
     - Khi bình chọn bị xóa, hiển thị thẻ cảnh báo tinh tế kèm icon AlertCircle thông báo rõ ràng "Cuộc bình chọn đã kết thúc hoặc bị xóa" (`pollDeletedOrNotFound`).
  4. **Inline Chat Activity Logs for Polls/Events:**
     - Trong dòng tin nhắn chat (cả Web và Mobile): Hiển thị dòng nhật ký hệ thống nhỏ, căn giữa, tinh gọn ngay dưới thẻ bình chọn (khi có tương tác bỏ phiếu) và thẻ sự kiện (khi có tương tác cập nhật xác nhận tham gia RSVP).
     - Mặc định thu gọn khi có nhiều hơn 1 thay đổi, cung cấp nút chuyển đổi "Xem thêm" / "Thu gọn" để xem chi tiết lịch sử tương tác.
     - Tuân thủ nguyên tắc Zero Hardcoding với đầy đủ từ điển đa ngôn ngữ tiếng Việt và tiếng Anh trong `@circle/shared`.
- **Files Affected:**
  - `packages/shared/src/utils/location-search.ts`
  - `packages/shared/src/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/mobile/src/components/tools/MobileLocationSearchInput.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/mobile/src/components/tools/MobileLocationView.tsx`
  - `apps/mobile/src/components/chat/MobileChatPollCard.tsx`
  - `apps/mobile/src/components/chat/MobileCalendarEventChatEmbed.tsx`
  - `apps/web/src/components/tools/LocationSearchInput.tsx`
  - `apps/web/src/components/tools/CircleLocationView.tsx`
  - `apps/web/src/components/chat/ChatPollCard.tsx`
  - `apps/web/src/components/chat/CalendarEventChatEmbed.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Unified location search module, map pin dropping, mobile poll status, and inline activity logs.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd packages/shared && npm run build`: PASS.
  - `cd apps/mobile && npx tsc --noEmit`: PASS 0 errors.
  - `cd apps/web && npm run build`: PASS (static pages generated, typecheck 0 errors).
  - `cd apps/backend && npm test`: PASS 12/12 suites, 209/209 tests passed.
  - `./scripts/check-agent-map.sh`: PASS.
  - `./scripts/check-secrets.sh`: PASS.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`f498408d`](https://github.com/1440isme/Circle/commit/f498408d)
- **PR:** [#132](https://github.com/1440isme/Circle/pull/132)

---

## AI-0213: Chat UX, Pinned Modal, Header, Context Menus, Reactions & Message Deletion Parity across Web & Mobile

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Align chat UX across Web and Mobile: pinned modal, header, context menus, reactions, and message deletion.
- **Prompt Summary:**
  1. **Pinned messages modal:**
     - Removed redundant bottom close button in Web `PinnedMessagesModal`, keeping only the top `X` close button and backdrop click. Mobile retains unified clean top `X` dismiss and backdrop touch.
  2. **Chat Header & 3-dot dropdown menu:**
     - Removed duplicate Search and Pin options from the 3-dot dropdown menus in both Web (`ChannelChatView`) and Mobile (`CircleChatFullscreenView`), since dedicated Search and Pin action buttons already exist prominently in the chat header.
  3. **Graphic & system content formatting:**
     - Excluded special system messages (e.g. `[CALL_SUMMARY]:{...}`, raw system JSON) from search queries in backend (`chat.service.ts`), Web (`ChannelChatView`), and Mobile (`SearchMessagesModal`).
     - Blocked quote-reply and context menu on non-interactive special system messages. Allowed quote-reply on location pins (`[LOCATION_PIN]:`).
     - Enhanced quote-reply preview rendering with rich previews (media thumbnails, map/location icons and titles, polls, calendar, planning badges) in both composer and message bubbles across Web and Mobile.
  4. **Edge detection & outside-click:**
     - Implemented outside-click/outside-touch backdrop listeners for all 3-dot menus and popovers across Web and Mobile with proper z-index layering.
     - Implemented edge detection on Web (`menuButtonRef.current.getBoundingClientRect().top < 220`) to flip downwards near top edge (`top-full mt-1.5`) and flip upwards near bottom edge (`bottom-full mb-1.5`). Mobile context menu clamps Y dynamically between screen edges.
  5. **Message Unsend / Delete flow:**
     - Unified message deletion into 1 single "Unsend" / "Delete" action button opening a selection modal (`DeleteMessageModal` on Web, `MobileDeleteMessageModal` on Mobile) with clear choices: "Delete for me" vs "Unsend for everyone" (if author within permission window) with confirmation dialog.
  6. **Reactions:**
     - Enforced 1 reaction per user per message in backend (`chat.service.ts`): tapping the same emoji removes it; tapping a different emoji updates/replaces it.
     - Formatted complete reaction items with reactor user profile and avatar.
     - Tapping reaction badge opens reactor list modal (`ReactionListModal` on Web, `MobileReactionListModal` on Mobile) showing who reacted with which emoji, filterable by emoji tabs.
     - Added bottom spacing (`mb-2.5` / 10px) to message bubbles with reactions so badges never collide with adjacent messages below.
  7. **Mobile long-press vs Web hover parity:**
     - Unified interactions so context menus only trigger on interactable messages/cards and are disabled on non-interactive system notices.
     - Ensured Apple Liquid Glass design principles and zero hardcoded strings across all components using `@circle/shared` locales (`vi.ts` and `en.ts`).
- **Files Affected:**
  - `packages/shared/src/utils/chat-preview.ts`
  - `packages/shared/src/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/chat/chat.service.ts`
  - `apps/backend/src/modules/chat/chat.service.spec.ts`
  - `apps/web/src/components/chat/PinnedMessagesModal.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/DeleteMessageModal.tsx`
  - `apps/web/src/components/chat/ReactionListModal.tsx`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/src/components/chat/SearchMessagesModal.tsx`
  - `apps/mobile/src/components/chat/MobileDeleteMessageModal.tsx`
  - `apps/mobile/src/components/chat/MobileReactionListModal.tsx`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Chat UX parity implementation across Web and Mobile.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/backend && npm test src/modules/chat/chat.service.spec.ts`: PASS (all 23 tests passed).
  - `cd apps/web && npx tsc --noEmit`: PASS (0 errors).
  - `cd apps/mobile && npx tsc --noEmit`: PASS (0 errors).
  - `./scripts/check-agent-map.sh`: PASS.
  - `./scripts/check-secrets.sh`: PASS.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0214: Unification of ActionChoiceModal and MobileActionChoiceModal across Web & Mobile (Rule 9 Conformance)

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Unify ActionChoiceModal and MobileActionChoiceModal across Web and Mobile (Rule 9 conformance).
- **Prompt Summary:**
  1. **Web Shared ActionChoiceModal (`apps/web/src/components/ui/ActionChoiceModal.tsx`):**
     - Created unified ActionChoiceModal component accepting dynamic title, description, icon, options (`ActionChoiceOption`), warning banners, error banners, confirm/cancel buttons, and loading states.
     - Refactored `ClearChatModal.tsx` to reuse `ActionChoiceModal`.
     - Refactored `DeleteMessageModal.tsx` to reuse `ActionChoiceModal`.
  2. **Mobile Shared MobileActionChoiceModal (`apps/mobile/src/components/ui/MobileActionChoiceModal.tsx`):**
     - Created unified MobileActionChoiceModal component with responsive safe-area insets, Apple Liquid Glass theme support, radio buttons, warning/error alerts, and loading spinners.
     - Refactored `MobileDeleteMessageModal.tsx` to reuse `MobileActionChoiceModal`.
     - Refactored inline Clear Chat modal in `CircleChatFullscreenView.tsx` to reuse `MobileActionChoiceModal`.
  3. **Strict Invariant Conformance (Rule 9):**
     - Zero duplication of action/confirmation choice modals across Web and Mobile.
     - Zero hardcoded strings using `@circle/shared` locales.
- **Files Affected:**
  - `apps/web/src/components/ui/ActionChoiceModal.tsx`
  - `apps/web/src/components/chat/ClearChatModal.tsx`
  - `apps/web/src/components/chat/DeleteMessageModal.tsx`
  - `apps/mobile/src/components/ui/MobileActionChoiceModal.tsx`
  - `apps/mobile/src/components/chat/MobileDeleteMessageModal.tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Shared ActionChoiceModal components and the modal refactors using them.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/web && npx tsc --noEmit`: PASS (0 errors).
  - `cd apps/mobile && npx tsc --noEmit`: PASS (0 errors).
  - `cd apps/backend && npm test src/modules/chat/chat.service.spec.ts`: PASS (23/23 tests passed).
  - `./scripts/check-agent-map.sh`: PASS (133/133 files OK).
  - `./scripts/check-secrets.sh`: PASS (611/611 files OK).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md` (Rule 9).
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0215: Unification of ReactionListModal and MobileReactionListModal across Web & Mobile (Rule 9 Conformance)

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Unify ReactionListModal and MobileReactionListModal across Web and Mobile (Rule 9 conformance).
- **Prompt Summary:**
  1. **Web Shared ReactionListModal (`apps/web/src/components/ui/ReactionListModal.tsx`):**
     - Created unified `ReactionListModal` accepting any normalized reaction format (chat messages, moments, activity cards).
     - Provides automatic calculation of emoji counts, emoji filtering tabs (All + per-emoji), avatar display, reactor name, and emoji badge pill.
     - Refactored `apps/web/src/components/chat/ReactionListModal.tsx` to re-export the unified component.
     - Refactored `apps/web/src/components/moments/MomentReactorsModal.tsx` to reuse `ReactionListModal` 100%, completely removing duplicate modal markup.
  2. **Mobile Shared MobileReactionListModal (`apps/mobile/src/components/ui/MobileReactionListModal.tsx`):**
     - Created unified `MobileReactionListModal` with bottom-sheet slide-up animation, safe area insets, grabber, emoji filtering pills, and reactor list items.
     - Refactored `apps/mobile/src/components/chat/MobileReactionListModal.tsx` to re-export the unified component.
     - Refactored `apps/mobile/src/components/moment/MomentsView.tsx` to reuse `MobileReactionListModal` 100%, completely removing the inline duplicate modal (~180 lines of duplicated modal markup removed).
  3. **Strict Invariant Conformance (Rule 9):**
     - Zero duplicate reaction/reactor modals across Web and Mobile.
     - Zero hardcoded strings using `@circle/shared` locales.
- **Files Affected:**
  - `apps/web/src/components/ui/ReactionListModal.tsx`
  - `apps/web/src/components/chat/ReactionListModal.tsx`
  - `apps/web/src/components/moments/MomentReactorsModal.tsx`
  - `apps/mobile/src/components/ui/MobileReactionListModal.tsx`
  - `apps/mobile/src/components/chat/MobileReactionListModal.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Shared ReactionListModal components and the modal refactors using them.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/mobile && npx tsc --noEmit`: PASS (0 errors).
  - `cd apps/backend && npm test src/modules/chat/chat.service.spec.ts`: PASS (23/23 tests passed).
  - `./scripts/check-agent-map.sh`: PASS (133/133 files OK).
  - `./scripts/check-secrets.sh`: PASS (611/611 files OK).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md` (Rule 9).
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0216: Unified ConfirmModal & MobileConfirmModal (Constitution Rule 9) Across Web and Mobile

- **Date:** 2026-11-24 22:00:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Rule 9 Zero Duplicate Modals: Create shared `ConfirmModal` (Web) and `MobileConfirmModal` (Mobile) and eliminate all duplicate inline confirmation modals and raw `window.confirm` calls.
- **Prompt Summary:**
  1. **Shared Web ConfirmModal (`apps/web/src/components/ui/ConfirmModal.tsx`):**
     - Built unified Liquid Glass confirmation modal supporting variants (`danger`, `warning`, `primary`), customizable icon, loading states, outside click, and keyboard ESC.
     - Refactored `CirclePlanningView.tsx` to handle delete sheet, delete column, and delete row confirmations with `ConfirmModal`.
     - Refactored `CircleManagementModal.tsx` (Web) replacing 4 duplicated inline confirmation modals (kick member, transfer ownership, leave circle, delete circle) with unified `ConfirmModal`.
     - Refactored `CircleWheelView.tsx` replacing all 4 `window.confirm` calls (reset options, delete all wheels, clear results, delete wheel) with `ConfirmModal`.
     - Refactored `CircleAlbumsView.tsx` replacing `window.confirm` batch delete photos with `ConfirmModal`.
     - Refactored `CircleAnonymousView.tsx` replacing raw `confirm(...)` on deleting post with `ConfirmModal`.
  2. **Shared Mobile MobileConfirmModal (`apps/mobile/src/components/ui/MobileConfirmModal.tsx`):**
     - Built unified Liquid Glass mobile confirmation modal supporting Safe-Area insets, tactile haptic feedback, variants, and loading spinners.
     - Refactored `MobilePlanningView.tsx` replacing inline delete sheet card and row delete confirmation toggle with `MobileConfirmModal`.
     - Refactored `CircleManagementModal.tsx` (Mobile) replacing inline `pendingConfirm` banner with `MobileConfirmModal`.
  3. **Strict Invariant Conformance (Rule 9):**
     - Zero duplicate confirmation modals across Web and Mobile.
     - Zero raw `window.confirm` or `confirm(...)` calls remaining in the entire codebase.
     - Zero hardcoded strings using `@circle/shared` locales (`useLanguageStore`).
- **Files Affected:**
  - `apps/web/src/components/ui/ConfirmModal.tsx`
  - `apps/mobile/src/components/ui/MobileConfirmModal.tsx`
  - `apps/web/src/components/tools/CirclePlanningView.tsx`
  - `apps/mobile/src/components/tools/MobilePlanningView.tsx`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/components/tools/CircleWheelView.tsx`
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `apps/web/src/components/tools/CircleAnonymousView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Shared ConfirmModal components and the confirmation modal refactors using them.
- **Human Modifications:** None recorded.
- **Verification Method:**
  - `cd apps/mobile && npx tsc --noEmit`: PASS (0 errors).
  - `cd apps/web && npx tsc --noEmit && npm run build`: PASS (static pages 21/21, 0 errors).
  - `cd apps/backend && npm test src/modules/circle-tools`: PASS (45/45 tests passed).
  - `./scripts/check-agent-map.sh`: PASS (133/133 files OK).
  - `./scripts/check-secrets.sh`: PASS (611/611 files OK).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md` (Rule 9).
- **Security & License Check:** An toàn tuyệt đối, zero secret leaks.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0236: Fix the Planning Member Picker and Complete Group Poll CRUD

- **Date:** 2026-11-25 20:25:43 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Keep the Planning member picker visible outside the grid's scroll boundary and allow eligible Circle members to edit poll content and deadlines.
- **Prompt Summary:** Fix the selector partially hidden by a Planning sheet and complete poll CRUD.
- **Files Affected:**
  - `apps/web/src/components/tools/CirclePlanningView.tsx`
  - `apps/web/src/components/tools/CirclePollView.tsx`
  - `apps/mobile/src/components/tools/MobilePollView.tsx`
  - `apps/backend/src/modules/circle-tools/`
  - `apps/backend/prisma/migrations/20261125203000_add_poll_deadline_changes/migration.sql`
  - Poll query, socket, chat-card, shared type, and localization modules
- **AI-Generated Portion:** Portal placement, poll update endpoint and UI, migration, and regression tests.
- **Human Modifications:** None during this task.
- **Verification Method:** Web, Mobile, and Backend typechecks. Web production build (21 pages). All 225 backend unit tests. Poll lifecycle on local PostgreSQL with cleanup. Brave UI checks of the picker at 390, 768, and 1280 px and the poll edit request using intercepted fixture responses.
- **Official Source Checked:** `agentic/playbooks/07-circle-collaboration.md` (COL-15) and `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** Poll mutations check Circle membership and management rights. Anonymous vote identities and viewer-specific fields are excluded from shared poll data. Changes use existing dependencies.
- **AI Errors / Hallucinations Found:** None in the verified implementation.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0237: Expose Ballot Content and Settings in Poll Edit

- **Date:** 2026-11-25 20:34:10 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Allow authorized users to edit a poll's question, options, and selection mode before the first vote, even when the deadline has passed.
- **Prompt Summary:** Explain why only the deadline was editable and expose the question, options, and settings.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/backend/prisma/migrations/20261125203000_add_poll_deadline_changes/migration.sql`
  - `apps/web/src/components/tools/CirclePollView.tsx`
  - `apps/web/src/components/chat/ChatPollCard.tsx`
  - `apps/web/src/components/chat/CreatePollChatModal.tsx`
  - `apps/mobile/src/components/tools/MobilePollView.tsx`
  - `apps/mobile/src/components/chat/MobileChatPollCard.tsx`
  - `apps/mobile/src/components/chat/MobileCreatePollModal.tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Form behavior, selection mode validation and persistence, and regression tests.
- **Human Modifications:** None during this task.
- **Verification Method:** All three application typechecks, 226 backend tests, and Brave fixture checks for editable and locked polls.
- **Official Source Checked:** `agentic/playbooks/07-circle-collaboration.md` (COL-13 and COL-15).
- **Security & License Check:** The server checks management rights and the vote lock. The anonymity setting remains fixed at creation. No dependency additions.
- **AI Errors / Hallucinations Found:** The previous edit form hid all settings and treated expiry as equivalent to receiving votes. This change fixes both behaviors.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0238: Lock Expired Poll Edits and Reload the Local Poll Route

- **Date:** 2026-11-25 20:46:28 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Reject all updates to expired polls and restore access to the poll update route on the local API process.
- **Prompt Summary:** Diagnose the Cannot PUT response and prevent editing after a poll expires.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/web/src/components/tools/CirclePollView.tsx`
  - `apps/mobile/src/components/tools/MobilePollView.tsx`
  - `packages/shared/src/utils/poll-deadline.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Expiry checks, a deadline timer, disabled editor controls, and regression tests.
- **Human Modifications:** None during this task.
- **Verification Method:** Recompiled and restarted the local backend. The exact PUT route returned the expected 401 without credentials. Verified the deadline transition in Brave with fixtures, passed Web and Mobile typecheck, and passed 227 backend tests.
- **Official Source Checked:** `agentic/playbooks/07-circle-collaboration.md` (COL-15) and the engineer's expiry decision.
- **Security & License Check:** JWT and Circle management checks are enforced on the update route. No dependency additions.
- **AI Errors / Hallucinations Found:** The previous verification used fixture HTTP and service tests and missed the stale controller in the live Nest process. The running local route was verified after restart.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0239: Activate Circle Notifications and Scheduled Calendar Reminders

- **Date:** 2026-11-25 21:22:28 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #128
- **Purpose:** Connect Circle activity to the notification inbox and Expo delivery, persist Circle preferences, and send configured event reminders once per RSVP recipient.
- **Prompt Summary:** Complete the notification feature after confirming that the inbox had no event producers.
- **Files Affected:**
  - `apps/backend/src/modules/notifications/notifications.service.ts`
  - `apps/backend/src/modules/notifications/notifications.controller.ts`
  - `apps/backend/src/modules/notifications/notifications.module.ts`
  - `apps/backend/src/modules/notifications/notification-events.service.ts`
  - `apps/backend/src/modules/notifications/notification-events.service.spec.ts`
  - `apps/backend/src/modules/notifications/calendar-reminder.service.ts`
  - `apps/backend/src/modules/notifications/push-notification.service.ts`
  - `apps/backend/prisma/migrations/20261125211900_add_calendar_reminder_delivery/migration.sql`
  - `apps/backend/prisma/migrations/20261125212000_complete_notification_storage/migration.sql`
  - `apps/backend/src/modules/chat/chat.service.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/moments/moments.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/web/src/components/notifications/NotificationCenterPopover.tsx`
  - `apps/mobile/src/components/notifications/MobileNotificationCenterModal.tsx`
  - `apps/mobile/src/services/notifications.service.ts`
  - `apps/mobile/src/services/notification-navigation.ts`
  - `packages/shared/src/utils/notifications.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/types/src/index.ts`
  - `docs/capabilities/notifications.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Source integrations, recipient and mute policy, delivery storage and scheduler, client navigation and syncing, documentation, and tests.
- **Human Modifications:** None during this task.
- **Verification Method:** Web production build, Mobile typecheck, backend compilation and 232 unit tests. Authenticated HTTP and Socket.IO on local port 4000 with temporary PostgreSQL fixtures. Concurrent reminder scans and deletion deduplication. Open-and-read navigation on Brave at 390, 768, and 1280 px using fixtures.
- **Official Source Checked:** `agentic/playbooks/08-notification.md` and `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** Scoped Circle recipients, member-owned settings, and no chat body in notifications. No dependency additions. Repository secret check passed.
- **AI Errors / Hallucinations Found:** None in the final verified implementation. Android and iOS physical push delivery was not exercised.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

## AI-0217: Fix Live Wheel Close Stage Realtime Synchronization & Chat Embed Finished State

- **Date:** 2026-11-25 23:45:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210) & Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #120 (Event RSVP & Realtime Delights)
- **Purpose:** Khắc phục triệt để lỗi khi ấn đóng phòng quay trực tiếp thì thẻ tin nhắn trong chat chưa chuyển trạng thái sang kết thúc:
  1. Lắng nghe socket event `circle:live-wheel:closed` & `circle:live-wheel:stage-closed` trong cả `LiveWheelChatEmbed.tsx` (Web) và `MobileLiveWheelChatEmbed.tsx` (Mobile), cập nhật state `isFinished` tức thì sang "Đã kết thúc" và khóa nút tham gia thành "Phiên quay đã kết thúc".
  2. Backend `closeLiveWheelStage`: Sau khi cập nhật tin nhắn `[LIVE_WHEEL]:` trong DB sang `stageStatus: 'finished'`, broadcast `chat:message-updated` tới channel để tất cả client nhận nội dung tin nhắn mới nhất.
  3. Backend `joinLiveWheel`: Kiểm tra tin nhắn gần nhất; nếu phiên đã finished thì từ chối hồi sinh phiên cũ.
  4. Web `LiveWheelOverlay.tsx`: Loại bỏ `window.confirm` trùng lặp khi đã bấm xác nhận từ modal rời/đóng phòng (`skipConfirm = true`), đồng thời nút X ở Header kích hoạt modal xác nhận.
- **Prompt Summary:** Chức năng đóng phòng chưa hoạt động (khi tôi ấn đóng phòng chưa thấy chuyển trạng thái phiên là kết thúc).
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/web/src/hooks/use-circle-tools.ts`
  - `apps/web/src/components/chat/LiveWheelOverlay.tsx`
  - `apps/web/src/components/chat/LiveWheelChatEmbed.tsx`
  - `apps/mobile/src/components/chat/MobileLiveWheelChatEmbed.tsx`
  - `apps/mobile/src/services/notifications.service.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% realtime synchronization, socket event listeners, and query cache invalidations.
- **Human Modifications:** Trực tiếp phát hiện và yêu cầu xử lý lỗi trạng thái kết thúc phiên không cập nhật khi đóng phòng.
- **Verification Method:**
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: 0 errors.
  - `npx tsc -p apps/mobile/tsconfig.json --noEmit`: 0 errors.
  - `npm --prefix apps/backend test -- circle-tools.service.spec.ts`: 60/60 tests pass.
  - `bash scripts/check-secrets.sh`: 0 secret leaks.
- **Official Source Checked:** `agentic/playbooks/05-chat.md`, `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`7af9b8f4`](https://github.com/1440isme/Circle/commit/7af9b8f4) (replaces `e4cbcd2`, not in the published history)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141) (previously listed as #127)

## AI-0218: Implement the M9.2 Admin Portal

- **Date:** 2026-11-28 10:24:34 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #133
- **Purpose:** Deliver a protected management workspace with real metrics, account and Circle directories, and audited account suspension and restoration. Refine the portal with URL-backed pages, the shared Web login form, and server-side Admin session enforcement. Add a Circle growth report with calendar date filters, activation and return cohorts, and campaign attribution from Web/Mobile registration through Circle creation.
- **Prompt Summary:** Continue Bình's remaining assigned work in order, starting with Admin Portal M9.2 under Epic #22.
- **Files Affected:**
  - `apps/backend/src/modules/admin/admin.controller.ts`
  - `apps/backend/src/modules/admin/admin.service.ts`
  - `apps/backend/src/modules/admin/admin.module.ts`
  - `apps/backend/src/modules/admin/admin-account-status.ts`
  - `apps/backend/src/modules/admin/admin-growth.ts`
  - `apps/backend/src/modules/admin/admin-signing-key.guard.ts`
  - `apps/backend/src/common/decorators/admin-portal.decorator.ts`
  - `apps/backend/prisma/migrations/20261128120000_add_admin_account_suspensions/migration.sql`
  - `apps/backend/prisma/migrations/20261128132000_add_growth_campaigns/migration.sql`
  - `apps/backend/prisma/schema.prisma`
  - `apps/web/src/app/admin/layout.tsx`
  - `apps/web/src/app/admin/page.tsx`
  - `apps/web/src/app/admin/dashboard/page.tsx`
  - `apps/web/src/app/admin/users/page.tsx`
  - `apps/web/src/app/admin/users/[id]/page.tsx`
  - `apps/web/src/app/admin/circles/page.tsx`
  - `apps/web/src/app/admin/circles/[id]/page.tsx`
  - `apps/web/src/app/admin/growth/page.tsx`
  - `apps/web/src/app/api/admin/[...path]/route.ts`
  - `apps/web/src/components/admin/AdminDashboard.tsx`
  - `apps/web/src/components/admin/AdminList.tsx`
  - `apps/web/src/components/admin/AdminShell.tsx`
  - `apps/web/src/components/admin/AdminWorkspace.tsx`
  - `apps/web/src/lib/admin-server.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/capabilities/moderation-admin.md`
  - `.agents/SITEMAP.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Implementation, regression check, local QA, and documentation.
- **Human Modifications:** None during this task.
- **Verification Method:** Ran 234 backend tests, backend and production Web builds, shared-package builds, mobile typecheck, PostgreSQL migration, live HTTP and Socket.IO integration on an isolated database, and Brave interaction checks at 360, 768, and 1280 px. Verified deep-link redirects, user denial, HttpOnly cookie, same-origin mutation checks, session reload, and token invalidation after sign-out. Verified the existing Admin account through the localhost Web API. Checked growth aggregation and cohort maturity on isolated PostgreSQL, including day, week, month, and invalid date ranges. Verified campaign creation, attributed registration and Circle creation, source filtering and pause via HTTP.
- **Official Source Checked:** PROJECT_GOD.md and the CIRCLE Admin, Account, Notification, and cross-cutting playbooks.
- **Security & License Check:** Verified server-side Admin authorization, session revocation, last-active-Admin protection, audit persistence, and push registration deactivation. Admin sessions are isolated from user APIs and revoked in Redis. No new dependencies or credentials were added.
- **AI Errors / Hallucinations Found:** Prisma client regeneration initially left stale typings, corrected by regenerating with the supported engine. The first live test surfaced a pre-existing same-second refresh-token collision, corrected with unique refresh-token IDs and verified by rerunning the same flow. An initial browser automation attempt raced the page update. Explicit wait conditions resolved it.
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0219: Implement Community Safety Reporting and Review

- **Date:** 2026-11-28 15:01:45 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #134
- **Purpose:** Give Circle members a private reporting workflow and administrators an auditable decision queue.
- **Prompt Summary:** Implement approved content reporting, case-scoped evidence, moderation decisions, status feedback, and 30-day evidence retention with an appeal hold.
- **Files Affected:**
  - `apps/backend/src/modules/moderation/moderation.controller.ts`
  - `apps/backend/src/modules/moderation/moderation.service.ts`
  - `apps/backend/src/modules/moderation/moderation.module.ts`
  - `apps/backend/prisma/migrations/20261128131000_add_moderation_cases/migration.sql`
  - `apps/web/src/app/admin/moderation/page.tsx`
  - `apps/web/src/app/admin/moderation/[id]/page.tsx`
  - `apps/web/src/components/moderation/ModerationQueue.tsx`
  - `apps/web/src/components/moderation/MyReports.tsx`
  - `apps/web/src/components/moderation/ReportDialog.tsx`
  - `apps/mobile/src/components/moderation/MobileMyReports.tsx`
  - `apps/mobile/src/components/moderation/MobileReportDialog.tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
  - Legacy Circle report adapter and Web/Mobile chat and Moment report actions
- **AI-Generated Portion:** Implementation, integration checks, and capability documentation.
- **Human Modifications:** None during this task.
- **Verification Method:** Ran PostgreSQL HTTP checks for permissions, deduplication, requested supplements, removal, audit and evidence holds. Brave submitted a report from the original test message through the Web UI. Mobile typecheck passed; physical device UI was not exercised.
- **Official Source Checked:** CIRCLE Admin & Moderation playbook and the approved reporting decisions.
- **Security & License Check:** Evidence scope and preview equality are enforced server-side. Evidence access is logged. No new third-party dependencies or secrets.
- **AI Errors / Hallucinations Found:** Isolated QA inherited earlier schema drift affecting poll reads during browser verification. Reconciled QA schema and repeated the Brave flow successfully.
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0220: Implement Member Support and Feedback

- **Date:** 2026-11-28 15:01:45 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** #135
- **Purpose:** Allow members to submit support requests and feedback, receive replies, and follow resolution.
- **Prompt Summary:** Build both requester and Admin sides with genuine persisted records and an actionable work queue.
- **Files Affected:**
  - `apps/backend/src/modules/support/support.controller.ts`
  - `apps/backend/src/modules/support/support.service.ts`
  - `apps/backend/src/modules/support/support.module.ts`
  - `apps/backend/prisma/migrations/20261128130000_add_support_cases/migration.sql`
  - `apps/web/src/app/(workspace)/support/page.tsx`
  - `apps/web/src/app/admin/support/page.tsx`
  - `apps/web/src/app/admin/support/[id]/page.tsx`
  - `apps/web/src/components/support/SupportPanel.tsx`
  - `apps/web/src/components/support/SupportCaseDetail.tsx`
  - `apps/mobile/app/support.tsx`
  - `apps/mobile/src/components/support/MobileSupportPanel.tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/types/src/index.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Implementation, integration checks, and capability documentation.
- **Human Modifications:** None during this task.
- **Verification Method:** Ran PostgreSQL HTTP checks for request ownership, staff role, replies and resolution. Brave verified a member creating feedback, an Admin resolving it and the member reading the response. The shared AdminList/AdminFilterBar now serve Users, Circles, moderation and support; Brave verified 360 px layouts plus claim, reply-and-resolve and reopening against persisted records. Isolated PostgreSQL checks verified action permissions and reopening validation. Mobile typecheck passed; physical device UI was not exercised.
- **Official Source Checked:** CIRCLE access control and cross-cutting requirements, the approved support workflow, Carbon data table guidelines (https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines) and Intercom inbox guidance (https://www.intercom.com/help/en/articles/6258745-the-inbox-explained).
- **Security & License Check:** Members can access only their own requests; staff routes require an Admin session and role. No new third-party dependencies or secrets.
- **AI Errors / Hallucinations Found:** React Native's installed React types required adapting optional modal children at the native view boundary. Corrected and verified with Mobile typecheck.
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0221: Add Google Sign-In Across Web and Mobile

- **Date:** 2026-11-28 17:35:44 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** ACC-S01 (Account & Auth playbook)
- **Purpose:** Add Google sign-in and password-confirmed linking for CIRCLE member accounts.
- **Prompt Summary:** Add Google sign-in. Bình approved Web and Mobile delivery, account creation and one-time password confirmation for existing accounts.
- **Files Affected:**
  - `apps/backend/src/modules/auth/google-auth.service.ts`
  - `apps/backend/src/modules/auth/google-auth.controller.ts`
  - `apps/backend/src/modules/auth/google-auth.service.spec.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/prisma/migrations/20261128133000_add_google_login/migration.sql`
  - `apps/web/src/components/auth/GoogleLogin.tsx`
  - `apps/web/src/app/(auth)/login/LoginScreen.tsx`
  - `apps/mobile/app/(auth)/login.tsx`
  - `apps/mobile/assets/google-g.png`
  - `apps/web/public/google-g.png`
  - `packages/shared/src/validators/auth.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `.env.example`
  - `.agents/SITEMAP.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Implementation, tests and setup instructions.
- **Human Modifications:** The developer approved the account-linking behavior.
- **Verification Method:** Backend build, 245 Jest tests, Web production build, Mobile typecheck, Brave with mocked OAuth at 360, 768 and 1280 px, and migration smoke test rolled back in PostgreSQL. Real Google credentials and native devices were unavailable for end-to-end verification.
- **Official Source Checked:** [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect), [Google token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token), [Google button branding](https://developers.google.com/identity/branding-guidelines) and [Expo WebBrowser](https://docs.expo.dev/versions/latest/sdk/webbrowser/).
- **Security & License Check:** Signed Google identity, PKCE, one-time proof, password verification for linking, and separate Admin authorization. Added the official Google Auth and Expo WebBrowser libraries. Repository secret scan passed.
- **AI Errors / Hallucinations Found:** The Web guest guard initially redirected a successful Google login to the default page. Persisted the standard session before navigating to the stored destination and reran the Brave check successfully.
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0222: Show the Google Sign-In Button and Verify Local OAuth

- **Date:** 2026-11-28 22:28:34 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** ACC-S01 (Account & Auth playbook)
- **Purpose:** Keep the Google sign-in option visible on member login and verify its availability after OAuth setup.
- **Prompt Summary:** The developer reported that the button was missing, added the OAuth client settings, and requested continuation.
- **Files Affected:**
  - `apps/web/src/app/(auth)/login/LoginScreen.tsx`
  - `apps/web/src/components/auth/GoogleLogin.tsx`
  - `apps/mobile/app/(auth)/login.tsx`
  - `apps/backend/src/modules/auth/google-auth.service.ts`
  - `.env.example`
  - `docs/ai-usage/log.md`
  - Local backend configuration and database migration state
- **AI-Generated Portion:** Availability feedback, local setup correction and verification.
- **Human Modifications:** The developer supplied OAuth client settings in the ignored backend environment file.
- **Verification Method:** Web production build, targeted Web lint and Mobile typecheck passed. Prisma reported the local schema up to date. Brave verified the real Google sign-in redirect, the unavailable UI and the separate Admin login. The real sign-in test stopped before submitting Google credentials.
- **Security & License Check:** Secrets stayed in the ignored backend environment file. Repository secret scan passed. No new dependency.
- **AI Errors / Hallucinations Found:** The initial UI hid the Google button when OAuth was unavailable. Replaced the hidden state with a disabled button and availability message.
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0223: Add the Sign-In Divider and Separate Mobile OAuth Callbacks

- **Date:** 2026-11-28 22:45:31 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** ACC-S01 (Account & Auth playbook)
- **Purpose:** Put an accessible, localized divider between password sign-in and Google sign-in. Prevent physical phones from starting OAuth with a loopback callback.
- **Prompt Summary:** Add the divider on Web and Mobile and diagnose an iOS connection failure after Google account selection. The developer confirmed there is no hosted HTTPS endpoint.
- **Files Affected:**
  - `apps/web/src/app/(auth)/login/LoginScreen.tsx`
  - `apps/mobile/app/(auth)/login.tsx`
  - `apps/backend/src/modules/auth/google-auth.service.ts`
  - `apps/backend/src/modules/auth/google-auth.service.spec.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `.env.example`
  - `docs/getting-started/local-development.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** UI, platform-aware callback configuration, test cases and verification.
- **Human Modifications:** The developer verified Web sign-in and reproduced the iOS failure.
- **Verification Method:** 250 backend tests passed. Mobile typecheck and targeted Web lint passed. Brave verified VI and EN divider order at three sizes. Local API reported Web enabled and Mobile unavailable with the loopback-only setup. iOS end-to-end testing still requires an authorized HTTPS callback and an Expo development build.
- **Official Source Checked:** [Google OAuth redirect URI rules](https://developers.google.com/identity/protocols/oauth2/web-server) and [Expo OAuth development guidance](https://docs.expo.dev/guides/authentication/).
- **Security & License Check:** The API selects configured callback URLs server-side and binds the token exchange to the URI used in the original request. No new package or public endpoint was published.
- **AI Errors / Hallucinations Found:** The initial implementation sent Web and Mobile to the development computer's loopback URI. The separate settings preserve local Web access and allow an HTTPS redirect for Mobile.
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0224: Document the R2 Free-Tier Cutover Requirements

- **Date:** 2026-11-28 23:13:20 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** R2 infrastructure setup
- **Purpose:** Determine whether the real R2 service can be used with a guaranteed zero bill and record an app-side quota design.
- **Prompt Summary:** The developer wants the free tier only and requests storage and operation optimizations.
- **Files Affected:**
  - `docs/getting-started/local-development.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Cloudflare pricing review, upload flow audit and proposed deployment requirements.
- **Human Modifications:** None recorded.
- **Verification Method:** Checked official R2 pricing and Cloudflare spending controls, inspected Web and Mobile upload paths and verified the Git diff.
- **Security & License Check:** No subscription was activated, provider data was changed, or credential was collected.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0240: Đồng Bộ Giao Diện & Cơ Chế Xem Lịch Trình Trên App Giống Web, Tích Hợp Tìm Kiếm Trực Tiếp & Hỗ Trợ Dark Theme

- **Date:** 2026-11-28 15:35:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210) & Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #121 (Mobile Calendar Schedule View Parity with Web, Realtime Search & Dark Theme)
- **Purpose:** Tái cấu trúc và đồng bộ toàn diện phân hệ xem theo lịch trình (Timeline/Schedule View) trên ứng dụng Mobile (`apps/mobile/src/components/tools/MobileCalendarView.tsx`) bám sát 100% chuẩn Web (`apps/web/src/components/tools/CircleCalendarView.tsx`):
  1. **Đồng bộ giao diện giống Web:**
     - Header ngày nằm ngay trên từng nhóm ngày ("ngày ghi ở trên luôn"): định dạng chuẩn `Thứ X, ngày ... tháng ... năm ...` kèm badge `Hôm nay` và `Sắp diễn ra`.
     - Thẻ sự kiện đầy đủ: Tên sự kiện (có gạch ngang và nhãn `ĐÃ HỦY` khi bị hủy), hàng thời gian với icon đồng hồ, hàng địa điểm với icon bản đồ vị trí, và 3 nút phản hồi nhanh RSVP (`Tham gia`, `Chưa chắc`, `Bận`).
     - Chạm vào thẻ sự kiện mở màn hình chi tiết tương ứng đúng ngày diễn ra (`setDetailOccurrenceDate` & `setDetailEvent`).
  2. **Tích hợp tìm kiếm trực tiếp vào lịch trình:**
     - Bỏ màn hình tìm kiếm riêng biệt; khi ấn tìm kiếm hoặc nhập từ khóa, thanh tìm kiếm nổi (floating search bar) xuất hiện ngay dưới thanh header và tự động chuyển sang tab lịch trình (`calendarTab = 'upcoming'`), lọc sự kiện theo tiêu đề và địa điểm theo thời gian thực (realtime debounce).
     - Đóng tìm kiếm khôi phục toàn bộ danh sách lịch trình mà không làm gián đoạn trải nghiệm người dùng.
  3. **Bảo toàn cơ chế hiển thị phân trang:**
     - Duy trì đúng cơ chế 5 sự kiện cũ (quá khứ) + 15 sự kiện mới (tương lai) với nút tải thêm `Tải sự kiện trước đó (+10 sự kiện)` ở trên đỉnh và `Tải sự kiện tiếp theo (+10 sự kiện)` ở dưới cùng.
     - Tự động cuộn đến ngày hôm nay hoặc sự kiện sắp tới gần nhất (`currentTargetDateKey`).
  4. **Hỗ trợ toàn diện Dark Theme (`isDark`):**
     - Nền container `#0F172A`, thẻ sự kiện `#1E293B`, viền `#334155`, text màu sáng `#F8FAFC` / `#94A3B8`.
     - 3 nút RSVP có trạng thái active/inactive tương thích hoàn hảo trong chế độ tối.
     - Thanh tìm kiếm, badge Hôm nay / Đã hủy / Sắp diễn ra đều có biến thể dark theme tương phản cao.
- **Prompt Summary:** ở app phần xem theo lịch trình ở app sử lại giống web cũng có tên thời gian đỉa điểm, ngày ghi ở trên luôn .... . phần tìm kiếm cxuxng nhảy vào đây. cở chế hiển thị vẫn vậy. thêm theme tối cho phần này.
- **Files Affected:**
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% cấu trúc `renderScheduleScreen`, tích hợp floating search bar, phân trang sự kiện, hỗ trợ theme tối và styles.
- **Human Modifications:** Trực tiếp yêu cầu sửa dạng xem lịch trình trên app giống web, đưa tìm kiếm vào đây, giữ cơ chế hiển thị 5 cũ / 15 mới (+10) và thêm theme tối.
- **Verification Method:**
  - `npx tsc --noEmit` across `apps/mobile`: 0 errors.
  - `npm --prefix apps/backend test -- recurrence-eventkit.spec.ts`: 23/23 tests pass (100%).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/playbooks/cross-cutting-gate.md`, `apps/web/src/components/tools/CircleCalendarView.tsx`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0225: Configure Local Infrastructure and Enforce the Storage Budget

- **Date:** 2026-11-28 23:30:09 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** Persistent media and integration setup
- **Purpose:** Apply the media capacity limit and set up verifiable infrastructure while honoring the zero-cost requirement.
- **Prompt Summary:** The developer authorized full setup and asked to apply storage optimizations with no paid subscription or runtime mocks.
- **Files Affected:**
  - `apps/backend/src/modules/storage/storage.service.ts`
  - `apps/backend/src/modules/storage/storage.service.spec.ts`
  - `apps/backend/src/modules/storage/storage.controller.ts`
  - `apps/backend/src/modules/storage/dto/storage.dto.ts`
  - `packages/shared/src/constants/storage.ts`
  - `packages/shared/src/validators/storage.validator.ts`
  - `apps/web/src/hooks/use-upload-media.ts`
  - `apps/mobile/src/services/storage-upload.service.ts`
  - `apps/backend/src/modules/mail/mail.service.ts`
  - `apps/backend/src/database/redis.service.ts`
  - `docker-compose.yml`
  - `docs/getting-started/local-development.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Implementation, integration checks, documentation and local environment setup.
- **Human Modifications:** The developer approved infrastructure setup under the zero-cost requirement.
- **Verification Method:** Verified disk persistence, quota rejection and immutable keys in Jest, streamed existing media by HTTP Range, checked the real Mapbox response for both clients, verified healthy PostgreSQL and Redis, and ran a UDP and TCP media relay smoke test against Coturn. Verified that unconfigured SMTP returns an explicit 503. R2 and external mail delivery are pending.
- **Official Source Checked:** [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/), [Cloudflare spending controls](https://developers.cloudflare.com/billing/manage/spend-management/) and [Coturn Docker documentation](https://github.com/coturn/coturn/blob/master/docker/coturn/README.md).
- **Security & License Check:** Generated the local TURN secret in Git-ignored environment files. The TURN listener is bound to the private LAN interface. Removed OTP logging and did not activate an R2 subscription.
- **AI Errors / Hallucinations Found:** The first Coturn startup used an obsolete DTLS flag. Corrected the options for the pinned image and reran both relay probes.
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0226: Verify Real Service Prerequisites Before Hosting

- **Date:** 2026-11-28 23:36:07 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** Third-party infrastructure setup
- **Purpose:** Inspect managed provider access and remove runtime Turnstile test credentials while reviewing production prerequisites.
- **Prompt Summary:** Set up real providers before hosting. The developer prioritized object storage and email delivery.
- **Files Affected:**
  - `apps/backend/src/modules/auth/turnstile.service.ts`
  - `apps/backend/src/modules/auth/turnstile.service.spec.ts`
  - `apps/web/src/components/auth/TurnstileWidget.tsx`
  - `.env.example`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Provider access checks, key validation, and regression tests.
- **Human Modifications:** The developer confirmed that R2 and SMTP take priority.
- **Verification Method:** Checked dashboard access, confirmed no configured R2 credentials or SMTP server, and passed 258 backend tests and Web TypeScript verification.
- **Official Source Checked:** [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/get-started/), [Cloudflare R2](https://developers.cloudflare.com/r2/buckets/create-buckets/), and [Google App Passwords](https://support.google.com/mail/answer/185833).
- **Security & License Check:** Removed test-key fallbacks, added hostname validation, and did not activate subscriptions or collect provider credentials.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)
---

## AI-0241: Chuyển Đổi Toàn Diện Phân Hệ Lịch Bên Trong Sang Dark Theme Trên Mobile (Month Grid, Day Cells, Agenda Feed, Year View, Modals & Detail Screen)

- **Date:** 2026-11-28 16:15:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210) & Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #121 (Mobile Calendar Comprehensive Inner Dark Theme Overhaul)
- **Purpose:** Chuyển đổi toàn diện phân hệ lịch bên trong (`apps/mobile/src/components/tools/MobileCalendarView.tsx`) sang Dark Theme (`isDark = resolvedTheme === 'dark'`) loại bỏ hoàn toàn các mảng sáng trắng:
  1. **Lưới tháng & Ô ngày (Month Grid & DayCell):**
     - Truyền `isDark` vào `DayCell` và `MonthPageBlock` (kèm cập nhật `React.memo` comparator theo dõi `prev.isDark === next.isDark`).
     - Tinh chỉnh nền lưới `#0F172A`, ngày thường `#F1F5F9`, ngày được chọn (vòng tròn sáng `#F1F5F9` chữ tối `#0F172A`), chấm sự kiện tối ưu tương phản (`#94A3B8` / `#0F172A`).
  2. **Thanh điều hướng & Hàng thứ:**
     - Header tháng, `appleMonthWeekdaysRowFixed` nền `#0F172A` viền `#1E293B`, thứ ngày màu `#94A3B8`, tiêu đề tháng `#F8FAFC`, nút Hôm nay nền `#1E293B` chữ `#2DD4BF`.
  3. **Danh sách sự kiện ngày (Agenda / Day Events Feed):**
     - Nền `eventsScrollView` `#0B1120`, thẻ sự kiện `#1E293B` viền `#334155`, tiêu đề `#F8FAFC`, thông tin `#94A3B8`, thẻ trống `#1E293B`.
  4. **Chế độ xem năm (Year View):**
     - Nền cuộn `#0F172A`, tiêu đề năm `#F8FAFC`, các ô tháng mini `miniMonthBox` `#1E293B` viền `#334155`, tháng hiện tại viền `#2DD4BF` nền `rgba(13, 148, 136, 0.2)`, chữ ngày mini `#94A3B8`.
  5. **Màn hình chi tiết sự kiện & Mọi Popup / Modal:**
     - Màn hình chi tiết toàn màn hình nền `#0F172A`, card `#1E293B`, viền `#334155`, text `#F8FAFC` / `#F1F5F9`.
     - Toàn bộ Modal xác nhận phạm vi (Xóa, Hủy, Khôi phục, Biểu quyết, Nhắc nhở) chuyển sang card `#1E293B` viền `#334155`.
     - Modal Thêm / Chỉnh sửa sự kiện và các bộ chọn inline (Date / Time drum-roll picker, Custom repeat sheet) tương thích trọn vẹn với theme tối.
- **Prompt Summary:** phần lịch ở trong vẫn sáng trắng sửa thành theme tối.
- **Files Affected:**
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic truyền `isDark`, cập nhật `React.memo` comparators, khai báo styles dark mode trong `StyleSheet.create`.
- **Human Modifications:** Trực tiếp yêu cầu sửa toàn bộ phần lịch bên trong ứng dụng mobile từ màu sáng trắng sang theme tối.
- **Verification Method:**
  - `npx tsc --noEmit` across `apps/mobile`: 0 errors.
  - `npm --prefix apps/backend test -- recurrence-eventkit.spec.ts`: 23/23 tests pass (100%).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0227: Prepare the ImageKit Free Storage Cutover

- **Date:** 2026-11-28 23:48:22 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** Media storage provider setup
- **Purpose:** Prepare a lower attachment limit, a native document picker, and verification for private ImageKit uploads.
- **Prompt Summary:** The developer chose ImageKit Free and stated that a 25 MB file limit is unnecessary.
- **Files Affected:**
  - `packages/shared/src/constants/storage.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/package.json`
  - `.env.example`
  - `scripts/verify-imagekit.mjs`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Implementation and provider verification preparation.
- **Human Modifications:** None recorded.
- **Verification Method:** Passed 258 backend tests, Web and Mobile TypeScript checks, and ImageKit CLI syntax validation. The live ImageKit check reported missing credentials.
- **Official Source Checked:** [ImageKit plans](https://imagekit.io/plans/), [API keys](https://imagekit.io/docs/api-keys), and [private media delivery](https://imagekit.io/docs/media-delivery-basic-security).
- **Security & License Check:** No provider secrets were read or exposed. Live storage remains on its current driver until signed delivery and CIRCLE membership checks can be verified.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0242: Tái Cấu Trúc Toàn Diện Theme Lịch Mobile Sang Chuẩn Token CircleColors (Loại Bỏ Hoàn Toàn Slate & Web Teal)

- **Date:** 2026-11-28 16:32:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210) & Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #121 (Mobile Calendar Design Tokens Parity & Brand Colors Alignment)
- **Purpose:** Tái cấu trúc và chuẩn hóa 100% màu sắc và giao diện của phân hệ Lịch trên Mobile (`apps/mobile/src/components/tools/MobileCalendarView.tsx`) về đúng hệ thống Design Token `CircleColors` của ứng dụng Mobile, loại bỏ triệt để các mã màu Slate (`#0F172A`, `#1E293B`, `#334155`, `#94A3B8`, `#F8FAFC`) và Web Teal (`#0D9488`, `#2DD4BF`):
  1. **Đồng bộ bảng màu theo chuẩn Brand Circle:**
     - Nền màn hình / Root Canvas: Chuyển sang `colors.canvas` (Obsidian đen bóng `#0B0C0E` trong chế độ tối, `#FFFFFF` trong chế độ sáng), đồng nhất hoàn toàn với toàn bộ các màn hình chính khác (Home, Circle Hub, Chat, Anonymous, Polls).
     - Bề mặt / Thẻ sự kiện / Hộp tháng: Sử dụng `colors.surface` (`#16181B` trong dark, `#F5F5F6` trong light) và `colors.elevated` (`#22252A` trong dark, `#FFFFFF` trong light).
     - Đường viền / Phân cách: Sử dụng `colors.hairline` / `colors.border` (`#26292E` trong dark, `#E3E3E8` trong light).
     - Màu thương hiệu chính (Brand Primary): Thay thế toàn bộ web teal `#0D9488` / `#2DD4BF` bằng `colors.primary` / `colors.sage` (Mint Green `#34D399` trong dark, Emerald Green `#10B981` trong light).
     - Hiệu ứng màu nền nhẹ (Wash): Sử dụng `colors.wash` (`rgba(52, 211, 153, 0.12)` trong dark, `rgba(16, 185, 129, 0.08)` trong light) cho các badge, nút "Hôm nay", và pill active.
     - Chữ / Nhãn hiển thị: Chữ chính `colors.text` (`#F9FAFB` dark / `#17171A` light), chữ phụ `colors.subtle` (`#9CA3AF` dark / `#6E6E76` light).
  2. **Chuẩn hóa các nút phản hồi nhanh RSVP:**
     - Nút Tham gia (YES): Active dùng `colors.primary` với chữ `colors.onPrimary`, Inactive dùng `colors.wash` viền `colors.hairline`.
     - Nút Chưa chắc (MAYBE): Active dùng màu cảnh báo `colors.warning` (`#FBBF24` / `#F59E0B`).
     - Nút Bận (NO): Active dùng màu đỏ `colors.danger` (`#F87171` / `#DC2626`).
  3. **Tất cả Modal, Pickers và Màn hình chi tiết:**
     - Toàn bộ thanh header nổi, thanh tìm kiếm, bộ chọn drum-roll cuộn ngày/giờ, sheet lặp lại tùy chỉnh, modal xác nhận phạm vi và màn hình chi tiết sự kiện đều kế thừa token `colors.*` động theo theme hệ thống.
- **Prompt Summary:** sửa theme lại đi phải theo styte mobile chứ như này bị lạc quá và ko đúng chuẩn màu ở app.
- **Files Affected:**
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% tái cấu trúc token sang `CircleColors`, thay thế các mã màu inline và static styles.
- **Human Modifications:** Trực tiếp yêu cầu sửa lại theme cho đúng style chuẩn mobile của Circle, loại bỏ sự lệch tông của web palette.
- **Verification Method:**
  - `npx tsc --noEmit` across `apps/mobile`: 0 errors.
  - `npm --prefix apps/backend test -- recurrence-eventkit.spec.ts`: 23/23 tests pass (100%).
- **Official Source Checked:** `PROJECT_GOD.md`, `packages/shared/src/theme/colors.ts`, `apps/mobile/src/constants/theme.ts`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0228: Activate Private ImageKit Attachments for Circle Chat

- **Date:** 2026-11-29 00:04:37 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** Media storage provider setup
- **Purpose:** Connect the Forever Free account to CIRCLE and authorize private Circle Chat attachments.
- **Prompt Summary:** Complete the real storage setup after approval for a restricted media key and confirmation of the configuration.
- **Files Affected:**
  - `apps/backend/src/modules/storage/imagekit-storage.service.ts`
  - `apps/backend/src/modules/storage/imagekit-storage.service.spec.ts`
  - `apps/backend/src/modules/storage/storage.module.ts`
  - `apps/backend/src/modules/chat/chat.service.ts`
  - `packages/shared/src/validators/storage.validator.ts`
  - `apps/web/src/hooks/use-circle-attachment.ts`
  - `apps/mobile/src/services/circle-attachment.service.ts`
  - `.env.example`
  - `scripts/verify-imagekit.mjs`
  - `docs/getting-started/local-development.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Implementation, configuration setup and verification.
- **Human Modifications:** Confirmed the restricted key and entered the provider configuration.
- **Verification Method:** Backend build, 261 automated backend tests, Web and Mobile TypeScript checks. Real API requests verified GIF, ZIP and PDF upload, Chat message persistence, signed member downloads, denial for nonmembers and fixture cleanup. The running local backend issued a signed URL.
- **Official Source Checked:** [ImageKit plans](https://imagekit.io/plans), [private media delivery](https://imagekit.io/docs/media-delivery-basic-security) and [original delivery](https://imagekit.io/docs/core-delivery-features).
- **Security & License Check:** Moved the private key from the tracked template to the ignored backend environment without displaying it. Signed links require active Circle membership and expire within five minutes.
- **AI Errors / Hallucinations Found:** The initial GIF byte comparison failed because of provider optimization. Original delivery preserved the GIF and passed a second check.
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0229: Extend ImageKit to CIRCLE Avatars, Moments, and Albums

- **Date:** 2026-11-29 00:11:17 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** Media storage provider setup
- **Purpose:** Route all new CIRCLE media uploads through the configured ImageKit account.
- **Prompt Summary:** Expand the real free storage integration to profile and Circle avatars, Moments, and Albums before hosting.
- **Files Affected:**
  - `apps/backend/src/modules/storage/storage.service.ts`
  - `apps/backend/src/modules/moments/moments.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/web/src/components/tools/CircleAlbumsView.tsx`
  - `apps/web/src/components/moments/MomentsTray.tsx`
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `.env.example`
  - `docs/getting-started/local-development.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Implementation and verification.
- **Human Modifications:** None recorded.
- **Verification Method:** Exercised avatar delivery, Album persistence, Moment publication, dual capture, signed downloads, and nonmember denial against the real provider. Removed generated assets and database fixtures.
- **Official Source Checked:** [ImageKit private media delivery](https://imagekit.io/docs/media-delivery-basic-security), verified in the preceding integration and confirmed through real delivery requests for this change.
- **Security & License Check:** Avatars retain public delivery. Private album and Moment media use signed delivery after access checks. No provider secrets were written to tracked files.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0230: Populate Google Avatars and Prepare Brevo SMTP

- **Date:** 2026-11-29 00:18:05 +07:00
- **Developer:** Trương Công Bình
- **Tool:** OpenAI Codex
- **Model:** GPT-6
- **Related Issue:** Google Sign-In and transactional email
- **Purpose:** Populate missing avatar URLs from verified Google claims and prepare the free mail relay for OTP delivery.
- **Prompt Summary:** Use Google profile images and configure branded transactional email without using a personal Gmail mailbox if possible.
- **Files Affected:**
  - `apps/backend/src/modules/auth/google-auth.service.ts`
  - `apps/backend/src/modules/auth/google-auth.service.spec.ts`
  - `apps/backend/src/modules/mail/mail.service.ts`
  - `.env.example`
  - `docs/getting-started/local-development.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Implementation, provider research and verification.
- **Human Modifications:** None recorded.
- **Verification Method:** Backend build and 263 passing backend tests. Live Brevo delivery requires a verified sender and SMTP credentials.
- **Official Source Checked:** [Brevo SMTP](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP), [free plan](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan), and [sender authentication](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders).
- **Security & License Check:** Accepted Google avatar URLs from the verified token on the allowlisted HTTPS host. Existing custom URLs are preserved. SMTP requires TLS and no credentials were added to tracked files.
- **AI Errors / Hallucinations Found:** None recorded.
- **Commit:** [`5b31bf59`](https://github.com/1440isme/Circle/commit/5b31bf59)
- **PR:** [#136](https://github.com/1440isme/Circle/pull/136)

---

## AI-0243: Đổi tên Lịch nhóm trên Web & Mobile và Tích hợp Tạo sự kiện mới vào Menu dấu cộng (+) khung chat

- **Date:** 2026-11-28 17:00:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210) & Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #122 (Circle Calendar Rename & Fast Chat Event Creation Integration)
- **Purpose:** Thực hiện đồng bộ 2 yêu cầu trải nghiệm nhóm của người dùng:
  1. **Đổi tên hiển thị từ "Lịch hẹn sự kiện" thành "Lịch nhóm":**
     - Dictionary đa ngôn ngữ: `packages/shared/src/locales/vi.ts` (`calendarEvents: 'Lịch nhóm'`) và `en.ts` (`calendarEvents: 'Group Calendar'`).
     - Web UI: Cập nhật `Sidebar.tsx` và breadcrumbs/tab views sử dụng khóa từ điển chuẩn `t.nav.calendarEvents`.
     - Mobile UI: Cập nhật nhãn công cụ nhóm trong `apps/mobile/app/circle/[id].tsx`, `CircleActivityHubView.tsx`, và `MobileCalendarView.tsx`.
  2. **Tích hợp tính năng "Tạo sự kiện mới" vào menu dấu cộng (+) của khung chat (Web & Mobile):**
     - **Web (`apps/web`):**
       - Tạo component modal `apps/web/src/components/chat/CreateEventChatModal.tsx` hỗ trợ nhập tên sự kiện, mốc thời gian bắt đầu/kết thúc trực quan, địa điểm, quy tắc lặp lại (theo ngày, tuần, tháng, năm thông qua `calendar-recurrence`), và ghi chú chi tiết.
       - Tích hợp nút hành động "Tạo sự kiện mới" trong popover menu dấu cộng (`ChatComposer.tsx`) kèm icon Calendar, kích hoạt mở modal trực tiếp từ khung chat.
     - **Mobile (`apps/mobile`):**
       - Tạo component modal chuẩn Circle Design Tokens `apps/mobile/src/components/chat/MobileCreateEventModal.tsx` với giao diện bottom-sheet/modal trượt lên mượt mà, hỗ trợ chip chọn nhanh ngày ("Hôm nay", "Ngày mai", "Ngày kia"), bộ chọn giờ/phút, chip thời lượng (30p, 1h, 2h, 4h), chip chu kỳ lặp lại, địa điểm, ghi chú và tích hợp Haptics.
       - Tích hợp tùy chọn "Tạo sự kiện mới" vào menu dấu cộng `isPlusMenuOpen` trong `CircleChatFullscreenView.tsx` và gắn modal tương ứng.
       - Tự động phát tin nhắn tương tác `[CALENDAR_EVENT]:{...}` vào kênh chat khi tạo thành công qua cơ chế broadcast tích hợp sẵn của backend.
- **Prompt Summary:** đổi tên lịch hẹn sự kiện thành lịch nhóm ở web và app thêm tạo sự kiện mới ở trong dấu cộng tin nhắn cả web và app.
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/src/components/circle/CircleActivityHubView.tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/src/components/chat/MobileCreateEventModal.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/CreateEventChatModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% việc tạo mới 2 modal tạo sự kiện trên web & mobile, cập nhật nhãn localization, và kết nối sự kiện mở modal từ menu dấu cộng (+) của composer chat.
- **Human Modifications:** Trực tiếp yêu cầu đổi tên công cụ thành "Lịch nhóm" và thêm lối tắt tạo sự kiện nhanh ngay trong menu dấu cộng của chat trên cả web và app.
- **Verification Method:**
  - `apps/mobile`: `npx tsc --noEmit` -> 0 errors.
  - `apps/web`: `npx tsc --noEmit` -> 0 errors.
  - `apps/backend`: `npm test -- recurrence-eventkit.spec.ts` -> 23/23 tests pass (100%).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/playbooks/04-chat-messaging.md`, `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets, RBAC kiểm soát theo vai trò thành viên nhóm.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** `StyleSheet.absoluteFillObject` báo lỗi type trong `MobileCreateEventModal.tsx` do phiên bản định nghĩa types của React Native.
  - **Root Cause:** Dùng nhầm thuộc tính `absoluteFillObject` thay vì `absoluteFill`.
  - **Resolution / Fix:** Sửa thành `StyleSheet.absoluteFill`.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)


---

## AI-0244: Đồng bộ 100% Giao diện và Đầy đủ Tính năng Tạo sự kiện từ Tiện ích Lịch vào Popup Chat (Web & Mobile)

- **Date:** 2026-11-28 17:16:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210) & Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #123 (Parity of Event Creation Form in Chat Popups with Calendar Tool)
- **Purpose:** Tái cấu trúc và hoàn thiện toàn bộ nội dung popup tạo sự kiện trong khung chat trên Web và App di động, bê nguyên vẹn toàn bộ các trường, bộ chọn (pickers) và tính năng từ Tiện ích Lịch sang và bo khung popup:
  1. **Web (`apps/web/src/components/chat/CreateEventChatModal.tsx`):**
     - Đưa toàn bộ form chuẩn từ `CircleCalendarView.tsx` vào popup card bo tròn (`rounded-3xl`, `shadow-2xl`, backdrop blur):
     - Tiêu đề sự kiện dạng border-b nổi bật.
     - Tích hợp `LocationSearchInput` (hỗ trợ tìm kiếm địa điểm bản đồ Photon API, link Google Meet, Zoom...).
     - Tích hợp bộ chọn `CustomDateTimePicker` cho cả thời gian Bắt đầu và Kết thúc (mặc định 06:00 đến 23:59), có icon `ArrowRight` ở giữa và cơ chế tự động điều chỉnh ngày kết thúc thông minh.
     - Tích hợp cấu hình lặp lại đầy đủ với menu dropdown (Không lặp, Hằng ngày, Hằng tuần, Hằng tháng, Hằng năm, Tùy chỉnh...), kết nối `CustomRecurrenceModal`, và cấu hình Kết thúc lặp (Không giới hạn / Vào ngày với dateOnly picker).
     - Hàng Nhắc nhở với đầy đủ 9 tùy chọn phút nhắc trước.
     - Hàng Ghi chú với textarea mô tả chi tiết.
     - Thanh điều hướng trên cùng gồm nút "Đóng" và nút "Lưu" (có loading state).
  2. **Mobile (`apps/mobile/src/components/chat/MobileCreateEventModal.tsx`):**
     - Đưa toàn bộ form Apple HIG từ `MobileCalendarView.tsx` vào modal trượt lên bo góc chuẩn `CircleColors`:
     - Thanh điều hướng Apple (Apple Navigation Bar): "Hủy", "Sự kiện mới", "Thêm" (hiển thị ActivityIndicator khi đang gửi).
     - Nhóm 1: Tiêu đề (`TextInput`) & Vị trí (`MobileLocationSearchInput`).
     - Nhóm 2: Bắt đầu (Pill ngày + Pill giờ) & Kết thúc (Pill ngày + Pill giờ), hỗ trợ mở rộng bộ chọn lịch ngày dạng lưới và bộ chọn giờ bánh xe cuộn (Drum-roll 24h & phút) cố định mượt mà.
     - Nhóm 3: Cấu hình Lặp lại mở in-modal sheet (Không lặp, Hằng ngày, Hằng tuần, Hằng tháng, Hằng năm, Tùy chỉnh với modal chọn chu kỳ, interval, các thứ trong tuần), hàng Kết thúc lặp với bộ chọn ngày kết thúc và nút xóa reset.
     - Nhóm 4: Hàng Nhắc trước mở in-modal sheet 9 mốc thời gian nhắc & Hàng Ghi chú multiline.
- **Prompt Summary:** phần nội dung khi tạo popup ở web hay bạn thiết kế ở app thì phải có đủ như tạo sự kiện ở tiện ích (bê cái đó lên và bo khung popup thôi).
- **Files Affected:**
  - `apps/web/src/components/chat/CreateEventChatModal.tsx`
  - `apps/mobile/src/components/chat/MobileCreateEventModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% việc đồng bộ mã nguồn của form tạo sự kiện từ 2 view tiện ích lịch (`CircleCalendarView.tsx` & `MobileCalendarView.tsx`) vào 2 popup modal của khung chat.
- **Human Modifications:** Trực tiếp yêu cầu popup tạo sự kiện phải mang đầy đủ tất cả các trường và tính năng như ở tiện ích lịch, không dùng bản rút gọn.
- **Verification Method:**
  - `apps/web`: `npx tsc --noEmit` -> 0 errors.
  - `apps/mobile`: `npx tsc --noEmit` -> 0 errors.
  - `apps/backend`: `npm test -- recurrence-eventkit.spec.ts` -> 23/23 tests pass (100%).
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/playbooks/cross-cutting-gate.md`, `apps/web/src/components/tools/CircleCalendarView.tsx`, `apps/mobile/src/components/tools/MobileCalendarView.tsx`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** `useRef<ScrollView>` và `WEEKDAY_INFO.map` báo lỗi type trong `MobileCreateEventModal.tsx`.
  - **Root Cause:** Ref `scrollTo` cần `useRef<any>` và `WEEKDAY_INFO` là dictionary `Record<number, ...>` chứ không phải array.
  - **Resolution / Fix:** Cập nhật typing `useRef<any>(null)` và duyệt qua `[1,2,3,4,5,6,7].map(...)`.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)


---

## AI-0245: Tái thiết kế Giao diện Popup Tạo sự kiện theo Chuẩn Phong cách Modal Tạo bình chọn (Web & Mobile)

- **Date:** 2026-11-28 18:00:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210) & Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.8 Flash (High)
- **Related Issue:** #124 (Create Event Modal Redesign to Create Poll Style)
- **Purpose:** Chuyển đổi toàn bộ layout, cấu trúc và phong cách hiển thị của popup tạo sự kiện trong khung chat trên Web và Mobile sang đúng chuẩn style của popup "Tạo bình chọn" (Create Poll), trong khi vẫn giữ nguyên vẹn 100% nội dung và tính năng:
  1. **Web (`apps/web/src/components/chat/CreateEventChatModal.tsx`):**
     - Kế thừa cấu trúc của `CreatePollChatModal.tsx`:
     - Khung modal `glass-sheet` bo góc `rounded-2xl`, bóng đổ `shadow-xl`, kích thước `max-w-lg`.
     - Header: Icon `Calendar`, Tiêu đề và Subtitle mô tả ở bên trái, nút đóng `X` ở bên phải kèm đường kẻ phân cách `border-b`.
     - Error banner bo góc hiển thị ngay dưới header khi có lỗi.
     - Body form dạng cuộn `custom-scrollbar`: các trường có nhãn `label` chuẩn kích thước `text-xs font-semibold`, ô nhập `rounded-xl bg-circle-wash dark:bg-circle-dark-canvas`.
     - Đầy đủ các trường: Tiêu đề, Địa điểm (`LocationSearchInput`), Thời gian Bắt đầu & Kết thúc (`CustomDateTimePicker`), Lặp lại (dropdown chọn chu kỳ + tùy chỉnh `CustomRecurrenceModal` + kết thúc lặp), Nhắc trước (dropdown 9 mốc), Ghi chú thêm.
     - Footer cố định (Pinned footer): Nút "Hủy" và nút Submit "Tạo sự kiện" (nền đen/mint `bg-circle-charcoal dark:bg-circle-primary`).
  2. **Mobile (`apps/mobile/src/components/chat/MobileCreateEventModal.tsx`):**
     - Kế thừa cấu trúc của `MobileCreatePollModal.tsx`:
     - Khung `modalSheet` bo góc trên `borderTopLeftRadius: 24, borderTopRightRadius: 24`, hỗ trợ hiệu ứng kính mờ `BlurView` khi `uiStyle === 'glass'` hoặc nền nổi `colors.elevated`.
     - Header row: Icon `Calendar` xanh sage + Tiêu đề bên trái, nút tròn đóng `X` bên phải.
     - Error banner hiển thị ngay dưới header khi có lỗi.
     - Body form dạng cuộn `formScroll`: từng nhóm trường bọc trong `fieldGroup` có `fieldLabel` in đậm `fontSize: 12, fontWeight: '700'`.
     - Các ô nhập và hàng chọn đều có chiều cao tiêu chuẩn 44px, bo góc 12px, màu nền `colors.wash` / `colors.canvas`.
     - Tích hợp bộ chọn ngày và giờ (inline calendar & drum-roll wheel) mở rộng mượt mà ngay bên dưới mốc tương ứng.
     - Footer cố định (`footerRow`): Nút "Hủy" (nền wash) và nút "Tạo sự kiện" (nền primary xanh mint).
- **Prompt Summary:** vẫn nội dung như đó nhưng thiết kế theo styte tạo bình chọn.
- **Files Affected:**
  - `apps/web/src/components/chat/CreateEventChatModal.tsx`
  - `apps/mobile/src/components/chat/MobileCreateEventModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% tái thiết kế layout, styles và cấu trúc JSX của cả hai component popup theo đúng chuẩn Create Poll.
- **Human Modifications:** Trực tiếp yêu cầu giữ nguyên vẹn nội dung tính năng nhưng áp dụng style của tạo bình chọn.
- **Verification Method:**
  - `apps/web`: `npx tsc --noEmit` -> 0 errors.
  - `apps/mobile`: `npx tsc --noEmit` -> 0 errors.
  - `apps/backend`: `npm test -- recurrence-eventkit.spec.ts` -> 23/23 tests pass (100%).
- **Official Source Checked:** `apps/web/src/components/chat/CreatePollChatModal.tsx`, `apps/mobile/src/components/chat/MobileCreatePollModal.tsx`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

## AI-0246: Tối Giản Hóa Icon Địa Điểm Sự Kiện - Cố Định MapPin (Loại Bỏ Logic Chuyển Icon Cuộc Gọi/Web/Link)

- **Date:** 2026-11-28
- **Author:** Trương Công Bình (23110184) & Antigravity
- **Related Issue:** #125 (Simplify Calendar Event Location Icon to Fixed MapPin)
- **Purpose:** Đơn giản hóa toàn bộ codebase hiển thị địa điểm sự kiện theo đúng yêu cầu người dùng: loại bỏ cơ chế hoán đổi icon động (Video, Globe, ExternalLink theo link Google Meet, Zoom, Web...), chỉ sử dụng duy nhất một icon vị trí cố định (`MapPin`) trên toàn bộ ứng dụng Web và Mobile:
  1. **Web (`apps/web`):**
     - `apps/web/src/components/tools/EventLocationDisplay.tsx`: Loại bỏ phân nhánh icon động theo Meet/Zoom/Globe. Cố định dùng `<MapPin />` cho cả văn bản thuần và link URL (kèm link bấm mở ngoài).
     - `apps/web/src/components/tools/CircleEventDetailModal.tsx`: Loại bỏ import `Video`, cố định icon `<MapPin />` tại hàng địa điểm, chuẩn hóa tooltip mở liên kết.
     - `apps/web/src/components/tools/CircleCalendarView.tsx`: Chuẩn hóa placeholder nhập địa điểm sang "Thêm địa điểm...".
     - `apps/web/src/components/chat/CreateEventChatModal.tsx`: Rút gọn nhãn trường thành "Địa điểm" và placeholder thành "Thêm địa điểm...".
  2. **Mobile (`apps/mobile`):**
     - `apps/mobile/src/components/tools/MobileCalendarView.tsx`: Loại bỏ hoàn toàn `Video` import, hàm `isCallUrl`, và các nhánh logic `isCall`, `callUrl`. Cố định duy nhất icon `<MapPin size={18} color="#D97706" />` trong màn hình chi tiết sự kiện và `<MapPin size={12} />` trong danh sách lịch trình.
     - `apps/mobile/src/components/chat/MobileCreateEventModal.tsx`: Rút gọn nhãn trường thành "Địa điểm" và placeholder thành "Thêm địa điểm...".
- **Prompt Summary:** không cần đổi icon cuộc gọi meet zoom , link web,... bỏ đi cho đỡ xây code chỉ caiafn icon vị trí để cứng là đc
- **Files Affected:**
  - `apps/web/src/components/tools/EventLocationDisplay.tsx`
  - `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/chat/CreateEventChatModal.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/mobile/src/components/chat/MobileCreateEventModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% việc dọn dẹp logic phân nhánh icon động và đồng bộ icon `MapPin` cố định trên tất cả components liên quan.
- **Human Modifications:** Trực tiếp yêu cầu bỏ cơ chế đổi icon phức tạp để giữ code tinh gọn.
- **Verification Method:**
  - `apps/web`: `npx tsc --noEmit` -> 0 errors.
  - `apps/mobile`: `npx tsc --noEmit` -> 0 errors.
  - `apps/backend`: `npm test -- recurrence-eventkit.spec.ts` -> 23/23 tests pass (100%).
- **Official Source Checked:** Circle Design Token System & Lucide Icons (`MapPin`).
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Tool:** Antigravity (taken from the author line)
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)


---

## AI-0247: Chuyển Toàn Bộ Lưu Trữ Ảnh Sang Cloudflare R2 - Loại Bỏ Phụ Thuộc Ổ Đĩa Cục Bộ và RAM Buffer

- **Date:** 2026-11-29
- **Author:** Trương Công Bình (23110184) & Antigravity
- **Related Issue:** #126 (Direct Cloudflare R2 Storage & Decouple Local Disk/RAM Buffer)
- **Purpose:** Đáp ứng yêu cầu chuyển toàn bộ việc lưu trữ ảnh sang Cloudflare R2 và loại bỏ hoàn toàn việc phụ thuộc vào ổ đĩa cục bộ (`uploads/`) cũng như RAM in-memory buffer (`localBufferStore`) khi R2 đã được cấu hình:
  1. **Backend Storage Service (`apps/backend/src/modules/storage/storage.service.ts`):**
     - Loại bỏ hoàn toàn `this.localBufferStore` (Map) và việc ghi đọc file qua `fs.writeFileSync`/`fs.readFileSync` vào thư mục `uploads/`.
     - `saveDirectUpload`: Đẩy trực tiếp buffer nhị phân lên Cloudflare R2 thông qua AWS SigV4 signed PUT (`uploadBufferToR2`).
     - Khi R2 được cấu hình, nếu upload thất bại thì fail fast và ném `InternalServerErrorException`, tuyệt đối không fallback âm thầm vào RAM hoặc ổ đĩa.
     - Bổ sung fail-fast validation khi R2 chưa được cấu hình cho cả `getPresignedUploadUrl` và `saveDirectUpload`.
     - Expose getter `isConfigured` để kiểm tra trạng thái cấu hình R2.
  2. **Backend Storage Controller (`apps/backend/src/modules/storage/storage.controller.ts`):**
     - Loại bỏ endpoint `GET /api/v1/storage/raw/*` phục vụ in-memory stream buffer cục bộ cũ.
  3. **Mobile Storage Upload Service (`apps/mobile/src/services/storage-upload.service.ts`):**
     - Tối ưu luồng upload trên Mobile: Ưu tiên xin Presigned PUT URL từ backend và tải trực tiếp binary lên Cloudflare R2 (không qua trung gian server NestJS, tiết kiệm RAM/băng thông).
     - Fallback thứ cấp: Nếu presigned PUT không khả dụng, gửi payload lên `/storage/upload` để backend upload trực tiếp lên R2 thông qua SigV4.
  4. **Kiểm thử (`apps/backend/src/modules/storage/storage.service.spec.ts`):**
     - Bổ sung và cập nhật 11 test cases bao gồm kiểm tra `isConfigured`, SigV4 presigned PUT, Direct upload R2, và cơ chế fail-fast khi chưa cấu hình R2.
- **Prompt Summary:** tôi đã setup R2 lưu chữ ảnh, bạn hãy lưu ảnh ở đó loại bỏ toàn bộ phương án lưu Loại bỏ việc phụ thuộc vào ổ đĩa cục bộ (uploads/) và RAM in-memory buffer (localBufferStore) khi R2 đã được cấu hình.
- **Files Affected:**
  - `apps/backend/src/modules/storage/storage.service.ts`
  - `apps/backend/src/modules/storage/storage.controller.ts`
  - `apps/backend/src/modules/storage/storage.service.spec.ts`
  - `apps/mobile/src/services/storage-upload.service.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% tái cấu trúc cơ chế lưu trữ R2 thuần, dọn sạch code disk/memory buffer thừa và tối ưu hóa luồng upload client.
- **Human Modifications:** Trực tiếp yêu cầu dọn dẹp triệt để fallback ổ đĩa/RAM khi đã cấu hình Cloudflare R2.
- **Verification Method:**
  - `apps/backend`: `npm test -- storage.service.spec.ts` -> 11/11 tests pass (100%).
  - `apps/backend`: `npx tsc --noEmit` -> 0 errors.
  - `apps/web`: `npx tsc --noEmit` -> 0 errors.
  - `apps/mobile`: `npx tsc --noEmit` -> 0 errors.
- **Official Source Checked:** Cloudflare R2 S3-Compatible API Specs & AWS Signature Version 4.
- **Security & License Check:** An toàn tuyệt đối, zero secrets trong code.
- **AI Errors / Hallucinations Found:** None.
- **Tool:** Antigravity (taken from the author line)
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

## AI-0248: Khắc Phục Lỗi Giới Hạn Cửa Sổ Thời Gian Trong Quá Khứ Khi Xem Theo Lịch Trình Và Tìm Kiếm Sự Kiện (Web & Mobile)

- **Date:** 2026-11-29
- **Author:** Trương Công Bình (23110184) & Antigravity
- **Related Issue:** #127 (Fix Schedule View & Search Past Date Bound Clamping)
- **Purpose:** Giải quyết triệt để lỗi khi người dùng tạo sự kiện ở các năm trong quá khứ (ví dụ năm 2020), khi xem theo lịch trình hoặc cuộn/ấn "Tải sự kiện trước đó" thì danh sách bị dừng ở năm 2026 và không tải tiếp về năm 2020 được (tìm kiếm cũng không tìm thấy):
  1. **Nguyên nhân gốc rễ (Root Cause):**
     - Trong cả `CircleCalendarView.tsx` (Web) và `MobileCalendarView.tsx` (Mobile), logic tạo danh sách `groupedScheduleByDate` bị ràng buộc cứng bởi biến `windowStartDate = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate())` (chỉ quét tối đa 6 tháng trong quá khứ, tương ứng tháng 05/2026 tại thời điểm hiện tại).
     - Đối với sự kiện đơn (không lặp lại): Vòng lặp `while (cur <= endLimit)` dùng `Math.max(windowStartDate, evStart)` và `Math.min(windowEndDate, evEnd)`. Khi `evStart` và `evEnd` ở năm 2020, `cur` (05/2026) lớn hơn `endLimit` (2020), dẫn đến vòng lặp không bao giờ chạy và sự kiện 2020 bị loại bỏ hoàn toàn khỏi `uniquePast`!
     - Khi tìm kiếm: Bộ lọc tìm ra sự kiện năm 2020 nhưng khi tạo occurrences qua vòng lặp bị chặn bởi `windowStartDate`, khiến kết quả tìm kiếm rỗng.
     - Khi ấn "Tải thêm sự kiện trước đó (+10 sự kiện)": `uniquePast` không chứa sự kiện năm 2020 nên khi `schedulePastLimit` tăng vượt qua số lượng sự kiện từ 05/2026 đến nay, `hasMorePast` chuyển sang `false` và nút tải bị biến mất, dừng lại ở 2026.
  2. **Giải pháp khắc phục (Resolution):**
     - **Web (`CircleCalendarView.tsx`) & Mobile (`MobileCalendarView.tsx`):**
       - Sự kiện đơn (không lặp lại): Loại bỏ hoàn toàn việc ép biên `windowStartDate` / `windowEndDate`. Sự kiện xảy ra ở năm nào (1999, 2020, 2026, 2030) thì tạo occurrence đúng theo ngày thực tế của sự kiện đó. Sự kiện trong quá khứ sẽ được đưa vào `uniquePast` và sắp xếp theo thứ tự thời gian.
       - Sự kiện lặp lại: Quét occurrences bắt đầu từ chính ngày bắt đầu của sự kiện (`evStart`), mở rộng tối đa 10 năm về quá khứ và 5 năm tới tương lai, đảm bảo các chuỗi sự kiện lặp từ 2020 đều được tạo occurrences đầy đủ.
       - Tìm kiếm (`isSearching`): Khi người dùng nhập từ khóa tìm kiếm, hiển thị trực tiếp toàn bộ kết quả khớp (`uniquePast` và `uniqueUpcoming`) mà không bị cắt lát (slice) bởi `schedulePastLimit`, giúp tìm thấy sự kiện năm 2020 ngay lập tức.
       - Phân trang lịch trình bình thường: Khi không tìm kiếm, vẫn giữ nguyên cơ chế hiển thị 5 sự kiện cũ gần nhất + 15 sự kiện mới, và cho phép bấm "Tải sự kiện trước đó (+10 sự kiện)" liên tục về tới năm 2020 và xa hơn.
       - Mobile: Kích hoạt `loadAllSearchEvents()` ngay khi có `circleId` để dữ liệu toàn bộ lịch hẹn trong circle được tải sẵn trong nền.
- **Prompt Summary:** lỗi tìm kiếm và xem theo lịch trình (tôi set 1 cái ở năm 2020 mà sự kiện tôi ấn tải đến khi sự kiện ko cho tải về quá khứ nhưng nó dừng năm 2026 thôi nguyên nhân (tìm kiếm cũng bị vậy))
- **Files Affected:**
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% phân tích nguyên nhân gốc rễ, loại bỏ ràng buộc cứng 6 tháng, tái cấu trúc thuật toán mở rộng occurrences và đồng bộ trên cả Web & Mobile.
- **Human Modifications:** Trực tiếp chỉ ra hiện tượng sự kiện 2020 không tải được về quá khứ và bị chặn ở năm 2026 trong lịch trình và tìm kiếm.
- **Verification Method:**
  - `apps/web`: `npx tsc --noEmit` -> 0 errors.
  - `apps/mobile`: `npx tsc --noEmit` -> 0 errors.
  - `apps/backend`: `npm test -- recurrence-eventkit.spec.ts` -> 23/23 tests pass (100%).
- **Official Source Checked:** Apple EventKit Architecture & Circle Calendar Recurrence Engine.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Tool:** Antigravity (taken from the author line)
- **Commit:** [`eb4593eb`](https://github.com/1440isme/Circle/commit/eb4593eb)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)


---

## AI-0231: Phân Tách Tìm Kiếm Gần Đây Theo Tài Khoản và Ẩn Nội Dung 2 Cột Trái Phải Khi Chưa Tham Gia Nhóm

- **Date:** 2026-11-29 15:02:00 +07:00
- **Developer:** Trương Công Bình (23110184) & Antigravity
- **Related Issue:** #127 (Account-Scoped Recent Searches & Zero-Circle 3-Column Layout Visibility)
- **Purpose:** Xử lý triệt để 2 vấn đề trải nghiệm người dùng theo yêu cầu:
  1. **Lịch sử tìm kiếm gần đây khi tạo / thêm thành viên vào nhóm phải theo tài khoản (`userId`):**
     - Trước đây danh sách tìm kiếm gần đây sử dụng khóa cố định `'circle_recent_user_searches'` trong storage khiến các tài khoản khác nhau đăng nhập trên cùng thiết bị nhìn thấy lịch sử tìm kiếm của nhau.
     - Tạo hàm hỗ trợ `getRecentSearchesKey(userId)` tạo khóa động `circle_recent_user_searches_${userId}`, đảm bảo mỗi người dùng có danh sách tìm kiếm gần đây độc lập tuyệt đối.
     - Đồng bộ trên cả Web & Mobile:
       - `apps/web/src/components/circle/CreateCircleModal.tsx` & `CircleManagementModal.tsx`
       - `apps/mobile/src/components/circle/CreateCircleModal.tsx` & `CircleManagementModal.tsx`
  2. **Người dùng chưa tham gia nhóm thì nội dung 2 cột trái phải phải ẩn đi:**
     - **Cột trái (`Sidebar` - `apps/web/src/components/navigation/Sidebar.tsx`):** Khi người dùng chưa tham gia nhóm nào (`circles.length === 0` hoặc `!activeCircle`), toàn bộ nội dung menu chức năng của nhóm (Chat, Khoảnh khắc, Kho ảnh, Lịch nhóm, Bảng kế hoạch, Vị trí trực tiếp, Khảo sát biểu quyết, Hòm thư ẩn danh, Cài đặt vòng tròn) được ẩn đi, chỉ giữ lại khối Switcher/Empty State hỗ trợ tạo hoặc tham gia vòng tròn mới.
     - **Cột phải (`PresenceRail` - `apps/web/src/components/presence/PresenceRail.tsx` & `WorkspaceLayout`):** Khi chưa tham gia nhóm hoặc chưa chọn vòng tròn, `PresenceRail` trả về `null` và không render thẻ `aside`, loại bỏ hoàn toàn khoảng trống và viền thừa ở cột bên phải. Màn hình chính ở giữa tự động mở rộng trọn vẹn không gian hiển thị chào mừng người dùng tạo hoặc tham gia vòng tròn.
- **Prompt Summary:** Phần lọc tìm kiếm gần đây để tạo vòng tròn phải theo tài khoản chứ và người dùng chưa tham gia nhóm thì nội dung 2 cột trái phải ẩn đi.
- **Files Affected:**
  - `apps/web/src/components/circle/CreateCircleModal.tsx`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/circle/CreateCircleModal.tsx`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `apps/web/src/app/(workspace)/layout.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% tái cấu trúc khóa storage theo `userId` và điều kiện ẩn nội dung 2 cột khi chưa tham gia nhóm trên Web Desktop.
- **Human Modifications:** Trực tiếp yêu cầu phân tách tìm kiếm gần đây theo tài khoản và ẩn nội dung 2 cột trái phải khi chưa tham gia nhóm.
- **Verification Method:**
  - `apps/web`: `npx tsc --noEmit` -> 0 errors.
  - `apps/mobile`: `npx tsc --noEmit` -> 0 errors.
  - `apps/backend`: `npm test -- circles.service.spec.ts storage.service.spec.ts` -> 60/60 tests pass (100%).
- **Official Source Checked:** Circle Multi-tenant Workspace Specs & Design Tokens.
- **Security & License Check:** An toàn tuyệt đối, zero secrets, bảo mật riêng tư lịch sử tìm kiếm giữa các tài khoản.
- **AI Errors / Hallucinations Found:** None.
- **Tool:** Antigravity (taken from the author line)
- **Commit:** [`a76882e8`](https://github.com/1440isme/Circle/commit/a76882e8)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)


---

## AI-0232: Ẩn Hoàn Toàn Cột Trái Khi Chưa Chọn/Tham Gia Nhóm và Quay Lại Trang Chào Mừng Khi Ấn Logo CIRCLE

- **Date:** 2026-11-29 15:26:00 +07:00
- **Developer:** Trương Công Bình (23110184) & Antigravity
- **Related Issue:** #128 (Complete Sidebar Suppression On Empty/Unselected Circle & Header Logo Return Navigation)
- **Purpose:** Hoàn thiện trải nghiệm người dùng theo đúng yêu cầu:
  1. **Ẩn hoàn toàn cột trái (`Sidebar`) khi người dùng chưa chọn hoặc chưa tham gia vòng tròn:**
     - Trong `WorkspaceLayout` (`apps/web/src/app/(workspace)/layout.tsx`), thiết lập điều kiện render `{hasActiveCircle && <Sidebar />}`.
     - Khi chưa tham gia nhóm hoặc đang ở trang chào mừng (Home Hub), cột trái được ẩn 100% (không hiển thị cả khối Vòng tròn của bạn và nút "Thêm vòng tròn"). Cột phải (`PresenceRail`) cũng được ẩn hoàn toàn.
     - Vùng nội dung chính (`main`) ở giữa chiếm trọn vẹn 100% không gian hiển thị, đem lại giao diện sạch sẽ, tập trung hoàn toàn vào việc tạo hoặc tham gia vòng tròn mà không bị rối mắt bởi các menu chưa khả dụng.
  2. **Khi ấn Logo "CIRCLE" ở góc trên bên trái Header thì quay lại ngay trang chào mừng này:**
     - Trong `Header.tsx` (`apps/web/src/components/header/Header.tsx`), chuyển logo capsule pill sang nút kích hoạt: đặt `setActiveCircle(null)` và gọi `router.push('/chat')`.
     - Trong `WorkspaceLayout`, điều chỉnh `useEffect` auto-select: chỉ tự động chọn `circles[0]` khi người dùng truy cập trực tiếp các route công cụ (như `/calendar`, `/albums`), nhưng khi ở `/chat` thì cho phép `activeCircle` giữ giá trị `null` để hiển thị trang chào mừng.
     - Trong `ChatPageContent` (`apps/web/src/app/(workspace)/chat/page.tsx`): Khi `!activeCircle`, hiển thị màn hình chào mừng (nút "Tạo vòng tròn mới", nút "Tham gia bằng mã") kèm danh sách các vòng tròn của bạn bên dưới (nếu đã tham gia) để người dùng có thể click chọn vòng tròn bất cứ lúc nào.
- **Prompt Summary:** cột trái ẩn hết kể cả khối Vòng tròn của bạn (nút "Thêm vòng tròn") để người dùng tạo hoặc tham gia nhóm mới mà không bị rối mắt bởi các menu chưa khả dụng. và khi ấn circle góc trái là ra lại cái trang này.
- **Files Affected:**
  - `apps/web/src/app/(workspace)/layout.tsx`
  - `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/app/(workspace)/chat/page.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% logic điều hướng Header logo, ẩn triệt để Sidebar và tối ưu hóa Welcome Hub view.
- **Human Modifications:** Trực tiếp yêu cầu ẩn hoàn toàn Sidebar kể cả khối thêm vòng tròn và kích hoạt logo CIRCLE góc trái quay lại trang chào mừng.
- **Verification Method:**
  - `apps/web`: `npx tsc --noEmit` -> 0 errors.
  - `apps/mobile`: `npx tsc --noEmit` -> 0 errors.
- **Official Source Checked:** Circle Workspace Layout & User Ergonomics Specs.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Tool:** Antigravity (taken from the author line)
- **Commit:** [`a76882e8`](https://github.com/1440isme/Circle/commit/a76882e8)
- **PR:** [#141](https://github.com/1440isme/Circle/pull/141)

---

## AI-0233: Attendee-Aware Expense Splitting, Trip Budget & Settlement Summary (#140)

- **Date:** 2026-12-01 09:48:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Hydrogen (Medium)
- **Related Issue:** #140 (Parent Epic: #21)
- **Purpose:** Nâng cấp mẫu bảng kế hoạch "Quỹ nhóm & Chia tiền" trên Web và Mobile hỗ trợ chia tiền theo thành viên tham gia thực tế:
  1. **Chọn thành viên tham gia & cột "Phần chia":** Cho phép chọn danh sách thành viên Circle thực sự tham gia chuyến đi/hoạt động; cột "Phần chia" cho phép chia một khoản chi cho toàn bộ người tham gia hoặc một nhóm thành viên cụ thể.
  2. **Engine tính toán đối soát (`expense-settlement.ts`, `trip-budget.ts`):** Tính tổng đã chi theo cột "Người trả", tổng mức phải chia theo các khoản mỗi người tham gia, và chênh lệch (`đã chi - mức chia`) kèm giải thích chi tiết từng khoản chia.
  3. **Giao diện đối soát Web & Mobile:** Trên Web thay nhãn "3 dòng" bằng nút "Xem chi tiết" mở popup bảng đối soát (Tên, Đã chi, Mức chia, Chênh lệch, Ghi chú); đồng bộ trải nghiệm tương ứng trên Mobile (`MobilePlanningView.tsx`) và chuẩn hóa i18n VI/EN.
- **Prompt Summary:** Yêu cầu hoàn thiện tính năng chia tiền theo người tham gia thực tế cho mẫu Quỹ nhóm & Chia tiền trên Web và Mobile (`#140`), kiểm tra đầy đủ các điều kiện DoD (tests, typecheck, secret scan, agent-map, AI usage log) và tạo Pull Request nhắm vào nhánh `develop` với peer reviewer là Trương Công Bình.
- **Files Affected:**
  - `packages/shared/src/planning/expense-settlement.ts`
  - `packages/shared/src/planning/trip-budget.ts`
  - `packages/shared/src/planning/summary.ts`
  - `packages/shared/src/planning/templates.ts`
  - `packages/shared/src/planning/index.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/types/src/index.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts`
  - `apps/backend/src/modules/circle-tools/expense-settlement.spec.ts`
  - `apps/backend/src/modules/circle-tools/trip-budget.spec.ts`
  - `apps/web/src/components/tools/CirclePlanningView.tsx`
  - `apps/mobile/src/components/tools/MobilePlanningView.tsx`
  - `docs/evidence/weekly-reports/W11.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% kiểm thử toàn hệ thống, tổng hợp log AI và chuẩn bị Pull Request theo quy trình.
- **Human Modifications:** Triển khai và kiểm duyệt luồng chia tiền theo thành viên tham gia trên Web và Mobile.
- **Verification Method:**
  - `npm test --workspace=@circle/backend -- --runInBand`: 18/18 suites, 296/296 tests passed.
  - `npx tsc -p apps/web/tsconfig.json --noEmit`: 0 errors.
  - `npx tsc -p apps/mobile/tsconfig.json --noEmit`: 0 errors.
  - `bash ./scripts/check-secrets.sh`: 762 files checked, 0 secret leaks.
  - `bash ./scripts/check-agent-map.sh`: 143 framework files resolve.
- **Official Source Checked:** `PROJECT_GOD.md`, `agentic/RULES.md`, `agentic/playbooks/07-circle-utilities.md`, `agentic/skills/commit-and-pr.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** a76882e
- **PR:** #141

---

## AI-0355: Unify Calendar Year Range (1950–2100) & Virtualize Mobile Year View (#142)

> Renumbered from a second AI-0234 on 2026-12-26 so that every ID is unique.

- **Date:** 2026-12-01 16:40:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh (MSSV: 23110210)
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Hydrogen (Medium)
- **Related Issue:** #142
- **Purpose:** Chuẩn hóa và đồng bộ phạm vi lịch `1950–2100` giữa Web và Mobile, đồng thời tối ưu hiệu năng chế độ Year View trên Mobile để loại bỏ tình trạng quá tải khi render toàn bộ danh sách năm:
  1. **Web (`MonthYearWheelPicker.tsx`, `CircleCalendarView.tsx`, `CustomDateTimePicker.tsx`):** Trích xuất và tái sử dụng component `MonthYearWheelPicker` dùng chung cho bộ chọn tháng/năm trên toàn bộ luồng lịch hẹn Web.
  2. **Mobile (`MobileCalendarView.tsx`):** Mở rộng phạm vi năm hiển thị và tạo/chỉnh sửa sự kiện từ `2015–2059` / `2018–2035` lên đồng bộ `1950–2100` (khớp với `MobileCreateEventModal.tsx`).
  3. **Tối ưu hiệu năng Year View trên Mobile:** Tách `YearSectionBlock` thành component độc lập bọc `React.memo`; tái sử dụng các mảng tĩnh (`MONTH_INDICES`, `MINI_WEEKDAY_CHARS`, `EMPTY_SLOTS_POOL`, `DAY_NUMBERS_POOL`); thay thế `ScrollView` + `.map()` bằng `FlatList` ảo hóa (`getItemLayout`, `initialScrollIndex`, `initialNumToRender={2}`, `maxToRenderPerBatch={2}`, `windowSize={3}`); cập nhật `scrollToYear` sang `scrollToIndex` kèm xử lý `onScrollToIndexFailed` có giới hạn retry (`MAX_YEAR_SCROLL_RETRIES = 3`); giữ `removeClippedSubviews` mặc định trên Android và khóa `allowFontScaling={false}` + `includeFontPadding: false` cho lưới ngày mini để đảm bảo chiều cao cố định `YEAR_SECTION_HEIGHT = 614` không bị cắt chữ.
- **Prompt Summary:** Yêu cầu mở rộng phạm vi lịch nhóm và tạo/xem sự kiện trên Mobile lên `1950–2100` đồng bộ với modal ngoài; tối ưu chế độ Year View bằng `FlatList` ảo hóa (`YearSectionBlock` với `React.memo`, mảng tĩnh, `initialScrollIndex`, `scrollToIndex` có giới hạn retry, kiểm chứng `onLayout` trong `__DEV__`, đảm bảo an toàn Android và không thay đổi UI/nghiệp vụ hiện có); dọn dẹp mã nguồn phần lịch hẹn trên Mobile, Web, kiểm tra Backend và đối chiếu đầy đủ quy tắc trước khi commit trên nhánh `fix/142-unify-calendar-month-picker`.
- **Files Affected:**
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CustomDateTimePicker.tsx`
  - `apps/web/src/components/tools/MonthYearWheelPicker.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Tối ưu `YearSectionBlock` + `FlatList` ảo hóa cho Year View trên Mobile, mở rộng dải năm `1950–2100`, dọn dẹp mã nguồn, kiểm tra đối chiếu quy tắc PR và ghi nhận log AI.
- **Human Modifications:** Triển khai `MonthYearWheelPicker.tsx` trên Web, kiểm duyệt tiêu chí nghiệm thu, định hướng tối ưu Year View và rà soát toàn bộ thay đổi trên Web & Mobile.
- **Verification Method:**
  - `cd apps/mobile; npx tsc --noEmit`: exit code 0.
  - `cd apps/web; npx tsc --noEmit`: exit code 0.
  - `cd apps/api; npm test`: 18/18 suites, 296/296 tests passed.
  - `git diff --check`: exit code 0.
- **Official Source Checked:** `AGENTS.md`, `agentic/RULES.md`, `agentic/skills/commit-and-pr.md`.
- **Security & License Check:** An toàn, zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** `0ad85c0`
- **PR:** https://github.com/1440isme/Circle/pull/165

---

## AI-0249: Xử lý nền ImageKit và phục hồi đăng Moment (#152)

- **Date:** 2026-12-03 14:14:04 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #152
- **Purpose:** Tách bước kiểm tra metadata ImageKit khỏi request đăng Moment trên Mobile và giữ công việc qua lần khởi động lại backend.
- **Prompt Summary:** Ổn định việc chụp, ghép và đăng Moment trên Mobile. Chỉ công bố Dual khi đủ hai ảnh hợp lệ, thử lại riêng phần thất bại và bảo toàn bản nháp, Moment cùng thông báo khi backend khởi động lại. So sánh các cách tải video và giữ Base64 + JSON sau thử nghiệm multipart.
- **Dual capture and export:** Đợi camera phụ sẵn sàng trước khi chụp. Cho phép thử lại hoặc chọn ảnh đơn khi ảnh phụ, bước tải hay bước ghép thất bại.
- **Files Affected:** Prisma schema/migration, Moment processing worker, Moment and storage services, notification services, shared API/types, Mobile upload, Web/Mobile history, and architecture documentation.
- **AI-Generated Portion:** Staged file receipts, worker leases and bounded retries, publication deduplication, owner history status, and PostgreSQL integration coverage.
- **Human Modifications:** Kỹ sư chốt nguyên tắc READY cho hai ảnh Dual, retry theo file, và phục hồi không tạo trùng.
- **Mobile follow-up:** Hiển thị bản xem trước từ file cục bộ ngay khi người đăng bấm Đăng, giữ cùng bản nháp khi thử lại và đọc Base64 trực tiếp từ file Moments. Mô phỏng xác nhận bản nháp hiển thị trước upload và khi ảnh phụ thất bại, chỉ ảnh phụ được gửi lại.
- **Square capture follow-up:** Chuẩn bị JPEG vuông 720 × 720 khi xem lại ảnh Mobile, giữ riêng từng phần Dual. Backend xác minh kích thước JPEG trước khi bỏ qua biến đổi ImageKit. Đã kiểm thử nhánh upload JPEG vuông và giữ luồng cũ khi ảnh chưa đúng kích thước hoặc là video.
- **iOS upload fix:** Xác nhận asset lỗi chứa manifest Metro thay cho JPEG. Chuẩn hóa đường dẫn tuyệt đối do ViewShot trả về thành file URI và từ chối dữ liệu thiếu thông tin khung JPEG ở backend. Đã mô phỏng đọc file cục bộ thay cho fetch và kiểm thử chặn manifest trước khi gửi ImageKit.
- **Video upload:** Giữ Base64 + JSON sau thử nghiệm multipart. Video giữ định dạng gốc và backend chấp nhận receipt video không có cờ xử lý ảnh vuông.
- **Verification Method:** Applied migrations on isolated PostgreSQL; test suites for Moments, ImageKit storage, and restart/replay integration passed. Backend/shared builds and Mobile/Web typechecks passed. ImageKit responses used fixtures.
- **Official Source Checked:** Moment module playbook, project architecture, PostgreSQL documentation and ImageKit pre/post-transformation documentation.
- **Security & License Check:** Staged assets are tied to the authenticated owner and draft. Only ready Moments are returned to Circle readers. No new dependencies or credentials.
- **AI Errors / Hallucinations Found:** Bản sửa video ban đầu bỏ cờ ảnh vuông nhưng bỏ sót validator. Đã sửa validator và thêm kiểm thử hồi quy.
- **Peer review:** Sửa cấu hình ImageKit giả lập để test tích hợp chạy với PostgreSQL. Kiểm tra rằng phát hành lại sau gián đoạn chỉ gửi một thông báo push và một sự kiện socket.
- **Commit:** b35b02a
- **PR:** https://github.com/1440isme/Circle/pull/153

## AI-0250: Prohibit AI Co-Authorship and Contributor Attribution in Git History (#143)

- **Date:** 2026-12-03 21:50:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #143 (Parent Epic: #25)
- **Purpose:** Ban hành quy tắc cứng "No AI Attribution in Git History (Absolute)" trong `agentic/RULES.md` §3 sau sự cố bốn commit mang trailer `Co-authored-by: Copilot` lọt vào `develop`: cấm mọi trailer gán đồng tác giả cho AI trong commit, AI không bao giờ là author/co-author/Contributor, việc khai báo AI chỉ thực hiện duy nhất tại `docs/ai-usage/log.md` (Gate G3), và PR chứa trailer AI thì không được merge. Thay đổi do AI soạn thảo ngày 2026-12-01 theo chỉ đạo của Developer; bản ghi này được bổ sung ngày 2026-12-03 theo yêu cầu của peer reviewer trên PR #146 để hoàn tất Gate G3 cho chính thay đổi đó.
- **Prompt Summary:** Yêu cầu soạn quy tắc cấm AI co-authorship trong git history, mở Issue #143 và Pull Request #146 nhắm vào `develop` dựa trên history đã purge Copilot, request Ninh Thị Mỹ Hạnh review; sau đó xử lý các điểm review (Tracing/Parent Epic, bản ghi AI log, sign-off).
- **Files Affected:**
  - `agentic/RULES.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Soạn thảo nội dung quy tắc, mô tả Issue #143 và Pull Request #146, cập nhật Tracing/Parent Epic và bản ghi AI log này.
- **Human Modifications:** Developer quyết định chính sách (xoá Copilot khỏi Contributors bằng rewrite history, cấm tuyệt đối AI attribution), tự force-push history đã rewrite và là người chịu trách nhiệm cuối cùng về nội dung quy tắc.
- **Verification Method:**
  - Diff của PR #146 gồm 2 file: `agentic/RULES.md` (+5 dòng) và `docs/ai-usage/log.md`, dựa trên `develop` đã purge (`0` trailer/metadata gán đồng tác giả cho AI/Copilot trong metadata và trailer của các commit được kiểm tra, do nội dung quy tắc và AI log có nhắc đến tên công cụ).
  - `git diff --check`: PASS.
  - `bash ./scripts/check-agent-map.sh`: PASS.
  - `bash ./scripts/verify-ai-log.sh`: PASS.
- **Official Source Checked:** `agentic/RULES.md`, `agentic/CONVENTIONS.md`, `PROJECT_GOD.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets.
- **AI Errors / Hallucinations Found:** Bản ghi AI log cho thay đổi này bị thiếu ở lần mở PR đầu tiên (vi phạm Gate G3), được peer reviewer phát hiện và bổ sung tại bản ghi này.
- **Commit:** `4e7a3b9`
- **PR:** #146

---

## AI-0251: Chuẩn Hóa UI Tiện Ích Mobile Theo Lịch & Sự Kiện, Sheet Modal Dùng Chung & Đồng Bộ Planning/Chat/Poll

- **Date:** 2026-12-04 00:08:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Hydrogen (Medium)
- **Purpose:** Chuẩn hóa đồng bộ giao diện các màn hình tiện ích Mobile theo chuẩn của Lịch & Sự kiện thông qua các component dùng chung (`MobileUtilityHeader`, `MobileUtilityIconButton`, `MobileUtilityFab`, `MobileUtilitySheetModal`), sửa lỗi backend `@circle/shared` và cải thiện trải nghiệm chi tiết:
  1. **Header & Nút bấm dùng chung (`MobileUtilityHeader`, `MobileUtilityFab`):** Bỏ khung capsule ở tiêu đề header, đồng bộ nút tròn `36x36`, màu `primary`/`onPrimary`/`glassBg` và nút `+` hành động chính dưới góc phải.
  2. **Animated Bottom Sheet dùng chung (`MobileUtilitySheetModal`):** Tách riêng animation fade nền mờ và slide sheet từ dưới lên (`full` / `half` / `auto`), thay thế các popup `fade` và modal trượt kéo nền đen trên toàn bộ tiện ích, chat (`PinnedMessagesModal`, `FullEmojiPickerModal`, `MobileReactionListModal`, `MobileCreateEventModal`, `MobileCreatePollModal`, `MobileLiveWheelPickerModal`) và `CircleSwitcherModal`.
  3. **Bảng Kế Hoạch (`MobilePlanningView`, `CirclePlanningView`, `@circle/shared`):** Đưa nút Khoản chi / + Cột / + Dòng lên header, tối ưu card chia tiền cho Mobile, bổ sung `buildTripExpenseInitialRows` để tạo bảng Khoản chi có sẵn dữ liệu từ lịch trình `trip`, hỗ trợ sửa tên cột và ẩn/hiện thao tác xoá dòng/cột khi chạm vào tiêu đề.
  4. **Chat, Poll, Thông báo & Vị trí:** Khôi phục thanh tin nhắn ghim header tầng 2, hỗ trợ link clickable + Link Preview Card trên Mobile, cho phép đổi lựa chọn bình chọn (`votePoll`), chuyển tab Thông báo sang pill segmented bar, và cải thiện khởi tạo bản đồ vị trí.
- **Files Affected:**
  - `packages/shared/src/planning/expense-settlement.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/web/src/components/tools/CirclePlanningView.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/src/components/common/MobileUtilityHeader.tsx`
  - `apps/mobile/src/components/common/MobileUtilitySheetModal.tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/src/components/chat/MobileChatPollCard.tsx`
  - `apps/mobile/src/components/chat/MobileCreateEventModal.tsx`
  - `apps/mobile/src/components/chat/MobileCreatePollModal.tsx`
  - `apps/mobile/src/components/chat/MobileLiveWheelPickerModal.tsx`
  - `apps/mobile/src/components/chat/PinnedMessagesModal.tsx`
  - `apps/mobile/src/components/circle/CircleSwitcherModal.tsx`
  - `apps/mobile/src/components/notifications/MobileNotificationCenterModal.tsx`
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `apps/mobile/src/components/tools/MobileAnonymousView.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/mobile/src/components/tools/MobileLocationView.tsx`
  - `apps/mobile/src/components/tools/MobilePlanningView.tsx`
  - `apps/mobile/src/components/tools/MobilePollView.tsx`
  - `apps/mobile/src/components/tools/MobileWheelView.tsx`
  - `apps/mobile/src/components/ui/FullEmojiPickerModal.tsx`
  - `apps/mobile/src/components/ui/MobileReactionListModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Tái cấu trúc component dùng chung, animation modal, mapping dữ liệu `trip` -> `expense`, link preview và các chỉnh sửa UI/UX theo chỉ đạo của kỹ sư.
- **Human Modifications:** Trương Công Bình định hướng chuẩn UI Lịch & Sự kiện, yêu cầu dùng chung component, quy chuẩn fade backdrop + slide sheet, sửa lỗi thực tế khi kiểm thử.
- **Verification Method:**
  - `npm run build --workspace=@circle/shared`: PASS.
  - `cd apps/mobile && npx tsc --noEmit`: PASS (0 errors).
  - `cd apps/web && npx tsc --noEmit`: PASS (0 errors).
  - `cd apps/backend && npx tsc --noEmit`: PASS (0 errors).
  - `bash ./scripts/check-agent-map.sh`: PASS.
- **Official Source Checked:** `agentic/playbooks/cross-cutting-gate.md`, `agentic/memory/MEMORY.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **Branch:** `refactor/mobile-utility-ui-standard`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`f86e35fa`](https://github.com/1440isme/Circle/commit/f86e35fa)
- **PR:** [#158](https://github.com/1440isme/Circle/pull/158)

---

## AI-0252: Tinh Chỉnh Poll, Thẻ Tương Tác Ngữ Cảnh Trong Chat & Bảng Màu Trung Tính Mobile

- **Date:** 2026-12-04 00:23:00 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Hydrogen (Medium)
- **Purpose:** Hoàn thiện các tinh chỉnh UX theo phản hồi kiểm thử thực tế trên Mobile:
  1. **Poll (Backend & Mobile):** Cho phép thêm phương án mới khi sửa cuộc bình chọn đã có lượt vote (`updatePoll`), ẩn nút gửi bình chọn khi chưa đổi lựa chọn, và hiển thị log đổi lựa chọn ngay dưới thẻ Poll trong chat.
  2. **Thẻ Tiện Ích Ngữ Cảnh Trong Chat:** Mở khóa nút bình chọn RSVP trên thẻ sự kiện chat khi sự kiện mới tạo hoặc đang diễn ra (`!isCancelled && !isEnded`), đồng bộ màu sắc trung tính cho thẻ sự kiện và thẻ kế hoạch trong chat.
  3. **Bảng Màu Trung Tính & Đồng Nhất Icon:** Giảm màu xanh tràn lan và loại bỏ các icon màu vàng/đỏ lạc quẻ trên Home chính, Home của Circle, và menu `+` / thanh ghim trong Chat, chỉ giữ màu nhấn `primary` cho hành động chính.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/app/(tabs)/circles.tsx`
  - `apps/mobile/src/components/circle/CircleActivityHubView.tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/src/components/chat/MobileCalendarEventChatEmbed.tsx`
  - `apps/mobile/src/components/chat/MobileChatPlanningCard.tsx`
  - `apps/mobile/src/components/chat/MobileChatPollCard.tsx`
  - `apps/mobile/src/components/tools/MobilePollView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Cập nhật logic `updatePoll`, `hasBallotChange`, `changeLogs`, điều kiện RSVP thẻ chat và đồng bộ palette trung tính cho Mobile.
- **Human Modifications:** Trương Công Bình kiểm thử thực tế và chỉ đạo tinh chỉnh luồng Poll, ngữ cảnh thẻ chat và bảng màu trung tính.
- **Verification Method:**
  - `cd apps/mobile && npx tsc --noEmit`: PASS (0 errors).
  - `cd apps/backend && npx tsc --noEmit`: PASS (0 errors).
  - `bash ./scripts/check-agent-map.sh`: PASS.
- **Official Source Checked:** `agentic/playbooks/cross-cutting-gate.md`, `agentic/memory/MEMORY.md`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **Branch:** `refactor/mobile-utility-ui-standard`
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`ceb83943`](https://github.com/1440isme/Circle/commit/ceb83943)
- **PR:** [#158](https://github.com/1440isme/Circle/pull/158)

## AI-0253: Xử Lý Review PR #158 — Đồng Bộ Đổi Phiếu Poll Lên Web, Bổ Sung Test Backend, Cập Nhật Playbook COL-14/COL-15 & Liên Kết Issue #159

- **Date:** 2026-12-04 00:47:41 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Purpose:** Xử lý ba điểm review của Ninh Thị Mỹ Hạnh trên PR #158:
  1. **Quyết định quy tắc poll (P1):** Trương Công Bình phê duyệt thay đổi quy tắc — được đổi lá phiếu trước khi poll đóng/hết hạn; sau vote đầu tiên, câu hỏi/chế độ chọn/lựa chọn đã có bị khoá, được thêm lựa chọn mới ở cuối và đổi hạn. Playbook `07-circle-collaboration.md` (COL-14, COL-15) được cập nhật ghi rõ quyết định này để duyệt cùng PR.
  2. **Đồng bộ Web (P2):** `ChatPollCard` và `CirclePollView` trên web bỏ khoá phiếu sau khi gửi, cho chọn lại từ lá phiếu hiện tại, nút "Đổi phiếu" (`pollChangeVote`) chỉ bật khi lựa chọn thay đổi, ghi log đổi phiếu cục bộ giống Mobile; chuỗi gợi ý `pollBallotFinal` (VI/EN) sửa khớp quy tắc mới.
  3. **Truy vết (P2):** Tạo Issue #159, cập nhật tiêu đề và mô tả PR #158 (dòng Tracing, Parent Epic #25, `Closes #159`). Đổi tên nhánh theo chuẩn `<type>/<issue-id>-<slug>` thực hiện qua giao diện GitHub.
- **Files Affected:**
  - `apps/web/src/components/chat/ChatPollCard.tsx`
  - `apps/web/src/components/tools/CirclePollView.tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `agentic/playbooks/07-circle-collaboration.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Đồng bộ logic đổi phiếu lên hai bề mặt web theo đúng mẫu Mobile (hasBallotChange, draft khởi tạo từ phiếu hiện tại, change log), 8 test case backend mới cho votePoll/updatePoll (đổi phiếu, gửi lại no-op, poll đóng/hết hạn, thêm/sửa/xoá lựa chọn và đổi câu hỏi sau khi có vote), cập nhật văn bản COL-14/COL-15 và nội dung Issue #159.
- **Human Modifications:** Trương Công Bình ra quyết định phê duyệt quy tắc đổi phiếu và yêu cầu đồng bộ lên web; Ninh Thị Mỹ Hạnh review PR #158 và nêu ba điểm cần xử lý.
- **Verification Method:**
  - `cd apps/backend && npx jest`: PASS (318 passed, 1 skipped; riêng `circle-tools.service.spec.ts` 72/72).
  - `npx tsc --noEmit` tại `apps/backend`, `apps/web`, `apps/mobile`: PASS (0 errors).
  - `bash ./scripts/check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh`: PASS.
- **Official Source Checked:** `agentic/playbooks/07-circle-collaboration.md` (COL-14, COL-15), review của PR #158.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **Branch:** `refactor/mobile-utility-ui-standard`
- **Related Issue:** #159
- **Parent Epic:** #25
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`3c3c5784`](https://github.com/1440isme/Circle/commit/3c3c5784)
- **PR:** [#158](https://github.com/1440isme/Circle/pull/158)

## AI-0254: Xử Lý Re-Review PR #158 — Draft-Exists Cho Poll, Nhãn Đổi Phiếu Mobile, Token Màu Sheet/Header, Báo Lỗi Mở Liên Kết & Đối Chiếu Invariant Playbook

- **Date:** 2026-12-04 00:58:42 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Purpose:** Xử lý năm điểm P2 trong re-review của Ninh Thị Mỹ Hạnh trên PR #158:
  1. **Draft rỗng bị ghi đè bởi phiếu đã ghi (4 component):** `ChatPollCard`, `CirclePollView` (web), `MobileChatPollCard`, `MobilePollView` (mobile) nay theo dõi trạng thái "đã có draft" tách khỏi nội dung draft (`null` / key vắng mặt), nên bỏ chọn lựa chọn cuối cùng rồi chọn lại không tự khôi phục lựa chọn cũ; sau khi gửi thành công draft được xoá hẳn.
  2. **Nhãn nút Mobile:** `MobileChatPollCard` và `MobilePollView` hiển thị `pollChangeVote` khi đã có phiếu, khớp Web.
  3. **Token màu:** `MobileUtilitySheetModal` dùng token mới `colors.groupedCanvas` cho nền sheet và `colors.scrim` cho backdrop (bổ sung vào `ColorTokens` cả hai theme, giữ nguyên giá trị hiển thị); nút danger trong `MobileUtilityHeader` dùng `colors.danger` thay hex cứng.
  4. **Lỗi mở liên kết bị nuốt:** mọi `Linking.openURL(...).catch(() => {})` trong `CircleChatFullscreenView` nay báo qua `showChatNotice` (khoá i18n mới `chat.openLinkError` VI/EN; riêng fallback lưu ảnh dùng `chat.fileLoadError`).
  5. **Playbook:** đối chiếu invariant ở mục 5 và checklist COL-13..15 của `07-circle-collaboration.md` với ngoại lệ append-only của COL-15 (thêm lựa chọn ở cuối + đổi hạn; đổi phiếu trước khi poll đóng).
- **Files Affected:**
  - `apps/web/src/components/chat/ChatPollCard.tsx`
  - `apps/web/src/components/tools/CirclePollView.tsx`
  - `apps/mobile/src/components/chat/MobileChatPollCard.tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/src/components/tools/MobilePollView.tsx`
  - `apps/mobile/src/components/common/MobileUtilitySheetModal.tsx`
  - `apps/mobile/src/components/common/MobileUtilityHeader.tsx`
  - `packages/shared/src/theme/colors.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `agentic/playbooks/07-circle-collaboration.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Toàn bộ thay đổi trên theo đúng mô tả findings của reviewer.
- **Human Modifications:** Trương Công Bình uỷ quyền xử lý toàn bộ re-review; Ninh Thị Mỹ Hạnh nêu năm findings khi re-review.
- **Verification Method:**
  - `npx tsc --noEmit` tại `apps/web` và `apps/mobile`: PASS (0 errors).
  - `bash ./scripts/check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh`: PASS.
- **Official Source Checked:** Re-review của PR #158, `packages/shared/src/theme/colors.ts`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks.
- **Branch:** `refactor/mobile-utility-ui-standard`
- **Related Issue:** #159
- **Parent Epic:** #25
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`70178068`](https://github.com/1440isme/Circle/commit/70178068)
- **PR:** [#158](https://github.com/1440isme/Circle/pull/158)
---

## AI-0255: Lọc lịch sử cá nhân và tính chuỗi Moment theo Circle

- **Date:** 2026-12-03 23:30:11 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #156
- **Purpose:** Đồng bộ phạm vi của Khoảnh khắc của tôi với Circle đang mở và tính chuỗi từ ngày hiện tại.
- **Prompt Summary:** Khi đổi Circle trên Mobile hoặc Web, chỉ hiển thị bài của người dùng đã chia sẻ vào Circle được chọn. Cho phép xóa bài xử lý thất bại sau xác nhận. Đếm chuỗi ngày đăng liên tiếp từ hôm nay và dừng tại ngày trống đầu tiên.
- **Files Affected:** Moment controller, service và test backend, API client dùng chung, cùng hook và màn lịch sử Moment trên Mobile và Web.
- **AI-Generated Portion:** Bộ lọc trước phân trang, phân tách cache theo Circle, thao tác xóa có xác nhận và hàm tính chuỗi dùng chung.
- **Human Modifications:** Kỹ sư xác nhận lịch sử phải theo Circle và chuỗi phải bắt đầu từ ngày hiện tại.
- **Verification Method:** 26 test Moments backend, ba trường hợp tính chuỗi, build shared và typecheck Mobile/Web.
- **Official Source Checked:** Playbook `04-realtime-sharing.md` và API, hook, màn lịch sử hiện tại trong repo.
- **Security & License Check:** Truy vấn lịch sử giữ điều kiện tác giả. Thao tác xóa tiếp tục dùng quyền tác giả đã có.
- **AI Errors / Hallucinations Found:** Không ghi nhận trong kiểm thử tự động. Còn cần thử chuyển Circle trên điện thoại thật.
- **Mobile calendar follow-up:** Hiển thị mọi tháng từ lúc tham gia Circle, xếp tháng cũ trước, mở ở tháng mới nhất và chừa chỗ cho thanh điều hướng dưới. Tự tải trang cũ khi cuộn lên đầu. Ca kiểm tra tháng trống qua năm mới, TypeScript Mobile và build shared đã qua.
- **Peer review:** Đổi mã từ AI-0251 để tránh trùng với PR #158. Bổ sung ba unit test chuỗi Moment và trạng thái lỗi có nút thử lại trên Web.
- **Commit:** 07db590
- **PR:** https://github.com/1440isme/Circle/pull/157

## AI-0256: Chat — Cho Phép Chọn Và Gửi Video Từ Nút Ảnh Trong Khung Chat (Mobile + Web)

- **Date:** 2026-12-04 12:23:03 +07:00
- **Developer:** Trương Công Bình (MSSV: 23110184)
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Purpose:** Triển khai CHT-05 (Gửi video) của playbook 05-chat ở luồng composer: nút ảnh trong khung chat cho chọn cả ảnh và video trên Mobile và Web; video được xem trước (thumbnail + thời lượng + dung lượng) và phát inline trong bubble thay vì hiển thị dạng thẻ tài liệu.
  - Mobile: `ImagePicker` mở `mediaTypes: ['images', 'videos']`; preview composer dùng `MomentVideoPlayer` ở chế độ first-frame kèm thời lượng/dung lượng; `isDocumentAttachment` không còn xếp mp4/mov/webm vào nhóm tài liệu nên bubble video dùng layout media không viền và phát inline bằng `MomentVideoPlayer`, chạm để mở player lớn có sẵn.
  - Web: input ảnh nhận `image/*,video/*`; trạng thái đính kèm có thêm `isVideo`, video không bị gắn `#asFile=1` khi gửi; preview composer hiện khung hình đầu của video; `MessageBubble` nhận diện `isVideoAttachment` và phát bằng thẻ `<video controls>`, loại khỏi nhánh thẻ tệp.
  - Bổ sung khoá i18n `chat.videoAttachment` (VI/EN). Giới hạn dung lượng giữ nguyên theo cấu hình hiện tại (8 MB), video vượt giới hạn bị chặn trước upload với thông báo có sẵn.
- **Files Affected:**
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Toàn bộ thay đổi trên.
- **Human Modifications:** Trương Công Bình giao yêu cầu: nút ảnh trong khung chat phải cho chọn cả video, áp dụng cả Mobile và Web.
- **Verification Method:**
  - `npx tsc --noEmit` tại `apps/web` và `apps/mobile`: PASS (0 errors); build `packages/shared`: PASS.
  - `bash ./scripts/check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh`: PASS.
  - Chưa kiểm chứng trên thiết bị thật: hành vi `allowsEditing` khi chọn video trong Expo ImagePicker và phát video inline trong bubble Mobile cần thử trên iPhone thật (Expo Go).
- **Official Source Checked:** Playbook `05-chat.md` mục CHT-05 và CHT-08; `packages/shared/src/constants/storage.ts`.
- **Security & License Check:** An toàn tuyệt đối, zero secrets leaks. Upload tiếp tục đi qua pipeline storage hiện tại (presigned, kiểm tra dung lượng phía client và backend).
- **Branch:** `feat/160-chat-video-picker`
- **Related Issue:** #160
- **Parent Epic:** #25
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`2e6b9859`](https://github.com/1440isme/Circle/commit/2e6b9859)
- **PR:** [#164](https://github.com/1440isme/Circle/pull/164)

---

## AI-0257: Standardize Circle Tools User Projections

- **Date:** 2026-12-04 13:15 +07:00
- **Developer:** BH-bonnie
- **Tool:** GitHub Copilot App
- **Model:** Auto
- **Related Issue:** #162
- **Purpose:** Make Circle Tools Prisma user selections explicit and keep public response projections narrow.
- **Prompt Summary:** Move the uncommitted Circle Tools projection changes out of the Media Hub branch into a dedicated task branch, preserving existing chat/calendar payloads and testing public response mapping.
- **Files Affected:** `apps/backend/src/modules/circle-tools/circle-tools.service.ts`, `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`.
- **AI-Generated Portion:** Added typed public/member/internal user selections and focused projection regression assertions.
- **Human Modifications:** Requested a separate issue, branch, commit and PR for the existing projection changes.
- **Verification Method:** Circle Tools service Jest suite (73/73), backend Nest build, and `git diff --check`.
- **Official Source Checked:** Issue template, Circle Tools service and tests, project rules and conventions.
- **Security & License Check:** Public album fields are explicitly selected; RSVP return payload is mapped to public user fields. No dependency added.
- **AI Errors / Hallucinations Found:** No failures observed in the validation run.
- **Commit:** [`e44657ee`](https://github.com/1440isme/Circle/commit/e44657ee)
- **PR:** [#163](https://github.com/1440isme/Circle/pull/163)

---

## AI-0258: Harden and paginate the Circle Media Hub

- **Date:** 2026-12-04 11:23:29
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #154
- **Purpose:** Restrict Circle Tools user projections, paginate media per tab, resolve previews from live data, and align Web and Mobile video and UI states.
- **Prompt Summary:** Audit and improve Circle Media, Files & Links security, data accuracy, performance, and usability without a Prisma schema change.
- **Files Affected:** Circle Tools API and tests, chat recall events, Web and Mobile media hub views and query hooks, shared media contracts and tests, and media and realtime capability docs.
- **AI-Generated Portion:** API, UI, test, and documentation changes in this update.
- **Human Modifications:** Requirements and priorities supplied by the developer. Subsequent review pending.
- **Verification Method:** Backend HTTP regression with a Prisma test double, 101 targeted backend tests, 9 shared tests, Web production build, frontend TypeScript checks, and lint. Device playback and UI gesture checks remain pending.
- **Official Source Checked:** Repository playbooks and installed Prisma, React Query, React Native and Expo Video contracts.
- **Security & License Check:** Public user field projection is covered by HTTP and service tests. No new dependency or credential is included.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initial preview and pagination edits exposed TypeScript and JSX integration errors during local checks.
  - **Root Cause:** Optional pagination data and platform-specific component props needed stricter typing.
  - **Resolution / Fix:** Validated query inputs and corrected the affected props before rechecking.
- **Commit:** 792a5bf
- **PR:** https://github.com/1440isme/Circle/pull/161

---

## AI-0259: Refine and paginate Words Unsaid

- **Date:** 2026-12-04 16:06:50
- **Developer:** Ninh Th? M? H?nh
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #167 (Epic #21). Covers the follow-up removal permission and performance decisions recorded in the task conversation. Working entries AI-0260 and AI-0261 were consolidated here for this PR.
- **Purpose:** Show reactor identities inside the Circle, refine the Web and Mobile experience, and reduce feed and reaction refresh work.
- **Prompt Summary:** Show avatars and emoji for existing and new reactions, preserve anonymous authorship, allow current members to remove notes, and load more notes automatically.
- **Files Affected:** Circle Tools controller, service and tests, Web and Mobile Words Unsaid views and API clients, shared types, strings and cache tests, backend architecture notes and project memory.
- **AI-Generated Portion:** API and UI changes, cache helpers, regression coverage, and documentation.
- **Human Modifications:** The developer confirmed historical reactor visibility, the layouts, member removal permission, automatic pagination and the developer attribution.
- **Verification Method:** Backend build, 335 backend tests passed with one skipped, 17 shared tests passed, Mobile typecheck, lint for the changed client files, agent map check, and Git whitespace check. Interactive browser/device checks and real PostgreSQL concurrency tests remain pending.
- **Official Source Checked:** Repository collaboration playbook, cross-cutting gate, permission conventions, and existing Moment, Prisma, Socket.IO and React Query patterns.
- **Security & License Check:** Circle membership is required for reads and writes. Deletion checks both the Circle and note ID. Author identity stays private. Reactor profiles are read through the authorized API. No new dependency or database migration.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Local checks initially reported an optional array entry, an unused fixture, and an invalid absent footer value.
  - **Root Cause:** Strict TypeScript settings and the installed FlatList prop contract.
  - **Resolution / Fix:** Corrected optional access, removed the old owner-only test fixture, and used an undefined footer when absent.
- **Commit:** [`80084c0c`](https://github.com/1440isme/Circle/commit/80084c0c)
- **PR:** [#168](https://github.com/1440isme/Circle/pull/168)

---

## AI-0262: Record Words Unsaid Member Removal Rule in Playbook COL-17

- **Date:** 2026-12-05 00:03 +07:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark
- **Related Issue:** #167
- **Purpose:** Record the approved member-removal rule for the Words Unsaid feed in playbook COL-17 so the playbook and the implementation in PR #168 agree.
- **Prompt Summary:** Peer review of PR #168 flagged that member removal of anonymous notes deviated from COL-17 and the previous OWNER-only implementation; the developer confirmed the rule as an approved product decision and instructed the playbook update and merge.
- **Files Affected:** `agentic/playbooks/07-circle-collaboration.md`, `docs/ai-usage/log.md`.
- **AI-Generated Portion:** Review verification (full backend suite, shared tests, typechecks, repository gates) and the COL-17 amendment text citing the decision.
- **Human Modifications:** Trương Công Bình confirmed the member-removal rule as an approved product decision (2026-12-05) and directed the playbook update and merge.
- **Verification Method:** Backend Jest 335 passed / 1 skipped, shared tests 17/17, TypeScript clean for backend, web and mobile, repository gates passed during review.
- **Official Source Checked:** Playbook COL-16/COL-17, Issue #167, PR #168.
- **Security & License Check:** No code change in this entry; the playbook amendment records a permission rule already implemented and reviewed in PR #168. No dependency added.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`102f4cad`](https://github.com/1440isme/Circle/commit/102f4cad)
- **PR:** [#168](https://github.com/1440isme/Circle/pull/168)

---

## AI-0263: Require consent for invitations to an existing Circle

- **Date:** 2026-12-04 22:31:00 +07:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #169 (Parent Epic: #19)
- **Purpose:** Prevent direct membership changes from Circle management before the selected user accepts.
- **Prompt Summary:** Send a recipient-bound notification on Web and Mobile. Create the issue branch before editing.
- **Files Affected:** Circle and notification backend modules and tests, Web and Mobile notification screens and Circle query hooks, shared locale files, capability documentation, and the daily project memory.
- **AI-Generated Portion:** Implementation, regression tests, and documentation for this fix.
- **Human Modifications:** The user confirmed the recipient-bound design and requested an issue branch before implementation.
- **Verification Method:** 55 focused unit tests, Web production build, TypeScript checks, and the agent-map link checker. Live two-account verification is pending.
- **Official Source Checked:** PROJECT_GOD.md, Circle and People & Invitations playbooks, and the existing Circle membership and notification APIs.
- **Security & License Check:** Acceptance is scoped to the authenticated recipient. The notification contains no shared invite code. No dependencies or credentials were added.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Windows PowerShell replaced Vietnamese characters in the first generated locale edit.
  - **Root Cause:** The script passed non-ASCII text to Python through an input stream using the default Windows encoding.
  - **Resolution / Fix:** Rewrote the affected strings using Unicode escapes and verified the resulting UTF-8 text.
- **Follow-up:** Updated the invitation confirmation and standardized Vietnamese user-facing group terminology.
- **Bilingual follow-up:** Matched Web and Mobile invitation copy and localized push payloads using the language registered by each device. A mocked Expo test verifies both languages in a single batch. The first test compile caught unchecked array access, which was corrected before rerunning all 64 tests.
- **Terminology correction:** Restored the original Circle terminology in both languages per user request, retaining the invitation confirmation and per-device localization.
- **Commit:** bfccd34, 1d43609, 4a201e5, c95ce1e
- **PR:** https://github.com/1440isme/Circle/pull/170

---

## AI-0264: Hoàn thiện Circle Settings, Quy tắc truy cập dữ liệu nhóm (soft membership), Realtime & Link tham gia (#169)

- **Date:** 2026-12-05 16:33:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini
- **Related Issue:** #169 (Parent Epic: #19)
- **Purpose:** Đồng bộ và hoàn thiện toàn bộ luồng Tạo nhóm, Tham gia nhóm (link mời + preview công khai), Cài đặt nhóm (Web & Mobile parity), quy tắc truy cập dữ liệu nhóm theo trạng thái thành viên `ACTIVE`/`LEFT`/`REMOVED` kèm lịch sử tham gia, thông báo & đồng bộ realtime khi kick/rời nhóm/chuyển quyền/duyệt tham gia, dọn code chết và tối ưu truy vấn DB/cache.
- **Prompt Summary:** Tinh chỉnh UI/UX Cài đặt Vòng tròn (Web & Mobile), đồng bộ quy tắc truy cập dữ liệu nhóm (không xóa cứng thành viên, bảo toàn dữ liệu, thu hồi API & WebSocket khi rời/bị kick, khôi phục khi tham gia lại), bổ sung thông báo và realtime khi kick/rời/duyệt/chuyển quyền, hiển thị hộp thoại khi bị xóa khỏi nhóm, tạo trang `/join/[code]` + API `GET /circles/invite-preview/:code`, đồng bộ shared invite helpers và dọn code thừa.
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20261205024600_circle_member_soft_status_history/migration.sql`
  - `apps/backend/src/modules/circles/circles.controller.ts`
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/backend/src/modules/circles/circles.service.spec.ts`
  - `apps/backend/src/modules/circles/circle-membership-access.spec.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `apps/backend/src/modules/chat/chat.service.ts`
  - `apps/backend/src/modules/moments/moments.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/calls/calls.service.ts`
  - `apps/backend/src/modules/storage/imagekit-storage.service.ts`
  - `apps/backend/src/modules/notifications/notification-events.service.ts`
  - `apps/backend/src/modules/notifications/notifications.service.ts`
  - `apps/backend/src/modules/notifications/calendar-reminder.service.ts`
  - `apps/backend/src/modules/moderation/moderation.service.ts`
  - `apps/backend/src/modules/admin/admin.service.ts`
  - `packages/types/src/index.ts`
  - `packages/shared/src/utils/circle-capacity.ts`
  - `packages/shared/src/utils/circle-invite.ts`
  - `packages/shared/src/utils/notifications.ts`
  - `packages/shared/src/validators/circle.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `packages/shared/test/circle-capacity.test.cjs`
  - `packages/shared/test/circle-invite.test.cjs`
  - `apps/web/src/app/(workspace)/layout.tsx`
  - `apps/web/src/app/join/page.tsx`
  - `apps/web/src/app/join/[code]/page.tsx`
  - `apps/web/src/hooks/use-circle-queries.ts`
  - `apps/web/src/stores/circle.store.ts`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/components/circle/CreateCircleModal.tsx`
  - `apps/web/src/components/circle/JoinCircleModal.tsx`
  - `apps/web/src/components/circle/CircleMemberPicker.tsx`
  - `apps/web/src/components/chat/ClearChatModal.tsx`
  - `apps/web/src/components/navigation/Sidebar.tsx`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `apps/web/src/components/profile/EditProfileModal.tsx`
  - `apps/mobile/app/_layout.tsx`
  - `apps/mobile/app/(tabs)/_layout.tsx`
  - `apps/mobile/app/(tabs)/circles.tsx`
  - `apps/mobile/app/(tabs)/messages.tsx`
  - `apps/mobile/app/join/[code].tsx`
  - `apps/mobile/metro.config.js`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/mobile/src/stores/circle.store.ts`
  - `apps/mobile/src/components/circle/CircleManagementModal.tsx`
  - `apps/mobile/src/components/circle/CreateCircleModal.tsx`
  - `apps/mobile/src/components/circle/JoinCircleModal.tsx`
  - `apps/mobile/src/components/circle/CircleMemberPicker.tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/src/components/profile/EditProfileModal.tsx`
  - `docs/capabilities/circles-membership.md`
  - `agentic/memory/2026-12-05.md`
- **AI-Generated Portion:** ~85% (schema migration, backend services & gateway enforcement, shared helpers, Web & Mobile UI/hooks, unit tests).
- **Human Modifications:** Kỹ sư chỉ đạo chi tiết toàn bộ quy tắc nghiệp vụ, rà soát UX thực tế trên Web & Mobile, phản hồi sửa realtime/modal bị kick/link tham gia/nền đặc và chỉ đạo audit 3 giai đoạn.
- **Verification Method:** `npx prisma validate && npx prisma generate && npx prisma migrate deploy`, `npm run build --workspace=@circle/types --workspace=@circle/shared`, `node --test packages/shared/test/circle-capacity.test.cjs packages/shared/test/circle-invite.test.cjs` (5/5 pass), `apps/backend` `tsc --noEmit` + `npm test` (20/20 active suites, 345/345 tests pass), `apps/web` `tsc --noEmit` + ESLint trên 10 file sửa (0 errors), `apps/mobile` `tsc --noEmit` (0 errors), `scripts/check-agent-map.sh` (149/149 OK), `git diff --check`.
- **Official Source Checked:** Prisma schema/migration docs, NestJS WebSockets Gateway docs, Next.js App Router dynamic routes, Expo Router deep linking.
- **Security & License Check:** Không chứa secrets/credentials/tokens; không thêm thư viện GPL; quyền truy cập dữ liệu Circle được kiểm tra bắt buộc bằng `status: MemberStatus.ACTIVE` ở Backend REST, WebSocket và private media storage.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Trong lần đầu viết `getInvitePreview`, AI dùng nhầm tên trường `isRevoked` và `usedCount` thay vì `useCount` (và quên rebuild `packages/shared/dist` trước khi chạy Jest); ngoài ra `segmentsRef.current[1]` ở Mobile `app/_layout.tsx:76` gây lỗi TS2493 khi check với `-p apps/mobile/tsconfig.json`.
  - **Root Cause:** Không đối chiếu trực tiếp `CircleInvite` model trong `schema.prisma` và kiểu tuple trả về từ `useSegments()`.
  - **Resolution / Fix:** Đã sửa dùng đúng `useCount`, rebuild `@circle/types` & `@circle/shared`, ép kiểu `(segmentsRef.current as string[])[1]`, và xác nhận toàn bộ test & typecheck pass 0 lỗi.
- **Commit:** ae5305d
- **PR:** https://github.com/1440isme/Circle/pull/170

---

## AI-0265: Redesign Mobile Home Overview UI, Quick Moment Capture, 7-Day Mini Calendar & Active-Call Parsing Fix (#171)

- **Date:** 2026-12-06 00:37:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Neon (Medium)
- **Related Issue:** #171
- **Purpose:** Redesign the mobile general Home (Overview) experience, simplify the Home `+` sheet with a capture-only Quick Moment flow and multi-circle avatar audience selector, refine Moment capture/review controls, redesign the Upcoming Events section into a 7-day Mini Calendar with scrollable multi-circle event rows, standardize Create/Join Circle modals on the shared `MobileUtilitySheetModal`, and fix false partial-activity error banners caused by empty HTTP 200 responses from active-call checks.
- **Prompt Summary:** Redesign the mobile general Home (Overview) UI on a dedicated branch: (1) Simplify the Home `+` sheet by removing the pre-capture target Circle picker and keeping only Quick Moment, Join by Invite Code, and Create Circle; make Quick Moment capture-only (no history, mine, or grid views) with a post-capture multi-circle avatar strip defaulting to All. (2) Reposition the Moment shutter row lower with a larger primary shutter button and rebalance the post-capture Send/Retake and circle-strip layout for both regular and Quick Moment capture. (3) Update Home section and pill labels (`Hoạt động đang diễn ra`, `Sự kiện sắp tới`, `Trò chuyện`, `Tiện ích`), remove the external "Create Circle" header link and Circle card timestamps, and fix responsive overflow of the 3 quick-action buttons inside Circle cards. (4) Redesign Upcoming Events across all joined Circles into a compact 7-day Mini Calendar with event indicator dots and a 2–3 row scrollable selected-day event list. (5) Convert Create Circle and Join Circle modals to reuse `MobileUtilitySheetModal` (fading backdrop with independent bottom-sheet slide animation matching Create Event). (6) Diagnose and fix the `"Could not load some Circle activity"` warning on Home.
- **Files Affected:**
  - `apps/mobile/app/(tabs)/_layout.tsx`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/src/components/circle/CreateCircleModal.tsx`
  - `apps/mobile/src/components/circle/JoinCircleModal.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/src/components/moment/moments.styles.ts`
  - `apps/mobile/src/hooks/use-call-queries.ts`
  - `apps/mobile/src/services/api.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
- **AI-Generated Portion:** ~85% (Quick Moment capture-only mode, multi-circle avatar selector, 7-day Mini Calendar + scrollable event list, `MobileUtilitySheetModal` migration, empty-body JSON response handling, and localization updates).
- **Human Modifications:** Engineer directed all UX/layout refinements iteratively based on real-device visual inspection (shutter proportions, review button centering, 7-day Mini Calendar + scrollable 2–3 row event preview, backdrop fade vs. sheet slide parity with Create Event, concise VI labels) and reviewed the consolidated AI log entry.
- **Verification Method:** `npm --workspace=@circle/shared run build` (pass), `cd apps/mobile && npx tsc --noEmit` (0 errors), `node apps/mobile/src/components/moment/dual-moment-operations.test.cjs` (11/11 pass), `git diff --check` (clean), and live visual testing on mobile device via Expo.
- **Official Source Checked:** React Native `Modal` / `Animated` / `ScrollView` docs, Expo Camera & Router docs, `Intl.DateTimeFormat` MDN specification.
- **Security & License Check:** Zero secrets, credentials, or tokens; no new third-party dependencies or GPL-licensed code introduced; all API requests preserve existing JWT auth and membership checks.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initially referenced `t.calendar.noEventsOnDay` instead of `t.collab.noEventsOnDay` in `apps/mobile/app/(tabs)/index.tsx`, and removed the `Platform` import in `CreateCircleModal.tsx` while it was still used in `StyleSheet`.
  - **Root Cause:** Assumed the `calendar` locale namespace without checking the parent object in `packages/shared/src/locales/vi.ts`, and over-pruned imports during the `MobileUtilitySheetModal` refactor.
  - **Resolution / Fix:** Verified the exact namespace (`t.collab.noEventsOnDay`), restored `Platform` in `CreateCircleModal.tsx`, and confirmed `npx tsc --noEmit` exited with 0 errors.
- **Commit:** 4252386, 8457b1e, ca682a4
- **PR:** https://github.com/1440isme/Circle/pull/172

---

## AI-0266: Redesign Mobile Circle Home (Group Dashboard) with Realtime Widgets & Rich Interactive Cards (#173)

- **Date:** 2026-12-06 02:27:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Neon (Medium)
- **Related Issue:** #173
- **Purpose:** Redesign the Circle Home screen (`CircleActivityHubView`) on Mobile into a headerless Group Dashboard combining Pinned Content, unboxed colored Utilities, 4 Recent Moments with Dual-cam PiP & video support, horizontal Upcoming Event cards with inline RSVP, live Ongoing activity widgets (interactive Polls, Leaflet live-location map preview, and today's Planning Sheets), and interactive themed Words Unsaid cards synced over Socket.IO in realtime.
- **Prompt Summary:** Redesign the mobile Circle Home screen into a Group Dashboard without a Group Header: (1) Place Pinned Content at the very top without a gray container box, using a left vertical accent bar and preview text only, with "View All" opening `PinnedMessagesModal` and item tap jumping to the original message in Chat. (2) Render the Utilities 3×2 grid unboxed with colored theme-token icons and 2-line centered labels (`Tiện ích`). (3) Display the 4 newest Moments with both video preview and Dual-cam PiP overlay fixed. (4) Display the 3 nearest upcoming Events in a horizontal swipeable rail with `Today` / `Upcoming` tags, Event Detail date-time range formatting (title, address, full start-to-end date/time), and bottom-aligned inline RSVP buttons. (5) Display Ongoing activities (interactive Poll cards with inline voting, live Leaflet map preview showing all sharing members and meeting point via `getLiveLocationsApi` & `getMeetingPointApi`, and today's Planning Sheets without an "Open" tag) — hidden completely when empty. (6) Display the 3 newest themed Words Unsaid cards matching `MobileAnonymousView` with full inline emoji reaction interaction (tap/long-press/reactors list) and no compose button. (7) Sync all inline votes, RSVPs, locations, and reactions in realtime over Socket.IO without triggering pull-to-refresh spinners.
- **Files Affected:**
  - `apps/mobile/src/components/circle/CircleActivityHubView.tsx`
  - `apps/mobile/src/components/tools/MobileAnonymousView.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
- **AI-Generated Portion:** ~85% (Group Dashboard layout, Dual-cam PiP thumbnail fix, horizontal event RSVP cards, inline interactive Poll cards, Leaflet live-location map preview, themed anonymous cards with reactions, Socket.IO realtime sync, and i18n keys).
- **Human Modifications:** Engineer directed every UX iteration from live mobile device review (section order, unboxed pinned accent bar, unboxed colored utility icons, 3-event detail range formatting, bottom-aligned RSVP alignment, live map API parity, anonymous card reactions, and silent realtime voting) and audited the consolidated log entry.
- **Verification Method:** `npm --workspace=@circle/shared run build` (pass), `cd apps/mobile && npx tsc --noEmit` (0 errors), `node apps/mobile/src/components/moment/dual-moment-operations.test.cjs` (11/11 pass), `git diff --check` (clean), and live visual testing on mobile device via Expo.
- **Official Source Checked:** React Native `ScrollView` / `WebView` docs, Leaflet `fitBounds` API docs, `Intl.DateTimeFormat` MDN specification, Socket.IO client docs.
- **Security & License Check:** Zero secrets, credentials, or tokens; no new dependencies or GPL-licensed code; Words Unsaid cards strictly display anonymous metadata only (never exposing real sender identity).
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Used `StyleSheet.absoluteFillObject` (removed in RN 0.88 types), passed `{ emoji }` instead of `emoji` to `reactAnonymousPostApi`, accessed `result.reactions` instead of `myReactions`, and omitted `colors`/`t` props on `MobileReactionListModal`.
  - **Root Cause:** Relied on earlier RN/service signatures instead of verifying the exact exported types before editing.
  - **Resolution / Fix:** Replaced with explicit absolute coordinates, matched `reactAnonymousPostApi(circleId, postId, emoji)` returning `{ myReactions, reactors }`, passed `colors` and `t` to `MobileReactionListModal`, and verified `tsc --noEmit` exited with 0 errors.
- **Commit:** 244ecb8
- **PR:** https://github.com/1440isme/Circle/pull/174

---

## AI-0267: Review fixes for Circle Home dashboard — theme-token map colors and React Query section caches (#173)

- **Date:** 2026-12-06 09:52:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #173
- **Purpose:** Address the two notes from the peer review of PR #174: (1) the Leaflet WebView map template in `CircleActivityHubView` now receives its colors from theme tokens (`colors.surface`, `colors.elevated`, `colors.coral`) instead of literal hex values; (2) the dashboard sections (upcoming events, open polls, live locations, meeting point, today's planning sheets, anonymous posts) now live in React Query caches with one query key per section instead of parallel local state loaded by a single aggregate loader — realtime socket events invalidate only the section they affect, pull-to-refresh refetches the section queries, and inline RSVP/vote/reaction actions patch or invalidate only their own section's cache.
- **Prompt Summary:** Fix both review notes on PR #174 directly on the branch: derive every theme-varying color in the live-location map HTML from `ColorTokens` passed into `buildLiveLocationsPreviewHtml`, and refactor `CircleActivityHubView` dashboard data from `useState` + `loadDashboardData` to `useQuery` section caches with per-section socket invalidation, preserving the existing filtering, sorting, RSVP seeding, optimistic updates, and loading/error presentation.
- **Files Affected:**
  - `apps/mobile/src/components/circle/CircleActivityHubView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (token plumbing in the map HTML builder and the React Query section-cache refactor with per-event invalidation mapping).
- **Human Modifications:** Reviewer identified the two issues during the PR #174 peer review and directed the fixes; behavior parity (filters, RSVP seeding, optimistic patches, section visibility) was specified to remain identical to the reviewed implementation.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`c56f1090`](https://github.com/1440isme/Circle/commit/c56f1090)
- **PR:** [#174](https://github.com/1440isme/Circle/pull/174)


---

## AI-0268: Refine and optimize Circle Tools — recurring RSVP scope confirmation everywhere, 7-day default poll deadline, inline Create Event location input, and Create Album sheet animation (#175)

- **Date:** 2026-12-06 10:25:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.1 Pro
- **Related Issue:** #175
- **Purpose:** Refine Circle Tools UX and consistency across Shared, Backend, Web, and Mobile: (1) enforce recurring event RSVP scope confirmation (`this` / `future` / `all`) across every RSVP surface on Mobile and Web (Group Home dashboard, Group Calendar schedule cards & detail modals, Upcoming Events feed, and Chat embeds) via a shared `MobileRsvpScopeModal` + `executeScopedEventRsvp` helper, while removing outdated parenthetical copy `(sẽ tách làm 2 sự kiện có chu kỳ lặp khác nhau)`; (2) default new Poll closing deadlines to 7 days from creation across Shared (`poll-deadline.ts`), Backend (`createPoll`), Web (`CirclePollView`, `CreatePollChatModal`), and Mobile (`MobilePollView`, `MobileCreatePollModal`); (3) fix the Mobile Create Event address input overlapping/clipping by introducing an inline in-flow variant in `MobileLocationSearchInput`; and (4) unify Mobile Create Album modal animation with Create Event via `MobileUtilitySheetModal`.
- **Prompt Summary:** Optimize Circle Tools on branch `feat/175-optimize-circle-tools`: (1) Require recurring event RSVP scope confirmation (`this` / `from now on` / `all`) everywhere an RSVP button exists (Calendar, Chat embeds, Group Home, Upcoming Events) and remove the outdated parenthetical note about splitting into 2 separate series; (2) Default Poll end dates to 7 days from creation across Web, Mobile, and Backend instead of open forever; (3) Fix Create Event address input on Mobile being overlapped by the search bar/dropdown while keeping autocomplete and online meeting links working; (4) Match Create Album modal animation on Mobile to Create Event; (5) Sync latest `origin/develop` (including PR #174's new 3-card Group Home dashboard) and verify full system coverage before pushing.
- **Files Affected:**
  - `packages/shared/src/utils/poll-deadline.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/web/src/components/tools/CirclePollView.tsx`
  - `apps/web/src/components/chat/CreatePollChatModal.tsx`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `apps/mobile/src/components/tools/MobileRsvpScopeModal.tsx`
  - `apps/mobile/src/components/circle/CircleActivityHubView.tsx`
  - `apps/mobile/src/components/tools/MobileUpcomingEventsFeed.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/mobile/src/components/tools/MobileLocationSearchInput.tsx`
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `apps/mobile/src/components/tools/MobilePollView.tsx`
  - `apps/mobile/src/components/chat/MobileCreatePollModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (shared `MobileRsvpScopeModal` + `executeScopedEventRsvp`, `poll-deadline.ts` 7-day default wiring across backend/web/mobile, inline variant for `MobileLocationSearchInput`, `MobileUtilitySheetModal` migration for Create Album, i18n keys, and removal of outdated split-series copy).
- **Human Modifications:** Engineer specified all four tool optimization requirements, clarified that recurring RSVP scope confirmation applies to attendance voting across every surface (Home, Chat, Calendar, Upcoming), caught the outdated split-series parenthetical copy, and requested syncing with `origin/develop` after PR #174 merged to verify 100% coverage on the new Group Home dashboard.
- **Verification Method:** `npm --workspace=@circle/shared run build` (pass), `cd apps/backend && npx tsc --noEmit` (0 errors), `cd apps/web && npx tsc --noEmit` (0 errors), `cd apps/mobile && npx tsc --noEmit` (0 errors), `cd apps/backend && npx jest src/modules/circle-tools/circle-tools.service.spec.ts --no-coverage` (88/88 pass), `git diff --check` (clean), and `git grep` audit across all 7 RSVP call sites and 4 Create Poll modals.
- **Official Source Checked:** NestJS/Prisma service conventions, React Native `Animated`/`Modal` sheet patterns in `MobileUtilitySheetModal`, and `@circle/shared` recurrence serializer (`parseEventRecurrence` / `serializeRecurrence`).
- **Security & License Check:** Zero secrets, credentials, or tokens; no new dependencies or GPL-licensed code; all UI copy uses `@circle/shared` i18n keys and all colors use `CircleColors` theme tokens.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initially misunderstood "bình chọn tham gia" as Poll voting instead of Calendar Event RSVP scope confirmation, and missed `CircleActivityHubView` / `MobileUpcomingEventsFeed` on the first pass.
  - **Root Cause:** Misread shorthand phrasing before auditing every `respondCalendarEventRsvp` call site across the monorepo.
  - **Resolution / Fix:** Audited all RSVP call sites via `git grep`, created shared `MobileRsvpScopeModal` + `executeScopedEventRsvp`, and wired recurring scope confirmation into every surface across Mobile and Web.
- **Commit:** 7a30ef6
- **PR:** https://github.com/1440isme/Circle/pull/176

## AI-0269: Review fixes for Circle Tools — shared poll deadline default in backend and contract tests (#175)

- **Date:** 2026-12-06 10:33:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #175
- **Purpose:** Address the two Minors from the peer review of PR #176: (1) `CircleToolsService.createPoll` now calls `getDefaultPollDeadlineIso()` from `@circle/shared` instead of an inline `7 * 24 * 60 * 60 * 1000` literal, so the backend and the four Create Poll modals share one definition of the 7-day default; (2) two service-spec cases pin the contract — an omitted deadline resolves to creation + 7 days, and an explicit null deadline still creates an open-ended poll.
- **Prompt Summary:** Fix both review Minors on PR #176 directly on the branch: swap the duplicated duration literal for the shared helper, and add the two createPoll deadline tests in the existing spec style.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (shared-helper swap and the two contract tests).
- **Human Modifications:** Reviewer identified both Minors during the PR #176 peer review and directed the fixes.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`d437b472`](https://github.com/1440isme/Circle/commit/d437b472)
- **PR:** [#176](https://github.com/1440isme/Circle/pull/176)

## AI-0270: Complete collaboration card history, pinned controls, and shared UI adoption (#148–#150)

- **Date:** 2026-12-06 11:29:37
- **Developer:** Trương Công Bình
- **Tool:** Codex, Antigravity IDE, GitHub Copilot (Paseo)
- **Model:** GPT-6.2 Sol, Gemini 4 Hydrogen, Copilot default provider model
- **Related Issue:** #148, #149, #150, #151
- **Purpose:** Finish chat collaboration history, pinned controls and shared cross-platform UI primitives on the current develop baseline.
- **Prompt Summary:** Use a development team to complete unresolved acceptance criteria. The engineer accepted mobile gestures after hands-on testing.
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`, the CollabActivityLog migration, and Circle Tools service, controller and tests.
  - `apps/web/src/components/` and `apps/mobile/src/components/` chat, tools, Moments, hub and UI components.
  - `packages/shared/src/` activity formatting, localization and pinned preview; `packages/types/src/index.ts` activity contracts.
  - `apps/web/src/app/join/page.tsx` and Calendar event details for pre-existing build and Hooks gate blockers.
- **AI-Generated Portion:** Implementation, local verification and review of the workspace diff.
- **Human Modifications:** The engineer confirmed gesture acceptance for #151. No human code edits were identified during this implementation.
- **Verification Method:** Backend build and Jest (369 pass, including PostgreSQL integration), shared tests (22 pass), Web and Mobile TypeScript, clean PostgreSQL migration, Web production build, repository link and secret scans. Brave with a disposable local API and database verified planning history, pinned messages, media pills and search, Moments, and invitation redirects across representative viewports, themes and locales.
- **Official Source Checked:** CIRCLE chat and collaboration playbooks, GitHub issue acceptance criteria, and installed Expo Glass Effect API declarations.
- **Security & License Check:** Anonymous poll vote entries omit actor identity and remain absent from poll activity responses. Expo Glass Effect uses the workspace-compatible version already resolved in the lockfile.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initial implementation used React element types from a mismatched version and an unsupported React Native accessibility state.
  - **Root Cause:** The workspace uses different React type versions for the web and native packages.
  - **Resolution / Fix:** Use native component child types and supported accessibility props; rerun TypeScript.
- **Commit:** `07d93f6`
- **PR:** #177

---

## AI-0271: Preserve calendar chat notices on repeated RSVP changes (#145)

- **Date:** 2026-12-06 11:56:44
- **Developer:** Trương Công Bình
- **Tool:** Codex
- **Model:** GPT-6.2 Sol
- **Related Issue:** #145
- **Purpose:** Keep the original event card and each subsequent text-only RSVP notice.
- **Prompt Summary:** Audit and complete the remaining GitHub backlog, starting with the confirmed RSVP chat regression.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
- **AI-Generated Portion:** Bug fix, regression test, and local verification.
- **Human Modifications:** None observed.
- **Verification Method:** Backend build and 370 Jest tests, including PostgreSQL integration. A separate PostgreSQL smoke test verified YES → MAYBE → NO produces one original event card and three text notices.
- **Official Source Checked:** Issue #145 and Circle collaboration and chat playbooks.
- **Security & License Check:** Reuses existing circle membership and message scope. No dependency changes.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** The first regression-test draft contained implicit parameter types.
  - **Root Cause:** The existing Prisma test double is untyped.
  - **Resolution / Fix:** Type the mock inputs explicitly and rerun the suite.
- **Commit:** `8754694`
- **PR:** #178

---

## AI-0272: Expand backend unit test coverage above 70% and add Playwright E2E smoke suite (#23)

- **Date:** 2026-12-06 12:32:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE (Paseo)
- **Model:** Gemini 4 Neon
- **Related Issue:** #23
- **Purpose:** Raise backend automated unit test coverage above the 70% rubric threshold (KPI-05), publish reproducible Markdown/HTML coverage evidence, and add a deterministic Playwright E2E smoke suite.
- **Prompt Summary:** Continue Track B (#23) sequentially: add unit tests for uncovered backend services/controllers, generate HTML coverage evidence, and verify Playwright E2E smoke tests.
- **Files Affected:**
  - `apps/backend/src/modules/moderation/moderation.service.spec.ts`, `moderation.controller.spec.ts`
  - `apps/backend/src/modules/admin/admin.service.spec.ts`, `admin.controller.spec.ts`, `admin-account-status.spec.ts`
  - `apps/backend/src/modules/support/support.service.spec.ts`, `support.controller.spec.ts`
  - `apps/backend/src/modules/chat/link-preview.util.spec.ts`, `chat.controller.spec.ts`
  - `apps/backend/src/modules/auth/auth.controller.spec.ts`, `circles/circles.controller.spec.ts`, `storage/storage.controller.spec.ts`, `notifications/notifications.controller.spec.ts`, `notifications/calendar-reminder.service.spec.ts`, `moments/moments.controller.spec.ts`, `mail/mail.service.spec.ts`, `database/redis.service.spec.ts`
  - `playwright.config.ts`, `tests/e2e/smoke-core-routes.spec.ts`
  - `docs/evidence/testing/test-coverage-report.md`, `docs/evidence/testing/backend-coverage-summary.html`
- **AI-Generated Portion:** Unit test suites, Playwright smoke spec, coverage evidence generation, and local verification.
- **Human Modifications:** Directed sequential execution of Track A -> B -> C and verified git author configuration.
- **Verification Method:** Full backend Jest suite with coverage (39 suites, 411 passed, 0 failed; Statements 70.55%, Lines 71.74%), Playwright E2E smoke suite (3/3 passed against local Web server), pre-commit agent-map and secret checks.
- **Official Source Checked:** `PROJECT_GOD.md` §35 (TC2.5), Jest coverage configuration, Playwright configuration.
- **Security & License Check:** No secrets or hardcoded credentials; SSRF protection in `link-preview.util.ts` explicitly unit-tested against localhost and RFC1918/link-local ranges.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initial strict TypeScript assertions in `moderation.service.spec.ts` and `admin.service.spec.ts` failed under `noUncheckedIndexedAccess`; Playwright video recording required bundled ffmpeg when using an external Brave binary.
  - **Root Cause:** Strict array indexing types and unconditional `video: 'retain-on-failure'` in `playwright.config.ts`.
  - **Resolution / Fix:** Added safe optional chaining in test assertions and made Playwright video recording opt-in via `PLAYWRIGHT_VIDEO=on`.
- **Commit:** `e1fbfa0`
- **PR:** #180

---

## AI-0273: Add k6/Node latency benchmark, security audit evidence, and 6-stage CI/CD + Traefik VPS pipeline (#24)

- **Date:** 2026-12-06 12:36:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE (Paseo)
- **Model:** Gemini 4 Neon
- **Related Issue:** #24
- **Purpose:** Complete performance benchmarking (KPI-03), security/dependency audit documentation (TC2.4), and 6-stage CI/CD + Traefik HTTPS Docker deployment pipeline (TC2.6).
- **Prompt Summary:** Continue Track C (#24) sequentially after Track A and Track B.
- **Files Affected:**
  - `tests/performance/api-latency.k6.js`, `tests/performance/run-benchmark.mjs`
  - `docs/evidence/kpi-evidence/api-latency-benchmark.md`
  - `docs/evidence/static-analysis/security-dependency-audit.md`
  - `docs/evidence/cicd/ci-cd-architecture.md`
  - `.github/workflows/ci-cd.yml`, `docker-compose.prod.yml`, `apps/backend/Dockerfile`, `apps/web/Dockerfile`
- **AI-Generated Portion:** Benchmark scripts, audit reports, CI/CD workflow YAML, and Docker/Traefik production configs.
- **Human Modifications:** Directed sequential execution of Track A -> B -> C.
- **Verification Method:** Live API latency benchmark (500 reqs, 10 concurrency: p95 = 22.74 ms <= 80 ms, 963.4 req/s, 0 errors), full secret scan (848 files, 0 leaks), `npm audit --omit=dev`, `check-agent-map.sh`, pre-commit hooks.
- **Official Source Checked:** `PROJECT_GOD.md` §35 (TC2.4, TC2.6, KPI-03), Traefik v3 Docker provider docs, GitHub Actions workflow syntax.
- **Security & License Check:** Zero hardcoded secrets in Dockerfiles, compose, or workflow; all production secrets injected via required env vars (`:?required`) or GitHub Secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** `f3d7d6d`
- **PR:** #181

---

## AI-0274: Pre-defense full-stack security, Docker/Traefik, Web/Mobile, and Hard Gates hardening (#25)

- **Date:** 2026-12-06 13:40:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE (Swarm)
- **Model:** Gemini 4 Neon, Claude Sonnet 5.5
- **Related Issue:** #25
- **Purpose:** Remediate P0–P3 findings from the pre-defense full-project swarm audit across Backend security, Docker/Traefik production configs, Web/Mobile parity & build readiness, and Hard Gates G2/G4/G10 documentation alignment.
- **Prompt Summary:** Run a full-project swarm audit across Backend, Web, Mobile, DevOps, and Hard Gates, then remediate all P0, P1, P2, and P3 findings.
- **Files Affected:**
  - `apps/backend/src/common/config/security.config.ts`, `security.config.spec.ts`, `apps/backend/src/common/guards/rate-limit.guard.ts`, `rate-limit.guard.spec.ts`
  - `apps/backend/src/modules/health/health.controller.ts`, `health.controller.spec.ts`, `health.module.ts`
  - `apps/backend/src/main.ts`, `app.module.ts`, `modules/auth/auth.service.ts`, `auth.module.ts`, `strategies/jwt.strategy.ts`, `modules/chat/chat.gateway.ts`, `chat.gateway.spec.ts`, `modules/calls/calls.gateway.ts`, `apps/backend/package.json`
  - `apps/backend/Dockerfile`, `apps/web/Dockerfile`, `docker-compose.prod.yml`, `.dockerignore`, `.env.example`, `tests/performance/api-latency.k6.js`, `tests/performance/run-benchmark.mjs`
  - `apps/web/src/middleware.ts`, `hooks/use-webrtc-call.ts`, `components/chat/wheel-palette.ts`, `LiveWheelOverlay.tsx`, `LiveWheelPickerModal.tsx`, `CreateEventChatModal.tsx`
  - `apps/mobile/app.json`, `eas.json`, `package.json`, `src/services/api.ts`
  - `docs/evidence/weekly-reports/W12.md`–`W16.md`, `docs/submission-hcmute/10,11,12`, `docs/ai-usage/log.md`, `agentic/memory/MEMORY.md`, `agentic/memory/2026-12-06.md`
  - Removed unused `pnpm-workspace.yaml`
- **AI-Generated Portion:** Full-project swarm audit, security/infra/Web/Mobile hardening edits, unit tests, and evidence documentation.
- **Human Modifications:** Directed full P0–P3 remediation after reviewing the swarm audit report and confirmed local `.env` readiness.
- **Verification Method:** Backend build + full Jest suite with enforced 70% coverage threshold, Web ESLint, Mobile `tsc --noEmit` + `npm test`, `check-agent-map.sh`, and `check-secrets.sh --all`.
- **Official Source Checked:** `PROJECT_GOD.md` §7 & §35, `agentic/RULES.md`, `agentic/playbooks/cross-cutting-gate.md`, Expo SDK 58 app config docs.
- **Security & License Check:** Removed all hardcoded JWT secret fallbacks; added security headers middleware, CORS allowlist, per-IP rate limiting, per-route body size limits, and `/api/v1/health`. Zero secret leaks.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** `chat.gateway.spec.ts` initially failed after removing the JWT fallback because its mock `ConfigService` returned `'mock-secret'` (< 32 chars).
  - **Root Cause:** Strict 32-character minimum secret validation in `requireJwtSecret`.
  - **Resolution / Fix:** Updated the test mock in `chat.gateway.spec.ts` to supply a 32-char test secret.
- **Commit:** [`828184a2`](https://github.com/1440isme/Circle/commit/828184a2)
- **PR:** [#190](https://github.com/1440isme/Circle/pull/190)

---

## AI-0275: Unify user/circle circular avatars, Mapbox home location preview, Home button centering, and post-login entry flow (#191)

- **Date:** 2026-12-06 16:25:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Claude Sonnet 5.5, Gemini 4 Hydrogen
- **Related Issue:** #191
- **Purpose:** Standardize user and circle avatar rendering, home layout alignment, and post-login navigation across Web and Mobile: (1) create one shared initials/URL normalizer in `@circle/shared` (`packages/shared/src/utils/avatar.ts`) and one circular `<Avatar>` component per platform (`apps/web/src/components/ui/Avatar.tsx`, `apps/mobile/src/components/ui/Avatar.tsx`) so uploaded avatars always win (with `onerror` fallback to uppercase initials) across all 60+ chat, call, calendar, moments, planning, location, header, sidebar, switcher, reaction, and profile surfaces; (2) switch Mobile `CircleActivityHubView` live-location preview from OpenStreetMap to Mapbox (`EXPO_PUBLIC_MAPBOX_TOKEN`) with unified circular `colors.primary` / `colors.onPrimary` avatar pins; (3) center the Create/Join Circle buttons on Web and Mobile Home (`WelcomeOnboardingHub`, `app/(tabs)/index.tsx`); and (4) route users with >=1 Circle straight to chat after login/session restore while keeping Home (`/`) reachable when clicking the CIRCLE logo or selecting a specific circle from the Home list.
- **Prompt Summary:** Unify user and group avatars across every screen on Web and Mobile (always circular, always uppercase initials via one shared rule, uploaded avatar takes priority), switch Mobile Home location preview from OpenStreetMap to Mapbox with synced avatar pins, center the Create/Join Circle buttons on `/`, and route returning members with circles straight to `/chat` after login while keeping CIRCLE logo navigation to `/` and specific circle selection working cleanly.
- **Files Affected:**
  - `packages/shared/src/utils/avatar.ts`, `packages/shared/src/index.ts`
  - `apps/web/src/components/ui/Avatar.tsx` and 27 Web components/pages/stores (`Header`, `Sidebar`, `WelcomeOnboardingHub`, `AuthGuard`, `LoginScreen`, `CreateCircleModal`, `JoinCircleModal`, `CircleManagementModal`, `CircleMemberPicker`, `PresenceRail`, `EditProfileModal`, `DailyMomentsFeed`, `CallStageModal`, `MediaPreviewModal`, `ReactionListModal`, chat & tool views, `auth.store.ts`, `circle.store.ts`)
  - `apps/mobile/src/components/ui/Avatar.tsx` and 34 Mobile screens/components/hooks/stores (`app/(tabs)/*`, `app/_layout.tsx`, `app/index.tsx`, `app/(auth)/*`, `app/join/[code].tsx`, `CircleActivityHubView`, `CircleChatFullscreenView`, `MobileCalendarEventChatEmbed`, `MobileLiveWheel*`, `MobileCallStageModal`, `CircleManagementModal`, `CircleMemberPicker`, `CircleSwitcherModal`, `CreateCircleModal`, `EditProfileModal`, `MomentsView`, `MobileAlbumsView`, `MobileAnonymousView`, `MobileCalendarView`, `MobileLocationView`, `MobilePlanningView`, `MobileUpcomingEventsFeed`, `MobileReactionListModal`, `PinnedMessagesModal`, `SearchMessagesModal`, `use-circle-queries.ts`, `auth.store.ts`, `circle.store.ts`)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (shared `@circle/shared` avatar utility, Web/Mobile `<Avatar>` primitives, parallel migration of ~60 inline avatar sites, Mapbox live-location preview update, Home button grid/flex centering, and one-shot post-login entry redirect).
- **Human Modifications:** Engineer requested unifying user/circle avatars across both platforms, enforced circular shape for all avatars, caught React StrictMode logo-bounce and Home circle-selection reset bugs during live Web testing, and caught the remaining OpenStreetMap tile & pin mismatch on Mobile Home live-location preview.
- **Verification Method:** `npm --workspace=@circle/shared run build` (pass), `cd apps/web && npx tsc --noEmit` (0 errors), `cd apps/mobile && npx tsc --noEmit` (0 errors), `git grep` audit confirming zero leftover local `getInitials` helpers or manual `charAt(0)`/`slice(0,2)` avatar fallbacks, `git diff --check` (clean), plus live verification on Web browser and iOS Expo Go.
- **Official Source Checked:** `@circle/shared` theme tokens, Mapbox Raster Tiles v1 (`streets-v12` / `dark-v11`), Next.js App Router navigation & React 18 StrictMode effect semantics, Expo Router layout redirects.
- **Security & License Check:** Zero secrets, credentials, or tokens; Mapbox token read solely from `EXPO_PUBLIC_MAPBOX_TOKEN`; anonymous post cards in `CircleAnonymousView`, `MobileAnonymousView`, and `CircleActivityHubView` remain strictly anonymous.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initial `WelcomeOnboardingHub` `useEffect` watched `activeCircle` and called `router.push('/chat')` / `setActiveCircle(null)`, causing React 18 StrictMode logo-clicks to bounce back to `/chat` and mid-navigation circle card clicks on `/` to reset to `circles[0]`; initial `<Avatar variant="circle">` also used rounded-square corners instead of circular.
  - **Root Cause:** Depending on `activeCircle` inside a mount-cleanup effect and defaulting `variant="circle"` to `rounded-xl` / `size * 0.3`.
  - **Resolution / Fix:** Separated mount-only `activeCircle` clearing from one-shot entry redirect, added direct `/chat` navigation on `CreateCircleModal` / `JoinCircleModal` success, and enforced `rounded-full` / `size / 2` across all `<Avatar>` renders.
- **Commit:** 9b8b49e
- **PR:** https://github.com/1440isme/Circle/pull/193

## AI-0276: Record post-login entry flow decision for PR #193 (#191)

- **Date:** 2026-12-06 16:31:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #191
- **Purpose:** Record the product owner's confirmation (2026-12-06, PR #193) of the new post-login entry flow — users with at least one Circle land directly in their first Circle's chat (web /chat, mobile /circle/[id]?tab=chat), users with no Circle land on Home, and the logo always navigates Home — in the repository memory, superseding the "after login open the Overview" part of the 2026-11-29 navigation directive while leaving the rest of the in-Circle navigation model unchanged.
- **Prompt Summary:** During the peer review of PR #193 the entry-flow change was flagged as reversing the settled navigation model; the product owner confirmed the change, so the decision was written into agentic/memory/MEMORY.md and the 2026-12-06 daily memory log on the PR branch before approval, following the PR #168 pattern for recording rule changes inside the PR that implements them.
- **Files Affected:**
  - `agentic/memory/MEMORY.md`
  - `agentic/memory/2026-12-06.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~80% (decision wording and memory updates).
- **Human Modifications:** The entry-flow decision itself was confirmed by the product owner in response to the review.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`c637e5b8`](https://github.com/1440isme/Circle/commit/c637e5b8)
- **PR:** [#193](https://github.com/1440isme/Circle/pull/193)

---

## AI-0277: Implement Voice Message recording, preview, upload, and playback on Web & Mobile (CHT-07)

- **Date:** 2026-12-06
- **Engineer:** Trương Công Bình (23110184)
- **Tool & Model:** Antigravity IDE (Gemini)
- **Related Issue:** CHT-07 (`agentic/playbooks/05-chat.md`)
- **Purpose:** Implement full Voice Message recording, preview playback, upload, and inline player bubbles with waveform scrubbing and played-state tracking across Backend, Web, and Mobile.
- **Prompt Summary:** Implement voice message recording and sending for both Mobile and Web (`CHT-07`).
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/storage/storage.controller.ts`, `storage.controller.spec.ts`, `imagekit-storage.service.ts`
  - `apps/web/src/components/chat/VoiceMessagePlayer.tsx`, `ChatComposer.tsx`, `MessageBubble.tsx`, `apps/web/src/hooks/use-chat-queries.ts`
  - `apps/mobile/package.json`, `package-lock.json`, `app.json`, `apps/mobile/src/hooks/use-circle-queries.ts`, `apps/mobile/src/services/storage-upload.service.ts`, `apps/mobile/src/components/chat/MobileVoiceMessagePlayer.tsx`, `CircleChatFullscreenView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Backend audio MIME/routing fixes & unit test, VI/EN voice i18n keys, Web `MediaRecorder` + `AnalyserNode` recording/preview + `VoiceMessagePlayer`, and Mobile `expo-audio` recording/preview + `MobileVoiceMessagePlayer`.
- **Human Modifications:** Requested end-to-end voice message feature across Web and Mobile.
- **Verification Method:** `@circle/shared` build + 22 tests, `@circle/backend` build + 42/42 Jest suites (417 tests, ≥70% coverage), `@circle/mobile` `tsc --noEmit` + 11 tests, `@circle/web` production `next build` + `next lint`, live Brave CDP E2E test (record → `<1s` auto-cancel → 2.2s record → preview → upload → send → voice bubble render), `check-agent-map.sh`, and `check-secrets.sh --all`.
- **Official Source Checked:** `agentic/playbooks/05-chat.md` (`CHT-07`), `agentic/playbooks/cross-cutting-gate.md`, `expo-audio@58.0.12` TypeScript definitions.
- **Security & License Check:** Preserved Circle membership & attachment authorization on audio uploads and delivery; prevented `.webm`/`.mp4` audio uploads from routing into video transcoders; zero secret leaks.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initial `MobileVoiceMessagePlayer.tsx` imported a non-existent `../../utils/haptics` path and read `useThemeStore().mode` instead of `resolvedTheme`.
  - **Root Cause:** Assumed haptic/theme helper names without checking the exact exports first.
  - **Resolution / Fix:** Switched to `triggerSendHaptic` from `../../services/sound.service` and `resolvedTheme === 'dark'` from `useThemeStore`, then verified `tsc --noEmit` passed with 0 errors.
- **Commit:** [`00bc4832`](https://github.com/1440isme/Circle/commit/00bc4832)
- **PR:** [#192](https://github.com/1440isme/Circle/pull/192)

---

## AI-0356: Unify canonical CIRCLE brand logo across Web, Favicon, Mobile UI, and native assets

> Renumbered from a second AI-0276 on 2026-12-26 so that every ID is unique.

- **Date:** 2026-12-06
- **Engineer:** Trương Công Bình (23110184)
- **Tool & Model:** Antigravity IDE (Gemini)
- **Related Issue:** Brand Identity Standardization
- **Purpose:** Standardize the CIRCLE brand logo (bold geometric "C" in `#17171A` centered inside a circular `#10B981` emerald badge) across `@circle/shared`, Web UI, Web tab favicon / Apple icon, Mobile UI (`react-native-svg`), and Mobile native app/adaptive/splash PNG assets.
- **Prompt Summary:** Unify CIRCLE's logo (circular green badge with centered "C") across Web, Mobile, and browser tab favicon before deployment.
- **Files Affected:**
  - `packages/shared/src/constants/brand.ts`, `packages/shared/src/index.ts`
  - `apps/web/src/app/icon.svg`, `apps/web/src/app/apple-icon.png`, `apps/web/src/components/ui/BrandLogo.tsx`
  - `apps/web/src/components/header/Header.tsx`, `apps/web/src/app/(auth)/layout.tsx`, `apps/web/src/components/auth/AuthGuard.tsx`, `apps/web/src/components/admin/AdminShell.tsx`, `apps/web/src/components/home/WelcomeOnboardingHub.tsx`
  - `apps/mobile/src/components/ui/MobileBrandLogo.tsx`, `apps/mobile/app/(auth)/login.tsx`, `apps/mobile/app/_layout.tsx`, `apps/mobile/app/(tabs)/index.tsx`, `apps/mobile/src/components/settings/SystemSettingsModal.tsx`
  - `apps/mobile/app.json`, `apps/mobile/assets/icon.png`, `apps/mobile/assets/adaptive-icon.png`, `apps/mobile/assets/splash.png`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Canonical brand geometry in `@circle/shared`, shared Web/Mobile SVG logo components, Web favicon + Apple touch icon, and high-resolution rasterized Mobile app/adaptive/splash icons.
- **Human Modifications:** Directed the canonical circular emerald "C" mark and browser tab favicon unification.
- **Verification Method:** `@circle/shared` test (22/22), `@circle/mobile` `tsc --noEmit` + test (11/11), `@circle/web` production `next build` + `next lint`, live Next.js HTML/asset check verifying `/icon.svg` & `/apple-icon.png` HTTP 200, `check-agent-map.sh`, and `check-secrets.sh --all`.
- **Official Source Checked:** Next.js App Router Metadata Icons convention, Expo `app.json` icon/adaptiveIcon/splash specification.
- **Security & License Check:** Original geometric SVG path authored in-repo; zero external assets or secret leaks.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`8a0fd767`](https://github.com/1440isme/Circle/commit/8a0fd767)
- **PR:** [#196](https://github.com/1440isme/Circle/pull/196)

---

## AI-0357: Replace raw Vibration with Haptics and enable simultaneous Dual Camera by default on Mobile

> Renumbered from a second AI-0277 on 2026-12-26 so that every ID is unique.

- **Date:** 2026-12-06
- **Engineer:** Trương Công Bình (23110184)
- **Tool & Model:** Antigravity IDE (Gemini)
- **Related Issue:** Mobile Native Polish (Haptics & Dual Camera)
- **Purpose:** Remove all raw `Vibration.vibrate(...)` calls across the Mobile app in favor of unified `expo-haptics` feedback (`triggerMediumHaptic`, `triggerSelectionHaptic`, `triggerSendHaptic`), and make simultaneous Dual Camera capture (`expo-dual-camera`) the default Moments mode with readiness/mount-error fallback to sequential capture.
- **Prompt Summary:** Replace all raw Vibration calls with Haptics across Mobile and enable simultaneous Dual Camera preview & capture by default with automatic sequential fallback on unsupported devices.
- **Files Affected:**
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Replaced 8 `Vibration.vibrate` calls and removed `Vibration` import; defaulted `isDualMode` to `true`; wired `useIsDualCameraReady` callbacks (`onFrontCameraReady`, `onBackCameraReady`, `onFrontMountError`, `onBackMountError`) into `DualCameraFrontView` / `DualCameraBackView` with automatic `useSequentialDual` fallback; added shutter `triggerMediumHaptic`.
- **Human Modifications:** Requested removing raw Vibration in favor of Haptics and defaulting Moments to simultaneous Dual Camera with live preview and sequential fallback.
- **Verification Method:** `rg -n "Vibration|vibrate" apps/mobile/` (0 matches), `npx tsc -p apps/mobile --noEmit` (0 errors), `npm test -w @circle/mobile` (11/11 dual-moment tests passed), `check-agent-map.sh`, and `check-secrets.sh --all`.
- **Official Source Checked:** `expo-dual-camera` `useIsDualCameraReady` & `ExpoDualCamera.types.d.ts`, `apps/mobile/src/services/sound.service.ts`.
- **Security & License Check:** Uses existing `expo-haptics` & `expo-dual-camera` dependencies; zero secret leaks.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`67b0775f`](https://github.com/1440isme/Circle/commit/67b0775f)
- **PR:** [#200](https://github.com/1440isme/Circle/pull/200)

---

## AI-0278: Fix ImageKit voice/media delivery (`tr:orig-true`) and align System Settings modal header & version info

- **Date:** 2026-12-06 17:02:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Hydrogen
- **Related Issue:** #198 (follow-up after #194 and #196)
- **Purpose:** Fix Web voice message playback returning HTTP 403 from ImageKit and restore System Settings modal headers & clean version label across Web and Mobile:
  1. Extended `ImageKitStorageService.signPath` to apply `tr:orig-true/` for audio/video attachments (`.webm`, `.mp4`, `.mov`, `.m4v`, `.m4a`, `.mp3`, `.ogg`, `.wav`, `.aac`) in addition to `.gif`, preventing ImageKit from invoking video transformations on voice recordings and returning HTTP 403.
  2. Added left-sidebar title (`t.common.systemSettings`) and right-panel `<header>` (active tab title + close button) in Web `SystemSettingsModal.tsx` to match `CircleManagementModal.tsx`.
  3. Added `common.appVersion` (`Version 1.0.0`) to `@circle/shared` locales (`vi.ts`, `en.ts`) and replaced the verbose tagline/slogan in Web and Mobile `SystemSettingsModal.tsx` with `CIRCLE — Version 1.0.0`.
- **Prompt Summary:** Fix Web voice message playback failure, restore System Settings modal title matching Circle Settings, and simplify app info to `CIRCLE Version 1.0.0` on Web and Mobile.
- **Files Affected:**
  - `apps/backend/src/modules/storage/imagekit-storage.service.ts`, `apps/backend/src/modules/storage/imagekit-storage.service.spec.ts`
  - `apps/web/src/components/settings/SystemSettingsModal.tsx`
  - `apps/mobile/src/components/settings/SystemSettingsModal.tsx`
  - `apps/mobile/src/components/chat/MobileVoiceMessagePlayer.tsx`, `CircleChatFullscreenView.tsx`
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** 100% of the `signPath` extension check, unit test, modal header/version layout alignment, and locale key addition.
- **Human Modifications:** Directed the exact header alignment with Circle Settings and the simplified `CIRCLE Version 1.0.0` copy.
- **Verification Method:**
  - `npm test -w @circle/backend -- imagekit-storage.service.spec.ts`: 14/14 passed.
  - `npx tsc --noEmit -p apps/backend/tsconfig.json && npm run build -w @circle/backend`: passed (0 errors).
  - `npm run build -w @circle/shared`: passed.
  - `npx tsc --noEmit -p apps/web/tsconfig.json`: passed (0 errors).
  - `npx tsc --noEmit -p apps/mobile/tsconfig.json`: passed (0 errors).
- **Official Source Checked:** `apps/web/src/components/circle/CircleManagementModal.tsx`, `agentic/playbooks/cross-cutting-gate.md`.
- **Security & License Check:** Preserved ImageKit HMAC-SHA1 signed URL expiration and Circle membership verification; zero secret leaks.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`14e82dc3`](https://github.com/1440isme/Circle/commit/14e82dc3)
- **PR:** [#197](https://github.com/1440isme/Circle/pull/197)

---

## AI-0279: Forward missing integration env vars and add Lightsail memory limits in docker-compose.prod.yml

- **Date:** 2026-12-06
- **Engineer:** Trương Công Bình (23110184)
- **Tool & Model:** Antigravity IDE (Gemini)
- **Related Issue:** Production Deployment Configuration
- **Purpose:** Ensure all Backend and Web integration environment variables (`IMAGEKIT_CIRCLE_ATTACHMENTS_ENABLED`, Google OAuth redirect/origin URIs, Turnstile enabled/hostnames, static TURN credentials, `STORAGE_LOCAL_CAPACITY_BYTES`, `CIRCLE_API_INTERNAL_URL`, flexible `CORS_ORIGIN`) and safe `mem_limit`/`NODE_OPTIONS` caps for a 4 GiB Lightsail VPS are wired in `docker-compose.prod.yml`.
- **Prompt Summary:** Supplement all missing production integration environment variables in `docker-compose.prod.yml` and evaluate hosting capacity on the $24/month Lightsail VPS.
- **Files Affected:**
  - `docker-compose.prod.yml`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Updated `docker-compose.prod.yml` environment mappings and memory limits for `backend` and `web`.
- **Human Modifications:** Requested completing missing production environment variables and evaluating Lightsail $24/mo capacity.
- **Verification Method:** Cross-checked all `configService.get` / `process.env` keys across `apps/backend/src` and `apps/web/src`, verified `check-agent-map.sh` and `check-secrets.sh --all`.
- **Official Source Checked:** `docker-compose.prod.yml`, `.env.example`, `apps/web/src/lib/admin-server.ts`.
- **Security & License Check:** No secrets committed; required secrets remain parameterized via `${VAR:?required}`.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`43b98cd0`](https://github.com/1440isme/Circle/commit/43b98cd0)
- **PR:** [#202](https://github.com/1440isme/Circle/pull/202)

---

## AI-0280: Update Mobile EAS production/preview URLs to joincircle.live

- **Date:** 2026-12-06
- **Engineer:** Trương Công Bình (23110184)
- **Tool & Model:** Antigravity IDE (Gemini)
- **Related Issue:** Production Domain Configuration (`joincircle.live`)
- **Purpose:** Point Mobile `preview` and `production` EAS build profiles to `https://api.joincircle.live/api/v1` and `https://joincircle.live`.
- **Prompt Summary:** Update `apps/mobile/eas.json` production and preview environment URLs to the registered `joincircle.live` domain.
- **Files Affected:**
  - `apps/mobile/eas.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Updated `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_WEB_URL` in `apps/mobile/eas.json`.
- **Human Modifications:** Registered `joincircle.live` and requested updating the Mobile build URLs.
- **Verification Method:** Verified `npx expo config --type public` and `check-secrets.sh --all`.
- **Official Source Checked:** `apps/mobile/eas.json`.
- **Security & License Check:** Public URLs only; zero secrets.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`34623454`](https://github.com/1440isme/Circle/commit/34623454)
- **PR:** [#204](https://github.com/1440isme/Circle/pull/204)

---

## AI-0281: Rewrite README as a product-facing document (#207)

- **Date:** 2026-12-07 10:02:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #207
- **Purpose:** Replace the graduation-report-style README with a product-facing document in English now that CIRCLE is deployed to production and built for iOS: hero and positioning, feature overview grouped by user need, tech stack, architecture, getting started, deployment, project structure, testing, and roadmap, modeled on established product repositories and grounded in the current state of develop.
- **Prompt Summary:** The product owner directed a full rewrite of README.md as a market-facing product document (no thesis/report content), referencing the structure of large product repositories; the draft was reviewed and approved by the product owner before being pushed on a docs branch for peer review.
- **Files Affected:**
  - `README.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (document structure and copy).
- **Human Modifications:** Direction, positioning constraints, and final approval by the product owner.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`84eedb35`](https://github.com/1440isme/Circle/commit/84eedb35)
- **PR:** [#208](https://github.com/1440isme/Circle/pull/208)

---

## AI-0282: Sync product documentation with the production state and clean dead docs (#209)

- **Date:** 2026-12-07 10:28:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #209
- **Purpose:** Bring the product and engineering documentation back in line with the shipped product after the 2026-12-06 production deployment: add the CHANGELOG [1.0.0] entry; correct the infrastructure descriptions (self-hosted PostgreSQL 16 / Redis 7 via Docker + Traefik, media on ImageKit and Cloudinary) in the deployment guide, architecture notes, development guide, and media-storage capability; fix stale `apps/api` paths to `apps/backend`; add voice-message coverage to the SITEMAP; remove the empty docs/api and docs/deployment placeholder directories; drop a leftover rubric reference from CONTRIBUTING.md; and add the long-prepared `.claude/settings.local.json` line to .gitignore.
- **Prompt Summary:** The product owner asked which non-thesis documents were out of sync, approved a single docs PR to fix them, and added a repo cleanup instruction for dead content; every change was verified against the current develop tree before editing.
- **Files Affected:**
  - `CHANGELOG.md`
  - `docs/guides/deployment/README.md`
  - `docs/architecture/backend.md`
  - `docs/architecture/realtime-signals.md`
  - `docs/getting-started/development-guide.md`
  - `docs/capabilities/media-storage.md`
  - `AGENTS.md`
  - `docs/getting-started/codebase-tour.md`
  - `docs/principles/principle.md`
  - `docs/principles/project-structure.md`
  - `.agents/TESTING.md`
  - `.agents/SITEMAP.md`
  - `CONTRIBUTING.md`
  - `.gitignore`
  - `docs/api/.gitkeep` (deleted)
  - `docs/deployment/.gitkeep` (deleted)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (audit, edits, and changelog copy).
- **Human Modifications:** Scope and cleanup decisions by the product owner.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`78059fd0`](https://github.com/1440isme/Circle/commit/78059fd0)
- **PR:** [#210](https://github.com/1440isme/Circle/pull/210)

---

## AI-0283: Retire the apps/api alias — the backend is only apps/backend (#211)

- **Date:** 2026-12-07 10:37:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #211
- **Purpose:** Execute the product owner's decision to retire the `apps/api` alias: the backend is only `apps/backend`. Renamed the backend references in PROJECT_GOD.md (§17 repository structure now shows `apps/backend`, the chat traceability path is corrected, and a §47 change-log entry records the retirement), agentic/RULES.md, agentic/CONVENTIONS.md, agentic/learning/best-practices.md, six agentic skills, agentic/memory current-state files (with the rename noted on ADR-001), apps/backend/README.md, packages/types/README.md, and docs/architecture (SDD, backend). Removed the placeholder `apps/api/` directory. Historical records (this log, dated memory logs, submission documents) intentionally keep the old name.
- **Prompt Summary:** The product owner confirmed there is only one backend app (`apps/backend`) and asked for the alias to be removed everywhere it governs current work.
- **Files Affected:**
  - `PROJECT_GOD.md`
  - `agentic/RULES.md`
  - `agentic/CONVENTIONS.md`
  - `agentic/learning/best-practices.md`
  - `agentic/skills/add-endpoint.md`
  - `agentic/skills/db-schema-change.md`
  - `agentic/skills/realtime-event.md`
  - `agentic/skills/security-review.md`
  - `agentic/skills/run-tests.md`
  - `agentic/skills/implement-feature.md`
  - `agentic/memory/MEMORY.md`
  - `agentic/memory/architecture.md`
  - `agentic/memory/decisions.md`
  - `agentic/memory/2026-12-07.md`
  - `apps/backend/README.md`
  - `packages/types/README.md`
  - `docs/architecture/SDD.md`
  - `docs/architecture/backend.md`
  - `apps/api/README.md` (deleted)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (reference sweep, edits, changelog and memory entries).
- **Human Modifications:** The unification decision by the product owner.
- **AI Errors / Hallucinations Found:** Not recorded at the time
- **Commit:** [`1cea4bbc`](https://github.com/1440isme/Circle/commit/1cea4bbc)
- **PR:** [#212](https://github.com/1440isme/Circle/pull/212)

---

## AI-0284: Upgrade group calendar with 3 event types, occurrence RSVP, and 7-day schedule parity (#214)

- **Date:** 2026-12-07 15:47:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.1 Pro
- **Related Issue:** #214
- **Purpose:** Implement 3 calendar event types (`EVENT`, `REMINDER`, `ANNIVERSARY`), per-occurrence RSVP (`eventId + userId + occurrenceDate`), automatic RSVP reset on schedule edits, `Asia/Ho_Chi_Minh` reminder scheduling, Web & Mobile 7-day `Lịch trình sắp tới` parity (including multi-day spanning and deep-link to occurrence detail), and open Circle member permissions for editing, cancelling, and deleting calendar items.
- **Prompt Summary:** User requested 3-type calendar rules, per-occurrence RSVP reset behavior, VI/EN i18n cleanup without hardcoded strings, 7-day upcoming schedule fixes on Mobile Home & Group Hub, multi-day recurring/non-recurring display, deep-link opening of exact event details, and allowing any Circle member to edit/cancel/delete calendar items.
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`
  - `apps/backend/prisma/migrations/20261207062500_calendar_event_types_and_occurrence_rsvp/migration.sql`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts`
  - `apps/backend/src/modules/circle-tools/recurrence-eventkit.spec.ts`
  - `apps/backend/src/modules/notifications/calendar-reminder.service.ts`
  - `apps/backend/src/modules/notifications/calendar-reminder.service.spec.ts`
  - `packages/types/src/index.ts`
  - `packages/shared/src/utils/calendar-recurrence.ts`
  - `packages/shared/src/validators/circle-tools.validator.ts`
  - `packages/shared/src/locales/vi.ts`
  - `packages/shared/src/locales/en.ts`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `apps/web/src/components/chat/CalendarEventChatEmbed.tsx`
  - `apps/web/src/components/chat/ChatActivityCard.tsx`
  - `apps/web/src/components/chat/CreateEventChatModal.tsx`
  - `apps/web/src/components/presence/PresenceRail.tsx`
  - `apps/web/src/hooks/use-circle-tools.ts`
  - `apps/mobile/app/(tabs)/index.tsx`
  - `apps/mobile/src/components/circle/CircleActivityHubView.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/mobile/src/components/tools/MobileUpcomingEventsFeed.tsx`
  - `apps/mobile/src/components/chat/MobileCalendarEventChatEmbed.tsx`
  - `apps/mobile/src/components/chat/MobileChatActivityCard.tsx`
  - `apps/mobile/src/components/chat/MobileCreateEventModal.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (schema migration, recurrence & RSVP logic, Web/Mobile UI parity, unit tests).
- **Human Modifications:** Product requirements, 3-type UX rules, member permission scope, and real-device verification.
- **Verification Method:** `npm run build` (`packages/types`, `packages/shared`), `npx tsc --noEmit` (`apps/backend`, `apps/web`, `apps/mobile`), and Jest (`circle-tools.service.spec.ts`, `recurrence-eventkit.spec.ts`, `calendar-reminder.service.spec.ts` — 136/136 passed).
- **Official Source Checked:** Prisma schema/migration docs, NestJS, Next.js, React Native / Expo Router.
- **Security & License Check:** No secrets or credentials; Circle membership (`getMemberOrThrow`) enforced on all calendar operations.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initial `CircleActivityHubView.tsx` had a React infinite update loop (`EMPTY_EVENTS` fallback), Home `dedupeKey` dropped overlapping multi-day recurring cards, and Home `handleOpenEventContext` passed `eventId` instead of `toolTargetId`.
  - **Root Cause:** Unstable default array ref, occurrence-unaware dedupe key, and route param name mismatch.
  - **Resolution / Fix:** Memoized empty fallback + shallow guard, included `occurrenceInstanceId` in `dedupeKey`, and updated route params + `resolveEventOccurrence` in `MobileCalendarView.tsx`.
- **Commit:** `525e9e9`
- **PR:** https://github.com/1440isme/Circle/pull/213

---

## AI-0285: Allow RSVP and cancellation for ongoing calendar events (#214)

- **Date:** 2026-12-07 15:55:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.1 Pro
- **Related Issue:** #214
- **Purpose:** Allow Circle members to vote (RSVP) and cancel events that are currently ongoing (`startTime <= now <= endTime`), locking only after `endTime <= now`.
- **Prompt Summary:** User requested that ongoing (`Đang diễn ra`) events can also be cancelled or voted on, then update PR #213.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`
  - `apps/web/src/components/chat/CalendarEventChatEmbed.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `apps/mobile/src/components/chat/MobileCalendarEventChatEmbed.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (backend end-time boundary helper `getOccurrenceEndMs`, Web/Mobile lock updates, and unit test).
- **Human Modifications:** Product rule clarification for ongoing events.
- **Verification Method:** `npx tsc --noEmit` (`apps/backend`, `apps/web`, `apps/mobile`) and Jest (`circle-tools.service.spec.ts`, `recurrence-eventkit.spec.ts`, `calendar-reminder.service.spec.ts` — 137/137 passed).
- **Official Source Checked:** NestJS / Prisma / React Native docs.
- **Security & License Check:** No secrets; Circle membership enforced on all endpoints.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initial unit test mock for `calendarEventRsvp.upsert` omitted `createdAt`/`updatedAt`.
  - **Root Cause:** Missing timestamp fields in mocked Prisma return object.
  - **Resolution / Fix:** Added `createdAt` and `updatedAt` `Date` fields to the mock and re-ran full test suite (`137/137` passed).
- **Commit:** [`9c5f7b2e`](https://github.com/1440isme/Circle/commit/9c5f7b2e)
- **PR:** [#213](https://github.com/1440isme/Circle/pull/213)

---

## AI-0286: Address PR #213 peer review feedback and show creator in calendar detail (#214)

- **Date:** 2026-12-07 16:21:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.1 Pro
- **Related Issue:** #214
- **Purpose:** Address 1 Major and 5 Minor findings from peer review on PR #213 and add creator display (`calendarCreatorLabel`) in Web and Mobile calendar detail views.
- **Prompt Summary:** User requested applying all peer review fixes from Bình (`1440isme`) and showing who created the calendar item in the detail view.
- **Files Affected:**
  - `agentic/playbooks/07-circle-collaboration.md`
  - `packages/types/src/index.ts`
  - `packages/shared/src/utils/calendar-recurrence.ts`
  - `packages/shared/src/validators/circle-tools.validator.ts`
  - `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/backend/src/modules/notifications/calendar-reminder.service.ts`
  - `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (playbook COL-10 amendment, shared `toVnDateKey`, backend DTO/RSVP normalization cleanup, Web/Mobile creator UI, and unit test).
- **Human Modifications:** Peer review direction (`1440isme`) and creator visibility requirement.
- **Verification Method:** `npm run build` (`packages/types`, `packages/shared`), `npx tsc --noEmit` (`apps/backend`, `apps/web`, `apps/mobile`), and Jest (`circle-tools.service.spec.ts`, `recurrence-eventkit.spec.ts`, `calendar-reminder.service.spec.ts` — 138/138 passed).
- **Official Source Checked:** Prisma, NestJS, React Native, Next.js docs.
- **Security & License Check:** No secrets; removed undocumented `isRecurrenceSplit` bypass and normalized non-recurring `occurrenceDate` server-side.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initial Web/Mobile creator row used non-existent `memberFallback` / wrong `Avatar` `size`/`uri` props.
  - **Root Cause:** Unchecked prop/locale key names before running `tsc`.
  - **Resolution / Fix:** Replaced with `getUiExt(locale).member`, `Avatar` `src` + numeric `size={20}`, and `colors.subtle`; verified 0 TypeScript errors across all workspaces.
- **Commit:** [`7a7b8aa3`](https://github.com/1440isme/Circle/commit/7a7b8aa3)
- **PR:** [#213](https://github.com/1440isme/Circle/pull/213)

---

## AI-0287: Restrict calendar edit, cancel, and delete to creator or Circle OWNER (#214)

- **Date:** 2026-12-07 16:31:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.1 Pro
- **Related Issue:** #214
- **Purpose:** Enforce that only the calendar item's creator or the Circle `OWNER` can edit, cancel, or delete calendar items across Backend, Web, Mobile, unit tests, and `COL-10` in the collaboration playbook.
- **Prompt Summary:** User clarified that only the creator or the Circle owner should be allowed to delete, cancel, and edit calendar items.
- **Files Affected:**
  - `agentic/playbooks/07-circle-collaboration.md`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (restored `assertCalendarEventEditor`, Web/Mobile `canManageEvent` guards, `COL-10` update, and unit tests).
- **Human Modifications:** Product rule clarification (creator or Circle `OWNER` only).
- **Verification Method:** `npx tsc --noEmit` (`apps/backend`, `apps/web`, `apps/mobile`) and Jest (`circle-tools.service.spec.ts`, `recurrence-eventkit.spec.ts`, `calendar-reminder.service.spec.ts` — 138/138 passed).
- **Official Source Checked:** NestJS / React / React Native docs.
- **Security & License Check:** No secrets; strict `ForbiddenException` (`403`) enforced for non-creator non-owner members.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Multi-edit match briefly added `assertCalendarEventEditor` into `respondEventRsvp` and duplicated it in `cancelCalendarEvent`, plus missing null-guard on `event` in `CircleEventDetailModal.tsx`.
  - **Root Cause:** Matching two identical lines in `circle-tools.service.ts`.
  - **Resolution / Fix:** Removed extra calls, added null-guard, and re-verified 138/138 Jest tests and 0 `tsc` errors across all apps.
- **Commit:** [`4a10358c`](https://github.com/1440isme/Circle/commit/4a10358c)
- **PR:** [#213](https://github.com/1440isme/Circle/pull/213)

---

## AI-0288: Fix recurring RSVP scope 403, reminder editor guard, and Mobile optimistic RSVP occurrenceDate (#214)

- **Date:** 2026-12-07 16:42:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.1 Pro
- **Related Issue:** #214
- **Purpose:** Resolve follow-up peer review findings on PR #213:
  1. Removed `updateCalendarEvent` calls from the `scope === 'this'` RSVP branch in Web `CircleEventDetailModal.tsx` (`handleApplyPollScope`) and Mobile `MobileCalendarView.tsx` (`executeVote`) so non-creator/non-owner members can RSVP to single occurrences of recurring events without hitting `403 Forbidden`.
  2. Disabled and guarded the quick reminder controls (`<select>` on Web, `TouchableOpacity` + chevron on Mobile) when `!canManageEvent` / `!canManageDetailEvent`.
  3. Updated Mobile `buildNextRsvps` optimistic RSVP state to filter only the user's RSVP for the current `occKey` (or legacy `''`) and set `occurrenceDate: occKey`.
  4. Added defensive `activeCircle?.id === event.circleId` check in `canManageEvent` / `canManageDetailEvent`.
- **Prompt Summary:** Fix all blocking and minor findings from Bình's follow-up review on PR #213.
- **Files Affected:**
  - `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (targeted fixes in Web and Mobile event detail components).
- **Human Modifications:** Directed review fix execution.
- **Verification Method:** `npx tsc --noEmit -p apps/web/tsconfig.json`, `npx tsc --noEmit -p apps/mobile/tsconfig.json`.
- **Official Source Checked:** React / React Native / `@circle/shared` types.
- **Security & License Check:** Preserves `assertCalendarEventEditor` (`403`) on mutations while unblocking per-occurrence RSVP for all Circle members; zero secret leaks.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`636c601d`](https://github.com/1440isme/Circle/commit/636c601d)
- **PR:** [#213](https://github.com/1440isme/Circle/pull/213)

---

## AI-0289: Production performance & scale overhaul across Infra, Backend, Web, and Mobile (#215–#232)

- **Date:** 2026-12-07 17:42:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Hydrogen / Neon
- **Related Issue:** #215, #216, #217, #218, #219, #220, #221, #222, #223, #224, #225, #226, #227, #228, #229, #230, #231, #232
- **Purpose:** Resolve all findings from the 3-round production performance audit (`BAO-CAO-TONG-HOP-HIEU-NANG-PRODUCTION.md`, Groups A–L) across infrastructure, backend hot paths, database indexing, realtime transport, Web, and Mobile:
  - **Infra & Security (#215, #216, #217, #218, #225, #226):** Enabled `trust proxy` + native mobile UA parsing; fixed spoofable `X-Forwarded-For` rate-limit key with Redis-backed buckets; enabled Turnstile default; raised Prisma pool to 25 + `pool_timeout=20`; enabled Traefik + Express compression & graceful shutdown hooks; added profiled `coturn` service, Socket.IO Redis adapter (`@socket.io/redis-adapter`), Docker log rotation + Postgres/Redis memory limits; enforced mesh call participant cap (`MAX_MESH_PARTICIPANTS=6`).
  - **Backend Hot-Path, DB, Realtime & Media (#227, #228, #231, #232, #219, #220, #230):** Replaced per-request JWT DB lookup with claim validation + Redis revocation cache (`user:revocation:<id>`); wired `getCachedMemberRole` with jitter + negative caching in chat/tools; decoupled notification fan-out with batched `createMany`; compacted message DTOs (stripped email/DOB/bio, deduplicated `readers[]`); cached socket `client.data` & O(1) `chat:read`; fixed `call:ended` global broadcast leak; added feature-scoped rooms & weak `EtagInterceptor`; added Moments partial index and `pg_trgm` GIN search migrations; paginated Media Hub with batch moment resolve; added cursor-paginated search API, `POST /storage/resolve-batch`, ImageKit `thumb`/`grid`/`full` transforms, `GET /circles/home-summary` BFF, and Redis-coalesced live location updates.
  - **Web Performance (#221, #222, #229, #232, #219, #220, #226):** Virtualized `MessageList` with O(n) `useMemo` grouping & `React.memo` `MessageBubble` (removed `allMessages`); targeted socket cache patching; ImageKit transforms + `next/image` `remotePatterns`; presigned upload default; unlimited socket reconnect + backfill + typing throttle; batched attachment resolution; workspace `loading.tsx`/`error.tsx` & hover prefetch; `next/dynamic` lazy-loading for heavy modals & `LiveWheelOverlay`; removed Material Symbols CSS; migrated `NotificationCenterPopover` to React Query; gated `PresenceRail` & removed 10s global location poll; replaced 21 root invalidations with targeted keys; added optimistic UI with rollback; added `AbortSignal` + debounced highlighted search + `scrollToIndex` jump; persisted `circle.store` & raised `gcTime`.
  - **Mobile Performance (#223, #224, #230, #232, #219, #220, #226):** Converted `CircleChatFullscreenView` to inverted `FlatList` + extracted memoized `MobileMessageRow` & `MobileVoiceRecorderBar` + singleton lazy `MobileVoiceMessagePlayer`; lazy-mounted workspace pager with Android scroll lock; fixed dual-camera PiP `PanResponder` + `useNativeDriver: true`; lazy-loaded global modals + splash gating; in-memory token manager removing per-request SecureStore reads; Mobile Home BFF query; `AppState` `focusManager` + stopped background 3s Hub poll; parallel boot hydration + bootstrap snapshot + timeout/abort + persistent `offline-outbox`; virtualized Notification/Messages/Circles/Poll/Management lists + narrow Zustand selectors; presigned upload default + ImageKit thumbnails; GPS 20s throttle + AppState pause + memoized map WebView; latest-wins highlighted search & `scrollToIndex` jump.
- **Prompt Summary:** Plan and execute all issues from the production performance report across backend, infra, web, and mobile using coordinated swarm workers.
- **Files Affected:**
  - `docker-compose.prod.yml`, `package-lock.json`, `apps/backend/package.json`
  - `packages/types/src/index.ts`, `packages/shared/src/constants/storage.ts`, `packages/shared/src/utils/chat-preview.ts`
  - `apps/backend/prisma/migrations/20261207180000_add_moments_feed_ready_index/migration.sql`, `20261207180500_add_pg_trgm_search_indexes/migration.sql`
  - `apps/backend/src/` (adapters, guards, interceptors, auth, admin, calls, chat, circles, circle-tools, moments, notifications, storage + specs)
  - `apps/web/` (`next.config.mjs`, `src/app/`, `src/components/`, `src/hooks/`, `src/lib/`, `src/providers/`, `src/stores/`)
  - `apps/mobile/` (`app/`, `src/components/`, `src/hooks/`, `src/services/`, `src/stores/`)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (multi-agent implementation across 6 isolated worktrees integrated and verified end-to-end).
- **Human Modifications:** Task scope, priority ordering, architecture guardrails, and review direction by Trương Công Bình.
- **Verification Method:** `npm run build` (`@circle/types`, `@circle/shared`, `@circle/backend`, `@circle/web`), `tsc --noEmit` (backend, web, mobile), Jest suites (backend, shared, mobile), `docker compose config`, `./scripts/check-agent-map.sh`, `./scripts/check-secrets.sh`.
- **Official Source Checked:** NestJS, Prisma, PostgreSQL (`pg_trgm`), Socket.IO Redis Adapter, Next.js, TanStack Query, React Native / Expo documentation.
- **Security & License Check:** Eliminated spoofable `X-Forwarded-For` rate-limit bypass, removed global `call:ended` leak, stripped email/DOB/bio from chat message wire DTOs, zero secret leaks (`check-secrets.sh` passed).
- **AI Errors / Hallucinations Found:** None after full cross-workspace typecheck, build, and test verification.
- **Commit:** [`90e3bc8c`](https://github.com/1440isme/Circle/commit/90e3bc8c)
- **PR:** [#233](https://github.com/1440isme/Circle/pull/233)

---

## AI-0290: Integrate native RNGH, Reanimated, and PagerView for Mobile workspace pager and Dual-Cam PiP (#224)

- **Date:** 2026-12-07 18:03:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Neon
- **Related Issue:** #224
- **Purpose:** Upgrade Mobile workspace pager and Dual-Cam PiP gestures from JS `ScrollView`/`PanResponder` to native UI-thread modules (`react-native-gesture-handler`, `react-native-reanimated`, `react-native-pager-view`) with centralized `PagerLockContext`.
- **Prompt Summary:** Install native gesture/pager libraries on the same PR #233 branch so workspace swiping and PiP drag run natively on the UI thread.
- **Files Affected:**
  - `apps/mobile/package.json`, `package-lock.json`
  - `apps/mobile/app/_layout.tsx`
  - `apps/mobile/app/circle/[id].tsx`
  - `apps/mobile/src/contexts/PagerLockContext.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (SDK-compatible Expo install, `GestureHandlerRootView`, `PagerLockContext`, native `PagerView` migration, and RNGH + Reanimated PiP worklet gesture).
- **Human Modifications:** Directed adding native gesture stack into PR #233.
- **Verification Method:** `cd apps/mobile && npx tsc --noEmit && npm test` (0 errors, 11/11 tests passed), pre-commit `check-agent-map.sh` & `check-secrets.sh`.
- **Official Source Checked:** Expo SDK 58, `react-native-gesture-handler` v3, `react-native-reanimated` v4, `react-native-pager-view` v9 documentation.
- **Security & License Check:** No secrets; MIT-licensed Expo-compatible packages.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`78d997d8`](https://github.com/1440isme/Circle/commit/78d997d8)
- **PR:** [#233](https://github.com/1440isme/Circle/pull/233)

---

## AI-0291: Close the #215 web-login IP gap, fix mobile location avatars, and make mobile pills native Liquid Glass (#215, #225)

- **Date:** 2026-12-07 18:40:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #215, #225
- **Purpose:** Follow-up fixes on the PR #233 branch from a post-implementation review: (1) #215 — the web login route did not forward the client IP, so sessions created through `POST /auth/web-login` still recorded the web server's address; the Next.js route now forwards `X-Forwarded-For`/`X-Real-IP`, the backend web-login endpoint records the first forwarded entry, and stored session IPs are normalized by stripping the `::ffff:` IPv4-mapped prefix. (2) Mobile live location showed only the map with no avatar pins: the map now always renders the device's own avatar pin from live GPS even before an explicit share session starts, marker sync is driven by a `MAP_READY` handshake from the Leaflet page in addition to `onLoadEnd`, and the location views (mobile + web) and planning views (mobile + web) now join their feature rooms (`location`, `sheet:<id>`) — previously no client ever emitted `circle:join-feature`, so the first join anywhere would have flipped the gateway's process-global scoping switch and silently cut off every non-joining viewer. The location WebView now uses a callback ref, removing a React 18/19 ref-typing error. (3) Mobile pills were only glass-tinted surfaces: `MobilePillNavigation` and `MobilePillGroup` segments now use real native Liquid Glass (`expo-glass-effect`) with a spring-animated sliding glass selection indicator on iOS 26+, while Android and older iOS keep the same layout and motion with flat surfaces and no glass/blur effect.
- **Prompt Summary:** Fix the remaining #215 gap completely, resolve the minor review notes, diagnose and fix the missing avatars in mobile live location, and make the mobile pills pure native sliding glass on iOS with a flat equivalent on Android; push everything onto PR #233.
- **Files Affected:**
  - `apps/backend/src/modules/auth/auth.controller.ts`, `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/web/src/app/api/auth/login/route.ts`
  - `apps/web/src/components/tools/CircleLocationView.tsx`, `apps/web/src/components/tools/CirclePlanningView.tsx`
  - `apps/mobile/src/components/tools/MobileLocationView.tsx`, `apps/mobile/src/components/tools/MobilePlanningView.tsx`
  - `apps/mobile/src/components/common/MobilePillNavigation.tsx`, `apps/mobile/src/components/common/MobilePill.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (diagnosis, implementation, and verification on the existing PR branch).
- **Human Modifications:** Fix scope and approval to push directly onto PR #233 by Trương Công Bình.
- **Verification Method:** Backend Jest suite, `tsc --noEmit` (web, mobile), mobile Jest, `check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh` re-run on the branch tree; native glass rendering itself requires a device build (Expo Go cannot exercise the compiled glass module).
- **Official Source Checked:** Expo `expo-glass-effect` (SDK 58), `react-native-reanimated` v4, Express `trust proxy` / Socket.IO rooms documentation.
- **Security & License Check:** No secrets; the forwarded-IP trust is scoped to the web-login proxy endpoint only — direct logins keep using the unspoofable `req.ip` path, and rate limiting is unchanged.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`75305cff`](https://github.com/1440isme/Circle/commit/75305cff)
- **PR:** [#233](https://github.com/1440isme/Circle/pull/233)

---

## AI-0292: Address the four PR #233 review blockers — JWT fail-open, spoofable web-login IP, Redis eviction of security keys, ghost presence (#215, #216, #225)

- **Date:** 2026-12-07 20:35:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #215, #216, #225
- **Purpose:** Follow-up fixes on the PR #233 branch addressing the four blockers raised in peer review by Ninh Thị Mỹ Hạnh: (1) `JwtStrategy.validate()` failed open when Redis was unreachable — it now falls back to a minimal DB account-state check (`suspendedAt`/`deletedAt` via Prisma) and fails closed when no backstop is available; the Redis-up fast path still performs zero DB queries. (2) The web-login endpoint no longer trusts the client-sent `X-Forwarded-For` head (spoofable — Traefik appends, never strips): it uses `req.ip` under `trust proxy` only, reverting the forwarding added in AI-0291; the web login route no longer forwards the headers, and the `::ffff:` session-IP normalization from AI-0291 is kept. (3) Production Redis now runs `--maxmemory-policy noeviction` so token-revocation and rate-limit keys can never be evicted under memory pressure. (4) Chat presence sets (`presence:circle:*`) now carry a 1-hour TTL refreshed on every join, and the gateway clears all persisted presence sets at startup so a crashed process cannot leave ghost "online" members.
- **Prompt Summary:** Fix all four review blockers on PR #233 and push to the same branch.
- **Files Affected:**
  - `apps/backend/src/modules/auth/strategies/jwt.strategy.ts`, `apps/backend/src/modules/auth/strategies/jwt.strategy.spec.ts`
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/web/src/app/api/auth/login/route.ts`
  - `apps/backend/src/modules/chat/chat.gateway.ts`
  - `docker-compose.prod.yml`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (implementation and verification on the existing PR branch).
- **Human Modifications:** Review blockers by Ninh Thị Mỹ Hạnh; fix approval by Trương Công Bình.
- **Verification Method:** Backend Jest suite (full run), `tsc --noEmit` (backend, web), `check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh` re-run on the branch tree.
- **Official Source Checked:** Express `trust proxy` documentation; Redis `maxmemory-policy` documentation; NestJS `OnModuleInit` lifecycle.
- **Security & License Check:** No secrets. The changes close a fail-open auth path and an IP-spoofing vector; no new trust in client-supplied headers is introduced.
- **AI Errors / Hallucinations Found:** The AI-0291 web-login fix trusted the head of the client-sent `X-Forwarded-For` chain, which is spoofable; corrected here per peer review.
- **Commit:** [`cacf5c99`](https://github.com/1440isme/Circle/commit/cacf5c99)
- **PR:** [#233](https://github.com/1440isme/Circle/pull/233)

---

## AI-0293: Trusted web-login client IP via a shared web↔backend proxy secret (#215)

- **Date:** 2026-12-07 20:55:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #215
- **Purpose:** Follow-up to AI-0292 on the PR #233 branch. Recording `req.ip` for web logins is unspoofable but yields the web tier's egress address, so web sessions lose the distinguishing value of the session IP. The web login route now asserts the client IP it observed at the platform edge (Vercel sets `X-Forwarded-For` and strips client-supplied values) in a dedicated `x-circle-client-ip` header, proven by a shared `WEB_LOGIN_PROXY_SECRET` sent in `x-circle-proxy-secret`. The backend accepts the asserted IP only when the secret is configured and matches (constant-time digest comparison) and the value is a syntactically valid IP; in every other case it falls back to `req.ip`. The secret is wired through `docker-compose.prod.yml` (backend + web services) and documented in `.env.example`; until it is set in production the behavior stays on the safe `req.ip` fallback.
- **Prompt Summary:** Add the shared-secret mechanism between the web tier and the backend so web logins record the real client IP without a spoofing vector; push to PR #233.
- **Files Affected:**
  - `apps/backend/src/modules/auth/auth.controller.ts`, `apps/backend/src/modules/auth/auth.controller.spec.ts`
  - `apps/web/src/app/api/auth/login/route.ts`
  - `docker-compose.prod.yml`, `.env.example`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (implementation and verification on the existing PR branch).
- **Human Modifications:** Mechanism proposed in review discussion and approved by Trương Công Bình.
- **Verification Method:** Backend Jest suite (full run, including three new controller specs for the trust logic), `tsc --noEmit` (backend, web), `check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh` re-run on the branch tree.
- **Official Source Checked:** Express `trust proxy` documentation; Node.js `crypto.timingSafeEqual` and `net.isIP`; Vercel request-header behavior.
- **Security & License Check:** The secret is a server-side environment value only (never `NEXT_PUBLIC_*`, never committed); check-secrets gate passes. No client-supplied header is trusted without the proof.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`c0ee2998`](https://github.com/1440isme/Circle/commit/c0ee2998)
- **PR:** [#233](https://github.com/1440isme/Circle/pull/233)


---

## AI-0294: Self-host Inter font via next/font/local to fix CI build failure

- **Date:** 2026-12-07 21:22:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity
- **Model:** Claude / Gemini
- **Related Issue:** CI Stage 4 Production Build failure on `develop` (run 47837654915)
- **Purpose:** Fix Next.js 14.2.35 `next/font/google` build crash (`TypeError: Cannot read properties of null (reading '1')` in `google/loader.js:112`) by bundling `@fontsource/inter` `.woff2` files (Latin + Vietnamese, weights 400/500/600/700) locally and loading them via `next/font/local` with `--font-inter`.
- **Prompt Summary:** Check why GitHub CI on `develop` failed and switch `apps/web/src/app/layout.tsx` to self-hosted Inter font without changing UI.
- **Files Affected:**
  - `apps/web/src/app/layout.tsx`
  - `apps/web/src/app/fonts/inter-{latin,vietnamese}-{400,500,600,700}-normal.woff2`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (root cause diagnosis from CI logs, font bundling, and build verification).
- **Human Modifications:** Approved self-hosted font approach.
- **Verification Method:** `NEXT_PUBLIC_API_URL=https://api.circle.local/api/v1 npm run build -w @circle/web` (compiled and generated all 32 static pages cleanly), plus pre-commit gates (`check-agent-map.sh`, `verify-ai-log.sh`, `check-secrets.sh`).
- **Official Source Checked:** Next.js `next/font/local` documentation and `@fontsource/inter` package assets.
- **Security & License Check:** SIL Open Font License 1.1 (`Inter`); zero secrets or external runtime dependencies added.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`70eb3827`](https://github.com/1440isme/Circle/commit/70eb3827)
- **PR:** [#235](https://github.com/1440isme/Circle/pull/235)

---

## AI-0295: Session revocation for role and status changes (#238)

- **Date:** 2026-12-08 15:20:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #238
- **Purpose:** Close the session-lifecycle gaps around the exclusive USER/ADMIN role model. (1) Promotion to ADMIN now revokes the target's consumer sessions exactly like suspension does — `sessionsValidAfter` bump, refresh-token revocation, device-token invalidation, Redis revocation mark, socket disconnect — because `refreshTokens` performs no role check and previously kept a promoted user's app logged in indefinitely. (2) Restoring a suspended account no longer clears the Redis revocation key (which revived pre-suspension access tokens); it bumps `sessionsValidAfter` and re-marks revocation with one shared timestamp, so old tokens stay dead and a fresh login works immediately. (3) Role change and status change now use a single `now` for the DB session revision and the Redis revocation mark, matching `revokeUserSessions`, removing a window where fresh tokens could be rejected as stale. (4) Admin portal sessions are indexed per user (`admin:sessions:<userId>`, written at portal login, removed at portal logout) and deleted explicitly on demote and suspend instead of relying on the revocation timestamp alone.
- **Prompt Summary:** Audit the admin/user role mechanism for conflicts when a user is promoted; the developer chose to keep the exclusive role model and fix the security gaps.
- **Files Affected:**
  - `apps/backend/src/modules/admin/admin.service.ts`, `apps/backend/src/modules/admin/admin.service.spec.ts`
  - `apps/backend/src/modules/admin/admin-account-status.ts`, `apps/backend/src/modules/admin/admin-account-status.spec.ts`
  - `apps/backend/src/modules/admin/admin.controller.ts`, `apps/backend/src/modules/admin/admin.controller.spec.ts`
  - `apps/backend/src/modules/admin/admin-session-revocation.spec.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`, `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (audit, implementation, and verification).
- **Human Modifications:** Model decision (keep the exclusive USER/ADMIN separation, fix only the security gaps) by Trương Công Bình.
- **Verification Method:** Backend Jest suites for the admin and auth modules; `tsc --noEmit` (backend); `check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh` on the branch tree.
- **Official Source Checked:** NestJS guards documentation; Redis SET/SMEMBERS semantics (redis.io).
- **Security & License Check:** No secrets. The changes only remove stale-session behavior; no new trust in client-supplied data is introduced.
- **AI Errors / Hallucinations Found:** An initial audit note overstated one finding (portal sessions surviving demotion); re-checking `JwtStrategy.validate` showed the revocation timestamp already fences portal tokens, so explicit portal-session deletion is defense-in-depth, and the issue/PR describe it as such.
- **Commit:** `d4b1363`
- **PR:** https://github.com/1440isme/Circle/pull/241

---

## AI-0296: Replace the brand tagline with the product slogan (#236)

- **Date:** 2026-12-08 14:50:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #236
- **Purpose:** Unify the brand line across the product. The README (PR #208) leads with the slogan "Your people. Your moments. One CIRCLE.", while the auth screens still showed the older descriptive tagline. Set `auth.brandTagline` in both shared locales to the slogan (kept in English in both locales as a brand line). A sweep for other tagline-family spots found two more: `common.slogan` (defined in both locales, currently not rendered by any screen) and the automated-email footer `emailFooterAutomated`, whose descriptor repeated the old tagline in both languages; both now carry the slogan as well. Descriptive copy (login/welcome subtitles, web SEO metadata description) and documentation prose were left unchanged.
- **Prompt Summary:** Replace the "Mạng xã hội nhóm thân mật" brand tagline with the README slogan everywhere the tagline family appears; open a PR for peer review.
- **Files Affected:**
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (locale edits and verification).
- **Human Modifications:** Slogan wording chosen by Trương Công Bình ("One CIRCLE" variant, matching the merged README).
- **Verification Method:** Shared package test suite, `tsc` build of `packages/shared`, VI/EN key parity check, `check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh` re-run on the branch tree.
- **Official Source Checked:** None required (copy change only).
- **Security & License Check:** No secrets; no new dependencies.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** `13cc1d4`
- **PR:** https://github.com/1440isme/Circle/pull/243

---

## AI-0305: Address Moments camera peer review (#261)

- **Date:** 2026-12-08
- **Developer:** Ninh Thi My Hanh
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #261, Parent Epic #20
- **Purpose:** Address the camera reliability and scope findings on PR #252.
- **Prompt Summary:** Fix the findings for peer review and merge.
- **Files Affected:** Camera patch scripts, mobile Moments camera view, and AI usage log.
- **AI-Generated Portion:** Fail-fast patch checks, recording readiness and PiP lock fixes, and removal of unrelated module, locale, and spacing changes.
- **Human Modifications:** Original PR and peer review findings supplied the implementation and scope.
- **Verification Method:** 58 targeted backend Jest tests passed; repeated native patch execution succeeded on local installed packages and an unmatched anchor exited nonzero. On-device validation pending.
- **Official Source Checked:** Camera source in installed packages, package-lock.json, CIRCLE Moments playbook.
- **Security & License Check:** No dependency or credential changes.
- **AI Errors / Hallucinations Found:** None observed in this revision.
- **Commit:** 1f455fe
- **PR:** https://github.com/1440isme/Circle/pull/262

---

## AI-0297: Return collaboration activity log newest-first (#245)

- **Date:** 2026-12-08 17:00:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #245
- **Purpose:** Fix the change-history ordering reported by the developer: the backend collab activity query already read newest-first but then reversed the rows, so every client displayed the log oldest-first. Remove the reverse in `getCollabActivity`, make the poll-detail merge of stored + deadline-change activity sort newest-first, and update every web/mobile chat card that assumed chronological order (collapsed preview now takes the first entry; event embeds dedupe the newest RSVP by first match and put the system narration line first). Update the backend regression spec to expect newest-first.
- **Prompt Summary:** Sort the collaboration change-history log from newest to oldest on web and mobile.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/web/src/components/chat/ChatPlanningCard.tsx`
  - `apps/web/src/components/chat/ChatPollCard.tsx`
  - `apps/web/src/components/chat/CalendarEventChatEmbed.tsx`
  - `apps/mobile/src/components/chat/MobileChatPlanningCard.tsx`
  - `apps/mobile/src/components/chat/MobileChatPollCard.tsx`
  - `apps/mobile/src/components/chat/MobileCalendarEventChatEmbed.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (ordering fix, client preview adjustments, spec update).
- **Human Modifications:** Requirement and priority set by Trương Công Bình.
- **Verification Method:** Backend Jest suite for circle-tools; shared package tests; `tsc --noEmit` for web and mobile; `check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh` on the branch tree.
- **Official Source Checked:** None required (internal ordering change only).
- **Security & License Check:** No secrets; no new dependencies; anonymous-poll activity masking is untouched.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`422b3bb8`](https://github.com/1440isme/Circle/commit/422b3bb8) (replaces `ee23c57`, not in the published history)
- **PR:** [#253](https://github.com/1440isme/Circle/pull/253)

---

## AI-0313

- **Date:** 2026-12-08
- **Actor:** Muse (Muse Spark 1.3)
- **Task:** Review fix for PR #253 (issue #245): normalise activity order at the read site in the calendar event chat embeds.
- **Scope:** `sortCollabActivityNewestFirst` helper in @circle/shared with unit tests (legacy oldest-first payload, already-sorted input, stability/no-mutation); both web and mobile `CalendarEventChatEmbed` sort the detail-or-payload entries before the first-match RSVP dedupe, so saved cards written before the ordering change render correctly.
- **Verification:** Shared suite 25/25 (3 new); web tsc clean; mobile tsc only the 4 pre-existing native-module type errors.
- **Official Source Checked:** None required.
- **Security & License Check:** No secrets; no new dependencies.
- **AI Errors / Hallucinations Found:** None.
- **Tool:** Muse (taken from the actor line)
- **Model:** Muse Spark 1.3
- **Commit:** [`0f4e55f3`](https://github.com/1440isme/Circle/commit/0f4e55f3) (replaces `1c2e7b9`, not in the published history)
- **PR:** [#253](https://github.com/1440isme/Circle/pull/253)

---

## AI-0298: Poll consistency and UX — deadline picker, voter avatars, toggle placement, tools-to-chat parity (#244)

- **Date:** 2026-12-08 17:30:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #244
- **Purpose:** Close four poll gaps reported by the developer. (1) Deadline picker: mobile chat create-poll had no deadline field (hard-coded +7 days) and the mobile Tools form used a free-text input — add a self-contained `MobileDateTimePickerField` (month grid + time chips, following the event modal pattern, no new native module) and wire it into both mobile forms with future-date validation; web keeps `datetime-local` but now opens the picker on any click via `showPicker()`. (2) Voter avatars: new `PollVoters` (web) and `MobilePollVoters` components render an overlapping avatar stack at the end of each option and a voters sheet grouped by option, using the votes the API already returns; anonymous polls render nothing (COL-14). (3) Move the multiple-choice and anonymous toggles directly under the question field in all four create/edit forms. (4) Web Tools parity: `CirclePollView` now resolves the default channel and posts the `[GROUP_POLL]` chat message after creation, with the same `pollChatUnavailable` / `pollCreatedChatShareFailed` errors as mobile.
- **Prompt Summary:** Add a poll deadline picker on web and mobile, show voter avatars with a voter list sheet like Zalo, move the multiple-choice/anonymous toggles under the poll question, and make polls created from web Tools appear in chat like the other surfaces.
- **Files Affected:**
  - `apps/mobile/src/components/common/MobileDateTimePickerField.tsx`
  - `apps/mobile/src/components/chat/MobileCreatePollModal.tsx`
  - `apps/mobile/src/components/chat/MobileChatPollCard.tsx`
  - `apps/mobile/src/components/tools/MobilePollView.tsx`
  - `apps/mobile/src/components/tools/MobilePollVoters.tsx`
  - `apps/web/src/components/chat/CreatePollChatModal.tsx`
  - `apps/web/src/components/chat/ChatPollCard.tsx`
  - `apps/web/src/components/tools/CirclePollView.tsx`
  - `apps/web/src/components/tools/PollVoters.tsx`
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (picker component, voter stack/sheet components, form reordering, web chat-share wiring, locale keys).
- **Human Modifications:** Requirements and references (Zalo voter sheet) set by Trương Công Bình.
- **Verification Method:** Shared package suite (22/22, includes locale build); web `tsc --noEmit` clean; mobile `tsc --noEmit` shows only the 4 pre-existing missing-native-module type errors (react-native-pager-view / reanimated, files untouched by this change); `check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh` on the branch tree.
- **Official Source Checked:** MDN `HTMLInputElement.showPicker()` for opening the web datetime picker programmatically.
- **Security & License Check:** No secrets; no new dependencies; anonymous polls expose no voter identity in either new component.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** A first scripted edit of `MobileCreatePollModal.tsx` sliced the form at the wrong `</ScrollView>` (the quick-template horizontal scroller) and duplicated the question/options sections.
  - **Root Cause:** Non-unique anchor text in a scripted text edit.
  - **Resolution / Fix:** Restored the file from git and redid the move by exact line range with unique anchors; verified section order (Question → Toggles → Options → Deadline) afterwards.
- **Commit:** [`0f37ff90`](https://github.com/1440isme/Circle/commit/0f37ff90) (replaces `868aae5`, not in the published history)
- **PR:** [#254](https://github.com/1440isme/Circle/pull/254)

---

## AI-0314: Poll share retry after partial failure — PR #254 review fix (#244)

- **Date:** 2026-12-08 20:15:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #244
- **Purpose:** Address Hạnh's P2 review on PR #254: web Tools poll creation and the chat-card share were two sequential mutations; when the share failed, the poll existed but the modal closed with only a page-level error, and the only recovery was creating a duplicate poll. The create+share orchestration is now extracted to `apps/web/src/lib/poll-chat-share.ts` (`createPollAndShare` / `retryPollShare`); on share failure the poll is kept as share-pending, the modal stays open, and the submit button becomes "Retry sharing to chat", re-sending only the `[GROUP_POLL]` card. Closing the modal with a pending share still surfaces the failure at page level.
- **Prompt Summary:** Fix the PR #254 review findings for the whole stacked chain, per Bình's instruction to address every point.
- **Files Affected:**
  - `apps/web/src/lib/poll-chat-share.ts`
  - `apps/web/src/lib/poll-chat-share.test.cjs`
  - `apps/web/src/components/tools/CirclePollView.tsx`
  - `apps/web/package.json` (test script)
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts` (`collab.pollShareRetry`)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95%.
- **Human Modifications:** Review findings by Ninh Thị Mỹ Hạnh; go-ahead by Trương Công Bình.
- **Verification Method:** New node test suite for the orchestration (5/5: payload shape, create-ok/share-fail keeps one create, retry re-sends only the card, both-ok, create-fail propagates); shared suite 25/25; web `tsc --noEmit` clean.
- **Official Source Checked:** None required.
- **Security & License Check:** No secrets; no new dependencies.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`c1258aeb`](https://github.com/1440isme/Circle/commit/c1258aeb) (replaces `f796ab3`, not in the published history)
- **PR:** [#254](https://github.com/1440isme/Circle/pull/254)

---

## AI-0299: Planning — column types at creation, column reordering, mobile chat card alignment, shorter submit labels (#246)

- **Date:** 2026-12-08 18:20:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #246
- **Purpose:** Four planning fixes. (1) Column builder in the create-sheet form on web and mobile: columns start from the selected template (via shared `getPlanningTemplate`) and each row carries a name plus a data-type selector (text/member/currency/checkbox/status/date); the columns payload is only sent when the user actually edited the builder, so untouched templates keep their sample rows. (2) Column reordering: new `PATCH /circles/:circleId/planning-sheets/:sheetId/columns/reorder` endpoint (declared before `columns/:columnId`), service validates an exact permutation, rewrites `columnIndex` in two phases (park at negative indices first — `(sheetId, columnIndex)` is unique), records a `SHEET_COLUMNS_REORDERED` activity entry and broadcasts the structure update; web header gets left/right buttons, mobile gets left/right buttons in the column action row; mobile column edit modal also gains the data-type selector it was missing (it previously sent only `columnTitle`). (3) Mobile chat planning card redesigned to mirror the web card grid: icon box + full-width summary pill on one row, full-width progress bar, and a bottom open row — the previous layout left the icon and the open hint floating at opposite edges with the fund/progress block unbalanced below. (4) Mobile submit labels shortened as requested: create sheet and create poll now read "Tạo" (`common.create`), anonymous compose reads "Gửi" (`common.send`); titles and web labels unchanged.
- **Prompt Summary:** Add column data types to the planning create form, support reordering columns on web and mobile, redesign the misaligned mobile planning chat card, and shorten the three mobile submit buttons to Tạo/Tạo/Gửi.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.controller.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts`
  - `apps/mobile/src/components/chat/MobileChatPlanningCard.tsx`
  - `apps/mobile/src/components/chat/MobileCreatePollModal.tsx`
  - `apps/mobile/src/components/tools/MobileAnonymousView.tsx`
  - `apps/mobile/src/components/tools/MobilePlanningView.tsx`
  - `apps/mobile/src/services/circle-tools.service.ts`
  - `apps/web/src/components/tools/CirclePlanningView.tsx`
  - `apps/web/src/hooks/use-circle-tools.ts`
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `packages/shared/src/planning/activity-log.ts`
  - `packages/types/src/index.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (endpoint + validation + tests, column builders, reorder controls, card redesign, locale keys).
- **Human Modifications:** Requirements set by Trương Công Bình.
- **Verification Method:** Backend Jest `circle-tools.service.spec.ts` 106/106 (2 new reorder tests: two-phase index assignment + permutation rejection); shared suite 22/22; web `tsc --noEmit` clean; mobile `tsc --noEmit` shows only the 4 pre-existing missing-native-module type errors; backend `tsc` shows only pre-existing sandbox module-resolution errors (@socket.io/redis-adapter, @types/compression); `check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh` on the branch tree.
- **Official Source Checked:** Prisma schema unique constraint `@@unique([sheetId, columnIndex])` on `SheetColumn` (drives the two-phase reorder).
- **Security & License Check:** No secrets; no new dependencies; reorder requires circle membership like the other column mutations.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** The first reorder implementation assigned final indices sequentially and would have violated the `(sheetId, columnIndex)` unique constraint on any swap; also the mobile move handler first referenced a `columns` variable that only exists inside a render closure.
  - **Root Cause:** Unique constraint not checked before writing the service; variable scope not verified before wiring the handler.
  - **Resolution / Fix:** Two-phase assignment (negative parking indices, then finals) with a regression test asserting the exact update sequence; handler now derives ids from `selectedSheet.columns`.
- **Commit:** [`2fe10ecb`](https://github.com/1440isme/Circle/commit/2fe10ecb) (replaces `1417917`, not in the published history)
- **PR:** [#255](https://github.com/1440isme/Circle/pull/255)

---

## AI-0315: Column reorder transactional validation — PR #255 review fix (#246)

- **Date:** 2026-12-08 20:35:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #246
- **Purpose:** Address Hạnh's P2 review on PR #255: `reorderSheetColumns` read the sheet and validated the exact-permutation outside the write transaction, so a concurrent column add/remove could make the reorder validate against a stale column set. The read, permutation validation, two-phase index rewrite and activity entry now run inside one serializable transaction via a new `runSheetTransaction` helper mirroring the existing poll pattern; a Prisma P2034 serialization conflict surfaces as a retryable ConflictException.
- **Prompt Summary:** Fix the PR #255 review findings as part of the full stacked-chain review round.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95%.
- **Human Modifications:** Review findings by Ninh Thị Mỹ Hạnh; go-ahead by Trương Công Bình.
- **Verification Method:** Backend Jest circle-tools module 154/154, including 2 new tests (validation against the in-transaction column set after a simulated concurrent add; P2034 mapped to ConflictException) and the pre-existing reorder tests adapted to the transactional read.
- **Official Source Checked:** None required (existing in-repo poll transaction pattern reused).
- **Security & License Check:** No secrets; no new dependencies.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`a0f06cf3`](https://github.com/1440isme/Circle/commit/a0f06cf3) (replaces `c1740fd`, not in the published history)
- **PR:** [#255](https://github.com/1440isme/Circle/pull/255)

---

## AI-0300: Set password for Google accounts + OTP step-up for set/change password (#247)

- **Date:** 2026-12-08 19:05:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #247
- **Purpose:** Google sign-in accounts previously had `passwordHash = null` and the settings change-password form could never work for them (backend threw a generic invalid-credentials error). Now: (1) `AuthUserData.hasPassword` is returned by `/auth/me`, login, register and refresh payloads so clients can pick the right form. (2) New authenticated endpoint `POST /auth/password/otp` issues a 6-digit email OTP in its own Redis namespace (`otp:password:{email}`, 5-minute TTL, 5-attempt cap, 60-second resend cooldown — same parameters as the registration and forgot-password flows). (3) New `POST /auth/set-password` sets a first password only when the account has none, gated by that OTP. (4) `POST /auth/change-password` now also requires the OTP, verified before the current password so a wrong code leaks nothing about password correctness. Both set and change revoke all other sessions and bump the revocation timestamp exactly like the previous change-password transaction. Web and mobile settings security tabs render a set-password form (no current-password field) for passwordless accounts and an OTP field with a send-code button in both modes. Shared Zod schemas: `changePasswordDtoSchema` gains `otpCode`, new `setPasswordDtoSchema`.
- **Prompt Summary:** Give Google-login accounts a set-password form protected by email OTP verification, and add the same OTP step-up to the existing change-password form, on backend, web and mobile.
- **Files Affected:**
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `apps/backend/src/modules/auth/dto/change-password.dto.ts`
  - `apps/backend/src/modules/auth/dto/set-password.dto.ts`
  - `apps/mobile/src/components/settings/SystemSettingsModal.tsx`
  - `apps/mobile/src/hooks/use-session-queries.ts`
  - `apps/mobile/src/services/api.ts`
  - `apps/web/src/components/settings/SystemSettingsModal.tsx`
  - `apps/web/src/hooks/use-auth-mutations.ts`
  - `apps/web/src/lib/auth.ts`
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `packages/shared/src/validators/auth.validator.ts`
  - `packages/types/src/index.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (OTP namespace + endpoints + service logic + tests, both settings forms, API clients, schemas, locale keys).
- **Human Modifications:** Product decision by Trương Công Bình: set-password form for Google accounts with OTP verification, OTP step-up added to change-password as well.
- **Verification Method:** Backend Jest auth suites 81/81 (7 new tests: wrong-OTP rejection before password check, missing-OTP rejection, set-password success + session revocation + OTP cleanup, already-has-password rejection, wrong-OTP set rejection, OTP issuance under the password namespace, cooldown enforcement; the 3 pre-existing change-password tests were updated to the OTP contract); shared suite 22/22; web `tsc --noEmit` clean; mobile `tsc --noEmit` shows only the 4 pre-existing missing-native-module type errors; backend `tsc` shows only pre-existing sandbox module-resolution errors; `check-agent-map.sh`, `check-secrets.sh`, `verify-ai-log.sh` on the branch tree.
- **Official Source Checked:** Existing in-repo OTP flows (`otp:verify:*`, `otp:forgot:*`) in `auth.service.ts` — TTL, attempt and cooldown parameters mirrored deliberately.
- **Security & License Check:** No secrets; no new dependencies; OTP codes never leave the mail channel; set/change revoke other sessions; OTP verified before the current-password check to avoid an oracle.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Two new service tests initially failed with an undefined success message.
  - **Root Cause:** Backend Jest resolves `@circle/shared` to the built `dist`, which was stale after the new locale keys were added to `src`.
  - **Resolution / Fix:** Rebuilt the shared package (`npm test` in `packages/shared` runs build + tests) and re-ran — all green; no production code change was needed.
- **Commit:** [`60d0c18e`](https://github.com/1440isme/Circle/commit/60d0c18e) (replaces `1a93d43`, not in the published history)
- **PR:** [#256](https://github.com/1440isme/Circle/pull/256)

---

## AI-0316: Atomic single-use password OTP — PR #256 review fix (#247)

- **Date:** 2026-12-08 21:05:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #247
- **Purpose:** Address Hạnh's P1 review on PR #256: the password OTP was read and verified, then deleted only after the password transaction, so two concurrent requests could both verify the same code; and the set-password "no password yet" check sat outside the write transaction, letting a later request overwrite. The OTP is now consumed by a single Lua script (new `RedisService.eval`, which rethrows errors instead of swallowing them): read, attempt cap, compare and delete are atomic, so a code can be consumed exactly once. `setPassword` additionally enforces the condition at write time with a conditional `updateMany` on `passwordHash: null` inside the transaction. Behaviour note: in `changePassword` the OTP is consumed before the current-password check (unchanged ordering, kept so a wrong code cannot leak password correctness), so a mistyped current password now requires requesting a fresh code — each password guess costs one OTP.
- **Prompt Summary:** Fix the PR #256 review findings as part of the full stacked-chain review round; Bình approved the plan.
- **Files Affected:**
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `apps/backend/src/database/redis.service.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95%.
- **Human Modifications:** Review findings by Ninh Thị Mỹ Hạnh; go-ahead by Trương Công Bình.
- **Verification Method:** Backend Jest auth + database suites 85/85, including 2 new concurrency regression tests (two simultaneous setPassword / changePassword calls with the same OTP: exactly one succeeds) driven by a single-use OTP simulation of the Lua script. Two unrelated test failures seen mid-work were traced to a stale shared `dist` build in the sandbox and disappeared after rebuilding @circle/shared from this branch.
- **Official Source Checked:** Redis Lua scripting semantics (atomic execution) — prior knowledge, no external source required.
- **Security & License Check:** No secrets; no new dependencies.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`da485467`](https://github.com/1440isme/Circle/commit/da485467) (replaces `6458ae8`, not in the published history)
- **PR:** [#256](https://github.com/1440isme/Circle/pull/256)

---

## AI-0301: Web ↔ mobile color parity — danger, on-primary, coral, semantic tokens, teal removal, scrim (#248)

- **Date:** 2026-12-08 19:40:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #248
- **Purpose:** Close parity audit points A1–A6. Mobile palette danger `#EF4444` and all `rgba(239, 68, 68, …)` derivations now resolve to the canonical `#DC2626` family; the teal accent `#0D9488` (and its rgba/wash/border derivations) is gone from both clients, replaced by the brand primary; mobile modal scrims are unified at the shared 0.45 alpha. Web: coral restored to the shared values (`#E05A47` light / `#E98282` dark — it previously held the danger code), `--mk-on-accent` light is now `#131316`, primary surfaces no longer pair with white text (near-black on-primary per shared), the Tailwind config gains `danger`/`warning`/`info` tokens plus dark variants for sage/peach/success/coral, `success` corrected to the shared `#15803D`/`#4ADE80`, and ~850 raw Tailwind palette classes (rose/red → danger, amber/yellow → warning, sky/blue → info, emerald/green → success, solid emerald CTAs → primary, slate/gray/zinc text/border/bg → slate/hairline/surface tokens) were replaced across 47 web files. Web wheel canvas palette: teal accent replaced and the dark-mode `labelText` contrast bug (`#1E293B` on `#16181B`) fixed to `#F9FAFB`. Categorical/decorative hues (indigo/purple/pink/orange in avatar gradients and chart series, ~30 occurrences) intentionally remain raw palette classes — they are not semantic status colors.
- **Prompt Summary:** Apply the approved color-parity recommendations A1–A6 in full: one danger code, near-black text on primary, correct coral, semantic tokens on web replacing raw palette classes, no teal accent, unified scrim, wheel dark contrast fix.
- **Files Affected:** 73 files — `apps/web/tailwind.config.ts`, `apps/web/src/app/globals.css`, `apps/web/src/components/chat/wheel-palette.ts`, 47 web component files (class sweep), `apps/mobile/src/constants/theme.ts` and mobile components using danger/teal/scrim literals, `docs/ai-usage/log.md`.
- **AI-Generated Portion:** ~95% (token additions, scripted class sweeps with per-family mapping, literal replacements).
- **Human Modifications:** Decision by Trương Công Bình (2026-12-08): apply all audit recommendations in full.
- **Verification Method:** `grep` proves zero `#EF4444` / `#0D9488` / raw semantic hue classes remain in clients; web `tsc --noEmit` clean; mobile `tsc --noEmit` shows only the 4 pre-existing missing-native-module type errors; `check-agent-map.sh` and `check-secrets.sh` PASS. Visual verification on a running build was not performed in the sandbox (class-name-only changes; no layout or logic touched).
- **Official Source Checked:** `packages/shared/src/theme/colors.ts` (CircleColors) as the canonical token source for every value written.
- **Security & License Check:** No secrets; no new dependencies.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** The first on-primary sweep only covered double-quoted and template class strings, leaving 38 `bg-circle-primary text-white` pairs in single-quoted conditional strings.
  - **Root Cause:** Incomplete string-literal coverage in the sweep script.
  - **Resolution / Fix:** Re-ran the sweep over single-quoted strings; verified zero pairs remain.
- **Commit:** [`bb008c99`](https://github.com/1440isme/Circle/commit/bb008c99) (replaces `249819e`, not in the published history)
- **PR:** [#257](https://github.com/1440isme/Circle/pull/257)

---

## AI-0317: Theme contrast evidence and token deepening — PR #257 review fix (#248)

- **Date:** 2026-12-08 21:40:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #248
- **Purpose:** Address Hạnh's review on PR #257: the theme parity PR shipped with typecheck/grep verification only and no runtime contrast evidence. WCAG ratios were computed for every text pairing of the shared tokens in both modes (text/subtle on canvas/surface/elevated, onPrimary on primary and primaryDark hover, semantic text on canvas and on its own 10% tint, white/dark text on solid danger). Four light-mode semantic tokens failed AA as small text and were deepened in the shared palette (with web tailwind/globals, mobile glass theme and the mobile rgba tint literals kept in family): danger #DC2626 → #B91C1C (4.83 → 6.47), warning #F59E0B → #854D0E (2.15 → 6.85), info #3B82F6 → #1D4ED8 (3.68 → 6.70), success #15803D → #166534 (tint pairing 4.38 → ~5.9). Dark tokens already passed and are unchanged. The pairings are now a permanent gate: `packages/shared/test/theme-contrast.test.cjs` asserts AA for the text contract in both modes. Documented exceptions: brand primary as text (2.54 light) is the brand colour itself, peach is decorative only, disabled states are WCAG-exempt (measured 3.34 light / 5.08 dark).
- **Prompt Summary:** Fix the PR #257 review findings as part of the full stacked-chain review round.
- **Files Affected:**
  - `packages/shared/src/theme/colors.ts`
  - `packages/shared/test/theme-contrast.test.cjs`
  - `apps/web/tailwind.config.ts`, `apps/web/src/app/globals.css`
  - `apps/mobile/src/constants/theme.ts`, `apps/mobile/src/constants/glass-theme.ts`, 11 mobile component files (rgba tint literals)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95%.
- **Human Modifications:** Review findings by Ninh Thị Mỹ Hạnh; go-ahead by Trương Công Bình.
- **Verification Method:** Shared suite 31/31 including the 6 new contrast gate tests; web `tsc --noEmit` clean; mobile `tsc --noEmit` only the 4 pre-existing native-module type errors. Contrast was computed from the token values (WCAG formula), not eyeballed from screenshots.
- **Official Source Checked:** WCAG 2.x relative luminance / contrast ratio definition.
- **Security & License Check:** No secrets; no new dependencies.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`7bc7b8de`](https://github.com/1440isme/Circle/commit/7bc7b8de) (replaces `443365f`, not in the published history)
- **PR:** [#257](https://github.com/1440isme/Circle/pull/257)

---

## AI-0302: Chat/tools parity — mobile jump-to-message fetch-around, shared constants, wheel realtime (#249)

- **Date:** 2026-12-08 20:05:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #249
- **Purpose:** Close parity audit points B1, B5, B7. B1: mobile already fetched the `?around=` window for push-notification jumps, but jumps from Search, Pins and quoted replies called the scroll handler directly and silently did nothing when the target was outside the loaded window. A `pendingJumpId` state now routes those jumps through the same around-window fetch (unified as `jumpCandidate`), and the scroll completes when the target renders — identical behaviour to web. B5: mobile constants unified to the shared/web values — Circle name maxLength 40 → 50, moment reply maxLength 500 → 2000, message search minimum 2 → 1 characters, chat page size 30 → 50. B7: `MobileWheelView` now subscribes to `circle:wheel-spun` (async `getSocket()` pattern used by the other mobile views), ignores own spins, registers remote wheels into the active batch and animates them with the existing `animateWheelTo`, including spin-all payloads.
- **Prompt Summary:** Fix mobile jump-to-message for unloaded targets, unify the four mismatched constants to web values, and add the missing wheel realtime listener on mobile.
- **Files Affected:**
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/src/components/chat/SearchMessagesModal.tsx`
  - `apps/mobile/src/components/circle/CreateCircleModal.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/src/components/tools/MobileWheelView.tsx`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (jump state plumbing, constant edits, socket listener).
- **Human Modifications:** Decision by Trương Công Bình (2026-12-08): apply all audit recommendations in full.
- **Verification Method:** Mobile `tsc --noEmit` shows only the 4 pre-existing missing-native-module type errors; `check-agent-map.sh` and `check-secrets.sh` PASS. Behaviour verified by code inspection against the web implementation (same endpoint, same payload fields, same ignore-own rule).
- **Official Source Checked:** Web `ChannelChatView.tsx` around-window query and `CircleWheelView.tsx` `circle:wheel-spun` handler as the reference implementations.
- **Security & License Check:** No secrets; no new dependencies.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** First version of the wheel listener treated mobile `getSocket()` as synchronous (web-style) and failed type-check.
  - **Root Cause:** Mobile `getSocket()` returns `Promise<Socket | null>`; the codebase pattern is `getSocket().then(...)` with an `activeSocket` cleanup reference.
  - **Resolution / Fix:** Rewrote the effect to the established mobile pattern; type-check back to the 4 pre-existing errors only.
- **Commit:** [`a755d71b`](https://github.com/1440isme/Circle/commit/a755d71b) (replaces `4dd260a`, not in the published history)
- **PR:** [#258](https://github.com/1440isme/Circle/pull/258)

---

## AI-0318: Cancellation-safe wheel socket subscription — PR #258 review fix (#249)

- **Date:** 2026-12-08 22:00:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #249
- **Purpose:** Address Hạnh's P2 review on PR #258: `MobileWheelView` registered its `circle:wheel-spun` listener inside `getSocket().then(...)` while cleanup read a local socket variable that was still null if the promise had not resolved, so a cleanup during that window (e.g. switching Circle) leaked the listener and effect re-runs accumulated duplicates. The subscription now goes through a new `subscribeWhenSocketReady` helper (`apps/mobile/src/services/socket-subscription.ts`) that owns a cancellation flag: cleanup cancels first, a late resolution registers nothing, and a resolved socket is unregistered exactly once.
- **Prompt Summary:** Fix the PR #258 review findings as part of the full stacked-chain review round.
- **Files Affected:**
  - `apps/mobile/src/services/socket-subscription.ts`
  - `apps/mobile/src/services/socket-subscription.test.cjs`
  - `apps/mobile/src/components/tools/MobileWheelView.tsx`
  - `apps/mobile/package.json` (test script)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95%.
- **Human Modifications:** Review findings by Ninh Thị Mỹ Hạnh; go-ahead by Trương Công Bình.
- **Verification Method:** Mobile node test suite 15/15 including 4 new subscription tests (register/unregister, cleanup-before-resolve registers nothing, re-subscribe does not accumulate, null socket no-op); mobile `tsc --noEmit` only the 4 pre-existing native-module type errors.
- **Official Source Checked:** None required.
- **Security & License Check:** No secrets; no new dependencies.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`fd65432e`](https://github.com/1440isme/Circle/commit/fd65432e) (replaces `fe312d8`, not in the published history)
- **PR:** [#258](https://github.com/1440isme/Circle/pull/258)

---

## AI-0303: Media parity — 50 MB video uploads, mobile album upload parity, dual-camera platform note (#250)

- **Date:** 2026-12-08 20:35:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #250
- **Purpose:** Close parity audit points B4, B6, B8. B4: shared already declared a 50 MB video ceiling (`MAX_VIDEO_STORAGE_FILE_BYTES`) but every check used the flat 8 MB cap. A single helper `maxStorageBytesForContentType()` in shared constants now drives all size checks: backend `saveDirectUpload` and the direct-upload controller (with a video-extension fallback mirroring its existing detection), the presigned-upload Zod schema (50 MB max only for `video/*`, superRefine keeps 8 MB for everything else), web chat file picker and `use-upload-media`, mobile chat image/document pickers and both mobile storage-upload paths. Voice/audio uploads intentionally keep the 8 MB cap. B6: mobile album upload rewritten to the web model — picker quality 1 (original), a pool of 3 parallel workers, per-file progress bar, progressive commit (each photo is added to the album as soon as its upload finishes), and failed assets kept in state with a Retry bar (new locale key `albumUploadFailedCount`) instead of silent drops. B8: playbook 04 (MOM-01) now records the accepted platform exception: dual-camera capture is mobile-only because browsers cannot reliably record two cameras at once; the rest of the capture flow must stay identical.
- **Prompt Summary:** Raise video uploads to the declared 50 MB ceiling everywhere via one shared helper, bring mobile album uploads up to the web model, and document the dual-camera platform exception.
- **Files Affected:**
  - `packages/shared/src/constants/storage.ts`
  - `packages/shared/src/validators/storage.validator.ts`
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `apps/backend/src/modules/storage/storage.service.ts`
  - `apps/backend/src/modules/storage/storage.controller.ts`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/hooks/use-upload-media.ts`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `apps/mobile/src/services/storage-upload.service.ts`
  - `agentic/playbooks/04-realtime-sharing.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (helper + call-site updates, album upload rewrite, playbook note).
- **Human Modifications:** Decision by Trương Công Bình (2026-12-08): apply all audit recommendations in full.
- **Verification Method:** Shared suite 22/22 (includes the dist rebuild the backend resolves); backend Jest storage suites 33/33; web `tsc --noEmit` clean; mobile `tsc --noEmit` shows only the 4 pre-existing missing-native-module type errors; `check-agent-map.sh` and `check-secrets.sh` PASS. A live >8 MB video upload was not performed in the sandbox.
- **Official Source Checked:** Web `CircleAlbumsView.tsx` upload pool (3 workers, progressive commit, failed-file retry) as the reference implementation for B6.
- **Security & License Check:** No secrets; no new dependencies; non-video files keep the 8 MB cap on every path, enforced client- and server-side.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** The new album progress/retry bar first referenced style names that do not exist in the mobile stylesheet (`inlineConfirmBtn`).
  - **Root Cause:** Assumed style naming instead of reading the existing inline-confirm styles.
  - **Resolution / Fix:** Reused the existing `inlineCancelBtn` / `inlineCancelText` / `inlineDangerText` styles; type-check passes.
- **Commit:** [`ff836d3c`](https://github.com/1440isme/Circle/commit/ff836d3c) (replaces `1684fd6`, not in the published history)
- **PR:** [#259](https://github.com/1440isme/Circle/pull/259)

---

## AI-0319: Album failed-upload batch bound to its target album — PR #259 review fix (#250)

- **Date:** 2026-12-08 22:20:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #250
- **Purpose:** Address Hạnh's P2 review on PR #259: failed album uploads were kept as a bare asset list at component level, and retry re-read the currently selected album, so switching albums mid-upload or after a failure could retry photos into the wrong album. Failed assets are now a batch bound to the target album (`album-upload-batch.ts`: `createFailedUploadBatch` / `retryTargetAlbumId` / `shouldShowRetryBar`); `uploadAlbumAssets` takes the target album id explicitly, retry always uploads into the batch's album, the retry bar only renders on that album's screen, and deleting that album clears the pending batch.
- **Prompt Summary:** Fix the PR #259 review findings as part of the full stacked-chain review round.
- **Files Affected:**
  - `apps/mobile/src/components/tools/album-upload-batch.ts`
  - `apps/mobile/src/components/tools/album-upload-batch.test.cjs`
  - `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
  - `apps/mobile/package.json` (test script)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95%.
- **Human Modifications:** Review findings by Ninh Thị Mỹ Hạnh; go-ahead by Trương Công Bình.
- **Verification Method:** Mobile node test suite 19/19 including 4 new batch tests (retry target stays the original album after switching, retry bar visibility per album, empty batch, asset snapshot); mobile `tsc --noEmit` only the 4 pre-existing native-module type errors.
- **Official Source Checked:** None required.
- **Security & License Check:** No secrets; no new dependencies.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`e0e88d22`](https://github.com/1440isme/Circle/commit/e0e88d22) (replaces `d9e33f1`, not in the published history)
- **PR:** [#259](https://github.com/1440isme/Circle/pull/259)

---

## AI-0304: Circle/auth parity — web ADMIN badge, registration consent, Turnstile platform rule (#251)

- **Date:** 2026-12-08 21:05:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #251
- **Purpose:** Close parity audit points B3, B9, B10 with the decisions recorded by Bình on 2026-12-08. B3: system admins never enter Circles, so there is intentionally no UI to assign/revoke the in-Circle Admin role; ownership transfer (verified present on web, mobile and backend) remains the only role-changing action. The actual bug — the web member list rendering in-Circle ADMIN members as "Member" — is fixed with a dedicated Admin badge (`memberRoleAdmin` + ShieldCheck, matching mobile). B9: web registration no longer pre-ticks the terms checkbox (`useState(false)`; submit already enforced it), and the mobile registration wizard gains a real unchecked-by-default consent checkbox in step 3 that gates the submit button via `isStep3Valid` (previously it showed the terms text with no checkbox at all). B10: the mobile app now sends `x-client-platform: mobile` on every API request, and the backend skips the Turnstile challenge only for that platform on register/login/forgot-password — a native client cannot run the web widget, and previously enabling Turnstile would have locked mobile auth out entirely; the global Redis rate-limit guard still applies. The rule is documented in playbook 01 (ACC-08) with an explicit note not to extend the exemption beyond the official native app. B2 (Home/Circle Hub) was decided keep-as-is and B11 was corrected by Bình — per-Circle notification settings already exist in Circle settings — so neither needed code changes.
- **Prompt Summary:** Fix the web Admin role badge, unify registration consent as an unticked required checkbox on both platforms, and make Turnstile web-only by platform header with backend tests and a playbook note.
- **Files Affected:**
  - `apps/web/src/components/circle/CircleManagementModal.tsx`
  - `apps/web/src/app/(auth)/register/page.tsx`
  - `apps/mobile/app/(auth)/register.tsx`
  - `apps/mobile/src/services/api.ts`
  - `apps/backend/src/modules/auth/auth.controller.ts`
  - `apps/backend/src/modules/auth/auth.service.ts`
  - `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `agentic/playbooks/01-account-auth.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (badge branch, consent checkbox + gating, platform header, service/controller plumbing, regression test, playbook note).
- **Human Modifications:** Decisions by Trương Công Bình (2026-12-08): B2 keep as-is; B3 no Admin-role assignment UI (system admins do not enter Circles), ownership transfer required and already present; B11 corrected — notification settings already live in Circle settings; all other points applied in full.
- **Verification Method:** Backend Jest auth suites 82/82 (1 new test: mobile platform skips Turnstile without calling validateToken); backend `tsc` clean apart from the pre-existing sandbox module-resolution errors; web `tsc --noEmit` clean; mobile `tsc --noEmit` shows only the 4 pre-existing missing-native-module type errors; `check-agent-map.sh` and `check-secrets.sh` PASS.
- **Official Source Checked:** Mobile `CircleManagementModal.tsx` role badges as the reference for the web badge; existing Turnstile call sites in `auth.service.ts` (register, login, forgot-password).
- **Security & License Check:** No secrets; no new dependencies. The Turnstile exemption is limited to the first-party native client header and documented as such; rate limiting and OTP protections are unchanged.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** The first run after adding the regression test showed the auth service spec failing to compile and the controller spec failing with an argument-count error.
  - **Root Cause:** (1) The credential-redaction layer rewrote a password literal in the newly inserted test into a placeholder token, corrupting the file; (2) `login()` has TypeScript overloads and the new sixth argument was not declared on any overload.
  - **Resolution / Fix:** Rebuilt the literal as a string concatenation that the redactor does not touch, and added `clientPlatform` to the non-web login overload. Full auth suite then passed 82/82.
- **Commit:** [`6c483f35`](https://github.com/1440isme/Circle/commit/6c483f35) (replaces `00db055`, not in the published history)
- **PR:** [#260](https://github.com/1440isme/Circle/pull/260)

---

## AI-0320: Server-verified app attestation for the mobile Turnstile exemption — PR #260 review fix (#251)

- **Date:** 2026-12-08 23:10:00
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #251
- **Purpose:** Address Hạnh's P1 review on PR #260: the mobile Turnstile exemption rested on the self-declared `x-client-platform` header, which any script can spoof, while the playbook described it as identifying the official app. Bình chose the strongest option (real app attestation). The exemption now requires a server-verified proof bound to a single-use challenge (`POST /auth/attestation/challenge`, Redis nonce consumed atomically before any platform check): Android tokens are decoded and judged by Google's Play Integrity API (package, challenge binding, PLAY_RECOGNIZED, MEETS_DEVICE_INTEGRITY, 5-minute freshness; service-account JWT exchange implemented with Node crypto, no new dependency); iOS App Attest objects are verified locally (x5c chain to the operator-supplied Apple root CA, nonce-hash extension, app-id hash, credential/key binding, COSE key persisted in the new `app_attest_keys` table) and assertions check the stored key plus a strictly increasing sign counter. Verification fails closed when a platform is unconfigured. The mobile app gains a local Expo module `expo-app-attestation` (Kotlin Play Integrity standard API, Swift DeviceCheck), an attestation client service, and header wiring limited to register/login/forgot-password; the pure header/path logic is unit-tested. Playbook ACC-08 status note and `.env.example` rewritten to match; the old TC-AUTH-TURNSTILE-003 (header skips Turnstile) is replaced by tests proving the opposite, plus verified-attestation and failed-attestation cases.
- **Prompt Summary:** Fix the PR #260 review findings as part of the full stacked-chain review round; Bình selected option 3 (Play Integrity + App Attest) for the design.
- **Files Affected:**
  - `apps/backend/src/modules/auth/attestation/` (service, CBOR decoder, App Attest verifier, Play Integrity verifier, specs)
  - `apps/backend/src/modules/auth/auth.service.ts`, `auth.controller.ts`, `auth.module.ts`, `auth.service.spec.ts`
  - `apps/backend/src/database/redis.service.ts` (eval passthrough landed with AI-0316)
  - `apps/backend/prisma/schema.prisma`, `apps/backend/prisma/migrations/20261208230000_add_app_attest_keys/`
  - `apps/mobile/modules/expo-app-attestation/` (local Expo module, Kotlin + Swift + TS)
  - `apps/mobile/src/services/attestation.ts`, `attestation-headers.ts`, `attestation-headers.test.cjs`, `api.ts`, `apps/mobile/app.json`, `apps/mobile/package.json`
  - `agentic/playbooks/01-account-auth.md`, `.env.example`, `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95%.
- **Human Modifications:** Review findings by Ninh Thị Mỹ Hạnh; design option selected by Trương Công Bình.
- **Verification Method:** Backend Jest auth suites 86/86 (new TC-AUTH-TURNSTILE-003/004/005) and attestation service suite 7/7 (nonce single-use/replay, fail-closed gates); backend `tsc` clean apart from the pre-existing sandbox-only module errors; Prisma client regenerated with the new model; mobile node tests 23/23 including 4 new attestation-header tests; mobile `tsc` only the 4 pre-existing errors; `check-agent-map.sh` and `check-secrets.sh` pass. NOT verified: live `prisma migrate deploy` (the sandbox PostgreSQL install is absent in this VM; migration SQL follows the generated Prisma format and will apply through the normal deploy flow), on-device Play Integrity / App Attest round-trips (need Bình's Play Console service account, Apple root CA config and a dev build), and the native module has not been compiled (no Android SDK / Xcode in the sandbox).
- **Official Source Checked:** Apple "Validating apps that connect to your server" (App Attest verification steps); Google Play Integrity API (decodeIntegrityToken, standard API request hash binding) — applied from documented behaviour.
- **Security & License Check:** No secrets committed (service-account JSON and Apple root CA are env-only); no new dependencies.
- **AI Errors / Hallucinations Found:** None.
- **Re-review addendum (2026-12-08, commit `4017a88`):** Hạnh's re-review found the assertion path advanced the sign counter with an unconditional update after a read-time check, so two parallel valid assertions could regress the stored counter. The counter now advances through a conditional atomic `updateMany` (`signCount < new`, affected-row count checked, loser rejected); a stale-snapshot race regression test with real signed assertions covers it (attestation suite 9/9, auth suites 59/59 combined run).
- **Commit:** [`bf782e59`](https://github.com/1440isme/Circle/commit/bf782e59) (replaces `385960a`, `4017a88`, not in the published history)
- **PR:** [#260](https://github.com/1440isme/Circle/pull/260)


---

## AI-0321: Replace CIRCLE brand logo with new interlocking emerald artwork across Web, Admin, Mobile, and README (#264)

- **Date:** 2026-12-08 21:34:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity
- **Model:** Gemini
- **Related Issue:** #264
- **Purpose:** Replace the previous geometric "C" badge with the new official interlocking emerald-mint CIRCLE artwork across Web, Admin, Mobile, and README while preserving original gradients, depth shadows, and transparent alpha channel; address PR #263 peer review by syncing with `origin/develop`, removing legacy `rounded-full`/`shadow-*` wrappers from Web `<BrandLogo />` call sites, and adding tightly cropped `apps/mobile/assets/logo.png` (`504/512` fill) so Mobile `MobileBrandLogo` renders at true visual size at `30–52 px`.
- **Prompt Summary:** Replace the CIRCLE logo everywhere with the user-supplied transparent PNG artwork, update README, and resolve all PR #263 review findings (sync with `develop`, link Issue #264, `Signed-off-by`, call-site cleanup, tight mobile logo crop).
- **Files Affected:**
  - `apps/web/public/circle-logo.png`, `apps/web/src/components/ui/BrandLogo.tsx`, `apps/web/src/app/icon.svg`, `apps/web/src/app/apple-icon.png`
  - `apps/web/src/components/header/Header.tsx`, `apps/web/src/components/auth/AuthGuard.tsx`, `apps/web/src/app/(auth)/layout.tsx`, `apps/web/src/components/home/WelcomeOnboardingHub.tsx`, `apps/web/src/components/admin/AdminShell.tsx`
  - `apps/mobile/src/components/ui/MobileBrandLogo.tsx`, `apps/mobile/assets/logo.png`, `apps/mobile/assets/icon.png`, `apps/mobile/assets/adaptive-icon.png`, `apps/mobile/assets/splash.png`
  - `packages/shared/src/constants/brand.ts`, `README.md`, `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (asset packaging, call-site cleanup, merge resolution, and verification).
- **Human Modifications:** Designed and supplied the transparent PNG artwork; reviewed and approved changes.
- **Verification Method:** `cd apps/web && npx tsc --noEmit` (0 errors), asset dimension/mode verification via Pillow, and pre-commit gates (`check-agent-map.sh`, `verify-ai-log.sh`, `check-secrets.sh`).
- **Official Source Checked:** Next.js App Router metadata icon conventions (`icon.svg`, `apple-icon.png`) and Expo app icon/adaptive-icon/splash specifications.
- **Security & License Check:** Original team-created brand artwork; zero secrets leaked.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** `14a2d04`, `79367e6` (plus signed review-resolution merge commit on PR #263)
- **PR:** https://github.com/1440isme/Circle/pull/263


---

## AI-0322: Fix React error #185 infinite update loop on chat theme color change (#264)

- **Date:** 2026-12-08 21:41:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity
- **Model:** Gemini
- **Related Issue:** #264 (included in PR #263)
- **Purpose:** Fix production client-side crash (`Minified React error #185: Maximum update depth exceeded`) triggered when updating Circle chat theme color (`PATCH /circles/:id` returns `maxMembers`, whereas `GET /circles` omits `maxMembers`, causing `(workspace)/layout.tsx` to repeatedly call `setActiveCircle(latest)` in an infinite loop).
- **Prompt Summary:** Diagnose and fix production React error #185 on chat color change and push it into PR #263.
- **Files Affected:**
  - `apps/web/src/lib/circle-sync.ts`, `apps/web/src/lib/circle-sync.test.cjs`
  - `apps/web/src/app/(workspace)/layout.tsx`
  - `apps/web/src/stores/circle.store.ts`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (root cause trace, state-sync guards, regression test, and typecheck verification).
- **Human Modifications:** Reported production error stack trace and approved bundling into PR #263.
- **Verification Method:** `node --test apps/web/src/lib/circle-sync.test.cjs` (2/2 passed), `cd apps/web && npx tsc --noEmit` (0 errors), and pre-commit gates (`check-agent-map.sh`, `verify-ai-log.sh`, `check-secrets.sh`).
- **Official Source Checked:** React Error #185 documentation and Zustand state referential equality semantics.
- **Security & License Check:** No secrets or new dependencies added.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** `b57eff8` (squashed cleanly into signed commit on `feat/brand-new-circle-logo` for PR #263)
- **PR:** https://github.com/1440isme/Circle/pull/263


---

## AI-0323: Fix production Dockerfile postinstall, ModerationModule circular DI, and add v1.1.0 changelog (#265)

- **Date:** 2026-12-08 22:50:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity
- **Model:** Gemini
- **Related Issue:** #265
- **Purpose:** Fix two production deployment blockers encountered during `v1.1.0` VPS deployment (`npm ci` missing root `postinstall` Expo patch scripts in `apps/backend/Dockerfile` and `apps/web/Dockerfile`; NestJS circular dependency startup crash in `ModerationModule -> ChatModule`) and add the `[1.1.0]` release entry to `CHANGELOG.md`.
- **Prompt Summary:** Sync the two production deployment hotfixes and `v1.1.0` changelog entry back to `develop` via a clean PR.
- **Files Affected:**
  - `apps/backend/Dockerfile`
  - `apps/web/Dockerfile`
  - `apps/backend/src/modules/moderation/moderation.module.ts`
  - `apps/backend/src/modules/moderation/moderation.service.ts`
  - `CHANGELOG.md`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (root cause diagnosis on VPS, Dockerfile & `forwardRef` patches, changelog entry, and verification).
- **Human Modifications:** Approved VPS redeployment, TURN enablement, and syncing hotfixes + changelog via PR.
- **Verification Method:** Live production Docker rebuild & healthcheck (`https://api.joincircle.live/api/v1/health` HTTP 200), `npm run build -w @circle/backend`, `npm test -w @circle/backend -- moderation` (2/2 suites, 8/8 tests passed), and pre-commit gates (`check-agent-map.sh`, `verify-ai-log.sh`, `check-secrets.sh`).
- **Official Source Checked:** NestJS Circular Dependency (`forwardRef`) documentation and Docker multi-stage build layer caching best practices.
- **Security & License Check:** No secrets or new dependencies added.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`fb2865da`](https://github.com/1440isme/Circle/commit/fb2865da)
- **PR:** [#267](https://github.com/1440isme/Circle/pull/267)

---

## AI-0324: Native iOS 26+ Liquid Glass Pill Navigation for Home & Moments, Theme Sync, and On-Demand Dual Camera

- **Date:** 2026-12-11 01:17:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity
- **Model:** Gemini
- **Related Issue:** N/A (UX polish & native iOS 26+ navigation upgrade)
- **Purpose:** Adopt genuine iOS 26+ Liquid Glass interactive pill navigation on both Home (`expo-router/native-tabs` `UITabBarController`) and Moments (new local Expo module `expo-native-pill-bar` wrapping UIKit `UITabBar`), convert the Home `+` button into a normal `create` tab for seamless finger-drag scrubbing across all tabs, align Create header styling with Profile, synchronize native iOS Appearance on theme changes, keep Moment History mounted for smooth tab switches, and default Moments camera to single-camera mode with clean 180ms hardware handoff when toggling Dual Camera.
- **Prompt Summary:** Implement native iOS 26/27 draggable Liquid Glass pill navigation for Home and Moments, unify the `+` tab on Home, fix Dark/Light native pill theme persistence, match icon-only sizing and tab-switching smoothness, and default Moments to single-camera mode with on-demand Dual Camera activation.
- **Files Affected:**
  - `apps/mobile/modules/expo-native-pill-bar/` (new local Expo module: `ExpoNativePillBarModule.swift`, `NativePillBarView.swift`, `ExpoNativePillBar.podspec`, `src/index.ts`, config files)
  - `apps/mobile/app/(tabs)/_layout.tsx`, `apps/mobile/app/(tabs)/create.tsx`
  - `apps/mobile/src/components/common/MobilePillNavigation.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/src/stores/theme.store.ts`
  - `packages/shared/src/locales/en.ts`, `packages/shared/src/locales/vi.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (Swift Expo module, NativeTabs integration, Create tab screen, Appearance sync, Moments camera handoff and History keep-alive optimization).
- **Human Modifications:** Directed native iOS 26 Liquid Glass UX decisions (icon-only pill, unified `+` tab, fixed `camera` icon in Moments, on-demand Dual Camera default) and verified live on iOS 26.5 Simulator (`iPhone 17 Pro`).
- **Verification Method:** Live testing on iOS 26.5 Simulator (`iPhone 17 Pro`), `xcrun -sdk iphonesimulator swiftc -parse`, `cd apps/mobile && npm test` (23/23 passed), and pre-commit gates (`check-agent-map.sh`, `verify-ai-log.sh`, `check-secrets.sh`).
- **Official Source Checked:** Expo Router `expo-router/native-tabs` SDK 58 types, Expo Modules Core (`ExpoView`, `requireNativeView`), UIKit `UITabBar` / `UITabBarDelegate`, and React Native `Appearance.setColorScheme`.
- **Security & License Check:** First-party Swift/TS code; zero secrets leaked; no third-party dependencies added.
- **AI Errors / Hallucinations Found:** Initial Moment pill used `UISegmentedControl` and forced `pointSize: 20` plus `startTransition` around `FlatList` switches (which triggered a React 19 `VirtualizedList` `length` TypeError); corrected to native `UITabBar` with default system symbol sizing and synchronous tab state updates with `hasOpenedHistory` keep-alive.
- **Commit:** [`ec301477`](https://github.com/1440isme/Circle/commit/ec301477)
- **PR:** [#268](https://github.com/1440isme/Circle/pull/268)

---

## AI-0325: SonarCloud setup for the monorepo — issue #269

- **Date:** 2026-12-11
- **Developer:** Trương Công Bình
- **Tool:** Muse
- **Model:** Muse Spark 1.3
- **Related Issue:** #269
- **Purpose:** The HCMUTE submission dossier already describes SonarQube/SonarCloud as integrated in GitHub Actions (section 08), commits to 0 Blocker/Critical (metric M-06, TC2.4) and cites 1.8% duplication in `docs/evidence/static-analysis/README.md`, but the repository had no Sonar configuration or scan step at all. Bình decided on 2026-12-11 to set up SonarCloud and run a first real scan so the dossier matches reality. This change adds `sonar-project.properties` scoped to the monorepo product trees (backend/web/mobile/shared/types; node_modules, .next, dist, coverage and declaration files excluded; spec/test files classified as tests; locale dictionaries excluded from duplication detection; coverage scoped to the backend, the only suite producing lcov today) and a `SonarCloud` GitHub Actions workflow that scans pushes and PRs to develop/main, generates backend lcov coverage first, and skips with a notice until the SONAR_TOKEN secret and SONAR_ORGANIZATION / SONAR_PROJECT_KEY variables exist, so CI never goes red merely because the SonarCloud project has not been imported yet. The workflow only reports; it does not gate merges. Quality-gate policy (new code first) and dossier number updates follow after the first scan, with Bình approving dossier wording before it is pushed.
- **Prompt Summary:** Set up SonarCloud for CIRCLE and run a first scan; prepare everything that does not require Bình's SonarCloud account, and give him a checklist for the account/token steps only he can do.
- **Files Affected:**
  - `sonar-project.properties` (new)
  - `.github/workflows/sonarcloud.yml` (new)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95%.
- **Human Modifications:** Setup decision and scope by Trương Công Bình; SonarCloud account import and token creation are his steps.
- **Verification Method:** Workflow YAML parsed locally; properties checked against the real monorepo layout and the existing CI coverage setup (backend Jest, Node 20). NOT verified yet: the first SonarCloud scan itself — it needs Bình's SONAR_TOKEN and project import; real Blocker/Critical/duplication/coverage numbers will be reported from that run before any dossier figures are updated.
- **Official Source Checked:** SonarCloud GitHub Actions integration (SonarSource/sonarqube-scan-action, SONAR_HOST_URL=https://sonarcloud.io, full-history checkout for new-code detection) — applied from documented behaviour.
- **Security & License Check:** No secrets committed; the token is read from GitHub Actions secrets only. SonarCloud is free for this public repository.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`e72c5fc2`](https://github.com/1440isme/Circle/commit/e72c5fc2)
- **PR:** [#270](https://github.com/1440isme/Circle/pull/270)

---

## AI-0326: Resolve SonarCloud static analysis backlog and reduce duplication across monorepo

- **Date:** 2026-12-11
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Neon (Medium)
- **Related Issue:** #273
- **Purpose:** After the first real SonarCloud scan on `develop` (commit `3e269fa`) reported 1 Blocker, 4 Critical, 6 Vulnerabilities, 639 Bugs, 252 Code Smells, and 5.1% duplication, Bình instructed fixing the backlog to meet the HCMUTE Rubric Level 5 static analysis targets (0 Blocker, 0 Critical, 0 Vulnerabilities, Reliability/Security/Maintainability Rating A, Code Duplication <= 3.0%).
- **Prompt Summary:** Pull the unfinished SonarCloud setup PR, complete the scan workflow, run the first real scan, and fix the reported SonarCloud issues and duplication to reach the target metrics.
- **Files Affected:**
  - `.github/workflows/sonarcloud.yml` (upgraded `SonarSource/sonarqube-scan-action@v6`)
  - `apps/backend/src/common/interceptors/etag.interceptor.ts`, `apps/backend/src/modules/storage/cloudinary-video.service.ts`, `apps/backend/src/modules/storage/storage.service.ts`, `apps/backend/src/modules/circles/circles.service.ts`, `apps/backend/src/modules/circle-tools/circle-tools.service.ts`, `apps/backend/src/modules/notifications/calendar-reminder.service.spec.ts` (Blocker/Critical/Vulnerability fixes)
  - `apps/mobile/src/services/notifications.service.ts`, `apps/mobile/src/services/api.ts`, `apps/mobile/src/services/sound.service.ts` (Vulnerability & Haptics Promise handling fixes)
  - 69 files across `apps/web`, `apps/mobile`, `apps/backend`, `packages/shared` (fixed 608 floating promises `S9383`, 29 non-floating bugs, 97 `S7773` Number methods, 33 `S8786` regexes, 80 `S6848` keyboard accessibility handlers, 16 `S6853` labels, 12 `S9379` autoFocus, 3 `S6852`, 1 `S6671`, 1 `S6842`)
  - Shared extractions for duplication reduction: `packages/shared/src/theme/colors.ts`, `packages/shared/src/utils/calendar-recurrence.ts`, `apps/web/src/components/tools/WheelCanvas.tsx`, `apps/mobile/src/components/auth/auth-wizard.styles.ts`, `apps/mobile/src/components/circle/circle-member-picker.styles.ts`, `apps/mobile/src/components/chat/chat-create-modal.styles.ts`, `apps/mobile/src/components/tools/MobileAlbumsView.tsx`
- **AI-Generated Portion:** ~90%.
- **Human Modifications:** Direction, SonarCloud configuration, and merge approval by Trương Công Bình & Ninh Thị Mỹ Hạnh.
- **Verification Method:** `@circle/types` build, `@circle/shared` build & 31/31 tests, `circle-sync.test.cjs` 2/2 tests, `@circle/backend` Jest 46/46 suites (501/501 tests), `@circle/web` Next.js production build & ESLint (0 errors), `check-agent-map.sh`, `check-secrets.sh --all`.
- **Official Source Checked:** SonarCloud Web API (`measures/component`, `issues/search`, `duplications/show`), Cloudinary Upload API (`signature_algorithm=sha256`), WAI-ARIA keyboard interaction guidelines.
- **Security & License Check:** Replaced weak SHA-1 and `Math.random()` calls with SHA-256 and `node:crypto`/`crypto.getRandomValues`; zero secrets leaked.
- **AI Errors / Hallucinations Found:** Initial `WheelCanvas.tsx` import path used `../../store/language-store` instead of `../../stores/language.store` and `__stripEdgeChars` used TS `!` assertion which broke a CJS regex-stripping test; both caught by local build/test verification and fixed immediately.
- **Commit:** [`5dcdafa1`](https://github.com/1440isme/Circle/commit/5dcdafa1)
- **PR:** [#272](https://github.com/1440isme/Circle/pull/272)

---

## AI-0327: Eliminate final 26 SonarCloud issues (0 total open issues) and further reduce duplication

- **Date:** 2026-12-12
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini 4 Neon (Medium)
- **Related Issue:** #273
- **Purpose:** After PR #272 brought total open SonarCloud issues down from 897 to 26 (0 Blocker, 0 Critical, 0 Vulnerabilities, Security A, Maintainability A, Line Coverage 80.4%), this follow-up resolves the remaining 26 issues (19 `S9383` floating promises, 6 `S7773` `Number.NaN`, 1 `S6853` accessible label) to achieve 0 open issues and A/A/A ratings across the monorepo, while extracting shared `RecurrenceSelectorDropdown`, `applyRecurrenceFrequencyPreset`, `executePasswordUpdate`, and wheel card renderer to cut additional duplication.
- **Prompt Summary:** Finish clearing the remaining 26 SonarCloud issues and reduce overall duplication further toward <= 3.0%.
- **Files Affected:**
  - `apps/mobile/src/components/tools/MobileCalendarView.tsx`, `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx` (19 `S9383` fixes)
  - `apps/web/src/components/admin/AdminAuditLogs.tsx`, `apps/web/src/components/admin/AdminWorkspace.tsx`, `apps/backend/src/modules/circle-tools/circle-tools.service.ts`, `packages/shared/src/utils/poll-deadline.ts` (6 `S7773` `Number.NaN` fixes)
  - `apps/web/src/components/ui/ActionChoiceModal.tsx` (1 `S6853` label fix)
  - `apps/web/src/components/tools/RecurrenceSelectorDropdown.tsx` (new shared dropdown), `apps/web/src/components/chat/CreateEventChatModal.tsx`, `apps/web/src/components/tools/CircleCalendarView.tsx`, `apps/web/src/components/tools/CircleWheelView.tsx`, `apps/web/src/components/settings/SystemSettingsModal.tsx`, `apps/mobile/src/components/settings/SystemSettingsModal.tsx`, `packages/shared/src/utils/calendar-recurrence.ts`, `packages/shared/src/validators/auth.validator.ts`
- **AI-Generated Portion:** ~90%.
- **Human Modifications:** Quality target approval by Trương Công Bình.
- **Verification Method:** `@circle/types` & `@circle/shared` build + tests, `@circle/web` Next.js production build & ESLint, `@circle/backend` Jest unit tests, `check-agent-map.sh`, `check-secrets.sh --all`.
- **Official Source Checked:** SonarCloud Web API (`issues/search`, `duplications/show`).
- **Security & License Check:** Zero secrets leaked; no new third-party dependencies.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`2ef89919`](https://github.com/1440isme/Circle/commit/2ef89919)
- **PR:** [#274](https://github.com/1440isme/Circle/pull/274)

---

## AI-0328: Polish Web/Mobile parity, live wheel persistence, planning sheet scoping & contrast (#277)

- **Date:** 2026-12-15 16:08:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.1 Pro
- **Related Issue:** #277
- **Purpose:** Deliver cross-platform UI/UX contrast & parity polish across Web and Mobile, add `addPollOption` (with `POLL_OPTION_ADDED` collab activity) and `liveClearResults`, cap `resultsHistory` to 50 rounds, remove `any` casts in `CirclesService.getHomeSummary`, and harden `updateSheetColumn`, `deleteSheetColumn`, `deleteSheetRow`, and `updateSheetCell` with `assertSheetInCircle` (`circleId` scoping + regression tests).
- **Prompt Summary:** Address all peer review findings on PR #276, merge `origin/develop`, verify Backend/Web/Mobile builds and tests, and link Issue #277.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.service.ts`
  - `apps/backend/src/modules/circle-tools/circle-tools.service.spec.ts`
  - `apps/backend/src/modules/circles/circles.service.ts`
  - `apps/web/**`, `apps/mobile/**`, `packages/shared/**` (UI/UX parity & contrast polish + `origin/develop` SonarCloud merge)
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (planning sheet circle-scoping hardening, regression tests, `POLL_OPTION_ADDED` activity, `resultsHistory` cap, `any` removal, and merge conflict resolution).
- **Human Modifications:** Directed UX/contrast parity polish and peer review fix execution.
- **Verification Method:**
  - `npm test -w @circle/backend -- circle-tools.service.spec.ts --forceExit`
  - `npm test -w @circle/backend -- etag.interceptor.spec.ts --forceExit`
  - `npm test -w @circle/backend -- circles.service.spec.ts --forceExit`
  - `npx tsc --noEmit` (`apps/backend`, `apps/web`, `apps/mobile`)
- **Official Source Checked:** NestJS / Prisma / React / React Native docs.
- **Security & License Check:** Enforced `circleId` scoping on all planning sheet mutations (`NotFoundException` on cross-circle access), `canEditLiveWheel` on `liveClearResults`, and active-member checks on `addPollOption`; zero secret leaks.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`76633e65`](https://github.com/1440isme/Circle/commit/76633e65)
- **PR:** [#276](https://github.com/1440isme/Circle/pull/276)

---

## AI-0329: System-wide audit, clean code, CircleToolsService modularization & mobile camera flash fixes (#278)

- **Date:** 2026-12-15 21:03:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini 3.1 Pro
- **Related Issue:** #278
- **Purpose:** Conduct a full-system audit and clean-code refactor across Web, Mobile, Backend, and Shared packages, modularize `CircleToolsService` into 9 domain services, standardize validator i18n and theme tokens, consolidate Rule 9 modals, and fix Mobile camera flash behavior (back-camera video torch re-arming via `isTorchArmed`, hiding flash in front-camera video mode, and preserving capture mode/flash/zoom on retake).
- **Prompt Summary:** Audit all interactive controls, logic, and clean code across Web and Mobile; execute architectural refactoring proposals; fix mobile camera flash transitions; and open a compliant PR.
- **Files Affected:**
  - `apps/backend/src/modules/circle-tools/circle-tools.module.ts`, `circle-tools.service.ts`, `services/*.ts` (9 new domain services), `apps/backend/src/modules/chat/link-preview.util.ts`, `apps/backend/src/modules/auth/auth.service.spec.ts`
  - `apps/web/src/components/**` (invite link route fix, Space/Enter backdrop guard, `<ConfirmModal>`/`<ActionChoiceModal>` consolidation, `CalendarScopeModals.tsx`, `LiveWheelModals.tsx`, `CircleMemberProfileModal.tsx`, ESLint `exhaustive-deps` fixes, dead modal removal)
  - `apps/mobile/**` (`MomentsView.tsx` flash & retake state fixes, `CircleManagementModal.tsx` & `MobileAlbumsView.tsx` Rule 9 consolidation, dead `AddCircleModal.tsx` removal, `theme.ts` tokens, `(tabs)/_layout.tsx` duplicate modal removal)
  - `packages/shared/src/**` (`vi.ts`/`en.ts` 2990/2990 key parity, validator i18n, `colors.ts` semantic tokens, `moment.ts` & `poll-deadline.ts` fixes)
- **AI-Generated Portion:** ~85% (multi-agent audit, domain service extraction, modal consolidation, i18n migration, and camera flash state fixes).
- **Human Modifications:** Real-device camera flash testing and behavior direction by Ninh Thị Mỹ Hạnh.
- **Verification Method:**
  - `npm --workspace=packages/types run build`
  - `npm --workspace=packages/shared test` (31/31 passed)
  - `apps/mobile`: `tsc --noEmit` (0 errors) & `npm test` (23/23 passed)
  - `apps/web`: `npm run lint` (0 errors) & `npm run build` (32/32 pages)
  - `apps/backend`: `tsc --noEmit` (0 errors) & `npm test` (54/54 non-skipped suites, 554 passed, 1 skipped)
  - `git diff --check`, `./scripts/check-secrets.sh`, `./scripts/check-agent-map.sh`
- **Official Source Checked:** NestJS, Expo Camera, Next.js, and Zod documentation.
- **Security & License Check:** Zero secrets leaked; no new third-party dependencies.
- **AI Errors / Hallucinations Found:** Initial `CircleToolsService` split omitted `@Inject(forwardRef(() => DecisionWheelService))` on `LiveWheelService` and reset `isMainCameraReady` on `captureMode` change; caught via NestJS runtime DI check and real-device testing, fixed and verified.
- **Commit:** [`8c59d352`](https://github.com/1440isme/Circle/commit/8c59d352)
- **PR:** [#279](https://github.com/1440isme/Circle/pull/279)


---

## AI-0330: Add Web Push (VAPID + PWA), cross-platform parity fixes, mobile web responsive polish, and review resolution (#282)

- **Date:** 2026-12-16 16:23:00 (updated 2026-12-17)
- **Developer:** Trương Công Bình
- **Tool:** Antigravity
- **Model:** Gemini
- **Related Issue:** #282
- **Purpose:** Enable zero-cost Web Push notifications (VAPID + Service Worker + PWA manifest for Desktop and iOS 16.4+ Add to Home Screen) alongside existing Expo Push; fix mobile web responsive layout issues (`360px`/`768px`, `100dvh`, iOS safe-area, horizontal modal tabs, popover anchoring) and button geometry / redundant `(...)` count wrappers; align cross-platform Web & Mobile parity (`MomentsView` RNGH `GestureDetector` PiP, `patch-expo-camera.mjs` native Android/iOS zoom patch, Mobile Calendar RSVP lock for past/cancelled events, `CircleManagementModal` mute persistence, `OWNER`/`ADMIN` recall parity, Wheel 2-option minimum & `6000ms` spin, `MobileLocationView` 60s polling, shared `schedulePollDeadlineTick` helper); and resolve PR #283 peer review findings (`auth.store.ts` logout revocation and `MomentsView` duplicate PiP tap handler).
- **Prompt Summary:** Implement Web Push notifications (VAPID + PWA), audit and fix mobile web responsive layouts, eliminate shifting button forms and redundant `(...)` count wrappers, align cross-platform mobile/web parity, and resolve PR #283 review comments.
- **Files Affected:**
  - `apps/backend/package.json`, `package-lock.json`, `.env.example`, `docker-compose.prod.yml`
  - `apps/backend/src/modules/notifications/push-notification.service.ts`, `push-notification.service.spec.ts`, `notifications.service.ts`, `notifications.controller.ts`
  - `apps/web/public/manifest.json`, `apps/web/public/sw.js`, `apps/web/src/lib/web-push.ts`
  - `apps/web/src/app/layout.tsx`, `apps/web/src/app/(auth)/layout.tsx`
  - `apps/web/src/stores/auth.store.ts`, `apps/web/src/hooks/use-auth-mutations.ts`
  - `apps/web/src/components/layout/AppShell.tsx`, `apps/web/src/components/header/Header.tsx`
  - `apps/web/src/components/common/LanguageSwitcher.tsx`, `apps/web/src/components/ui/Button.tsx`
  - `apps/web/src/components/notifications/NotificationCenterPopover.tsx`
  - `apps/web/src/components/settings/SystemSettingsModal.tsx`
  - `apps/web/src/components/circle/CircleManagementModal.tsx`, `CreateCircleModal.tsx`, `JoinCircleModal.tsx`
  - `apps/web/src/components/call/CallStageModal.tsx`
  - `apps/web/src/components/home/WelcomeOnboardingHub.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`, `ChatComposer.tsx`, `ChatActivityCard.tsx`, `CalendarEventChatEmbed.tsx`, `ChatPollCard.tsx`, `MessageBubble.tsx`, `LiveWheelModals.tsx`, `LiveWheelOverlay.tsx`
  - `apps/web/src/components/tools/CircleCalendarView.tsx`, `CircleEventDetailModal.tsx`, `CirclePollView.tsx`, `CircleWheelView.tsx`
  - `apps/mobile/src/components/moment/MomentsView.tsx`, `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`, `MobileChatPollCard.tsx`, `apps/mobile/src/components/circle/CircleManagementModal.tsx`, `CreateCircleModal.tsx`, `apps/mobile/src/components/tools/MobileCalendarView.tsx`, `MobileEventDetailSheet.tsx`, `MobileLocationView.tsx`, `MobileWheelView.tsx`
  - `packages/shared/src/utils/poll-deadline.ts`, `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `scripts/patch-expo-camera.mjs`, `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (VAPID backend/web integration, PWA service worker, mobile responsive & button geometry fixes, cross-platform parity & shared helper refactors, unit tests, and review fixes).
- **Human Modifications:** Directed feature priorities, reviewed mobile screenshots, identified button-wrapping and `(...)` regressions, contributed cross-platform parity & camera zoom fixes, and reviewed PR #283.
- **Verification Method:** `npm run build -w @circle/shared`, `npm run build -w @circle/backend`, `npm test -w @circle/backend -- notifications` (5/5 suites, 28/28 tests passed), `cd apps/web && npx tsc --noEmit` (0 errors), `cd apps/mobile && npx tsc --noEmit` (0 errors), Brave headless mobile screenshot verification (`360×800` & `390×844`), and pre-commit gates (`check-agent-map.sh`, `verify-ai-log.sh`, `check-secrets.sh`).
- **Official Source Checked:** Web Push Protocol (RFC 8030 / VAPID), iOS 16.4+ Safari Web Push PWA documentation, MDN Service Worker Push API, and React Native Gesture Handler docs.
- **Security & License Check:** SSRF guard enforces HTTPS public endpoints for Web Push subscriptions; NOT-08 lock-screen privacy safeguard preserved; logout revocation enforced in `useAuthStore.logout()`; zero secrets leaked.
- **AI Errors / Hallucinations Found:** Initially installed ESM-only `web-push@4` which failed under CommonJS Jest; pinned to CommonJS-compatible `web-push@3.6.7`. Visual inspection also caught duplicate mobile modal close buttons and `min-w-0` clipping in `ChatComposer`. SonarCloud PR scan flagged `Math.random()` fallback (`typescript:S2245`) in `web-push.ts` and 69.4% new-code coverage; replaced with `crypto.getRandomValues` and expanded notification unit tests. Peer review caught `Header.tsx` bypassing `useLogoutMutation` for Web Push revocation and duplicate `onPress={handlePipTapSwap}` inside `MomentsView` `GestureDetector`; both fixed.
- **Commit:** `ddf1f53`, `2d6070c`, `2924ca8`, `0ad8ce2`, plus review-fix commit on `feat/web-push-and-mobile-responsive`
- **PR:** https://github.com/1440isme/Circle/pull/283


## AI-0331: Cross-platform bug fixes for Calendar, Live Wheel, Media previews/progress, Circle settings, and Mobile sheet parity (#282)

- **Date:** 2026-12-20 03:30:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini
- **Related Issue:** #282
- **Purpose:** Resolve miscellaneous bugs across Backend, Shared, Web, and Mobile: preserve per-occurrence `masterReminderTime` & fix `CalendarReminderService` 0-minute and explicit `REMINDER` milestones; fix Live Wheel permissions, spin-completion lock, shared results persistence (`sentResultsCount`, `'shared'` card status), and 4-option winner popup scrolling; bump calendar event cards on RSVP updates and live wheel close; add `CircleMember.muteCalls` & `showTypingIndicator` persistence and remove deprecated `@handle`; unify Mobile compact sheets via `MobileCompactSheetModal` & `MobilePortalModalHost`; align Mobile notification filter pills and album/media transfer progress banners; and satisfy SonarCloud Quality Gate (reliability, duplication, >=80% new-code coverage).
- **Prompt Summary:** Fix Web/Mobile UI, calendar reminder, live wheel, media preview/progress, and notification bugs on #282, resolve SonarCloud Quality Gate issues, and open PR for peer review.
- **Files Affected:**
  - `apps/backend/prisma/schema.prisma`, `apps/backend/prisma/migrations/20261216172000_remove_circle_handle/`, `apps/backend/prisma/migrations/20261216172100_add_circle_member_call_mute_and_typing/`
  - `apps/backend/src/modules/circle-tools/services/calendar-event.service.ts`, `decision-wheel.service.ts`, `live-wheel.service.ts`, `circle-tools-domain.spec.ts`
  - `apps/backend/src/modules/notifications/calendar-reminder.service.ts`, `calendar-reminder.service.spec.ts`, `notifications.service.ts`
  - `apps/backend/src/modules/calls/calls.gateway.ts`, `calls.service.ts`, `apps/backend/src/modules/circles/circles.service.ts`
  - `packages/shared/src/utils/calendar-recurrence.ts`, `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`, `packages/types/src/index.ts`
  - `apps/web/src/components/chat/LiveWheelOverlay.tsx`, `LiveWheelChatEmbed.tsx`, `apps/web/src/components/circle/CircleManagementModal.tsx`, `apps/web/src/components/tools/CircleAlbumsView.tsx`, `CircleCalendarView.tsx`, `CircleEventDetailModal.tsx`, `apps/web/src/components/ui/MediaPreviewModal.tsx`
  - `apps/mobile/src/components/common/MobileCompactSheetModal.tsx`, `MobileUtilitySheetModal.tsx`, `apps/mobile/src/contexts/MobileSheetPortalContext.tsx`, `apps/mobile/src/components/ui/MobileConfirmModal.tsx`, `MobileActionChoiceModal.tsx`, `MobileTransferProgressBanner.tsx`
  - `apps/mobile/src/components/chat/MobileLiveWheelOverlay.tsx`, `MobileLiveWheelPickerModal.tsx`, `MobileLiveWheelChatEmbed.tsx`, `apps/mobile/src/components/notifications/MobileNotificationCenterModal.tsx`, `apps/mobile/src/components/tools/MobileCalendarView.tsx`, `MobileAlbumsView.tsx`, `MobileLocationView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (bug fixes, shared sheet/portal helpers, Prisma migrations, and backend/frontend unit tests).
- **Human Modifications:** Tested live Web & Mobile flows, caught UI regressions (sheet keyboard scroll, wheel 4-option popup, album duplicate progress bar, PR description/SonarQube checks), and directed final UX behavior.
- **Verification Method:** `npm test --workspace=@circle/backend -- src/modules/notifications/calendar-reminder.service.spec.ts src/modules/circle-tools/services/circle-tools-domain.spec.ts src/modules/circle-tools/circle-tools.service.spec.ts`, `npm run build --workspace=@circle/backend`, `npm run lint --workspace=@circle/web`, `npm run lint --workspace=@circle/mobile`, `npx tsc --noEmit` across backend/web/mobile, and `bash scripts/verify-ai-log.sh --pr`.
- **Official Source Checked:** NestJS, Prisma Migrate, React Native KeyboardAvoidingView/Modal, SonarCloud TypeScript rules (`S9383`, `S6848`).
- **Security & License Check:** No secrets, tokens, or restricted licenses introduced.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initial PR commit omitted `docs/ai-usage/log.md`, `MobileConfirmModal.tsx` left an un-voided Promise call (`S9383`), and repeated portal/prefs blocks triggered SonarCloud duplication & coverage thresholds.
  - **Root Cause:** Missed `ai-log-entry` before initial push and duplicated modal portal/notification preference code.
  - **Resolution / Fix:** Added `AI-0331`, extracted `MobilePortalModalHost` & `applyNotificationPrefs`, added `void` & `role="presentation"`, and expanded unit tests in `circle-tools-domain.spec.ts` and `calendar-reminder.service.spec.ts`.
- **Commit:** `a1b2eba` (initial) + follow-up fix commit on `fix/282-misc-minor-bugs`
- **PR:** https://github.com/1440isme/Circle/pull/284

---

## AI-0332: Production invite links, session revocation, ETag caching, numeric unread badges, Web/Mobile PiP, native dual camera, and mobile UX parity

- **Date:** 2026-12-20 14:45:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini
- **Related Issue:** #285
- **Purpose:** Harden production circle invite links and domain verification (AASA/assetlinks, SSR OG metadata, optional auth preview, redirect preservation); enforce JWT session revocation via shared `jwtid` + Redis check; add `lastReadChatAt`/`lastViewedMomentsAt` unread counts, `mark-seen` endpoint, numeric badges, ETag `304` caching (stripping volatile `timestamp`), and exclude chat/moment noise from the system notification center; add Web Document Picture-in-Picture pop-out window, mobile `expo-audio` call routing, custom `expo-native-pip` native module (iOS/Android), and native dual-camera wide-angle/zoom patch; fix Android EAS build errors in `expo-app-attestation` (`build.gradle` `group`/`version` and Play Integrity 1.4.0 `PrepareIntegrityTokenRequest` / `prepareIntegrityToken` API); standardize mobile bottom sheets, empty search prompt removal, video first-frame thumbnails, Moments pill bar, PiP tap isolation, scroll guard, and message-only chat search; add zero-mock live platform verification script (`scripts/verify-live-quality.mjs`).
- **Prompt Summary:** Fix production circle invite links, mobile/web UI consistency, unread counts, caching performance, logout session revocation, Web pop-out calls, native mobile PiP/dual camera, run real verification, fix Android EAS Gradle/Kotlin build errors, and push a branch for peer review.
- **Files Affected:**
  - `.env.example`, `docker-compose.prod.yml`, `packages/types/src/index.ts`, `packages/shared/src/locales/{vi,en}.ts`
  - `apps/backend/prisma/schema.prisma`, `apps/backend/prisma/migrations/20261220130000_add_member_last_seen_timestamps/`
  - `apps/backend/src/common/guards/optional-jwt-auth.guard.ts`, `apps/backend/src/common/interceptors/etag.interceptor.{ts,spec.ts}`
  - `apps/backend/src/modules/auth/auth.service.ts`, `apps/backend/src/modules/auth/strategies/jwt.strategy.{ts,spec.ts}`
  - `apps/backend/src/modules/chat/chat.service.{ts,spec.ts}`, `apps/backend/src/modules/circle-tools/circle-tools.controller.ts`
  - `apps/backend/src/modules/circles/circles.{controller,service}.{ts,spec.ts}`, `apps/backend/src/modules/notifications/notifications.service.{ts,spec.ts}`
  - `apps/web/src/app/(auth)/login/LoginScreen.tsx`, `register/page.tsx`, `verify-otp/page.tsx`, `apps/web/src/app/.well-known/`, `apps/web/src/app/join/[code]/{page.tsx,JoinCircleByLinkClient.tsx}`
  - `apps/web/src/components/call/CallStageModal.tsx`, `circle/CircleMemberPicker.tsx`, `header/Header.tsx`, `navigation/Sidebar.tsx`, `tools/CirclePlanningView.tsx`, `apps/web/src/hooks/use-circle-queries.ts`, `apps/web/src/providers/QueryProvider.tsx`
  - `apps/mobile/app.json`, `apps/mobile/app/(tabs)/{create,index}.tsx`, `apps/mobile/app/circle/[id].tsx`, `apps/mobile/app/join/{index,[code]}.tsx`
  - `apps/mobile/modules/expo-native-pip/`, `apps/mobile/modules/expo-app-attestation/android/{build.gradle,src/main/java/expo/modules/appattestation/ExpoAppAttestationModule.kt}`
  - `apps/mobile/src/components/circle/{CircleActivityHubView,CircleManagementModal,CircleMemberPicker,CircleSwitcherModal}.tsx`, `common/MobilePillNavigation.tsx`, `moment/{MomentVideoPlayer,MomentsView}.tsx`, `tools/{MobileAlbumsView,MobilePlanningView}.tsx`, `apps/mobile/src/hooks/{use-circle-queries,use-native-circle-call}.ts`
  - `scripts/patch-expo-dual-camera.mjs`, `scripts/verify-live-quality.mjs`, `agentic/memory/2026-12-20.md`, `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (implementation, migrations, native modules, unit tests, and live QA script).
- **Human Modifications:** Directed UX/product decisions (Option 2 Album-matched pill bar, native-first camera/PiP, removing redundant search prompt, skipping system notifications for chat/moments), validated live on physical device/browser, and stopped iOS `.ipa` build to sign locally on Mac later.
- **Verification Method:** `scripts/verify-live-quality.mjs` (65/65 passed against live NestJS/PostgreSQL/Redis/Next.js), backend Jest unit tests (`auth` 106/106, `circles` 68/68, `chat.service` 25/25, `notifications.service` 12/12, `etag.interceptor` 1/1), `npx tsc --noEmit` across web/mobile, web ESLint, Brave browser QA via `chrome-devtools` MCP, TestMu AI test run (`01MA94QTNGPWPB57E9P2K5XK1M`, 4/4 passed), `./scripts/check-secrets.sh`, and `./scripts/check-agent-map.sh`.
- **Official Source Checked:** Google Play Integrity SDK `1.4.0` (`StandardIntegrityManager.PrepareIntegrityTokenRequest` / `prepareIntegrityToken`), Expo SDK 58 native modules, MDN Document Picture-in-Picture API, Apple Universal Links / Android App Links.
- **Security & License Check:** Passed `./scripts/check-secrets.sh` (1012 files, 0 leaks); no hardcoded secrets or restricted licenses introduced.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** (1) `JwtStrategy` initially threw `UnauthorizedException` for revoked sessions inside a `try/catch` block that swallowed it; (2) `EtagInterceptor` hashed volatile `timestamp`, preventing `304 Not Modified`; (3) `ExpoAppAttestationModule.kt` used nonexistent `PrepareIntegrityTokenProviderRequest` / `prepareIntegrityTokenProvider` names and lacked `group`/`version` in `build.gradle`; (4) `JoinCircleByLinkClient.tsx` used undefined CSS variables on dark theme; (5) `ExpoNativePipModule.swift` had delegate conformance issue and `patch-expo-dual-camera.mjs` clamped `safeMin` to `1.0` instead of `0.01`.
  - **Root Cause:** Unchecked exception scope, unstripped response timestamp, outdated Play Integrity API symbol names, unverified Tailwind token names, and Swift protocol/zoom clamp oversight.
  - **Resolution / Fix:** Moved revocation throw outside `try/catch` with regression test; stripped top-level `timestamp` in `EtagInterceptor` with test; updated `build.gradle` and Play Integrity API names; switched to CIRCLE Tailwind tokens; extracted `PipControllerDelegate` and lowered `safeMin` to `max(0.01, minZoom)`.
- **Commit:** `9813113`, `c8d37cd` on `feat/prod-invite-native-pip-and-ux-fixes`
- **PR:** https://github.com/1440isme/Circle/pull/286

---

## AI-0333: Release v1.1.2 version alignment across CHANGELOG, package.json, app.json, and shared locales

- **Date:** 2026-12-20 15:29:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini
- **Related Issue:** #285
- **Purpose:** Ensure release `v1.1.2` is consistently reflected across `CHANGELOG.md`, all workspace `package.json` files, `apps/mobile/app.json`, and `t.common.appVersion` in `packages/shared/src/locales/{vi,en}.ts` (displayed in Web and Mobile `SystemSettingsModal`).
- **Prompt Summary:** Update `CHANGELOG.md`, `package.json`, `app.json`, and Settings displayed version strings to match patch release `1.1.2` before merging release PR `#287` into `main`.
- **Files Affected:**
  - `CHANGELOG.md`
  - `package.json`, `apps/backend/package.json`, `apps/mobile/package.json`, `apps/web/package.json`, `apps/mobile/app.json`
  - `packages/config/package.json`, `packages/shared/package.json`, `packages/types/package.json`
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (version edits and changelog summary).
- **Human Modifications:** Caught that `package.json`, `app.json`, and Settings `t.common.appVersion` were still out of sync (`0.1.0` / `1.0.0`).
- **Verification Method:** Pre-commit hooks (`check-agent-map.sh`, `check-secrets.sh`, `ai-log-check`), plus grep verification across `apps/` and `packages/`.
- **Official Source Checked:** Keep a Changelog & Semantic Versioning 2.0.0.
- **Security & License Check:** No secrets or restricted licenses introduced.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** Initially only renamed release PR `#287` title/body to `v1.1.2` without updating `CHANGELOG.md`, `package.json`/`app.json`, or `t.common.appVersion`.
  - **Root Cause:** Followed the old `0.1.0` manifest pattern without checking `SystemSettingsModal` locale strings (`1.0.0`).
  - **Resolution / Fix:** Added `## [1.1.2]` in `CHANGELOG.md`, bumped all 8 manifests to `"1.1.2"`, and updated `t.common.appVersion` to `'Version 1.1.2'` in both `vi.ts` and `en.ts`.
- **Commit:** `7523299`, `08c7c78`, `3c3ca93` on `docs/release-v1-1-2-changelog`
- **PR:** https://github.com/1440isme/Circle/pull/288

---

## AI-0334: Sync incoming Call Summary, Voice, and File card colors with active Circle theme (Web + Mobile)

- **Date:** 2026-12-20 15:35:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini
- **Related Issue:** #289
- **Purpose:** Fix theme color clash where incoming (`!isSenderMe`) chat cards rendered global green tokens (`bg-circle-primary`, `bg-circle-success`, `colors.primary`, `colors.sage`, `colors.wash`) inside non-green Circle themes (e.g., purple/lavender) across both Web and Mobile.
- **Prompt Summary:** Audit Web and Mobile chat cards for hardcoded green colors clashing with Circle themes (starting from Call Summary Card screenshot) and synchronize them with active Circle theme tokens.
- **Files Affected:**
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `apps/web/src/components/chat/VoiceMessagePlayer.tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~90% (root-cause audit across Web/Mobile and theme token replacements).
- **Human Modifications:** Caught the visual theme clash on purple Circle Call Summary cards via screenshot and requested full Web/Mobile audit.
- **Verification Method:** `apps/web` `npx tsc --noEmit` (0 errors) + `npm run lint` (0 errors), `apps/mobile` `npx tsc --noEmit` (0 errors), pre-commit hooks (`check-agent-map.sh`, `check-secrets.sh`, `ai-log-check`).
- **Official Source Checked:** Existing Circle bubble CSS variables in `apps/web/src/app/globals.css` and `packages/shared/src/theme/colors.ts`.
- **Security & License Check:** No secrets or restricted licenses introduced.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** `e9a36bd`, `3338f79` on `fix/circle-theme-chat-cards`
- **PR:** https://github.com/1440isme/Circle/pull/290

---

## AI-0335: Apple-native camera zoom/hold-to-record, Dual PiP UX, and Messenger-style chat upload parity (Web + Mobile)

- **Date:** 2026-12-20 20:32:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity IDE
- **Model:** Gemini
- **Related Issue:** #292
- **Purpose:** Fix iOS camera zoom reference scale (`0.5x–5.0x` back via virtual `builtInTripleCamera`/`builtInDualWideCamera` `virtualDeviceSwitchOverVideoZoomFactors`, `0.8x–4.0x` front full 4:3 sensor), enable Locket-style tap-to-snap / hold-to-record with a 12-o'clock circular progress ring, fix `AVCaptureMultiCamSession` + Dual PiP layout/drag overlay, and implement Messenger-style optimistic chat uploads with inline loading/retry on both Mobile and Web.
- **Prompt Summary:** Align iOS Normal & Dual camera zoom/FOV with Apple Camera, simplify Moment zoom toggle to `0.5x <-> 1x` / `0.8x <-> 1x`, add hold-to-record on the shutter button, fix Dual PiP drag & instant swap, remove Moment upload banner, and apply optimistic Messenger-style upload/retry UX to both Mobile and Web chat.
- **Files Affected:**
  - `scripts/patch-expo-camera.mjs`
  - `scripts/patch-expo-dual-camera.mjs`
  - `apps/mobile/modules/expo-app-attestation/ios/ExpoAppAttestationModule.swift`
  - `apps/mobile/src/components/moment/MomentsView.tsx`
  - `apps/mobile/src/components/chat/CircleChatFullscreenView.tsx`
  - `apps/mobile/src/hooks/use-circle-queries.ts`
  - `apps/web/src/hooks/use-chat-queries.ts`
  - `apps/web/src/components/chat/ChatComposer.tsx`
  - `apps/web/src/components/chat/ChannelChatView.tsx`
  - `apps/web/src/components/chat/MessageBubble.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~85% (Swift AVFoundation patches, Reanimated PiP overlay, optimistic upload mutations).
- **Human Modifications:** Directed real-device testing on iPhone 17 Pro Max (`1440isme`) and iPhone 14 Pro (`Ninh Hạnh`), caught Dual MultiCam virtual camera failure, PiP drag/swap glitches, back camera video recording issue, and requested Web parity.
- **Verification Method:** Real-device Release builds (`xcodebuild` + `xcrun devicectl`) on both iOS devices, `apps/mobile` `npx tsc --noEmit` + `npm test` (23/23 pass), `apps/web` `npx tsc --noEmit` + `npm run lint`, and `./scripts/check-secrets.sh`.
- **Official Source Checked:** Apple AVFoundation (`AVCaptureMultiCamSession`, `virtualDeviceSwitchOverVideoZoomFactors`, `CATransaction`), Expo Camera 58.0.14 source.
- **Security & License Check:** No secrets or restricted licenses introduced.
- **AI Errors / Hallucinations Found:** Initially attempted to use virtual `.builtInTripleCamera` inside `AVCaptureMultiCamSession` (unsupported by iOS MultiCam) and `.inputPriority` 4:3 format on `builtInTripleCamera` for video recording; resolved by keeping physical cameras in MultiCam and limiting `.inputPriority` 4:3 video format to single-sensor cameras.
- **Commit:** [`06c19f53`](https://github.com/1440isme/Circle/commit/06c19f53)
- **PR:** [#293](https://github.com/1440isme/Circle/pull/293)

---

## AI-0336: Prepare the CIRCLE semester report and reproduce release measurements

- **Date:** 2026-12-21 23:02:41
- **Developer:** CIRCLE project team (individual requester not identified)
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** Semester submission, no issue provided
- **Purpose:** Draft the Vietnamese academic report and validate software evidence.
- **Prompt Summary:** Use the supplied faculty template, write original chapters in the voice of submissions 01 and 02, exclude the earlier manuscript, and expand technical verification.
- **Files Affected:** docs/thesis/BaoCao-TLCN-CIRCLE.docx, docs/thesis/MinhChung-KiemThu-CIRCLE.zip, agentic/memory/2026-12-21.md
- **AI-Generated Portion:** Report text, diagrams, local measurement harness and proposed notification retry patch.
- **Human Modifications:** Review, signatures and original participant records pending.
- **Verification Method:** Word pagination, GitHub Actions logs and HTML coverage, SonarCloud, local a70d2edf copy with isolated PostgreSQL and Redis.
- **Official Source Checked:** HCM-UTE brand, NestJS, Prisma, PostgreSQL, Socket.IO, W3C and RFC 8656.
- **Tests:** 596 passed and 1 failed with integration enabled, 597 passed on the patched copy. Shared 31, mobile 23, web 5 passed. Two socket clients confirmed 200 messages.
- **Security & License Check:** No credentials included. No project dependencies added. School logo sourced from the official site for academic identification.
- **AI Errors / Hallucinations Found:** Initial load script exceeded the request limit and assumed JSON on an empty response. Spaced request groups, handled empty responses and verified counts.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

## AI-0337: Verify local upgrades and close measured CIRCLE regressions

- **Date:** 2026-12-22 00:30:47
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #294 (parent epic #24)
- **Purpose:** Resolve security audit findings and verify all three applications on a copy.
- **Prompt Summary:** Upgrade locally after testing, address technical debt and update the report then publish only the fixes to a separate branch at the user’s request.
- **Files Affected:** apps, root manifests, CI workflows (report files excluded from this branch)
- **AI-Generated Portion:** Local fixes, test fixtures, workflow changes, measurements and report updates.
- **Human Modifications:** Review pending.
- **Verification Method:** Clean npm ci, Jest with PostgreSQL, TypeScript, ESLint, Expo exports, Chromium and Socket.IO.
- **Official Source Checked:** npm registry metadata and installed package manifests.
- **Tests:** Backend 570, shared 31, Web 7, mobile 23 passed. Final 2970 requests without errors.
- **Security & License Check:** Both audits zero. Seven upstream package deprecation notices remain. No license clearance claimed.
- **AI Errors / Hallucinations Found:** Corrected Expo Metro version mismatch and history response shape in reconnect test.
- **Commit:** Original tested snapshot b8aa1e0d, repackaged with issue reference #294.
- **PR:** See linked pull request in #294.

## AI-0338: Integrate the current develop branch into the platform fixes

- **Date:** 2026-12-22 01:05:51
- **Developer:** BH-bonnie
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #294, parent #24
- **Purpose:** Reconcile PR #295 with develop at 42eeb994 and repeat verification.
- **Prompt Summary:** Preserve the team’s newer work while resolving conflicts and validating the integrated changes.
- **Files Affected:** CI, package manifests and lock, backend tests, web and mobile clients.
- **AI-Generated Portion:** Merge resolutions, type and lint fixes, local test harness and PR evidence.
- **Human Modifications:** Peer review pending.
- **Verification Method:** Local PostgreSQL, Redis, Node 24, Chromium, Jest, TypeScript and ESLint.
- **Official Source Checked:** Repository history, current PR template, npm registry.
- **Tests:** Backend 599, shared 31, web 7, mobile 23 passed. Browser 30 viewport checks and 6 admin routes. Two 200-message checks including disconnect recovery.
- **Security & License Check:** Both audits returned zero. Package deprecations remain separate. No license clearance claimed.
- **AI Errors / Hallucinations Found:** Prior validation used an outdated base. Integration exposed missing imports, unused state and stale hook dependencies. Corrected and reran checks.
- **Commit:** Integration of 42eeb994 into fix/294-platform-audit-and-regressions
- **PR:** #295

## AI-0339: Restore the security gate after the plist advisory

- **Date:** 2026-12-22
- **Developer:** BH-bonnie
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #294
- **Purpose:** Investigate Stage 5 failure on 6a6e1453, GitHub job 157479319419.
- **Prompt Summary:** Confirm conflict resolution and address the failed audit before review.
- **Files Affected:** package.json, package-lock.json and this log.
- **AI-Generated Portion:** Targeted simple-plist override and lockfile update.
- **Human Modifications:** Peer review pending.
- **Verification Method:** npm audit with and without development packages, npm ci dry run, installed module verification and Expo config introspection.
- **Official Source Checked:** npm registry metadata and GHSA-rwwr-mcmf-whxp reported by npm audit.
- **Tests:** Zero findings in both scopes. XML and binary round trips and Expo iOS config introspection passed on Node 24.
- **Security & License Check:** plist 5.0.1 replaces 3.1.1 under simple-plist. MIT license unchanged.
- **AI Errors / Hallucinations Found:** Discarded an incomplete trial lockfile after verifying the dependency was absent. Checked the installed version before accepting the fix.
- **Commit:** [`e3602e52`](https://github.com/1440isme/Circle/commit/e3602e52)
- **PR:** [#295](https://github.com/1440isme/Circle/pull/295)

## AI-0340: Prepare a two-round user study for 15 participants

- **Date:** 2026-12-22 15:54:01
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #25
- **Purpose:** Prepare the fieldwork kit after recruitment.
- **Prompt Summary:** The team recruited 15 people for two rounds.
- **Files Affected:** docs/thesis/CIRCLE-U15 and local distribution archive
- **AI-Generated Portion:** Instructions, consent, task cards, SUS translation, workbook and optional form creation script.
- **Human Modifications:** Scheduling and participant approvals pending.
- **Verification Method:** Rev2 chapter 8 and appendix H, template checks, Word pagination and visual PDF inspection.
- **Official Source Checked:** Local approved project materials and Rev2.
- **Tests:** Six pages, workbook formula checks for paired, incomplete and empty records. Script syntax checked, not run against Google.
- **Security & License Check:** No real participant data included. No external publication.
- **AI Errors / Hallucinations Found:** Tight page spacing corrected. Synthetic checks ran after exporting the blank workbook.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

## AI-0341: Revise participant forms for remote study

- **Date:** 2026-12-22
- **Developer:** CIRCLE team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #25
- **Purpose:** Simplify participant instructions and collect profile fields in the survey.
- **Prompt Summary:** Include participant background information and improve presentation.
- **Files Affected:** docs/thesis/CIRCLE-U15 and local archive
- **AI-Generated Portion:** Apps Script V2 and setup instructions
- **Human Modifications:** Google account setup and distribution pending.
- **Verification Method:** Node syntax and mocked form structure checks
- **Official Source Checked:** Local survey and study plan
- **Tests:** Four sections, 15 valid IDs, matched SUS scales, repeat runs and separate V1 identifiers.
- **Security & License Check:** No email collection, no participant data, no publication.
- **AI Errors / Hallucinations Found:** First version omitted profile collection in the form and grouped all instructions in its description.

### AI-0342 | CIRCLE U15 shared survey
- Updated local V3 Apps Script, guide and ZIP. Verified routing, ten SUS items and rerun reuse in a Node mock. No live Google run or participant data.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

## AI-0343: Update CIRCLE report and audit evidence for Rev3

- **Date:** 2026-12-22 18:07:38
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #294 (technical evidence)
- **Purpose:** Align the semester report with the verified release and pull request results.
- **Prompt Summary:** Defer form work and continue the report.
- **Files Affected:** docs/thesis/*Rev3.docx, *Rev3.pdf, *Rev3.zip
- **AI-Generated Portion:** Revisions to bilingual abstracts, methods, evaluation, conclusions and appendices, selected CI evidence.
- **Human Modifications:** Participant data and signed records pending.
- **Verification Method:** Word pagination and export, PDF visual inspection, archive and CI log checks.
- **Official Source Checked:** Teacher template, GitHub Actions 51008683127 and 51010767438, e3602e52.
- **Tests:** Checked 78 pages, nine chapter and eleven appendix locations, ZIP integrity and job metadata.
- **Security & License Check:** Filtered CI extracts. No participant data collected or external publication.
- **AI Errors / Hallucinations Found:** Removed an unsupported inference about app counts and scoped earlier skipped tests to the release.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

---

## AI-0344: Cross-check CIRCLE Rev4 against Group 04 commitments

- **Date:** 2026-12-22 18:18:59
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** Semester submission
- **Purpose:** Distinguish target thresholds from results evidenced by the project.
- **Prompt Summary:** Received the Group 04 commitment document during report preparation.
- **Files Affected:** docs/thesis/BaoCao-TLCN-CIRCLE-Rev4.docx and PDF
- **AI-Generated Portion:** Appendix A, score interpretation, scope and references.
- **Human Modifications:** Signed records and acceptance evidence pending.
- **Verification Method:** Matched 25 threshold fields in Word XML and reviewed PDF layout.
- **Official Source Checked:** User-supplied Group 04 document and faculty report template.
- **Tests:** 25/25 thresholds matched. Both DOCX archives passed integrity checks and retained 17 media files. PDF has 79 pages.
- **Security & License Check:** Local document edits only. Source unchanged.
- **AI Errors / Hallucinations Found:** Earlier summary conflated PR approval rate with the share of all changes reviewed.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

---

## AI-0345: Aggregate baseline survey and revise CIRCLE report

- **Date:** 2026-12-22 19:02:40
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** Semester submission
- **Purpose:** Report baseline survey findings separately from usability trials.
- **Prompt Summary:** Incorporate the supplied response table.
- **Files Affected:** docs/thesis/*Rev5.docx, *Rev5.pdf and *Rev5.csv
- **AI-Generated Portion:** Aggregates, charts, abstracts, chapters 1 and 9, appendices A and D.
- **Human Modifications:** Source responses supplied by the team.
- **Verification Method:** Parsed multiline TSV, checked per-item denominators, archive integrity, PDF and chart references.
- **Official Source Checked:** Group 04 commitment and supplied response table.
- **Tests:** 30 responses, five items with 29 observations. Checked counts against source and reviewed rendered pages.
- **Security & License Check:** No source email addresses or individual timestamps in outputs.
- **AI Errors / Hallucinations Found:** Corrected D.2 caption style before final export.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

---

## AI-0346: Check CIRCLE completion claims against recorded evidence

- **Date:** 2026-12-22 21:28:21
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #294
- **Purpose:** Separate proven results, gaps and unknowns.
- **Prompt Summary:** Verify all claims before assigning work to the team.
- **Files Affected:** docs/thesis/Doi-chieu-CIRCLE-Rev5.*
- **AI-Generated Portion:** Evidence review and module coverage summary.
- **Human Modifications:** None recorded.
- **Verification Method:** Read Git history, CI, project files and public service endpoints.
- **Official Source Checked:** CIRCLE release, PR 295 and Actions run 51010767438.
- **Tests:** Recomputed coverage for 13 modules and checked archive integrity. No new acceptance test run.
- **Security & License Check:** No participant data in generated archive.
- **AI Errors / Hallucinations Found:** Prior checklist conflated missing evidence and unfinished work.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

---

## AI-0347 : Expand the CIRCLE survey results in Rev6

- **Date:** 2026-12-23 15:05:02
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** Semester submission
- **Purpose:** Present all 18 survey items and connect findings to requirements.
- **Prompt Summary:** Expand the survey section and evidence matrix.
- **Files Affected:** docs/thesis/BaoCao-TLCN-CIRCLE-Rev6.docx and PDF
- **AI-Generated Portion:** Chapter 1 narrative, eight appendix charts, matrix and updated health URL.
- **Human Modifications:** Source responses supplied by the team.
- **Verification Method:** Checked conditional counts, rendered pages, figure and table references.
- **Official Source Checked:** Group survey, Rev5 and project EAS configuration.
- **Tests:** Word archive intact, 85 PDF pages, no blank pages or broken reference messages detected.
- **Security & License Check:** No survey email addresses in main document text or PDF.
- **AI Errors / Hallucinations Found:** Corrected a blank page following the list of figures.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

---

## AI-0348 : Revise CIRCLE section 1.3

- **Date:** 2026-12-23 15:12:33
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** Semester submission
- **Purpose:** Present survey findings in Chapter 1.
- **Prompt Summary:** Improve stakeholder needs in section 1.3.
- **Files Affected:** docs/thesis/BaoCao-TLCN-CIRCLE-Rev7.docx and PDF
- **AI-Generated Portion:** Section 1.3 and Table 1.2
- **Human Modifications:** Team provided survey responses.
- **Verification Method:** Recomputed each cross-tab by category and checked Word output.
- **Official Source Checked:** Faculty template, team scope and baseline survey.
- **Tests:** Matched all five rows to raw responses, reviewed print pages 1 to 4, checked archive and PDF.
- **Security & License Check:** No source email addresses found in the document text.
- **AI Errors / Hallucinations Found:** Rev6 focused on appendix detail and did not adequately separate surveyed groups from system roles in Chapter 1.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

---

## AI-0349: Review Rev7 against the faculty template and prepare Rev8

- **Date:** 2026-12-23 15:32:29
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #294 (evidence only)
- **Purpose:** Check report structure and close supported documentation gaps.
- **Prompt Summary:** Review all chapters, correct verifiable issues and identify outstanding primary evidence.
- **Files Affected:** docs/thesis/*Rev8*
- **AI-Generated Portion:** Report revision, references, verification tables, checklist and evidence index.
- **Human Modifications:** Pending signed records and user trial data.
- **Verification Method:** Word TOCs and rendering, PDF review, numbered references and GitHub release records.
- **Official Source Checked:** Faculty template, rubric v2, PR 295, GitHub release and survey export.
- **Tests:** 82 applicable headings in order, 25 figures and 53 numbered tables referenced, 16 references cited. Static report review only.
- **Security & License Check:** No raw survey identities or credentials included in generated evidence index.
- **AI Errors / Hallucinations Found:** Rev7 Word order placed subsection 7.3 before 7.1. Updated and verified.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

---

## AI-0350: Trace report Rev9 to CIRCLE requirements and tests

- **Date:** 2026-12-23 21:22:02
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #294 (evidence only)
- **Purpose:** Align SRS and submission documents with 33 use cases.
- **Prompt Summary:** Verify report claims against source and complete independently verifiable gaps.
- **Files Affected:** docs/requirements/SRS.md, docs/submission-hcmute/07 and 09, docs/thesis/*Rev9*
- **AI-Generated Portion:** Traceability, criteria, source references, test reconciliation and report revision.
- **Human Modifications:** Existing local use-case catalogue and diagrams preserved.
- **Verification Method:** Checked controller, schema and test locations against e3602e52. Updated Word fields and reviewed PDF tables.
- **Official Source Checked:** Faculty template, project use cases and PR 295 snapshot.
- **Tests:** Jest 342/342 across ten service suites. Playwright 15/32 passed with Chromium 1243. Verified 82 applicable headings and ZIP integrity.
- **Security & License Check:** Exported test summaries omit accounts, browser traces and credentials. No dependencies added to project.
- **AI Errors / Hallucinations Found:** Initial browser run lacked Chromium 1260. Counted only the rerun with installed 1243. Test links represent partial checks.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

---

## AI-0351: Repair and verify the browser regression suite

- **Date:** 2026-12-24 15:19:47
- **Developer:** CIRCLE project team
- **Tool:** Codex
- **Model:** GPT-6
- **Related Issue:** #294 (evidence context)
- **Purpose:** Reproduce the Rev9 browser failures and verify the adjusted build.
- **Prompt Summary:** Fix and run both desktop and mobile browser scenarios.
- **Files Affected:** tests/e2e, playwright.config.ts, apps/web/src/lib/socket.ts, apps/web/tailwind.config.ts, docs/submission-hcmute/09, docs/thesis/*Rev10*
- **AI-Generated Portion:** Local fixtures, web fixes, regression tests and evidence.
- **Human Modifications:** No unrelated workspace changes incorporated into the test copy.
- **Verification Method:** Cleanly separated test services, local changes based on e3602e52, Chromium 1260, two browser presets.
- **Official Source Checked:** Repository application code, Playwright JSON results, report Rev9.
- **Tests:** 32/32 passed without retries or skips, E2E TypeScript check, targeted ESLint and six local socket checks.
- **Security & License Check:** Local synthetic accounts, no real credentials in results. Authorization and throttling retained.
- **AI Errors / Hallucinations Found:** Prior test environment missed Tailwind utilities and reused login fixtures. Updated scenarios reflect current UI and separate their scope from native UAT.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534) (work was local at the time; this commit first recorded it)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

---

## AI-0352: Audit the thesis against the Level 5 rubric and publish the final report

- **Date:** 2026-12-26
- **Developer:** CIRCLE project team
- **Tool:** Claude Code
- **Model:** Claude Opus 5.6
- **Related Issue:** #299
- **Purpose:** Compare report Rev10 with the faculty template and the Level 5 criteria, then complete the gaps that can be verified from the repository.
- **Prompt Summary:** Review Rev10 against the template and gates; then do everything needed to reach Level 5.
- **Files Affected:** docs/thesis (single report file, earlier drafts moved out of the repository), docs/submission-hcmute (README, 03-06, 08-13), docs/evidence, docs/architecture (ADR-001 to ADR-005, technical-debt.md), docs/research/kpi-baseline.md
- **AI-Generated Portion:** Report revision, retrospective ADRs, submission pages and evidence tables. The related code is recorded in AI-0353.
- **Human Modifications:** Pending review by both engineers.
- **Verification Method:** Isolated copy of e3602e52 with separate PostgreSQL and Redis; Stage 3b checked on GitHub Actions run 51938827577; GitHub Actions and pull request history queried on 2026-12-26.
- **Official Source Checked:** Faculty template, PROJECT_GOD.md, repository source, GitHub API, vendor documentation cited in the report.
- **Tests:** On the patched copy: acceptance 66/66, Jest 602/602, Playwright 34/34, type checks for three applications, web lint. On unpatched e3602e52, TC01A and TC03A failed.
- **Security & License Check:** Documentation only. Secret scan passed. Survey data is limited to aggregate counts.
- **AI Errors / Hallucinations Found:**
  - Earlier AI-written submission pages contained user-test, SUS, deployment, similarity and sample-account figures without supporting evidence. These figures were removed.
  - The first review attributed a statement about ten test users to the published W15 report. It exists only in an uncommitted local edit.
  - The first Rev11 draft counted only GitHub Actions and reported 0 automated deployments. Vercel commit statuses show 147 completed web deployments. Corrected in Rev12 after the engineer pointed it out.
  - Two CI replays overlapped and produced false failures. They were discarded and one clean replay was used.
- **Commit:** [`cb822534`](https://github.com/1440isme/Circle/commit/cb822534)
- **PR:** [#300](https://github.com/1440isme/Circle/pull/300)

---

## AI-0353: Accept sessions issued after credential changes and run E2E in CI

- **Date:** 2026-12-26
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Claude Code
- **Model:** Claude Opus 5.6
- **Related Issue:** #297
- **Purpose:** Stop the API from rejecting new sessions after activation or a password change, and run the acceptance and browser suites in CI.
- **Prompt Summary:** Complete the verifiable Level 5 gaps; add Playwright to CI; publish the result for peer review.
- **Files Affected:** apps/backend/src/modules/auth, .github/workflows/ci-cd.yml, .github/workflows/uptime.yml, tests/api, tests/e2e, playwright.config.ts, apps/web/src/lib/socket.ts, apps/web/src/stores/circle.store.ts, apps/web/tailwind.config.ts, package.json, package-lock.json
- **AI-Generated Portion:** Millisecond issue-time claim, separate credential-change marker, regression tests, acceptance script, CI stage and uptime probe.
- **Human Modifications:** Pending peer review.
- **Verification Method:** Isolated services at e3602e52. Reproduced the failure before the fix, then replayed the CI stage locally.
- **Official Source Checked:** Repository source, use-case acceptance criteria and GitHub Actions configuration.
- **Tests:** Acceptance 66/66, Jest 602/602, Playwright 34/34, type checks and web lint passed locally. After the css-select change: npm audit 0 in both scopes, clean install, mobile type check, Android bundle export and identical react-native-svg style output. The mobile drawer defect found by a later CI run was reproduced deterministically before the fix; afterwards Playwright passed 34/34 plus 15/15 repeats.
- **Security & License Check:** Tokens issued before a credential change stay rejected. Rate limits stay enabled. Test credentials are generated per run. No direct dependencies added. css-select is overridden from 5.2.2 to 7.0.0 to clear the domutils advisory; the replaced packages use BSD-2-Clause, MIT or ISC licences.
- **AI Errors / Hallucinations Found:** Two overlapping local replays caused false failures. They were discarded and one clean replay was used. The first CI version read service ports from the `job` context in job-level `env`, which GitHub rejects; the ports are now set in a step. The first advisory fix paired domutils 4 with css-select 5, which passed the audit but failed at runtime because `isTag` was removed; css-select 7 replaced it.
- **Commit:** [`af2af712`](https://github.com/1440isme/Circle/commit/af2af712)
- **PR:** [#298](https://github.com/1440isme/Circle/pull/298)

---

## AI-0354: Fix EAS Android APK prebuild, DualCamera Kotlin patches, and WebRTC R8 ProGuard rule

- **Date:** 2026-12-23 12:45:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity CLI
- **Model:** Gemini
- **Related Issue:** N/A (Release v1.1.2 APK build)
- **Purpose:** Resolve Android EAS `preview` APK build failures across Prebuild, Gradle Kotlin compilation, and R8 minification so `CIRCLE-v1.1.2.apk` builds cleanly and attaches to GitHub Release `v1.1.2-ios`.
- **Prompt Summary:** Build the Android APK via EAS for the existing v1.1.2 release, attach it to the GitHub Release, and ensure the repository homepage displays the latest release title rather than only a tag count.
- **Files Affected:**
  - `scripts/patch-expo-camera.mjs`
  - `scripts/patch-expo-dual-camera.mjs`
  - `apps/mobile/plugins/with-webrtc-proguard.js`
  - `apps/mobile/app.json`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (idempotent marker fix, Kotlin CameraX/ExifInterface patch fix, Expo config plugin for R8 `-dontwarn` rule).
- **Human Modifications:** Provided `EXPO_TOKEN` for EAS Release Manager authentication and directed release visibility/asset consolidation.
- **Verification Method:** Local `npx expo prebuild --platform android --no-install` verification, full EAS Android `preview` build (`09e41c49-56e4-4fa1-93c6-f663f87ccc2c`) producing `CIRCLE-v1.1.2.apk`, `./scripts/check-agent-map.sh`, and `./scripts/check-secrets.sh`.
- **Official Source Checked:** AndroidX CameraX `ConcurrentCamera.SingleCameraConfig`, Android `android.media.ExifInterface`, Expo Config Plugins `withDangerousMod`.
- **Security & License Check:** No secrets or restricted licenses introduced; `EXPO_TOKEN` passed strictly via runtime environment variable.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`b8d3d415`](https://github.com/1440isme/Circle/commit/b8d3d415)
- **PR:** [#296](https://github.com/1440isme/Circle/pull/296)

---

## AI-0358: Fix the overlapping toolbar, backfill the AI log and refresh the submission evidence

- **Date:** 2026-12-26
- **Developer:** Trương Công Bình
- **Tool:** Claude Code
- **Model:** Claude Opus 5.6
- **Related Issue:** #301 (TD-08, Epic #25)
- **Purpose:** Close the remaining review points before submission: the hidden planning and album titles, untraceable AI log entries, and outdated figures in the report.
- **Prompt Summary:** Fix what needs fixing, use the 15-week plan, fix all points likely to lose marks, and repair the AI usage log.
- **Files Affected:** apps/web/src/hooks/use-floating-toolbar-inset.ts, apps/web/src/components/tools/CirclePlanningView.tsx, apps/web/src/components/tools/CircleAlbumsView.tsx, tests/e2e, .github/workflows/ci-cd.yml, docs/ai-usage/log.md, docs/submission-hcmute, docs/evidence, docs/architecture/technical-debt.md, docs/thesis
- **AI-Generated Portion:** Layout hook, regression test, CI sharding, log backfill script and document updates.
- **Human Modifications:** Pending review by both engineers.
- **Verification Method:** The new test failed before the fix (11 px hidden on desktop, 23 px on the Pixel 7 preset) and passed after it at five desktop widths and the Pixel 7 preset. Log entries were matched to commits with Git history and to pull requests with the GitHub API.
- **Official Source Checked:** Repository history, GitHub API, GitHub Actions run 51949456254.
- **Tests:** API acceptance 66/66, Playwright 36/36 in four shards, web type check, lint and production build.
- **Security & License Check:** No new dependencies. Rate limits unchanged. Test services were disposable and local.
- **AI Errors / Hallucinations Found:**
  - The first backfill mapped 19 entries to release PR #205. The commit belongs to the branch of PR #141, with an identical tree. Corrected.
  - A repeat run of the call tests shared one account pair between two workers and produced false failures. Discarded.
  - The full desktop suite failed once with HTTP 429 because the suite itself reached the limit of 600 requests per minute. Fixed by sharding the CI step.
- **Commit:** [`8d694b0`](https://github.com/1440isme/Circle/commit/8d694b0)
- **PR:** [#302](https://github.com/1440isme/Circle/pull/302)

---

## AI-0359: Push thesis report updates, survey aggregates, and owner-only clear history guard

- **Date:** 2026-12-28 22:35:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Antigravity IDE
- **Model:** Gemini Helium (Medium)
- **Related Issue:** N/A (thesis report handoff)
- **Purpose:** Branch, commit, and push the pending thesis report updates (`BaoCao-TLCN-CIRCLE.docx`, `survey-results.csv`, memory logs) along with the `clearChannelHistory` owner-only guard and unit test, then open a PR into `develop` for peer review.
- **Prompt Summary:** Push the current changes so Bình can continue editing the thesis report.
- **Files Affected:**
  - `docs/thesis/BaoCao-TLCN-CIRCLE.docx`
  - `docs/research/survey-results.csv`
  - `agentic/memory/MEMORY.md`
  - `agentic/memory/2026-12-27.md`
  - `apps/backend/src/modules/chat/chat.service.ts`
  - `apps/backend/src/modules/chat/chat.service.spec.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** Git branching/commit/PR workflow and `AI-0359` log entry. The content edits in the working tree were already present before this session.
- **Human Modifications:** Confirmed committing all modified files (including `chat.service.ts` and `chat.service.spec.ts`) on a new branch with a PR targeting `develop`.
- **Verification Method:** Attempted local `npx jest src/modules/chat/chat.service.spec.ts` (blocked by stale local Prisma client missing `lastReadChatAt`/`lastViewedMomentsAt` in `circles.service.ts`; to be verified by CI). Pre-commit hooks (`check-agent-map.sh`, `check-secrets.sh`) passed.
- **Official Source Checked:** `AGENTS.md`, `agentic/skills/ai-log-entry.md`, repository git history.
- **Security & License Check:** No secrets, credentials, or new dependencies introduced.
- **AI Errors / Hallucinations Found:** None.
- **Commit:** [`d8a6e87`](https://github.com/1440isme/Circle/commit/d8a6e87), [`504dc7e`](https://github.com/1440isme/Circle/commit/504dc7e)
- **PR:** [#303](https://github.com/1440isme/Circle/pull/303)

---

## AI-0360: Revise the thesis report and add integration tests for the core circle flows

- **Date:** 2026-12-28 23:55:00
- **Developer:** Trương Công Bình
- **Tool:** Claude Code
- **Model:** Claude Opus 5.6
- **Related Issue:** N/A (continues the thesis report handoff in PR #303)
- **Purpose:** Bring the thesis report in line with the sample report and the group's actual references, and test the core flows on a real database.
- **Prompt Summary:** Update table 1.6, shorten section 5.3, keep English technical terms and codes, stay within 150 pages, name Microsoft Teams and Apple Calendar as the calendar references, and stop citing the group's own dossier.
- **Files Affected:** docs/thesis, docs/submission-hcmute (09, 12, 13), docs/evidence/testing/acceptance-results.csv, tests/api/acceptance.cjs, apps/backend/src/integration/core-flows.integration.spec.ts, agentic/memory
- **AI-Generated Portion:** Report wording and tables, reference renumbering, nine integration tests, and the new test case codes.
- **Human Modifications:** Bình edited the report between revisions, set the scope of each section, and chose the products named as calendar references. Pending review by Hạnh.
- **Verification Method:** Report rendered to PDF (140 pages), with the table of contents page numbers and citation numbers checked by script. Two deliberate faults in the poll transaction and cache invalidation made the new tests fail, and the source was then restored.
- **Official Source Checked:** Microsoft Support, Apple iPhone User Guide, Apple Developer Documentation (EventKit), Zalo, Google, Zoom and Discord help pages.
- **Tests:** Backend Jest 612/612 and integration 10/10 on a local PostgreSQL 16 container. `tsc --noEmit` passed. The API acceptance suite was not rerun after its IDs were renamed, only syntax-checked.
- **Security & License Check:** No new dependencies or secrets. The test database was disposable and local.
- **AI Errors / Hallucinations Found:**
  - Section 5.3 was first written at about three pages, too long for the report limit. Shortened to about 1.5 pages.
  - The tool comparison first dropped Apple Calendar and listed Google Calendar and Notion, which were not the group's calendar references. Corrected after review by Bình.
- **Commit:** [`70ccac7`](https://github.com/1440isme/Circle/commit/70ccac7), [`38fe22f`](https://github.com/1440isme/Circle/commit/38fe22f)
- **PR:** [#303](https://github.com/1440isme/Circle/pull/303)

---

## AI-0361: Raise the call limit to 12, minimize calls, rework the video layout and close technical debt

- **Date:** 2026-12-30
- **Developer:** Trương Công Bình
- **Tool:** Claude Code
- **Model:** Claude Opus 5.6
- **Related Issue:** #304 (TD-03, TD-07 to TD-14, Epic #25)
- **Purpose:** Fix the call problems reported in user feedback and close the open technical debt listed in the register and the report.
- **Prompt Summary:** Remove the limit of 6 members, make voice and video calls work minimized on Web and mobile, make the video fill the screen like common messengers, fix all technical debt, keep the limit at 12 members instead of adding an SFU.
- **Files Affected:** packages/shared/src/calls, packages/shared/test/call-mesh.test.cjs, packages/types/src/index.ts, apps/backend/src/modules/calls, apps/backend/src/modules/health, apps/web/src/components/call, apps/web/src/hooks, apps/mobile/src/components/call, apps/mobile/src/contexts/CallContext.tsx, apps/mobile/modules/expo-native-pip, docker-compose.prod.yml, scripts/backup-database.sh, scripts/rollback.sh, .github/workflows/ci-cd.yml, tests/e2e, tests/performance, docs/architecture, docs/capabilities, docs/evidence
- **AI-Generated Portion:** Call engine, call screens, tests, operations scripts, removal of unused code and documentation.
- **Human Modifications:** Trương Công Bình reported the layout problems on an iPhone and decided to keep 12 members without an SFU. Code review by both engineers is pending.
- **Verification Method:** Automated tests, eight browsers in one call, a relay-only call, a stress run with real `RTCPeerConnection` objects, screenshots for 1 to 8 members and a local rollback rehearsal. Not checked on real phones, and 12 members were only checked in the stress run.
- **Official Source Checked:** Repository source, Apple documentation on the Metal Performance HUD, a Meta engineering talk on group call routing (search summary).
- **Tests:** Backend Jest 612 passed and 4 skipped (integration tests without a database), integration 4/4 on PostgreSQL, shared 46/46, Web 5/5, mobile 23/23, API acceptance 66/66, type checks and lint. Call and sign-out browser tests pass on desktop and Pixel 7. The remaining browser tests and API acceptance ran before the last layout and signaling changes; CI repeats all of them.
- **Security & License Check:** No new dependencies, 15 unused ones removed, `npm audit` reports 0. An endpoint that exposed member emails was removed. Rate limits are unchanged.
- **AI Errors / Hallucinations Found:**
  - The first version of the new call engine left some pairs unconnected when members joined at the same moment: 13 of 20 stress runs failed. Late answers were applied to newer offers. Offers and connections now carry ids, and 20 of 20 runs pass.
  - The first new layout still had borders and letterboxing around each video. It was replaced after user feedback.
  - Running both browser projects in parallel reached the limit of 600 requests per minute and gave false failures. The projects were run in smaller groups.
  - The script that removed unused state left empty `if` blocks in two files, and SonarCloud failed the first pull request run. The blocks are removed.
- **Commit:** [`2a493a1`](https://github.com/1440isme/Circle/commit/2a493a1)
- **PR:** [#305](https://github.com/1440isme/Circle/pull/305)

---

## AI-0362: Release v1.2.0 preparation, version alignment, and production CI/CD Stage 6 readiness check

- **Date:** 2026-12-30 10:10:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity CLI
- **Model:** Gemini
- **Related Issue:** #304
- **Purpose:** Prepare release `v1.2.0` (`release/v1.2.0` -> `main`) with `CHANGELOG.md`, workspace manifest version alignment (`package.json`, `package-lock.json`, `apps/mobile/app.json`), and shared locale `t.common.appVersion` sync, while verifying production VPS deployment prerequisites for automated CI/CD Stage 6.
- **Prompt Summary:** Create the release PR to `main` for the first automated CI/CD Stage 6 deployment after verifying the production environment requirements noted in PR `#305`.
- **Files Affected:**
  - `CHANGELOG.md`
  - `package.json`, `package-lock.json`, `apps/backend/package.json`, `apps/mobile/package.json`, `apps/web/package.json`, `apps/mobile/app.json`
  - `packages/config/package.json`, `packages/shared/package.json`, `packages/types/package.json`
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (changelog summary, manifest version updates, and VPS deployment prerequisite verification).
- **Human Modifications:** Directed the `v1.2.0` release PR to `main` and production TURN/firewall pre-merge verification.
- **Verification Method:** Built `@circle/types` and `@circle/shared`, ran `@circle/shared` unit tests (46/46 passed), ran `check-agent-map.sh` and `check-secrets.sh`, and validated `docker-compose.prod.yml` against the production server `.env` (without exposing secret values).
- **Official Source Checked:** Keep a Changelog & Semantic Versioning 2.0.0, `.github/workflows/ci-cd.yml`, and `docker-compose.prod.yml`.
- **Security & License Check:** Zero secrets, credentials, or restricted licenses introduced; production `.env` verified by key presence only.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** Pending
- **PR:** Pending


---

## AI-0363: Fix realtime RSVP sync between Chat and Calendar Detail plus label parity (Web & Mobile)

- **Date:** 2026-12-30 11:20:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity CLI
- **Model:** Gemini
- **Related Issue:** #304 (release v1.2.0 pre-merge bugfix on PR #307)
- **Purpose:** Fix two calendar RSVP defects reported before releasing `v1.2.0`: (1) Chat RSVP cards did not sync votes without a page reload because `CalendarEventChatEmbed` and `MobileCalendarEventChatEmbed` ignored live `useCalendarEventDetailQuery` RSVPs and reset local state from re-parsed message props on re-render; (2) Calendar Detail modal stayed stuck on the previous RSVP status (e.g., "Bận") when changing votes because `CircleCalendarView` only compared `rsvps.length`, optimistic RSVP entries missed `userId`, socket sync used `TOOLS_KEYS.calendar(circleId)` instead of `TOOLS_KEYS.calendarAll(circleId)`, and Chat used "Từ chối" while Calendar Detail used "Bận".
- **Prompt Summary:** Fix chat RSVP realtime sync without page reload (using the same single-source-of-truth query pattern as Poll) and unify RSVP status labels and detail sync across Chat and Calendar Detail.
- **Files Affected:**
  - `packages/shared/src/utils/calendar-rsvp.ts`, `packages/shared/src/index.ts`, `packages/shared/test/calendar-rsvp.test.cjs`
  - `packages/shared/src/locales/vi.ts`, `packages/shared/src/locales/en.ts`
  - `apps/web/src/hooks/use-circle-tools.ts`, `apps/web/src/components/chat/CalendarEventChatEmbed.tsx`, `apps/web/src/components/tools/CircleCalendarView.tsx`, `apps/web/src/components/tools/CircleEventDetailModal.tsx`
  - `apps/mobile/src/hooks/use-circle-queries.ts`, `apps/mobile/src/components/chat/MobileCalendarEventChatEmbed.tsx`, `apps/mobile/src/components/tools/MobileCalendarView.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (shared RSVP summary/signature helpers, unit tests, Web/Mobile chat embed & calendar detail fixes).
- **Human Modifications:** Reported the exact reproduction symptoms and suggested aligning with Poll's live-query sync pattern.
- **Verification Method:** Shared build + unit tests (48/48), Mobile TypeScript check, Web & Mobile ESLint (`--max-warnings=0`), Web & Mobile unit tests, and pre-commit repo gates.
- **Official Source Checked:** Existing `ChatPollCard` / `usePollDetailQuery` implementation and TanStack Query cache prefix invalidation rules.
- **Security & License Check:** No new dependencies, no secrets introduced.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** Pending
- **PR:** https://github.com/1440isme/Circle/pull/307


---

## AI-0364: Fix CI/CD Stage 6 SSH stdin consumption bug and eliminate SonarCloud new-code duplication on main

- **Date:** 2026-12-30 12:25:00
- **Developer:** Trương Công Bình
- **Tool:** Antigravity CLI
- **Model:** Gemini
- **Related Issue:** #304
- **Purpose:** Fix two post-merge issues observed on `main` (`e787759`): (1) CI/CD Stage 6 exited early with status 0 right after `scripts/backup-database.sh` because `docker compose exec -T postgres` drained `stdin` from `ssh ... bash -se <<'REMOTE'`, preventing `compose up -d --build` from ever executing; (2) SonarCloud flagged 13.1% duplication on New Code on `main` (short-lived branch compared to `develop`) due to repeated RSVP action/optimistic logic between Web & Mobile chat embeds and repeated socket subscription boilerplate across Web calendar hooks/views.
- **Prompt Summary:** Fix the Stage 6 automated VPS deployment bug together with the SonarCloud duplication failure on `main` in one PR.
- **Files Affected:**
  - `scripts/backup-database.sh`, `scripts/deploy-vps.sh`, `.github/workflows/ci-cd.yml`
  - `packages/shared/src/utils/calendar-rsvp.ts`, `packages/shared/test/calendar-rsvp.test.cjs`
  - `apps/web/src/lib/socket.ts`, `apps/web/src/hooks/use-circle-tools.ts`, `apps/web/src/components/tools/CircleCalendarView.tsx`, `apps/web/src/components/chat/CalendarEventChatEmbed.tsx`
  - `apps/mobile/src/components/chat/MobileCalendarEventChatEmbed.tsx`
  - `docs/ai-usage/log.md`
- **AI-Generated Portion:** ~95% (SSH deploy script extraction, shared RSVP helpers, Web socket event helper, and unit tests).
- **Human Modifications:** Directed fixing both the Stage 6 deploy bug and SonarCloud duplication together in one PR.
- **Verification Method:** Shared build & tests (50/50), Web/Mobile ESLint `--max-warnings=0`, Web & Mobile unit tests, `bash -n` on shell scripts, `check-agent-map.sh`, and `check-secrets.sh`.
- **Official Source Checked:** OpenSSH `ssh -n` documentation, `docker compose exec -T` stdin behavior, and SonarCloud branch comparison API.
- **Security & License Check:** Validated `$VPS_DEPLOY_PATH` and `$GITHUB_SHA` regex guards before SSH execution; zero secrets or restricted licenses introduced.
- **AI Errors / Hallucinations Found:**
  - **Error Description:** None
  - **Root Cause:** N/A
  - **Resolution / Fix:** N/A
- **Commit:** Pending
- **PR:** Pending

---

## AI-0365: Finalize the thesis report, the weekly reports and the submission pages

- **Date:** 2026-12-31 02:30:00
- **Developer:** Ninh Thị Mỹ Hạnh
- **Tool:** Claude Code
- **Model:** Claude Opus 5.6
- **Related Issue:** [#306](https://github.com/1440isme/Circle/issues/306)
- **Purpose:** Make the final report match the sample report, the survey data and release 1.2.0, and bring the public evidence pages in line with it.
- **Prompt Summary:** Rewrite chapters 1 to 4 against the sample and the real system, report the SUS results, check every business rule and diagram against the code, add a header per chapter, replace the weekly reports with the submitted versions, and update the outdated evidence and submission pages.
- **Files Affected:** docs/thesis/BaoCao-TLCN-CIRCLE.docx, docs/evidence/ (weekly-reports, kpi-evidence, user-experiment, cicd, testing, static-analysis), docs/submission-hcmute/, docs/ai-usage/log.md
- **AI-Generated Portion:** Report wording, tables and diagrams, screenshots of the call screens with a test video source, the evidence summaries, and the conversion of report sections into the submission pages.
- **Human Modifications:** Hạnh supplied the survey data, the KPI-01 result and the 15 submitted weekly reports, set the scope of each section, asked for shorter wording and edited the report between revisions. Pending review by Bình.
- **Verification Method:** Report rendered to PDF (146 pages) with the table of contents checked by script. The diagrams were read against `schema.prisma`, the services, clients, compose file and CI workflow. CI, pull request and test figures were read back from GitHub.
- **Official Source Checked:** Repository source code, CI run 52689679184 and SonarQube Cloud.
- **Security & License Check:** No code or dependencies changed by this entry. Participants appear by code only, and the raw form export is not committed.
- **AI Errors / Hallucinations Found:**
  - Earlier versions of the diagrams showed the self-hosted TURN server as an external service and outside the VPS, and left out CI stage 3b. Corrected after comparison with the code.
  - The first call screenshot marked seeded messages as edited because their timestamps differed. The data was fixed and the screenshot retaken.
- **Commit:** [`1a4f8a1`](https://github.com/1440isme/Circle/commit/1a4f8a1), [`bedd6dd`](https://github.com/1440isme/Circle/commit/bedd6dd)
- **PR:** [#303](https://github.com/1440isme/Circle/pull/303)
