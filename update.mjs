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
 const rule=[
 [/lãi suất|\bFed\b|lạm phát|CPI|thất nghiệp|bảng lương|nới lỏng tiền tệ/i,'USD · Vàng · Trái phiếu','Kỳ vọng lãi suất thay đổi có thể tác động lên USD và lợi suất thực.'],
 [/OPEC|Hormuz|phong tỏa|nguồn cung dầu|cắt giảm sản lượng|cấm vận dầu|giá dầu/i,'WTI · Lạm phát','Gián đoạn nguồn cung có thể đẩy giá dầu và chi phí vận tải lên.'],
 [/thuế quan|áp thuế|chiến tranh thương mại|cấm xuất khẩu|hạn chế xuất khẩu|kiểm soát xuất khẩu|cấm bán chip/i,'USD · Vàng','Căng thẳng thương mại có thể làm tăng nhu cầu trú ẩn.'],
 [/ngừng bắn|không kích|tấn công.*(Iran|Nga|Ukraine|Israel)|eo biển Đài Loan|trừng phạt|đàm phán.*(Iran|Ukraine)/i,'Vàng · WTI','Leo thang có thể hỗ trợ tài sản trú ẩn. Hạ nhiệt có thể đảo chiều tác động.'],
 [/dự trữ vàng|nhập khẩu vàng|quản lý.*vàng|ngân hàng.*phá sản|khủng hoảng tài chính/i,'Vàng · USD','Theo dõi thay đổi cung cầu và thanh khoản.']
 ].find(r=>r[0].test(title));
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
