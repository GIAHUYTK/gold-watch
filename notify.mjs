// Gửi tin tóm tắt mỗi phiên qua Telegram. Token và mã chat nằm trong GitHub Secrets, không in ra nhật ký.
import fs from 'node:fs';
import './rules.js';
const {TELEGRAM_TOKEN:token,TELEGRAM_CHAT:chat,GITHUB_EVENT_NAME:event}=process.env,api=process.env.TELEGRAM_API||'https://api.telegram.org';
const {closes,levels,sides,calendar,verdict}=globalThis.rules,dbFile='docs/data.js',now=Date.now();
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const num=(x,n=0)=>x.toLocaleString('vi-VN',{minimumFractionDigits:n,maximumFractionDigits:n});
const time=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(t).map(x=>[x.type,x.value]));return p.hour+':'+p.minute+' '+p.day+'/'+p.month};
async function call(method,body){
 const r=await fetch(api+'/bot'+token+'/'+method,{method:'POST',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const o=await r.json().catch(()=>({}));
 if(!o.ok)throw Error('Telegram '+r.status+' '+(o.description||''));
 return o.result
}
export function message(m,db,since){
 const lv=levels(m),gold=closes(m,0),change=(gold.at(-1)[1]/gold.at(-2)[1]-1)*100,{trend,...rest}=sides(m,db),count=v=>Object.values(rest).filter(x=>x===v).length;
 const mark=([name,v])=>'  '+num(v)+' · '+name+' ('+(v>lv.price?'+':'')+num((v/lv.price-1)*100,1)+'%)';
 const above=lv.marks.filter(x=>x[1]>lv.price).slice(-2),below=lv.marks.filter(x=>x[1]<=lv.price).slice(0,2);
 const out=['<b>🟡 VÀNG phiên '+lv.day.slice(8)+'/'+lv.day.slice(5,7)+': '+num(lv.price)+' USD ('+(change>0?'+':'')+num(change,2)+'%)</b>',verdict(trend,count(1),count(-1))+'.','','<b>Vùng giá quan trọng</b>'];
 if(above.length)out.push('▲ Phía trên',...above.map(mark));
 if(below.length)out.push('▼ Phía dưới',...below.map(mark));
 out.push('ADR: '+num(lv.adr)+' USD/ngày · phiên này '+num(lv.high-lv.low)+' USD ('+num((lv.high-lv.low)/lv.adr*100)+'%)');
 // Tin mới từ lần gửi trước, tin có tác động rõ xếp trước.
 const level=n=>Math.max(n.gold?.[1]||0,n.usd?.[1]||0),effect=(name,e)=>e?.[0]?name+' '+(e[0]>0?'▲':'▼')+' '+['','nhẹ','vừa','mạnh'][e[1]]:'';
 const news=(m.news||[]).filter(n=>n.t>since&&/^https:\/\/vnexpress\.net\//.test(n.url)).sort((a,b)=>level(b)-level(a)||b.t-a.t).slice(0,4);
 out.push('','<b>Tin quan trọng</b>',...news.map(n=>'• <a href="'+safe(n.url)+'">'+safe(n.title)+'</a>'+(e=>e?' ('+e+')':'')([effect('vàng',n.gold),effect('USD',n.usd)].filter(Boolean).join(', '))));
 if(!news.length)out.push('Không có tin mới phù hợp.');
 const next=calendar(m,now).slice(0,3);
 if(next.length)out.push('','<b>Lịch sắp tới</b>',...next.map(([t,title,f])=>'• '+time(t)+': '+safe(title)+(f?' (dự báo '+safe(f)+')':'')));
 if(m.errors?.length)out.push('','⚠️ Một số nguồn chưa cập nhật được.');
 out.push('','<a href="https://giahuytk.github.io/gold-watch/">Xem chi tiết</a> · Tự tổng hợp, không phải khuyến nghị mua bán.');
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
 await call('sendMessage',{chat_id:chat,text:message(m,db,since),parse_mode:'HTML',link_preview_options:{is_disabled:true}});
 db.sent={day,t:now};fs.writeFileSync(dbFile,'window.DB='+JSON.stringify(db));console.log('Đã gửi phiên '+day)
}
await run().catch(e=>{console.log('::warning::'+e.message);process.exitCode=1});
