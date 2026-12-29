/* 일정: 하루 계획과 실제, 당번, 스케치 영상 콘티. 재정 기록과 섞이지 않게 별도 DB에 둔다. */
{
const SLOT=[['am','오전'],['pm','오후'],['ev','저녁']],HOW={same:'계획대로',changed:'바뀜',skip:'취소'},TIME={am:'아침',pm:'저녁'};
const LEN=[300,360,420,480],mins=n=>n%60?`${n}초`:`${n/60}분`;
const setup=()=>({key:'setup',teams:[],jobs:[{id:'dish',name:'설거지',am:true,pm:true}]});
const newDay=d=>({key:d,slots:{am:{plan:'',how:'',real:''},pm:{plan:'',how:'',real:''},ev:{plan:'',how:'',real:''}},duty:{},theme:'',moment:'',voice:'',pray:'',len:360,cuts:[],edited:false});
let S=setup(),D=new Map,cur='',part='plan',openSet=false;

let sdb=null;
const sopen=()=>new Promise((ok,no)=>{const r=indexedDB.open('mission-schedule',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('kv',{keyPath:'key'});
 r.onsuccess=()=>{sdb=r.result;sdb.onclose=()=>sdb=null;sdb.onversionchange=()=>{sdb.close();sdb=null};ok()};r.onerror=()=>no(r.error)});
async function kv(mode,fn){
 if(!sdb)await sopen();let t;
 try{t=sdb.transaction('kv',mode)}catch{await sopen();t=sdb.transaction('kv',mode)}
 return new Promise((ok,no)=>{const r=fn(t.objectStore('kv'));t.oncomplete=()=>ok(r&&r.result);t.onabort=()=>no(t.error||new Error('abort'))})}
async function load(){const all=await kv('readonly',s=>s.getAll());S=setup();D=new Map;for(const x of[...all,...wait.values()])if(x.key==='setup')S=x;else{if(!LEN.includes(x.len))x.len=360;D.set(x.key,x)}
 if(!cur){const t=today();cur=M.from&&t<M.from?M.from:M.to&&t>M.to?M.to:t}}
const D0=()=>D.get(cur)||newDay(cur);

/* 글은 적는 대로 저장하고, 앱을 벗어날 때 남은 것을 바로 저장한다. */
const wait=new Map,seen=new Set;let timer;
function keep(o){if(o.key!=='setup')D.set(o.key,o);wait.set(o.key,o);clearTimeout(timer);timer=setTimeout(flush,400)}
async function flush(){
 clearTimeout(timer);if(!wait.size)return true;const l=[...wait.values()];wait.clear();
 try{await kv('readwrite',s=>{for(const o of l)s.put(o)});
  for(const o of l)if(!seen.has(o.key)){seen.add(o.key);bump()}
  return true}catch(x){for(const o of l)if(!wait.has(o.key))wait.set(o.key,o);fail(x);return false}}
addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush()});
addEventListener('pagehide',flush);

const move=(d,n)=>{const[y,m,x]=d.split('-').map(Number),t=new Date(Date.UTC(y,m-1,x+n));return t.toISOString().slice(0,10)};
const gap=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
const nth=d=>M.from&&d>=M.from&&(!M.to||d<=M.to)?gap(M.from,d)+1:0;
const lines=s=>s.split(/\n/).map(x=>x.replace(/^[\s\-·•*]+/,'').trim()).filter(Boolean);
/* 실제로 한 일: 취소한 때는 빼고, 바뀐 때는 실제만, 계획대로면 계획에 더 적은 내용을 붙인다. */
const did=s=>s.how==='skip'?[]:s.how==='changed'?lines(s.real):[...lines(s.plan),...(s.how?lines(s.real):[])];

