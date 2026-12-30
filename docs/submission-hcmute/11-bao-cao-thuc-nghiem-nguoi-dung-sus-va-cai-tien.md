**BÁO CÁO THỰC NGHIỆM NGƯỜI DÙNG**

Nội dung trích từ Chương 8 và Phụ lục H của [báo cáo tiểu luận](../thesis/BaoCao-TLCN-CIRCLE.docx), cập nhật ngày 31/12/2026.

## Chương 8. Thực nghiệm với người dùng và cải tiến

### 8.1. Thiết kế thực nghiệm

Nhóm đặt ra hai câu hỏi khi đánh giá CIRCLE. Người dùng thuộc nhóm mục tiêu có thấy ứng dụng dễ sử dụng hay không? Những chức năng nào có ích với họ, và họ có muốn tiếp tục dùng CIRCLE cùng nhóm của mình hay không? Thang SUS trả lời câu hỏi thứ nhất, còn các câu hỏi mở trong phiếu trả lời câu hỏi thứ hai.

Có 12 người trả lời đủ phiếu ở cả hai vòng, gồm 10 sinh viên, một học sinh và một người đã đi làm. Trong đó, 4 người thuộc lĩnh vực công nghệ thông tin và 8 người thuộc ngành khác. Cả 12 người đều đang dùng ứng dụng trò chuyện cho ít nhất hai loại nhóm như gia đình, bạn bè, học tập hoặc công việc, phù hợp với đối tượng của đề tài. Mỗi người được gán một mã trong khoảng U01 đến U13 để ghép kết quả hai vòng, riêng mã U09 không có phiếu. Người tham gia sử dụng CIRCLE trong hai đợt, sau đó đánh giá cả hai đợt trong cùng một lần khảo sát. Trong báo cáo, vòng 1 và vòng 2 lần lượt là phần đánh giá cho đợt đầu và đợt sau.

#### Cách tính điểm

Ở mỗi vòng, một người trả lời 10 câu theo thang điểm từ 1 đến 5. Với câu lẻ, nhóm lấy điểm trả lời trừ 1. Với câu chẵn, nhóm lấy 5 trừ điểm trả lời. Tổng điểm sau khi quy đổi được nhân với 2,5 để nhận giá trị SUS từ 0 đến 100 [7]. Điểm chung là trung bình điểm của các phiếu đầy đủ. Khi diễn giải, nhóm tham khảo mức chấp nhận được trên 70 điểm của Bangor và cộng sự [6].

### 8.2. Kết quả vòng 1 và các cải tiến

Ở vòng 1, điểm SUS trung bình của 12 người là 75,83, cao hơn mục tiêu 75 điểm của KPI-02 nhưng chưa đến ngưỡng 80 điểm của TC2.7. Điểm từng người trải rộng từ 42,5 đến 100, cho thấy trải nghiệm chưa đồng đều. Người tham gia muốn dùng CIRCLE thường xuyên (câu 1, trung bình 4,42/5). Ba câu có điểm bất lợi nhất là câu 2 về độ phức tạp và câu 4 về nhu cầu được hỗ trợ kỹ thuật (cùng 2,42/5), tiếp theo là câu 10 về lượng kiến thức phải học trước (2,25/5). Như vậy, điểm cần cải thiện nằm ở giai đoạn làm quen.

Phần góp ý cho biết nguyên nhân cụ thể hơn. Cuộc gọi được nhắc đến nhiều nhất với 5 người, trong đó 3 người gặp giới hạn 6 người trong một cuộc gọi, một người không vào được cuộc gọi và một người không thu nhỏ được cửa sổ gọi. Các góp ý khác liên quan đến liên kết mời, số lần nhắc hẹn và giao diện cần tối giản hơn (Bảng H.5).

Trong quá trình hoàn thiện sản phẩm, nhóm đã điều chỉnh một số thao tác có thể ảnh hưởng đến trải nghiệm. Đối với thông báo, nhóm thống nhất cách hủy đăng ký khi đăng xuất. Đối với màn hình chia sẻ khoảnh khắc, nhóm loại bỏ thao tác xử lý trùng lúc đổi vị trí khung hình. Đối với kênh trò chuyện, nhóm đồng bộ màu thẻ cuộc gọi, tin thoại và tệp theo chủ đề Circle.

