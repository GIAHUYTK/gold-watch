# Kim chỉ nam — Vàng & kinh tế vĩ mô

Xem trang qua GitHub Pages. Để xem tại máy, chạy `python3 -m http.server -d docs` rồi mở http://localhost:8000. Mở trực tiếp docs/index.html sẽ thiếu bảng giá, biểu đồ chính, tin và lịch vì trình duyệt chặn tải market.json. Không cần cài thư viện.

Khi sửa giao diện, sửa index.html, rules.js, overview.js, overview.css ở thư mục gốc. update.mjs chép đè các file này vào docs.

## Đưa lên GitHub Pages

1. Giải nén. Tạo repository trống trên GitHub. Nếu dùng GitHub Free cá nhân, chọn Public khi bạn muốn công khai mã và dữ liệu. Kiểm tra quyền phân phối dữ liệu của các nhà cung cấp trước khi công bố.
2. Đưa toàn bộ nội dung thư mục vào gốc repo, gồm cả .github/workflows/update.yml, docs, README.md và update.mjs. Có thể dùng GitHub Desktop hoặc chạy trong thư mục vừa giải nén, thay USER và REPO.

~~~sh
git init -b main
git add .
git commit -m "Gold dashboard"
git remote add origin https://github.com/USER/REPO.git
git push -u origin main
~~~

3. Settings → Pages → Build and deployment → Source → GitHub Actions.
4. Actions → Market data → Run workflow → main. Sau khi chạy thành công, xem địa chỉ trong Settings → Pages. Thường là https://USER.github.io/REPO/
5. Lịch chạy mỗi ngày lúc 06:17 giờ Việt Nam, sau khi phiên New York đóng cửa, và lượt dự phòng 07:47. Mỗi lượt tải lại toàn bộ dữ liệu. FRED, ETF, ngân hàng trung ương và Trung Quốc tải một lần mỗi ngày. Muốn có số liệu sớm hơn thì bấm Run workflow. Cho phép Actions ghi vào nhánh mặc định để lưu lịch sử. Nếu nhánh được bảo vệ, cần điều chỉnh quy trình ghi dữ liệu. Xem nhật ký Actions khi bị lỗi. Lịch có thể trễ và có thể bị GitHub tạm dừng khi repo công khai không hoạt động lâu.

## Nguồn và cách đọc

- Yahoo Finance GC=F, CL=F, DX-Y.NYB. Chỉ dùng nến ngày của phiên đã đóng cửa lúc 17:00 giờ New York. Giá USD của hợp đồng tương lai vàng và WTI, không phải vàng giao ngay, SJC hay Brent. Chuyển hợp đồng có thể gây bước nhảy.
- FRED DFII10 theo ngày. CPIAUCNS tính % thay đổi 12 tháng, UNRATE theo %, PAYEMS lấy chênh lệch tháng tính bằng nghìn. Dữ liệu tháng có thể được sửa đổi. Trục ngày dùng kỳ thống kê. Điểm thiếu được bỏ qua, đường nối qua khoảng trống.
- World Gold Council Gold Demand Trends, bảng cung cầu theo quý. ETF gồm sản phẩm tương tự, NHTW gồm các tổ chức chính thức khác. Mỗi lần đọc 5 quý và tích lũy lịch sử. Nguồn web có thể đổi cấu trúc hoặc hạn chế tải. Kiểm tra ngày cuối mỗi biểu đồ. Khi tải lỗi, giữ dữ liệu cũ nếu có.
- Khung T là tháng, N là năm, tính lùi từ điểm mới nhất mỗi chuỗi ngày. Biểu đồ tháng hiện tối đa 24 điểm, quý tối đa 8. Số thay đổi là chênh lệch so với điểm liền trước, đpt là điểm phần trăm.
- Xác suất lãi suất Fed tính từ giá hợp đồng tương lai Fed Funds 30 ngày (ZQ) trên Yahoo theo phương pháp của CME: so lãi suất trước và sau cuộc họp gần nhất, mỗi bước 0,25 điểm phần trăm. Đây là ước tính, có thể lệch FedWatch vài điểm.
- Xu hướng vàng so giá với trung bình 50 và 200 phiên của GC=F. Chuỗi hợp đồng tương lai có bước nhảy khi chuyển kỳ hạn. Đỉnh và đáy 1 năm tính theo giá cao nhất, thấp nhất trong phiên.
- Bạc SI=F và VIX từ Yahoo Finance, giá đóng cửa ngày.
- Quỹ đầu cơ lấy từ báo cáo COT của CFTC, nhóm Managed Money, chỉ hợp đồng tương lai, vàng COMEX (mã 088691). Mua ròng bằng vị thế mua trừ vị thế bán. Báo cáo hằng tuần, công bố chậm vài ngày.
- Vàng của Trung Quốc lấy từ bảng Official Reserve Assets của SAFE, đơn vị vạn ounce đổi ra tấn. Lượng mua là chênh lệch giữa hai tháng liền nhau. Tháng thiếu trong bảng nguồn được bỏ qua.
- ETF và ngân hàng trung ương theo tháng đọc từ bài báo cáo tháng của WGC. Khi bài ETF không ghi rõ mức thay đổi trong tháng, lấy chênh lệch tổng nắm giữ hai tháng liền nhau, có thể lệch 1 đến 2 tấn do WGC điều chỉnh số cũ.
- Ngưỡng trung tính của từng yếu tố nằm trong biến `quiet` ở rules.js, dùng chung cho trang và update.mjs. Ô Nhận định ghép câu theo quy tắc, đếm các nhãn và không tính trọng số. PBoC không được đếm vì đã nằm trong số ngân hàng trung ương.
- ADR là trung bình của (cao nhất trừ thấp nhất) mỗi phiên GC=F, tính trên 14 phiên đã đóng cửa gần nhất.
- Bảng độ tin cậy so nhãn với giá vàng sau 5 phiên. Xu hướng, USD, lợi suất thực, COT và VIX tính lại từ lịch sử. Fed, CPI, việc làm, thất nghiệp, ETF và ngân hàng trung ương dùng nhật ký `log` trong docs/data.js, ghi mỗi phiên khi update.mjs chạy.
- Mỗi dòng trong phần Vĩ mô bấm được để xem biểu đồ lớn, giải thích và liên kết nguồn.
- Nút Hỏi AI ghép vai trò chuyên gia, số liệu đang hiển thị và câu hỏi thành một đoạn văn bản, chép vào bộ nhớ tạm rồi mở claude.ai để người dùng tự dán. Trang không gọi API, không cần khóa và không tự gửi gì. Sửa nội dung trong hàm `prompt` ở overview.js.
- Sticker Vàng và USD ở phần tin được xếp bằng từ khóa trong tiêu đề (news.mjs), chỉ để tham khảo. Tin không rõ chiều ghi 2 chiều.
- Nút Dữ liệu thủ công ở cuối trang cho phép nhập đồng thuận CPI, NFP. Mỗi dòng dùng dấu phẩy phân cách, dấu chấm thập phân. Ví dụ minh họa cú pháp, không phải số liệu thị trường:

