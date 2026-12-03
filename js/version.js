(function(global){
  'use strict';
  /* ═══════════════════════════════════════════════════════════════════════
     CVN SYSTEM — QUẢN LÝ PHIÊN BẢN & NHẬT KÝ THAY ĐỔI (BẮT ĐẦU LẠI TỪ V0001)
     • Đặt mode: 'on'  → Bật hiển thị phiên bản, nhật ký thay đổi & tự kiểm tra cập nhật
     • Đặt mode: 'off' → Tắt hoàn toàn nút phiên bản, changelog, thông báo & kiểm tra cập nhật
     ═══════════════════════════════════════════════════════════════════════ */
  global.CVN_VERSION_CONFIG = {
    mode: 'on', // 'on' | 'off'
    version: '0001',
    changelog: [
      {
        version: '0001',
        date: '03/12/2026',
        title: 'V0001: khởi tạo lại hệ thống — tối ưu bảo mật, thuật toán, khung đăng nhập & công tắc mô-đun',
        highlights: [
          'Đặt lại mốc phiên bản sạch từ V0001 (03/12/2026), loại bỏ toàn bộ lịch sử phiên bản cũ nhưng vẫn giữ nguyên 100% dữ liệu cá nhân (Sổ lưu, Ngân sách, Trọng số, Preset, Cài đặt giao diện).',
          'Gia cố bảo mật & phân quyền Firebase Rules: bổ sung cơ chế khóa khi thử sai mật khẩu, kiểm soát vai trò phía máy chủ, thu hẹp CSP và chuẩn hóa thoát ký tự chống XSS.',
          'Nâng cấp thuật toán xử lý dữ liệu: thống kê mô tả một lượt O(T), tối ưu ma trận & bộ lọc tổ hợp bằng bitmask số nguyên, đồng bộ walk-forward backtest.',
          'Tối ưu khung đăng nhập (#loginOverlay / #lockOverlay): bố cục gọn rõ, tự cuộn an toàn khi bàn phím di động mở, cải thiện tương phản & phím tắt truy cập.',
          'Hỗ trợ bật/tắt độc lập Donate và Phiên bản ngay khi chuyển mode: "off" trong js/donate.js và js/version.js — tự động ẩn toàn bộ nút, hộp thoại, thông báo và listener liên quan.'
        ]
      }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