Sau khảo sát, nhóm xử lý các góp ý về cuộc gọi trong PR số 305, phát hành cùng phiên bản 1.2.0 ngày 30/12/2026. Mỗi cuộc gọi nhận được 12 người thay vì 6 người, và thành viên thu nhỏ được cuộc gọi trên cả Web lẫn ứng dụng di động. Nhóm cũng sửa lỗi các thành viên vào cùng lúc không kết nối được với nhau.

### 8.3. Kết quả đo lại và so sánh trước – sau

Về các bước khởi đầu, cả 12/12 người xác nhận tự đăng nhập, vào nhóm và gửi được tin đầu tiên mà không cần hướng dẫn. Tỷ lệ hoàn thành đạt 100%, vượt ngưỡng 90% của KPI-01 và NFR-03.

Cả 12 người đánh giá đợt sau bằng cùng bộ câu hỏi. Điểm SUS trung bình của vòng 2 đạt 90,00, tăng 14,17 điểm so với vòng 1, vượt mục tiêu của KPI-02 và ngưỡng 80 điểm của TC2.7. Có 10 người cho điểm cao hơn, hai người giữ nguyên và không ai cho điểm thấp hơn. Mức thay đổi lớn nhất nằm ở câu 4 về nhu cầu được hỗ trợ kỹ thuật, giảm từ 2,42 xuống 1,58. Kết quả hai vòng được so sánh ở Bảng 8.1.

**Bảng 8.1. So sánh kết quả trước và sau cải tiến**

| Chỉ số | Vòng 1 | Vòng 2 |
| --- | --- | --- |
| Số người có phiếu SUS hợp lệ | 12 | 12 |
| Điểm SUS trung bình | 75,83 | 90,00 |
| Độ lệch chuẩn của điểm SUS | 18,41 | 12,97 |
| Trung vị điểm SUS | 71,25 | 100,00 |
| Điểm SUS thấp nhất – cao nhất | 42,5 – 100 | 67,5 – 100 |
| Số người cho từ 80 điểm trở lên | 5/12 | 8/12 |

Ở phần câu hỏi mở, người tham gia nhắc đến các chức năng gắn với hoạt động của nhóm. U07 chọn lịch nhóm và bình chọn. U08 và U10 thích phần khoảnh khắc, U08 còn nhắc đến việc quản lý quyền riêng tư. U01 thấy “Điều muốn nói” giúp mọi người dễ chia sẻ, đồng thời đánh giá cao việc lọc ảnh theo ngày và tìm tệp. U02 cho biết nhóm không cần chuyển qua lại giữa nhiều công cụ. Nhận xét này phù hợp với vấn đề đã nêu ở Mục 1.2.

Khi được hỏi có muốn tiếp tục sử dụng CIRCLE cùng nhóm của mình hay không, 7/12 người trả lời có, gồm U01, U02, U06, U07, U08, U12 và U13. U05 và U11 nhận xét tích cực nhưng không nói rõ ý định, ba người còn lại không trả lời câu này. Lý do thường gặp là ứng dụng tiện lợi và phù hợp với nhu cầu của nhóm.

## Phụ lục H. Hồ sơ thực nghiệm người dùng

Kịch bản thực nghiệm gồm sáu tác vụ (Bảng H.1). Người quan sát ghi riêng thao tác cần hỗ trợ và kết quả do người tham gia tự thực hiện.

**Bảng H.1. Kịch bản thực nghiệm với người dùng**

