(function(global){
  'use strict';
  global.CVN_VERSION_CONFIG = {
    mode: 'off',
    version: '261128.5',
    changelog: [
      {
        version: '261128.5',
        date: '28/11/2026',
        title: 'Thêm nút Chia vé theo preset & tùy chọn Chặn dồn top (mặc định tắt)',
        highlights: [
          'Nút "🧩 Chia vé preset" ngay dưới Tạo bộ số: tự chia các dãy lần lượt theo 5 preset CVN (Cân bằng · Nóng · Trễ · Hòa trộn · Markov) để bộ vé đa dạng, vẫn giữ nguyên Khoá số, Hàng chục, QĐ 30K, Tổng 5K và giới hạn trùng tối đa.',
          'Thêm "Chặn dồn top" trong Tiện ích → Cài đặt thuật toán → tab Chung & Ràng buộc (ngay sau Mục tiêu phủ số): giới hạn mỗi số chỉ nằm trong tối đa N dãy của cả bộ vé. Mặc định 0 = tắt; đặt 2–3 khi muốn tránh dồn vé vào vài số điểm cao.',
          'Khi bật Chặn dồn top mà khoá quá chặt khiến không số nào còn chỗ, ứng dụng vẫn tạo dãy và hiện cảnh báo rõ số nào vượt giới hạn — không im lặng bỏ qua.',
          'Áp dụng cho cả 535/645/655; Chia vé preset và Chặn dồn top không làm thay đổi dữ liệu Sổ lưu, Ngân sách hay cài đặt giao diện của bạn.'
        ]
      },
      {
        version: '261128.4',
        date: '28/11/2026',
        title: 'Sửa lỗi tạo lại y hệt dãy vừa xóa & đa dạng hóa bộ số',
        highlights: [
          'Dãy đã xóa của 535 giờ bị chặn đúng theo 5 số chính — trước đây chỉ chặn khi trùng cả số ĐB nên dãy vừa xóa có thể được sinh lại y hệt.',
          'Bấm "Tạo bộ số" hoặc "🆕 Tạo" nhiều lần giờ cho bộ khác nhau: mọi dãy vừa bị thay thế được ghi nhớ để không lặp lại, điểm chọn có dao động nhỏ giữa các dãy gần bằng điểm.',
          'Áp dụng cho cả 535/645/655; vẫn giữ nguyên Khoá số, Hàng chục, QĐ 30K, Tổng 5K và giới hạn trùng tối đa giữa các dãy.'
        ]
      },
      {
        version: '261128.3',
        date: '28/11/2026',
        title: 'Rà soát toàn hệ thống: giao diện Hòa trộn, bảng 8F, thuật toán & xuất dữ liệu',
        highlights: [
          'Thống kê mục 4 (Cấu trúc dãy & Tương quan cặp số) trên nền Hòa trộn: chữ tương phản cao, cỡ chữ lớn hơn, biểu đồ và nhãn trục rõ ràng — hết mảng tối khó đọc.',
          'Bảng quy đổi 8F (535/645/655) đồng nhất kích thước; cột Kết quả xổ của 655 chỉ hiện 6 số chính; thanh tra cứu tự xuống dòng trên màn hình hẹp.',
          'Kiểm tra cập nhật an toàn: chỉ tải lại khi bản máy chủ thật sự mới hơn, chống vòng lặp tải lại và dọn cache ứng dụng đúng phạm vi.',
          'Công tắc thuật toán giữ đúng nghĩa Nhận/Loại (BẬT = cho phép); đổi đài không còn sót bộ lọc, ô tra cứu hay số đang xem của đài trước; preset tùy chỉnh không tự ghi đè sau khi áp preset.',
          'Nhập dữ liệu báo rõ file nào lỗi thay vì im lặng; bảng Donate không còn vẽ lại liên tục khi gõ tìm; bộ nhớ đệm thống kê tự làm mới khi chỉnh trọng số.',
          'Xuất mã nguồn hướng dẫn rõ cần đủ index.html + config.js và cảnh báo khi trình duyệt chặn tải nhiều file; file .csv/.json tải đúng định dạng, màu thanh trình duyệt đồng bộ với ứng dụng.'
        ]
      },
      {
        version: '261128.2',
        date: '28/11/2026',
        title: 'Ổn định đăng nhập, tự khóa, nhật ký phiên và trang quản trị',
        highlights: [
          'Sau khi tự khóa rồi tải lại trang, phiên làm việc được khôi phục rồi khóa đúng như trước thay vì bắt đăng nhập lại từ đầu.',
          'Mở khóa xong nhật ký phân tích tiếp tục đúng phiên cũ, không phải tải lại trang.',
          'Vào trang quản trị không còn phải tải lại trang mới thấy danh sách tài khoản/nhật ký khi tab đang chạy nền.',
          'Mở lịch sử có giới hạn thời gian chờ, hiện bản nhật ký lưu trên máy khi mất kết nối thay vì treo.',
          'Đổi quyền tài khoản tách đúng phiên nhật ký mới; tài khoản bị khóa/thu hồi quyền có thông báo rõ ràng.',
          'Phiên hết hạn sau 60 phút không hoạt động sẽ yêu cầu đăng nhập lại; tải lại trang bình thường giữ nguyên phiên.'
        ]
      },
      {
        version: '261127.2',
        date: '27/11/2026',
        title: 'Bộ cài đặt riêng cho từng đài — chọn bộ cho nhiều số trùng nhất',
        highlights: [
          'Mỗi đài dùng bộ cài đặt riêng thay vì dùng chung: thử hơn 1.400 bộ trên 300 kỳ của 535/645/655 rồi giữ bộ cho nhiều số trùng nhất. Số trùng trung bình mỗi kỳ tăng 12–23% so với trước, cao hơn chọn ngẫu nhiên 12–14%.',
          'Mỗi chế độ (Cân bằng, Gần, Xa, Hòa trộn, Markov) có bộ tốt nhất cho chính nó — bạn chọn chế độ hợp giai đoạn. Số đặc biệt 535 vào nhóm 6 số gợi ý nhiều hơn (45,7% → 56,3%); số đặc biệt 655 vẫn chỉ để tham khảo.',
          'Đã thử thêm hai hướng: dò bộ riêng cho từng kỳ và chỉnh cách sinh vé 6 dãy. Không bộ nào giữ được kết quả tốt hơn một cách ổn định, nên giữ nguyên cấu hình hiện tại — cài đặt bạn tự chỉnh vẫn giữ nguyên.',
          'Lưu ý: đây là bộ khớp nhất với dữ liệu đã qua, không phải dự báo chắc chắn cho kỳ tới.'
        ]
      },
      {
        version: '261127.1',
        date: '27/11/2026',
        title: 'Hiệu chỉnh giới hạn sinh vé theo 300 kỳ gần nhất & backtest xác nhận không thiên lệch',
        highlights: [
          'Rà lại 300 kỳ gần nhất của 3 đài (535/645/655): bộ ràng buộc cũ loại oan khoảng 10% kỳ thật của Lotto, 30% của Mega và 33% của Power — chủ yếu do Tổng dãy quá hẹp và giới hạn Chẵn/Lẻ = 4.',
          'Hiệu chỉnh mặc định: Tổng dãy Lotto 42–144 · Mega 66–225 · Power 83–270 (phủ 100% kỳ thật trong 300 kỳ); Tổng 5K 0–8/0–9/0–9; Chẵn/Lẻ tối đa 5; Cùng hàng chục tối đa 4. Tỷ lệ kỳ thật lọt đủ mọi ràng buộc tăng từ 90,0/70,3/67,0% lên 99,7/96,3/98,7%.',
          'Backtest 80–100 bộ tham số ngẫu nhiên mỗi đài (train 150 kỳ cũ / test 150 kỳ mới) và cả số ĐB: không bộ trọng số nào vượt ngẫu nhiên một cách ổn định trên tập test (z tối đa ~1,2), nên giữ nguyên trọng số 8F cùng 5 preset Gần/Xa/Hòa trộn/Markov/Cân bằng — các preset tự kế thừa giới hạn ràng buộc mới.',
          'Cấu hình đã lưu tự chuyển sang mức mặc định mới (defaultsRev 4), nhưng chỉ khi ô đó vẫn đang ở đúng mức mặc định cũ — thông số bạn đã tự chỉnh được giữ nguyên.',
          'Cập nhật tooltip, gợi ý trong Cài đặt Chung và Readme theo ngưỡng mới; dữ liệu cá nhân trong trình duyệt không bị đụng tới.'
        ]
      },
      {
        version: '261126.5',
        date: '26/11/2026',
        title: 'PSO gọn 4 bước, backtest từng dòng, nạp preset JSON & sửa biểu đồ 12 số',
        highlights: [
          'PSO chính xếp lại thành 4 bước rõ ràng (Cấu hình → Nạp preset → Chạy → Kết quả); ô nạp preset có cả 5 preset hệ thống lẫn preset tùy chỉnh, kèm nút 🔁 Backtest preset ngay cạnh 📥 Nạp vào PSO để chấm thử trước khi chạy; bớt nút trùng chức năng.',
          'Lịch sử PSO chính có nút 🔁 Backtest từng dòng: chạy lại đúng bộ trọng số đã lưu trên 60 kỳ gần nhất, mỗi kỳ chỉ dùng dữ liệu cũ hơn, hiển thị TB/cao nhất/% kỳ đạt ≥2, ≥3 số so với mức ngẫu nhiên.',
          'PSO 12 số: thay nút nạp 12so.txt bằng 📂 Nạp JSON preset đã xuất; mỗi dòng preset có 🔁 Backtest – 📥 Áp dụng – 🎯 Dự đoán – 📤 JSON – ✕ Xóa; Backtest ghi rõ đây là số ĐB, "x/5" là số kỳ ĐB lọt Top 6 (không phải hạng 1–5), thêm tỷ lệ trúng theo từng kỳ; Dự đoán xuất đúng Top 6/12 khớp với cổng CV.',
          'Biểu đồ số đặc biệt: Hawkes/KDE tính đúng pool ĐB 12 số (baseline 1/12 thay vì 5/35), heatmap không tính chính kỳ đang xét, chú thích màu dùng đúng mã xanh lơ/vàng/hồng; bảng preset ghi rõ cổng 5/5 hoặc 4/5 kèm TB ≥ 2.75.',
          'Thanh 11 tab giữ nguyên một hàng trên máy tính (thu gọn chữ, cuộn ngang khi thiếu chỗ) — tab 🧾 Xuất báo cáo không còn bị đẩy xuống dòng.',
          'Sửa lỗi giao diện Sáng/Hòa trộn: rê chuột vào bảng quy đổi (Lọc 8F) không còn bị nền đen khuất chữ; đồng bộ luôn màu hover cho thông báo, nút hủy hộp thoại, tiêu đề nhóm Xu hướng, nút Chọn/Bỏ chọn và khung KQ bên trái.',
          'Cập nhật Readme.html và Readme_Full.html theo thay đổi; toàn bộ dữ liệu cá nhân trong trình duyệt được giữ nguyên.'
        ]
      },
      {
        version: '261126.4',
        date: '26/11/2026',
        title: 'Giao diện Sáng dễ đọc, PSO đúng cả 3 đài, đối kháng preset & tab Xuất báo cáo',
        highlights: [
          'Giao diện Sáng: chữ thông báo không còn trắng khó đọc — tiêu đề đếm ngược, dòng thông tin, nút thao tác và bảng chú thích thanh lọc nay dùng màu tương phản đúng theme.',
          'PSO chính chạy đúng số mục tiêu từng đài (Lotto 5 số, Mega 6 số, Power 6 số); có ô nạp preset đã lưu để chấm điểm lại — chỉ Áp dụng khi kết quả đạt; mỗi lần chạy tự lưu vào bảng lịch sử có ô chọn để áp dụng/xoá hàng loạt, kèm nút Reset PSO.',
          'PSO số đặc biệt gom vào Cài đặt thuật toán (nút mở thẳng tab Lồng 12 số): bảng preset 12 có ô chọn từng dòng, áp dụng/xoá hàng loạt và Reset; áp dụng preset chỉ hiển thị kết quả CV đã lưu, không chạy kiểm chứng hai lần.',
          'Kiểm chứng: PSO12 chỉ chấm trên đúng 20% kỳ mới nhất, mục tiêu test không trộn kỳ của tập train; backtest xác nhận ẩn hoàn toàn kỳ đang kiểm định khi sinh dãy.',
          'Đối kháng preset: thêm tối đa 5 preset tùy chỉnh (gồm preset PSO) so trực tiếp; nhãn Mạnh nhất dùng điểm tổng hợp z + tỷ lệ kỳ có ≥2/≥3 số và chỉ gắn 🏆 khi z ≥ 2.5; áp dụng được cả preset đã lưu; bảng tổng hợp 3 đài hiện đúng tên preset.',
          'Màn hình: máy tính có thêm HD / Full HD / 4K (Tự động mặc định); điện thoại có nút Quản trị/Tài khoản ngay trong thanh điều hướng nhanh.',
          'Thêm tab 🧾 Xuất báo cáo sau Khôi phục: tổng hợp 3 đài (dữ liệu, gợi ý 8F, bộ dự đoán, thống kê, xu hướng 30 kỳ, số đặc biệt) xuất .txt hoặc .html in được PDF.',
          'Cập nhật Readme.html và Readme_Full.html theo hướng người dùng; toàn bộ dữ liệu cá nhân trong trình duyệt được giữ nguyên.'
        ]
      },
      {
        version: '261126.3',
        date: '26/11/2026',
        title: 'QĐ 30K của Power 6/55: mẫu quy đổi chỉ tính trên 6 số chính, đúng như hiển thị',
        highlights: [
          'Sửa khoá QĐ 30K của Power 6/55 không bao giờ khớp: mẫu hàng chục nay tính trên đúng 6 số chính của kỳ quay (giống badge và biểu đồ dòng chảy). Số Power chỉ để tham khảo trên biểu đồ và được cộng vào tần suất 5K/đặc trưng — không nằm trong mẫu QĐ.',
          'Bấm badge "số lần QĐ 30K" trên dòng dự đoán nay tìm đúng và tô sáng các kỳ lịch sử trùng mẫu (trước đây luôn báo "chưa xuất hiện" vì mẫu bị dựng 7 chục).',
          'Kiểm chứng trên trình duyệt với dữ liệu thật: khoá 2 → cả 6 dãy đều có tần suất QĐ = 2; khoá 1 → tần suất = 1; khoá bất khả thi (6) → báo "Không tạo được dãy thỏa QĐ 30K" thay vì lặng lẽ bỏ qua khoá.'
        ]
      },
      {
        version: '261126.2',
        date: '26/11/2026',
        title: 'Rà soát toàn bộ thuật toán: sửa lỗi toán học, chống rò rỉ kiểm chứng & ổn định vận hành',
        highlights: [
          'Sửa bộ sinh số giả ngẫu nhiên LCG bị mất chính xác số thực (>2^53) khiến dãy ngẫu nhiên bị lặp sớm — nay dùng phép nhân 32-bit chuẩn, mọi chức năng ngẫu nhiên/PSO chạy đúng phân phối.',
          'Sửa KDE của số chỉ xuất hiện 1 lần bị tính bằng 0 khiến chuẩn hóa min–max lệch: nay số ấy nhận mức trung tính của các số đã biết, xếp hạng F4 công bằng hơn.',
          'Sửa khoá QĐ 30K của Power 6/55 bị lệch mẫu; V261126.3 chốt lại: dạng quy đổi chỉ tính trên hàng chục của 6 số chính, đúng như hiển thị.',
          'Sửa khoá "Hàng chục" + khoá vị trí có thể báo vô nghiệm giả: hàng chục trống nay được coi là tự do (trừ chế độ Nghiêm ngặt), bộ sinh vé tìm ra dãy hợp lệ đúng.',
          'Lồng 12 số: phần soi đặc trưng nay hiển thị Tần suất 5 kỳ gần nhất (trước đây lấy nhầm tần suất F1); PSO12 chuyển sang mẫu huấn luyện/kiểm chứng KHÔNG chồng lấn, chấm điểm trên 20% kỳ mới nhất độc lập (chống rò rỉ 80/20); cổng lưu preset yêu cầu 5/5 hoặc 4/5 kèm TB ≥ 2.75/5.',
          'Đổi công tắc (nhận số kỳ trước, F1–F8, 2-opt, preset, khôi phục mặc định) tự lọc lại ngầm — kết quả trên màn hình luôn khớp cài đặt mới mà không bắn thông báo liên tục; ô 2-opt lưu ngay khi chọn.',
          'Nút 🆕 Tạo lại tôn trọng giới hạn số ĐB lặp trong cùng bộ vé, không trùng dãy vừa xoá, và đồng bộ hàng Thử nghiệm nếu đang trỏ đúng dòng đó.',
          'Nạp dữ liệu offline và áp dụng Preset 12 nay xoá sạch cache lọc/heatmap/điểm khả thi cũ, tránh kết quả "ma" từ dữ liệu hoặc trọng số trước đó.'
        ]
      },
      {
        version: '261126.1',
        date: '26/11/2026',
        title: 'Cài đặt thuật toán áp dụng tức thì & cho phép chọn số ẩn',
        highlights: [
          'Mọi thay đổi thông số thuật toán (ô số và thanh trượt w₁..w₈, cửa sổ F1–F3, KDE, Hawkes, ngưỡng lọc, Lồng 12 số) được áp dụng ngay sau ~0.8 giây — không cần bấm 💾 Lưu; trước đây chỉnh mà chưa lưu thì kết quả lọc giữ nguyên như cũ.',
          'Kết quả lọc gắn với "chữ ký trọng số": đổi trọng số/preset là bắt buộc lọc lại với bộ mới (có chip cảnh báo "Cấu hình đã đổi" nếu kết quả cũ còn trên màn hình); dự đoán không còn tái sử dụng kết quả lọc cũ.',
          'Tab Lọc số thêm ô ✔ "Cho phép chọn số ẩn" cạnh nút 👁️: bật để chọn cả số dưới ngưỡng / bị loại kỳ trước (hiển thị mờ, đứt nét); số ẩn đã chọn được giữ khi lọc lại, trạng thái ghi rõ "gồm N số ẩn".',
          'Bảng chi tiết ghi rõ lý do loại: "Dưới ngưỡng" hoặc "Loại (kỳ trước)"; tab Lồng 12 số cũng hiện đủ 12 số khi bật xem số ẩn để chọn.',
          'Khi mở lại tab Lọc số sau khi đổi cài đặt hoặc có dữ liệu kỳ mới, kết quả cũ tự phát hiện lỗi thời và lọc lại bằng bộ trọng số hiện hành.'
        ]
      },
      {
        version: '261125.7',
        date: '25/11/2026',
        title: 'Nối Preset 12 vào preset 8F bằng một nút',
        highlights: [
          'Tab Xu hướng → Lồng 12 số có thêm nút "🔗 Gộp 12 số vào preset 8F": ghi bộ trọng số 12 số hiện đang dùng vào preset 8F đang chọn ở tab Lọc số, giữ nguyên trọng số số chính của preset đó.',
          'Tránh quên bước lưu đè: sau khi áp dụng Preset 12, bấm nút mới là preset 8F dùng đúng bộ 12 số mới nhất khi lọc và dự đoán.'
        ]
      },
      {
        version: '261125.6',
        date: '25/11/2026',
        title: 'Quy tắc "Nhận" đúng nghĩa, tab Khôi phục, hiệu ứng đầy đủ & biểu đồ dòng chảy tiềm năng',
        highlights: [
          'Ba công tắc đổi đúng nghĩa "Nhận": Nhận số kỳ trước · Nhận số liên tiếp · Nhận trùng đuôi — BẬT là cho phép đặc điểm xuất hiện (không còn đảo ngược thành "Loại"); mặc định BẬT cho cả ba, tự nâng cấp cấu hình cũ một lần.',
          'Thêm tab ♻️ Khôi phục trong Tiện ích: xoá/khôi phục riêng từng nhóm — sổ lưu & ngân sách, trọng số thuật toán, preset tùy chỉnh, khoá & dự đoán, kết quả lọc 8F, giao diện, thông báo, trang nhúng, sao lưu file và xoá toàn bộ cấu hình (giữ đăng nhập).',
          'Hiệu ứng sinh động bật mặc định: bỏ cơ chế tự tắt theo thiết lập hệ điều hành; nút "Tiết kiệm hiệu ứng" chỉ tắt hiệu ứng trang trí nặng (không còn giật khi bấm) — máy mạnh giữ nguyên chữ chạy, bóng chạy và chuyển động.',
          'Sửa dữ liệu Web-data ở giao diện Sáng/Hòa trộn: hết các ô đen khó nhìn (ô hướng dẫn, số đặc biệt, nút xoá dòng, tab hover).',
          'Preset PSO: khi chọn nhánh preset ở tab Lọc số, ô thuật toán tự đồng bộ và tự tính lại kết quả; áp dụng PSO tự chọn đúng preset để Lọc, Ma trận và Dự đoán dùng cùng một bộ trọng số.',
          'Thống kê bổ sung mục 2B: phân bố đuôi 0–9 (toàn kỳ vs 30 kỳ, có xu hướng ▲▼) và nhịp cân bằng 12 kỳ gần nhất (Lẻ/Chẵn, Thấp/Cao, trùng đuôi, cặp liền kề).',
          'Xu hướng có thêm CHART 3 "Dòng chảy tiềm năng": quỹ đạo động hiện tại → +3 kỳ của 6 số có đà cao nhất, có điểm sáng di chuyển, tự dừng khi bật Tiết kiệm hiệu ứng.'
        ]
      },
      {
        version: '261125.5',
        date: '25/11/2026',
        title: 'Ổn định nút tạo dãy, hiển thị rõ lý do khoá & tinh chỉnh trải nghiệm toàn hệ thống',
        highlights: [
          'Sửa lỗi nút "🆕 Tạo" bị dừng im lặng khi khoá QĐ 30K / Tổng 5K không thể thỏa: giờ hiện thông báo hướng dẫn nới khoảng và giữ nguyên slot.',
          'Slot trống sau khi đổi bố cục hiển thị đúng lý do "Không thỏa QĐ 30K / Tổng 5K" thay vì nhãn chung; lý do tự ẩn khi đổi khoá hoặc có dữ liệu mới.',
          'Đồng bộ màu thanh trình duyệt theo theme ngay từ lần vẽ đầu (Sáng / Hòa trộn / Tối) và bổ sung color-scheme để thanh cuộn, hộp chọn gốc đúng tông giao diện.',
          'Tôn trọng thiết lập "Giảm chuyển động" của hệ điều hành; vùng thông báo toast dùng aria-live cho trình đọc màn hình; thêm cảnh báo khi trình duyệt tắt JavaScript.',
          'Tăng tốc tải Firebase SDK bằng preconnect, ảnh QR tải lười; dọn log khởi động thừa.',
          'Vệ sinh triển khai: thêm robots.txt chặn lập chỉ mục và .gitignore loại các file nội bộ (request.txt, update-sw.bat) khỏi kho mã nguồn.'
        ]
      },
      {
        version: '261125.4',
        date: '25/11/2026',
        title: 'Mặc định lọc chuẩn thuật toán, khóa QĐ 30K / Tổng 5K nghiêm ngặt & hoàn thiện giao diện Sáng',
        highlights: [
          'Mặc định công tắc: Loại số kỳ trước / Loại liên tiếp / Loại trùng đuôi BẬT; Lệch số và Mở rộng dữ liệu TẮT — đúng chuẩn thuật toán ngay lần đầu sử dụng.',
          'Khóa QĐ 30K và Tổng biên 5K: khoảng nhập luôn được tuân thủ tuyệt đối; nếu không thể tạo dãy thỏa khoảng, hệ thống báo "Không tạo được dãy thỏa QĐ 30K / Tổng 5K" thay vì tự nới thành giá trị lớn nhất.',
          'Giao diện Sáng/Hòa trộn: chuyển sáng toàn bộ nút, tab, chip trong bảng Donate, thiết bị donate, nhật ký thay đổi và nút cài đặt ứng dụng — hết mảng tối lạc tông.',
          'Bảng Donate: thanh cuộn mảnh nằm gọn trong khung bo góc, không còn tràn ngang trên màn hình nhỏ.',
          'Chữ phụ ở Cài đặt, Xu hướng và Danh sách phiên bản tăng độ tương phản khi dùng nền sáng.'
        ]
      },
      {
        version: '261125.3',
        date: '25/11/2026',
        title: 'Công tắc lọc đúng chuẩn thuật toán, bảo mật dữ liệu & tăng tốc tính toán',
        highlights: [
          'Công tắc Nhận số kỳ trước / Liên tiếp / Trùng đuôi / Lệch số: BẬT (mặc định) = thuật toán chạy chuẩn, cho phép các mẫu đó; TẮT = áp dụng bộ lọc loại trừ tương ứng.',
          'Tab 8F: Bảng quy đổi 535/645/655 đồng nhất kích thước; cột Kết quả xổ của 655 chỉ hiển thị 6 số chính đúng chuẩn.',
          'Thống kê mục 4 đọc rõ trên nền Hòa trộn: chữ tương phản cao, cỡ chữ lớn hơn và thanh trực quan nổi bật.',
          'Tăng tốc: ma trận Markov dạng chuyển vị, đánh giá PSO unroll 8 chiều, bộ nhớ đệm dàn tương thích & điểm dự đoán khi dò tổ hợp.',
          'Bảo mật: siết quyền đọc donate_devices, mở rộng chỉ mục dữ liệu tới 3000 kỳ, bổ sung mã nhật ký PSO và chống chèn thẻ script khi xuất mã nguồn.'
        ]
      },
      {
        version: '261125.2',
        date: '25/11/2026',
        title: 'Tinh chỉnh Giao diện trực quan, bảng Thống kê cặp số & mở rộng dữ liệu',
        highlights: [
          'Tab Giao diện thay 3 thẻ hướng dẫn bằng bộ nút chọn thật: màu ma trận, màu nhiệt cột, cỡ ô, Hàng Gap, chế độ Mượt, màu số chính/ĐB/tần suất/thử nghiệm/kỳ vắng và nút Lưu preset.',
          'Bảng quy đổi 8F đồng nhất cỡ chữ 535/645/655; sửa hàng chẵn lẻ ở chế độ Hòa trộn không còn mất số; số trên biểu đồ tự đổi trắng (tối) / đen (sáng).',
          'Tối ưu tổ hợp xếp Chiến lược chọn số ngang hàng với Cỡ Bao chính & Loại Bao; lược bớt hàng loạt biểu tượng "?" trong Tiện ích.',
          'Thống kê mục 4 trình bày bảng phân bố cấu trúc và Top cặp số trực quan; logo góc trái mở Readme.html (thành viên) hoặc Readme_Full.html (Admin/Superadmin).',
          'Cài đặt thêm công tắc Mở rộng dữ liệu (mặc định tắt = 350 kỳ) cho phép giữ tối đa số kỳ tùy chọn; tài liệu Readme nâng cấp sơ đồ trực quan sinh động.'
        ]
      },
      {
        version: '261125.1',
        date: '25/11/2026',
        title: 'Hoàn thiện 9 yêu cầu: Bao BC/BD, Web→data 3 chế độ, Lệch số & bố cục di động',
        highlights: [
          'Tối ưu tổ hợp 535 tách rõ Bao chính BC6–BC9 và Bao ĐB BD4–BD12 (dàn chính khóa 5 số, dấu "-" nối dàn ĐB); 645/655 dùng B7–B11.',
          'Web→data chia 3 tab: Văn bản thô, Bảng số (chọn Thứ/Ngày, tự xếp mới nhất) và Sửa dữ liệu; Duyệt/Nạp/Lưu cập nhật biểu đồ ngay. Ba bảng nổi Web→data, Xuất mẫu, Lịch sử phiên đều kéo được.',
          'Thêm công tắc Lệch số (mặc định TẮT) cùng hàng với Nhận số kỳ trước, Số liên tiếp, Số cùng đuôi để nghiêng mềm dàn số lớn/nhỏ.',
          'Bảng quy đổi 8F đồng nhất 535/645/655, ngày tô màu, kết quả giãn cách trên PC, vừa khít khung nổi; sửa cuộn dọc (chuột + cảm ứng) và chuyển tiếp cuộn từ bảng con ra khung ngoài.',
          'Thống kê & Xu hướng thêm dải KPI và thẻ góc nhìn nhanh; chuẩn hóa khung chọn bộ/dãy vé, không tự tạo dàn khi chọn số; tối ưu hiển thị di động và tài liệu Readme.'
        ]
      },
      {
        version: '261124.1',
        date: '24/11/2026',
        title: 'Hoàn thiện bố cục quy đổi, giao diện Tối/Hòa trộn/Sáng và đồng nhất CVN 8F',
        highlights: [
          'Co cột bảng quy đổi theo 22/36/26/16%, gom ô Tra cứu và Trùng trong biên trên cùng một hàng.',
          'Bổ sung ba thẻ giao diện với màu xem trước, trạng thái đang chọn và chuyển chế độ áp dụng ngay.',
          'Đồng nhất Tối ưu tổ hợp: Dàn Bao và Bộ số đơn đều ưu tiên điểm 8F mới nhất; alias 4layers chỉ giữ tương thích.',
          'Đồng bộ manifest, Service Worker, Workbox precache và tài liệu thành viên/quản trị cho PWA.'
        ]
      },
      {
        version: '261123.1',
        date: '23/11/2026',
        title: 'Nâng cấp Lọc số 8F trong Tiện ích, Giao diện Tối/Hòa trộn/Sáng, PSO & Xu hướng hợp nhất',
        highlights: [
          'Đưa Bộ lọc số 8F & Bảng quy đổi hàng chục vào tab đầu tiên trong 🧰 Tiện ích với bố cục 2 cột song song trên Desktop và nút tắt 📊 ngay cạnh ⚙️.',
          'Chế độ giao diện Tối · Hòa trộn (nền sáng + biểu đồ/ma trận tối) · Sáng trong Cài đặt Chung, đồng bộ 5 màu bảng chọn & lưu cấu hình.',
          'Đồng nhất kích thước mọi bảng nổi (Tiện ích, Xuất mẫu, Web→data) vừa khít khung biểu đồ trên Desktop.',
          'Chuyển Heatmap dự báo (Hawkes × KDE) & biểu đồ Hawkes λ(t) / KDE Gap vào Tiện ích → Xu hướng kèm hộp giải thích trực quan, trả lại tối đa không gian cho Ma trận dòng chảy.',
          'Tối ưu đồng bộ Preset/Cache 8F, cải tiến PSO khởi đầu 4/5 hạt + Local Search, làm mới tài liệu hướng dẫn và đồng nhất hệ thống Tooltip.'
        ]
      },
      {
        version: '261122.2',
        date: '22/11/2026',
        title: 'Nâng cấp Cảnh báo Phiên bản & Đọc Changelog trực quan',
        highlights: [
          'Bổ sung version.json (mode on/off) để tự nhận diện bản mới, thông báo cập nhật tức thì nhưng giữ nguyên 100% Sổ lưu, Trọng số, Preset & Mã máy.',
          'Hiển thị chấm đỏ khi có bản mới chưa đọc và nút Xem phiên bản V261122.2 ngay tại màn hình đăng nhập lẫn thanh tiêu đề.'
        ]
      },
      {
        version: '261122.1',
        date: '22/11/2026',
        title: 'Nâng cấp Phân quyền, Chuẩn hóa Thuật ngữ & Quản lý Mô-đun Độc lập',
        highlights: [
          'Chuẩn hóa phân quyền Superadmin / Admin / Member và bảo vệ ánh xạ tài khoản.',
          'Chuẩn hóa giao diện thông báo, mô-đun version.json & donate.js độc lập và nâng cấp PWA.'
        ]
      }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
