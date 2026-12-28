const yf='https://finance.yahoo.com/quote/',fr='https://fred.stlouisfed.org/series/',wc='https://www.gold.org/goldhub/research/gold-demand-trends';
const list=[
['gold','Vàng · GC','USD/oz',yf+'GC=F','Hợp đồng tương lai COMEX'],
['oil','Dầu WTI · CL','USD/thùng',yf+'CL=F','Hợp đồng tương lai NYMEX'],
['dxy','Chỉ số USD · DXY','điểm',yf+'DX-Y.NYB','USD yếu thường hỗ trợ giá vàng.'],
['real','Lợi suất thực Mỹ 10 năm','%',fr+'DFII10','Lợi suất giảm làm giảm chi phí cơ hội giữ vàng.'],
['fed','FedWatch · Xác suất hạ','%',document.querySelector('dialog a').href,'Chưa đủ dữ liệu để đánh giá tác động đến vàng.'],
['cpi','CPI Mỹ · So với cùng kỳ','%',fr+'CPIAUCNS','Chỉ số giá tiêu dùng chưa điều chỉnh mùa vụ.'],
['un','Thất nghiệp Mỹ','%',fr+'UNRATE','Tỷ lệ thất nghiệp đã điều chỉnh mùa vụ.'],
['jobs','Nonfarm Payrolls','nghìn',fr+'PAYEMS','Thay đổi việc làm phi nông nghiệp theo tháng.'],
['etf','ETF vàng toàn cầu','tấn',wc,'ETF và sản phẩm tương tự. Số âm là bán ròng.'],
['cb','Ngân hàng trung ương','tấn',wc,'Lượng mua ròng của NHTW và tổ chức chính thức khác.']];
let days=365,meeting='',rows=[];
const fmt=x=>x.toLocaleString('vi-VN',{maximumFractionDigits:2}),date=d=>d.split('-').reverse().join('/'),valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
try{input.value=localStorage.goldRows||''}catch{}
function save(init=false){
 const a=input.value.trim().split(/\n/).filter(Boolean).map(l=>l.split(',').map(x=>x.trim()));
 if(a.some(([k,d,x,m,...z])=>!valid(d)||!x||!Number.isFinite(+x)||z.length||(k==='fed'?(!valid(m)||m<d||x<0||x>100):(!['cpi','jobs'].includes(k)||!d.endsWith('-01')||m!==undefined))))return alert('Kiểm tra lại mã, ngày và giá trị.');
 rows=a;meeting='';if(!init){try{localStorage.goldRows=input.value}catch{alert('Không thể lưu lâu dài trên trình duyệt này.')}editor.close()}render()
}
stamp.textContent='Kiểm tra nguồn lúc '+new Date(DB.checked).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' · giờ Việt Nam';
warning.textContent=DB.errors?.length?'Chưa tải được dữ liệu mới từ '+DB.errors.join(', ')+'. Xem ngày của từng chuỗi.':'';
function render(){
 document.querySelector('nav').innerHTML=[30,90,180,365,1095,1826].map((d,i)=>'<button class="'+(days===d?'active':'')+'" onclick="days='+d+';render()">'+['1T','3T','6T','1N','3N','5N'][i]+'</button>').join('');
 const box=document.querySelector('section'),plots=[];box.replaceChildren();
 const meetings=[...new Set(rows.filter(r=>r[0]==='fed').map(r=>r[3]))].sort().reverse();meeting ||= meetings[0];
 for(const [k,name,u,url,note] of list){
 let card=document.createElement('article');box.append(card);
 const flow=k==='etf'?'fundFlow':k==='cb'?'bankFlow':null,values=Object.entries(DB[flow]||{}).sort(([a],[b])=>a.localeCompare(b)),monthly=values.length>0; const q=['etf','cb'].includes(k),mo=['jobs','cpi','un'].includes(k),fed=k==='fed',bar=q||k==='jobs';
 let a=monthly?values.map(([d,[v]])=>[d,v]):fed?Object.entries(Object.fromEntries(rows.filter(r=>r[3]===meeting&&r[0]==='fed').map(r=>[r[1],+r[2]]))).sort():DB[k]||[];
 const label=d=>monthly?date(d).slice(3):q?'Q'+(+d.slice(5,7)/3)+'/'+d.slice(0,4):mo?date(d).slice(3):date(d);
 card.innerHTML='<div class="row"><h3>'+name+'</h3><a target="_blank" href="'+(monthly?values.at(-1)[1][1]:url)+'">'+(fed?'CME':q?'WGC':mo||k==='real'?'FRED':'Yahoo')+' ↗</a></div>';
 if(!a.length){card.innerHTML+='<p>'+note+'</p>'+(fed?'<p>Chọn ngày họp trên CME và cộng xác suất của các mức lãi suất thấp hơn hiện tại. Thêm nhiều ngày để xem diễn biến.</p><button onclick="editor.showModal()">Nhập xác suất</button>':'Chưa có dữ liệu');continue}
 const [d,x]=a.at(-1),delta=x-a.at(-2)?.[1];
 a=q?a.slice(-8):mo?a.slice(-24):fed?a:a.filter(r=>Date.parse(d)-Date.parse(r[0])<=days*86400000);
 let forecast=rows.filter(r=>r[0]===k&&r[1]===d).at(-1)?.[2];
 card.innerHTML+='<div class="row"><div><strong>'+fmt(x)+'</strong> <small>'+u+'</small></div><span style="color:'+(delta<0?'#b34c35':'#157961')+'">'+(isFinite(delta)?(delta>0?'+':'')+fmt(delta)+(u==='%'?' đpt':''):'')+'</span></div><small>'+label(d)+' · '+(monthly?'Theo tháng':q?'Theo quý':mo?'Theo tháng':fed?'Nhập tay':'Theo ngày')+'</small>'+(fed?'<br>Họp <select onchange="meeting=this.value;render()">'+meetings.map(m=>'<option value="'+m+'" '+(m===meeting?'selected':'')+'>'+date(m)+'</option>').join('')+'</select>':'')+'<figure></figure><p>'+(!fed&&forecast?'Dự báo '+fmt(+forecast)+' '+u+' · Thực tế '+(x>+forecast?'cao hơn':x<+forecast?'thấp hơn':'bằng')+' dự báo. ':note)+'</p>';
 const diff=forecast!==undefined?x-Number(forecast):delta;
 const factor={dxy:-delta,real:-delta,cpi:-diff,un:delta,jobs:-diff,fed:delta,etf:x,cb:x}[k];
 const desc={dxy:'USD',real:'Lợi suất thực',cpi:'CPI',jobs:'Việc làm',un:'Thất nghiệp',fed:'Xác suất hạ lãi suất'};
 const explanation=q?(x>0?'Mua ròng':x<0?'Bán ròng':'Cân bằng'):(desc[k]||'')+(forecast!==undefined?(diff>0?' cao hơn dự báo':diff<0?' thấp hơn dự báo':' đúng dự báo'):(delta>0?' tăng':delta<0?' giảm':' đi ngang'));
 if(factor!==undefined){
 const state=!Number.isFinite(factor)?'Chưa đủ dữ liệu':factor>0?'Có lợi cho vàng':factor<0?'Bất lợi cho vàng':'Trung tính';
 card.querySelector('figure').insertAdjacentHTML('beforebegin','<div class="impact '+(factor>0?'pos':factor<0?'neg':'')+'">'+state+(Number.isFinite(factor)?' · '+explanation:'')+'</div>')
 }
 if(q&&DB.flowCheck){
 card.querySelector('p').textContent=(k==='etf'?'Thay đổi lượng vàng ETF toàn cầu nắm giữ. ':'Mua bán ròng do các ngân hàng trung ương báo cáo. ')+(DB.flowStatus?.[flow]?'Kiểm tra WGC ngày ':'Chưa lấy được báo cáo mới khi kiểm tra ngày ')+new Date(DB.flowCheck).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+'. Kiểm tra hằng ngày, số liệu theo '+(monthly?'tháng.':'quý.')
 }
 plots.push([card.querySelector('figure'),a,label,bar,k,u])
 }
 // Chỉ vẽ khi đủ thẻ: độ rộng cột phụ thuộc vào số thẻ trong lưới.
 plots.forEach(p=>plot(...p))
}
function plot(el,a,label,bar,k,u){
 const w=el.clientWidth||320,h=151,c=k==='gold'?'#b5831e':'#14776e',v=a.map(r=>r[1]),lo=Math.min(...v,bar?0:Infinity),hi=Math.max(...v,bar?0:-Infinity),n=v.length;
 const X=i=>48+(w-60)*(i+.5)/n,Y=x=>hi===lo?74:134-(x-lo)*120/(hi-lo),points=v.map((x,i)=>X(i)+','+Y(x)).join(' ');
 let svg='<svg viewBox="0 0 '+w+' 165" role="img" aria-label="'+label(a[0][0])+' đến '+label(a.at(-1)[0])+'">';
 for(const z of new Set([hi,(lo+hi)/2,lo]))svg+='<path stroke="#e4eae6" d="M48 '+Y(z)+'H'+w+'"/><text y="'+(Y(z)+4)+'" font-size="11" fill="#667870">'+fmt(z)+'</text>';
 if(bar)svg+=v.map((x,i)=>'<path stroke="'+(x<0?'#bd6049':c)+'" stroke-width="'+(w-60)/n*.63+'" d="M'+X(i)+' '+Y(0)+'V'+Y(x)+'"/>').join('');
 else svg+='<defs><linearGradient id="'+k+'" x2="0" y2="1"><stop stop-color="'+c+'" stop-opacity=".22"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></linearGradient></defs><polygon points="'+X(0)+',138 '+points+' '+X(n-1)+',138" fill="url(#'+k+')"/><polyline points="'+points+'" stroke="'+c+'" stroke-width="2" fill="none"/><circle cx="'+X(n-1)+'" cy="'+Y(v.at(-1))+'" r="3" fill="'+c+'"/>';
 el.innerHTML=svg+'<g font-size="11" fill="#647772"><text x="46" y="161">'+label(a[0][0])+'</text><text text-anchor="end" x="'+w+'" y="161">'+(n>1?label(a.at(-1)[0]):'')+'</text></g><line y1="9" y2="139" stroke="#57706b" visibility="hidden"/></svg><output hidden></output>';
 const o=el.lastChild,l=el.querySelector('line');
 el.onpointermove=el.onpointerdown=e=>{let i=Math.max(0,Math.min(n-1,Math.floor((e.clientX-el.getBoundingClientRect().left-48)*n/(w-60))));o.hidden=false;o.textContent=label(a[i][0])+' · '+fmt(v[i])+' '+u;l.setAttribute('visibility','visible');for(let t of ['x1','x2'])l.setAttribute(t,X(i));o.style.left=Math.max(0,Math.min(w-o.offsetWidth,X(i)-60))+'px'};
 el.onpointerleave=()=>{o.hidden=true;l.setAttribute('visibility','hidden')}
}
save(true);window.onresize=render;

