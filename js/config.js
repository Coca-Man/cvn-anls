'use strict';
/* ==================================================================
   CVN SYSTEM — CONFIG, WEIGHTS, PRESETS & TOOLTIP DICTIONARY (V261127.2)
   ================================================================== */

const APP_VERSION = '261128.5';
const APP_VERSION_KEY = 'cvn_app_version';
const APP_CHANGELOG_SEEN_KEY = 'cvn_seen_changelog_version';
const APP_PENDING_UPDATE_KEY = 'cvn_pending_update_notice';
const APP_FORCE_REAUTH_KEY = 'cvn_force_reauth_next';

const APP_CHANGELOG = [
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
];

const THEME_PICKER_DEFAULTS = {
  dark:   { matrixBg: '#07070a', mainColor: '#005229', specColor: '#cc5c00', textColor: '#ffffff', hoverColor: '#00f2fe' },
  hybrid: { matrixBg: '#07070a', mainColor: '#005229', specColor: '#cc5c00', textColor: '#ffffff', hoverColor: '#00f2fe' },
  light:  { matrixBg: '#f8fafc', mainColor: '#15803d', specColor: '#c2410c', textColor: '#0f172a', hoverColor: '#0284c7' }
};

const DEFAULT_EXPORTED_CONFIG = {};

const DEFAULT_WEIGHTS = {
  global: {
    convFreq30Target: { lotto: null, mega: null, power: null },
    sumBound5K: {
      lotto: { min: 0, max: 8 },
      mega: { min: 0, max: 9 },
      power: { min: 0, max: 9 }
    },
    ticketSum: {
      lotto: { min: 42, max: 144 },
      mega: { min: 66, max: 225 },
      power: { min: 83, max: 270 }
    },
    maxSameParity: 5,
    maxSameTail: 3,
    maxSameDecade: 4,
    maxOverlap: 2,
    topCap: 0,
    diversityPenalty: 0.55,
    bestOfN: 32,
    bestOfNAttempts: 80,
    maxAttempts: 1500,
    maxSpecRepeat: 2,
    allowConsecutive: true,
    allowSameTail: true,
    allowSkew: false,
    defaultsRev: 5,
    twoOptEnable: true,
    twoOptIterations: 40,
    coverageTarget: 0.72,
    seed: 0,
    acceptLastDraw: true,
    extendData: false,
    extendedMaxDraws: 500,
    enabledFeatures: { f1: true, f2: true, f3: true, f4: true, f5: true, f6: true, f7: true, f8: true }
  },
  games: {
    lotto: {
      shortWin: 10,
      medWin: 50,
      longWin: 120,
      kdeBandwidth: 2.0,
      hawkesAlpha: 0.8,
      hawkesBeta: 0.22,
      w1: 0.95,
      w2: -0.9,
      w3: 1.7,
      w4: 1.35,
      w5: -1.7,
      w6: -0.05,
      w7: -1.8,
      w8: 0.65,
      minThreshold: 0.45
    },
    mega: {
      shortWin: 15,
      medWin: 60,
      longWin: 100,
      kdeBandwidth: 1.5,
      hawkesAlpha: 0.6,
      hawkesBeta: 0.22,
      w1: 0.8,
      w2: -0.3,
      w3: 0.75,
      w4: -0.7,
      w5: 1.0,
      w6: -0.7,
      w7: -0.8,
      w8: -0.95,
      minThreshold: 0.45
    },
    power: {
      shortWin: 15,
      medWin: 35,
      longWin: 120,
      kdeBandwidth: 1.5,
      hawkesAlpha: 0.6,
      hawkesBeta: 0.22,
      w1: -0.7,
      w2: -0.25,
      w3: -0.75,
      w4: 0.35,
      w5: -1.4,
      w6: 1.4,
      w7: 1.8,
      w8: -1.3,
      minThreshold: 0.45
    }
  },
  spec12: {
    shortWin: 8,
    medWin: 40,
    longWin: 80,
    kdeBandwidth: 1.0,
    hawkesAlpha: 0.9,
    hawkesBeta: 0.20,
    l2Reg: 0.01,
    w1: 0.15,
    w2: 0.25,
    w3: -1.25,
    w4: -0.3,
    w5: 0.8,
    w6: -0.5,
    w7: 0.5,
    w8: -0.3,
    w9: 1.0,
    minThreshold: 0.45
  }
};

// Bộ tham số tinh chỉnh riêng cho từng preset (300 kỳ 535/645/655): mỗi phong cách
// có bộ trùng cao nhất của chính nó thay vì dùng chung một bộ cho mọi game.
const TUNED_PRESETS = {
  near: {
    games: {
      lotto: { shortWin: 10, medWin: 28, longWin: 70, kdeBandwidth: 2.0, hawkesAlpha: 1.0, hawkesBeta: 0.22, w1: 2.75, w2: 0.3, w3: 0.3, w4: 0.35, w5: 1.75, w6: 1.3, w7: 1.8, w8: 1.5, minThreshold: 0.42 },
      mega: { shortWin: 12, medWin: 35, longWin: 80, kdeBandwidth: 2.0, hawkesAlpha: 1.0, hawkesBeta: 0.18, w1: 3.3, w2: 1.95, w3: 1.0, w4: 0.15, w5: 3.35, w6: 1.75, w7: 0.55, w8: -0.35, minThreshold: 0.42 },
      power: { shortWin: 12, medWin: 28, longWin: 80, kdeBandwidth: 1.5, hawkesAlpha: 1.1, hawkesBeta: 0.22, w1: 2.1, w2: 1.4, w3: -0.3, w4: 0.1, w5: 1.35, w6: 1.4, w7: 0.8, w8: 0.9, minThreshold: 0.42 }
    },
    spec12: { shortWin: 10, medWin: 32, longWin: 75, kdeBandwidth: 1.0, hawkesAlpha: 0.9, hawkesBeta: 0.20, l2Reg: 0.01, w1: 2.35, w2: 0.45, w3: -0.4, w4: -0.8, w5: 1.9, w6: 1.85, w7: -0.95, w8: 0.4, w9: 1.7, minThreshold: 0.42 }
  },
  far: {
    games: {
      lotto: { shortWin: 25, medWin: 70, longWin: 140, kdeBandwidth: 2.4, hawkesAlpha: 1.0, hawkesBeta: 0.22, w1: -1.65, w2: 1.0, w3: 1.4, w4: 1.65, w5: -2.4, w6: -0.25, w7: -0.9, w8: 0.7, minThreshold: 0.45 },
      mega: { shortWin: 20, medWin: 60, longWin: 110, kdeBandwidth: 2.0, hawkesAlpha: 0.8, hawkesBeta: 0.22, w1: -1.1, w2: 0.1, w3: 0.65, w4: 3.0, w5: -1.6, w6: -0.2, w7: 0.65, w8: 0.3, minThreshold: 0.45 },
      power: { shortWin: 25, medWin: 60, longWin: 120, kdeBandwidth: 2.4, hawkesAlpha: 1.0, hawkesBeta: 0.15, w1: -2.6, w2: -1.4, w3: 2.35, w4: 1.65, w5: -3.4, w6: 0.9, w7: -1.05, w8: 0.1, minThreshold: 0.45 }
    },
    spec12: { shortWin: 15, medWin: 35, longWin: 105, kdeBandwidth: 1.0, hawkesAlpha: 0.9, hawkesBeta: 0.20, l2Reg: 0.01, w1: -2.75, w2: 0.95, w3: -0.7, w4: 2.3, w5: -2.65, w6: 1.9, w7: -0.85, w8: -0.6, w9: 1.7, minThreshold: 0.45 }
  },
  markov: {
    games: {
      lotto: { shortWin: 20, medWin: 55, longWin: 120, kdeBandwidth: 2.0, hawkesAlpha: 1.0, hawkesBeta: 0.15, w1: -0.75, w2: 0.9, w3: 0.9, w4: 0.4, w5: 0.75, w6: 2.15, w7: 2.95, w8: 2.9, minThreshold: 0.42 },
      mega: { shortWin: 20, medWin: 55, longWin: 120, kdeBandwidth: 2.4, hawkesAlpha: 0.6, hawkesBeta: 0.22, w1: 1.05, w2: -0.4, w3: 0.5, w4: 1.35, w5: 0.15, w6: 1.6, w7: 2.1, w8: 3.05, minThreshold: 0.42 },
      power: { shortWin: 20, medWin: 45, longWin: 80, kdeBandwidth: 2.0, hawkesAlpha: 1.0, hawkesBeta: 0.22, w1: 1.05, w2: -0.7, w3: 0.65, w4: 0.1, w5: 0.45, w6: 2.6, w7: 2.55, w8: 2.25, minThreshold: 0.42 }
    },
    spec12: { shortWin: 15, medWin: 45, longWin: 95, kdeBandwidth: 1.0, hawkesAlpha: 0.9, hawkesBeta: 0.20, l2Reg: 0.01, w1: 0.8, w2: -0.45, w3: -0.7, w4: -0.95, w5: -0.6, w6: 1.9, w7: 2.8, w8: 1.95, w9: 2.75, minThreshold: 0.42 }
  }
};

