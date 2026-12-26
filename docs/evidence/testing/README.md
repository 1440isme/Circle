# Minh chứng kiểm thử

| Tầng | Kết quả | Nguồn đối chiếu |
| --- | --- | --- |
| Đơn vị và tích hợp (Jest, máy chủ) | 599/599 ca đạt trên CI của PR 295 | [Lượt chạy 51010767438](https://github.com/1440isme/Circle/actions/runs/51010767438) |
| Độ phủ dòng của máy chủ | 84,40% trên PR 295 | Tệp độ phủ của cùng lượt chạy |
| Nghiệm thu qua API | 65/65 tình huống đạt trên CI của PR 298 | [Lượt chạy 51938827577](https://github.com/1440isme/Circle/actions/runs/51938827577), chi tiết tại [acceptance-results.csv](acceptance-results.csv) |
| Đầu cuối (Playwright) | 34/34 lượt đạt trên CI của PR 298 | Chặng 3b của cùng lượt chạy, chi tiết tại [playwright-results.csv](playwright-results.csv) |

Hai tệp chi tiết ghi lại đợt chạy cục bộ ngày 26/12/2026 với cùng kịch bản. PR 298 chưa được hợp nhất. Danh sách tình huống, độ phủ từng phân hệ và lỗi đang theo dõi nằm tại [Mục 09 của hồ sơ nộp](../../submission-hcmute/09-ke-hoach-kiem-thu-bo-test-case-do-phu-va-defect-backlog.md).
