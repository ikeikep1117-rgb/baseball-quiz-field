import {version,players,index,sets,seasons,clubs,cols,rows,clubsOf,franchise,uniq,aliases,normalize,sound,tigers,managers,homers,rules,transfers} from './facts.js'
import {randomInt,createHash} from 'node:crypto'
import catalog from '../quiz-catalog.json' with {type:'json'}
export function need(cond,message='条件に一致する検証済みのデータが不足しています。設定を変更してください。'){if(!cond)throw new Error(message)}
export function shuffle(a){let b=[...a];for(let i=b.length-1;i>0;i--){const j=randomInt(i+1);[b[j],b[i]]=[b[i],b[j]]}return b}
const pick=a=>{need(a.length);return a[randomInt(a.length)]}
const int=(x,n,max=10000)=>{x=Number(x??n);need(Number.isInteger(x)&&x>0&&x<=max,'指定できる範囲は1〜'+max+'です');return x}
export function matched(cells){
 const allocated=new Map()
 function visit(c,seen){
 for(const id of c){if(seen.has(id))continue;seen.add(id)
 if(!allocated.has(id)||visit(allocated.get(id),seen)){allocated.set(id,c);return true}}
 return false
 }
 return cells.every(c=>visit(c,new Set()))
}
function grid(pool,o){
const size=o.mode==='巨大'?12:int(o.size,3,12)
need([2,3,4,5,12].includes(size))
const giant=size===12
const pairs={}
for(const p of pool){const a=clubsOf(p);for(const x of a)for(const y of a)if(x!==y)(pairs[x+y]??=[]).push(p.id)}
for(let n=0;n<(giant||o.axes?1:400);n++){
 const order=o.axes||shuffle(clubs)
 const left=order.slice(0,size),top=giant?left:order.slice(size,2*size)
 need(order.every(c=>clubs.includes(c))&&uniq(order).length===order.length&&top.length===size,'球団の重複・不足があります')
 const cells=[],keys=[]
 for(const [i,a] of left.entries())for(const [j,b] of top.entries()){
 if(giant&&j<=i)continue
 cells.push([i,j]);keys.push(pairs[a+b]||[])
 }
 if(matched(keys))return {view:{format:'grid',prompt:'両方の球団で一軍出場した選手を答えよう',left,top,cells,giant},keys,tries:o.mode==='エンドレス'?null:o.mode==='サバイバル'?1:cells.length+3}
}
throw Error(size+'×'+size+'の全マスに異なる選手を割り当てられません。球団の組み合わせか絞り込みを変更してください。')
}
const stats=(p,kind)=>p.stats[kind]?.at(-1)||{}
const history=p=>p.teams.filter(t=>/ジャイアンツ|タイガース|ベイスターズ|カープ|スワローズ|ドラゴンズ|バファローズ|ブルーウェーブ|ホークス|ファイターズ|マリーンズ|イーグルス|ライオンズ|ホエールズ/.test(t)&&rows(p).some(r=>{const m=t.match(/\((\d{4})(-?)(\d{4})?\)/);return m&&r.y>=+m[1]&&r.y<=+(m[3]||(m[2]?2026:m[1]))}))
const histories=new Map(players.map(p=>[p,history(p).join()]))
const uniqueHistories=Object.groupBy(players,p=>histories.get(p))
const awards=p=>[...seasons,...Object.entries(sets).filter(([k])=>k.includes('ベスト')||k.includes('グラブ')).flatMap(([,a])=>a)].filter(a=>(a.ref||a.name)===p.id).sort((a,b)=>a.y-b.y)
function hints(p){
 const h={...p.bio,所属球団:clubsOf(p).join('・'),背番号:uniq(rows(p).map(r=>r.no).filter(Boolean)).join('・'),タイトル:awards(p).map(x=>x.y+' '+x.key).join('、')}
 let k=p.stats.投手?'投手':'野手',stat=k==='投手'?'勝利':'本塁打'
 h.通算=stat+' '+stats(p,k)[stat]
 h.キャリアハイ=stat+' '+Math.max(...p.stats[k].slice(0,-1).map(a=>+a[stat]))
 if(sets.WBC.some(a=>a.ref===p.id))h.代表='2023 WBC'
 if(clubsOf(p).length>1)h.移籍=history(p).join(' → ')
 return Object.fromEntries(Object.entries(h).filter(([,v])=>v))
}
export const bulkTitles=['最多本塁打','首位打者','最多打点','最多安打','最多盗塁','最多勝利','最優秀防御率','最多セーブ投手','最優秀中継ぎ投手','最優秀選手','最優秀新人','沢村栄治賞','最多奪三振','最高出塁率']
function mass(id,o){
 let a,title
 if(id===7){
 const key=o.category||bulkTitles[0];need(bulkTitles.includes(key))
 const from=+o.from||2000,to=+o.to||2026
 a=seasons.filter(x=>x.key===key&&x.y>=from&&x.y<=to);title=from+'〜'+to+'年 '+key+'／セ・パ両リーグ'
 }
 if(id===8){need(tigers.length===48&&tigers.every(t=>t.no&&t.value));a=tigers;title='2023年 阪神タイガース 一軍出場選手'}
 if(id===9){const key=(o.year||2023)+(o.category||'ベストナイン');a=sets[key];title=key}
 if(id===10){const n=int(o.count,5);need(n<=homers.length,'通算本塁打は10位まで照合済みです。');a=homers.filter(x=>+x.value>=+homers[n-1].value).map(x=>({...x,rank:homers.findIndex(h=>h.value===x.value)+1}));title='NPB 通算本塁打 TOP '+n+'（同数は同順位・全員）'}
 if(id===11){a=sets.draft;need(a.length===12);title='2023年 ドラフト1位指名権獲得選手'}
 if(id===12){a=sets.WBC.filter(x=>!o.position||x.pos===o.position);title='2023 WBC 日本代表・最終登録 '+(o.position||'')}
 if(id===13){const threshold=int(o.threshold,500);need(threshold>=482,'通算本塁打482本未満は全員の照合が必要です。');a=homers.filter(h=>+h.value>=threshold);title='歴代 NPB通算本塁打 '+threshold+'本以上'}
 if(id===14){a=managers;title='2023年 12球団の監督'}
 need(Array.isArray(a)&&a.length)
 return bulk(a,title)
}
function bulk(a,title){
 return {view:{format:'bulk',prompt:title,items:a.map(({y,rank,team,value,no})=>[rank&&rank+'位',y,team,no&&'#'+no,value].filter(Boolean).join('　'))},positions:a.map(p=>p.pos||index.get(p.ref)?.bio.守備位置),keys:a.map(p=>({name:p.name,id:p.ref||p.name,names:aliases(p,true)}))}
}
const keyFor=p=>({name:p.name,names:aliases(p),id:p.id})
const text=(prompt,keys,tries=1,extra={})=>({view:{prompt,format:'text',...extra},tries,keys})
const choice=(prompt,options,correct,why)=>({...text(prompt,correct.split('|').map(name=>({name,names:[normalize(name)]})),1,{format:'choice',options,multi:correct.includes('|')}),why})
function tableFor(p,o,kind){
 const fields=o.mode==='一項目'?[o.category||cols[kind][0]]:cols[kind];need(fields.every(f=>cols[kind].includes(f)))
 return {fields,kind,rows:p.stats[kind].map(r=>({year:r.y||'通算',team:o.hideTeam?'':r.t,values:fields.map(k=>r[k]??'—'),top:fields.map(k=>r.top.includes(k))}))}
}
function limit(pool,o){
 return pool.filter(p=>(!o.role||p.stats[o.role])&&(!o.position||p.bio.守備位置.includes(o.position))&&(!o.nation||(p.nation==='日本')===(o.nation==='日本'))&&rows(p).some(r=>(!o.club||franchise(r.t)===o.club)&&(!o.league||clubs.slice(o.league==='セ'?0:6,o.league==='セ'?6:12).includes(franchise(r.t)))&&(!o.from||r.y>=o.from)&&(!o.to||r.y<=o.to)))
}
function ordinary(id,o,pool){
 let n=1,view
 if(id===1){
 n=o.double?2:1
 let people=o.friend?o.friend.split('、').map(a=>pool.find(p=>aliases(p).includes(normalize(a)))):pool.slice(0,n)
 need(people.length===n&&people.every(Boolean)&&uniq(people).length===n,'対象の選手をフルネームで指定してください。')
 return {...text('質問を重ねて、選手を特定しよう',people.map(keyFor),null,{format:'ask',questions:n*5,columns:n}),people:people.map(p=>p.id)}
 }
 if(id===2){
 n=o.mode==='2人比較'?2:1
 const role=o.role||(o.mode==='一項目'&&o.category?(cols.投手.includes(o.category)?'投手':'野手'):pool[0]?.stats.投手?'投手':'野手')
 const eligible=pool.filter(p=>p.stats[role]&&+stats(p,role)[role==='投手'?'登板':'試合']>=5)
 const tables=eligible.map(p=>tableFor(p,o,role))
 const strs=tables.map(t=>JSON.stringify(t.rows)),unique=eligible.filter((p,i)=>strs.indexOf(strs[i])===strs.lastIndexOf(strs[i])).slice(0,n)
 need(unique.length===n)
 return {...text('年度別成績から選手を当てよう',unique.map(keyFor),3,{tables:unique.map(p=>tableFor(p,o,role)),columns:n}),separate:true}
 }
 if(id===3||id===5){
 const eligible=id===3?pool.filter(p=>clubsOf(p).length>=2&&history(p).length>=2&&uniqueHistories[histories.get(p)].length===1):pool
 let p=pick(eligible),h=hints(p)
 if(id===3)h=Object.fromEntries(Object.entries(h).filter(([k])=>['守備位置','投打','ドラフト順位','背番号','通算'].includes(k)))
 let max=id===5?int(o.hints,5,16):5
 return {...text(id===3?'所属球団から選手を当てよう':'好きなヒントを開いて選手を特定しよう',[keyFor(p)],id===3?1:3,{lines:id===3?history(p):[],hints:Object.keys(h),max:Math.min(max,Object.keys(h).length)}),h}
 }
 if(id===4){
 const y=Number(o.year||2023)
 const all=uniq(pool.flatMap(p=>rows(p).filter(r=>r.y===y&&r.no&&/^([1-9]?\d)$/.test(r.no)&&(!o.club||franchise(r.t)===o.club)).map(r=>[p.id,r.t,r.no].join('|')))).map(s=>{let [k,team,no]=s.split('|');return {p:index.get(k),team,no,y}})
 const options=all.filter(x=>all.filter(a=>a.team===x.team&&x.no===a.no).length===1)
 if(['制覇','ビンゴ','12球団横断'].includes(o.mode)){
 let a=tigers.filter(x=>x.no!=='00')
 if(o.mode==='12球団横断'){a=options.filter(x=>x.no===String(o.number??1)).map(x=>({...x,name:x.p.name,ref:x.p.id}));need(a.length===12,'この番号は12球団の着用・空き番号確認が未完了です。')}
 else {need(y===2023&&(!o.club||o.club==='阪神'),'盤面は2023年阪神の一軍出場者のみ照合済みです。');if(o.mode==='ビンゴ')a=shuffle(a).slice(0,25)}
 let b=bulk(a,o.mode+'／'+y+'年');b.view.format=o.mode==='ビンゴ'?'bingo':'bulk';b.keys=a.map(x=>({name:x.name,id:x.ref,names:aliases(x)}));return b
 }
 const {p,team,no}=pick(options),reverse=o.mode==='逆問題'
 const ans=reverse?no:p.name
 const q=text(y+'年 '+team+'　'+(reverse?p.name+' の背番号は？':'この背番号の選手は？'),reverse?[{name:no,names:[no]}]:[keyFor(p)],1,{jersey:reverse?'?':no})
 if(o.choice||o.mode==='早押し'){let others=uniq(shuffle(options).map(x=>reverse?x.no:x.p.name)).filter(v=>v!==ans).slice(0,3);need(others.length===3);Object.assign(q.view,{format:'choice',options:shuffle([...others,ans])})}
 if(o.mode==='早押し')q.view.seconds=10
 return q
 }
 if(id===6){
 let eligible=pool.map(p=>[p,awards(p)]).filter(([p,a])=>a.length&&rows(p).every(s=>s.y>=2000))
 let [p,a]=pick(eligible)
 return text('獲得歴から選手を当てよう（主要タイトル・B9・GG）',[keyFor(p)],1,{lines:a.map(x=>[x.y,x.team,x.key,x.value,x.pos].join(' '))})
 }
 if(id===15||id===18){
 const field=o.category||'本塁打',kind=cols.投手.includes(field)?'投手':'野手',low=['防御率','WHIP'].includes(field)
 let data=pool.map(p=>{let a=p.stats[kind];const v=o.metric==='2026年'?a?.find(x=>x.y===2026)?.[field]:o.metric==='キャリアハイ'&&a?(low?Math.min:Math.max)(...a.slice(0,-1).map(x=>+x[field])):stats(p,kind)[field];return {p,v}}).filter(x=>Number.isFinite(+x.v))
 if(id===15){
 let a=o.winner?data.find(x=>x.p.id===o.winner):pick(data);need(a)
 let b=pick(data.filter(x=>x!==a).sort((x,y)=>Math.abs(x.v-a.v)-Math.abs(y.v-a.v)).slice(0,[100,50,25,10,3][(o.level||3)-1]))
 const win=+a.v===+b.v?null:(+a.v>+b.v)!==low?a:b
 return {...choice((o.metric||'NPB通算')+' '+field+' が'+(low?'低い':'多い')+'のは？',[a.p.name,b.p.name,'同じ'],win?.p.name||'同じ',a.p.name+' '+a.v+' ／ '+b.p.name+' '+b.v),winner:(win||a).p.id}
 }
 const count=int(o.items,3,12)
 let a=data.filter((x,i)=>data.findIndex(b=>+b.v===+x.v)===i).slice(0,count);need(a.length===count)
 let options=a.map(x=>x.p.name)
 a.sort((x,y)=>(o.asc?1:-1)*(x.v-y.v))
 return {...text((o.metric||'NPB通算')+' '+field+' の'+(o.asc?'昇順':'降順')+'に並べよう',a.map(x=>keyFor(x.p)),1,{format:'order',options}),why:a.map(x=>x.p.name+' '+x.v).join(' → ')}
 }
 if(id===16||id===17){
 const count=int(o.items,3,10);need(count>=3,'3人以上が必要です')
 const threshold=[10,30,50,100,150,200,250,300,400]
 const key=pick(['本塁打','勝利']),kind=key==='勝利'?'投手':'野手'
 const eligible=pool.filter(p=>stats(p,kind)[key]!=null)
 const val=p=>+stats(p,kind)[key]
 const t=pick(threshold.filter(t=>eligible.filter(x=>val(x)>=t).length>=count))
 const group=eligible.filter(p=>val(p)>=t).slice(0,count-(id===16?1:0))
 const extra=pick(eligible.filter(p=>val(p)<t))
 if(id===16)group.push(extra)
 const list=shuffle(group),why=list.map(p=>p.name+' '+val(p)).join(' ／ ')
 const fact='通算'+key+' '+t+'以上'
 if(id===16)return choice('通算'+key+'が他の人と違う範囲にいるのは？',list.map(p=>p.name),extra.name,fact+' ／ '+why)
 let bad=['通算'+key+' '+t+'未満','全員が通算'+key+' 0','全員が通算'+key+' 900以上']
 return choice(list.map(p=>p.name).join('・')+' の共通点は？',shuffle([fact,...bad]),fact,why)
 }
 if(id===19){
 const [prompt,s,c,why,path]=pick(rules)
 return {...choice('MLB 2026　'+prompt,s.split('|'),c,why),source:'https://www.mlb.com/glossary/'+path}
 }
 if(id===20){
 const type=o.category||'選手', [year,k,from,to,name,other]=pick(transfers.filter(a=>type==='交換相手'?a[1]==='トレード':type==='補償選手'?a[1]==='人的補償':true))
 const dest=type==='移籍先',origin=type==='移籍元',swap=type==='交換相手',comp=type==='補償選手'
 const answer=dest?to:origin?from:swap?other:name
 const prompt=dest?name+' が '+from+' から移った先は？':origin?name+' が '+to+' に移る前の球団は？':swap?name+' の交換相手は？':comp?other+' の人的補償で広島へ移った選手は？':from+' → '+to+' に移った選手は？'
 return {...text(year+'年シーズン '+k+' ／ '+prompt,answer.split('・').map(n=>({name:n,names:aliases({name:n}).concat(({巨人:['読売','読売ジャイアンツ'],日本ハム:['日ハム','北海道日本ハムファイターズ'],阪神:['阪神タイガース'],広島:['広島東洋カープ'],ソフトバンク:['福岡ソフトバンクホークス'],西武:['埼玉西武ライオンズ'],楽天:['東北楽天ゴールデンイーグルス']})[n]||[]).map(normalize)})),3,{columns:answer.split('・').length}),unordered:true}
 }
}
export function make(id,o={}){
 id=Number(id);need(catalog[id-1]?.modes.includes(o.mode||catalog[id-1]?.modes[0]),'モードを確認してください')
 const pool=shuffle(limit(players,o))
 const q=id>=7&&id<=14?mass(id,o):id===21?grid(pool,o):id===22?{view:{prompt:'フルネームでつなごう',format:'chain'},keys:pool.filter(p=>p.reading).map(p=>p.id)}:ordinary(id,o,pool)
 return init(q,id,o)
}
export function init(q,id,o){
 const hash=createHash('sha256').update(JSON.stringify([version,id,o.mode,q.view,q.keys])).digest('hex')
 return {...q,id,version,hash,mode:o.mode,found:{},used:[],log:[],opened:{},left:q.keys.map(()=>q.tries),wrong:0}
}