const ALGO_PRESETS = {
  balanced: { label: '⚖️ Cân bằng (8F)', desc: 'Bộ trùng cao nhất 300 kỳ cho từng đài: Lotto 10/50/120, Mega 15/60/100, Power 15/35/120 với trọng số F1–F8 riêng' },
  near: { label: '🔥 Gần (Hawkes Burst)', desc: 'Tinh chỉnh riêng từng đài: ưu tiên F1/F5 ngắn hạn và lặp kỳ gần (Lotto 10/28/70, Mega 12/35/80, Power 12/28/80)' },
  far: { label: '❄️ Xa (Ép số lạnh)', desc: 'Tinh chỉnh riêng từng đài: trọng số âm F1 & F5 ép số lạnh, tăng F4 KDE Gap & baseline F3 (cửa sổ 20–25/60–70/110–140)' },
  blend: { label: '🌀 Hòa trộn 3 Cực (Nóng·Trung·Lạnh)', desc: 'Phủ cân bằng cả 3 nhóm Số Nóng (BURST), Trung tính (REGULAR) và Lâu ra (DORMANT) kết hợp 40% Gần · 40% Cân bằng · 20% Xa' },
  markov: { label: '🔗 Markov & Co-oc Sâu', desc: 'Tinh chỉnh riêng từng đài: tăng cường Markov bậc 1–2 (F6, F7) và cộng hưởng Co-oc kỳ liền trước (F8)' }
};

function normalizeEnabledFeatures(rawEf) {
  const out = { f1: true, f2: true, f3: true, f4: true, f5: true, f6: true, f7: true, f8: true };
  if (rawEf && typeof rawEf === 'object') {
    let anyOn = false;
    for (let i = 1; i <= 8; i++) {
      const k = 'f' + i;
      if (rawEf[k] !== undefined) out[k] = rawEf[k] !== false;
      if (out[k]) anyOn = true;
    }
    if (!anyOn) {
      for (let i = 1; i <= 8; i++) out['f' + i] = true;
    }
  }
  return out;
}

function parseConv30Range(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s === '-') return null;
  const match = s.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
  if (!match) return null;
  const a = Number(match[1]), b = match[2] === undefined ? a : Number(match[2]);
  if (a > 6 || b > 6) return null;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

function normalizeConv30Range(value) {
  if (value && typeof value === 'object') {
    const min = Number(value.min), max = Number(value.max);
    if (Number.isInteger(min) && Number.isInteger(max) && min >= 0 && max <= 6) {
      return { min: Math.min(min, max), max: Math.max(min, max) };
    }
    return null;
  }
  return parseConv30Range(value);
}

function buildPresetWeights(mode) {
  const w = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS));
  if (mode === 'blend') {
    const wNear = buildPresetWeights('near');
    const wBal = buildPresetWeights('balanced');
    const wFar = buildPresetWeights('far');
    const intKeys = new Set(['shortWin', 'medWin', 'longWin']);
    const mix = (target, n, b, f) => {
      Object.keys(target).forEach(k => {
        const raw = 0.40 * (Number(n[k]) || 0) + 0.40 * (Number(b[k]) || 0) + 0.20 * (Number(f[k]) || 0);
        target[k] = intKeys.has(k) ? Math.round(raw) : Math.round(raw * 1000) / 1000;
      });
    };
    ['lotto', 'mega', 'power'].forEach(g => mix(w.games[g], wNear.games[g], wBal.games[g], wFar.games[g]));
    mix(w.spec12, wNear.spec12, wBal.spec12, wFar.spec12);
  } else if (TUNED_PRESETS[mode]) {
    const t = TUNED_PRESETS[mode];
    ['lotto', 'mega', 'power'].forEach(g => Object.assign(w.games[g], t.games[g]));
    Object.assign(w.spec12, t.spec12);
  }
  return w;
}

const isCvnAlgo = algo => algo === 'algo1' || String(algo || '').startsWith('algo1_');

function getCustomPresetNameFromAlgo(algo) {
  const s = String(algo || '');
  return s.startsWith('algo1_custom:') ? s.slice(13) : '';
}

function getAlgoPresetMode(algo) {
  const s = String(algo || '');
  if (!s.startsWith('algo1_') || s.startsWith('algo1_custom:')) return null;
  const m = s.slice(6);
  return ALGO_PRESETS[m] ? m : null;
}

