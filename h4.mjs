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
