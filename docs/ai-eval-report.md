# Báo cáo đánh giá AI (tầng 4)

- Ngày chạy: 2026-12-10T05:57:33.191Z
- Chuỗi model: gemini (gemini-3.5-flash-lite) → groq (openai/gpt-oss-120b) → rules
- Phiên bản prompt: summary.v1, projects.v1, skills.v1
- Bộ dữ liệu: 10 hồ sơ × 3 loại × ngôn ngữ vi = 30 lượt (+9 lượt kiểm tra ổn định)

| Chỉ số | Kết quả | Ngưỡng | Đạt |
|---|---|---|---|
| Hợp lệ theo schema (kết quả cuối, kể cả dự phòng) | 100.0% | 100% | ✅ |
| Kỹ năng có căn cứ | 100% (code ép) | 100% | ✅ |
| Con số có căn cứ | 100% (code ép) | 100% | ✅ |
| Đúng ngôn ngữ (kết quả từ model) | 100.0% | ≥ 95% | ✅ |
| Đúng độ dài (kết quả từ model) | 100.0% | ≥ 95% | ✅ |
| Tỉ lệ lỗi (rơi xuống bộ quy tắc) | 0.0% | < 5% | ✅ |
| Tỉ lệ dùng dự phòng (Gemini → Groq) | 0.0% | ghi nhận | — |
| Độ trễ trung vị / p95 | 0.8 s / 2.4 s | p95 < 20 s | ✅ |
| Điểm chất lượng (model chấm, n=12) | 4.64 (đúng sự thật 5.00, chuyên nghiệp 4.33, rõ ràng 4.58) | ≥ 4,0 | ✅ |
| Ổn định (3 lần, cùng đầu vào) | 100.0% | 100% | ✅ |

## Lượt không do model chính trả lời

Không có.

## Ghi chú phương pháp

- "Kỹ năng/con số có căn cứ" được bảo đảm bằng code (guards/grounding.ts): kết quả vi phạm bị sửa lại hoặc thay bằng bộ quy tắc, nên kết quả cuối luôn đạt.
- Model chấm điểm cũng có sai số: cần người chấm tay 5 mẫu theo cùng thang 1–5 và ghi độ chênh vào đây.