~~~text
cpi,2026-11-01,3.5
jobs,2026-11-01,50
~~~

CPI và jobs là tháng thống kê và dự báo trước công bố. Thẻ chỉ so sánh dự báo với kỳ mới nhất, có thể khác số công bố lần đầu. Dữ liệu nhập tay lưu bằng localStorage riêng từng trình duyệt và địa chỉ trang. Sao chép nội dung ô nhập để chuyển máy.

Chạy node update.mjs với Node.js 22 trở lên để tải lại tại máy. Không cần API key. Trang tĩnh cần tải lại để xem bản mới.

## Tin tóm tắt qua Telegram

notify.mjs gửi một tin sau mỗi phiên: giá, DXY, ADR, POC, kháng cự và hỗ trợ khung H4, tin và lịch sắp tới. Không gửi khi nến ngày lệch giá theo giờ. Lượt đưa code lên không gửi. Bấm Run workflow thì luôn gửi, dùng để thử.

1. Trong Telegram, nhắn @BotFather, gửi /newbot và làm theo để lấy token.
2. Trên GitHub: Settings → Secrets and variables → Actions → New repository secret, tên TELEGRAM_TOKEN, dán token. Không ghi token vào code vì kho công khai.
3. Nhắn cho bot một tin bất kỳ, rồi Actions → Market data → Run workflow. Bot trả lời mã chat của bạn.
4. Tạo secret thứ hai tên TELEGRAM_CHAT với mã chat đó, rồi Run workflow lần nữa để nhận tin đầu tiên.

5. Muốn dùng giá vàng giao ngay XAU/USD: lấy mã miễn phí ở twelvedata.com, lưu thành secret TWELVE_KEY. Khi thiếu mã hoặc lỗi, tin dùng giá COMEX và ghi rõ.

Xóa hai secret Telegram để ngừng gửi.

Cách tính trong h4.mjs. Nến H4 tính từ 18:00 giờ New York. ADR là trung bình cao nhất trừ thấp nhất của 14 nến. POC là mức giá có khối lượng COMEX lớn nhất trong 30 nến, bước 2 USD, cộng chênh lệch giữa giá giao ngay và COMEX. Kháng cự và hỗ trợ gom các đỉnh, đáy của 180 nến thành vùng rộng tối đa 0,6 ADR.

Phiên Á 18:00–03:00, Âu 03:00–08:00, Mỹ 08:00–17:00 giờ New York. Bias gồm 6 yếu tố bỏ phiếu, chênh dưới 2 phiếu là trung lập. Kịch bản chờ ở vùng H4 gần nhất theo bias, cắt lỗ ngoài vùng nửa ADR, chốt lời ở 1R và 2R, hết ngày thì đóng. Kết quả được chấm theo mức 2R bằng nến 1 giờ, chưa trừ phí, và lưu ở `plans` trong docs/data.js. Thử trên 547 phiên COMEX (8/2024–12/2026): bias không đoán được hướng phiên tốt hơn ngẫu nhiên; 282 kịch bản khớp, trung bình +0,13R, sai số 0,15R, nên chưa đủ để kết luận có lãi.

## Lịch kinh tế

Lịch tuần lấy tự động từ Forex Factory. Ngày công bố việc làm, CPI và quyết định của Fed nằm trong schedule.json (giờ New York), cũng dùng để tính xác suất Fed. Mỗi cuối năm cần thêm ngày của năm sau từ [BLS](https://www.bls.gov/schedule/) và [Fed](https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm).