const _presetCache = {};
function getPresetWeights(mode) {
  if (!_presetCache[mode]) _presetCache[mode] = buildPresetWeights(mode);
  return _presetCache[mode];
}

const WEIGHTS_KEY = 'cvn_algo_weights_v11';
const LEGACY_WEIGHTS_KEY = 'cvn_algo_weights_v10';
const CUSTOM_PRESETS_KEY = 'cvn_custom_presets_v10';
const PRESET12_KEY = 'cvn_spec12_presets_v1';
const PSO_MAIN_RUNS_KEY = 'cvn_pso_main_runs_v1';
const CUSTOM_12SO_KEY = 'cvn_spec12_custom_draws_v1';

function _clampNum(v, lo, hi, fb) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb;
}

function _migrateGameWeights(rawG, defG) {
  const out = { ...defG };
  if (!rawG || typeof rawG !== 'object') return out;
  // Legacy L1–L4 -> 8F mapping if importing v10 config
  if (rawG.w1 === undefined && rawG.l1_shortWindow !== undefined) {
    out.shortWin = _clampNum(rawG.l1_shortWindow, 3, 60, defG.shortWin);
    out.longWin = _clampNum(rawG.l1_longWindow, 20, 350, defG.longWin);
    out.medWin = Math.round((out.shortWin + out.longWin) / 2);
    const l1w = Number(rawG.l4_w1 ?? 0.35), l2w = Number(rawG.l4_w2 ?? 0.25), l3w = Number(rawG.l4_w3 ?? 0.40);
    const fqW = Number(rawG.l1_freqWeight ?? 0.45), gpW = Number(rawG.l1_gapWeight ?? 0.55);
    out.w1 = Math.round(l1w * fqW * 6 * 100) / 100;
    out.w2 = Math.round(l1w * fqW * 4.5 * 100) / 100;
    out.w3 = Math.round(l1w * fqW * 3.0 * 100) / 100;
    out.w4 = Math.round(l1w * gpW * 6.5 * 100) / 100;
    out.w5 = rawG.l4_antiRepeatPenalty !== undefined && rawG.l4_antiRepeatPenalty < 0.6 ? -0.4 : 1.0;
    out.w6 = Math.round(l3w * Number(rawG.l3_order1Weight ?? 0.4) * 5 * 100) / 100;
    out.w7 = Math.round(l3w * Number(rawG.l3_order2Weight ?? 0.6) * 3.5 * 100) / 100;
    out.w8 = Math.round(l2w * 2.8 * 100) / 100;
    out.minThreshold = _clampNum(rawG.l4_minThreshold, 0.05, 0.9, defG.minThreshold);
    return out;
  }
  out.shortWin = Math.round(_clampNum(rawG.shortWin, 3, 60, defG.shortWin));
  out.medWin = Math.round(_clampNum(rawG.medWin, out.shortWin, 150, defG.medWin));
  out.longWin = Math.round(_clampNum(rawG.longWin, out.medWin, 350, defG.longWin));
  out.kdeBandwidth = _clampNum(rawG.kdeBandwidth, 0.3, 8.0, defG.kdeBandwidth);
  out.hawkesAlpha = _clampNum(rawG.hawkesAlpha, 0.05, 3.0, defG.hawkesAlpha);
  out.hawkesBeta = _clampNum(rawG.hawkesBeta, 0.02, 1.0, defG.hawkesBeta);
  for (let i = 1; i <= 8; i++) {
    const k = 'w' + i;
    out[k] = Math.round(_clampNum(rawG[k], -5, 5, defG[k]) * 1000) / 1000;
  }
  out.minThreshold = _clampNum(rawG.minThreshold, 0.05, 0.9, defG.minThreshold);
  return out;
}

function _migrateSpec12Weights(rawS, defS) {
  const out = { ...defS };
  if (!rawS || typeof rawS !== 'object') return out;
  out.shortWin = Math.round(_clampNum(rawS.shortWin, 3, 40, defS.shortWin));
  out.medWin = Math.round(_clampNum(rawS.medWin, out.shortWin, 100, defS.medWin));
  out.longWin = Math.round(_clampNum(rawS.longWin, out.medWin, 300, defS.longWin));
  out.kdeBandwidth = _clampNum(rawS.kdeBandwidth, 0.2, 5.0, defS.kdeBandwidth);
  out.hawkesAlpha = _clampNum(rawS.hawkesAlpha, 0.05, 3.0, defS.hawkesAlpha);
  out.hawkesBeta = _clampNum(rawS.hawkesBeta, 0.02, 1.0, defS.hawkesBeta);
  out.l2Reg = _clampNum(rawS.l2Reg, 0, 0.5, defS.l2Reg);
  for (let i = 1; i <= 9; i++) {
    const k = 'w' + i;
    out[k] = Math.round(_clampNum(rawS[k], -3, 3, defS[k]) * 1000) / 1000;
  }
  out.minThreshold = _clampNum(rawS.minThreshold, 0.05, 0.9, defS.minThreshold);
  return out;
}

const DRAW_LIMIT_BASE = 350;
const DRAW_LIMIT_MAX = 3000;
function getMaxDrawLimit() {
  try {
    const g = (typeof CVN !== 'undefined' && CVN.weights && CVN.weights.global) || DEFAULT_WEIGHTS.global;
    if (g && g.extendData === true) {
      const n = parseInt(g.extendedMaxDraws, 10);
      if (Number.isFinite(n)) return Math.max(DRAW_LIMIT_BASE, Math.min(DRAW_LIMIT_MAX, n));
    }
  } catch {}
  return DRAW_LIMIT_BASE;
}

