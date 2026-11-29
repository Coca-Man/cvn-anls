(function(global){
  'use strict';
  global.CVN_VERSION_CONFIG = {
    mode: 'on',
    version: '261129.1',
    changelog: [
      {
        version: '261129.1',
        date: '29/11/2026',
        title: 'Khởi đầu V261129.1: ngẫu nhiên có kiểm soát, phủ bốn tầng và preset thống nhất',
        highlights: [
          'Web→data chỉ còn một bộ chọn ngày gốc trên mỗi hàng; ngày không tồn tại trong lịch bị loại khỏi cả bảng nhập và tệp có cấu trúc.',
          'Bộ sinh vé có công tắc Ngẫu nhiên thuần, mặc định tắt. Bắt lấy mẫu đồng đều toàn lồng và bỏ qua thông số bộ sinh; tắt thì sinh ngẫu nhiên thỏa thông số. Cả hai chế độ đều giữ các khoá số, hàng chục, vị trí, QĐ 30K và Tổng 5K.',
          'Số chính và SĐB Lotto có bốn tầng Top · Gần top · Gần cuối top · Cuối top theo tỷ lệ phần trăm; tỷ lệ quyết định thành viên dàn phủ thực tế, không chỉ là trọng số lấy mẫu.',
          'Bốn preset chuẩn, gồm Hoà trộn, đều mang đủ cấu hình bốn tầng; preset cá nhân lưu thống nhất Cài đặt chung, Số chính và SĐB trong cùng một hồ sơ.',
          'Nút Lưu preset nằm giữa Nạp và Xoá; thay đổi số đang gõ dở được áp dụng trước khi chuyển tab, lưu, nạp, nhập hoặc khôi phục. Preset vừa lưu đồng bộ ngay bộ chọn thuật toán, bộ lọc và tab.',
          'Đối kháng preset dùng cấu hình chuẩn và ngân sách chung; SĐB được tính lại cho từng dãy, QĐ 30K Power dùng đúng sáu số chính và áp dụng preset đồng bộ cả cấu hình hiển thị lẫn cấu hình dự đoán.',
          'Lịch sử phiên bản được đặt lại từ V261129.1. Trạng thái cũ V261129.7 được chuyển sang V261129.1 mà không tạo thông báo nâng cấp giả, không buộc đăng nhập lại và không xóa dữ liệu cá nhân.',
          'Giữ nguyên dữ liệu, preset, nhật ký, bookmark, ngân sách, tab và thiết lập hợp lệ; đồng bộ giao diện, tài liệu, mã nguồn, phiên bản và bộ nhớ đệm PWA.'
        ]
      }
    ]
  };
})(typeof window!=='undefined'?window:globalThis);
