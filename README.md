# CVN System (Bản triển khai GitHub Pages)

Thư mục này chứa toàn bộ mã nguồn tĩnh **sẵn sàng upload thẳng lên GitHub** và chạy ngay trên **GitHub Pages** (hoặc bất kỳ hosting tĩnh nào).

## Cách triển khai nhanh lên GitHub Pages
1. Tạo repository mới (hoặc dùng repo hiện có) trên GitHub.
2. Upload toàn bộ nội dung **bên trong** thư mục `GITHUB/` lên nhánh `main` (để `index.html` nằm ở thư mục gốc của repo).
3. Vào **Settings → Pages → Build and deployment**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` / `/ (root)` → bấm **Save**.
4. Chờ 1–2 phút và mở link GitHub Pages được cấp.

> Lưu ý: Để chỉnh sửa mã nguồn, kiểm tra lỗi, cập nhật mã MD5 trong `sw.js` và đồng bộ/đẩy tự động, hãy thao tác trong thư mục `RAW/` (xem file `RAW/HUONG_DAN_RAW.md`).
