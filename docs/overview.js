(()=>{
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
 $('matrix').innerHTML='<table><tr><th></th>'+names.map(n=>'<th>'+n+'</th>').join('')+'</tr>'+a.map((x,i)=>'<tr><th>'+names[i]+'</th>'+a.map((y,j)=>{let r=corr(x,y);return '<td style="background:'+(i===j?'#f4f6f9':'rgba('+(r>0?'0,143,111,':'213,57,62,')+(.22*Math.abs(r)||0)+')')+'">'+(isFinite(r)?num(r):'—')+'</td>'}).join('')+'</tr>').join('')+'</table>';
 $('sample').textContent=a[0].length+' biến động trên phiên chung, loại ngày UTC hiện tại. Pearson của lợi suất log giá và thay đổi US10Y theo điểm cơ bản. '+(a[0].length<10?'Mẫu nhỏ, kết quả dễ thay đổi. ':'')+'Xanh cùng chiều · Đỏ ngược chiều.'
}
$('period').onchange=matrix;
function events(){
 const now=Date.now(),dates=[...(data.events||[]),[Date.parse('2027-01-08T13:30Z'),'Việc làm Mỹ · Nonfarm'],[Date.parse('2027-01-13T13:30Z'),'Lạm phát CPI Mỹ'],[Date.parse('2027-01-28T07:00Z'),'Quyết định lãi suất Fed']].filter(([t])=>t>now).sort((a,b)=>a[0]-b[0]);
 $('events').innerHTML=dates.slice(0,6).map(([t,title,f,p])=>{let m=Math.ceil((t-now)/60000);return '<div class="entry"><small>'+vn(t)+' · Còn '+Math.floor(m/1440)+' ngày '+Math.floor(m%1440/60)+' giờ '+m%60+' phút</small><em>'+safe(title.replace('FOMC Meeting Minutes','Biên bản họp FOMC'))+'</em>'+(f||p?'<p>Dự báo '+safe(f||'—')+' · Trước '+safe(p||'—')+'</p>':'')+'</div>'}).join('')||'<p>Chưa có sự kiện mới trong lịch đã tải.</p>'
}
function paint(reset){
 quotes();build(reset);matrix();events();
 $('news').innerHTML=(data.news||[]).filter(n=>n.t>Date.now()-4*864e5&&/^https:\/\/vnexpress\.net\//.test(n.url)).map(n=>'<div class="entry"><small>'+vn(n.t)+' · '+safe(n.assets)+'</small><a target="_blank" rel="noopener" href="'+safe(n.url)+'">'+safe(n.title)+' ↗</a><p>'+safe(n.note)+'</p></div>').join('')||'<p>Chưa có tin phù hợp trong 4 ngày gần nhất.</p>';
 $('checked').textContent='Bản dữ liệu '+vn(data.checked)+' · GMT+7';
 $('health').textContent='Kiểm tra mỗi 5 phút · Nguồn và GitHub có thể trễ. '+(Date.now()-data.checked>900000?'Bản dữ liệu đã quá 15 phút. ':'')+(data.errors.length?'Một số nguồn chưa cập nhật được. ':'')+'Tin và lịch kiểm tra mỗi 30 phút.';
}
async function load(){
 $('refresh').disabled=true;
 try{const res=await fetch('market.json?t='+Date.now(),{cache:'no-store'});if(!res.ok)throw Error();const next=await res.json();if(!next.h0?.length)throw Error();let first=!data;data=next;paint(first);latest=Date.now()}
 catch(e){console.error(e);$('health').textContent='Không tải được bản mới. '+(data?'Đang giữ dữ liệu cũ.':'Mở trang qua GitHub Pages hoặc máy chủ HTTP.')}
 finally{$('refresh').disabled=false}
}
$('refresh').onclick=load;setInterval(load,300000);setInterval(()=>{if(data)events()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-latest>300000)load()});
new ResizeObserver(()=>draw()).observe(C);load();
})();
