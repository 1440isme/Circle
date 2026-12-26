# CIRCLE – Đặc tả yêu cầu phần mềm

Phiên bản đối chiếu [e3602e52](https://github.com/1440isme/Circle/tree/e3602e521f95442ca81a2e0b16c3dc80320ca95a). Mã UC theo [danh mục tình huống sử dụng](../requirements/use-cases.md). Mã YC và KT lần lượt thuộc Bảng 3.2 và 6.2 của báo cáo. Một YC có thể liên quan đến nhiều UC. Dấu – chỉ nghiệp vụ chưa tách thành dòng riêng trong 15 yêu cầu tiêu biểu. Mỗi UC có hai tình huống nghiệm thu, A cho luồng chính và B cho ngoại lệ hoặc điều kiện biên.

## Phạm vi và vai trò

Khách đăng ký, xác thực và khôi phục tài khoản. Người dùng đã đăng nhập có thể tạo hoặc tham gia Circle. Thành viên thao tác trong phạm vi nhóm, chủ nhóm quản lý tư cách thành viên và quyền sở hữu. Quản trị viên hệ thống tiếp nhận báo cáo, xử lý hỗ trợ và theo dõi số liệu. Quyền quản trị nền tảng và quyền sở hữu Circle được kiểm tra riêng.

Khi tìm người để mời, người dùng chọn một Circle đích. Việc tìm thấy tài khoản chưa cấp quyền đọc tin nhắn. Tin nhắn thuộc một kênh của Circle. Phạm vi của khoảnh khắc do người đăng chọn khi đăng bài.

## Danh mục chức năng và điều kiện chấp nhận

| UC | Chức năng | Tác nhân | YC | Luồng chính (A) | Điều kiện biên (B) |
| --- | --- | --- | --- | --- | --- |
| UC01 | Đăng ký | Guest | YC01 | Xác thực đúng OTP để kích hoạt tài khoản. | Mã hết hạn không kích hoạt tài khoản. |
| UC02 | Đăng nhập | Guest | – | Thông tin hợp lệ tạo phiên cho đúng tài khoản. | Sai mật khẩu không tạo phiên. |
| UC03 | Khôi phục mật khẩu | Guest | – | Dùng mã hợp lệ để đặt mật khẩu mới rồi đăng nhập lại. | Từ chối mã đã dùng hoặc hết hạn. |
| UC04 | Quản lý hồ sơ cá nhân | User | – | Đổi tên hiển thị và kiểm tra sau khi tải lại. | Từ chối dữ liệu sai định dạng. |
| UC05 | Đổi mật khẩu & quản lý phiên | User | – | Thu hồi phiên đã chọn và kiểm tra khi làm mới phiên. | Không thu hồi được phiên của người khác. |
| UC06 | Tìm người dùng & gợi ý từ Circle chung | User | – | Tìm người phù hợp để gửi lời mời vào nhóm. | Không trả thông tin xác thực trong kết quả. |
| UC07 | Tạo Circle mới | User | YC02 | Tạo nhóm với người tạo là chủ nhóm và có kênh mặc định. | Từ chối tên trống. |
| UC08 | Mời thành viên vào Circle | Circle Member | YC02 | Tạo mã mời cho đúng nhóm và mở được thông tin lời mời. | Người ngoài nhóm không tạo được lời mời. |
| UC09 | Tham gia Circle | User | YC03 | Mã hợp lệ dẫn tới tư cách thành viên hoặc yêu cầu chờ duyệt theo thiết lập. | Không tạo hai tư cách thành viên khi gửi lại. |
| UC10 | Duyệt yêu cầu & quản lý thành viên | Circle Owner | YC03 | Chủ nhóm duyệt yêu cầu và người được duyệt truy cập được nhóm. | Thành viên không có quyền không thể duyệt thay. |
| UC11 | Cập nhật thông tin & thiết lập Circle | Circle Member / Owner | – | Cập nhật thuộc tính được phép và kiểm tra sau khi mở lại. | Người ngoài nhóm không được sửa. |
| UC12 | Chuyển quyền sở hữu Circle | Circle Owner | – | Chuyển quyền cho thành viên hợp lệ và chỉ còn một chủ nhóm. | Từ chối chuyển cho người ngoài nhóm. |
| UC13 | Rời khỏi Circle | Circle Member | – | Thành viên rời nhóm mất quyền đọc nội dung nội bộ. | Chủ nhóm phải xử lý quyền sở hữu trước khi rời. |
| UC14 | Giải tán Circle | Circle Owner | – | Chủ nhóm giải tán Circle và thành viên không còn truy cập được. | Từ chối yêu cầu của thành viên thường. |
| UC15 | Đăng và xem khoảnh khắc | Circle Member | YC06 | Đăng ảnh vào Circle A và chỉ chia sẻ trong phạm vi đã chọn. | Người chỉ thuộc Circle B không thấy ảnh. |
| UC16 | Xem & tương tác khoảnh khắc | Circle Member | YC06 | Thành viên có quyền xem gửi biểu cảm, tải lại thấy trạng thái mới. | Từ chối tương tác ngoài phạm vi hiển thị. |
| UC17 | Nhắn tin nhóm đa phương tiện | Circle Member | YC04 | Gửi tin nhắn và xác nhận thiết bị thứ hai nhận đúng kênh. | Từ chối tin trả lời tham chiếu kênh khác. |
| UC18 | Quản lý & tra cứu tin nhắn | Circle Member | YC05 | Mở tin, đánh dấu đã đọc và kiểm tra lại ở thiết bị gửi. | Mở lại không nhân đôi người đã đọc. |
| UC19 | Gọi thoại / video nhóm | Circle Member | YC07 | Hai thành viên tham gia, trao đổi âm thanh và rời cuộc gọi. | Người ngoài Circle không được tham gia. |
| UC20 | Quản lý kho lưu trữ | Circle Member | YC10 | Tạo album và tìm lại ảnh theo đúng nhóm. | Không đọc album ngoài quyền. |
| UC21 | Tạo và tham gia bình chọn | Circle Member | YC08 | Bỏ phiếu hợp lệ và kiểm tra số phiếu ở hai phiên. | Không ghi phiếu sau khi đóng. |
| UC22 | Tạo và tham gia vòng quay | Circle Member | YC11 | Quay và kiểm tra kết quả thuộc tập lựa chọn. | Không cho người ngoài nhóm điều khiển. |
| UC23 | Quản lý Lịch sự kiện & RSVP | Circle Member | YC09 | Xác nhận buổi thứ hai của lịch lặp. | Giữ nguyên phản hồi của buổi thứ nhất. |
| UC24 | Quản lý bảng kế hoạch | Circle Member | YC11 | Cập nhật nội dung và đọc lại đúng ô của bảng. | Không cập nhật ô thuộc bảng khác. |
| UC25 | Chia sẻ vị trí trực tiếp | Circle Member | YC10 | Dừng chia sẻ vị trí và kiểm tra ở thiết bị thứ hai. | Sau khi dừng, vị trí mới không được phát tiếp. |
| UC26 | Gửi bài viết ẩn danh | Circle Member | YC12 | Đăng bài và kiểm tra người đọc không thấy tên tác giả. | Người ngoài nhóm không đọc được bài. |
| UC27 | Quản lý thông báo | User | YC13 | Đánh dấu thông báo đã đọc và kiểm tra số chưa đọc. | Không thay đổi được thông báo của tài khoản khác. |
| UC28 | Báo cáo vi phạm | User | – | Gửi báo cáo hợp lệ và kiểm tra trạng thái xử lý. | Không cho người khác rút báo cáo thay. |
| UC29 | Gửi & theo dõi yêu cầu hỗ trợ | User | YC14 | Tạo yêu cầu hỗ trợ và theo dõi trả lời. | Người dùng khác không đọc được nội dung. |
| UC30 | Xem Dashboard & thống kê tăng trưởng | System Admin | – | Quản trị viên xem chỉ số thống kê theo dữ liệu kiểm thử. | Tài khoản thường không xem được thống kê. |
| UC31 | Quản lý người dùng & danh bạ Circle | System Admin | YC15 | Quản trị viên thu hồi phiên của tài khoản được chọn. | Phiên bị thu hồi không tiếp tục thao tác quản trị. |
| UC32 | Kiểm duyệt báo cáo & Audit Log | System Admin | YC15 | Ra quyết định và đối chiếu lịch sử xử lý. | Không cho phép quyết định trái quyền. |
| UC33 | Phản hồi yêu cầu hỗ trợ | System Admin | YC14 | Quản trị viên phản hồi và người gửi thấy đúng nội dung. | Không gửi phản hồi vào vụ việc không có quyền xử lý. |

## Quy tắc nghiệp vụ

| Mã | Quy tắc |
| --- | --- |
| BR01 | Người tạo Circle giữ vai trò chủ nhóm và có kênh trò chuyện mặc định sau khi tạo thành công. |
| BR02 | Lời mời và yêu cầu chờ duyệt chưa cấp quyền đọc nội dung riêng của nhóm. |
| BR03 | Thành viên đã rời hoặc bị loại khỏi Circle không được gửi thêm tin vào kênh của Circle đó. |
| BR04 | Tin nhắn được trích dẫn phải thuộc kênh đang gửi. Tệp gắn với Circle khác không được dùng để gửi chéo nhóm. |
| BR05 | Thành viên chỉ xem được khoảnh khắc khi thuộc phạm vi chia sẻ của người đăng hoặc có quyền của tác giả. |
| BR06 | Một thành viên chỉ có một bản ghi cho cùng phương án trong cùng cuộc bình chọn. Cuộc bình chọn đã đóng không tiếp nhận thêm phiếu. |
| BR07 | Mỗi người có một phản hồi cho một lần diễn ra sự kiện. Việc đổi phản hồi của một ngày không làm thay đổi các ngày khác. |
| BR08 | Thao tác rời cuộc gọi kết thúc sự tham gia của người đó. Những thành viên khác còn trong cuộc gọi tiếp tục trao đổi theo trạng thái phiên. |
| BR09 | Tên tác giả của “Điều muốn nói” được ẩn khi hiển thị cho các thành viên. Quyền xử lý vi phạm được kiểm tra riêng. |
| BR10 | Chức năng quản trị được giới hạn theo quyền quản trị hệ thống. Vai trò chủ Circle không cấp quyền quản trị hệ thống. |

## Yêu cầu tiêu biểu của nhóm người dùng

| Mã | Nhu cầu của người sử dụng | Tiêu chí chấp nhận |
| --- | --- | --- |
| YC01 | Là người mới, tôi muốn xác thực email để sử dụng tài khoản. | Mã OTP hợp lệ kích hoạt tài khoản. Mã hết hạn không được chấp nhận. |
| YC02 | Là người tổ chức, tôi muốn tạo nhóm để mời các bạn cùng tham gia. | Nhóm có chủ sở hữu và kênh mặc định. Tên rỗng bị từ chối. |
| YC03 | Là chủ nhóm, tôi muốn duyệt yêu cầu để giới hạn người xem. | Người chờ duyệt chưa xem được kênh. Sau khi được duyệt, người đó vào được nhóm. |
| YC04 | Là thành viên, tôi muốn trả lời một tin cụ thể để người khác theo dõi nội dung. | Tin được lưu và xuất hiện ở thiết bị thứ hai. Tham chiếu sang kênh khác bị từ chối. |
| YC05 | Là người gửi, tôi muốn biết ai đã xem tin để theo dõi phản hồi. | Ghi nhận đúng người đọc. Việc mở lại không làm tăng số người đã đọc. |
| YC06 | Là người đăng, tôi muốn chọn nhóm xem ảnh để giữ riêng tư. | Nhóm được chọn thấy khoảnh khắc. Người ngoài phạm vi không truy cập được. |
| YC07 | Là thành viên, tôi muốn gọi cho nhóm để trao đổi trực tiếp. | Hai thiết bị cùng tham gia, thấy trạng thái của nhau và cập nhật khi một bên rời đi. |
| YC08 | Là người tổ chức, tôi muốn bình chọn giờ họp để lấy ý kiến. | Kết quả cập nhật theo phương án. Không ghi nhận phiếu sau khi đóng. |
| YC09 | Là thành viên, tôi muốn xác nhận từng buổi để báo lịch bận. | Đổi phản hồi của một ngày và mở lại chuỗi sự kiện vẫn thấy đúng các ngày còn lại. |
| YC10 | Là thành viên, tôi muốn chia sẻ album và điểm hẹn để nhóm dễ tìm lại. | Ảnh và điểm hẹn thuộc đúng Circle. Dừng chia sẻ trực tiếp phải chấm dứt cập nhật vị trí mới. |
| YC11 | Là thành viên, tôi muốn cập nhật kế hoạch và quay chọn nhiệm vụ để phân công. | Nội dung lưu đúng bảng. Kết quả quay thuộc danh sách lựa chọn của vòng quay đã mở. |
| YC12 | Là thành viên, tôi muốn gửi lời nhắn ẩn danh để dễ chia sẻ. | Thành viên đọc được nội dung trong nhóm, không thấy tên người gửi trên bài đăng. |
| YC13 | Là người được mời, tôi muốn nhận thông báo để mở đúng nhóm. | Thông báo dẫn đến đúng lời mời. Lời mời hết hiệu lực không cấp quyền tham gia. |
| YC14 | Là người dùng, tôi muốn gửi yêu cầu hỗ trợ để theo dõi cách xử lý. | Yêu cầu có trạng thái và phản hồi. Người dùng khác không xem được nội dung riêng. |
| YC15 | Là quản trị viên, tôi muốn xử lý vi phạm để bảo vệ thành viên. | Thao tác có quyền được ghi nhật ký. Người dùng thông thường không thực hiện được thao tác quản trị. |

## Chỉ tiêu phi chức năng trong báo cáo

| Mã | Thuộc tính | Điều kiện đánh giá |
| --- | --- | --- |
| PC01 | Hiệu năng | Thời gian phản hồi trung bình của cụm API nghiệp vụ không quá 80 ms với 10 – 20 kết nối đồng thời. |
| PC02 | Độ tin cậy | Tối thiểu 99% tin nhắn có xác nhận ở phía nhận trong tập tin gửi thử. |
| PC03 | Khả năng sử dụng | Tối thiểu 90% người dùng tự thực hiện đủ ba thao tác khởi đầu. |
| PC04 | Mức độ thuận tiện | Điểm SUS trung bình đạt ít nhất 75/100 theo KPI-02. |
| PC05 | Khả năng kiểm thử | Độ phủ dòng của các phân hệ cốt lõi đạt tối thiểu 70%. |
| PC06 | Kiểm soát truy cập | Không có trường hợp đọc hoặc ghi trái quyền thành công trong bộ ca kiểm thử phân quyền. |
| PC07 | Khả năng triển khai | Thời gian từ commit đến phiên bản sẵn sàng trên môi trường thử nghiệm không quá 15 phút. |

## Từ điển dữ liệu

| Thực thể, thuộc tính | Kiểu | Ý nghĩa và ràng buộc |
| --- | --- | --- |
| CircleMember.id | String | Định danh một tư cách thành viên trong nhóm. |
| CircleMember.circleId | String | Liên kết đến nhóm. Cặp circleId và userId là duy nhất. |
| CircleMember.role | MemberRole | Vai trò của tài khoản tại Circle hiện hành. |
| CircleMember.status | MemberStatus | Trạng thái dùng để kiểm tra quyền tham gia. |
| Channel.circleId | String | Nhóm sở hữu kênh trò chuyện. |
| Message.channelId | String | Kênh nhận tin, bắt buộc tồn tại. |
| Message.memberId | String | Thành viên gửi tin trong Circle của kênh. |
| Message.content | String? | Nội dung văn bản, có thể trống với tin đính kèm. |
| Message.replyToId | String? | Mã tin gốc được trích dẫn trong cùng kênh. |
| Message.sentAt | DateTime | Thời điểm gửi, mặc định theo giờ máy chủ. |
| Message.deletedAt | DateTime? | Thời điểm đánh dấu xóa tin. |
| MessageReceipt | Hai mã String | Cặp messageId và userId xác định duy nhất việc ghi nhận người đọc. |
| MomentVisibility | Hai mã String | Cặp momentId và circleId xác định phạm vi chia sẻ. |
| CalendarEventRsvp | Ba khóa String | eventId, userId và occurrenceDate phân biệt phản hồi của từng người theo buổi. |

## Truy vết

[Thiết kế và điểm xử lý](../submission-hcmute/07-tai-lieu-dac-ta-srs-va-thiet-ke-sdd.md) · [Ca kiểm thử và kết quả](../submission-hcmute/09-ke-hoach-kiem-thu-bo-test-case-do-phu-va-defect-backlog.md).

## Phạm vi đánh giá các yêu cầu bổ sung

Các chỉ tiêu PC01–PC07 được đánh giá theo phép đo và điều kiện nêu trong báo cáo. Thời gian tải màn hình và độ trễ truyền tin cần phép đo riêng. Kết quả kiểm tra phân quyền chưa xác nhận việc mã hóa dữ liệu lưu trữ. Với UC26, mô hình AnonymousPost tại e3602e52 không chứa trường tác giả. Kết luận này chỉ áp dụng cho bản ghi bài viết. Việc đánh giá khả năng truy vết qua nhật ký hệ thống cần minh chứng riêng.

<details>
<summary>Yêu cầu ban đầu để đối chiếu, gồm cả định hướng chưa nghiệm thu</summary>

**❖ Liên quan đến người dùng:**

**Tính tiến hóa:**

- Phần mềm được thiết kế theo kiến trúc module hóa linh hoạt, cho phép dễ dàng chỉnh sửa, nâng cấp giao diện người dùng (UI/UX) trên ứng dụng di động để phù hợp với thói quen sinh hoạt và xu hướng tương tác của các nhóm bạn trẻ.
- Hệ thống có khả năng mở rộng thêm các tiện ích tương tác nhóm mới trong tương lai như: mini-game giải trí nội bộ, ví chia tiền tự động (Split Bill), tích hợp kho nhạc dùng chung trong phiên gọi nhóm hoặc trợ lý AI gợi ý địa điểm ăn uống, du lịch.
- Các quy tắc vận hành vi mô của Circle (giới hạn thành viên, chế độ xét duyệt thành viên, cấu hình bảng kế hoạch) được thiết kế linh hoạt, dễ dàng tùy biến hoặc thích ứng khi hệ sinh thái mở rộng mà không làm ảnh hưởng đến cấu trúc dữ liệu cốt lõi.

**Tính tiện dụng:**

- **Giao diện của phần mềm:**
  - Thiết kế theo phong cách tối giản, hiện đại và trẻ trung; các thao tác chạm, lướt và điều hướng được tối ưu hóa cho việc sử dụng bằng một tay trên thiết bị di động.
  - Các không gian tương tác cốt lõi gồm khay Moment, khung chat nhóm, album ảnh và thanh công cụ tiện ích (Lịch, Bảng tính, Vòng xoay) được bố trí khoa học, giúp người dùng dễ dàng truy cập chỉ sau 1–2 thao tác chạm.
  - Trực quan hóa dữ liệu sinh hoạt: hiển thị trạng thái hoạt động của thành viên, biểu đồ phần trăm bình chọn (Poll), thanh tiến độ hoàn thành công việc trên Planning Sheet và kết quả vòng xoay may mắn một cách sinh động, rõ ràng.
  - Các thông báo lỗi (vượt quá số lượng thành viên, mất kết nối mạng, tải tệp quá dung lượng), thông báo xác nhận hành động quan trọng (rời Circle, giải tán nhóm) được diễn đạt ngắn gọn, kèm hướng dẫn xử lý trực tiếp.
  - Các màn hình chức năng liên kết mượt mà với nhau; việc chuyển đổi giữa việc nhắn tin, xem Moment và kiểm tra bảng kế hoạch diễn ra liền mạch mà không bị gián đoạn trải nghiệm người dùng.

**Tính hiệu quả:**

- Cơ sở dữ liệu và hệ thống lưu trữ phân tán được tổ chức an toàn, hỗ trợ đánh chỉ mục (indexing) tối ưu để truy xuất tức thời lịch sử tin nhắn, album ảnh kỷ niệm và dữ liệu bảng kế hoạch của từng nhóm.
- Tốc độ phản hồi và xử lý của hệ thống đạt hiệu năng cao: thời gian tải luồng Moments và danh sách nhóm dưới 1.5 giây; độ trễ truyền nhận tin nhắn văn bản qua WebSocket dưới 200ms trong điều kiện mạng ổn định.
- Tối ưu hóa việc đồng bộ hóa dữ liệu thời gian thực (Real-time synchronization), xử lý triệt để xung đột dữ liệu (Conflict Resolution) khi nhiều thành viên cùng thao tác chỉnh sửa đồng thời trên Bảng kế hoạch cộng tác (Planning Sheet).
- Xử lý gửi mã xác thực OTP qua email, phát thông báo đẩy (Push Notifications) và kích hoạt tín hiệu cuộc gọi nhóm kịp thời, bảo đảm không làm lỡ các hoạt động sinh hoạt tức thời của Circle.

**Tính tương thích:**

- Ứng dụng di động hoạt động ổn định và mượt mà trên hai hệ điều hành phổ biến là iOS (từ phiên bản iOS 14.0 trở lên) và Android (từ phiên bản Android 9.0 trở lên).
- Giao diện đáp ứng (Responsive Layout) tương thích tốt với nhiều kích thước màn hình smartphone phổ biến hiện nay (từ màn hình tiêu chuẩn 5.5 inch đến các dòng máy màn hình lớn và màn hình có tai thỏ/nốt ruồi).
- Tối ưu hóa việc tiêu thụ năng lượng và băng thông mạng, đảm bảo ứng dụng hoạt động trơn tru trên cả mạng Wi-Fi và mạng dữ liệu di động (4G/5G) ngay cả khi chia sẻ vị trí trực tiếp (Live Location) hoặc gọi video nhóm.

</details>
