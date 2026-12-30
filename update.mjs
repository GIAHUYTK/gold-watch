import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import './rules.js';
import {classify} from './news.mjs';
import {fedOdds,chinaGold,parseEtf,etfChange,parseBank,goldCot} from './extra.mjs';
const now=Date.now(), dir='docs/',file=dir+'market.json';
const m=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
m.errors=[];m.checked=now;m.schedule=JSON.parse(fs.readFileSync('schedule.json'));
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
// Phiên giao dịch theo giờ New York: mở 18:00 hôm trước, đóng 17:00. Chỉ giữ nến ngày của phiên đã đóng cửa.
const clock=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
function session(t,open){
 const p=Object.fromEntries(clock.formatToParts(t).map(x=>[x.type,x.value])),day=Date.UTC(p.year,p.month-1,p.day)/1000;
 return +p.hour>=open?day+86400:day
}
const running=session(now,17);
async function chart(s,range,interval){
 for(const host of ['query1','query2']){
 try{const o=JSON.parse(await read('https://'+host+'.finance.yahoo.com/v8/finance/chart/'+s+'?range='+range+'&interval='+interval)).chart.result[0];if(o?.timestamp)return o}catch{}
 }
 throw Error('no data '+s)
}
function candles(o){
 const p=o.indicators.quote[0],map=new Map();
 o.timestamp.forEach((t,i)=>{
 const values=['open','high','low','close'].map(k=>p[k][i]),time=session(t*1000,18);
 if(!values.every(v=>Number.isFinite(v)&&v>0))return;
 let row=[time,...values.map(x=>+x.toFixed(4))],old=map.get(time);
 if(old)row=[time,old[1],Math.max(old[2],row[2]),Math.min(old[3],row[3]),row[4]];
 map.set(time,row)
 });
 return map
}
async function prices(s,range,interval){
 const rows=[...candles(await chart(s,range,interval)).values()].filter(r=>r[0]<running);
 if(rows.length<10)throw Error('short series');
 // Khi phiên mới đã mở, nến ngày vừa xong của Yahoo có thể bị trống hoặc chứa giá của phiên mới.
 // So với nến dựng từ giá theo giờ: nếu thiếu hoặc không bao trùm thì thay, giá đóng cửa lấy mức chốt phiên Yahoo trả kèm.
 try{
 const built=candles(await chart(s,'5d','1h')),newest=[...built.values()].filter(r=>r[0]<running).at(-1),old=rows.find(r=>r[0]===newest?.[0]);
 const slack=newest?(newest[2]-newest[3])*.02:0;
 if(newest&&newest[0]>=rows.at(-1)[0]&&(!old||built.has(running)&&(old[2]<newest[2]-slack||old[3]>newest[3]+slack))){
 const before=rows.filter(r=>r[0]<newest[0]),settled=(await chart(s,'1d','5m')).meta.chartPreviousClose;
 // Mức chốt trùng phiên trước nữa nghĩa là Yahoo chưa chuyển ngày: giữ giá giao dịch cuối.
 if(built.has(running)&&settled>=newest[3]&&settled<=newest[2]&&Math.abs(settled-before.at(-1)[4])>1e-3)newest[4]=+settled.toFixed(4);
 console.log('dựng nến',s,JSON.stringify(newest),'thay',JSON.stringify(old));
 return [...before,newest]
 }
 }catch(e){console.warn('kiểm tra nến',s,e.message)}
 return rows
}
for(const k of Object.keys(m))if(/^[mh]\d$|^(daily|info)$/.test(k))delete m[k];
await Promise.all(symbols.map((s,i)=>refresh('d'+i,async()=>(await prices(s,'5y','1d')).map(r=>r.map(x=>+x.toFixed(3))))));
await refresh('news',async()=>{
 const feeds=await Promise.allSettled(['the-gioi','kinh-doanh'].map(x=>read('https://vnexpress.net/rss/'+x+'.rss')));
 let items=[];
 for(const feed of feeds)for(const item of (feed.value||'').split('<item>').slice(1)){
 const tag=k=>item.split('<'+k+'>')[1]?.split('</'+k+'>')[0]?.replace(/<!\[CDATA\[|\]\]>/g,'').replaceAll('&amp;','&').trim()||'';
 const title=tag('title'),url=tag('link'),t=Date.parse(tag('pubDate'));
 const effect=classify(title);
 if(effect&&/^https:\/\/vnexpress\.net\//.test(url)&&t<=now&&t>now-4*864e5&&!items.some(i=>i.url===url))items.push({title,url,t,...effect})
 }
 return items.sort((a,b)=>b.t-a.t).slice(0,8)
});
await refresh('events',async()=>JSON.parse(await read('https://nfs.faireconomy.media/ff_calendar_thisweek.json')).filter(e=>e.country==='USD'&&e.impact==='High').map(e=>[Date.parse(e.date),e.title,e.forecast,e.previous]));
const closes=async s=>(await prices(s,'5y','1d')).map(r=>[new Date(r[0]*1000).toISOString().slice(0,10),r[4]]);
await Promise.all([refresh('silver',()=>closes('SI=F')),refresh('vix',()=>closes('%5EVIX')),refresh('cot',()=>goldCot(read))]);
try{m.fedOdds=await fedOdds(m.schedule.fed,prices,now,m.fedOdds)??m.fedOdds;console.log('fed',m.fedOdds?.meeting,m.fedOdds?.rows.at(-1))}
catch(e){m.errors.push('FedWatch');console.warn('fed',e.message)}
fs.writeFileSync(file,JSON.stringify(m));
if(now-Date.parse(JSON.parse(fs.readFileSync(dir+'data.js','utf8').slice(10)).checked)>21600000){
 try{execFileSync(process.execPath,['macro.mjs'],{stdio:'inherit',timeout:95000})}catch{console.warn('Check macro data dates')}
}
for(const name of ['rules.js','overview.js','overview.css','index.html'])if(fs.existsSync(name))fs.copyFileSync(name,dir+name);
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
 const report=parseEtf(s),month=iso(yr,mo-n-1);
 if(!report)return false;
 const change=etfChange(report,db.fundLevel?.[iso(yr,mo-n-2)]);
 (db.fundLevel??={})[month]=report.total;
 if(change===undefined)return false;
 store('fundFlow',month,change,p);return true
 };
 const bank=async p=>{
 const s=await text(p),[,y,m]=p.match(/(\d{4})\/(\d\d)\//);
 const d=iso(+y,+m-3),month=months[+d.slice(5,7)-1];
 const x=parseBank(s,month);
 if(x===undefined)return false;
 store('bankFlow',d,x,p);return true
 };
 const check=async tasks=>(await Promise.allSettled(tasks)).some(x=>x.value===true);
 let links=[];
 try{links=[...new Set([...(await read(wgc+'gold-focus')).matchAll(/href="\/goldhub\/(gold-focus\/\d{4}\/\d\d\/central-bank[^"?]+)/g)].map(a=>a[1]))].slice(0,4)}catch{}
 if(!db.bankFlow)links.push('gold-focus/2026/10/central-bank-gold-statistics-central-banks-continue-summer-spree-august','gold-focus/2026/11/central-bank-gold-statistics-september-2026','gold-focus/2026/12/central-bank-gold-buying-marches-october');
 let fundOK=false;
 for(const n of db.fundFlow?[1,0]:[3,2,1,0])try{fundOK=await etf(n)||fundOK}catch{}
 const [bankOK]=await Promise.all([check([...new Set(links)].map(bank))]);
 db.flowCheck=now;db.flowStatus={fundFlow:fundOK,bankFlow:bankOK};
 console.log(db.fundFlow,db.bankFlow);
 fs.writeFileSync(dbFile,'window.DB='+JSON.stringify(db))
}
if(!db.pboc||!db.pbocCheck||dayVN(now)!==dayVN(db.pbocCheck)){
 const get=async url=>{
 const r=await fetch(url,{signal:AbortSignal.timeout(20000),headers:{'User-Agent':'Mozilla/5.0'}});
 if(!r.ok)throw Error(r.status+' '+url);
 return Buffer.from(await r.arrayBuffer())
 };
 try{db.pboc=await chinaGold(get,db.pboc,now);db.pbocOK=true}
 catch(e){db.pbocOK=false;console.log('::warning::PBoC '+e.message)}
 db.pbocCheck=now;console.log('pboc',Object.entries(db.pboc||{}).at(-1));
 fs.writeFileSync(dbFile,'window.DB='+JSON.stringify(db))
}
// Nhật ký nhãn: mỗi phiên một dòng, lượt sau ghi đè lượt trước. Dùng cho bảng độ tin cậy.
if(m.d0?.length){
 const day=new Date(m.d0.at(-1)[0]*1000).toISOString().slice(0,10),sides=globalThis.rules.sides(m,db);
 if(JSON.stringify(db.log?.[day])!==JSON.stringify(sides)){(db.log??={})[day]=sides;fs.writeFileSync(dbFile,'window.DB='+JSON.stringify(db))}
 console.log('log',day,JSON.stringify(sides))
}
