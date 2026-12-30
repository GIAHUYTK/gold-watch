// Gửi tin tóm tắt mỗi phiên qua Telegram. Token và mã chat nằm trong GitHub Secrets, không in ra nhật ký.
import fs from 'node:fs';
import './rules.js';
import {h4,poc,analyse,trading,sessions,bias,plan,grade} from './h4.mjs';
const {TELEGRAM_TOKEN:token,TELEGRAM_CHAT:chat,GITHUB_EVENT_NAME:event}=process.env,api=process.env.TELEGRAM_API||'https://api.telegram.org';
const {closes,levels,calendar}=globalThis.rules,dbFile='docs/data.js',now=Date.now();
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const num=(x,n=0)=>x.toLocaleString('vi-VN',{minimumFractionDigits:n,maximumFractionDigits:n});
const time=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(t).map(x=>[x.type,x.value]));return p.hour+':'+p.minute+' '+p.day+'/'+p.month};
async function call(method,body){
 const r=await fetch(api+'/bot'+token+'/'+method,{method:'POST',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const o=await r.json().catch(()=>({}));
 if(!o.ok)throw Error('Telegram '+r.status+' '+(o.description||''));
 return o.result
}
const good=r=>r.slice(0,5).every(v=>Number.isFinite(v)&&v>0);
async function yahoo(range,interval){
 for(const host of ['query1','query2'])try{
 const r=await fetch((process.env.YAHOO_API||'https://'+host+'.finance.yahoo.com')+'/v8/finance/chart/GC=F?range='+range+'&interval='+interval,{signal:AbortSignal.timeout(14000),headers:{'User-Agent':'Mozilla/5.0'}});
 const o=(await r.json()).chart.result[0],q=o.indicators.quote[0],rows=o.timestamp.map((t,i)=>[t,q.open[i],q.high[i],q.low[i],q.close[i],q.volume[i]]).filter(good);
 if(rows.length>100)return rows
 }catch{}
 throw Error('Không tải được giá COMEX '+interval)
}
// Vàng giao ngay XAU/USD từ Twelve Data, nến 1 giờ theo UTC.
async function spot(){
 const key=process.env.TWELVE_KEY;if(!key)return;
 const r=await fetch((process.env.TWELVE_API||'https://api.twelvedata.com')+'/time_series?symbol=XAU/USD&interval=1h&outputsize=1000&timezone=UTC',{signal:AbortSignal.timeout(15000),headers:{Authorization:'apikey '+key}}),o=await r.json();
 if(!Array.isArray(o.values))throw Error('Twelve Data '+(o.code||r.status)+' '+String(o.message||'').replaceAll(key,'***').slice(0,160));
 return o.values.map(v=>[Date.parse(v.datetime.replace(' ','T')+'Z')/1000,+v.open,+v.high,+v.low,+v.close]).filter(good).sort((a,b)=>a[0]-b[0])
}
export async function frame(m,db){
 const [hours,fine]=await Promise.all([yahoo('3mo','1h'),yahoo('1mo','5m')]),future=h4(hours,now);
 let bars=future,rows=hours,shift=0,source='COMEX';
 try{
 const live=await spot();
 if(live){
 const b=h4(live,now),at=new Map(hours.map(r=>[r[0],r[4]])),gaps=live.filter(r=>at.has(r[0])).slice(-24).map(r=>r[4]-at.get(r[0])).sort((x,y)=>x-y),gap=gaps[gaps.length>>1];
 if(b.length<60||b.at(-1)[0]!==future.at(-1)[0]||!(Math.abs(gap)<future.at(-1)[4]*.03))throw Error('Giá giao ngay thiếu hoặc lệch xa COMEX');
 bars=b;rows=live;shift=gap;source='XAU/USD'
 }
 }catch(e){console.log('::warning::'+e.message)}
 const p=poc(fine,future.at(-30)[0]);
 const a={...analyse(bars),poc:p&&p+shift,source,hours},day=levels(m).day,parts=sessions(rows,day);
 // Chấm các kịch bản cũ bằng đúng nguồn giá đã dùng khi lập.
 const plans=structuredClone(db.plans||{});
 for(const [d,x] of Object.entries(plans)){
 if(!x.plan||x.result!==undefined||x.source!==source)continue;
 const after=rows.map(r=>[r,trading(r[0])[0]]).filter(([r,k])=>k>d&&r[0]>=x.from),next=after[0]?.[1];
 if(next&&next<=day)x.result=grade(x.plan,after.filter(([,k])=>k===next).map(([r])=>r))
 }
 // Mỗi phiên chỉ lập một kịch bản. Chạy lại trong ngày vẫn giữ kịch bản đầu tiên.
 if(!plans[day]&&parts.length){
 const gold=closes(m,0).slice(-50),b=bias({bars,poc:a.poc,m50:gold.reduce((s,r)=>s+r[1],0)/gold.length+shift,high:Math.max(...parts.map(x=>x[2])),low:Math.min(...parts.map(x=>x[1])),dxy:closes(m,2).slice(-6).map(r=>r[1])});
 const made=plan(a,b.score);if(made)for(const k in made)made[k]=+made[k].toFixed(2);
 plans[day]={...b,plan:made,source,from:Math.floor(now/3600000)*3600}
 }
 return {...a,parts,plans,today:plans[day],day}
}
// Nến ngày trên trang phải khớp giá theo giờ của cùng phiên, nếu không thì không gửi.
export function verify(m,hours){
 const [t,,high,low,close]=m.d0.at(-1),rows=hours.filter(r=>r[0]*1000>=t*1000-864e5+22*36e5&&r[0]*1000<t*1000+22*36e5);
 if(rows.length<4)return;
 const top=Math.max(...rows.map(r=>r[2])),bottom=Math.min(...rows.map(r=>r[3])),span=top-bottom;
 if(high-low<span*.7||close>top+span*.1||close<bottom-span*.1)throw Error('Nến ngày lệch giá theo giờ, chưa gửi tin')
}
export function message(m,f,since){
 const dxy=closes(m,2),change=(dxy.at(-1)[1]/dxy.at(-2)[1]-1)*100,gap=f.poc&&f.price-f.poc;
 const zone=z=>(num(z.lo)===num(z.hi)?num(z.lo):num(z.lo)+' – '+num(z.hi))+' ('+(z.name||'chạm '+z.n+' lần')+')';
 const out=['<b>🟡 VÀNG '+num(f.price)+'</b> · DXY '+num(dxy.at(-1)[1],2)+' ('+(change>0?'+':'')+num(change,2)+'%)','','<b>Khung H4</b>','ADR H4: '+num(f.adr)+' USD/nến'];
 if(f.poc)out.push('POC H4: '+num(f.poc)+' · giá đang '+(Math.abs(gap)<1?'ngay tại POC':(gap>0?'trên':'dưới')+' POC '+num(Math.abs(gap))+' USD'));
 if(f.inside)out.push('Giá đang trong vùng '+zone(f.inside));
 out.push('','<b>▲ Kháng cự H4</b>',...f.above.map(zone));if(!f.above.length)out.push('Chưa có, giá đang ở đỉnh 30 phiên');
 out.push('','<b>▼ Hỗ trợ H4</b>',...f.below.map(zone));if(!f.below.length)out.push('Chưa có, giá đang ở đáy 30 phiên');
 if(f.parts.length)out.push('','<b>Phiên hôm qua ('+f.day.slice(8)+'/'+f.day.slice(5,7)+')</b>',...f.parts.map(([name,lo,hi])=>name+': '+num(lo)+' – '+num(hi)));
 const t=f.today;
 if(t){
 const words={ema:['EMA20 trên EMA50 H4','EMA20 dưới EMA50 H4'],price:['giá trên EMA50 H4','giá dưới EMA50 H4'],poc:['trên POC','dưới POC'],d50:['trên trung bình 50 ngày','dưới trung bình 50 ngày'],mid:['nửa trên biên độ hôm qua','nửa dưới biên độ hôm qua'],dxy:['DXY giảm','DXY tăng']};
 const say=v=>Object.entries(t.votes).filter(([,x])=>x===v).map(([k])=>words[k][v>0?0:1]),dir=Math.abs(t.score)<2?0:Math.sign(t.score),up=say(1),down=say(-1);
 if(dir){const same=dir>0?up:down,other=dir>0?down:up;out.push('','<b>Bias hôm nay: '+(dir>0?'TĂNG 🟢':'GIẢM 🔴')+' ('+same.length+'/6 yếu tố)</b>','Ủng hộ: '+same.join(', '));if(other.length)out.push('Ngược lại: '+other.join(', '))}
 else out.push('','<b>Bias hôm nay: TRUNG LẬP ⚪ ('+up.length+' tăng, '+down.length+' giảm)</b>','Không có kịch bản mua bán.');
 const p=t.plan;
 if(p)out.push('','<b>Kịch bản '+(p.dir>0?'BUY':'SELL')+' (tham khảo)</b>','Chờ giá '+(p.dir>0?'lùi về':'hồi lên')+': '+num(p.entry),'Cắt lỗ: '+num(p.stop)+' · Chốt 1: '+num(p.tp1)+' · Chốt 2: '+num(p.tp2),'Bỏ qua nếu giá không chạm vùng trong ngày.');
 else if(dir)out.push('Chưa có vùng H4 phù hợp để lập kịch bản.')
 }
 const old=Object.entries(f.plans).filter(([d,x])=>d<f.day&&x.result!==undefined),mark=x=>(x>0?'+':'')+num(x,1)+'R';
 if(old.length){
 const [,x]=old.at(-1),filled=old.map(o=>o[1].result).filter(v=>v!==null);
 out.push('','<b>Kết quả kịch bản trước</b>',(x.plan.dir>0?'BUY ':'SELL ')+num(x.plan.entry)+': '+(x.result===null?'không khớp':x.result===2?'chạm chốt 2 ('+mark(2)+')':x.result===-1?'cắt lỗ (-1R)':'đóng cuối ngày ('+mark(x.result)+')'),'Cộng dồn: '+filled.length+' lệnh khớp, thắng '+filled.filter(v=>v>0).length+', tổng '+mark(filled.reduce((s,v)=>s+v,0)))
 }
 // Tin mới từ lần gửi trước, tin có tác động rõ xếp trước.
 const level=n=>Math.max(n.gold?.[1]||0,n.usd?.[1]||0),effect=(name,e)=>e?.[0]?name+' '+(e[0]>0?'▲':'▼')+' '+['','nhẹ','vừa','mạnh'][e[1]]:'';
 const news=(m.news||[]).filter(n=>n.t>since&&/^https:\/\/vnexpress\.net\//.test(n.url)).sort((a,b)=>level(b)-level(a)||b.t-a.t).slice(0,4);
 out.push('','<b>Tin quan trọng</b>',...news.map(n=>'• <a href="'+safe(n.url)+'">'+safe(n.title)+'</a>'+(e=>e?' ('+e+')':'')([effect('vàng',n.gold),effect('USD',n.usd)].filter(Boolean).join(', '))));
 if(!news.length)out.push('Không có tin mới phù hợp.');
 const next=calendar(m,now).slice(0,3);
 if(next.length)out.push('','<b>Lịch sắp tới</b>',...next.map(([t,title,f])=>'• '+time(t)+': '+safe(title)+(f?' (dự báo '+safe(f)+')':'')));
 if(m.errors?.length)out.push('','⚠️ Một số nguồn chưa cập nhật được.');
 out.push('','<a href="https://giahuytk.github.io/gold-watch/">Xem chi tiết</a> · Giá '+(f.source==='COMEX'?'vàng tương lai COMEX':'vàng giao ngay XAU/USD, khối lượng POC từ COMEX')+'. Không phải khuyến nghị mua bán.');
 return out.join('\n')
}
async function run(){
 if(!token){console.log('Chưa có TELEGRAM_TOKEN, bỏ qua.');return}
 if(!chat){
 // Lần đầu: trả lời mã chat cho người vừa nhắn bot, chỉ hiện trong Telegram.
 const ids=[...new Set((await call('getUpdates',{limit:20})).map(u=>u.message?.chat).filter(c=>c?.type==='private').map(c=>c.id))].slice(-3);
 for(const id of ids)await call('sendMessage',{chat_id:id,text:'Mã chat của bạn: '+id+'\nLưu mã này vào GitHub với tên TELEGRAM_CHAT.'});
 console.log(ids.length?'Đã trả lời mã chat trong Telegram.':'::warning::Hãy nhắn cho bot một tin rồi chạy lại.');return
 }
 const m=JSON.parse(fs.readFileSync('docs/market.json')),db=JSON.parse(fs.readFileSync(dbFile,'utf8').slice(10)),day=levels(m)?.day;
 if(!day)throw Error('Thiếu giá vàng');
 if(event!=='workflow_dispatch'&&db.sent?.day===day){console.log('Phiên '+day+' đã gửi.');return}
 const again=event==='workflow_dispatch'&&db.sent?.day===day,since=Math.max(now-4*864e5,again||!db.sent?now-36*36e5:db.sent.t);
 const f=await frame(m,db);verify(m,f.hours);
 await call('sendMessage',{chat_id:chat,text:message(m,f,since),parse_mode:'HTML',link_preview_options:{is_disabled:true}});
 db.sent={day,t:now};db.plans=f.plans;fs.writeFileSync(dbFile,'window.DB='+JSON.stringify(db));console.log('Đã gửi phiên '+day+', nguồn '+f.source)
}
if(process.argv[1]?.endsWith('notify.mjs'))await run().catch(e=>{console.log('::warning::'+e.message);process.exitCode=1});
