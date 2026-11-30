(function(global){
  'use strict';
  global.CVN_VERSION_CONFIG = {
    mode: 'on',
    version: '261130.2',
    changelog: [
      {
        version: '261130.2',
        date: '30/11/2026',
        title: 'V261130.2: biểu đồ tới kỳ mới nhất, Top 8/12 và giao diện dễ đọc hơn',
        highlights: [
          'Biểu đồ trượt dùng toàn bộ cửa sổ 30 kỳ, chạy từ quá khứ đến hiện tại và điểm cuối khớp đúng ngày mới nhất trong dữ liệu.',
          'Bảng Số hay ra sau của số đặc biệt Lotto và vị trí số Power có thêm cột chuyển tiếp sang số đặc biệt/số Power kỳ kế tiếp.',
          'Thống kê hiển thị Top 8 số hay ra sau/hay đi cùng cho từng số nguồn; tab Chọn số hiển thị Top 12.',
          'Hai nút Tạo bộ số và Xuất mẫu phủ đầy khung trên PC; đã kiểm tra bố cục mobile 390px và 320px không tràn ngang.',
          'Bảng thống kê có cỡ chữ, khoảng cách và độ tương phản tốt hơn; số đặc biệt dùng màu nhận diện riêng, nội dung Top số xuống dòng gọn gàng.',
          'Sửa gap và số kỳ lặp liên tiếp theo kỳ mới nhất, giữ đúng cửa sổ thống kê đã lưu và dự phòng giới hạn top tự động để bộ 36 dòng không bị kẹt ở dòng cuối.',
          'Viết lại Readme.html và Readme_Full.html ngắn gọn, trực quan, bỏ nội dung lịch sử và kỹ thuật dư thừa; đồng bộ phiên bản và cache PWA.'
        ]
      },
      {
        version: '261130.1',
        date: '30/11/2026',
        title: 'V261130.1: sửa thống kê, số đặc biệt và kiểm chứng preset',
        highlights: [
          'Rải chục nay chọn 4 số ngẫu nhiên không trùng trong mỗi hàng chục; khung chọn kỳ gọn hơn, không tràn viền và hai nút Tạo bộ số/Xuất mẫu vừa khung trên desktop lẫn mobile.',
          'Gap hiện tại dùng toàn bộ lịch sử và khớp hàng KỲ VẮNG của ma trận; số trùng kỳ trước hiển thị rõ Có/Không cùng số kỳ lặp liên tiếp, không còn báo lập 0.',
          'Lotto có bảng chi tiết số đặc biệt song song với số chính và thêm thiết lập giới hạn lặp, ưu tiên số chưa dùng, nhận số đặc biệt kỳ trước.',
          'Backtest bổ sung toàn bộ preset đã lưu thành chiến lược riêng; mỗi cấu hình dùng đúng ngân sách Best-of-N, attempts, retry và 2-opt của mình.',
          'Số hay ra sau và hay đi cùng hiển thị Top 6 cho từng số nguồn, theo thứ tự số tự nhiên; có bảng tương ứng cho số đặc biệt Lotto và vị trí số Power.',
          'Biểu đồ trượt chạy từ quá khứ bên trái đến hiện tại bên phải; bảng thống kê theo cửa sổ 10/30/50/100/200/350 kỳ, mặc định 30.',
          'Đã kiểm tra 350 kỳ thật của cả ba đào: mỗi đào tạo đủ 6/6 hàng, không hàng lỗi, không thiếu hàng và không dùng fallback; đồng bộ tài liệu, phiên bản và cache PWA.'
        ]
      },
      {
        version: '261129.4',
        date: '30/11/2026',
        title: 'V261129.4: hoàn thiện các trường hợp biên và kiểm chứng',
        highlights: [
          'Chọn đúng số lượng số trên một dãy được nạp nhất quán thành khóa; chọn nhiều hơn là Dàn nguồn. Lệnh Bỏ dàn xóa cả dàn đã chọn và các khóa do thao tác nạp trước đó.',
          'Tạo mới một dãy không còn tính chính dãy bị thay vào trùng, phủ, chặn dồn top hay độ đa dạng; dãy cũ vẫn bị chặn để bản thay thế là một dãy khác.',
          'Tắt nhóm Quy tắc Nhận/Loại cũng tắt hiệu lực Mở rộng dữ liệu. Backtest tôn trọng tùy chọn 2-opt Tắt và báo đúng ngân sách thực thi.',
          'Chữ ký cấu hình chỉ thay đổi theo thiết lập đang hoạt tác; Ngẫu nhiên hoàn toàn không bị làm mất dãy đã tạo vì cài đặt, khóa, dàn chọn hay lịch sử bị bỏ qua.',
          'QĐ30K nhập dấu – để bỏ rõ ràng giới hạn đang cài; để trống vẫn dùng mục tiêu của nhóm Ràng buộc. Đã kiểm tra thứ tự các kỳ cùng ngày có giờ quay.',
          'Hoàn tất hồi quy 46 ca bộ sinh, 39 ca giao diện, 20 ca trường hợp biên, kiểm chứng tắt 2-opt và kiểm thử sinh tiếp sau khi dừng với giới hạn lặp số ĐB.'
        ]
      },
      {
        version: '261129.3',
        date: '30/11/2026',
        title: 'V261129.3: sửa logic khoá, giữ cứng dàn nguồn và hoàn thiện kiểm chứng',
        highlights: [
          'Sửa lỗi khoá một số, một hàng chục hoặc một vị trí 5K khiến các dãy còn lại bị báo thắt chặt. Số khoá được miễn Chặn dồn top; nhánh dự phòng chỉ nhận dãy chưa trùng.',
          'Dàn nguồn chính và dàn số ĐB đã chọn là ranh giới cứng ở mọi tầng kết quả. Khoá ngoài dàn được báo lỗi rõ ràng; hết số hợp lệ trong dàn sẽ trả dãy lỗi thay vì mở rộng nguồn.',
          'Ba công tắc nhóm khi Tắt đã bỏ qua đúng toàn bộ thông số thuộc nhóm, nhưng vẫn giữ khóa tay. Tắt nhóm Cấu trúc dùng bộ sinh ngẫu nhiên đơn giản, không Best-of-N, 2-opt, seed cố định, chặn dồn top hay giới hạn lặp số ĐB.',
          'Backtest walk-forward algo4/algo5 chỉ dùng dữ liệu trước kỳ, cùng seed và ngân sách tìm kiếm; tách fallback cứng khỏi dãy none và chỉ ghép cặp các kỳ đủ dãy của cả hai chiến lược.',
          'Chọn số hiển thị đủ bóng theo thứ tự tự nhiên, không sắp xếp EB; Thống kê có top 20 số ra sau/cặp đi cùng và hai biểu đồ SVG tần suất trượt 30K ở cuối, gồm SĐB Lotto 01–12.',
          'Giữ nguyên dữ liệu kỳ quay, khoá, dàn đã chọn, preset, nhật ký, ngân sách và thiết lập hợp lệ; đồng bộ tài liệu, phiên bản và bộ nhớ đệm PWA.'
        ]
      },
      {
        version: '261129.2',
        date: '29/11/2026',
        title: 'V261129.2: bỏ thuật toán lọc, bộ sinh có 3 công tắc nhóm, hai chế độ ngẫu nhiên',
        highlights: [
          'Bỏ toàn bộ thuật toán bộ lọc/chấm điểm EB và 4 hồ sơ. Ô Thuật toán chỉ còn hai lựa chọn: “Ngẫu nhiên theo Bộ sinh” (áp thông số bộ sinh + khoá) và “Ngẫu nhiên hoàn toàn” (bỏ qua mọi cài đặt và khoá).',
          'Cài đặt bộ sinh có ba công tắc nhóm, mặc định BẬT: 1) Ràng buộc theo 3 loại xổ số, 2) Tỷ lệ cấu trúc & Thông số bộ sinh vé, 3) Quy tắc Nhận / Loại. Tắt công tắc = bộ sinh bỏ qua toàn bộ nhóm đó.',
          'Tab Chọn số chỉ hiển thị đủ bóng số để chọn nạp vào bộ sinh, kèm thống kê mô tả: gap, tần suất, biên 5K, liền kề/lặp kỳ trước, bóng kỳ kế tiếp, số ra cùng, bóng đặc biệt. Bộ chọn “kỳ” chỉ còn 10/30/50/100/200/350, mặc định 30.',
          'Thống kê bổ sung “Số hay ra sau” (cặp chuyển tiếp kỳ trước → kỳ sau), “Hay đi cùng”, gộp biểu đồ SVG tần suất trượt 30K vào cuối tab Thống kê, gồm biểu đồ SĐB Lotto 01–12.',
          'Mẫu quy đổi có ô giới hạn riêng, mặc định 20; đặt 0 = lấy top 20 theo tần suất 30 kỳ. Bỏ tab Xu hướng và phần so sánh; bỏ nút Chia vé hồ sơ — chọn kỳ và bấm tạo vé cho từng loại.',
          'Giữ nguyên dữ liệu kỳ quay, preset, nhật ký, ngân sách và thiết lập hợp lệ; thuật toán lọc cũ đã lưu tự chuyển về Ngẫu nhiên theo Bộ sinh, đồng bộ giao diện, tài liệu, phiên bản và bộ nhớ đệm PWA.'
        ]
      },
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
