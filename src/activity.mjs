import {writeFileSync,readFileSync} from 'node:fs'
async function load(){
  if(process.argv[2]) return JSON.parse(readFileSync(process.argv[2]))
  const year=new Date().getUTCFullYear()
  let totals=''
  for(let y=2025;y<=year;y++){
    const end=y===year?'':`,to:"${y}-12-31T23:59:59Z"`
    totals+=` contributions${y}:contributionsCollection(from:"${y}-01-01T00:00:00Z"${end}){contributionCalendar{totalContributions}}`
  }
  const query=`{user(login:"moonshinem"){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}${totals}}}`
  const response=await fetch('https://api.github.com/graphql',{method:'POST',headers:{Authorization:'Bearer '+process.env.GH_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query})})
  const result=await response.json()
  if(!response.ok || result.errors) throw Error(JSON.stringify(result.errors || response.status))
  return result.data.user
}
const user=await load()
const total=Object.entries(user).filter(([k])=>/^contributions\d+$/.test(k)).reduce((n,[,v])=>n+v.contributionCalendar.totalContributions,0)
const {weeks,totalContributions}=user.contributionsCollection.contributionCalendar
const days=weeks.flatMap(w=>w.contributionDays)
const monthly=new Map()
let longest=0,streak=0,peak=days[0]
for(const day of days){
  const key=day.date.slice(0,7),n=day.contributionCount
  monthly.set(key,(monthly.get(key)||0)+n)
  if(day!==days.at(-1)||n)streak=n?streak+1:0
  longest=Math.max(streak,longest)
  if(n>peak.contributionCount)peak=day
}
const date=(d,fmt)=>new Date(d).toLocaleString('en-US',{timeZone:'UTC',month:'short',...fmt})
const fg='#e7e5f7',muted='#aaa8bf'
const text=(x,y,t,size=14,color=fg,anchor='start',weight=600)=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-weight="${weight}" font-size="${size}" fill="${color}">${t}</text>`
const rect=(x,y,w,h,r,c,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${extra}/>`
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const gradient=(id,c,d)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient>`
let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="584" viewBox="0 0 900 584" font-family="Segoe UI,Arial,sans-serif">
<defs>${gradient('blue','#547bc5','#212e4a')}${gradient('purple','#917aff','#393071')}</defs>
<style>
@keyframes lift{from{opacity:0;transform:translateY(12px)}}
@keyframes grow{from{transform:scaleY(0)}}
@keyframes trace{from{stroke-dashoffset:1}}
@keyframes pulse{50%{opacity:.28}}
@keyframes eq{to{transform:scaleY(.21)}}
@keyframes eat{0%,68%{fill:#201e29}78%,100%{fill:var(--color)}}
@media(prefers-reduced-motion:no-preference){
.lift{animation:lift .6s ease-out backwards}
.bar,.eq{transform-box:fill-box;transform-origin:bottom}
.bar{animation:grow .85s ease-out backwards}
.eq{animation:eq .56s ease-in-out infinite alternate}
.line{animation:trace 1.65s .55s ease-in-out backwards}
.blink{animation:pulse 2s infinite}
.meal{animation:eat var(--period) linear var(--delay) infinite}
}
</style>`
svg+=rect(0,0,900,584,22,'#100f14')
svg+=many(125,i=>`<circle class="blink" style="animation-delay:-${i%21/10}s" cx="${12+(i*337)%875}" cy="${10+i*i*41%560}" r="${i%4?0.7:1.2}" fill="#b9acff" fill-opacity=".29"/>`)
svg+='<path d="M491 133 A122 122 0 1 0 570 278 Q483 367 410 277 Q354 190 491 133Z" fill="#907fff" opacity=".046"/>'
svg+=many(4,i=>rect(32+i*9,41-23,5,23,2,'#907aff',`class="eq" style="animation-delay:-${i*.32}s;animation-duration:${.45+i*.08}s"`))
svg+=text(74,41,'Activity',30,fg,'start',800)+text(868,41,total.toLocaleString('en-US'),30,'#c8c0ff','end',800)+text(868,57,'all-time',11,muted,'end')
const duration=n=>n+(n===1?' day':' days')
;[[totalContributions,'last 12 months'],[duration(streak),'current streak'],[duration(longest),'longest streak · past year'],[peak.contributionCount,date(peak.date,{day:'numeric'})+' · best day']].forEach(([n,t],i)=>{
  let x=32+i*212
  svg+=`<g class="lift" style="animation-delay:${i*.12}s">`+rect(x,74,200,62,12,'#19181e','stroke="#2a2934"')+rect(x+14,88,3,34,2,'#8973ff')+text(x+28,106,n,20,fg,'start',700)+text(x+28,124,t,12,muted)+'</g>'
})
svg+=text(32,173,'Contributions by month',15)+many(3,i=>`<path d="M32 ${330-i*50}h836" stroke="#302e3a" stroke-dasharray="3 5"/>`)
const max=Math.max(1,...monthly.values()),width=836/monthly.size
const points=[]
Array.from(monthly).forEach(([month,n],i)=>{
  const x=Math.round(32+(i+.5)*width),h=Math.round(n/max*100),y=330-h
  points.push([x,y-10])
  svg+=rect(x-19,y,38,h,6,i===monthly.size-1?'url(#purple)':'url(#blue)',`class="bar" style="animation-delay:${.25+i*.06}s"`)
  svg+=`<g class="lift" style="animation-delay:${.65+i*.07}s">`+text(x,y-21,n,13,'#c7c3e3','middle')+'</g>'+text(x,349,date(month+'-01'),12,muted,'middle')
})
svg+=`<polyline class="line" points="${points.map(p=>p.join(',')).join(' ')}" pathLength="1" stroke-dasharray="1" fill="none" stroke="#837afa" stroke-width="2"/>`
svg+=points.map(([x,y],i)=>`<circle class="lift" style="animation-delay:${.65+i*.09}s" cx="${x}" cy="${y}" r="3.7" fill="#14111b" stroke="#9886ff" stroke-width="2"/>`).join('')
const last=days.at(-1).date
svg+=text(32,386,date(days[0].date,{year:'numeric'})+' → '+date(last,{year:'numeric'}),15)+text(868,385,'snake eating contributions',12,muted,'end',400)
const colors=['#212027','#2e497c','#4a70b7','#5c4db9','#8571ff']
const cells=[],pitch=Math.min(15,792/weeks.length)
weeks.forEach(({contributionDays},i)=>contributionDays.forEach(({date:d,contributionCount:n})=>{
  const row=new Date(d).getUTCDay(),x=62+Math.round(i*pitch),y=408+row*15
  cells.push({x,y,n,row,i,d})
  if(d.endsWith('-01')&&i<weeks.length-1)svg+=text(x,400,date(d),10,muted)
}))
const route=[],visits=new Map()
let col=0,row=3
function step(){
  route.push([62+Math.round(col*pitch),408+row*15])
  if(!visits.has(col*7+row))visits.set(col*7+row,route.length-1)
}
step()
for(let i=0;i<weeks.length;i++){
  if(i){col++;step()}
  const targets=cells.filter(c=>c.i===i&&c.n).map(c=>c.row)
  if(row>3)targets.reverse()
  for(const target of targets)while(row!==target){row+=Math.sign(target-row);step()}
}
while(row>0){row--;step()}
while(col>0){col--;step()}
while(row<3){row++;step()}
const speed=.135,period=(route.length-1)*speed
for(const {x,y,n,row,i,d} of cells){
  const c=colors[n===0?0:n<=2?1:n<=5?2:n<=9?3:4]
  svg+=rect(x,y,12,12,3,c,n?`class="meal" style="--color:${c};--period:${period}s;--delay:${((visits.get(i*7+row)-6)*speed).toFixed(3)}s"`:'')
  if(d===last)svg+=rect(x-2,y-2,16,16,4,'none','stroke="#ddd8ff" class="blink" stroke-width="1.5"')
}
svg+=`<style>@keyframes crawl{${route.map(([x,y],i)=>`${(100*i/(route.length-1)).toFixed(4)}%{transform:translate(${x}px,${y}px)}`).join('')}}
.snake{display:none}@media(prefers-reduced-motion:no-preference){.snake{display:inline;animation:crawl ${period}s linear infinite}}</style>`
svg+=many(7,i=>`<g class="snake" opacity="${.22+.13*i}" style="animation-delay:-${i*speed}s">${rect(0,0,12,12,4,i===6?'#e1daff':'#8c75ff')}${i===6?'<path d="M4 3v3m4-3v3" stroke="#201936" stroke-width="1.7"/>':''}</g>`)
svg+=['Mon','Wed','Fri'].map((s,i)=>text(32,433+i*30,s,11,muted)).join('')
svg+=rect(62,526,11,11,3,'none','stroke="#ddd8ff"')+text(80,536,'today',11,muted)+text(740,536,'Less',11,muted,'end')+colors.map((c,i)=>rect(750+i*15,525,12,12,3,c)).join('')+text(831,536,'More',11,muted)
svg+='<path d="M32 545H868" stroke="#2d2b37"/>'+text(32,566,date(last,{day:'numeric',year:'numeric'})+' · Refreshed daily',11,muted)+text(868,566,days.length+' days shown',11,muted,'end')
writeFileSync('src/activity.svg',svg+'</svg>\n')
