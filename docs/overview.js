const yf='https://finance.yahoo.com/quote/',fr='https://fred.stlouisfed.org/series/',wc='https://www.gold.org/goldhub/research/gold-demand-trends';
const list=[
['trend','Xu hướng vàng','USD/oz',yf+'GC=F',''],
['cot','Quỹ đầu cơ · COT','hợp đồng','https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm','Vị thế mua ròng vàng của các quỹ trên COMEX.'],
['ratio','Tỷ lệ vàng / bạc','lần',yf+'SI=F','Số ounce bạc đổi được một ounce vàng.'],
['vix','VIX · Mức lo ngại','điểm',yf+'%5EVIX','Dưới 20 được coi là bình thường nên ghi trung tính. VIX tăng mạnh thường đi kèm nhu cầu trú ẩn, nhưng vàng cũng có thể bị bán để lấy tiền mặt.'],
['dxy','Chỉ số USD · DXY','điểm',yf+'DX-Y.NYB','USD yếu thường hỗ trợ giá vàng.'],
['real','Lợi suất thực Mỹ 10 năm','%',fr+'DFII10','Lợi suất giảm làm giảm chi phí cơ hội giữ vàng.'],
['fed','Fed · Xác suất lãi suất','%','https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html','Chưa đủ dữ liệu để đánh giá tác động đến vàng.'],
['cpi','CPI Mỹ · So với cùng kỳ','%',fr+'CPIAUCNS','Chỉ số giá tiêu dùng chưa điều chỉnh mùa vụ.'],
['un','Thất nghiệp Mỹ','%',fr+'UNRATE','Tỷ lệ thất nghiệp đã điều chỉnh mùa vụ.'],
['jobs','Nonfarm Payrolls','nghìn',fr+'PAYEMS','Thay đổi việc làm phi nông nghiệp theo tháng.'],
['etf','ETF vàng toàn cầu','tấn',wc,'ETF và sản phẩm tương tự. Số âm là bán ròng.'],
['cb','Ngân hàng trung ương','tấn',wc,'Lượng mua ròng của NHTW và tổ chức chính thức khác.'],
['pboc','Trung Quốc · PBoC','tấn','https://www.safe.gov.cn/en/ForexReserves/index.html','Lượng vàng PBoC mua ròng theo tháng.']];
const groups=[['Xu hướng & tâm lý',['trend','cot','ratio','vix']],['Lãi suất & USD',['dxy','real','fed']],['Kinh tế Mỹ',['cpi','un','jobs']],['Dòng tiền mua vàng',['etf','cb','pboc']]];
let days=365,meeting='',rows=[];
const fmt=x=>x.toLocaleString('vi-VN',{maximumFractionDigits:2}),date=d=>d.split('-').reverse().join('/'),valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
try{input.value=localStorage.goldRows||''}catch{}
function save(init=false){
 const a=input.value.trim().split(/\n/).filter(Boolean).map(l=>l.split(',').map(x=>x.trim()));
 if(a.some(([k,d,x,m,...z])=>!valid(d)||!x||!Number.isFinite(+x)||z.length||(k==='fed'?(!valid(m)||m<d||x<0||x>100):(!['cpi','jobs'].includes(k)||!d.endsWith('-01')||m!==undefined))))return alert('Kiểm tra lại mã, ngày và giá trị.');
 rows=a;meeting='';if(!init){try{localStorage.goldRows=input.value}catch{alert('Không thể lưu lâu dài trên trình duyệt này.')}editor.close()}render()
}
stamp.textContent='FRED và các chuỗi ngày: kiểm tra nguồn lúc '+new Date(DB.checked).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' · giờ Việt Nam.';
warning.textContent=DB.errors?.length?'Chưa tải được dữ liệu mới từ '+DB.errors.join(', ')+'. Xem ngày của từng chuỗi.':'';
// Mức thay đổi kỳ vọng (điểm %) thành xác suất từng kịch bản, mỗi bước 0,25 điểm.
let signals=[],info={},cards={},opened='';
let summary=()=>{};
const odds=x=>{const up=Math.min(100,Math.max(0,x*400)),down=Math.min(100,Math.max(0,-x*400));return {up,down,hold:100-up-down}};
function fedCard(card,o){
 const [d,x,rate]=o.rows.at(-1),now=odds(x),prev=odds(o.rows.at(-2)[1]),side=now.down>now.up?'down':'up',word=side==='up'?'tăng':'giảm';
 const move=now[side]-prev[side],factor=x-o.rows.at(-2)[1];
 signals.push(['Fed',rules.side('fed',0,-factor*400)]);
 const state=!signals.at(-1)[1]?['','Trung tính · Kỳ vọng gần như không đổi']:factor>0?['neg','Bất lợi cho vàng · Kỳ vọng lãi suất tăng lên']:['pos','Có lợi cho vàng · Kỳ vọng lãi suất giảm xuống'];
 const pct=v=>Math.round(v)+'%';
 info.fed={name:'Fed · Họp '+date(o.meeting),side:signals.at(-1)[1],odds:[pct(now.up),pct(now.hold),pct(now.down)],when:date(d),state:state[1],move:signals.at(-1)[1]?'Kỳ vọng lãi suất '+(factor>0?'tăng':'giảm'):'Kỳ vọng Fed ít đổi',extra:'Lãi suất hiện tại khoảng '+fmt(Math.round(rate*100)/100)+'%'};
 card.innerHTML='<div class="row"><h3>Fed · Họp '+date(o.meeting)+'</h3><a target="_blank" href="https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html">CME ↗</a></div>'
 +'<div class="odds"><div class="neg"><small>Tăng</small><strong>'+pct(now.up)+'</strong></div><div><small>Giữ</small><strong>'+pct(now.hold)+'</strong></div><div class="pos"><small>Giảm</small><strong>'+pct(now.down)+'</strong></div></div>'
 +'<small>'+date(d)+' · Xác suất '+word+' '+(Math.abs(move)<.05?'không đổi':(move>0?'+':'')+fmt(Math.round(move*10)/10)+' đpt')+' so với phiên trước</small><div class="impact '+state[0]+'">'+state[1]+'</div><figure></figure>'
 +'<p>Biểu đồ: xác suất '+word+' lãi suất. '+(Math.abs(x)>.25?'Thị trường tính tới mức '+word+' hơn 0,25 điểm. ':'')+'Lãi suất hiện tại khoảng '+fmt(Math.round(rate*100)/100)+'%. Ước tính từ hợp đồng tương lai Fed Funds, có thể lệch CME vài điểm.</p>';
 return [card.querySelector('figure'),o.rows.map(r=>[r[0],Math.round(odds(r[1])[side]*10)/10]),date,false,'fed','%']
}
const months=(a,b)=>(b.slice(0,4)-a.slice(0,4))*12+ +b.slice(5,7)-a.slice(5,7);
const average=rules.average;
let trend='';
function trendCard(card,a){
 const [d,x]=a.at(-1),m50=average(a,50),m200=average(a,200),up=[m50.at(-1),m200.at(-1)].filter(v=>x>v).length;
 const start=new Date(Date.parse(d)-365*864e5).toISOString().slice(0,10),year=a.filter(r=>r[0]>=start).map(r=>r[1]),range=DB.goldRange||[Math.min(...year),Math.max(...year)],low=Math.min(range[0],x),high=Math.max(range[1],x);
 trend=up===2?'Tăng':up?'Đan xen':'Giảm';
 const text=['Xu hướng giảm · Dưới cả hai đường trung bình','Đan xen · Nằm giữa hai đường trung bình','Xu hướng tăng · Trên cả hai đường trung bình'][up],gap=v=>(x>=v?'+':'')+fmt((x/v-1)*100)+'%';
 info.trend={value:fmt(x),unit:'USD/oz',side:up-1,when:date(d),state:text,extra:'TB 50 phiên '+fmt(m50.at(-1))+' ('+gap(m50.at(-1))+'), TB 200 phiên '+fmt(m200.at(-1))+' ('+gap(m200.at(-1))+'), đáy 1 năm '+fmt(low)+', đỉnh 1 năm '+fmt(high)};
 card.innerHTML='<div class="row"><h3>Xu hướng vàng</h3><a target="_blank" href="'+yf+'GC=F">Yahoo ↗</a></div><div class="row"><div><strong>'+fmt(x)+'</strong> <small>USD/oz</small></div></div>'
 +'<small>'+date(d)+' · <span style="color:#1968e1">TB 50 phiên '+fmt(m50.at(-1))+' ('+gap(m50.at(-1))+')</span> · <span style="color:#8944d6">TB 200 phiên '+fmt(m200.at(-1))+' ('+gap(m200.at(-1))+')</span></small>'
 +'<div class="impact '+['neg','','pos'][up]+'">'+text+'</div><figure></figure>'
 +'<div class="range"><small>Đáy 1 năm<br>'+fmt(low)+'</small><div><i style="left:'+(high>low?(x-low)/(high-low)*100:50)+'%"></i></div><small>Đỉnh 1 năm<br>'+fmt(high)+'</small></div>';
 const from=Math.max(0,a.findIndex(r=>Date.parse(d)-Date.parse(r[0])<=days*864e5));
 return [card.querySelector('figure'),a.slice(from),date,false,'gold','USD/oz',[{name:'TB50',color:'#1968e1',v:m50.slice(from)},{name:'TB200',color:'#8944d6',v:m200.slice(from)}]]
}
function render(){
 document.querySelector('nav').innerHTML=[30,90,180,365,1095,1826].map((d,i)=>'<button class="'+(days===d?'active':'')+'" onclick="days='+d+';render()">'+['1T','3T','6T','1N','3N','5N'][i]+'</button>').join('');
 signals=[];info={};cards={};
 const meetings=[...new Set(rows.filter(r=>r[0]==='fed').map(r=>r[3]))].sort().reverse();meeting ||= meetings[0];
 for(const [k,name,u,url,note] of list){
 let card=document.createElement('article');cards[k]={card};
 if(k==='trend'&&DB.gold?.length>200){cards[k].plot=trendCard(card,DB.gold);continue}
 if(k==='fed'&&DB.fedOdds?.rows.length>1){cards[k].plot=fedCard(card,DB.fedOdds);continue}
 const holdings=k==='pboc'?Object.entries(DB.pboc||{}).sort(([a],[b])=>a.localeCompare(b)):[];
 const flow=k==='etf'?'fundFlow':k==='cb'?'bankFlow':null,values=Object.entries(DB[flow]||{}).sort(([a],[b])=>a.localeCompare(b)),monthly=values.length>0; const q=['etf','cb'].includes(k),mo=['jobs','cpi','un','pboc'].includes(k),fed=k==='fed',bar=q||['jobs','pboc'].includes(k);
 let a=monthly?values.map(([d,[v]])=>[d,v]):fed?Object.entries(Object.fromEntries(rows.filter(r=>r[3]===meeting&&r[0]==='fed').map(r=>[r[1],+r[2]]))).sort():k==='pboc'?holdings.slice(1).flatMap(([d,v],i)=>months(holdings[i][0],d)===1?[[d,Math.round((v-holdings[i][1])*10)/10]]:[]):DB[k]||[];
 const label=d=>monthly?date(d).slice(3):q?'Q'+(+d.slice(5,7)/3)+'/'+d.slice(0,4):mo?date(d).slice(3):date(d);
 card.innerHTML='<div class="row"><h3>'+name+'</h3><a target="_blank" href="'+(monthly?values.at(-1)[1][1]:url)+'">'+(fed?'CME':k==='cot'?'CFTC':k==='pboc'?'SAFE':q?'WGC':mo||k==='real'?'FRED':'Yahoo')+' ↗</a></div>';
 if(!a.length){card.innerHTML+='<p>'+note+'</p>'+'Chưa có dữ liệu';info[k]={value:'—',unit:'',side:0,state:'Chưa có dữ liệu'};continue}
 const [d,x]=a.at(-1),delta=x-a.at(-2)?.[1];
 a=monthly?a.slice(-24):q?a.slice(-8):mo?a.slice(-24):fed?a:a.filter(r=>Date.parse(d)-Date.parse(r[0])<=days*86400000);
 info[k]={value:fmt(x),unit:u,side:0,delta:isFinite(delta)?(delta>0?'+':'')+fmt(delta)+(u==='%'?' đpt':''):'',down:delta<0,when:label(d)};
 let forecast=rows.filter(r=>r[0]===k&&r[1]===d).at(-1)?.[2];
 card.innerHTML+='<div class="row"><div><strong>'+fmt(x)+'</strong> <small>'+u+'</small></div><span style="color:'+(delta<0?'#b34c35':'#157961')+'">'+(isFinite(delta)?(delta>0?'+':'')+fmt(delta)+(u==='%'?' đpt':''):'')+'</span></div><small>'+label(d)+' · '+(monthly?'Theo tháng':q?'Theo quý':mo?'Theo tháng':fed?'Nhập tay':k==='cot'?'Theo tuần':'Theo ngày')+'</small>'+(fed?'<br>Họp <select onchange="meeting=this.value;render()">'+meetings.map(m=>'<option value="'+m+'" '+(m===meeting?'selected':'')+'>'+date(m)+'</option>').join('')+'</select>':'')+'<figure></figure><p>'+(!fed&&forecast?'Dự báo '+fmt(+forecast)+' '+u+' · Thực tế '+(x>+forecast?'cao hơn':x<+forecast?'thấp hơn':'bằng')+' dự báo. ':note)+'</p>';
 const diff=forecast!==undefined?x-Number(forecast):delta;
 const desc={cot:'Mua ròng',vix:'VIX',dxy:'USD',real:'Lợi suất thực',cpi:'CPI',jobs:'Việc làm',un:'Thất nghiệp',fed:'Xác suất hạ lãi suất'};
 const explanation=q||k==='pboc'?(x>0?'Mua ròng':x<0?'Bán ròng':'Cân bằng'):(desc[k]||'')+(forecast!==undefined?(diff>0?' cao hơn dự báo':diff<0?' thấp hơn dự báo':' đúng dự báo'):(delta>0?' tăng':delta<0?' giảm':' đi ngang'));
 const mark=rules.side(k,x,['cpi','jobs'].includes(k)?diff:delta),known=mark!==undefined,side=mark||0;
 if(k!=='ratio'){
 const slight=known&&!side&&(q||k==='pboc'?x:k==='vix'&&x<20?0:diff)?' nhẹ':'';
 // PBoC đã nằm trong số của các ngân hàng trung ương nên không đếm hai lần.
 if(known&&k!=='pboc')signals.push([{cot:'Quỹ đầu cơ',vix:'VIX',dxy:'USD',real:'Lợi suất thực',cpi:'CPI',un:'Thất nghiệp',jobs:'Việc làm',etf:'ETF',cb:'NHTW'}[k],side]);
 const state=!known?'Chưa đủ dữ liệu':side>0?'Có lợi cho vàng':side<0?'Bất lợi cho vàng':'Trung tính';
 card.querySelector('figure').insertAdjacentHTML('beforebegin','<div class="impact '+(side>0?'pos':side<0?'neg':'')+'">'+state+(known?' · '+explanation+slight:'')+'</div>');
 Object.assign(info[k],{side,move:explanation,state:state+(known?' · '+explanation+slight:'')})
 }
 if(q&&DB.flowCheck){
 card.querySelector('p').textContent=(k==='etf'?'Thay đổi lượng vàng ETF toàn cầu nắm giữ. ':'Mua bán ròng do các ngân hàng trung ương báo cáo. ')+(DB.flowStatus?.[flow]?'Kiểm tra WGC ngày ':'Chưa lấy được báo cáo mới khi kiểm tra ngày ')+new Date(DB.flowCheck).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+'. Kiểm tra hằng ngày, số liệu theo '+(monthly?'tháng.':'quý.')
 }


 if(k==='cot'){
 const [,long,short]=DB.cotRows.at(-1),nets=DB.cot.map(r=>r[1]),below=Math.round(nets.filter(v=>v<x).length/nets.length*100);
 card.querySelector('p').textContent='Mua '+long.toLocaleString('vi-VN')+' · Bán '+short.toLocaleString('vi-VN')+'. Mức mua ròng cao hơn '+below+'% số tuần trong 3 năm qua. Mỗi hợp đồng 100 oz. Số liệu công bố chậm vài ngày.'
 }
 if(k==='ratio')card.querySelector('p').textContent='Bạc '+fmt(DB.silver.at(-1)[1])+' USD/oz. '+note+' Tỷ lệ cao nghĩa là vàng đắt so với bạc.';
 if(k==='pboc'){
 let i=holdings.length-1;while(i>0&&holdings[i][1]>holdings[i-1][1])i--;
 const streak=months(holdings[i][0],d);
 card.querySelector('p').textContent='Tổng dự trữ '+Math.round(holdings.at(-1)[1]).toLocaleString('vi-VN')+' tấn'+(streak>1?' · Mua ròng '+streak+' tháng liên tiếp':'')+'. '+(DB.pbocOK?'Kiểm tra nguồn ngày ':'Chưa lấy được số mới khi kiểm tra ngày ')+new Date(DB.pbocCheck).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+'. Công bố khoảng ngày 7 hằng tháng.'
 }
 if(['cot','ratio','pboc'].includes(k))info[k].extra=card.querySelector('p').textContent;
 cards[k].plot=[card.querySelector('figure'),a,label,bar,k,u]
 }
 mini();summary();if(detail.open)show(opened)
}
// Biểu đồ nhỏ trong từng dòng, dùng cùng dữ liệu với biểu đồ lớn.
function spark([,a,,bar,k]){
 const v=a.map(r=>r[1]),lo=Math.min(...v,bar?0:Infinity),hi=Math.max(...v,bar?0:-Infinity),X=i=>(i+.5)/v.length*100,Y=y=>hi===lo?17:31-(y-lo)/(hi-lo)*28;
 return '<svg viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true">'+(bar?v.map((y,i)=>'<path d="M'+X(i)+' '+Y(0)+'V'+Y(y)+'" stroke="'+(y<0?'#bd6049':'#14776e')+'" stroke-width="'+70/v.length+'"/>').join(''):'<polyline fill="none" stroke="'+(k==='gold'?'#b5831e':'#14776e')+'" stroke-width="1.6" vector-effect="non-scaling-stroke" points="'+v.map((y,i)=>X(i)+','+Y(y)).join(' ')+'"/>')+'</svg>'
}
const short={real:'Lợi suất thực 10 năm',cpi:'CPI Mỹ'},names=Object.fromEntries(list.map(([k,name])=>[k,name]));
function mini(){
 document.getElementById('mini').innerHTML=groups.map(([title,keys])=>'<div class="col"><h3>'+title+'</h3>'+keys.map(k=>{
 const f=info[k],value=f.odds?f.odds.map((v,i)=>'<span class="tag '+['neg','','pos'][i]+'">'+['Tăng','Giữ','Giảm'][i]+' '+v+'</span>').join(''):f.value+' <small>'+f.unit+'</small>'+(f.delta?'<span class="d" style="color:'+(f.down?'#b34c35':'#157961')+'">'+f.delta+'</span>':'');
 return '<button class="m'+(f.odds?' odds':'')+'" data-key="'+k+'" title="'+(f.state||'')+'"><span><span class="t"><i class="dot '+(f.side>0?'pos':f.side<0?'neg':'')+'"></i>'+(f.name||short[k]||names[k])+'</span><span class="v">'+value+'</span></span>'+(cards[k].plot?spark(cards[k].plot):'')+'</button>'
 }).join('')+'</div>').join('')
}
function show(k){
 opened=k;detail.lastElementChild.replaceChildren(cards[k].card);if(!detail.open)detail.showModal();
 if(cards[k].plot)plot(...cards[k].plot)
}
document.getElementById('mini').onclick=e=>{const row=e.target.closest('.m');if(row)show(row.dataset.key)};
for(const box of document.querySelectorAll('dialog')){
 box.querySelector('.x')?.addEventListener('click',()=>box.close());
 // Bấm ra vùng tối bên ngoài để đóng, trừ ô nhập dữ liệu để không mất nội dung.
 if(box!==editor)box.addEventListener('click',e=>{if(e.target!==box)return;const r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()})
}
function plot(el,a,label,bar,k,u,more=[]){
 const w=el.clientWidth||320,h=151,c=k==='gold'?'#b5831e':'#14776e',v=a.map(r=>r[1]),all=v.concat(more.flatMap(m=>m.v.filter(z=>z!==null))),lo=Math.min(...all,bar?0:Infinity),hi=Math.max(...all,bar?0:-Infinity),n=v.length;
 const X=i=>48+(w-60)*(i+.5)/n,Y=x=>hi===lo?74:134-(x-lo)*120/(hi-lo),points=v.map((x,i)=>X(i)+','+Y(x)).join(' ');
 let svg='<svg viewBox="0 0 '+w+' 165" role="img" aria-label="'+label(a[0][0])+' đến '+label(a.at(-1)[0])+'">';
 for(const z of new Set([hi,(lo+hi)/2,lo]))svg+='<path stroke="#e4eae6" d="M48 '+Y(z)+'H'+w+'"/><text y="'+(Y(z)+4)+'" font-size="11" fill="#667870">'+fmt(Math.abs(z)>=1e4?Math.round(z):z)+'</text>';
 if(bar)svg+=v.map((x,i)=>'<path stroke="'+(x<0?'#bd6049':c)+'" stroke-width="'+(w-60)/n*.63+'" d="M'+X(i)+' '+Y(0)+'V'+Y(x)+'"/>').join('');
 else svg+='<defs><linearGradient id="'+k+'" x2="0" y2="1"><stop stop-color="'+c+'" stop-opacity=".22"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></linearGradient></defs><polygon points="'+X(0)+',138 '+points+' '+X(n-1)+',138" fill="url(#'+k+')"/><polyline points="'+points+'" stroke="'+c+'" stroke-width="2" fill="none"/><circle cx="'+X(n-1)+'" cy="'+Y(v.at(-1))+'" r="3" fill="'+c+'"/>';
 for(const m of more)svg+='<polyline points="'+m.v.flatMap((z,i)=>z===null?[]:[X(i)+','+Y(z)]).join(' ')+'" stroke="'+m.color+'" stroke-width="1.4" fill="none"/>';
 el.innerHTML=svg+'<g font-size="11" fill="#647772"><text x="46" y="161">'+label(a[0][0])+'</text><text text-anchor="end" x="'+w+'" y="161">'+(n>1?label(a.at(-1)[0]):'')+'</text></g><line y1="9" y2="139" stroke="#57706b" visibility="hidden"/></svg><output hidden></output>';
 const o=el.lastChild,l=el.querySelector('line');
 el.onpointermove=el.onpointerdown=e=>{let i=Math.max(0,Math.min(n-1,Math.floor((e.clientX-el.getBoundingClientRect().left-48)*n/(w-60))));o.hidden=false;o.textContent=label(a[i][0])+' · '+fmt(v[i])+' '+u+more.map(m=>m.v[i]===null?'':' · '+m.name+' '+fmt(m.v[i])).join('');l.setAttribute('visibility','visible');for(let t of ['x1','x2'])l.setAttribute(t,X(i));o.style.left=Math.max(0,Math.min(w-o.offsetWidth,X(i)-60))+'px'};
 el.onpointerleave=()=>{o.hidden=true;l.setAttribute('visibility','hidden')}
}
window.onresize=render;