/* 콘티: 적은 글에서 사역 종류를 찾아 찍을 장면을 고른다. 자막은 적은 글만 쓰고 없는 일을 지어내지 않는다. */
const KINDS=[
 [/태권도|품새|격파|도복|시범/,3,['시작 인사와 줄 맞춰 선 전체 모습','동작을 가르치는 손과 따라 하는 발 가까이','함께 기합을 넣는 순간, 끝나고 웃는 얼굴']],
 [/어린이|아이|유치|주일학교|성경학교|VBS|풍선|게임|레크/i,3,['모여드는 아이들과 장소 전체','함께 만들고 노는 손 가까이','환하게 웃는 순간 (얼굴이 나오는 아이는 허락을 먼저 확인)']],
 [/의료|진료|치과|약국|혈압/,3,['기다리는 분들과 진료 장소 전체','맞이하고 안내하는 손 가까이','인사를 나누는 모습 (환자 얼굴은 허락을 먼저 확인)']],
 [/전도|복음|노방|축호/,3,['거리나 마을을 걸어가는 팀 뒷모습','인사하고 건네는 손 가까이','이야기를 나누는 옆모습']],
 [/학교|초교|초등|중고등/,3,['학교 정문과 운동장 전체','선생님과 학생을 만나는 손 가까이','함께 웃는 순간 (얼굴이 나오는 아이는 허락을 먼저 확인)']],
 [/심방|가정|홈스테이/,3,['집으로 들어가는 길과 문 앞 인사','둘러앉아 이야기하는 모습','손을 잡고 기도하는 모습']],
 [/회의|평가|연습|리허설|훈련|준비/,1,['모여 준비하는 팀 전체','적거나 연습하는 손 가까이','서로 웃는 순간']],
 [/환영|welcome/i,2,['환영하는 자리 전체','인사하며 맞잡는 손 가까이','처음 만나 웃는 얼굴']],
 [/예배|찬양|집회|설교|말씀|간증|특송/,3,['예배 장소 전체를 천천히 훑기','찬양하는 손과 악기 가까이','함께 부르거나 말씀을 듣는 얼굴']],
 [/기도|큐티|QT|묵상/i,2,['기도하는 팀 전체 뒷모습','모은 손이나 펼친 성경 가까이','조용한 표정 한 컷']],
 [/급식|배식|나눔|구제|선물|전달/,3,['준비한 물건과 줄 선 모습 전체','건네고 받는 손 가까이','고마움을 나누는 표정']],
 [/공사|건축|페인트|수리|보수|벽화|노력봉사|청소/,3,['일하기 전 모습 전체','붓이나 도구를 쥔 손 가까이','같은 자리에서 찍은 끝난 뒤 모습']],
 [/이미용|미용|이발/,3,['차례를 기다리는 모습 전체','가위와 손 가까이','거울을 보며 웃는 얼굴']],
 [/공항|이동|출발|도착|버스|차량|비행|체크인|귀국/,1,['짐과 함께 움직이는 팀','창밖으로 지나가는 풍경','도착해서 내리는 발걸음']],
 [/관광|투어|문화|체험|시장|바다|휴식|자유/,1,['장소가 한눈에 보이는 풍경','걸으며 구경하는 뒷모습','함께 웃는 순간']],
 [/식사|아침밥|점심|저녁밥|간식|요리/,1,['차려진 음식 가까이','둘러앉은 모습 전체','한 입 먹고 웃는 표정']]];