;(()=>{
const $=id=>document.getElementById(id),C=$('chart'),ctx=C.getContext('2d'),names=['Vàng · GC','WTI','DXY','US10Y'],colors=['#c68c12','#22282d','#1968e1','#8944d6'],units=['USD/oz','USD/thùng','điểm','%'];
const frames={'5m':['m',300],'15m':['m',900],'30m':['m',1800],'1H':['h',3600],'4H':['h',14400],'1D':['d',86400],'1W':['d',604800],'1M':['d',0]};
let data,frame='1H',visible=[true,true,true,true],series,axis,offset=0,count=0,drag,view,latest=0;
const vn=(t,short=false)=>new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',...(short?{}:{hour:'2-digit',minute:'2-digit',hour12:false})});
const num=(x,n=2)=>x.toLocaleString('vi-VN',{minimumFractionDigits:n,maximumFractionDigits:n}),sign=(x,n=2)=>(x>0?'+':'')+num(x,n),val=(x,i)=>num(x,i>1?3:2)+(i===3?'%':'');
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function quotes(){
 $('quotes').innerHTML=names.map((name,i)=>{
 const last=data['m'+i]?.at(-1)||data['h'+i]?.at(-1),p=data['d'+i]?.filter(r=>r[0]<Math.floor(last?.[0]/86400)*86400).at(-1)?.[4];
 if(!last)return '<button disabled>'+name+' · Thiếu giá</button>';
 const x=last[4],v=i===3?(x-p)*100:100*(x/p-1);
 return '<button aria-pressed="'+visible[i]+'" title="Bật hoặc tắt '+name+'"><i style="background:'+colors[i]+'"></i>'+name+'<span style="float:right">'+(visible[i]?'✓':'+')+'</span><br><strong>'+val(x,i)+'</strong> <span style="color:'+(v>=0?'var(--up)':'var(--down)')+'">'+(p?sign(v,i===3?1:2)+(i===3?' bp':'%'):'—')+'</span><small>'+units[i]+' · '+vn(last[0]*1000)+'</small></button>'
 }).join('');
 [...$('quotes').children].forEach((b,i)=>b.onclick=()=>{if(visible[i]&&visible.filter(Boolean).length===1)return;visible[i]=!visible[i];quotes();build(false)})
}
function build(reset=true){
 const [k,step]=frames[frame],all=new Set();
 series=names.map((name,i)=>{
 const map=new Map();
 for(const [t,o,h,l,c] of data[k+i]||[]){
 const dt=new Date(t*1000),shift=frame==='1W'?259200:0;
 const b=step?Math.floor((t+shift)/step)*step-shift:Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth(),1)/1000;
 const old=map.get(b);
 map.set(b,old?[old[0],Math.max(old[1],h),Math.min(old[2],l),c]:[o,h,l,c]);
 if(visible[i])all.add(b)
 }return map
 });
 axis=[...all].sort((a,b)=>a-b);
 if(reset){offset=0;count=frame==='1H'?axis.filter(t=>t>=axis.at(-1)-30*86400).length:Math.min(axis.length,150)}
 $('frames').innerHTML=Object.keys(frames).map(k=>'<button class="'+(frame===k?'active':'')+'">'+k+'</button>').join('');
 draw()
}
function draw(){
 if(!data||!axis.length)return;
 const w=C.clientWidth,h=C.clientHeight,d=devicePixelRatio||1;
 C.width=w*d;C.height=h*d;ctx.scale(d,d);ctx.font='11px system-ui';ctx.lineJoin='round';
 count=Math.min(axis.length,Math.max(12,count));offset=Math.max(0,Math.min(axis.length-count,offset));
 const end=axis.length-offset,times=axis.slice(end-count,end),rows=series.map((map,i)=>times.map(t=>visible[i]?map.get(t):null)),base=rows.map(a=>a.find(Boolean)?.[3]);
 const pct=(i,v)=>(v/base[i]-1)*100,values=[0];
 rows.forEach((a,i)=>a.forEach(r=>{if(r)values.push(...(i?[r[3]]:r).map(v=>pct(i,v)))}));
 let min=Math.min(...values),max=Math.max(...values),pad=(max-min)*.08||.1;min-=pad;max+=pad;
 const dx=(w-70)/count,X=j=>7+(j+.5)*dx,Y=x=>10+(max-x)/(max-min)*(h-44);
 view={times,rows,base,pct,dx,X,Y,w,h};
 function line(x,y,a,b,col,l=1){ctx.strokeStyle=col;ctx.lineWidth=l;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()}
 for(let j=0;j<=6;j++){let v=min+(max-min)*j/6;line(5,Y(v),w-62,Y(v),'#edf0f3');ctx.fillStyle='#617382';ctx.fillText(num(v,max-min<2?2:1)+'%',w-56,Y(v)+4)}
 ctx.setLineDash([4,4]);line(5,Y(0),w-62,Y(0),'#8c9aab');ctx.setLineDash([]);
 for(let j=0;j<count;j+=Math.ceil(count/Math.max(2,Math.floor(w/120)))){
 const stamp=vn(times[j]*1000,frames[frame][0]==='d');
 ctx.fillStyle='#647488';ctx.fillText(stamp+(frames[frame][0]==='d'?'/'+new Date(times[j]*1000).getUTCFullYear():''),Math.max(0,X(j)-26),h-8)
 }
 rows[0].forEach((r,j)=>{if(!r)return;const [o,hi,lo,c]=r.map(v=>Y(pct(0,v))),color=c<=o?'#00866c':'#dd4e50',bw=Math.max(.9,dx*.68);line(X(j),hi,X(j),lo,color);ctx.fillStyle=color;ctx.fillRect(X(j)-bw/2,Math.min(c,o),bw,Math.max(1,Math.abs(c-o)))});
 for(let i=1;i<4;i++){
 let prev;
 rows[i].forEach((r,j)=>{if(r){const y=Y(pct(i,r[3]));if(prev!==undefined)line(X(j-1),prev,X(j),y,colors[i],1.65);else{ctx.fillStyle=colors[i];ctx.fillRect(X(j)-1,y-1,2,2)}prev=y}else prev=undefined})
 }
 const stamp=t=>vn(t*1000)+'/'+new Date(t*1000+25200000).getUTCFullYear();
 $('span').textContent=stamp(times[0])+' – '+stamp(times.at(-1))+' · '+count+' mốc';
 $('readout').textContent='Biến động từ mốc đầu (%)  ·  '+names.map((n,i)=>visible[i]?n+' '+(base[i]?sign(pct(i,rows[i].findLast(Boolean)[3]))+'%':'—'):'').filter(Boolean).join('   /   ');
 $('tip').hidden=true;
}
function zoom(f,anchor=.5){
 const n=Math.max(12,Math.min(axis.length,Math.round(count*f)));offset+=Math.round((count-n)*(1-anchor));count=n;draw()
}
$('frames').onclick=e=>{if(e.target.tagName==='BUTTON'){frame=e.target.textContent;build()}};
$('home').onclick=()=>build();$('plus').onclick=()=>zoom(.7);$('minus').onclick=()=>zoom(1.45);
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('panel').requestFullscreen?.();
C.onwheel=e=>{if(!view)return;e.preventDefault();zoom(e.deltaY>0?1.2:.8,Math.min(1,e.offsetX/(view.w-65)))};
C.onpointerdown=e=>{C.setPointerCapture(e.pointerId);drag=[e.clientX,offset];hover(e)};
C.onpointerup=C.onpointercancel=()=>drag=null;C.onpointerleave=()=>{if(!drag)draw()};
C.onpointermove=e=>{if(drag&&Math.abs(e.clientX-drag[0])>4){offset=drag[1]+Math.round((e.clientX-drag[0])/view.dx);draw()}else hover(e)};
function hover(e){
 if(!view)return;draw();const {dx,w,h,times,rows,pct,X}=view,j=Math.max(0,Math.min(count-1,Math.floor((e.offsetX-7)/dx))),tip=$('tip');
 ctx.strokeStyle='#8795a7';ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(X(j),5);ctx.lineTo(X(j),h-30);ctx.stroke();
 tip.innerHTML=vn(times[j]*1000)+'/'+new Date(times[j]*1000+25200000).getUTCFullYear()+' · '+frame+rows.map((a,i)=>{
 const r=a[j];if(!visible[i])return '';
 return '<div style="color:'+colors[i]+'">'+names[i]+' &nbsp; '+(r?val(r[3],i)+' · '+sign(pct(i,r[3]))+'%':'—')+'</div>'+(!i&&r?'Mở '+num(r[0])+' · Cao '+num(r[1])+'<br>Thấp '+num(r[2])+' · Đóng '+num(r[3]):'')
 }).join('');tip.hidden=false;tip.style.left=(X(j)>w/2?4:Math.max(0,w-tip.offsetWidth-5))+'px'
}
function matrix(){
 const days=+$('period').value,maps=names.map((_,i)=>new Map((data['d'+i]||[]).map(r=>[r[0],r[4]])));
 const last=Math.floor(Date.now()/864e5)*86400,daysList=[...maps[0].keys()].filter(t=>t<last&&maps.every(m=>m.has(t)));
 const a=maps.map((m,i)=>daysList.flatMap((t,j)=>!j||t<last-days*86400?[]:[i===3?m.get(t)-m.get(daysList[j-1]):Math.log(m.get(t)/m.get(daysList[j-1]))]));
 function corr(x,y){const n=x.length,mean=b=>b.reduce((s,v)=>s+v,0)/n,prod=(b,c)=>{const u=mean(b),v=mean(c);return b.reduce((s,z,i)=>s+(z-u)*(c[i]-v),0)};return n<3?NaN:prod(x,y)/Math.sqrt(prod(x,x)*prod(y,y))}
 $('matrix').innerHTML=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]].map(([i,j])=>{
 const r=corr(a[i],a[j]),n=['Vàng','WTI','DXY','US10Y'];
 return '<div class="coef '+(r>0?'pos':r<0?'neg':'')+'"><small>'+n[i]+' / '+n[j]+'</small><strong>'+(isFinite(r)?sign(r):'—')+'</strong></div>'
 }).join('');
 $('sample').textContent=a[0].length+' biến động trên phiên chung, loại ngày UTC hiện tại. Pearson của lợi suất log giá và thay đổi US10Y theo điểm cơ bản. '+(a[0].length<10?'Mẫu nhỏ, kết quả dễ thay đổi. ':'')+'Xanh cùng chiều · Đỏ ngược chiều.'
}
$('period').onchange=matrix;
// Lịch chính thức cả năm, giờ New York. Bổ sung năm mới khi BLS và Fed công bố.
// Fed họp ngày 26-27/10/2027 chỉ bàn chiến lược, không quyết định lãi suất.
const schedule=[
['Việc làm Mỹ · Nonfarm','08:30',/non-?farm|unemployment rate|hourly earnings/i,['2027-01-08','2027-02-05','2027-03-05','2027-04-02','2027-05-07','2027-06-04','2027-07-02','2027-08-06','2027-09-03','2027-10-08','2027-11-05','2027-12-03']],
['Lạm phát CPI Mỹ','08:30',/\bCPI\b/i,['2027-01-13','2027-02-11','2027-03-10','2027-04-13','2027-05-12','2027-06-10','2027-07-14','2027-08-11','2027-09-14','2027-10-14','2027-11-10','2027-12-10']],
['Quyết định lãi suất Fed','14:00',/federal funds|FOMC (statement|press|economic)/i,['2027-01-27','2027-03-17','2027-04-28','2027-06-09','2027-07-28','2027-09-15','2027-11-17']]];
function newYork(day,time){
 const guess=Date.parse(day+'T'+time+'Z'),hour=+new Date(guess+5*36e5).toLocaleString('en-US',{timeZone:'America/New_York',hour:'2-digit',hourCycle:'h23'});
 return guess+(hour===+time.slice(0,2)?5:4)*36e5
}
function events(){
 const now=Date.now(),feed=data.events||[];
 // Sự kiện cùng loại trong lịch tuần tự động được ưu tiên để không hiện trùng.
 const planned=schedule.flatMap(([title,time,re,days])=>days.map(d=>[newYork(d,time),title]).filter(([t])=>!feed.some(e=>re.test(e[1])&&Math.abs(e[0]-t)<7*864e5)));
 const dates=[...feed,...planned].filter(([t])=>t>now).sort((a,b)=>a[0]-b[0]);
 $('events').innerHTML=dates.slice(0,6).map(([t,title,f,p])=>{let m=Math.ceil((t-now)/60000);return '<div class="entry"><small>'+vn(t)+' · Còn '+Math.floor(m/1440)+' ngày '+Math.floor(m%1440/60)+' giờ '+m%60+' phút</small><em>'+safe(title.replace('FOMC Meeting Minutes','Biên bản họp FOMC'))+'</em>'+(f||p?'<p>Dự báo '+safe(f||'—')+' · Trước '+safe(p||'—')+'</p>':'')+'</div>'}).join('')||'<p>Chưa có sự kiện mới trong lịch đã tải.</p>'
}
// Thẻ vàng, dầu, DXY dùng cùng giá mới nhất với bảng giá phía trên.
function syncCards(){
 ['gold','oil','dxy'].forEach((k,i)=>{
 const last=data['m'+i]?.at(-1)||data['h'+i]?.at(-1),daily=data['d'+i];
 if(!last||!daily?.length)return;
 const day=Math.floor(last[0]/86400)*86400,iso=t=>new Date(t*1000).toISOString().slice(0,10);
 DB[k]=[...daily.filter(r=>r[0]<day).map(r=>[iso(r[0]),r[4]]),[iso(day),last[4]]]
 });
 render()
}
function paint(reset){
 syncCards();quotes();build(reset);matrix();events();
 $('news').innerHTML=(data.news||[]).filter(n=>n.t>Date.now()-4*864e5&&/^https:\/\/vnexpress\.net\//.test(n.url)).map(n=>'<div class="entry"><small>'+vn(n.t)+' · '+safe(n.assets)+'</small><a target="_blank" rel="noopener" href="'+safe(n.url)+'">'+safe(n.title)+' ↗</a><p>'+safe(n.note)+'</p></div>').join('')||'<p>Chưa có tin phù hợp trong 4 ngày gần nhất.</p>';
 $('checked').textContent='Bản dữ liệu '+vn(data.checked)+' · GMT+7';
 $('health').textContent='Kiểm tra mỗi 5 phút · Nguồn và GitHub có thể trễ. '+(Date.now()-data.checked>900000?'Bản dữ liệu đã quá 15 phút. ':'')+(data.errors.length?'Một số nguồn chưa cập nhật được. ':'')+'Tin và lịch kiểm tra mỗi 30 phút.';
}
async function load(){
 $('refresh').disabled=true;
 try{const res=await fetch('market.json?t='+Date.now(),{cache:'no-store'});if(!res.ok)throw Error();const next=await res.json();if(DB.flowCheck&&new Date(next.checked+25200000).toISOString().slice(0,10)!==new Date(DB.flowCheck+25200000).toISOString().slice(0,10)){const rr=await fetch('data.js?t='+Date.now(),{cache:'no-store'});if(rr.ok){Object.assign(DB,JSON.parse((await rr.text()).slice(10)))}}if(!next.h0?.length)throw Error();let first=!data;data=next;paint(first);latest=Date.now()}
 catch(e){console.error(e);$('health').textContent='Không tải được bản mới. '+(data?'Đang giữ dữ liệu cũ.':'Mở trang qua GitHub Pages hoặc máy chủ HTTP.')}
 finally{$('refresh').disabled=false}
}
$('refresh').onclick=load;setInterval(load,300000);setInterval(()=>{if(data)events()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-latest>300000)load()});
new ResizeObserver(()=>draw()).observe(C);load();
})();


