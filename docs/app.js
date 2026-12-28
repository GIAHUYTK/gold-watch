const yf='https://finance.yahoo.com/quote/',fr='https://fred.stlouisfed.org/series/',wc='https://www.gold.org/goldhub/research/gold-demand-trends';
const list=[
['gold','Vàng · GC','USD/oz',yf+'GC=F','Hợp đồng tương lai COMEX'],
['oil','Dầu WTI · CL','USD/thùng',yf+'CL=F','Hợp đồng tương lai NYMEX'],
['dxy','Chỉ số USD · DXY','điểm',yf+'DX-Y.NYB','USD yếu thường hỗ trợ giá vàng.'],
['real','Lợi suất thực Mỹ 10 năm','%',fr+'DFII10','Lợi suất giảm làm giảm chi phí cơ hội giữ vàng.'],
['fed','FedWatch · Xác suất hạ','%',document.querySelector('dialog a').href,'Dữ liệu nhập tay theo kỳ họp.'],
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
 const box=document.querySelector('section');box.replaceChildren();
 const meetings=[...new Set(rows.filter(r=>r[0]==='fed').map(r=>r[3]))].sort().reverse();meeting ||= meetings[0];
 for(const [k,name,u,url,note] of list){
 let card=document.createElement('article');box.append(card);
 const q=['etf','cb'].includes(k),mo=['jobs','cpi','un'].includes(k),fed=k==='fed',bar=q||k==='jobs';
 let a=fed?Object.entries(Object.fromEntries(rows.filter(r=>r[3]===meeting&&r[0]==='fed').map(r=>[r[1],+r[2]]))).sort():DB[k]||[];
 const label=d=>q?'Q'+(+d.slice(5,7)/3)+'/'+d.slice(0,4):mo?date(d).slice(3):date(d);
 card.innerHTML='<div class="row"><h3>'+name+'</h3><a target="_blank" href="'+url+'">'+(fed?'CME':q?'WGC':mo||k==='real'?'FRED':'Yahoo')+' ↗</a></div>';
 if(!a.length){card.innerHTML+='<p>'+note+'</p>'+(fed?'<p>Chọn ngày họp trên CME và cộng xác suất của các mức lãi suất thấp hơn hiện tại. Thêm nhiều ngày để xem diễn biến.</p><button onclick="editor.showModal()">Nhập xác suất</button>':'Chưa có dữ liệu');continue}
 const [d,x]=a.at(-1),delta=x-a.at(-2)?.[1];
 a=q?a.slice(-8):mo?a.slice(-24):fed?a:a.filter(r=>Date.parse(d)-Date.parse(r[0])<=days*86400000);
 let forecast=rows.filter(r=>r[0]===k&&r[1]===d).at(-1)?.[2];
 card.innerHTML+='<div class="row"><div><strong>'+fmt(x)+'</strong> <small>'+u+'</small></div><span style="color:'+(delta<0?'#b34c35':'#157961')+'">'+(isFinite(delta)?(delta>0?'+':'')+fmt(delta)+(u==='%'?' đpt':''):'')+'</span></div><small>'+label(d)+' · '+(q?'Theo quý':mo?'Theo tháng':fed?'Nhập tay':'Theo ngày')+'</small>'+(fed?'<br>Họp <select onchange="meeting=this.value;render()">'+meetings.map(m=>'<option value="'+m+'" '+(m===meeting?'selected':'')+'>'+date(m)+'</option>').join('')+'</select>':'')+'<figure></figure><p>'+(!fed&&forecast?'Dự báo '+fmt(+forecast)+' '+u+' · Thực tế '+(x>+forecast?'cao hơn':x<+forecast?'thấp hơn':'bằng')+' dự báo. ':note)+'</p>';
 plot(card.querySelector('figure'),a,label,bar,k,u)
 }}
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