const ANY=[null,2,['장소와 사람이 함께 보이는 전체 모습','사역하는 손 가까이','사람들의 표정']];
const cap=(s,n=40)=>s.length>n?s.slice(0,n-1)+'…':s;
const works=o=>SLOT.flatMap(([k,name])=>did(o.slots[k]).map(text=>{const f=KINDS.find(x=>x[0].test(text))||ANY;return{name,text,w:f[1],shots:f[2]}})).map((x,i)=>({...x,i}));
function storyboard(o){
 const n=nth(o.key),all=works(o),max=12;
 const pick=[...all].sort((a,b)=>b.w-a.w||a.i-b.i).slice(0,max).sort((a,b)=>a.i-b.i);
 const c=[{t:'여는 장면',w:1,see:'숙소나 사역지의 아침 풍경, 문을 나서는 팀',say:cap([M.title,n?`${n}일차`:'',day(o.key)].filter(Boolean).join(' · '),60),hear:'잔잔한 음악 시작, 현장 소리'}];
 for(const x of pick)c.push({t:x.w>1?`${x.name} 사역`:x.name,w:x.w>2?2:1.4,see:x.shots.join('\n'),say:cap(x.text.replace(/\s*\([^)]*\)/g,'').trim()||x.text),hear:'음악 위에 현장 소리 살짝'});
 if(o.moment.trim())c.push({t:'오늘의 한 장면',w:1.6,see:`${o.moment.trim()}\n이 순간의 영상이나 사진을 천천히`,say:cap(lines(o.moment)[0]||''),hear:'음악을 줄이고 현장 소리를 크게'});
 if(o.voice.trim())c.push({t:'짧은 소감',w:2,see:`${o.voice.trim()} 가슴 위로 나오게, 조용한 곳에서`,say:`${o.voice.trim()}: (말한 내용을 자막으로)`,hear:'목소리. 질문: 오늘 가장 기억에 남는 순간은?'});
 c.push({t:'닫는 장면',w:1.2,see:'팀 전체 사진이나 저녁 하늘',say:[o.theme.trim(),o.pray.trim()&&'기도제목: '+lines(o.pray).join(', ')].filter(Boolean).join('\n')||'함께 기도해 주세요',hear:'음악을 천천히 마무리'});
 const W=c.reduce((a,x)=>a+x.w,0);let at=0,acc=0;
 return c.map(x=>{const from=at;acc+=x.w;at=Math.round(o.len*acc/W);const sec=at-from;return{t:x.t,sec,see:`${x.see}\n(4초 안팎 컷 ${Math.max(1,Math.round(sec/4))}개)`,say:x.say,hear:x.hear}})}
const clock=n=>`${Math.floor(n/60)}:${pad(n%60)}`;
const spans=c=>{let a=0;return c.map(x=>{const s=a;a+=x.sec;return`${clock(s)}~${clock(a)}`})};
const head=o=>[M.title||'단기선교',nth(o.key)?`${nth(o.key)}일차`:'',day(o.key)].filter(Boolean).join(' · ');
function cutsText(o){const s=spans(o.cuts);return`[스케치 영상 콘티] ${head(o)} (${mins(o.cuts.reduce((a,c)=>a+c.sec,0))})\n\n`+o.cuts.map((c,i)=>`${i+1}. ${c.t} (${s[i]})\n화면: ${lines(c.see).join(' / ')}\n자막: ${lines(c.say).join(' / ')||'없음'}\n소리: ${lines(c.hear).join(' / ')||'없음'}`).join('\n\n')}
const team=id=>S.teams.find(t=>t.id===id);
const duties=()=>['am','pm'].flatMap(w=>S.jobs.filter(j=>j[w]).map(j=>({w,j,k:`${j.id}:${w}`})));
function dayText(o){
 const a=SLOT.map(([k,n])=>{const s=o.slots[k],l=s.how?did(s):lines(s.plan);return s.how==='skip'?`${n}: 취소${s.plan.trim()?` (${lines(s.plan).join(', ')})`:''}`:l.length?`${n}: ${l.join(', ')}`:''}).filter(Boolean);
 const b=duties().filter(x=>team(o.duty[x.k])).map(x=>{const t=team(o.duty[x.k]);return`${TIME[x.w]} ${x.j.name}: ${t.name}${t.who?` (${t.who})`:''}`});
 return[`[${head(o)}]`,...a,...(b.length?['','당번',...b]:[])].join('\n')}
/* Claude에게 보내는 글: 콘티를 쓰는 데 필요한 그날 기록만 담는다. 당번과 지출은 넣지 않는다. */
function reportText(o){
 const a=SLOT.map(([k,n])=>{const s=o.slots[k],p=lines(s.plan).join(', '),x=lines(s.real).join(', ');if(!p&&!x)return'';
  return`${n} (${HOW[s.how]||'결과 안 적음'})${p?`\n- 계획: ${p}`:''}${x&&s.how?`\n- ${{same:'더한 내용',changed:'실제',skip:'취소 이유'}[s.how]}: ${x}`:''}`}).filter(Boolean);
 const b=[['오늘을 한 문장으로',o.theme],['기억에 남는 장면',o.moment],['소감을 말할 사람',o.voice],['기도제목',o.pray]].filter(x=>x[1].trim()).map(([n,v])=>`${n}: ${lines(v).join(', ')}`);
 return[`[오늘 기록: 스케치 영상 콘티 부탁] ${head(o)}`,`영상 길이: ${mins(o.len)}`,'',...a,...(b.length?['',...b]:[])].join('\n')}