function normalizeImportedWeights(raw) {
  if (!raw || typeof raw !== 'object' || (!raw.global && !raw.games && !raw.spec12)) {
    throw new Error('Cấu hình không đúng định dạng');
  }
  const merged = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS));
  if (raw.global) {
    const pg = raw.global, mg = merged.global;
    if (pg.convFreq30Target && typeof pg.convFreq30Target === 'object') Object.assign(mg.convFreq30Target, pg.convFreq30Target);
    ['sumBound5K', 'ticketSum'].forEach(k => {
      if (pg[k]) ['lotto', 'mega', 'power'].forEach(t => { if (pg[k][t]) Object.assign(mg[k][t], pg[k][t]); });
    });
    ['maxSameParity', 'maxSameTail', 'maxSameDecade', 'maxOverlap', 'diversityPenalty', 'bestOfN', 'bestOfNAttempts', 'maxAttempts', 'maxSpecRepeat', 'twoOptEnable', 'twoOptIterations', 'coverageTarget', 'seed'].forEach(k => {
      if (pg[k] !== undefined) mg[k] = pg[k];
    });
    if (pg.topCap !== undefined) mg.topCap = Math.max(0, Math.min(6, Math.round(Number(pg.topCap) || 0)));
    if (pg.allowConsecutive !== undefined) mg.allowConsecutive = pg.allowConsecutive !== false;
    if (pg.allowSameTail !== undefined) mg.allowSameTail = pg.allowSameTail !== false;
    if (pg.allowSkew !== undefined) mg.allowSkew = pg.allowSkew === true;
    if (pg.acceptLastDraw !== undefined) mg.acceptLastDraw = pg.acceptLastDraw !== false;
    if (pg.extendData !== undefined) mg.extendData = pg.extendData === true;
    if (pg.extendedMaxDraws !== undefined) mg.extendedMaxDraws = Math.max(DRAW_LIMIT_BASE, Math.min(DRAW_LIMIT_MAX, parseInt(pg.extendedMaxDraws, 10) || 500));
    if (pg.enabledFeatures && typeof pg.enabledFeatures === 'object') mg.enabledFeatures = normalizeEnabledFeatures(pg.enabledFeatures);
  }
  if (raw.games) {
    ['lotto', 'mega', 'power'].forEach(k => {
      merged.games[k] = _migrateGameWeights(raw.games[k], merged.games[k]);
    });
  }
  if (raw.spec12) {
    merged.spec12 = _migrateSpec12Weights(raw.spec12, merged.spec12);
  }
  ['lotto', 'mega', 'power'].forEach(type => {
    merged.global.convFreq30Target[type] = normalizeConv30Range(merged.global.convFreq30Target[type]);
  });
  return merged;
}

function loadCustomPresets() {
  try {
    const stored = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (stored === null && typeof DEFAULT_EXPORTED_CONFIG === 'object' && DEFAULT_EXPORTED_CONFIG && DEFAULT_EXPORTED_CONFIG.customPresets && typeof DEFAULT_EXPORTED_CONFIG.customPresets === 'object' && !Array.isArray(DEFAULT_EXPORTED_CONFIG.customPresets)) {
      return JSON.parse(JSON.stringify(DEFAULT_EXPORTED_CONFIG.customPresets));
    }
    const raw = JSON.parse(stored || '{}');
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  } catch { return {}; }
}

function saveCustomPresets(map) {
  try { localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(map || {})); return true; } catch { return false; }
}

