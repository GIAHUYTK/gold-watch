import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const now=Date.now(), dir='docs/',file=dir+'market.json';
const m=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
m.errors=[];m.checked=now;
async function read(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(14000),headers:{'User-Agent':'Mozilla/5.0'}});
 if(!r.ok)throw Error(r.status+' '+url);
 return r.text()
}
async function refresh(k,load){
 try{const data=await load();if(!data.length)throw Error('empty');m[k]=data;console.log(k,data.length,data.at(-1))}
 catch(e){m.errors.push(k);console.warn(k,e.message)}
}
const symbols=['GC=F','CL=F','DX-Y.NYB','%5ETNX'];
async function prices(s,range,interval){
 let o;
 for(const host of ['query1','query2']){
 try{o=JSON.parse(await read('https://'+host+'.finance.yahoo.com/v8/finance/chart/'+s+'?range='+range+'&interval='+interval)).chart.result[0];if(o?.timestamp)break}catch{}
 }
 const p=o.indicators.quote[0], map=new Map();
 o.timestamp.forEach((t,i)=>{
 const values=['open','high','low','close'].map(k=>p[k][i]);
 if(!values.every(v=>Number.isFinite(v)&&v>0))return;
 let unit=interval==='5m'?300:interval==='1h'?3600:86400;
 let time=Math.floor(t/unit)*unit;
 let row=[time,...values.map(x=>+x.toFixed(4))],old=map.get(time);
 if(old)row=[time,old[1],Math.max(old[2],row[2]),Math.min(old[3],row[3]),row[4]];
 map.set(time,row)
 });
 if(map.size<10)throw Error('short series');
 return [...map.values()]
}
for(const [kind,range,interval] of [['m','5d','5m'],['h','1mo','1h'],['d','5y','1d']]){
 if(kind==='d'&&m.daily&&now-m.daily<6*3600000)continue;
 await Promise.all(symbols.map((s,i)=>refresh(kind+i,()=>prices(s,range,interval))));
 if(kind==='d')m.daily=now;
}
if(!m.info||now-m.info>1800000){
 await refresh('news',async()=>{
 const feeds=await Promise.allSettled(['the-gioi','kinh-doanh'].map(x=>read('https://vnexpress.net/rss/'+x+'.rss')));
 let items=[];
 for(const feed of feeds)for(const item of (feed.value||'').split('<item>').slice(1)){
 const tag=k=>item.split('<'+k+'>')[1]?.split('</'+k+'>')[0]?.replace(/<!\[CDATA\[|\]\]>/g,'').replaceAll('&amp;','&').trim()||'';
 const title=tag('title'),url=tag('link'),t=Date.parse(tag('pubDate'));
 // Tin lãi suất, lạm phát trong nước không tác động trực tiếp lên USD và vàng thế giới.
 const foreign=/\bFed\b|FOMC|(?<!thẩm )Mỹ(?! phẩm| thuật| Đình| Tho)|Trump|\bECB\b|châu Âu|\bBoJ\b|Nhật Bản|\bBoE\b|Trung Quốc|toàn cầu|thế giới/;
 const rule=[
 [/lãi suất|\bFed\b|lạm phát|CPI|thất nghiệp|bảng lương|nới lỏng tiền tệ/i,'USD · Vàng · Trái phiếu','Kỳ vọng lãi suất thay đổi có thể tác động lên USD và lợi suất thực.'],
 [/OPEC|Hormuz|phong tỏa|nguồn cung dầu|cắt giảm sản lượng|cấm vận dầu|giá dầu/i,'WTI · Lạm phát','Gián đoạn nguồn cung có thể đẩy giá dầu và chi phí vận tải lên.'],
 [/thuế quan|áp thuế|chiến tranh thương mại|cấm xuất khẩu|hạn chế xuất khẩu|kiểm soát xuất khẩu|cấm bán chip/i,'USD · Vàng','Căng thẳng thương mại có thể làm tăng nhu cầu trú ẩn.'],
 [/ngừng bắn|không kích|tấn công.*(Iran|Nga|Ukraine|Israel)|eo biển Đài Loan|trừng phạt|đàm phán.*(Iran|Ukraine)/i,'Vàng · WTI','Leo thang có thể hỗ trợ tài sản trú ẩn. Hạ nhiệt có thể đảo chiều tác động.'],
 [/dự trữ vàng|nhập khẩu vàng|quản lý.*vàng|ngân hàng.*phá sản|khủng hoảng tài chính/i,'Vàng · USD','Theo dõi thay đổi cung cầu và thanh khoản.']
 ].find((r,i)=>r[0].test(title)&&(i>0||foreign.test(title)));
 if(rule&&/^https:\/\/vnexpress\.net\//.test(url)&&t<=now&&t>now-4*864e5&&!items.some(i=>i.url===url))items.push({title,url,t,assets:rule[1],note:rule[2]})
 }
 return items.sort((a,b)=>b.t-a.t).slice(0,6)
 });
 await refresh('events',async()=>JSON.parse(await read('https://nfs.faireconomy.media/ff_calendar_thisweek.json')).filter(e=>e.country==='USD'&&e.impact==='High').map(e=>[Date.parse(e.date),e.title,e.forecast,e.previous]));
 m.info=now;
}
fs.writeFileSync(file,JSON.stringify(m));
if(now-Date.parse(JSON.parse(fs.readFileSync(dir+'data.js','utf8').slice(10)).checked)>21600000){
 try{execFileSync(process.execPath,['macro.mjs'],{stdio:'inherit',timeout:95000})}catch{console.warn('Check macro data dates')}
}
for(const name of ['overview.js','overview.css','index.html'])if(fs.existsSync(name))fs.copyFileSync(name,dir+name);
const dbFile=dir+'data.js',db=JSON.parse(fs.readFileSync(dbFile,'utf8').slice(10));
const dayVN=t=>new Date(t+25200000).toISOString().slice(0,10);
if(!db.flowCheck||dayVN(now)!==dayVN(db.flowCheck)){
 const wgc='https://www.gold.org/goldhub/',months='january february march april may june july august september october november december'.split(' ');
 const text=async p=>(await read(wgc+p)).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
 const store=(key,d,x,p)=>{
 if(!Number.isFinite(x)||Math.abs(x)>800||d>dayVN(now))return;
 const obj=db[key]??={};obj[d]=[x,wgc+p]
 };
 const iso=(y,m)=>new Date(Date.UTC(y,m,1)).toISOString().slice(0,10);
 const stamp=new Date(now),yr=stamp.getUTCFullYear(),mo=stamp.getUTCMonth();
 const etf=async n=>{
 const d=iso(yr,mo-n),p='research/gold-etfs-holdings-and-flows/'+d.slice(0,7).replace('-','/');
 const s=await text(p);
 const match=s.match(/holdings (rose|grew|climbed|increased|expanded|declined|fell|dropped|decreased|slid|were down|were up|shrank|contracted|by) (?:by )?(\d+(?:\.\d+)?)t to (?:a record (?:high of )?)?[\d,]+t/i);
 if(!match)return false;
 const negative=/declined|fell|dropped|decreased|slid|down|shrank|contracted/i.test(match[1]);
 if(match[1]==='by'&&!/lifted global holdings by/.test(s))return false;
 store('fundFlow',iso(yr,mo-n-1),+match[2]*(negative?-1:1),p);return true
 };
 const bank=async p=>{
 const s=await text(p),[,y,m]=p.match(/(\d{4})\/(\d\d)\//);
 const d=iso(+y,+m-3),month=months[+d.slice(5,7)-1];
 const desc=s.split('"description": "').find(x=>x.slice(0,380).toLowerCase().includes(month))?.split('"')[0]?.slice(0,380);
 if(!desc)return false;
 const hit=desc.match(/(?:^|\s)(\d+(?:\.\d+)?)t\b/i);
 if(!hit)return false;
 const context=desc.slice(0,hit.index+30);
 if(!/central banks?|gold buying|gold purchases/i.test(context)||!/bought|buying|net purchases|net sales|net selling/i.test(context))return false;
 store('bankFlow',d,+hit[1]*(/net sales|net selling/i.test(context)?-1:1),p);return true
 };
 const check=async tasks=>(await Promise.allSettled(tasks)).some(x=>x.value===true);
 let links=[];
 try{links=[...new Set([...(await read(wgc+'gold-focus')).matchAll(/href="\/goldhub\/(gold-focus\/\d{4}\/\d\d\/central-bank[^"?]+)/g)].map(a=>a[1]))].slice(0,4)}catch{}
 if(!db.bankFlow)links.push('gold-focus/2026/10/central-bank-gold-statistics-central-banks-continue-summer-spree-august','gold-focus/2026/11/central-bank-gold-statistics-september-2026','gold-focus/2026/12/central-bank-gold-buying-marches-october');
 const [fundOK,bankOK]=await Promise.all([check((db.fundFlow?[0,1]:[0,1,2,3]).map(etf)),check([...new Set(links)].map(bank))]);
 db.flowCheck=now;db.flowStatus={fundFlow:fundOK,bankFlow:bankOK};
 console.log(db.fundFlow,db.bankFlow);
 fs.writeFileSync(dbFile,'window.DB='+JSON.stringify(db))
}