async function send(text,copy){
 if(!copy&&matchMedia('(pointer:coarse)').matches&&navigator.share)try{await navigator.share({text});return}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(text);toast('글을 복사했습니다. 대화창에 붙여 넣으세요.')}catch(x){fail(x,'복사하지 못했습니다.')}}

/* 화면 */
const area=(f,l,v,p='',n=600)=>`<label for="pl-${f.replace(/\W/g,'-')}">${l}</label><textarea id="pl-${f.replace(/\W/g,'-')}" data-pl="${f}" maxlength="${n}" rows="2" placeholder="${p}">${esc(v)}</textarea>`;
const line=(f,l,v,p='',n=60)=>`<label for="pl-${f}">${l}</label><input id="pl-${f}" data-pl="${f}" maxlength="${n}" autocomplete="off" value="${esc(v)}" placeholder="${p}">`;
const REAL={same:['더 적을 내용','예: 아이들 40명이 왔어요'],changed:['실제로 한 일','한 줄에 하나씩 적어 주세요'],skip:['취소된 이유','예: 비가 많이 옴']};
function planView(o){
 const spent=E.filter(e=>e.type==='out'&&e.date===cur);
 return SLOT.map(([k,n],i)=>{const s=o.slots[k];return`<section class="pl-slot"${i?'':' style="border-top:0;padding-top:0"'}><h2>${n}</h2>${area(`${k}.plan`,'계획',s.plan,'한 줄에 하나씩 적어 주세요')}<div class="chips" role="group" aria-label="${n} 진행 결과">${Object.entries(HOW).map(([h,t])=>`<button data-plhow="${k}:${h}" aria-pressed="${s.how===h}">${t}</button>`).join('')}</div>${s.how?area(`${k}.real`,...[REAL[s.how][0],s.real,REAL[s.how][1]]):''}</section>`}).join('')
 +(spent.length?`<p class="soft">이날 지출 ${spent.length}건, ${won(sum(spent))}</p>`:'')
 +`<div class="acts"><button class="btn line" data-pldo="shareday">이날 일정 보내기</button></div>`}
function dutyView(o){
 const l=duties(),end=M.to&&cur<=M.to?M.to:move(cur,6);
 let h=S.teams.length?'':'<p>팀을 먼저 추가하면 당번을 정할 수 있습니다.</p>';
 if(S.teams.length)h+=['am','pm'].map(w=>{const x=l.filter(d=>d.w===w);return x.length?`<h2>${TIME[w]}</h2><ul class="pl-duty">${x.map(d=>{const t=team(o.duty[d.k]);return`<li><span>${esc(d.j.name)}${t&&t.who?`<small>${esc(t.who)}</small>`:''}</span><select data-plduty="${esc(d.k)}" aria-label="${TIME[w]} ${esc(d.j.name)} 팀"><option value="">정하지 않음</option>${S.teams.map(m=>`<option value="${esc(m.id)}" ${t===m?'selected':''}>${esc(m.name)}</option>`).join('')}</select></li>`}).join('')}</ul>`:''}).join('')
  +(l.length?`<div class="acts"><button class="btn" data-pldo="rotate">돌아가며 자동으로 정하기</button><button class="btn line" data-pldo="shareday">이날 일정 보내기</button></div><p class="soft">이날부터 ${day(end)}까지 팀 순서대로 채웁니다.</p>`:'<p class="soft">아래에서 할 일을 추가하세요.</p>');
 return h+`<details class="pl-set" ${openSet||!S.teams.length?'open':''}><summary>팀과 청소구역 고치기</summary>
 <h3>팀</h3>${S.teams.map(t=>`<div class="pl-item"><div class="pair"><input data-plteam="${esc(t.id)}:name" maxlength="20" aria-label="팀 이름" value="${esc(t.name)}"><button data-plrm="teams:${esc(t.id)}">삭제</button></div><div class="pair"><input data-plteam="${esc(t.id)}:who" maxlength="100" aria-label="${esc(t.name)} 팀원" placeholder="팀원 이름" value="${esc(t.who)}"></div></div>`).join('')}
 <div class="pair" style="margin-top:12px"><input id="pl-newteam" maxlength="20" autocomplete="off" aria-label="새 팀 이름" placeholder="예: 1팀"><button class="btn" data-pladd="teams">추가</button></div>
 <h3>할 일과 청소구역</h3>${S.jobs.map(j=>`<div class="pl-item"><div class="pair"><input data-pljob="${esc(j.id)}" maxlength="20" aria-label="할 일 이름" value="${esc(j.name)}"><button data-plrm="jobs:${esc(j.id)}">삭제</button></div><div class="chips" style="margin-top:8px">${['am','pm'].map(w=>`<button data-plwhen="${esc(j.id)}:${w}" aria-pressed="${j[w]}">${TIME[w]}</button>`).join('')}</div></div>`).join('')}
 <div class="pair" style="margin-top:12px"><input id="pl-newjob" maxlength="20" autocomplete="off" aria-label="새 할 일 이름" placeholder="예: 화장실, 거실"><button class="btn" data-pladd="jobs">추가</button></div></details>`}
