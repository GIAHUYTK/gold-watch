import {inflateRawSync} from 'node:zlib';
const iso=t=>new Date(t).toISOString().slice(0,10);

// Xác suất lãi suất Fed ước tính từ hợp đồng tương lai Fed Funds 30 ngày, theo cách tính của CME.
export async function fedOdds(meetings,prices,now,old){
 const meeting=meetings.find(d=>Date.parse(d+'T19:00Z')>now);
 if(!meeting)return;
 const y=+meeting.slice(0,4),m=+meeting.slice(5,7)-1,day=+meeting.slice(8),days=new Date(Date.UTC(y,m+1,0)).getUTCDate();
 const month=n=>iso(Date.UTC(y,m+n,1)).slice(0,7);
 const contract=async ym=>new Map((await prices('ZQ'+'FGHJKMNQUVXZ'[+ym.slice(5)-1]+ym.slice(2,4)+'.CBT','6mo','1d')).map(r=>[iso(r[0]*1000),100-r[4]]));
 const current=await contract(month(0)),useNext=!meetings.some(d=>d.startsWith(month(1)));
 let other;
 try{other=await contract(month(useNext?1:-1))}
 catch(e){
 if(useNext)throw e;
 // Hợp đồng tháng trước đã đáo hạn: lấy mức cuối từ chuỗi hợp đồng gần nhất, trước lúc chuyển kỳ hạn.
 const front=(await prices('ZQ=F','6mo','1d')).map(r=>[iso(r[0]*1000),100-r[4]]).filter(([d])=>d.startsWith(month(-1))&&+d.slice(8)<=24).at(-1);
 if(!front)throw e;
 other=new Map([...current.keys()].filter(d=>d.startsWith(month(0))).map(d=>[d,front[1]]))
 }
 const rows={};
 if(old?.meeting===meeting)for(const r of old.rows)rows[r[0]]=r;
 for(const [d,avg] of current){
 const o=other.get(d);if(o===undefined)continue;
 const before=useNext?(avg*days-o*(days-day))/day:o,after=useNext?o:(avg*days-o*day)/(days-day);
 rows[d]=[d,+(after-before).toFixed(4),+before.toFixed(3)]
 }
 const list=Object.values(rows).sort((a,b)=>a[0].localeCompare(b[0])).slice(-130);
 if(list.length<2)throw Error('fed futures');
 return {meeting,rows:list}
}

function unzip(buf,name){
 let p=buf.lastIndexOf(Buffer.from('PK\x05\x06','latin1')),n=buf.readUInt16LE(p+10);
 p=buf.readUInt32LE(p+16);
 while(n--){
 const size=buf.readUInt32LE(p+20),len=buf.readUInt16LE(p+28),at=buf.readUInt32LE(p+42);
 if(buf.toString('utf8',p+46,p+46+len)===name){
 const start=at+30+buf.readUInt16LE(at+26)+buf.readUInt16LE(at+28),raw=buf.subarray(start,start+size);
 return (buf.readUInt16LE(p+10)?inflateRawSync(raw):raw).toString('utf8')
 }
 p+=46+len+buf.readUInt16LE(p+30)+buf.readUInt16LE(p+32)
 }
 throw Error('missing '+name)
}
// Dòng khối lượng vàng ghi dạng "7894万盎司", hai cột mỗi tháng. Trả về tấn cuối tháng.
export function safeGold(buf,year){
 const text=[...unzip(buf,'xl/sharedStrings.xml').matchAll(/<si>(.*?)<\/si>/gs)].map(m=>m[1].replace(/<[^>]*>/g,'')),out={};
 for(const [,ref,attr,body] of unzip(buf,'xl/worksheets/sheet1.xml').matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)){
 const v=body?.match(/<v>(.*?)<\/v>/)?.[1];
 const hit=/t="s"/.test(attr)&&text[+v]?.replace(/[\s,]/g,'').match(/^(\d{4,5}(?:\.\d+)?)万盎司$/);
 if(!hit)continue;
 const col=[...ref].reduce((s,c)=>s*26+c.charCodeAt(0)-64,0),month=Math.floor(col/2);
 if(month>=1&&month<=12)out[iso(Date.UTC(year,month-1,1))]=+(hit[1]*.311034768).toFixed(1)
 }
 return out
}
export async function chinaGold(get,old,now){
 const base='https://www.safe.gov.cn',index=(await get(base+'/en/ForexReserves/index.html')).toString('utf8');
 const from=new Date(now).getUTCFullYear()-(old?1:3),result={...old};
 const pages=[...index.matchAll(/href="([^"]+)"[^>]*>\s*Official Reserve Assets\s*[(（](\d{4})[)）]/g)].filter(p=>+p[2]>=from);
 let ok=false;
 for(const [,url,year] of pages){
 try{
 const file=(await get(new URL(url,base).href)).toString('utf8').match(/href="([^"]+\.xlsx)"/)?.[1];
 if(!file)continue;
 const rows=safeGold(await get(new URL(file,base).href),+year);
 if(Object.keys(rows).length){Object.assign(result,rows);ok=true}
 }catch(e){console.warn('SAFE',year,e.message)}
 }
 if(!ok)throw Error('SAFE');
 return Object.fromEntries(Object.entries(result).sort(([a],[b])=>a.localeCompare(b)))
}

