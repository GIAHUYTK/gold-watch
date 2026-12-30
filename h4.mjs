// Phân tích khung H4 cho tin Telegram: ADR, POC, kháng cự và hỗ trợ.
const hour=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',hour:'2-digit',hourCycle:'h23'});
// Nến H4 tính từ lúc mở phiên 18:00 giờ New York.
const start=t=>Math.floor(t/3600)*3600-((+hour.format(t*1000)+6)%24%4)*3600;
export function h4(rows,now){
 const m=new Map();
 for(const [t,o,h,l,c] of rows){const k=start(t),b=m.get(k);m.set(k,b?[k,b[1],Math.max(b[2],h),Math.min(b[3],l),c]:[k,o,h,l,c])}
 return [...m.values()].filter(b=>(b[0]+14400)*1000<=now).sort((a,b)=>a[0]-b[0])
}
// Mức giá có khối lượng lớn nhất. Khối lượng mỗi nến 5 phút chia đều từ giá thấp nhất đến cao nhất, bước 2 USD.
export function poc(rows,from,step=2){
 const v=new Map();
 for(const [t,,h,l,,volume] of rows){if(t<from||!volume)continue;const a=Math.floor(l/step),b=Math.floor(h/step);for(let p=a;p<=b;p++)v.set(p,(v.get(p)||0)+volume/(b-a+1))}
 if(!v.size)return;
 return ([...v].reduce((a,b)=>b[1]>a[1]?b:a)[0]+.5)*step
}
export function analyse(bars){
 const price=bars.at(-1)[4],adr=bars.slice(-14).reduce((s,b)=>s+b[2]-b[3],0)/14,w=bars.slice(-180),turns=[];
 // Đỉnh hoặc đáy H4: cao nhất hoặc thấp nhất so với 3 nến mỗi bên.
 for(let i=3;i<w.length-3;i++){const near=w.slice(i-3,i+4);if(w[i][2]===Math.max(...near.map(b=>b[2])))turns.push(w[i][2]);if(w[i][3]===Math.min(...near.map(b=>b[3])))turns.push(w[i][3])}
 const zones=[];
 for(const p of turns.sort((a,b)=>a-b)){const z=zones.at(-1);if(z&&p-z.lo<=adr*.6){z.hi=p;z.n++}else zones.push({lo:p,hi:p,n:1})}
 // Đỉnh, đáy mới nhất chưa đủ nến xác nhận vẫn được nêu.
 const recent=bars.slice(-30),edge=(p,name)=>{if(!zones.some(z=>p>=z.lo-adr*.3&&p<=z.hi+adr*.3))zones.push({lo:p,hi:p,n:0,name})};
 edge(Math.max(...recent.map(b=>b[2])),'đỉnh gần nhất');edge(Math.min(...recent.map(b=>b[3])),'đáy gần nhất');
 zones.sort((a,b)=>a.lo-b.lo);
 return {price,adr,above:zones.filter(z=>z.lo>price).slice(0,3),inside:zones.find(z=>z.lo<=price&&z.hi>=price),below:zones.filter(z=>z.hi<price).slice(-3).reverse()}
}

const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
// Ngày giao dịch (đổi lúc 18:00 giờ New York) và giờ New York.
export function trading(t){
 const p=Object.fromEntries(date.formatToParts(t*1000).map(x=>[x.type,x.value]));
 return [new Date(Date.UTC(p.year,p.month-1,p.day)+(+p.hour>=18?864e5:0)).toISOString().slice(0,10),+p.hour]
}
const top=a=>Math.max(...a.map(r=>r[2])),bottom=a=>Math.min(...a.map(r=>r[3]));
// Cao nhất, thấp nhất của phiên Á, Âu, Mỹ trong một ngày giao dịch, từ nến 1 giờ.
export function sessions(rows,day){
 const parts=rows.map(r=>[r,...trading(r[0])]).filter(x=>x[1]===day);
 return [['Á',h=>h>=18||h<3],['Âu',h=>h>=3&&h<8],['Mỹ',h=>h>=8&&h<17]].map(([name,on])=>{const a=parts.filter(x=>on(x[2])).map(x=>x[0]);return a.length?[name,bottom(a),top(a)]:null}).filter(Boolean)
}
const ema=(a,n)=>a.reduce((e,x)=>e+(x-e)*2/(n+1));
// Sáu yếu tố bỏ phiếu: 1 là tăng, -1 là giảm.
export function bias({bars,poc,m50,high,low,dxy}){
 const price=bars.at(-1)[4],c=bars.map(b=>b[4]),slow=ema(c,50),votes={ema:ema(c,20)-slow,price:price-slow,poc:poc?price-poc:0,d50:price-m50,mid:price-(high+low)/2,dxy:dxy[0]-dxy.at(-1)};
 for(const k in votes)votes[k]=Math.sign(votes[k]);
 return {votes,score:Object.values(votes).reduce((a,b)=>a+b,0)}
}
// Kịch bản: chờ ở mép gần của vùng H4 gần nhất, cắt lỗ ngoài vùng nửa ADR, chốt lời ở 1R và 2R. Bias dưới 2 phiếu thì không có.
export function plan(a,score){
 const dir=Math.sign(score),z=Math.abs(score)<2?null:dir<0?a.above[0]:a.below[0];
 if(!z)return null;
 const entry=dir<0?z.lo:z.hi,stop=dir<0?z.hi+a.adr*.5:z.lo-a.adr*.5,risk=Math.abs(stop-entry);
 return {dir,entry,stop,tp1:entry+dir*risk,tp2:entry+dir*risk*2}
}
// Chấm kịch bản theo nến 1 giờ của một ngày: null nếu không khớp, nếu có là số R. Nến chạm cả hai mức thì tính thua.
export function grade(p,rows){
 const risk=Math.abs(p.stop-p.entry),lost=b=>p.dir<0?b[2]>=p.stop:b[3]<=p.stop;let on=false;
 for(const b of rows){
 if(!on){if(b[3]<=p.entry&&b[2]>=p.entry){on=true;if(lost(b))return -1}continue}
 if(lost(b))return -1;
 if(p.dir<0?b[3]<=p.tp2:b[2]>=p.tp2)return 2
 }
 return on?p.dir*(rows.at(-1)[4]-p.entry)/risk:null
}