;(()=>{
const $=id=>document.getElementById(id),C=$('chart'),ctx=C.getContext('2d'),names=['Vàng · GC','WTI','DXY','US10Y'],colors=['#c68c12','#22282d','#1968e1','#8944d6'],units=['USD/oz','USD/thùng','điểm','%'];
const frames={'5m':['m',300],'15m':['m',900],'30m':['m',1800],'1H':['h',3600],'4H':['h',14400],'1D':['d',86400],'1W':['d',604800],'1M':['d',0]};
let data,frame='1H',visible=[true,true,true,true],series,axis,offset=0,count=0,drag,view,latest=0;
const vn=(t,short=false)=>new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',...(short?{}:{hour:'2-digit',minute:'2-digit',hour12:false})});
const num=(x,n=2)=>x.toLocaleString('vi-VN',{minimumFractionDigits:n,maximumFractionDigits:n}),sign=(x,n=2)=>(x>0?'+':'')+num(x,n),val=(x,i)=>num(x,i>1?3:2)+(i===3?'%':'');
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Giá trong ngày chỉ ghi giờ, giá của ngày trước ghi ngày.
const when=t=>vn(t,true)===vn(Date.now(),true)?vn(t).slice(0,5):vn(t,true);
function latestPrice(i){
 const last=data['m'+i]?.at(-1)||data['h'+i]?.at(-1),p=data['d'+i]?.filter(r=>r[0]<Math.floor(last?.[0]/86400)*86400).at(-1)?.[4];
 return [last,last&&p?(i===3?(last[4]-p)*100:100*(last[4]/p-1)):null]
}
function quotes(){
 $('quotes').innerHTML=names.map((name,i)=>{
 const [last,v]=latestPrice(i);
 if(!last)return '<button disabled>'+name+' · Thiếu giá</button>';
 const x=last[4];
 return '<button aria-pressed="'+visible[i]+'" title="Bật hoặc tắt '+name+' · Giá lúc '+vn(last[0]*1000)+'"><span class="name"><i style="background:'+colors[i]+'"></i>'+name+'<small>'+when(last[0]*1000)+'</small><span>'+(visible[i]?'✓':'+')+'</span></span><strong>'+val(x,i)+'</strong> <span style="color:'+(v>=0?'var(--up)':'var(--down)')+'">'+(v!==null?sign(v,i===3?1:2)+(i===3?' bp':'%'):'—')+'</span></button>'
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
// Ngày chính thức nằm trong schedule.json, giờ New York.
const official=[['jobs','Việc làm Mỹ · Nonfarm','08:30',/non-?farm|unemployment rate|hourly earnings/i],['cpi','Lạm phát CPI Mỹ','08:30',/\bCPI\b/i],['fed','Quyết định lãi suất Fed','14:00',/federal funds|FOMC (statement|press|economic)/i]];
function newYork(day,time){
 const guess=Date.parse(day+'T'+time+'Z'),hour=+new Date(guess+5*36e5).toLocaleString('en-US',{timeZone:'America/New_York',hour:'2-digit',hourCycle:'h23'});
 return guess+(hour===+time.slice(0,2)?5:4)*36e5
}
let agenda=[];
const left=t=>{const m=Math.ceil((t-Date.now())/60000);return 'còn '+(m>=1440?Math.floor(m/1440)+' ngày':Math.floor(m/60)+' giờ '+m%60+' phút')};
function events(){
 const now=Date.now(),feed=data.events||[];
 // Sự kiện cùng loại trong lịch tuần tự động được ưu tiên để không hiện trùng.
 const planned=official.flatMap(([key,title,time,re])=>(data.schedule?.[key]||[]).map(d=>[newYork(d,time),title]).filter(([t])=>!feed.some(e=>re.test(e[1])&&Math.abs(e[0]-t)<7*864e5)));
 const dates=[...feed,...planned].filter(([t])=>t>now).sort((a,b)=>a[0]-b[0]);
 agenda=dates.slice(0,6).map(([t,title,...r])=>[t,title.replace('FOMC Meeting Minutes','Biên bản họp FOMC'),...r]);
 $('events').innerHTML=agenda.slice(0,4).map(([t,title,f,p])=>{return '<div class="entry"><em>'+safe(title)+'</em><small>'+vn(t)+' · '+left(t).replace('c','C')+'</small>'+(f||p?'<p>Dự báo '+safe(f||'—')+' · Trước '+safe(p||'—')+'</p>':'')+'</div>'}).join('')||'<p>Chưa có sự kiện mới trong lịch đã tải.</p>';
 summary()
}
// Ô nhận định và vùng giá: ghép câu theo quy tắc cố định từ các nhãn và giá mới nhất.
const tally=v=>signals.filter(x=>x[1]===v).length;
function verdict(){
 const up=tally(1),down=tally(-1);
 return 'Vàng '+({'Tăng':'trong xu hướng tăng','Giảm':'trong xu hướng giảm'}[trend]||'chưa rõ xu hướng')+', '+(up>down?'nhiều yếu tố có lợi hơn':up<down?'nhiều yếu tố bất lợi hơn':'các yếu tố đang cân bằng')+' ('+up+' có lợi, '+down+' bất lợi)'
}
const whole=x=>num(x,0),pct1=x=>(x>0?'+':'')+num(x,1)+'%';
summary=()=>{
 const lv=data&&rules.levels(data),[,change]=data?latestPrice(0):[],next=agenda[0],fed=info.fed?.odds,out=[];
 if(lv&&change!==null)out.push('Vàng '+(Math.abs(change)<.005?'gần như không đổi':(change<0?'giảm ':'tăng ')+num(Math.abs(change))+'%')+' so với phiên trước. Phiên này đã dao động '+whole(lv.high-lv.low)+' USD, bằng '+whole((lv.high-lv.low)/lv.adr*100)+'% mức trung bình mỗi ngày.');
 if(fed){const top=fed.map((v,i)=>[parseFloat(v),i]).sort((a,b)=>b[0]-a[0])[0];out.push('Thị trường đặt '+top[0]+'% khả năng Fed '+['tăng','giữ nguyên','giảm'][top[1]]+' lãi suất ở cuộc họp '+info.fed.name.slice(-10)+'.')}
 if(next)out.push('Sắp tới: <b>'+safe(next[1])+'</b>, '+vn(next[0])+' ('+left(next[0])+').');
 const label={cot:'Quỹ đầu cơ',real:'Lợi suất thực',etf:'ETF',cb:'NHTW'},chips=v=>['dxy','real','fed','cpi','un','jobs','etf','cb','cot','vix'].filter(k=>info[k]?.move&&info[k].side===v).map(k=>'<button class="tag '+(v>0?'pos':v<0?'neg':'')+'" data-key="'+k+'">'+(['cot','etf','cb'].includes(k)?label[k]+' '+info[k].move.toLowerCase():info[k].move)+'</button>').join('')||'<small>Không có</small>';
 $('verdict').innerHTML='<h2>Nhận định hôm nay</h2><p class="say">'+verdict()+'</p>'+(out.length?'<p class="txt">'+out.join(' ')+'</p>':'')+[[1,'▲ Hỗ trợ vàng','up'],[-1,'▼ Gây áp lực','down'],[0,'● Trung tính','']].map(([v,t,c])=>'<div class="factors"><b class="'+c+'">'+t+'</b><div>'+chips(v)+'</div></div>').join('')+'<small class="foot">Tự ghép theo quy tắc, không phải khuyến nghị. <button class="text" id="trustbtn">Nhãn có đáng tin không?</button></small>';
 $('trustbtn').onclick=showTrust;
 if(!lv){$('levels').innerHTML='<h2>Vùng giá và ADR</h2><p>Chưa có giá mới.</p>';return}
 const row=([name,v])=>'<div class="level"><span>'+name+'</span><b>'+whole(v)+'</b><span>'+pct1((v/lv.price-1)*100)+'</span></div>',used=(lv.high-lv.low)/lv.adr*100;
 $('levels').innerHTML='<h2>Vùng giá và ADR <small>USD/oz</small></h2>'+lv.marks.filter(x=>x[1]>lv.price).map(row).join('')+'<div class="level now"><span>Giá hiện tại</span><b>'+whole(lv.price)+'</b><span></span></div>'+lv.marks.filter(x=>x[1]<=lv.price).map(row).join('')
 +'<div class="adr"><div class="level"><span title="Trung bình khoảng cách từ giá thấp nhất đến cao nhất mỗi phiên, 14 phiên gần nhất">ADR · Biến động mỗi ngày</span><b>'+whole(lv.adr)+' USD</b><span>'+num(lv.adr/lv.price*100,1)+'%</span></div><div class="bar"><i style="width:'+Math.min(100,used)+'%"'+(used>100?' class="over"':'')+'></i></div><small>Phiên này '+whole(lv.low)+' – '+whole(lv.high)+': '+whole(lv.high-lv.low)+' USD, '+whole(used)+'% ADR · 5 phiên gần nhất '+whole(lv.adr5)+' USD</small></div>'
};
$('verdict').onclick=e=>{const k=e.target.dataset.key;if(k)show(k)};
const factorNames={trend:'Xu hướng giá',dxy:'USD',real:'Lợi suất thực',cot:'Quỹ đầu cơ (3 năm)',vix:'VIX',fed:'Fed',cpi:'CPI',un:'Thất nghiệp',jobs:'Việc làm',etf:'ETF',cb:'Ngân hàng trung ương'};
function showTrust(){
 const box=$('trust').lastElementChild;
 if(!data){box.innerHTML='<p>Chưa tải được giá để kiểm tra.</p>';$('trust').showModal();return}
 const t=rules.trust(data,DB);
 box.innerHTML='<h2>Nhãn có đáng tin không?</h2><p>Tỷ lệ vàng cao hơn sau 5 phiên, tính từ những ngày có nhãn trong lịch sử giá đang có. Không xét nhãn nào thì tỷ lệ là <b>'+t.base.up+'%</b>.</p><table><thead><tr><th>Yếu tố</th><th>Khi có lợi</th><th>Khi bất lợi</th><th>Chênh lệch</th></tr></thead><tbody>'+t.rows.map(r=>'<tr><td>'+factorNames[r.k]+'</td>'+(r.ok?'<td>'+r.good.up+'%</td><td>'+r.bad.up+'%</td><td>'+(r.good.up-r.bad.up>0?'+':'')+(r.good.up-r.bad.up)+' điểm</td>':'<td colspan="3"><small>'+(r.logged!==null?'Đang ghi nhật ký · '+r.logged+' phiên':'Quá ít lần xuất hiện để kết luận')+'</small></td>')+'</tr>').join('')+'</tbody></table><p>Chênh lệch càng lớn thì nhãn càng có ích. Gần 0 nghĩa là nhãn chỉ giúp giải thích, không giúp đoán giá. Kết quả quá khứ không bảo đảm cho tương lai, và các phiên gần nhau có kết quả trùng lặp nên con số chỉ mang tính tham khảo.</p>';
 $('trust').showModal()
}
// Thẻ xu hướng vàng và DXY dùng cùng giá mới nhất với bảng giá phía trên.
function syncCards(){
 const gold=rules.closes(data,0),dxy=rules.closes(data,2);if(gold)DB.gold=gold;if(dxy)DB.dxy=dxy;
 DB.fedOdds=data.fedOdds;
 const recent=(data.d0||[]).filter(r=>r[0]*1000>Date.now()-365*864e5);
 if(recent.length)DB.goldRange=[Math.min(...recent.map(r=>r[3])),Math.max(...recent.map(r=>r[2]))];
 if(data.vix)DB.vix=data.vix;
 if(data.cot){DB.cotRows=data.cot;DB.cot=rules.nets(data)}
 if(data.silver){DB.silver=data.silver;const silver=new Map(data.silver);DB.ratio=DB.gold.filter(r=>silver.has(r[0])).map(([d,x])=>[d,x/silver.get(d)])}
 render()
}
const sticker=(name,e)=>{
 if(!e)return '';
 const [d,l]=e;return '<span class="tag '+(d>0?'pos':d<0?'neg':'')+'">'+name+' '+(d?(d>0?'▲':'▼')+' '+['','Nhẹ','Vừa','Mạnh'][l]:'2 chiều')+'</span>'
};
let stories=[];
function paint(reset){
 stories=(data.news||[]).filter(n=>n.t>Date.now()-4*864e5&&/^https:\/\/vnexpress\.net\//.test(n.url));
 syncCards();quotes();build(reset);events();
 $('news').innerHTML=stories.slice(0,4).map(n=>'<div class="entry brief"><a target="_blank" rel="noopener" title="'+safe(n.title)+'" href="'+safe(n.url)+'">'+safe(n.title)+'</a><div><small>'+vn(n.t)+(n.topic?' · '+safe(n.topic):'')+'</small>'+sticker('Vàng',n.gold)+sticker('USD',n.usd)+'</div></div>').join('')||'<p>Chưa có tin phù hợp trong 4 ngày gần nhất.</p>';
 $('checked').textContent='Bản dữ liệu '+vn(data.checked)+' · GMT+7';
 $('health').textContent='Kiểm tra mỗi 5 phút · Nguồn và GitHub có thể trễ. '+(Date.now()-data.checked>900000?'Bản dữ liệu đã quá 15 phút. ':'')+(data.errors.length?'Một số nguồn chưa cập nhật được. ':'')+'Tin kiểm tra mỗi lần cập nhật, lịch và Fed mỗi 30 phút.';
}
async function load(){
 $('refresh').disabled=true;
 try{const res=await fetch('market.json?t='+Date.now(),{cache:'no-store'});if(!res.ok)throw Error();const next=await res.json();if(DB.flowCheck&&new Date(next.checked+25200000).toISOString().slice(0,10)!==new Date(DB.flowCheck+25200000).toISOString().slice(0,10)){const rr=await fetch('data.js?t='+Date.now(),{cache:'no-store'});if(rr.ok){Object.assign(DB,JSON.parse((await rr.text()).slice(10)))}}if(!next.h0?.length)throw Error();let first=!data;data=next;paint(first);latest=Date.now()}
 catch(e){console.error(e);$('checked').textContent=$('health').textContent='Không tải được bản mới. '+(data?'Đang giữ dữ liệu cũ.':'Mở trang qua GitHub Pages hoặc máy chủ HTTP.')}
 finally{$('refresh').disabled=false}
}
// Hỏi AI: ghép vai trò, số liệu đang hiển thị và câu hỏi để dán vào Claude. Không gửi gì từ trang này.
function prompt(){
 const out=['Bạn là chuyên gia phân tích tài chính, chuyên về vàng, USD, lãi suất và kinh tế vĩ mô. Trả lời bằng tiếng Việt, dễ hiểu.','',
 'Nếu câu hỏi về thị trường, trình bày: (1) kết luận ngắn; (2) số liệu dẫn chứng; (3) kịch bản tăng và giảm; (4) rủi ro; (5) điều gì sẽ khiến nhận định sai. Tìm tin mới trên mạng khi cần và ghi nguồn. Phân biệt số liệu với suy luận, nói rõ khi thiếu dữ liệu, không bịa số. Câu hỏi khác thì trả lời bình thường.',''];
 if(!data)out.push('Chưa tải được số liệu từ trang.');
 else{
 const full=t=>vn(t).replace('-','/')+'/'+new Date(t+25200000).getUTCFullYear();
 out.push('SỐ LIỆU TỪ TRANG KIM CHỈ NAM, cập nhật '+full(data.checked)+' giờ Việt Nam. Vàng là hợp đồng tương lai COMEX. Nhãn tác động do trang tự xếp, chỉ để tham khảo.','','Giá:');
 names.forEach((name,i)=>{const [last,change]=latestPrice(i);if(last)out.push('- '+name+': '+val(last[4],i)+(i===3?'':' '+units[i])+(change===null?'':' ('+sign(change,i===3?1:2)+(i===3?' bp':'%')+' so với phiên trước)')+', lúc '+full(last[0]*1000))});
 for(const [title,keys] of groups){out.push('',title+':');for(const k of keys){const f=info[k];out.push('- '+(f.name||list.find(r=>r[0]===k)[1])+': '+(f.odds?'xác suất tăng '+f.odds[0]+', giữ '+f.odds[1]+', giảm '+f.odds[2]:f.value+' '+f.unit)+(f.delta?' (thay đổi '+f.delta+' so với kỳ trước)':'')+(f.when?', kỳ '+f.when:'')+[f.state&&' · '+f.state,f.extra&&'. '+f.extra].filter(Boolean).join(''))}}
 const lv=rules.levels(data),t=rules.trust(data,DB);
 if(lv)out.push('','Vùng giá (USD/oz):',...lv.marks.map(([n,v])=>'- '+n+': '+whole(v)),'- ADR 14 phiên (trung bình cao nhất trừ thấp nhất mỗi ngày): '+whole(lv.adr)+' USD, 5 phiên gần nhất: '+whole(lv.adr5)+' USD','- Phiên '+date(lv.day)+': thấp '+whole(lv.low)+', cao '+whole(lv.high)+', bằng '+whole((lv.high-lv.low)/lv.adr*100)+'% ADR');
 out.push('','Nhận định tự động của trang: '+verdict()+'.','Độ tin cậy của nhãn, tỷ lệ vàng tăng sau 5 phiên (bình thường '+t.base.up+'%): '+t.rows.filter(r=>r.ok).map(r=>factorNames[r.k]+' có lợi '+r.good.up+'%, bất lợi '+r.bad.up+'%').join('; ')+'.');
 out.push('','Lịch kinh tế Mỹ:',...agenda.map(([t,title,f,p])=>'- '+full(t)+': '+title+(f||p?' (dự báo '+(f||'—')+', trước '+(p||'—')+')':'')));
 out.push('','Tiêu đề tin gần đây (VnExpress):',...stories.map(n=>'- '+vn(n.t)+': '+n.title))
 }
 out.push('','CÂU HỎI: '+($('question').value.trim()||'Phân tích tổng quan thị trường vàng lúc này.'));return out.join('\n')
}
const refill=()=>{$('prompt').value=prompt();$('askstate').textContent='Sang Claude, dán vào ô chat rồi gửi.'};
$('chips').innerHTML=['Vàng tuần này nên chú ý gì?','Vì sao vàng đang tăng hoặc giảm?','Fed tăng lãi suất thì vàng ra sao?','Giải thích COT dễ hiểu'].map(q=>'<button>'+q+'</button>').join('');
$('chips').onclick=e=>{if(e.target.tagName==='BUTTON'){$('question').value=e.target.textContent;refill()}};
$('question').oninput=refill;$('askbtn').onclick=()=>{refill();$('ask').showModal()};
// Chép ngay trong lúc bấm để trình duyệt không chặn, rồi liên kết tự mở Claude.
$('go').onclick=e=>{
 refill();
 const box=document.createElement('textarea');box.value=$('prompt').value;box.readOnly=true;box.style.cssText='position:fixed;top:0;opacity:0;font-size:16px;height:1px';
 $('ask').append(box);box.select();box.setSelectionRange(0,box.value.length);let ok=false;try{ok=document.execCommand('copy')}catch{}box.remove();
 if(ok){$('askstate').textContent='Đã chép. Sang Claude, dán vào ô chat rồi gửi.';return}
 e.preventDefault();$('askmore').open=true;$('prompt').select();$('askstate').textContent='Trình duyệt không cho chép tự động. Hãy chép nội dung bên dưới rồi mở claude.ai.'
};
$('refresh').onclick=load;setInterval(load,300000);setInterval(()=>{if(data)events()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-latest>300000)load()});
new ResizeObserver(()=>draw()).observe(C);save(true);load();
})();


