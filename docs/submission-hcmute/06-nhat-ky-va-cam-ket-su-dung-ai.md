**NHẬT KÝ VÀ KHAI BÁO SỬ DỤNG LLM/AGENTIC AI**

**1. Phạm vi sử dụng**

Nhóm có sử dụng công cụ AI trong phân tích, lập trình, kiểm thử, thiết kế giao diện và soạn tài liệu. Nhật ký đầy đủ nằm tại [`docs/ai-usage/log.md`](../ai-usage/log.md). Mỗi bản ghi nêu công cụ, mô hình, mục đích, tóm tắt yêu cầu, tệp chịu ảnh hưởng, phần AI tạo ra, phần nhóm chỉnh sửa, cách kiểm tra và lỗi phát hiện được.

**2. Thống kê nhật ký**

Số liệu đếm trực tiếp từ nhật ký ngày 31/12/2026, theo trường Tool hoặc Tool & Model của từng bản ghi.

| Công cụ | Số bản ghi | Mô hình được ghi nhận |
| --- | --- | --- |
| Antigravity | 215 | Các mô hình Gemini. Hai bản ghi dùng thêm Claude Sonnet 5.5. |
| OpenAI Codex | 56 | GPT-6, GPT-6.2 Sol |
| Muse | 33 | Muse Spark 1.3 |
| Claude Code | 6 | Claude Opus 5.6 |
| GitHub Copilot | 1 | Tự chọn |
| Phối hợp Codex, Antigravity và GitHub Copilot | 1 | Theo từng công cụ |
| **Tổng** | **312** | |

Mã lớn nhất là AI-0365. Tổng số bản ghi nhỏ hơn vì có 53 mã không được sử dụng. Ba mã từng bị dùng hai lần (AI-0234, AI-0276 và AI-0277) đã được tách, bản ghi thứ hai mang mã AI-0355 đến AI-0357 và có ghi chú mã cũ. Nhóm không tạo bản ghi bù cho các mã trống.

Ngày 26/12/2026, nhóm đối chiếu nhật ký với lịch sử Git. Toàn bộ 304 bản ghi trước ngày đối chiếu có mã commit, trong đó 296 bản ghi có PR. Tám bản ghi đầu tiên được đưa vào kho trước khi nhóm áp dụng PR. Với bản ghi thiếu mã hoặc có mã không còn trong lịch sử đã công bố, nhóm dùng commit đầu tiên đưa bản ghi vào kho. Có 52 bản ghi cũ không ghi lại lỗi của AI và được đánh dấu "Not recorded at the time". Ngày 27/12/2026, nhóm bổ sung công cụ cho 9 bản ghi còn thiếu: 8 bản ghi theo xác nhận của người thực hiện và AI-0313 theo dòng Actor có sẵn. Nhóm không ước lượng tỷ lệ phần trăm mã do AI tạo vì không có phép đo tương ứng.

**3. Quy trình kiểm soát đầu ra**

1. Giới hạn nội dung cung cấp cho công cụ theo từng chức năng. Không đưa mật khẩu, khóa dịch vụ, mã OTP hoặc dữ liệu cá nhân vào yêu cầu.
2. Đối chiếu kết quả với yêu cầu, tài liệu chính thức và phiên bản thư viện đang dùng.
3. Đọc phần thay đổi, kiểm tra kiến trúc, quyền truy cập và việc dùng lại thành phần đã có.
4. Chạy kiểm tra kiểu, lint, kiểm thử tự động và thao tác lại trên giao diện.
5. Mở PR để thành viên còn lại xem xét trước khi hợp nhất.
6. Ghi lại lỗi của AI, nguyên nhân và cách sửa trong nhật ký.

**4. Các lỗi do AI tạo ra và cách khắc phục**

Mỗi trường hợp dưới đây có bản ghi trong nhật ký và commit trên nhánh `develop`.

| STT | Bản ghi | Lỗi | Nguyên nhân | Cách xử lý | Commit |
| --- | --- | --- | --- | --- | --- |
| 1 | AI-0047 | Dùng thư viện `class-validator` dù chưa được phê duyệt. | Chọn thư viện quen thuộc với NestJS thay vì quy chuẩn Zod của dự án. | Kiểm tra dữ liệu bằng Zod dùng chung và bổ sung quy định cấm vào tài liệu dự án. | 54acfc4b |
| 2 | AI-0077 | Tin mới ghi đè các tin cũ trong danh sách. | Phép so sánh `tempId` trả về đúng khi cả hai giá trị đều là `undefined`. | Chỉ so sánh khi có mã tạm hợp lệ. | 6f7327d2 |
| 3 | AI-0083 | Thiết bị iPhone bị nhận diện là macOS trong danh sách phiên. | Kiểm tra chuỗi "Mac OS" trước "iPhone" trong User-Agent. | Đổi thứ tự kiểm tra và bổ sung kiểm thử. | a9a00469 |
| 4 | AI-0026 | Bản dựng Next.js dừng ở trang đăng nhập. | Trang dùng `useSearchParams()` nhưng không có `Suspense` bao ngoài. | Tách phần biểu mẫu và đặt trong `Suspense`. | a2c9549e |
| 5 | AI-0275 | Mở trang chủ bị chuyển ngược về trang trò chuyện. | Hiệu ứng khởi tạo phụ thuộc vào Circle đang chọn nên chạy lại khi điều hướng. | Tách bước xóa lựa chọn khỏi bước chuyển trang lần đầu. | 9b8b49e3 |
| 6 | AI-0284 | Màn hình hoạt động nhóm render lặp vô hạn. | Danh sách rỗng mặc định được tạo mới ở mỗi lần render. | Giữ cố định giá trị mặc định và so sánh trước khi cập nhật. | 525e9e94 |

Báo cáo tiểu luận trình bày thêm chín trường hợp ở Bảng 5.3.

**5. Cam kết**

- Nhóm khai báo việc sử dụng AI theo nhật ký nói trên và chịu trách nhiệm về toàn bộ mã nguồn, số liệu và tài liệu đã nộp.
- Hai thành viên giải thích được phần mã nguồn được chọn ngẫu nhiên khi bảo vệ.
- Số liệu khảo sát, kiểm thử và thực nghiệm phải có dữ liệu gốc. Nội dung do AI đề xuất không được dùng làm dữ liệu đo.
