---
name: prd-to-tasks
description: Biến yêu cầu trong PRD/SRS của DevHub (mã FR, UC, BR) thành các story nhỏ có tiêu chí nghiệm thu, lưu vào devhub/tasks để ralph thực hiện. Dùng khi người dùng muốn lập kế hoạch, tách task, bắt đầu một module mới, hoặc hỏi "làm gì tiếp theo".
---

# PRD to Tasks

Mục tiêu: mỗi story đủ nhỏ để hoàn thành trong **một lượt làm việc**, kiểm chứng được, và luôn truy vết ngược được về yêu cầu gốc (FR/UC/BR).

## Quy trình

1. **Chọn phạm vi.** Hỏi hoặc xác định module/phase cần làm. Xem thứ tự gợi ý ở `references/fr-index.md` (cột Phase). Không tách cả hệ thống một lần.
2. **Lấy danh sách FR** của module trong `references/fr-index.md`. Cần chi tiết Input-Process-Output thì mở `.agents/skills/devhub-domain-rules/references/` hoặc tài liệu SRS.
3. **Tách thành story** theo quy tắc bên dưới, viết theo `references/story-template.md`.
4. **Gắn mã truy vết** cho từng story (FR, UC, BR nếu có), đối chiếu `references/traceability-matrix.md` để không sót.
5. **Sắp thứ tự** theo phụ thuộc (cột "Phụ thuộc" trong fr-index): dữ liệu và xác thực trước, tính năng dùng chúng sau.
6. **Lưu vào `devhub/tasks/`**, rồi báo lại cho người dùng: số story, thứ tự, các giả định (*) cần xác nhận.

## Quy tắc tách story

- Một story = một thay đổi có thể kiểm chứng được (một endpoint, một màn hình, một luật nghiệp vụ). Nếu mô tả cần chữ "và" nối hai việc khác nhau, hãy tách ra.
- **Một FR thường tách thành 2-4 story**, ví dụ: (a) model + migration, (b) API, (c) giao diện, (d) test. Với FR đơn giản có thể gộp thành một story.
- Tiêu chí nghiệm thu lấy từ **Input -> Process -> Output** của FR, thêm các con số cụ thể của SRS (vd: "token hết hạn sau 24 giờ", "khóa 15 phút sau 5 lần sai").
- Luôn có ít nhất một tiêu chí cho **luồng ngoại lệ** (lấy từ UC nếu có).
- Story nào chạm vào tiền, quyền truy cập hoặc dữ liệu cá nhân phải có tiêu chí bảo mật tương ứng (xem `devhub-domain-rules`).
- Chỉ ghi nhận việc có trong SRS. Việc bổ sung ngoài SRS phải ghi rõ "Ngoài SRS" để người dùng quyết định.

## Điều cấm

- Không tạo story không gắn với FR/UC nào (trừ story hạ tầng, ghi rõ "Hạ tầng").
- Không tự chốt các mục có dấu (*) trong SRS. Ghi chúng vào mục "Giả định cần xác nhận" của story.
- Không đoán tech stack. Nếu story phụ thuộc stack mà `devhub-conventions` chưa có, ghi "Chờ chốt stack".
- Không đánh dấu story là hoàn thành. Việc đó thuộc về bước thực hiện và kiểm tra.

## Quy ước đặt mã story

`US-<MODULE>-<số FR>-<chữ cái>`, ví dụ `US-AUTH-03-a`, `US-PUB-01-b`. Story hạ tầng: `US-INFRA-01`.

## Khi kết thúc

Trả lời ngắn gọn: đã tạo bao nhiêu story, file nằm ở đâu, FR nào đã phủ, FR nào chưa, và những câu hỏi mở cần người dùng quyết định.