function cutView(o){
 const w=works(o),un=SLOT.some(([k])=>!o.slots[k].how&&o.slots[k].plan.trim()),sp=spans(o.cuts);
 return`<p class="soft">그날 기록을 복사해 Claude에게 보내면 콘티와 노래 가사를 써 드립니다. 아래 칸은 비워 두어도 됩니다.</p>`
 +line('theme','오늘을 한 문장으로',o.theme,'예: 함께 웃고 함께 기도한 하루')+area('moment','기억에 남는 장면',o.moment,'예: 처음엔 숨던 아이가 먼저 손을 잡음',300)+line('voice','소감을 말할 사람',o.voice,'이름',30)+area('pray','기도제목',o.pray,'한 줄에 하나씩 적어 주세요',300)
 +`<div class="lab">영상 길이</div><div class="chips">${LEN.map(n=>`<button data-pllen="${n}" aria-pressed="${o.len===n}">${mins(n)}</button>`).join('')}</div>`
 +(w.length?(un?'<p class="soft" style="margin-top:14px">진행 결과를 아직 고르지 않은 때가 있습니다. 일정에서 먼저 골라 주세요.</p>':''):'<p class="soft" style="margin-top:14px">일정에 이날 한 일을 먼저 적어 주세요.</p>')
 +`<div class="acts"><button class="btn" data-pldo="report">오늘 기록 복사하기</button></div><p class="soft">Claude의 ‘매일 밤 영상 콘티와 노래 만들기’ 대화에 붙여 넣으세요.</p><h2>인터넷이 없을 때</h2><p class="soft">앱이 정해진 틀로 간단히 짭니다.</p><div class="acts"><button class="btn line" data-pldo="make">${o.cuts.length?'간단 콘티 다시 짜기':'간단 콘티 짜기'}</button>${o.cuts.length?'<button class="btn line" data-pldo="sharecuts">콘티 보내기</button>':''}</div>`
 +(o.cuts.length?`<ol class="pl-cuts">${o.cuts.map((c,i)=>`<li><div class="pl-cut"><b>${i+1}. ${esc(c.t)}</b><span>${sp[i]}</span></div>${area(`cut.${i}.see`,'화면',c.see)}${area(`cut.${i}.say`,'자막',c.say)}${area(`cut.${i}.hear`,'소리',c.hear)}</li>`).join('')}</ol>`:'')}
function view(){
 const o=D0(),n=nth(cur);
 return`<div class="pl-day"><button data-plgo="-1" aria-label="전날">‹</button><input id="pl-date" type="date" aria-label="날짜" value="${cur}"><button data-plgo="1" aria-label="다음 날">›</button></div><p class="pl-when">${day(cur)}${n?` · ${n}일차`:''}</p>
 <div class="pl-seg">${[['plan','일정'],['duty','당번'],['cut','콘티']].map(([i,t])=>`<button data-plpart="${i}" aria-pressed="${part===i}">${t}</button>`).join('')}</div>${{plan:planView,duty:dutyView,cut:cutView}[part](o)}`}

