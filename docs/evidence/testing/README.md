# Minh chứng kiểm thử

| Tầng | Kết quả | Nguồn đối chiếu |
| --- | --- | --- |
| Đơn vị và tích hợp (Jest, máy chủ) | 602/602 ca đạt trên CI của `develop` | [Lượt chạy 51949456254](https://github.com/1440isme/Circle/actions/runs/51949456254) |
| Độ phủ dòng của máy chủ | 84,43% trên `develop` | Tệp độ phủ của cùng lượt chạy |
| Nghiệm thu qua API | 65/65 tình huống đạt trên CI của `develop` | Chặng 3b của cùng lượt chạy, chi tiết tại [acceptance-results.csv](acceptance-results.csv) |
| Đầu cuối (Playwright) | 34/34 lượt đạt trên CI của `develop` | Chặng 3b của cùng lượt chạy, chi tiết tại [playwright-results.csv](playwright-results.csv) |

Hai tệp chi tiết ghi lại đợt chạy cục bộ ngày 26/12/2026 với cùng kịch bản. PR 298 đã hợp nhất vào `develop`. Danh sách tình huống, độ phủ từng phân hệ và lỗi đang theo dõi nằm tại [Mục 09 của hồ sơ nộp](../../submission-hcmute/09-ke-hoach-kiem-thu-bo-test-case-do-phu-va-defect-backlog.md).
