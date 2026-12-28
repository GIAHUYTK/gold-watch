import fs from 'node:fs';
const path='docs/data.js', db=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8').slice(10)):{};
const today=new Date().toISOString().slice(0,10), errors=[];
async function get(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(30000),headers:{'User-Agent':'Mozilla/5.0'}});
 if(!r.ok)throw Error(r.status+' '+url);
 return r.text()
}
async function run(key,fn){
 try{
 let a=(await fn()).filter(([d,x])=>/^\d{4}-\d\d-\d\d$/.test(d)&&d<=today&&d>='2016'&&Number.isFinite(x));
 if(a.length<3)throw Error('Insufficient data');
 db[key]=Object.entries({...Object.fromEntries(db[key]||[]),...Object.fromEntries(a)}).sort(([a],[b])=>a.localeCompare(b));
 console.log(key,db[key].length,db[key].at(-1))
 }catch(e){errors.push(key);console.error(key,e.message)}
}
await Promise.all(Object.entries({gold:'GC=F',oil:'CL=F',dxy:'DX-Y.NYB'}).map(([key,s])=>run(key,async()=>{
 const o=JSON.parse(await get('https://query1.finance.yahoo.com/v8/finance/chart/'+s+'?range=5y&interval=1d')).chart.result[0];
 return o.timestamp.map((t,i)=>[new Date(t*1000).toISOString().slice(0,10),o.indicators.quote[0].close[i]])
})));
await Promise.all(Object.entries({real:'DFII10',cpi:'CPIAUCNS',jobs:'PAYEMS',un:'UNRATE'}).map(([key,id])=>run(key,async()=>{
 const a=(await get('https://fred.stlouisfed.org/graph/fredgraph.csv?id='+id)).trim().split(/\r?\n/).slice(1).map(l=>l.split(',')).filter(r=>r[1]?.trim()&&isFinite(+r[1])).map(([d,x])=>[d,+x]);
 const prev=new Map(a);return a.map(([d,x],i)=>[d,key==='cpi'?Math.round((x/prev.get((Number(d.slice(0,4))-1)+d.slice(4))-1)*1000)/10:key==='jobs'?x-prev.get(new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-2,1)).toISOString().slice(0,10)):x])
})));
let q=Math.floor(new Date().getUTCMonth()/3)+new Date().getUTCFullYear()*4, found=false;
for(let n=1;n<=3&&!found;n++){
 let j=q-n;
 try{
 const s=(await get('https://www.gold.org/goldhub/research/gold-demand-trends/gold-demand-trends-q'+(j%4+1)+'-'+Math.floor(j/4))).replace(/<[^>]*>/g,' ').replace(/&nbsp;|,/g,'').replace(/\s+/g,' ');
 const h=[...s.matchAll(/Q([1-4])['’](\d\d)/g)].map(m=>[2000+Number(m[2]),m[1]*3]);
 const idx=h.findIndex(([y,m],i)=>i>=4&&y*4+m/3-1===j&&h.slice(i-4,i+1).every(([a,b],k)=>a*4+b/3-1===j-4+k));
 if(idx<0)continue;
 for(const [key,re] of [['etf',/ETFs and Similar Products /i],['cb',/Central Bank[s]? and Other Institutions /i]]){
 const vals=s.split(re)[1].split(' ').slice(0,5).map(Number);
 if(!vals.every(Number.isFinite))throw Error('table');
 await run(key,()=>h.slice(idx-4,idx+1).map(([y,m],i)=>[new Date(Date.UTC(y,m,0)).toISOString().slice(0,10),vals[i]]))
 }
 found=true
 }catch(e){console.log(e.message)}
}
if(!found)errors.push('WGC');
db.errors=errors;db.checked=new Date().toISOString();
fs.writeFileSync(path,'window.DB='+JSON.stringify(db));
if(errors.length)process.exitCode=1;