// Báo cáo ETF của WGC. Trả về tổng nắm giữ cuối tháng và mức thay đổi được ghi trong bài (nếu có), tính bằng tấn.
export function parseEtf(text){
 const level=text.match(/holdings\b[^.]{0,60}?\b(?:to|at|peak of|high of)\s*(?:an? )?(?:[a-z][\w-]* ){0,5}(\d,\d{3})t/i);
 if(!level)return;
 const move=text.match(/holdings (?:were |was |also |then )?(rose|grew|climbed|increased|expanded|surged|rebounded|rising|declined|fell|dropped|decreased|slid|down|up|shrank|contracted|reduced|lowered|by) (?:by )?(\d+(?:\.\d+)?)t to (?:an? )?(?:[a-z][\w-]* ){0,5}(\d,\d{3})t/i);
 const total=+level[1].replace(',','');
 if(!move||+move[3].replace(',','')!==total)return {total};
 return {total,change:+move[2]*(/declined|fell|dropped|decreased|slid|down|shrank|contracted|reduced|lowered/i.test(move[1])?-1:1)}
}
// Bài đầu quý có thể ghi thay đổi cả quý hoặc nửa năm, nên đối chiếu với tổng của tháng trước.
export function etfChange({total,change},previous){
 if(!previous)return change;
 const diff=total-previous;
 return change!==undefined&&Math.abs(change-diff)<=5?change:diff
}
// Mô tả bài thống kê của WGC: số tấn đầu tiên là lượng mua (dương) hoặc bán (âm) ròng trong tháng.
export function parseBank(text,month){
 const desc=[...text.matchAll(/"description": "([^"]*)/g)].map(m=>m[1]).find(d=>d.slice(0,380).toLowerCase().includes(month)&&/\b\d+(\.\d+)?t\b/.test(d.slice(0,380)));
 const hit=desc?.match(/\b(\d+(?:\.\d+)?)t\b/);
 if(!hit)return;
 const before=desc.slice(0,hit.index+30);
 if(!/central bank|official gold|gold buying|gold purchases/i.test(before)||!/bought|buying|purchases|added|increased|rising|sold|net sales|net selling|demand/i.test(before))return;
 return +hit[1]*(/\bsold\b|net sales|net selling/i.test(before)&&!/bought|net buying|net purchases/i.test(before)?-1:1)
}

// Báo cáo COT của CFTC (chỉ hợp đồng tương lai), nhóm quỹ đầu cơ Managed Money, vàng COMEX. Trả về [ngày, mua, bán].
export async function goldCot(read){
 const query=new URLSearchParams({cftc_contract_market_code:'088691',$order:'report_date_as_yyyy_mm_dd DESC',$limit:'157',$select:'report_date_as_yyyy_mm_dd,m_money_positions_long_all,m_money_positions_short_all'});
 const rows=JSON.parse(await read('https://publicreporting.cftc.gov/resource/72hh-3qpy.json?'+query))
 .map(r=>[r.report_date_as_yyyy_mm_dd.slice(0,10),+r.m_money_positions_long_all,+r.m_money_positions_short_all])
 .filter(r=>r[1]>0&&r[2]>=0).reverse();
 if(rows.length<10)throw Error('short COT');
 return rows
}
