// Lọc tin và gắn mức ảnh hưởng theo từ khóa. d: 1 tăng, -1 giảm, 0 hai chiều. l: 3 mạnh, 2 vừa, 1 nhẹ.
const us=/\bFed\b|FOMC|(?<!thẩm )Mỹ(?! phẩm| thuật| Đình| Tho)|Trump/;
const abroad=/\bECB\b|châu Âu|\bBoJ\b|Nhật Bản|\bBoE\b|Trung Quốc|toàn cầu|thế giới/;
const negated=/không(?! kích)|chưa|bác bỏ|phủ nhận|hoãn|khó |ngừng áp|dỡ bỏ/i;
const tentative=/giục|kêu gọi|muốn|đòi|sức ép|dự báo|dự đoán|kỳ vọng|có thể|cân nhắc|dọa|đề xuất|khả năng/i;
const mixed={gold:[0,0],usd:[0,0]};
const topics=[
 ['Lãi suất',/lãi suất|\bFed\b|nới lỏng tiền tệ/i,t=>{
 if(!us.test(t)||negated.test(t))return mixed;
 const cut=/(giảm|hạ) (mạnh )?lãi suất|nới lỏng/i.test(t),hike=/(tăng|nâng) (mạnh )?lãi suất|thắt chặt/i.test(t);
 if(cut===hike)return mixed;
 const l=tentative.test(t)?1:/\bFed\b/.test(t)?3:2;
 return {gold:[cut?1:-1,l],usd:[cut?-1:1,l]}
 }],
 ['Lạm phát & việc làm',/lạm phát|CPI|thất nghiệp|bảng lương/i,t=>{
 if(!us.test(t)||negated.test(t))return mixed;
 const up=/tăng|nóng|vượt|cao/i.test(t),down=/giảm|hạ nhiệt|chậm lại|thấp/i.test(t);
 if(up===down)return mixed;
 const easing=/thất nghiệp/i.test(t)?up:down;
 return {gold:[easing?1:-1,2],usd:[easing?-1:1,2]}
 }],
 ['Dầu',/OPEC|Hormuz|phong tỏa|nguồn cung dầu|cắt giảm sản lượng|cấm vận dầu|giá dầu/i,t=>
 /phong tỏa|đóng cửa.*Hormuz/i.test(t)&&!negated.test(t)&&!/dỡ|chấm dứt|an toàn/i.test(t)?{gold:[1,3],usd:[1,1]}:mixed],
 ['Thương mại',/thuế quan|áp thuế|chiến tranh thương mại|cấm xuất khẩu|hạn chế xuất khẩu|kiểm soát xuất khẩu|cấm bán chip/i,t=>
 negated.test(t)||/giảm|miễn|thỏa thuận|đàm phán/i.test(t)?mixed:{gold:[1,tentative.test(t)?1:2],usd:[0,0]}],
 ['Địa chính trị',/ngừng bắn|không kích|tấn công.*(Iran|Nga|Ukraine|Israel)|eo biển Đài Loan|trừng phạt|đàm phán.*(Iran|Ukraine)/i,t=>{
 const up=/không kích|tấn công|tập kích|leo thang|trừng phạt/i.test(t),down=/ngừng bắn|đàm phán|hòa đàm/i.test(t);
 if(up===down||negated.test(t))return mixed;
 const l=up&&/Iran|Đài Loan|Israel/.test(t)?3:up?2:1;
 return {gold:[up?1:-1,l],usd:[up?1:-1,1]}
 }],
 ['Vàng & ngân hàng',/dự trữ vàng|nhập khẩu vàng|quản lý.*vàng|ngân hàng.*phá sản|khủng hoảng tài chính/i,t=>
 negated.test(t)?mixed:/phá sản|khủng hoảng/i.test(t)||/dự trữ vàng/i.test(t)&&/tăng|mua/i.test(t)&&!/giảm|bán/i.test(t)?{gold:[1,2],usd:[0,0]}:mixed]
];
export function classify(title){
 // Tin lãi suất, lạm phát trong nước không tác động trực tiếp lên USD và vàng thế giới.
 const hit=topics.find((r,i)=>r[1].test(title)&&(i>1||us.test(title)||abroad.test(title)));
 return hit&&{topic:hit[0],...hit[2](title)}
}