| Mã | Yêu cầu giao cho người tham gia | Điều kiện ghi nhận hoàn thành |
| --- | --- | --- |
| T1 | Đăng ký và xác thực email ở vòng 1. Đăng nhập ở vòng 2. | Vào được màn hình làm việc. Ghi riêng hình thức truy cập của mỗi vòng. |
| T2 | Tạo nhóm học tập và mời một thành viên. | Lấy được liên kết hoặc mã mời, thiết bị thứ hai nhận đúng nhóm. |
| T3 | Gửi tin đầu tiên và đính kèm một ảnh trong kênh. | Người nhận đọc được tin và mở được ảnh. Ghi riêng thời điểm gửi tin đầu tiên. |
| T4 | Mời một thành viên tham gia cuộc gọi video, sau đó rời cuộc gọi. | Hai bên nghe, thấy nhau và cập nhật đúng khi một bên rời phiên. |
| T5 | Đăng khoảnh khắc cho một trong hai Circle đã tham gia. | Thành viên của nhóm được chọn xem được. Tài khoản chỉ thuộc nhóm còn lại không thấy ảnh. |
| T6 | Bình chọn thời gian, tạo lịch lặp và phản hồi buổi thứ hai. | Kết quả bình chọn đúng và phản hồi không ảnh hưởng buổi thứ nhất. |

#### Cách ghi nhận

Khi đo tác vụ, mỗi lượt thực hiện được ghi theo mã người, vòng đo, nền tảng, mã tác vụ, thời điểm bắt đầu và kết thúc, kết quả, bước cần hỗ trợ và ý kiến sau khi hoàn thành. Đối với T3 và T5, người quan sát kiểm tra trên thiết bị thứ hai. Đối với T4, hai thiết bị sử dụng tai nghe để tránh vọng âm.

Phiếu SUS được lưu theo cùng mã người và vòng đo. Chỉ ghép hai lần đo khi mã người trùng nhau. Phiếu thiếu câu trả lời được tách riêng để kiểm tra trước khi tổng hợp. Điểm SUS được tính theo Mục 8.1.

#### Phiếu đánh giá khả năng sử dụng CIRCLE

Mã người tham gia ........................    Vòng ...........    Ngày ........................

Sau khi hoàn thành các nhiệm vụ, người tham gia ghi một số từ 1 đến 5 cho mỗi phát biểu trong Bảng H.2. Các mức lần lượt là hoàn toàn không đồng ý, không đồng ý, trung lập, đồng ý và hoàn toàn đồng ý. Đây là bản tiếng Việt nhóm sử dụng cho CIRCLE dựa trên thang SUS [7].

**Bảng H.2. Phiếu ghi nhận mức độ đồng ý với mười phát biểu SUS**

| STT | Phát biểu | Mức chọn |
| --- | --- | --- |
| 1 | Tôi muốn sử dụng CIRCLE thường xuyên. |  |
| 2 | Tôi thấy CIRCLE phức tạp một cách không cần thiết. |  |
| 3 | Tôi thấy CIRCLE dễ sử dụng. |  |
| 4 | Tôi nghĩ mình cần người có chuyên môn kỹ thuật hỗ trợ để sử dụng CIRCLE. |  |
| 5 | Tôi thấy các chức năng của CIRCLE phối hợp tốt với nhau. |  |
| 6 | Tôi thấy CIRCLE có quá nhiều điểm thiếu nhất quán. |  |
| 7 | Tôi nghĩ hầu hết mọi người sẽ học cách sử dụng CIRCLE rất nhanh. |  |
| 8 | Tôi thấy việc sử dụng CIRCLE rất rườm rà. |  |
| 9 | Tôi cảm thấy rất tự tin khi sử dụng CIRCLE. |  |
| 10 | Tôi phải học nhiều thứ trước khi có thể bắt đầu sử dụng CIRCLE. |  |

Điều gây khó khăn nhất khi sử dụng CIRCLE

Thay đổi mà bạn mong muốn

Nhóm lưu riêng danh sách mã của 12 người tham gia và phiếu SUS theo vòng. Phiếu này dùng khi không trả lời trực tuyến. Mỗi người chỉ cung cấp một bộ câu trả lời trong một vòng.

#### Kết quả phiếu SUS

Sau khi quy đổi, 10 trong 12 người cho điểm vòng 2 cao hơn vòng 1 (Bảng H.3). Xét theo từng câu hỏi, cả 10 câu đều thay đổi theo chiều tốt hơn (Bảng H.4).

**Bảng H.3. Điểm SUS của từng người tham gia**

