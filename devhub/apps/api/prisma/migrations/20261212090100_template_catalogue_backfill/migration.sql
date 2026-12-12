-- FR-TPL-02: fill the new catalogue columns for templates that already existed.
-- Only rows still holding the column defaults are touched, so admin edits are never overwritten.
UPDATE "templates" AS t
SET "tagline" = v.tagline, "categories" = v.categories, "sort_order" = v.sort_order
FROM (VALUES
  ('dev-dark', 'Bố cục rõ ràng, tối ưu cho cả Portfolio và CV.', ARRAY['Chuyên nghiệp', 'Hiện đại', 'Developer']::TEXT[], 0),
  ('terminal', 'Dành cho người yêu dòng lệnh.', ARRAY['Developer', 'Sáng tạo']::TEXT[], 1),
  ('swiss', 'Tối giản, chữ đen trên nền trắng, dễ đọc khi in.', ARRAY['Tối giản', 'Chuyên nghiệp']::TEXT[], 2),
  ('bento', 'Các khối thông tin dạng lưới, nổi bật dự án.', ARRAY['Hiện đại', 'Sáng tạo']::TEXT[], 3)
) AS v(key, tagline, categories, sort_order)
WHERE t."key" = v.key AND t."tagline" = '' AND cardinality(t."categories") = 0;
