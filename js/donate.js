(function(global){
  'use strict';
  /* ═══════════════════════════════════════════════════════════════════════
     CVN SYSTEM — CẤU HÌNH DONATE
     • Đặt mode: 'on'  → Bật đầy đủ nút Donate (Đăng nhập, Ma trận, Thông báo, Quản trị)
     • Đặt mode: 'off' → Tắt hoàn toàn toàn bộ giao diện, modal, listener & thông báo Donate
     ═══════════════════════════════════════════════════════════════════════ */
  global.CVN_DONATE_CONFIG = {
    mode: 'on', // 'on' | 'off'
    qrImage: 'images/donate.png',
    title: 'Ủng hộ phát triển CVN System',
    description: 'Mỗi sự ủng hộ qua mã QR là nguồn động lực thực tế giúp nhà phát triển duy trì máy chủ và nâng cấp hệ thống. Trạng thái Đã donate chỉ bật sau khi Superadmin xác nhận đúng mã thiết bị của máy này.',
    qrCaption: 'Quét mã QR bên trên, sau đó điền tên & số tiền để gửi xác nhận về Superadmin.',
    presetAmounts: [20000, 50000, 100000, 200000, 500000]
  };
})(typeof window !== 'undefined' ? window : globalThis);