| Mã | Công việc chính | Lĩnh vực | Vòng 1 | Vòng 2 | Chênh lệch |
| --- | --- | --- | --- | --- | --- |
| U01 | Sinh viên | Công nghệ thông tin | 85,0 | 100,0 | +15,0 |
| U02 | Sinh viên | Ngành khác | 60,0 | 100,0 | +40,0 |
| U03 | Sinh viên | Ngành khác | 72,5 | 85,0 | +12,5 |
| U04 | Sinh viên | Công nghệ thông tin | 60,0 | 100,0 | +40,0 |
| U05 | Đang đi làm | Ngành khác | 92,5 | 100,0 | +7,5 |
| U06 | Sinh viên | Ngành khác | 67,5 | 67,5 | 0,0 |
| U07 | Sinh viên | Công nghệ thông tin | 42,5 | 77,5 | +35,0 |
| U08 | Sinh viên | Ngành khác | 65,0 | 77,5 | +12,5 |
| U10 | Học sinh | Ngành khác | 97,5 | 100,0 | +2,5 |
| U11 | Sinh viên | Ngành khác | 100,0 | 100,0 | 0,0 |
| U12 | Sinh viên | Công nghệ thông tin | 97,5 | 100,0 | +2,5 |
| U13 | Sinh viên | Ngành khác | 70,0 | 72,5 | +2,5 |
| Trung bình |  |  | 75,83 | 90,00 | +14,17 |

**Bảng H.4. Trung bình mức chọn theo từng câu hỏi SUS**

| Câu | Nội dung | Chiều tốt | Vòng 1 | Vòng 2 |
| --- | --- | --- | --- | --- |
| 1 | Muốn sử dụng thường xuyên | Cao | 4,42 | 4,83 |
| 2 | Phức tạp không cần thiết | Thấp | 2,42 | 1,83 |
| 3 | Dễ sử dụng | Cao | 4,33 | 4,67 |
| 4 | Cần người có chuyên môn hỗ trợ | Thấp | 2,42 | 1,58 |
| 5 | Các chức năng phối hợp tốt | Cao | 4,33 | 4,67 |
| 6 | Nhiều điểm thiếu nhất quán | Thấp | 2,00 | 1,25 |
| 7 | Hầu hết mọi người học rất nhanh | Cao | 4,08 | 4,58 |
| 8 | Sử dụng rườm rà | Thấp | 1,83 | 1,25 |
| 9 | Tự tin khi sử dụng | Cao | 4,08 | 4,67 |
| 10 | Phải học nhiều trước khi dùng | Thấp | 2,25 | 1,50 |

Các khó khăn và đề xuất ở vòng 1 được đối chiếu với mã nguồn hiện tại ở Bảng H.5.

**Bảng H.5. Góp ý ở vòng 1 và hiện trạng hệ thống**

| Góp ý ở vòng 1 | Người góp ý | Hiện trạng hệ thống |
| --- | --- | --- |
| Không gọi video được khi nhóm trên 6 người | U07, U08, U13 | Đã nâng lên 12 người từ phiên bản 1.2.0 trên Web. Ứng dụng di động chờ bản cài mới. |
| Không vào được cuộc gọi | U05 | PR số 305 đã sửa một lỗi có thể liên quan, xảy ra khi nhiều thành viên vào cùng lúc. |
| Không thu nhỏ được cuộc gọi | U12 | Đã có trên Web từ phiên bản 1.2.0, ứng dụng di động chờ bản cài mới. Ở vòng 2, U12 cho biết vấn đề đã được giải quyết. |
| Liên kết mời chưa dùng được khi chưa cài ứng dụng | U01 | Trang /join trên Web cho phép tham gia bằng mã mời. Ứng dụng di động vẫn phải cài trước. |
| Nhắc hẹn ít nhất 3 lần, riêng cho từng người | U02 | Lời nhắc chung được gửi trước giờ nhắc 15 phút, đúng giờ nhắc và khi bắt đầu. Chưa có phần nhắc riêng cho từng người. |
| Khó khăn khi dùng trên điện thoại | U06 | Góp ý không nêu thao tác cụ thể. |
| Giao diện nên tối giản hơn | U08 | Ghi nhận để xem xét ở lần cải tiến sau. |