function loadSpec12Presets() {
  try {
    const stored = localStorage.getItem(PRESET12_KEY);
    const arr = stored ? JSON.parse(stored) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function saveSpec12Presets(list) {
  try { localStorage.setItem(PRESET12_KEY, JSON.stringify(Array.isArray(list) ? list : [])); return true; } catch { return false; }
}

function loadPsoMainRuns() {
  try {
    const arr = JSON.parse(localStorage.getItem(PSO_MAIN_RUNS_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}
function savePsoMainRuns(list) {
  try { localStorage.setItem(PSO_MAIN_RUNS_KEY, JSON.stringify(Array.isArray(list) ? list : [])); return true; } catch { return false; }
}

function withGlobalRuntimeFlags(baseWeights, srcWeights = null) {
  const srcG = (srcWeights || (typeof CVN !== 'undefined' && CVN.weights) || DEFAULT_WEIGHTS).global || DEFAULT_WEIGHTS.global;
  const baseG = baseWeights?.global || DEFAULT_WEIGHTS.global;
  return {
    ...baseWeights,
    global: {
      ...baseG,
      topCap: Math.max(0, Math.min(6, Math.round(Number(srcG.topCap) || 0))),
      acceptLastDraw: srcG.acceptLastDraw !== false,
      allowConsecutive: srcG.allowConsecutive !== false,
      allowSameTail: srcG.allowSameTail !== false,
      allowSkew: srcG.allowSkew === true,
      extendData: srcG.extendData === true,
      extendedMaxDraws: Math.max(DRAW_LIMIT_BASE, Math.min(DRAW_LIMIT_MAX, parseInt(srcG.extendedMaxDraws, 10) || 500)),
      enabledFeatures: normalizeEnabledFeatures(srcG.enabledFeatures)
    }
  };
}

function resolveWeightsForTag(tag) {
  const t = String(tag || '');
  const activeW = (typeof CVN !== 'undefined' && CVN.weights) ? CVN.weights : DEFAULT_WEIGHTS;
  if (!t || t === 'algo1' || t === 'custom') return { weights: activeW, label: 'Theo Cài đặt', tag: '' };
  const cName = t.startsWith('algo1_custom:') ? t.slice(13) : (t.startsWith('saved:') ? t.slice(6) : '');
  if (cName) {
    const map = loadCustomPresets();
    if (map[cName]) {
      try { return { weights: withGlobalRuntimeFlags(normalizeImportedWeights(map[cName]), activeW), label: cName, tag: 'saved:' + cName }; } catch {}
    }
    return { weights: activeW, label: 'Theo Cài đặt', tag: '' };
  }
  const pm = t.startsWith('algo1_') ? t.slice(6) : t;
  if (ALGO_PRESETS[pm]) return { weights: withGlobalRuntimeFlags(getPresetWeights(pm), activeW), label: ALGO_PRESETS[pm].label, tag: pm };
  return { weights: activeW, label: 'Theo Cài đặt', tag: '' };
}

function refreshPresetSelectOptions() {
  const map = loadCustomPresets(), names = Object.keys(map).sort((a, b) => a.localeCompare(b, 'vi'));
  const escH = s => (typeof Utils !== 'undefined' && Utils.escapeHtml) ? Utils.escapeHtml(s) : String(s || '');
  const escA = s => (typeof Utils !== 'undefined' && Utils.escapeAttr) ? Utils.escapeAttr(s) : String(s || '');
  const algoGrp = document.getElementById('algoCustomPresetsGroup');
  if (algoGrp) {
    const algoSel = document.getElementById('algoSelect'), prev = algoSel?.value || 'algo1';
    algoGrp.innerHTML = names.map(n => `<option value="${escA('algo1_custom:' + n)}">&nbsp;&nbsp;├─ 🧩 ${escH(n)}</option>`).join('');
    algoGrp.style.display = names.length ? '' : 'none';
    if (algoSel) {
      const exists = [...algoSel.options].some(o => o.value === prev);
      algoSel.value = exists ? prev : 'algo1';
    }
  }
  const fltGrp = document.getElementById('feasibleCustomPresetsGroup');
  if (fltGrp) {
    const fltSel = document.getElementById('feasiblePresetSelect'), prev = fltSel?.value || 'custom';
    fltGrp.innerHTML = names.map(n => `<option value="${escA('saved:' + n)}">🧩 ${escH(n)}</option>`).join('');
    fltGrp.style.display = names.length ? '' : 'none';
    if (fltSel) {
      const exists = [...fltSel.options].some(o => o.value === prev);
      fltSel.value = exists ? prev : 'custom';
    }
  }
}

function migrateWeightsDefaults(w) {
  if (!w || typeof w !== 'object' || !w.global) return false;
  const g = w.global;
  const rev = Number(g.defaultsRev) || 1;
  if (rev >= 5) return false;
  if (rev < 3) {
    /* rev 3: mặc định "Nhận" — cho phép tái xuất, liên tiếp, trùng đuôi */
    g.acceptLastDraw = true;
    g.allowConsecutive = true;
    g.allowSameTail = true;
    g.allowSkew = g.allowSkew === true;
    g.extendData = g.extendData === true;
  }
  if (rev < 4) {
    /* rev 4: giới hạn hiệu chỉnh theo 300 kỳ — chỉ thay ô vẫn đang đúng mức mặc định cũ */
    const oldSum5k = { lotto: { min: 0, max: 12 }, mega: { min: 0, max: 14 }, power: { min: 0, max: 14 } };
    const oldTSum = { lotto: { min: 50, max: 130 }, mega: { min: 90, max: 186 }, power: { min: 110, max: 226 } };
    ['lotto', 'mega', 'power'].forEach(t => {
      const cs = g.sumBound5K?.[t], ct = g.ticketSum?.[t];
      if (cs && Number(cs.min) === oldSum5k[t].min && Number(cs.max) === oldSum5k[t].max) g.sumBound5K[t] = { ...DEFAULT_WEIGHTS.global.sumBound5K[t] };
      if (ct && Number(ct.min) === oldTSum[t].min && Number(ct.max) === oldTSum[t].max) g.ticketSum[t] = { ...DEFAULT_WEIGHTS.global.ticketSum[t] };
    });
    if (Number(g.maxSameParity) === 4) g.maxSameParity = 5;
    if (Number(g.maxSameDecade) === 3) g.maxSameDecade = 4;
  }
  /* rev 5: trọng số mô hình tinh chỉnh 300 kỳ — chỉ thay game/spec12 vẫn đang đúng mức cũ */
  const oldGames = {
    lotto: { shortWin: 15, medWin: 50, longWin: 100, kdeBandwidth: 2.0, hawkesAlpha: 0.8, hawkesBeta: 0.15, w1: 1.2, w2: 0.9, w3: 0.6, w4: 1.4, w5: 1.1, w6: 0.8, w7: 0.5, w8: 0.7, minThreshold: 0.45 },
    mega: { shortWin: 15, medWin: 50, longWin: 100, kdeBandwidth: 2.0, hawkesAlpha: 0.8, hawkesBeta: 0.15, w1: 1.1, w2: 0.9, w3: 0.7, w4: 1.4, w5: 1.0, w6: 0.8, w7: 0.5, w8: 0.7, minThreshold: 0.45 },
    power: { shortWin: 15, medWin: 50, longWin: 100, kdeBandwidth: 2.0, hawkesAlpha: 0.8, hawkesBeta: 0.15, w1: 1.1, w2: 0.9, w3: 0.7, w4: 1.4, w5: 1.0, w6: 0.8, w7: 0.5, w8: 0.7, minThreshold: 0.45 }
  };
  const oldSpec12 = { shortWin: 10, medWin: 30, longWin: 80, kdeBandwidth: 1.0, hawkesAlpha: 0.9, hawkesBeta: 0.20, l2Reg: 0.01, w1: 1.0, w2: 0.8, w3: 0.5, w4: 1.2, w5: 1.1, w6: 0.9, w7: 0.6, w8: 0.5, w9: 0.8, minThreshold: 0.45 };
  const sameAs = (obj, ref) => obj && typeof obj === 'object' &&
    Object.keys(ref).every(k => (obj[k] === undefined || Math.abs(Number(obj[k]) - ref[k]) < 1e-9));
  if (w.games && typeof w.games === 'object') {
    ['lotto', 'mega', 'power'].forEach(t => {
      if (sameAs(w.games[t], oldGames[t])) w.games[t] = { ...DEFAULT_WEIGHTS.games[t] };
    });
  }
  if (sameAs(w.spec12, oldSpec12)) w.spec12 = { ...DEFAULT_WEIGHTS.spec12 };
  g.defaultsRev = 5;
  return true;
}

function loadWeights() {
  let w;
  try {
    let raw = localStorage.getItem(WEIGHTS_KEY);
    if (!raw) raw = localStorage.getItem(LEGACY_WEIGHTS_KEY);
    if (!raw && typeof DEFAULT_EXPORTED_CONFIG === 'object' && DEFAULT_EXPORTED_CONFIG?.weights) {
      w = normalizeImportedWeights(DEFAULT_EXPORTED_CONFIG.weights);
    } else if (!raw) {
      w = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS));
    } else {
      const parsed = JSON.parse(raw);
      // Migrate bản lưu cũ TRƯỚC khi chuẩn hóa: normalize luôn gắn defaultsRev của DEFAULT_WEIGHTS
      // nên nếu chạy sau sẽ tưởng đã migrate và bỏ qua.
      const migratedRaw = migrateWeightsDefaults(parsed);
      w = normalizeImportedWeights(parsed);
      if (migratedRaw) { try { saveWeights(w); } catch {} }
    }
  } catch { w = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS)); }
  if (migrateWeightsDefaults(w)) { try { saveWeights(w); } catch {} }
  return w;
}

function saveWeights(w) {
  if (typeof CVN !== 'undefined') CVN._weightsVer = (CVN._weightsVer || 1) + 1;
  try { localStorage.setItem(WEIGHTS_KEY, JSON.stringify(w)); } catch {}
}

window.CVN_TOOLTIP_DATA = {
  chung_convFreq30: { title: 'Tần suất dạng quy đổi (30 kỳ)', explain: 'Số lần mẫu hàng chục (VD: 0 1 2 2 3) của dãy đã xuất hiện trong 30 kỳ quay gần nhất.', effect: 'Nhập một số 0–6 để khớp chính xác, hoặc nhập khoảng (VD: 2–4). Để trống hoặc dùng dấu – để không giới hạn.', recommend: "<span class='hl-green'>Để trống</span> để không giới hạn; có thể thử khoảng 1–3" },
  chung_sumBound5K: { title: 'Tổng biên 5K (Từ – Đến)', explain: 'Tổng số lần xuất hiện trong 5 kỳ gần nhất của tất cả các số trên 1 dãy.', effect: 'Giới hạn độ nóng/lạnh tổng thể của cả dãy số trong 5 kỳ gần nhất.', recommend: "Lotto: <span class='hl-green'>0–8</span> · Mega/Power: <span class='hl-green'>0–9</span> (300 kỳ gần nhất: cao nhất 8–9)" },
  chung_ticketSum: { title: 'Tổng các số trong dãy', explain: 'Tổng cộng giá trị các con số chính trên một dãy vé.', effect: 'Loại bỏ các dãy quá nhỏ hoặc quá lớn bất thường so với phân phối thống kê.', recommend: "Lotto: <span class='hl-green'>42–144</span> · Mega: <span class='hl-green'>66–225</span> · Power: <span class='hl-green'>83–270</span> (phủ 100% kỳ thật của 300 kỳ gần nhất)" },
  g_maxSameParity: { title: 'Tỷ lệ Chẵn / Lẻ tối đa', explain: 'Số lượng tối đa các số cùng tính chẵn hoặc lẻ trong cùng một dãy.', recommend: "Lotto/Mega/Power: <span class='hl-green'>5</span> — mức 4 từng loại oan 15–21% kỳ thật của Mega/Power" },
  g_maxSameTail: { title: 'Cùng đuôi tối đa', explain: 'Số lượng tối đa các số có cùng chữ số tận cùng trong 1 dãy.', recommend: "<span class='hl-green'>2–3</span>" },
  g_maxSameDecade: { title: 'Cùng hàng chục tối đa', explain: 'Số lượng tối đa các số nằm trong cùng một hàng chục khi chưa khoá hàng.', recommend: "<span class='hl-green'>4</span> — khớp mức cao nhất quan sát được trong 300 kỳ gần nhất" },
  g_maxOverlap: { title: 'Trùng tối đa giữa các dãy', explain: 'Số lượng số giống nhau tối đa giữa 2 dãy bất kỳ trong phiên phân tích.', recommend: "<span class='hl-green'>2–3</span>" },
  g_topCap: { title: 'Chặn dồn top', explain: 'Giới hạn số dãy tối đa mà một số có thể xuất hiện trong toàn bộ bộ vé hiện tại. Giúp tránh dồn vé vào vài số điểm cao. 0 = tắt (mặc định).', recommend: "<span class='hl-green'>2–3</span> khi tạo nhiều dãy" },
  g_diversityPenalty: { title: 'Diversity Penalty (Phạt lặp)', explain: 'Giảm trọng số của số đã được chọn vào các dãy trước, giúp bộ vé phủ đều hơn.', formula: "score' = score × (1 - penalty)^used", recommend: "<span class='hl-green'>0.4 – 0.65</span>" },
  g_coverageTarget: { title: 'Mục tiêu phủ số', explain: 'Tỷ lệ tập số nguồn cần phủ khi sinh nhiều dãy.', recommend: "<span class='hl-green'>0.65 – 0.80</span>" },
  g_bestOfN: { title: 'Best-of-N', explain: 'Sinh N dãy ứng viên hợp lệ rồi chọn dãy có tổng điểm cao nhất.', recommend: "<span class='hl-green'>20 – 40</span>" },
  g_bestOfNAttempts: { title: 'Số lần thử / ứng viên', explain: 'Số vòng thử tối đa để tìm 1 ứng viên thoả mãn mọi ràng buộc.', recommend: "<span class='hl-green'>60 – 100</span>" },
  g_maxAttempts: { title: 'Max Attempts (Fallback)', explain: 'Số lần thử tối đa ở vòng dự phòng.', recommend: "<span class='hl-green'>1000 – 2000</span>" },
  g_maxSpecRepeat: { title: 'Max Số ĐB lặp (Lotto)', explain: 'Số lần tối đa 1 số đặc biệt được lặp lại trong cùng 1 bộ 6 hàng.', recommend: "<span class='hl-green'>2</span>" },
  g_twoOptEnable: { title: '2-opt Local Search', explain: 'Hoán đổi từng số trong dãy để tìm tổ hợp điểm cao hơn nhưng vẫn đạt đủ ràng buộc.', recommend: "<span class='hl-green'>Bật</span>" },
  g_twoOptIterations: { title: '2-opt Iterations', explain: 'Số vòng lặp tối ưu cục bộ tối đa cho mỗi ứng viên.', recommend: "<span class='hl-green'>30 – 50</span>" },
  g_seed: { title: 'Seed ngẫu nhiên', explain: 'Đặt 0 để ngẫu nhiên mỗi lần phân tích; đặt >0 để tái lập cố định.', recommend: "<span class='hl-green'>0</span>" },
  g_acceptLastDraw: { title: 'Nhận số kỳ trước (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép các số vừa ra ở kỳ liền trước tiếp tục xuất hiện trong dàn lọc 8F và bộ vé (không bị chặn). TẮT = áp dụng bộ lọc loại trừ, gạch các số vừa ra khỏi kết quả (số Khóa thủ công vẫn được giữ).', recommend: "<span class='hl-green'>Bật</span> để thuật toán tự cân bằng theo liên kết 8F; <span class='hl-yellow'>Tắt</span> nếu muốn ép số mới hoàn toàn." },
  g_allowConsecutive: { title: 'Nhận số liên tiếp (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép dãy có cặp số hơn kém nhau đúng 1 (như 10–11, 21–22) xuất hiện trong kết quả. TẮT = loại mọi ứng viên có ít nhất một cặp liền kề.', recommend: "<span class='hl-green'>Bật</span> để thuật toán chạy chuẩn; <span class='hl-yellow'>Tắt</span> nếu muốn dãy phân tán." },
  g_allowSameTail: { title: 'Nhận trùng đuôi (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép dãy có 2–3 số trùng chữ số đuôi (vd 01–11–21), vẫn tuân thủ giới hạn "Cùng đuôi tối đa" trong Cài đặt. TẮT = loại mọi dãy trùng đuôi.', recommend: "<span class='hl-green'>Bật</span> để giữ đặc trưng tự nhiên; <span class='hl-yellow'>Tắt</span> khi cần tối đa độ phân tán đuôi." },
  g_allowSkew: { title: 'Lệch số (hướng lớn / nhỏ)', explain: 'Mặc định TẮT: bộ sinh giữ liên kết thuật toán chuẩn với dãy cân bằng quanh trung vị. BẬT: mỗi dãy được luân phiên đẩy lệch về phía số lớn hoặc số nhỏ (dạng dãy "lệch cao" / "lệch thấp"), giúp đa dạng cấu trúc — vẫn tuân thủ Khóa số, Hàng chục và Biên 5K.', recommend: "<span class='hl-green'>Bật</span> khi muốn thử cấu trúc cực trị; <span class='hl-yellow'>Tắt</span> cho dãy cân bằng thông thường." },
  g_extendData: { title: 'Mở rộng dữ liệu (giới hạn kỳ đồng bộ)', explain: 'Mặc định TẮT: mỗi lần đồng bộ chỉ giữ tối đa 350 kỳ gần nhất cho mỗi đài để ứng dụng nhẹ và nhanh. BẬT: cho phép nhập số kỳ tối đa (350–3000) — dữ liệu khi nhập tay, gộp file hoặc Web→data sẽ được giữ tới giới hạn này.', recommend: "<span class='hl-green'>Tắt</span> cho thiết bị yếu; <span class='hl-yellow'>Bật</span> khi cần phân tích chuỗi dài hơn 350 kỳ." },
  g_enabledFeatures: { title: 'Bật / Tắt từng đặc trưng F1–F8', explain: 'Cho phép bật hoặc tắt độc lập từng đặc trưng (15K, 50K, 100K, KDE, Hawkes, Markov 1–2, Co-oc). Đặc trưng bị tắt sẽ nhận trọng số 0 trong cả Lọc 8F, Hòa trộn 3 Cực và Tối ưu PSO.', recommend: "Bật ít nhất 1 đặc trưng; tắt các đặc trưng nhiễu nếu muốn thử nghiệm chiến lược riêng." },

  shortWin: { title: 'Cửa sổ ngắn hạn (F1)', explain: 'Số kỳ gần nhất đo tốc độ xuất hiện tức thời (nóng/nguội ngắn hạn).', recommend: "Lotto: <span class='hl-green'>10</span> · Mega/Power: <span class='hl-green'>15</span> (Gần: 10–12) — Lồng 12: 8" },
  medWin: { title: 'Cửa sổ trung hạn (F2)', explain: 'Số kỳ đo xu hướng trung hạn.', recommend: "Lotto: <span class='hl-green'>50</span> · Mega: <span class='hl-green'>60</span> · Power: <span class='hl-green'>35</span> — Lồng 12: 40" },
  longWin: { title: 'Cửa sổ dài hạn (F3)', explain: 'Số kỳ đo baseline tần suất dài hạn.', recommend: "Lotto/Power: <span class='hl-green'>120</span> · Mega: <span class='hl-green'>100</span> (Xa: 110–140) — Lồng 12: 80" },
  kdeBandwidth: { title: 'KDE Bandwidth (F4)', explain: 'Độ mịn h của nhân Gaussian khi ước lượng hàm mật độ xác suất gap của từng số.', formula: 'KDE(g) = Σ exp(-(g - g_j)² / (2·bw²)) / (N·bw·√2π)', recommend: "Lotto: <span class='hl-green'>2.0</span> · Mega/Power: <span class='hl-green'>1.5</span> (Xa: 2.0–2.4) — Lồng 12: 1.0" },
  hawkesAlpha: { title: 'Hawkes α (Kích thích)', explain: 'Mức tăng cường độ tức thời ngay sau mỗi lần số xuất hiện.', formula: 'λ(t) = Σ α · exp(-β · (t_j - t))', recommend: "Lotto: <span class='hl-green'>0.8</span> · Mega/Power: <span class='hl-green'>0.6</span> (Gần/Xa: 1.0–1.1) — Lồng 12: 0.9" },
  hawkesBeta: { title: 'Hawkes β (Tốc độ tắt dần)', explain: 'Tốc độ suy giảm cường độ burst theo số kỳ trôi qua.', recommend: "Mặc định <span class='hl-green'>0.22</span> (Xa/Power: 0.15) — Lồng 12: 0.20" },
  w1: { title: 'w₁ · F1_FREQ_S (Ngắn hạn)', explain: 'Trọng số đặc trưng tần suất ngắn hạn ∈ [-5, +5]. Giá trị âm đảo logic để ưu tiên số ít ra gần đây.', recommend: "<span class='hl-green'>−2.6 … 3.3</span> (Cân bằng: −0.7…0.95 · Gần: 2.1–3.3)" },
  w2: { title: 'w₂ · F2_FREQ_M (Trung hạn)', explain: 'Trọng số đặc trưng tần suất trung hạn ∈ [-5, +5].', recommend: "<span class='hl-green'>−1.4 … 2.0</span> (Cân bằng: −0.9…−0.25 · Gần: lên 2.0)" },
  w3: { title: 'w₃ · F3_FREQ_L (Dài hạn)', explain: 'Trọng số đặc trưng baseline dài hạn ∈ [-5, +5].', recommend: "<span class='hl-green'>−1.25 … 2.35</span> (Cân bằng: 0.75–1.7 · Xa: cao nhất)" },
  w4: { title: 'w₄ · F4_KDE_GAP (Mật độ Gap)', explain: 'Trọng số mật độ KDE tại gap hiện tại của riêng từng số. Bắt số regular (1 đỉnh) và burst (đa đỉnh).', recommend: "<span class='hl-green'>−0.7 … 3.0</span> (Xa: 1.65–3.0 để bắt nhịp KDE)" },
  w5: { title: 'w₅ · F5_HAWKES (Cường độ Burst)', explain: 'Trọng số mô hình tự kích thích Hawkes. Âm để ép số lạnh (dormant), dương để bắt chuỗi bùng nổ.', recommend: "<span class='hl-green'>−3.4 … 3.35</span> (âm = số lạnh · Gần/Mega: lên 3.35)" },
  w6: { title: 'w₆ · F6_MARKOV_1', explain: 'Xác suất có điều kiện P(số i ra | kỳ trước có i) hoặc chuyển tiếp bậc 1 từ kỳ vừa ra.', recommend: "<span class='hl-green'>−0.7 … 2.6</span> (Markov: 1.6–2.6)" },
  w7: { title: 'w₇ · F7_MARKOV_2', explain: 'Xác suất chuỗi P(số i ra | 2 kỳ trước đều có i) để bắt streak liên hoàn.', recommend: "<span class='hl-green'>−1.8 … 2.95</span> (Markov: 2.1–2.95)" },
  w8: { title: 'w₈ · F8_COOC_LAST', explain: 'Mức độ đồng xuất hiện (co-occurrence) chuẩn hóa của số i với các số vừa nổ ở kỳ gần nhất.', recommend: "<span class='hl-green'>−1.3 … 3.05</span> (Markov: 2.25–3.05)" },
  minThreshold: { title: 'Ngưỡng lọc tối thiểu', explain: 'Tỷ lệ chuẩn hóa giữ số vào danh sách khả thi (luôn giữ tối thiểu 14 số Top đầu).', recommend: "<span class='hl-green'>0.40 – 0.55</span>" },

  spec12_l2Reg: { title: 'Lồng 12 số · L2 Regularization', explain: 'Phạt trọng số lớn penalty = l2Reg × Σ(w²) để tránh overfit trên không gian 12 số.', recommend: "<span class='hl-green'>0.01</span>" },
  pso_swarm: { title: 'PSO Swarm Size (100–200)', explain: 'Số lượng hạt trong bầy đàn PSO tối ưu đồng thời bộ trọng số.', recommend: "<span class='hl-green'>120 – 160</span>" },
  pso_evals: { title: 'Budget / Kỳ (2–5 triệu)', explain: 'Tổng số lần đánh giá tối đa mỗi kỳ (vượt ngưỡng nếu chưa đạt 5/5 sẽ tự reset bầy chạy tiếp).', recommend: "<span class='hl-green'>2,000,000 – 5,000,000</span>" },
  uiThemeMode: { title: 'Chế độ Giao diện hiển thị', explain: 'Cho phép chuyển linh hoạt giữa 3 tông hiển thị: Tối (Neon Obsidian), Hòa trộn (Khung điều khiển Sáng + Ma trận/Biểu đồ Tối giữ nguyên độ tương phản cao) và Sáng (Toàn bộ nền sáng dễ nhìn ban ngày).', effect: 'Tự động đồng bộ 5 màu bảng chọn ma trận theo tông tương ứng và lưu vào bộ nhớ cục bộ lẫn file Sao lưu.', recommend: "<span class='hl-green'>Hòa trộn</span> nếu dùng ban ngày nhưng muốn soi ma trận/biểu đồ tối rõ nét." },
  fltPeriod: { title: 'Số kỳ lọc quá khứ (8F)', explain: 'Số lượng kỳ quay gần nhất dùng làm tập dữ liệu để tính toán 8 đặc trưng (F1–F8), KDE Gap và Hawkes Intensity.', effect: 'Kỳ ngắn (30–50) nhạy với biến động mới; kỳ trung/dài (100–200) ổn định cho KDE & Markov.', recommend: "<span class='hl-green'>100 kỳ</span> cho độ ổn định chuẩn." },
  fltPreset: { title: 'Nhánh trọng số Lọc 8F', explain: 'Chọn trực tiếp bộ trọng số áp dụng khi bấm ⚡ LỌC mà không làm hỏng cấu hình cá nhân đang chỉnh trong Cài đặt.', effect: 'Hỗ trợ 5 preset chuẩn (Cân bằng, Gần/Burst, Xa/Số lạnh, Hòa trộn 3 Cực, Markov) cùng các Preset cá nhân đã lưu.', recommend: "Thử <span class='hl-green'>Cân bằng</span> hoặc <span class='hl-green'>Hòa trộn 3 Cực</span> để phủ đều nhóm." },
  fltFollowup: { title: 'Cặp đi cùng & Top 5 Xu hướng', explain: 'Khi bấm vào một số khả thi ở bảng/lưới, hệ thống thống kê các số hay xuất hiện cùng hoặc theo sau ngay kỳ kế tiếp.', effect: 'Giúp chọn nhanh cặp ghép khóa số chính trước khi bấm 📥 NẠP ra bảng khóa.', recommend: "Ưu tiên ghép 1–2 số có tỷ lệ đi cùng cao vào khung Khóa." },
  convSearchInputs: { title: 'Tìm theo mẫu hàng chục & QĐ', explain: 'Tra cứu nhanh các mẫu phân bổ hàng chục (VD: 0-1-2-2-3) và xem tần suất xuất hiện trong biên kỳ đang chọn hoặc 30 kỳ gần nhất.', effect: 'Bấm trực tiếp một dòng mẫu hoặc chip Top 5 để khóa nhanh vào thanh Hàng chục & QĐ 30K.', recommend: "Nên chọn các mẫu xuất hiện đều 1–3 lần/30 kỳ." },
  trendHawkesInfo: { title: 'Hawkes Intensity λ(t)', explain: 'Đo cường độ tự kích thích của một số sau mỗi lần xuất hiện. Đỉnh nhọn biểu thị chuỗi xuất hiện dồn dập (BURST).', formula: 'λ(t) = Σ α · exp(-β · Δt)', effect: 'Khi λ(t) vượt ngưỡng trung bình kèm chu kỳ đều, khả năng duy trì nhịp ngắn hạn cao.', recommend: "Đọc kết hợp với phân loại REGULAR / BURST / DORMANT." },
  trendKdeInfo: { title: 'KDE Gap Distribution', explain: 'Ước lượng mật độ xác suất theo khoảng cách giữa các lần về (Gap) của riêng con số đó. Đường đứt đứng là Gap hiện tại.', effect: 'Nếu đường đứt đứng đang nằm đúng đỉnh cong KDE, con số đang tiến sát nhịp rơi quen thuộc của chính nó.', recommend: "Chọn các số có 1 đỉnh KDE rõ (REGULAR) khi muốn đánh đều." },
  trendMomentumInfo: { title: 'Dòng chảy tiềm năng (hiện tại → +3 kỳ)', explain: 'Vẽ quỹ đạo xác suất ước lượng của 6 số có đà cao nhất qua 3 kỳ tới theo Markov B1–B2 kết hợp điểm 8F. Điểm sáng chạy dọc nét đứt cho biết hướng dịch chuyển.', effect: 'Dùng để hình dung số nào đang nhích lên hoặc hạ nhiệt theo mô hình — mang tính tham khảo thống kê, không dự báo kết quả quay.', recommend: "Kết hợp với Heatmap và bảng Z-score; tránh xem đây là căn cứ chắc chắn để chọn số." },
  trendHeatmapInfo: { title: 'Heatmap Ma trận Dự báo Kỳ tới', explain: 'Tổng hợp trực quan điểm nóng kỳ tới của toàn bộ 35/45/55 (hoặc 12 ĐB) số dưới 3 góc nhìn: Tổng hợp, Hawkes λ và KDE Chu kỳ.', effect: 'Bấm trực tiếp một ô trên Heatmap để soi biểu đồ Hawkes & KDE chi tiết hoặc 🔒 khóa nhanh số đó.', recommend: "Dùng để rà nhanh vùng chục nào đang tập trung mật độ nóng." },
  trendL12Info: { title: 'Lồng 12 Số (9F + L2 + Markov 12×12)', explain: 'Kiến trúc chuyên biệt cho riêng 12 số đặc biệt Lotto 5/35 gồm 9 đặc trưng + chuẩn hóa L2=0.01 tránh overfit + kiểm chứng chéo 80/20.', effect: 'Cung cấp Heatmap 12×30 kỳ, Sunburst tần suất 12 số và Ma trận chuyển trạng thái Markov 12×12.', recommend: "Thường xuyên chạy Đánh giá CV 80/20 để kiểm tra bộ trọng số lồng 12." },
  optMethod: { title: 'Thuật toán Tối ưu tổ hợp (CVN 8F)', explain: 'Ghép dàn số nguồn bằng điểm 8F mới nhất (F1–F8, KDE, Hawkes, Markov và Co-occurrence), sau đó quy đổi thành cấu trúc bộ đơn qua bộ chọn ít trùng đám đông.', effect: 'Phù hợp khi đã lọc được dàn 10–18 số và muốn tạo các bộ số chuẩn để lưu hoặc thử nghiệm.', recommend: "<span class='hl-green'>CVN 8F + tối ưu dàn</span> cho luồng thống nhất với phần Lọc số." }
};
