// Quy tắc xếp nhãn, dùng chung cho trang (overview.js), lượt cập nhật (update.mjs) và tin nhắn (notify.mjs).
(()=>{
const DAY=864e5,iso=t=>new Date(t*1000).toISOString().slice(0,10);
// Thay đổi nhỏ hơn mức này coi là trung tính (cùng đơn vị với từng thẻ).
const quiet={cot:5000,vix:2,dxy:.2,real:.03,cpi:.05,un:.05,jobs:25,etf:10,cb:5,pboc:1,fed:3};
// Hướng tác động đến vàng: 1 có lợi, -1 bất lợi, 0 trung tính, undefined khi thiếu số liệu.
function side(k,x,delta){
 const f={cot:delta,vix:x>=20?delta:0,dxy:-delta,real:-delta,cpi:-delta,un:delta,jobs:-delta,fed:delta,etf:x,cb:x,pboc:x}[k];
 return Number.isFinite(f)?Math.abs(f)>=quiet[k]-1e-9?Math.sign(f):0:undefined
}
const average=(a,n)=>{let s=0;return a.map((r,i)=>{s+=r[1]-(i>=n?a[i-n][1]:0);return i<n-1?null:s/n})};
const trend=(x,m50,m200)=>[m50,m200].filter(v=>x>v).length-1;
// Giá đóng cửa ngày. Chuỗi d0..d3 chỉ có phiên đã đóng cửa.
const closes=(m,i)=>m['d'+i]?.length?m['d'+i].map(r=>[iso(r[0]),r[4]]):undefined;
const flows=o=>Object.entries(o||{}).sort(([a],[b])=>a.localeCompare(b)).map(([d,[x]])=>[d,x]);
const nets=m=>(m.cot||[]).map(([d,long,short])=>[d,long-short]);
// Nhãn của mọi yếu tố tại thời điểm hiện tại.
function sides(m,db){
 const gold=closes(m,0)||db.gold||[],out={};
 if(gold.length>200)out.trend=trend(gold.at(-1)[1],average(gold,50).at(-1),average(gold,200).at(-1));
 const pick=(a,b)=>a.length?a:b||[],all={dxy:closes(m,2)||db.dxy,real:db.real,vix:m.vix,cot:nets(m),cpi:db.cpi,un:db.un,jobs:db.jobs,etf:pick(flows(db.fundFlow),db.etf),cb:pick(flows(db.bankFlow),db.cb)};
 for(const [k,a] of Object.entries(all)){if(!(a?.length>1))continue;const s=side(k,a.at(-1)[1],a.at(-1)[1]-a.at(-2)[1]);if(s!==undefined)out[k]=s}
 const f=m.fedOdds?.rows;if(f?.length>1)out.fed=side('fed',0,-(f.at(-1)[1]-f.at(-2)[1])*400);
 return out
}
// Các mốc giá và ADR: trung bình của (cao nhất - thấp nhất) 14 phiên gần nhất.
function levels(m){
 const done=m.d0||[];if(!(done.length>20))return;
 const [day,,top,bottom,p]=done.at(-1);
 const high=a=>Math.max(...a.map(r=>r[2])),low=a=>Math.min(...a.map(r=>r[3])),year=done.filter(r=>r[0]>=day-365*86400),gold=closes(m,0);
 const adr=n=>done.slice(-n).reduce((s,r)=>s+r[2]-r[3],0)/n,marks=[['Đỉnh 1 năm',high(year)],['Đáy 1 năm',low(year)],['Đỉnh 20 phiên',high(done.slice(-20))],['Đáy 20 phiên',low(done.slice(-20))]];
 for(const n of [50,200])if(gold.length>=n)marks.push(['Trung bình '+n+' phiên',average(gold,n).at(-1)]);
 const merged=[];
 for(const [name,v] of marks.sort((a,b)=>b[1]-a[1])){const same=merged.find(x=>Math.abs(x[1]-v)<.05);if(same)same[0]+=' · '+name.toLowerCase();else merged.push([name,v])}
 return {price:p,day:iso(day),marks:merged,adr:adr(14),adr5:adr(5),high:top,low:bottom}
}
// Kiểm tra nhãn: tỷ lệ vàng cao hơn sau 5 phiên. Chuỗi ngày và tuần tính lại từ lịch sử,
// yếu tố còn lại dùng nhật ký db.log. Chỉ dùng số liệu đã công bố tại ngày đó.
function trust(m,db,ahead=5){
 const g=closes(m,0)||[],m50=average(g,50),m200=average(g,200);
 const past=(k,a,lag)=>{let i=-1;const src=a||[];return g.map(([d])=>{const until=new Date(Date.parse(d)-lag*DAY).toISOString().slice(0,10);while(i+1<src.length&&src[i+1][0]<=until)i++;return i<1?undefined:side(k,src[i][1],src[i][1]-src[i-1][1])})};
 const log=k=>g.map(([d])=>db.log?.[d]?.[k]);
 const series={trend:g.map((r,i)=>m200[i]===null?undefined:trend(r[1],m50[i],m200[i])),dxy:past('dxy',(m.d2||[]).map(r=>[iso(r[0]),r[4]]),0),real:past('real',db.real,1),cot:past('cot',nets(m),3),vix:past('vix',m.vix,0),fed:log('fed'),cpi:log('cpi'),un:log('un'),jobs:log('jobs'),etf:log('etf'),cb:log('cb')};
 const rate=want=>{let n=0,up=0;for(let i=199;i<g.length-ahead;i++)if(want(i)){n++;if(g[i+ahead][1]>g[i][1])up++}return {n,up:n?Math.round(up/n*100):null}};
 return {base:rate(()=>true),rows:Object.entries(series).map(([k,s])=>{
 // Số liệu tháng lặp lại nhiều phiên liền nên cần mẫu dài hơn.
 const need=['cpi','un','jobs','etf','cb'].includes(k)?250:60,good=rate(i=>s[i]===1),bad=rate(i=>s[i]===-1);
 return {k,good,bad,ok:good.n>=need&&bad.n>=need,logged:['fed','cpi','un','jobs','etf','cb'].includes(k)?Object.values(db.log||{}).filter(x=>x[k]!==undefined).length:null}
 })}
}
// Ngày chính thức nằm trong schedule.json, giờ New York.
const official=[['jobs','Việc làm Mỹ · Nonfarm','08:30',/non-?farm|unemployment rate|hourly earnings/i],['cpi','Lạm phát CPI Mỹ','08:30',/\bCPI\b/i],['fed','Quyết định lãi suất Fed','14:00',/federal funds|FOMC (statement|press|economic)/i]];
function newYork(day,time){
 const guess=Date.parse(day+'T'+time+'Z'),hour=+new Date(guess+5*36e5).toLocaleString('en-US',{timeZone:'America/New_York',hour:'2-digit',hourCycle:'h23'});
 return guess+(hour===+time.slice(0,2)?5:4)*36e5
}
function calendar(m,now){
 const feed=m.events||[];
 // Sự kiện cùng loại trong lịch tuần tự động được ưu tiên để không hiện trùng.
 const planned=official.flatMap(([key,title,time,re])=>(m.schedule?.[key]||[]).map(d=>[newYork(d,time),title]).filter(([t])=>!feed.some(e=>re.test(e[1])&&Math.abs(e[0]-t)<7*DAY)));
 return [...feed,...planned].filter(([t])=>t>now).sort((a,b)=>a[0]-b[0]).slice(0,6).map(([t,title,...r])=>[t,title.replace('FOMC Meeting Minutes','Biên bản họp FOMC'),...r])
}
// Câu kết luận, dùng cho ô Nhận định và tin Telegram.
const verdict=(way,up,down)=>'Vàng '+(way>0?'trong xu hướng tăng':way<0?'trong xu hướng giảm':'chưa rõ xu hướng')+', '+(up>down?'nhiều yếu tố có lợi hơn':up<down?'nhiều yếu tố bất lợi hơn':'các yếu tố đang cân bằng')+' ('+up+' có lợi, '+down+' bất lợi)';
globalThis.rules={side,average,trend,closes,nets,sides,levels,trust,calendar,verdict}
})();