const doing={
 report(){const o=D0();if(!works(o).length)return toast('일정에 이날 한 일을 먼저 적어 주세요.');return send(reportText(o),true)},
 shareday:()=>send(dayText(D0())),sharecuts:()=>send(cutsText(D0())),
 async make(){const o=D0();if(!works(o).length)return toast('일정에 이날 한 일을 먼저 적어 주세요.');
  if(o.edited&&!await ask('직접 고친 콘티가 있습니다. 새로 짜면 고친 내용이 사라집니다.','다시 짜기'))return;
  o.cuts=storyboard(o);o.edited=false;keep(o);draw();document.querySelector('.pl-cuts').scrollIntoView({block:'start'})},
 async rotate(){
  const l=duties(),end=M.to&&cur<=M.to?M.to:move(cur,6),n=gap(cur,end)+1,days=Array.from({length:Math.min(n,60)},(_,i)=>move(cur,i));
  if(days.some(d=>D.has(d)&&l.some(x=>team(D.get(d).duty[x.k])))&&!await ask(`${day(cur)}부터 ${day(days.at(-1))}까지 이미 정한 당번을 새로 채웁니다.`,'새로 채우기'))return;
  /* 하루에 할 일 수가 팀 수의 배수여도 같은 팀이 같은 일을 계속하지 않게 날마다 한 칸씩 더 민다. */
  const T=S.teams.length,step=l.length%T?l.length:l.length+1;
  days.forEach((d,i)=>{const o=D.get(d)||newDay(d);l.forEach((x,j)=>o.duty[x.k]=S.teams[(i*step+j)%T].id);keep(o)});draw();toast('당번을 정했습니다.')}};
async function hit(d){
 if(d.plgo){cur=move(cur,+d.plgo);draw()}
 else if(d.plpart){part=d.plpart;draw()}
 else if(d.plhow){const[k,h]=d.plhow.split(':'),o=D0(),s=o.slots[k];s.how=s.how===h?'':h;keep(o);draw()}
 else if(d.pllen){const o=D0();o.len=+d.pllen;keep(o);draw()}
 else if(d.pldo)await doing[d.pldo]();
 else if(d.pladd){const i=$(d.pladd==='teams'?'pl-newteam':'pl-newjob'),v=clean(i.value);if(!v)return i.focus();if(S[d.pladd].some(x=>x.name===v))return toast('같은 이름이 있습니다.');
  S[d.pladd].push(d.pladd==='teams'?{id:uid(),name:v,who:''}:{id:uid(),name:v,am:true,pm:false});openSet=true;keep(S);draw()}
 else if(d.plrm){const[k,id]=d.plrm.split(':'),x=S[k].find(x=>x.id===id);if(!await ask(`${x.name}을(를) 삭제할까요? 정해 둔 당번에서도 빠집니다.`,'삭제'))return;S[k]=S[k].filter(y=>y!==x);openSet=true;keep(S);draw()}
 else if(d.plwhen){const[id,w]=d.plwhen.split(':'),j=S.jobs.find(j=>j.id===id);j[w]=!j[w];openSet=true;keep(S);draw()}}
function click(b){const d=b.dataset;if(!Object.keys(d).some(k=>k.startsWith('pl')))return false;hit(d).catch(fail);return true}
document.addEventListener('input',e=>{const f=e.target.dataset.pl;if(!f)return;const o=D0(),v=e.target.value,p=f.split('.');
 if(p[0]==='cut'){o.cuts[p[1]][p[2]]=v;o.edited=true}else if(p.length>1)o.slots[p[0]][p[1]]=v;else o[f]=v;keep(o)});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
 if(t.id==='pl-date'){if(/^\d{4}-\d\d-\d\d$/.test(t.value))cur=t.value;draw()}
 else if(d.plduty){const o=D0();o.duty[d.plduty]=t.value;keep(o);draw()}
 else if(d.plteam||d.pljob){const[id,f]=(d.plteam||d.pljob+':name').split(':'),x=S[d.plteam?'teams':'jobs'].find(x=>x.id===id),v=f==='who'?t.value.trim():clean(t.value);if(f==='name'&&!v)t.value=x.name;else{x[f]=v;openSet=true;keep(S)}}});
