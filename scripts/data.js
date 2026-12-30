import fs from 'node:fs'
import {wiki} from './wiki.js'
import {createHash} from 'node:crypto'
const compact=s=>s.replace(/\[[^\]]*\]|\s+/g,'').replaceAll('丨','ー')
const dir='.local/cache/',titles=fs.readdirSync(dir).sort(),players=[],seasons=[],sources={},sets={},gaps=[]
function table($,e){
 const rows=[]
 $(e).find('tr').each((i,tr)=>{
 let j=0;rows[i]??=[]
 $(tr).children('th,td').each((_,cell)=>{
 const c=$(cell),v={v:compact(c.text()),top:c.find('b,strong').length>0,ref:c.find('a').first().attr('title')}
 while(rows[i][j])j++
 const w=+c.attr('colspan')||1,h=+c.attr('rowspan')||1
 for(let a=0;a<h;a++){rows[i+a]??=[];for(let b=0;b<w;b++)rows[i+a][j+b]=v}
 j+=w
 })
 })
 return rows
}
const npb=/^(巨人|読売|阪神|ヤクルト|大洋|横浜|DeNA|中日|広島|西武|日本ハム|ロッテ|楽天|オリックス|ダイエー|ソフトバンク|近鉄|南海|阪急|日拓|東映|太平洋|クラウン|国鉄|サンケイ|オリオンズ)$/
function person($,title){
 const text=$('.mw-parser-output p').map((i,e)=>$(e).text().trim()).get().find(s=>/（.{1,45}、.{0,20}\d{4}年/.test(s))
 const info={}
 $('.infobox').first().find('tr').each((i,e)=>{const c=$(e).children();if(c.length===2) info[compact(c.first().text())]=compact(c.last().text())})
 const m=text?.replace(/\[.*?\]/g,'').match(/^(.+?)（([ぁ-ゖァ-ヶー・\s]+)、/)
 let name=title.split(' ')[0],reading='',last='',kana=''
 if(m&&compact(m[1])===name){reading=compact(m[2]);last=m[1].split(/\s/)[0];kana=m[2].split(/\s/)[0]}
 if(!info['投球・打席']||!info['ポジション'])return
 const bio={出身地:info.出身地,生年月日:info.生年月日?.match(/\d{4}年\d+月\d+日/)?.[0],投打:info['投球・打席'],守備位置:info.ポジション,ドラフト順位:info.プロ入り,身長体重:info.身長体重,出身校:$('.infobox li').map((i,e)=>compact($(e).text())).get().find(x=>/学校$|高校$/.test(x))}
 const uni=[]
 $('#背番号').parent().next('ul').children().each((_,li)=>{
 let a=compact($(li).text()).match(/^(\d{1,2})（(\d{4})年(?:[-–](\d{4})?年?)?[）、]/)
 if(a&&a[1]!=='00')uni.push([a[1],+a[2],a[0].includes('-')?+(a[3]||2026):+a[2]])
 })
 const teams=$('.infobox').first().find('li').map((i,e)=>compact($(e).text())).get().filter(s=>/\(\d{4}[-)]/.test(s))
 const stats={}
 $('table.wikitable').each((_,e)=>{
 const head=compact($(e).find('tr').first().text())
 if(!/^年度球団(登板|試合打席)/.test(head))return
 const kind=head.startsWith('年度球団登板')?'投手':'野手'
 let [header,...rows]=table($,e)
 const values=[]
 for(const row of rows){
 const [year,team]=row.map(c=>c.v)
 if(!year||!team||!((/^\d{4}$/.test(year)&&npb.test(team))||/^(NPB|通算)[：:]?\d+年/.test(year)))continue
 if(row.length!==header.length)continue
 const y=/^\d{4}$/.test(year)?+year:0
 const obj={y,t:y?team:'通算',top:[]}
 row.slice(2).forEach(({v,top},i)=>{const k=header[i+2].v;if(/^[.\d]+$/.test(v)){obj[k]=v;if(top)obj.top.push(k)}})
 if(obj.投球回){
 let [whole,part=0]=obj.投球回.split('.').map(Number)
 obj.outs=whole*3+part
 if(obj.outs){obj.奪三振率=(obj.奪三振*27/obj.outs).toFixed(2);obj.WHIP??=((+obj.被安打 + +obj.与四球)*3/obj.outs).toFixed(2)}
 }
 if(y){const n=uni.filter(([,a,b])=>a<=y&&y<=b);if(n.length===1)obj.no=n[0][0]}
 values.push(obj)
 }
 const total=values.find(s=>!s.y),annual=values.filter(s=>s.y)
 const keys=kind==='投手'?['登板','勝利','敗戦','奪三振','outs']:['試合','打数','安打','本塁打','打点']
 if(total&&annual.length&&keys.every(k=>annual.reduce((n,s)=>n+Number(s[k]),0)===Number(total[k]))&&Math.max(...annual.map(s=>s.y))>=2000||total&&['王貞治','長嶋茂雄','野茂英雄','落合博満'].includes(name)&&annual.length&&keys.every(k=>annual.reduce((n,s)=>n+Number(s[k]),0)===Number(total[k])))stats[kind]=[...annual,total]
 })
 if(!Object.keys(stats).length)return
 if(!reading&&/^[ァ-ヶー・]+$/.test(name)){reading=name;last=name.split('・').at(-1);kana=last}
 if(stats.野手){
 $('table.wikitable').each((_,e)=>{
 if(!$(e).text().includes('失策'))return
 const [h,second,...body]=table($,e)
 if(!second||!h||!second.some(c=>c.v==='失策')||h[0]?.v!=='年度')return
 for(const row of body){
 const obj=stats.野手.find(r=>r.y===+row[0]?.v&&r.t===row[1]?.v)
 if(!obj)continue
 const errors=second.flatMap((v,i)=>v.v==='失策'&&/^\d+$/.test(row[i]?.v)&&!(/^[左中右]翼/.test(h[i]?.v)&&h.some(c=>c.v==='外野'))?[+row[i].v]:[])
 if(errors.length)obj.失策=String(errors.reduce((a,b)=>a+b,0))
 }
 })
 let a=stats.野手.slice(0,-1)
 if(a.every(r=>r.失策!=null))stats.野手.at(-1).失策=String(a.reduce((n,r)=>n+Number(r.失策),0))
 }
 return {id:title,name,reading,last,kana,bio,teams,stats,nation:info.国籍}
}
function year($,t){
const y=+t.slice(0,4)
let honors=0
$('table.wikitable').each((_,e)=>{
const s=compact($(e).text())
if(s.includes('最優秀選手')&&s.includes('首位打者')){
 for(const row of table($,e).slice(2)){
 if(row.length!==7||!row[0])continue
 const k=row[0].v
 for(const i of [1,4]){
 if(!row[i]?.v||!npb.test(row[i+1]?.v))continue
 const a={name:row[i].v,team:row[i+1].v,value:row[i+2]?.v||'',pos:'',key:k,y,ref:row[i].ref}
 if(!seasons.some(b=>a.key===b.key&&a.name===b.name&&b.y===y))seasons.push(a)
 }
 }
}
if(s.includes('守備位置選手球団選手球団')&&s.includes('遊撃手')){
 const type=['ベストナイン','ゴールデングラブ'][honors++]
 const entries=[]
 for(const row of table($,e).slice(2))for(const i of [1,3]){
 if(!row[i]?.v||!npb.test(row[i+1]?.v))continue
 entries.push({name:row[i].v,team:row[i+1].v,pos:row[0].v,y,ref:row[i].ref,key:type})
 }
 if(entries.length===(type==='ベストナイン'?19:18))sets[y+type]=entries
}
})
}
fs.mkdirSync('.local/parsed',{recursive:true})
for(const t of titles){
 if(t.endsWith('選手一覧'))continue
 const cache='.local/parsed/'+t+'.json'
 if(!/^20\d\d年の日本プロ野球$/.test(t)&&!t.includes('ワールド')&&fs.existsSync(cache)&&!process.argv.includes('--refresh')){
 const {p,rev}=JSON.parse(fs.readFileSync(cache));if(p){players.push(p);sources[t]=rev}continue
 }
 const $=await wiki(t)
 const rev=$('html').attr('about')?.split('/').pop()||$('a[href*="oldid="]').first().attr('href')?.match(/oldid=(\d+)/)?.[1]||$('#footer-info-lastmod').text().match(/\d+年\d+月\d+日/)?.[0]
 if(/^20\d\d年の日本プロ野球$/.test(t))year($,t)
 else if(t.startsWith('2023_ワールド')){
 sets.WBC=table($,$('table.wikitable').first()).filter(r=>/^(投手|捕手|内野手|外野手)$/.test(r[0].v)).map(r=>({name:r[2].v,ref:r[2].ref,team:r[4].v,pos:r[0].v,value:r[5].v+'投'+r[6].v+'打',y:2023}))
 }else{
 const p=person($,t);fs.writeFileSync(cache,JSON.stringify({p,rev}));if(!p)continue
 players.push(p)
 }
 sources[t]=rev
}
sets.WBC=sets.WBC.filter(a=>a.name!=='栗林良吏')
if(sets.WBC.length!==30)throw Error('代表人数')
for(const t of titles.filter(t=>/^2023年の(?!日本プロ)/.test(t))){
const $=await wiki(t)
const tr=$('table.wikitable').filter((i,e)=>$(e).text().includes('新人選手選択会議')).first().find('tr').filter((i,e)=>$(e).children().first().text().trim()==='1位').first()
if(tr.length)(sets.draft??=[]).push({y:2023,name:compact(tr.children().eq(1).text()),ref:tr.children().eq(1).find('a').attr('title'),team:t.slice(6),pos:tr.children().eq(2).text().trim()})
sources[t]=$('a[href*="oldid="]').first().attr('href')?.match(/oldid=(\d+)/)?.[1]
}
const data={players,seasons,sets,sources}
if(players.some(x=>Object.values(x.stats).flat().some(r=>!Number.isInteger(r.y)||r.y>2026||r.y&&r.y<1936)))throw Error('年度が不正です')
const json=JSON.stringify(data)
const version=createHash('sha256').update(json).digest('hex').slice(0,12)
fs.writeFileSync('data/field.json',JSON.stringify({version,...data}))
console.log({version,players:players.length,kana:players.filter(p=>p.kana).length,stats:players.flatMap(p=>Object.values(p.stats).flat()).length,awards:seasons.length,sets:Object.keys(sets).length,wbc:sets.WBC?.length})