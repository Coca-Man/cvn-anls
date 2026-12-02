(function(global){
  'use strict';
  global.CVN_VERSION_CONFIG = {
    mode: 'on',
    version: '261130.13',
    changelog: [
      {
        version: '261130.13',
        date: '02/12/2026',
        title: 'V261130.13: gọn thanh tóm tắt bộ số — bỏ ô xác suất “1 dãy ≈ 1/…”',
        highlights: [
          'Bỏ ô “1 dãy ≈ 1/…” khỏi thanh tóm tắt ngay dưới bộ số ở cả Lotto 5/35, Mega 6/45 và Power 6/55 để tiết kiệm chỗ hiển thị.',
          'Thanh tóm tắt vẫn giữ Dãy, Phủ toàn dải, Lẻ/Chẵn, TB Tổng và Cân bằng; bố cục tự co giãn, không tràn ngang trên mobile.',
          'Bảng xác suất đầy đủ vẫn xem được ở phần thống kê/xác suất lý thuyết; không thay đổi dữ liệu, khoá, preset hay bộ sinh.',
          'Thống kê chỉ mô tả lịch sử, không dự đoán kết quả; đồng bộ hai tài liệu, phiên bản và cache PWA v25.'
        ]
      },
      {
        version: '261130.12',
        date: '02/12/2026',
        title: 'V261130.12: rút đều trước — hàng chục chỉ ràng buộc sau khi qua bộ sinh vé',
        highlights: [
          'Lớp ngẫu nhiên nay rút thô đều từ lồng/dàn nguồn: mỗi số xác suất như nhau nên mọi hàng chục đều có khả năng như nhau, không dựng khung hàng chục trước.',
          'Cài đặt bộ sinh (Hàng chục, mẫu quy đổi, biên, tổng, chẵn/lẻ, đuôi, trùng dãy) chỉ kiểm tra sau khi rút; chỉ khi cấu hình hẹp mới dựng khung để đủ vé.',
          'Sửa lệch khi chọn mẫu quy đổi: chọn theo trọng số bằng số dãy thực tế mỗi mẫu đại diện (tích tổ hợp từng hàng chục) thay vì đều theo mẫu, nên kết quả đều trên các dãy hợp lệ.',
          'Kiểm chứng: Hàng chục nghiêm ngặt [1,1,1,1,2,0] đúng 500/500; hai mẫu quy đổi ra đúng tỷ lệ tính toán (85,3%); 36 vé khoảng 73 ms.',
          'Dãy mặc định 6/45 vẫn có số 0X ở mức ngẫu nhiên đều (~75,8%, lý thuyết ~76%); 5/35 khoảng 80,7%, 6/55 khoảng 70,2% — số càng nhiều hàng chục thì càng dễ có 0X, đây là phân phối đều chứ không phải ép.',
          'Thống kê chỉ mô tả lịch sử, không dự đoán kết quả; dữ liệu kỳ quay, preset, khoá, dàn chọn và lựa chọn đã lưu giữ nguyên; đồng bộ hai tài liệu, phiên bản và cache PWA v24.'
        ]
      },
      {
        version: '261130.11',
        date: '02/12/2026',
        title: 'V261130.11: sửa thiên lệch bộ sinh — ngẫu nhiên đều, hết dồn về hàng 0X',
        highlights: [
          'Chế độ “Ngẫu nhiên theo bộ sinh” nay chọn đều ngẫu nhiên trong các dãy đã thoả khoá/hàng chục/quy đổi/biên, thay vì luôn lấy dãy “cân bằng” điểm cao nhất.',
          'Khắc phục thiên lệch dồn số về hàng 0X: trước đây ưu tiên trải hàng chục khiến ~95% dãy 6/45 chứa số 01–09; nay còn ~77%, đúng như ngẫu nhiên đều (6/55: ~87% → ~68%).',
          'Bỏ việc chấm điểm “cân bằng/đa dạng” chi phối khâu chọn dãy nên kết quả không còn đi theo một hướng cố định; các dãy độc lập hơn, bấm Tạo lại ra bộ khác.',
          'Vẫn giữ nguyên ràng buộc: khoá số, hàng chục, mẫu quy đổi, biên 5K, trùng tối đa giữa các dãy và chặn dãy trùng; chỉ bỏ phần xếp hạng mềm khi chọn.',
          'Kiểm chứng 3.000 lần sinh 6/45: 100% dãy hợp lệ, phân bố số nhỏ nhất khớp ngẫu nhiên đều; dữ liệu kỳ quay, preset, khoá, dàn chọn và lựa chọn đã lưu giữ nguyên.',
          'Thống kê chỉ mô tả lịch sử, không dự đoán kết quả; đồng bộ hai tài liệu, phiên bản và cache PWA v23.'
        ]
      },
      {
        version: '261130.10',
        date: '01/12/2026',
        title: 'V261130.10: chọn Top 10–30 cho khối số gộp sau kỳ mới nhất',
        highlights: [
          'Khối “số gộp hay ra sau các số kỳ mới nhất” ở tab Chọn số có thêm ô chọn Top hiển thị 10/15/20/25/30 (mặc định 15), xếp theo tần suất ra ngay kỳ kế tiếp.',
          'Đổi Top vẽ lại danh sách ngay, giữ nguyên kỳ mới nhất, số kỳ đối chiếu và tổng kỳ dữ liệu; lựa chọn được lưu cùng tùy chọn giao diện và khôi phục khi mở lại.',
          'Tiêu đề và chú giải cập nhật theo Top đang chọn; tooltip mô tả rõ có thể chọn N trong 10–30.',
          'Giao diện gọn: ô chọn nhỏ nằm cùng hàng tiêu đề, tự xuống dòng trên mobile, không tràn ngang; màu chữ đạt tương phản ở nền sáng và tối.',
          'Thống kê chỉ mô tả lịch sử, không dự đoán kết quả kỳ tới; dữ liệu kỳ quay, khoá, dàn chọn, preset và lựa chọn đã lưu giữ nguyên.',
          'Đồng bộ hai tài liệu, phiên bản và cache PWA v22 trong cùng một bản phát hành.'
        ]
      },
      {
        version: '261130.9',
        date: '01/12/2026',
        title: 'V261130.9: nút xoá riêng các phiên đang lọc trong Nhật ký truy cập',
        highlights: [
          'Nhật ký truy cập có thêm nút “🧹 Xóa lọc”: chỉ xoá đúng những phiên đang khớp bộ lọc hiện tại (loại thao tác và từ khoá tìm kiếm), không đụng tới các phiên khác.',
          'Chỉ Superadmin thấy nút này, khớp quyền xoá dữ liệu; luôn hỏi xác nhận kèm số lượng trước khi xoá và thao tác không thể hoàn tác.',
          'Tự bảo vệ phiên đang đăng nhập: nếu phiên hiện tại khớp bộ lọc, phiên đó được giữ lại để không mất nhật ký trực tiếp.',
          'Bắt buộc chọn bộ lọc hoặc nhập từ khoá trước khi xoá một phần; muốn xoá sạch vẫn dùng nút “🗑️ Xóa hết”.',
          'Mỗi lần xoá theo lọc được ghi vào Nhật ký quản trị (hành động log_deleted kèm bộ lọc và số dòng) để truy vết.',
          'Giữ nguyên dữ liệu kỳ quay, khoá, dàn chọn, preset, các nhật ký còn lại và lựa chọn đã lưu; đồng bộ tài liệu, phiên bản và cache PWA v21.'
        ]
      },
      {
        version: '261130.8',
        date: '01/12/2026',
        title: 'V261130.8: bộ lọc Nhật ký truy cập theo sao chép vé và thao tác',
        highlights: [
          'Nhật ký truy cập có thanh lọc: chọn loại thao tác trong phiên (Có sao chép vé, Có lưu sổ, Có kết quả, Chưa tạo vé) và ô tìm kiếm theo tên, vai trò, mốc thời gian hoặc nội dung.',
          'Mỗi phiên hiển thị nhãn nhanh: 🎟️ số lần sao chép vé, 📋 có lưu sổ, 🎯 có kết quả, giúp nhận diện phiên chỉ trong một cái nhìn.',
          'Bộ lọc áp dụng cho cả Nhật ký truy cập của quản trị lẫn Lịch sử tra cứu của thành viên; dòng tổng hiển thị số phiên khớp trên tổng số.',
          'Xuất CSV đúng theo bộ lọc đang xem và thêm cột “Số lần sao chép vé” để đối chiếu nhanh.',
          'Bố cục gọn trên mobile: bộ lọc và ô tìm kiếm tự xuống dòng; màu nhãn đạt tương phản trên cả nền sáng và tối.',
          'Giữ nguyên dữ liệu kỳ quay, khoá, dàn chọn, preset, nhật ký và lựa chọn đã lưu; đồng bộ tài liệu, phiên bản và cache PWA v20.'
        ]
      },
      {
        version: '261130.7',
        date: '01/12/2026',
        title: 'V261130.7: nới trùng giữa dãy và giữ dãy cũ khi tạo thêm',
        highlights: [
          'Trùng tối đa giữa dãy mặc định nâng lên 4: các dãy gần giống nhau (khác 1–2 số) được tạo bình thường thay vì bị loại; đặt 0 để bỏ hoàn toàn giới hạn.',
          'Khi phải nới, bộ sinh tăng dần ngưỡng trùng tới sát cỡ dãy (size−1) thay vì chỉ 2 bước, nên dãy trùng 3–5 số vẫn ra được trước khi rơi xuống fallback.',
          'Sửa lỗi tầng nới trùng bị bỏ qua khi khoá số vượt ngưỡng: với 5 khoá chung và ngưỡng trùng 3, từ dãy thứ hai bộ sinh trả đúng tầng nới trùng thay vì rơi xuống dãy ngẫu nhiên dự phòng.',
          'Tăng Số bộ hoặc Số dãy chỉ nối thêm hàng mới, giữ nguyên các dãy đã tạo; chỉ đổi ràng buộc, khoá, dàn nguồn hay preset mới sinh lại toàn bộ.',
          'Kiểm tra 350 kỳ thật của cả ba đài: 36/36 dãy best-of-N, không dãy lỗi, 30–62 ms; Mega có cặp dãy trùng 4/6 số với ngưỡng mặc định 4.',
          'Dàn hẹp 8 số với ngưỡng trùng 2: bộ sinh tự nới lên 3 và trả đủ 6 dãy hợp lệ, không còn rơi vào dãy ngẫu nhiên dự phòng.',
          'Thống kê chỉ mô tả lịch sử, không dự đoán kết quả kỳ tới; dữ liệu kỳ quay, khóa, dàn chọn, preset và lựa chọn đã lưu giữ nguyên.',
          'Đồng bộ hai tài liệu, phiên bản và cache PWA v19 trong cùng một bản phát hành.'
        ]
      },
      {
        version: '261130.6',
        date: '30/11/2026',
        title: 'V261130.6: 15 số gộp theo sau kỳ mới nhất trong Chọn số',
        highlights: [
          'Tab Chọn số có thêm khối “15 số gộp hay ra sau các số kỳ mới nhất”: gộp mọi kỳ trong dữ liệu có chứa ít nhất một số của kỳ mới nhất, đếm số xuất hiện ngay kỳ kế tiếp rồi xếp hạng 15 số nhiều nhất.',
          'Khối hiển thị số của kỳ mới nhất, số kỳ đối chiếu và tổng số kỳ dữ liệu; top 3 được tô viền vàng; bấm một số để mở thống kê chi tiết của số đó.',
          'Kiểm tra trên 350 kỳ thật: Lotto 184 kỳ đối chiếu, Mega 222, Power 210; đủ 15 số cho cả ba đài, không tràn ngang ở khung hẹp.',
          'Nền sáng: chip số, số lần và tiêu đề khối dùng màu đạt tương phản từ 4:1 trở lên; rà tự động không còn mục chữ nào dưới ngưỡng.',
          'Thống kê chỉ mô tả lịch sử, không dự đoán kết quả kỳ tới; dữ liệu kỳ quay, khóa, dàn chọn, preset và lựa chọn đã lưu giữ nguyên.',
          'Đồng bộ hai tài liệu, phiên bản và cache PWA v18 trong cùng một bản phát hành.'
        ]
      },
      {
        version: '261130.5',
        date: '30/11/2026',
        title: 'V261130.5: sơ đồ cây tĩnh, nền sáng rõ chữ và nhãn tầng chính xác',
        highlights: [
          'Hai tài liệu thay sơ đồ luồng động bằng sơ đồ cây tĩnh: năm bước nối bằng đường mảnh, bốn nhánh kết quả ở chân cây; bỏ hoàn toàn hiệu ứng chuyển động và hover, tự xếp dọc trên mobile.',
          'Nền sáng dễ đọc: danh sách kiểm, danh sách thường, đoạn trong mục mở rộng, chú thích kiến trúc và tên tệp chuyển sang màu tối; rà tự động không còn mục chữ nào dưới mức tương phản 4:1.',
          'Gộp bảng tầng vào bốn nhánh của sơ đồ: Đúng ràng buộc, Nới mềm, Fallback cứng và Dãy lỗi; bỏ nhãn A–F gây nhầm với nhãn hàng A–F trong ứng dụng.',
          'Sơ đồ chỉ dùng HTML và CSS, không JavaScript, không animation; số bước hiển thị dạng nhãn tròn và ẩn trên màn hình rất hẹp để giữ chữ thoáng.',
          'Giữ nguyên mã sinh, dữ liệu kỳ quay, preset, khóa, dàn chọn, nhật ký và lựa chọn giao diện đã lưu.',
          'Đồng bộ hai tài liệu, phiên bản và cache PWA v17 trong cùng một bản phát hành.'
        ]
      },
      {
        version: '261130.4',
        date: '30/11/2026',
        title: 'V261130.4: cân bằng dãy, ngẫu nhiên hoàn toàn thực chất và tài liệu nền sáng',
        highlights: [
          'Thêm điểm cân bằng cấu trúc vào Best-of-N: tổng quanh tâm, chẵn/lẻ, trải hàng chục, trải đuôi và hạn chế số liền kề. Tạo 1 bộ hay 6 bộ đều đạt khoảng 8/10; tổng dãy về quanh trung tâm thay vì lệch theo số bộ.',
          'Điểm cân bằng chỉ chọn giữa các ứng viên đã hợp lệ, không nới ràng buộc và không dự đoán. Dải tóm tắt hiển thị thêm “Cân bằng x/10” cạnh độ phủ, lẻ/chẵn và TB tổng.',
          'Ngẫu nhiên hoàn toàn: thay LCG bằng mulberry32 và cấp entropy crypto mới cho từng dãy. Kiểm định 12.000 dãy cho chi-square 36,9 (df 34) và phân phối trùng khớp lý thuyết; mọi khóa/cài đặt vẫn bị bỏ qua.',
          'Giữ tốc độ 36 dãy: đo lại lotto/mega/power khoảng 16–24 ms cho cấu hình chuẩn, 36/36 best-of-N, không dãy lỗi và không tụt chất lượng khi tăng bộ.',
          'README có nút chuyển nền sáng/tối theo hệ thống, lưu lựa chọn; sơ đồ pipeline HTML mới có icon, màu theo bước, chuyển động nhẹ, tự xếp dọc trên mobile và tương phản tốt ở cả hai nền.',
          'Đồng bộ mã nguồn, tài liệu, phiên bản và cache PWA v16; toàn bộ dữ liệu cá nhân hợp lệ được giữ nguyên.'
        ]
      },
      {
        version: '261130.3',
        date: '30/11/2026',
        title: 'V261130.3: bộ sinh gọn, không nghẽn khi tạo 36 dãy và biên mặc định 1–5',
        highlights: [
          'Bỏ 2-opt và bảng điểm thừa khỏi bộ sinh; chỉ dò sâu khi có Biên 5K theo vị trí, các ràng buộc hàng chục và mẫu quy đổi được dựng trực tiếp.',
          'Tự nâng mức phủ theo tải thực khi Chặn dồn top để 0, gồm toàn cục, hàng chục, mẫu 30 kỳ và nhóm tần suất Biên 5K; bộ 36 dãy không cạn số ở dòng cuối.',
          'Kiểm tra trước xung đột Biên 5K với Tổng 5K và Tổng vé, đồng thời cắt nhánh DFS theo tổng, mức trùng và mức phủ; cấu hình vô nghiệm trả về nhanh thay vì thử hàng triệu tổ hợp.',
          'Kiểm thử 350 kỳ thật: cấu hình chuẩn đạt 36/36 dãy cho cả ba đài, 0 dãy lỗi; các nhánh biên, dàn nguồn, hàng chục, mẫu quy đổi và công tắc đều chạy ổn định.',
          'Biểu đồ chọn khoảng ngoài mặc định kỳ 01–05, vẫn chọn được đến kỳ 350; giữ nguyên lựa chọn hợp lệ đã lưu.',
          'Hai tài liệu có sơ đồ luồng bộ sinh, dải tầng A–F và giải thích fallback; bỏ mô tả 2-opt và nội dung kỹ thuật dư thừa.',
          'Đồng bộ mã nguồn, tài liệu, phiên bản và cache PWA trong cùng một bản phát hành; dữ liệu cá nhân hợp lệ được giữ nguyên.'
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