document.addEventListener('toggle',e=>{if(e.target.className==='pl-set')openSet=e.target.open},true);
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&/^pl-new(team|job)$/.test(e.target.id))document.querySelector(`[data-pladd=${e.target.id==='pl-newteam'?'teams':'jobs'}]`).click()});

/* 백업 파일은 바깥에서 온 자료이므로 정해진 모양만 옮겨 담는다. */
function verify(j){
 const no=()=>{throw new Error('format')},str=(s,n)=>typeof s==='string'?s.slice(0,n):'',id=s=>typeof s==='string'&&/^\w{1,40}$/.test(s)?s:no();
 if(!j||!j.setup||!Array.isArray(j.setup.teams)||!Array.isArray(j.setup.jobs)||!Array.isArray(j.days))no();
 const s={key:'setup',teams:j.setup.teams.map(t=>({id:id(t.id),name:clean(t.name)||no(),who:str(t.who,100)})),jobs:j.setup.jobs.map(t=>({id:id(t.id),name:clean(t.name)||no(),am:!!t.am,pm:!!t.pm}))};
 const days=j.days.map(d=>{if(!d||!/^\d{4}-\d\d-\d\d$/.test(d.key)||!d.slots||!Array.isArray(d.cuts))no();const o=newDay(d.key);
  for(const[k]of SLOT){const x=d.slots[k]||{};o.slots[k]={plan:str(x.plan,600),how:Object.hasOwn(HOW,x.how)?x.how:'',real:str(x.real,600)};if(d.was&&typeof d.was[k]==='string')(o.was||={})[k]=d.was[k].slice(0,600)}
  for(const[k,v]of Object.entries(d.duty||{}))if(/^\w{1,40}:(am|pm)$/.test(k)&&typeof v==='string')o.duty[k]=v.slice(0,40);
  o.theme=str(d.theme,60);o.moment=str(d.moment,300);o.voice=str(d.voice,30);o.pray=str(d.pray,300);if(LEN.includes(d.len))o.len=d.len;o.edited=!!d.edited;
  o.cuts=d.cuts.slice(0,20).map(c=>({t:str(c.t,40),sec:Number.isInteger(c.sec)&&c.sec>=0&&c.sec<=480?c.sec:no(),see:str(c.see,600),say:str(c.say,600),hear:str(c.hear,600)}));return o});
 return{setup:s,days}}
const reset=()=>{clearTimeout(timer);wait.clear();seen.clear();openSet=false;cur=''};
EXT.push({id:'plan',name:'일정',load,view,after(){},click,
 async dump(){if(!await flush())throw new Error('flush');return{setup:S,days:[...D.values()]}},
 check:verify,
 async restore(v){reset();await kv('readwrite',s=>{s.clear();s.put(v.setup);for(const d of v.days)s.put(d)});await load()},
 /* 계획 파일: 비어 있는 칸과, 이전 계획 파일(was)이 채운 뒤 손대지 않은 칸만 바꾼다. 직접 적은 내용은 그대로 둔다. */
 async merge(v){
  await flush();
  for(const k of['teams','jobs'])for(const x of v.setup[k])if(!S[k].some(y=>y.name===x.name))S[k].push(x);
  const put=[S];for(const n of v.days){const o=D.get(n.key)||newDay(n.key);for(const[k]of SLOT){const s=o.slots[k];if(!s.plan.trim()||n.was&&s.plan===n.was[k])s.plan=n.slots[k].plan}delete o.was;D.set(o.key,o);put.push(o)}
  await kv('readwrite',s=>{for(const o of put)s.put(o)});cur='';await load()},
 async clear(){reset();await kv('readwrite',s=>s.clear());await load()}});
}
