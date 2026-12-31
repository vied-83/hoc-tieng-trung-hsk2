'use strict';
const KEY='hsk2v1', CFG_KEY='hsk2cfg1', AI_KEY='hsk3ai1', DAY=864e5, GAPS=[0,1,3,7,14,30];
let S={done:{},cards:{},log:[],milestones:{},steps:{},aiCards:[],habit:{goal:15,days:{},best:0},py:true,vi:true,dictPy:true};
let CFG={ttsMode:'auto',rate:0.8,theme:'',sbHidden:false};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
try{Object.assign(CFG,JSON.parse(localStorage.getItem(CFG_KEY)||'{}'))}catch(e){}
function normalizeState(){
  S.done=(S.done&&typeof S.done==='object')?S.done:{};
  S.cards=(S.cards&&typeof S.cards==='object')?S.cards:{};
  S.log=Array.isArray(S.log)?S.log:[];
  S.milestones=(S.milestones&&typeof S.milestones==='object')?S.milestones:{};
  S.steps=(S.steps&&typeof S.steps==='object')?S.steps:{};
  S.aiCards=Array.isArray(S.aiCards)?S.aiCards:[];
  S.habit=(S.habit&&typeof S.habit==='object')?S.habit:{goal:15,days:{},best:0};
  S.habit.goal=[10,15,30].includes(+S.habit.goal)?+S.habit.goal:15;
  S.habit.days=(S.habit.days&&typeof S.habit.days==='object')?S.habit.days:{};
  S.habit.best=+S.habit.best||0;
}
normalizeState();
let updateNavBadges=()=>{};
let askAiTutor=null, getAiSnapshot=()=>({}), applyAiSnapshot=()=>{};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}updateNavBadges()};
const saveCfg=()=>{try{localStorage.setItem(CFG_KEY,JSON.stringify(CFG))}catch(e){}};

/* ---- Chuỗi ngày học (Streak) & Mục tiêu hằng ngày ---- */
const localDateKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function calcHabitStats(){
  normalizeState();
  const goal=S.habit.goal||15, today=localDateKey(), todayPts=+(S.habit.days[today]||0);
  const isMet=(k,pts)=>k===today?pts>=goal:pts>=Math.min(goal,10);
  let streak=0;
  for(let off=isMet(today,todayPts)?0:1;off<3660;off++){
    const dt=new Date();dt.setHours(12,0,0,0);dt.setDate(dt.getDate()-off);
    const k=localDateKey(dt), p=+(S.habit.days[k]||0);
    if(isMet(k,p))streak++;else break;
  }
  if(streak>(S.habit.best||0))S.habit.best=streak;
  const dayLabels=['CN','T2','T3','T4','T5','T6','T7'], week=[];
  for(let off=6;off>=0;off--){
    const dt=new Date();dt.setHours(12,0,0,0);dt.setDate(dt.getDate()-off);
    const k=localDateKey(dt), p=+(S.habit.days[k]||0);
    week.push({key:k,label:dayLabels[dt.getDay()],dayNum:dt.getDate(),pts:p,met:isMet(k,p),isToday:off===0});
  }
  return{goal,today,todayPts,metToday:todayPts>=goal,streak,best:S.habit.best||0,week};
}
function recordStudy(pts=1){
  normalizeState();
  const k=localDateKey();
  S.habit.days[k]=(+(S.habit.days[k]||0))+(+pts||1);
  const keys=Object.keys(S.habit.days).sort();
  if(keys.length>120){keys.slice(0,keys.length-120).forEach(old=>delete S.habit.days[old])}
  calcHabitStats();
  save();
}

let L=[],W=[],STROKES={},STROKE_REQ={},CHAR_PY={},examTimer=null,activeFcKeyHandler=null;
const app=document.getElementById('app');
const $=(q,el=app)=>el.querySelector(q), $$=(q,el=app)=>[...el.querySelectorAll(q)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=(a,n)=>shuf(a).slice(0,n);
const stripPunct=s=>String(s).replace(/[^\u4e00-\u9fffA-Za-z0-9]/g,'');
const basePy=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ü/g,'v').replace(/[^a-z]/g,'');
const clearFcKey=()=>{if(activeFcKeyHandler){document.removeEventListener('keydown',activeFcKeyHandler);activeFcKeyHandler=null}};

/* ---- giao diện sáng / tối ---- */
function applyTheme(suppressAnim=false){
  if(suppressAnim)document.body.classList.add('theme-switching');
  if(CFG.theme)document.documentElement.setAttribute('data-theme',CFG.theme);
  else document.documentElement.removeAttribute('data-theme');
  if(suppressAnim){void document.body.offsetHeight;requestAnimationFrame(()=>document.body.classList.remove('theme-switching'))}
}
applyTheme();
document.getElementById('theme-btn')?.addEventListener('click',()=>{
  const dark=document.documentElement.getAttribute('data-theme')==='dark'||(!CFG.theme&&matchMedia('(prefers-color-scheme:dark)').matches);
  CFG.theme=dark?'light':'dark';saveCfg();applyTheme(true);
});

/* ---- thanh bên ẩn / hiện (desktop nhớ trạng thái, mobile dạng ngăn kéo) ---- */
{
  const sbBtn=document.getElementById('sb-btn'), sbClose=document.getElementById('sb-close'),
    sbFootHide=document.getElementById('sb-foot-hide'), sbBackdrop=document.getElementById('sb-backdrop'),
    mqMobile=matchMedia('(max-width:899px)');
  let mobileOpen=false;
  const syncSidebar=()=>{
    const mob=mqMobile.matches;
    document.body.classList.toggle('sb-collapsed',!mob&&!!CFG.sbHidden);
    document.body.classList.toggle('sb-mobile-open',mob&&mobileOpen);
    const open=mob?mobileOpen:!CFG.sbHidden;
    if(sbBtn){
      sbBtn.setAttribute('aria-expanded',String(open));
      sbBtn.title=open?'Ẩn thanh bên':'Hiện thanh bên';
    }
  };
  const toggleSidebar=()=>{
    if(mqMobile.matches){mobileOpen=!mobileOpen;syncSidebar()}
    else{CFG.sbHidden=!CFG.sbHidden;saveCfg();syncSidebar()}
  };
  const hideSidebar=()=>{
    if(mqMobile.matches){if(mobileOpen){mobileOpen=false;syncSidebar()}}
    else if(!CFG.sbHidden){CFG.sbHidden=true;saveCfg();syncSidebar()}
  };
  sbBtn?.addEventListener('click',toggleSidebar);
  sbClose?.addEventListener('click',hideSidebar);
  sbFootHide?.addEventListener('click',hideSidebar);
  sbBackdrop?.addEventListener('click',()=>{mobileOpen=false;syncSidebar()});
  document.getElementById('nav')?.addEventListener('click',e=>{
    if(mqMobile.matches&&e.target.closest('a')){mobileOpen=false;syncSidebar()}
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&mqMobile.matches&&mobileOpen){mobileOpen=false;syncSidebar();sbBtn?.focus()}
  });
  mqMobile.addEventListener?.('change',()=>{if(!mqMobile.matches)mobileOpen=false;syncSidebar()});
  syncSidebar();
  requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.classList.remove('no-anim')));
}

/* ---- hệ thống giọng đọc 2 tầng (giọng máy + giọng từ điển Online dự phòng) ---- */
let voice=null, cloudAudio=null;
function findVoice(){
  const v=window.speechSynthesis?.getVoices()||[];
  const zh=v.filter(x=>/zh[-_]?CN|cmn/i.test(x.lang)||(/^zh/i.test(x.lang)&&!/HK|TW|yue/i.test(x.lang+x.name)));
  voice=zh.find(x=>/Tingting|Xiaoxiao|Yunxi|Google|Natural|Premium/i.test(x.name))||zh[0]||null;
  updateVoiceStatus();
  return v.length;
}
function updateVoiceStatus(){
  const st=document.getElementById('voice-status');
  if(st)st.textContent=voice?`Giọng trên máy: ${voice.name}`:'Máy chưa có giọng zh-CN (đang dùng giọng từ điển Online)';
}
if(window.speechSynthesis){findVoice();speechSynthesis.onvoiceschanged=findVoice}
setTimeout(()=>{findVoice();document.getElementById('voice-note').hidden=!!voice},1800);

const audioPanel=document.getElementById('audio-panel');
document.getElementById('audio-cfg-btn')?.addEventListener('click',()=>{audioPanel.hidden=!audioPanel.hidden});
const modeSel=document.getElementById('tts-mode'), rateSel=document.getElementById('tts-rate');
if(modeSel){modeSel.value=CFG.ttsMode;modeSel.onchange=()=>{CFG.ttsMode=modeSel.value;saveCfg()}}
if(rateSel){rateSel.value=String(CFG.rate);rateSel.onchange=()=>{CFG.rate=+rateSel.value;saveCfg()}}

function stopSpeech(){
  try{if(cloudAudio){cloudAudio.pause();cloudAudio.onended=null;cloudAudio.onerror=null;cloudAudio=null}}catch(e){}
  try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
}
function sayLocal(clean,rate,onEnd){
  if(!window.speechSynthesis){onEnd?.();return false}
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(clean);
  u.lang='zh-CN';if(voice)u.voice=voice;u.rate=rate;
  let done=false;
  const finish=()=>{if(done)return;done=true;onEnd?.()};
  u.onend=finish;u.onerror=finish;
  speechSynthesis.speak(u);
  return true;
}
function sayOnline(clean,rate,allowFallback=true,onEnd){
  try{
    if(cloudAudio){cloudAudio.pause();cloudAudio.onended=null;cloudAudio.onerror=null;cloudAudio=null}
    if(window.speechSynthesis)speechSynthesis.cancel();
    const url=`https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean)}&le=zh`;
    const a=new Audio(url);
    a.playbackRate=Math.max(0.55,Math.min(1.2,rate<=0.6?0.75:rate>=1?1:0.9));
    cloudAudio=a;
    let done=false;
    const finish=()=>{if(done)return;done=true;if(cloudAudio===a)cloudAudio=null;onEnd?.()};
    a.onended=finish;
    a.onerror=()=>{if(allowFallback)sayLocal(clean,rate,onEnd);else finish()};
    a.play().catch(()=>{if(allowFallback)sayLocal(clean,rate,onEnd);else finish()});
    return true;
  }catch(e){return allowFallback?sayLocal(clean,rate,onEnd):(onEnd?.(),false)}
}
function say(t,customRate,onEnd){
  const clean=String(t).replace(/\s+/g,'').trim();
  if(!clean){onEnd?.();return}
  const rate=customRate||CFG.rate||0.8;
  if(CFG.ttsMode==='online'){sayOnline(clean,rate,true,onEnd);return}
  if(CFG.ttsMode==='local'){sayLocal(clean,rate,onEnd);return}
  if(voice)sayLocal(clean,rate,onEnd);
  else sayOnline(clean,rate,true,onEnd);
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-say]');if(b)say(b.dataset.say,b.dataset.rate?+b.dataset.rate:undefined)});
const sayBtn=(t,label='Nghe')=>`<button type="button" class="say" data-say="${esc(t)}">${label}</button>`;
const micBtn=(z,p='',v='',label='Đọc thử')=>`<button type="button" class="say" data-pron="${esc(z)}" data-py="${esc(p)}" data-vi="${esc(v)}">${label}</button>`;

/* ---- chấm phát âm qua Micro (Web Speech API) ---- */
function scorePronunciation(targetZh,alts){
  const targetChars=[...stripPunct(targetZh)];
  if(!targetChars.length)return{pct:0,heard:'',marks:[]};
  let best={pct:-1,heard:alts[0]||'',marks:[]};
  for(const raw of alts){
    const heardChars=[...stripPunct(raw)];
    const heardSet=new Set(heardChars);
    const heardPyList=heardChars.map(c=>CHAR_PY[c]||'');
    let pts=0;
    const marks=targetChars.map((ch,idx)=>{
      if(heardChars[idx]===ch||heardSet.has(ch)){pts+=1;return{ch,ok:true,exact:true}}
      const cpy=CHAR_PY[ch];
      if(cpy&&(heardPyList[idx]===cpy||heardPyList.includes(cpy))){pts+=0.9;return{ch,ok:true,exact:false}}
      return{ch,ok:false,exact:false};
    });
    const pct=Math.round((pts/targetChars.length)*100);
    if(pct>best.pct)best={pct,heard:raw,marks};
  }
  return best;
}
function openPronCheck(z,p='',v=''){
  let d=document.getElementById('pd');if(d)d.remove();
  d=document.createElement('dialog');d.id='pd';d.className='card';d.style.color='var(--ink)';
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  d.innerHTML=`<h3>Chấm phát âm</h3>
    <div class="big" id="pz" lang="zh">${esc(z)}</div>
    ${p?`<p style="text-align:center;margin-bottom:4px" class="py">${esc(p)}</p>`:''}
    ${v?`<p style="text-align:center" class="soft">${esc(v)}</p>`:''}
    <div class="row" style="justify-content:center;margin:14px 0">
      <button type="button" data-say="${esc(z)}">Nghe mẫu</button>
      <button type="button" data-say="${esc(z)}" data-rate="0.55">Nghe chậm</button>
      ${SR?'<button type="button" id="pmic" class="primary">Bấm để đọc</button>':''}
    </div>
    <div id="pres" class="soft" style="text-align:center;min-height:44px" aria-live="polite">
      ${SR?'Bấm “Bấm để đọc”, cho phép micro rồi đọc to rõ bằng tiếng Trung.':'Trình duyệt này chưa hỗ trợ nhận diện giọng nói (Web Speech API). Hãy mở trang bằng Google Chrome hoặc Microsoft Edge để chấm phát âm.'}
    </div>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" id="px">Đóng</button></div>`;
  document.body.appendChild(d);d.showModal?d.showModal():d.setAttribute('open','');
  let rec=null,listening=false;
  const close=()=>{try{rec?.abort()}catch(e){}d.remove()};
  $('#px',d).onclick=close;
  if(SR){
    const btn=$('#pmic',d),res=$('#pres',d),pz=$('#pz',d);
    btn.onclick=()=>{
      if(listening){try{rec.stop()}catch(e){}return}
      rec=new SR();rec.lang='zh-CN';rec.interimResults=false;rec.maxAlternatives=5;
      listening=true;btn.textContent='Đang nghe… (bấm để dừng)';btn.classList.add('mic-pulse');
      res.textContent='Hãy đọc to vào micro…';
      rec.onresult=ev=>{
        const alts=[...ev.results[0]].map(x=>x.transcript);
        const r=scorePronunciation(z,alts);
        pz.innerHTML=r.marks.map(m=>`<span class="${m.ok?'char-ok':'char-no'}">${esc(m.ch)}</span>`).join('');
        const msg=r.pct>=85?'Phát âm rất tốt!':r.pct>=60?'Khá gần rồi, chú ý các chữ gạch đỏ và thanh điệu.':'Chưa khớp rõ, hãy nghe chậm lại rồi đọc từng âm tiết.';
        res.innerHTML=`<b style="color:var(--${r.pct>=80?'jade':'red'})">Độ khớp: ${r.pct}%</b> — ${msg}<br><span class="soft">Máy nghe được: <span class="zh" style="font-size:16px">${esc(r.heard)}</span></span>`;
      };
      rec.onerror=ev=>{
        res.textContent=ev.error==='not-allowed'?'Bạn chưa cấp quyền Micro cho trình duyệt. Hãy bật quyền Micro trên thanh địa chỉ rồi thử lại.':'Chưa nghe rõ giọng đọc, hãy bấm đọc lại gần micro hơn.';
      };
      rec.onend=()=>{listening=false;btn.textContent='Đọc lại';btn.classList.remove('mic-pulse')};
      try{rec.start()}catch(e){listening=false;btn.classList.remove('mic-pulse')}
    };
  }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pron]');if(b)openPronCheck(b.dataset.pron,b.dataset.py||'',b.dataset.vi||'')});

/* ---- 30 bộ thủ chữ Hán cốt lõi (HSK 1–3) & gợi ý bộ thủ trên Flashcard ---- */
const CORE_RADICALS=[
  {g:'人 / 亻',hv:'Nhân',mean:'con người',tip:'Hình dáng người đứng dang hai chân; đứng bên trái viết gọn thành Nhân đứng (亻).',ex:[['你','bạn'],['休','nghỉ ngơi']],chars:'人什今介从他以们件休会伞但位住体作你便信候借假做健像'},
  {g:'水 / 氵',hv:'Thủy',mean:'nước, chất lỏng',tip:'Ba giọt nước bắn lên (氵) xuất hiện trong hầu hết chữ chỉ sông biển, tắm rửa, đồ uống.',ex:[['河','con sông'],['洗','rửa, giặt']],chars:'水求汉汽沙没河泉法注泳洗活海清渴游满漂演澡激冰决冷净准凉凌'},
  {g:'口',hv:'Khẩu',mean:' cái miệng',tip:'Ô vuông như miệng đang mở để ăn, uống, gọi, hát hoặc trợ từ cuối câu.',ex:[['吃','ăn'],['喝','uống']],chars:'口句只叫可史右号司吃合同名后向吗吧听告员呢周和咖咱响哥哪哭唱商啊啡啤喂喜喝嘴'},
  {g:'女',hv:'Nữ',mean:'phụ nữ, nữ giới',tip:'Dáng người phụ nữ ngồi khép chân duyên dáng; ghép vào các từ chỉ mẹ, chị, em gái, hôn nhân.',ex:[['妈','mẹ'],['婚','kết hôn']],chars:'女奶她好如妈妹妻始姐姓姨婚'},
  {g:'心 / 忄',hv:'Tâm',mean:'trái tim, cảm xúc',tip:'Nằm dưới viết 心, đứng bên trái viết Tâm đứng (忄); chỉ tâm trạng, suy nghĩ, tình cảm.',ex:[['想','nhớ, nghĩ'],['忙','bận rộn']],chars:'心必忘忙快怎怕思急怪总息您情惯想意感愿慢懂'},
  {g:'手 / 扌',hv:'Thủ',mean:'bàn tay, động tác',tip:'Năm ngón tay xòe; đứng bên trái viết Tài gẩy (扌) cho mọi hành động cầm, nắm, đánh, quét, bê.',ex:[['打','đánh, chơi'],['搬','chuyển, bê']],chars:'手才打扫找把护报担拍择拿持挺换据接提搬拿'},
  {g:'言 / 讠',hv:'Ngôn',mean:'lời nói, ngôn ngữ',tip:'Lời phát ra từ miệng; giản thể bên trái thành (讠) trong các chữ nói, giảng, xin, ngôn ngữ.',ex:[['说','nói'],['请','mời, xin']],chars:'言认让议记讲识诉词试话该语说请读课谁调谢'},
  {g:'日',hv:'Nhật',mean:'mặt trời, thời gian',tip:'Khung mặt trời tỏa sáng; xuất hiện trong các chữ chỉ ngày, buổi, nắng ấm, rõ ràng.',ex:[['明','sáng, mai'],['晴','trời nắng']],chars:'日旧早时明易星春昨是晚晴'},
  {g:'月',hv:'Nguyệt / Nhục',mean:'mặt trăng; cơ thể',tip:'Hình trăng khuyết (thời gian) hoặc biến thể của bộ Nhục (thịt) trong các bộ phận cơ thể.',ex:[['期','kỳ, hạn'],['胖','béo, mập']],chars:'月有朋服望期肉育胖能脏脑脚脸腿'},
  {g:'木',hv:'Mộc',mean:'cây cối, đồ gỗ',tip:'Thân cây có cành trên và rễ dưới; chỉ cây, rừng, bàn ghế, cầu thang, tòa lầu.',ex:[['树','cái cây'],['桌','cái bàn']],chars:'木本朵机李束条来杯板极果查树校样根桌梯检椅楚楼概'},
  {g:'火 / 灬',hv:'Hỏa',mean:'lửa, sức nóng',tip:'Ngọn lửa bùng lên hoặc 4 chấm lửa dưới đáy nồi (灬) khi đun nấu, nướng, nóng sốt.',ex:[['烧','đốt, sốt'],['热','nóng']],chars:'火灯点炼烧热然照熊'},
  {g:'土',hv:'Thổ',mean:'đất đai, nơi chốn',tip:'Mầm cây mọc lên từ mặt đất; chỉ đất, sân bãi, thành phố, địa điểm, ngồi trên đất.',ex:[['地','mặt đất'],['城','thành phố']],chars:'在地场坏坐块坚城境'},
  {g:'艸 / 艹',hv:'Thảo',mean:'cỏ cây, hoa quả',tip:'Hai nhánh cỏ mọc trên đầu chữ (艹); gặp trong chữ hoa, cỏ, trà, thuốc, rau, trái cây.',ex:[['花','bông hoa'],['草','cỏ']],chars:'节花苹茶草药菜蓝蕉'},
  {g:'食 / 饣',hv:'Thực',mean:'thức ăn, ăn uống',tip:'Bên trái viết gọn thành (饣); gắn liền với cơm, bánh, đói, no, nhà hàng.',ex:[['饭','cơm'],['饿','đói bụng']],chars:'饭饮饱饺饿馆'},
  {g:'辵 / 辶',hv:'Sước',mean:'bước đi, con đường',tip:'Nét lượn dưới đáy như con đường kéo dài (辶); chỉ đi xa, lại gần, đưa tiễn, gặp gỡ.',ex:[['远','xa'],['送','tiễn, tặng']],chars:'边过迎运近还这进远迟送适选遇遍道那'},
  {g:'宀',hv:'Miên',mean:'mái nhà',tip:'Hình mái nhà che chở bên trên; chỉ ngôi nhà, căn phòng, gia đình, bình an, khách khứa.',ex:[['家','nhà'],['安','an toàn']],chars:'它安完定宜实客室害家容宾字'},
  {g:'门',hv:'Môn',mean:'cánh cửa',tip:'Hai cánh cửa cổng mở ra; ghép với miệng thành hỏi (问), ghép với nắng thành khoảng không (间).',ex:[['问','hỏi'],['间','gian, giữa']],chars:'门问间闻'},
  {g:'目',hv:'Mục',mean:'con mắt, sự nhìn',tip:'Con mắt dựng dọc có tròng mắt bên trong; chỉ mắt, nhìn, ngủ, lông mày.',ex:[['眼','con mắt'],['看','nhìn, xem']],chars:'目直相看真眼着睛睡'},
  {g:'耳',hv:'Nhĩ',mean:'cái tai, lắng nghe',tip:'Hình vành tai người; xuất hiện trong chữ tai, trò chuyện lắng nghe, thông minh thính tai.',ex:[['耳','cái tai'],['聊','trò chuyện']],chars:'耳聊聪'},
  {g:'足 / ⻊',hv:'Túc',mean:'bàn chân, chạy nhảy',tip:'Đặt bên trái thành (⻊); dùng cho mọi vận động của đôi chân: chạy, nhảy, đá bóng, con đường.',ex:[['跑','chạy'],['跳','nhảy']],chars:'足跑跟路跳踢走起超越趣'},
  {g:'车',hv:'Xa',mean:'xe cộ',tip:'Hình bánh xe và trục xe nhìn từ trên xuống; chỉ xe hơi, chiếc xe, nhẹ nhàng.',ex:[['车','xe'],['辆','chiếc xe']],chars:'车轻较辆'},
  {g:'金 / 钅',hv:'Kim',mean:'kim loại, tiền bạc',tip:'Bên trái viết thành (钅); chỉ tiền, ngân hàng, đồng hồ, sắt thép, rèn luyện.',ex:[['钱','tiền'],['银','bạc, ngân hàng']],chars:'钟钱铁铅银错锻'},
  {g:'刀 / 刂',hv:'Đao',mean:'con dao, cắt khắc',tip:'Đứng bên phải viết thành hai nét sổ sắc bén (刂) gọi là Đao đứng: cạo, chải, khắc, chia tách.',ex:[['分','chia, phút'],['刻','khắc, 15 phút']],chars:'分刚初别刮到刷刻前'},
  {g:'力',hv:'Lực',mean:'sức mạnh',tip:'Hình cánh tay gồng cơ bắp hoặc cái cày cần sức kéo; chỉ nỗ lực, vận động, giúp đỡ.',ex:[['动','vận động'],['努','nỗ lực']],chars:'力办加务动助努男'},
  {g:'衣 / 衤',hv:'Y',mean:'quần áo',tip:'Cổ áo và vạt áo; bên trái có hai chấm ở vai áo (衤) — chú ý phân biệt với bộ Thị (礻) chỉ có 1 chấm.',ex:[['衬衫','áo sơ mi'],['裙','váy']],chars:'衣表衫衬被裙裤'},
  {g:'糸 / 纟',hv:'Mịch',mean:'sợi tơ, gắn kết',tip:'Bó tơ xoắn lại (纟); xuất hiện trong giấy, dệt, màu sắc nhuộm vải và sự kết nối/luyện tập.',ex:[['红','màu đỏ'],['练','luyện tập']],chars:'系累红级纸练终绍经结给绩绿'},
  {g:'竹 / ⺮',hv:'Trúc',mean:'cây tre, đồ bằng tre',tip:'Hai khóm lá tre rủ xuống trên đầu chữ (⺮); xưa dùng tre làm bút, đũa, giỏ, thẻ sách.',ex:[['笔','cây bút'],['筷','đôi đũa']],chars:'笑笔第等答筷简算箱篮'},
  {g:'雨',hv:'Vũ',mean:'cơn mưa, thời tiết',tip:'Bốn hạt mưa rơi dưới vòm trời; gặp trong tuyết, số không (hạt mưa lẻ), nhu cầu.',ex:[['雪','tuyết'],['需','cần thiết']],chars:'雨雪零需'},
  {g:'马',hv:'Mã',mean:'con ngựa',tip:'Bờm ngựa và bốn vó phi nước đại; chỉ con ngựa, cưỡi/đạp xe, lập tức (马上).',ex:[['马','con ngựa'],['骑','cưỡi, đạp xe']],chars:'马骑妈骂吗'},
  {g:'疒',hv:'Nạch',mean:'ốm đau, bệnh tật',tip:'Hình người nằm trên giường đổ mồ hôi; bao bọc bên ngoài các chữ bệnh, đau, gầy yếu.',ex:[['病','bệnh'],['疼','đau']],chars:'疼病瘦'}
];
const CHAR_RAD={};
CORE_RADICALS.forEach(r=>{for(const c of r.chars)if(!CHAR_RAD[c])CHAR_RAD[c]=r});
function wordRadicalTip(z){
  const seen=new Set(),out=[];
  for(const c of z){
    const r=CHAR_RAD[c];
    if(r&&!seen.has(r.hv)){seen.add(r.hv);out.push(`${c}: bộ ${r.hv} ${r.g.split(' ')[0]} (${r.mean})`)}
  }
  return out.slice(0,2).join(' · ');
}

/* ---- ôn tập ngắt quãng (hộp Leitner: từ vựng HSK + Sổ tay câu Cô giáo AI) ---- */
const addCards=words=>{words.forEach(w=>{if(!S.cards[w.id])S.cards[w.id]={b:0,due:Date.now()}});save()};
const grade=(id,ok)=>{const c=S.cards[id]||{b:0};c.b=ok?Math.min(c.b+1,GAPS.length-1):0;c.due=Date.now()+GAPS[c.b]*DAY-(ok?36e5:0);S.cards[id]=c;recordStudy(1)};
const dueWords=()=>W.filter(w=>S.cards[w.id]&&S.cards[w.id].due<=Date.now());
const dueAiCards=()=>(S.aiCards||[]).filter(c=>c&&c.z&&(c.due||0)<=Date.now());
const totalDueCount=()=>dueWords().length+dueAiCards().length;
function saveAiNoteCard({z,p='',v='',note='',level=2}){
  normalizeState();
  const cleanZ=String(z||'').trim();
  if(!cleanZ||!/[\u4e00-\u9fff]/.test(cleanZ))return null;
  let item=S.aiCards.find(c=>c&&c.z===cleanZ);
  if(item){
    if(p&&!item.p)item.p=p;
    if(v&&!item.v)item.v=v;
    if(note&&!item.note)item.note=note;
    item.due=Math.min(item.due||Date.now(),Date.now());
    save();
    return{added:false,card:item};
  }
  item={
    id:'ai_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6),
    z:cleanZ.slice(0,160),
    p:String(p||'').trim().slice(0,220),
    v:String(v||'').trim().slice(0,260),
    note:String(note||'').trim().slice(0,260),
    level:[1,2,3].includes(+level)?+level:2,
    b:0,
    due:Date.now(),
    added:new Date().toLocaleDateString('vi-VN')
  };
  S.aiCards.unshift(item);
  if(S.aiCards.length>200)S.aiCards=S.aiCards.slice(0,200);
  recordStudy(1);
  return{added:true,card:item};
}
function gradeAiCard(id,ok){
  const c=(S.aiCards||[]).find(x=>x.id===id);
  if(!c)return;
  c.b=ok?Math.min((c.b||0)+1,GAPS.length-1):0;
  c.due=Date.now()+GAPS[c.b]*DAY-(ok?36e5:0);
  recordStudy(1);
}

/* ---- ghi chú biến điệu trên từ vựng có 不 và 一 ---- */
function wordSandhiHint(w){
  if(w.z==='不')return'Trước thanh 4 đọc là bú (vd: 不是 bú shì)';
  if(w.z==='一')return'Trước thanh 4 đọc yí, trước thanh 1/2/3 đọc yì, đếm số giữ yī';
  if(/^不/.test(w.z)&&/^bú/.test(w.p))return'不 biến điệu thành bú trước thanh 4';
  if(/^一/.test(w.z)&&/^y[íì]/.test(w.p))return`一 biến điệu thành ${w.p.slice(0,2)}`;
  return'';
}

/* ---- thành phần hiển thị ---- */
const tian=(z,extra='')=>`<span class="tian ${extra} ${z.length>3?'l4':z.length>2?'l3':z.length>1?'l2':''}" lang="zh">${esc(z)}</span>`;
const lvBadge=lv=>`<span class="lv-pill lv${lv}">HSK ${lv}</span>`;
const wordCard=(w,showLv=false)=>{
  const sh=wordSandhiHint(w),rt=wordRadicalTip(w.z);
  return `<div class="word">${tian(w.z)}<div style="min-width:0;flex:1"><div class="row" style="justify-content:space-between;gap:4px"><span class="py py-hide">${esc(w.p)}</span>${showLv?lvBadge(w.level):''}</div><div>${esc(w.v)}</div>${w.h?`<div class="hv">Hán Việt: ${esc(w.h)}</div>`:''}${rt?`<div class="hv">${esc(rt)}</div>`:''}${sh?`<div class="sandhi-tag">${esc(sh)}</div>`:''}<div class="row" style="margin-top:6px">${sayBtn(w.z)}${micBtn(w.z,w.p,w.v,'Đọc')}<button type="button" class="say" data-write="${esc(w.z)}">Viết</button><button type="button" class="ai-ask-btn" data-ask-word="${esc(w.id)}" title="Hỏi Cô giáo AI cách dùng & ví dụ cho từ ${esc(w.z)}">Hỏi AI</button></div></div></div>`;
};
const ruby=seg=>seg.map(([t,p,note])=>p?`<ruby class="${note?'sandhi':''}" data-say="${esc(t)}" ${note?`title="${esc(note)}" data-note="${esc(note)}"`:''}>${esc(t)}<rt>${esc(p)}</rt></ruby>`:`<span class="zh">${esc(t)}</span>`).join('');
const text=seg=>seg.map(s=>s[0]).join('');
const segPy=seg=>seg.map(s=>s[1]).filter(Boolean).join(' ');

function ensureStrokes(z){
  const bs=[...new Set([...z].filter(c=>/[\u4e00-\u9fff]/.test(c)).map(c=>c.codePointAt(0)&15))];
  return Promise.all(bs.map(b=>STROKE_REQ[b]||(STROKE_REQ[b]=fetch(`data/strokes/s${b}.json`).then(r=>r.ok?r.json():{}).then(d=>Object.assign(STROKES,d)).catch(()=>({})))));
}
async function openWriter(z){
  let d=document.getElementById('wd');if(d)d.remove();
  d=document.createElement('dialog');d.id='wd';d.className='card';d.style.color='var(--ink)';
  d.innerHTML=`<h3>Tập viết <span class="zh">${esc(z)}</span></h3><div class="row" id="wc"></div><div class="writer" id="wt" style="margin:12px auto"></div><p class="soft" id="wm" style="text-align:center">Đang tải dữ liệu nét…</p><div class="row" style="justify-content:center"><button type="button" id="wa">Xem thứ tự nét</button><button type="button" id="wq" class="primary">Tự viết</button><button type="button" id="wx">Đóng</button></div>`;
  document.body.appendChild(d);d.showModal?d.showModal():d.setAttribute('open','');
  await ensureStrokes(z);
  const chars=[...new Set(z)].filter(c=>STROKES&&STROKES[c]);
  $('#wc',d).innerHTML=chars.map(c=>`<button type="button" data-c="${c}" class="zh">${c}</button>`).join('');
  let wr;const msg=t=>$('#wm',d).textContent=t;
  const load=c=>{$('#wt',d).innerHTML='';const css=getComputedStyle(document.documentElement);
    wr=HanziWriter.create($('#wt',d),c,{width:216,height:216,padding:10,strokeColor:css.getPropertyValue('--ink').trim(),drawingColor:css.getPropertyValue('--red').trim(),outlineColor:css.getPropertyValue('--line').trim(),charDataLoader:x=>STROKES[x],drawingWidth:18});
    const rt=CHAR_RAD[c]?` · Bộ ${CHAR_RAD[c].hv} (${CHAR_RAD[c].mean})`:'';
    msg(`Chữ ${c}: ${STROKES[c].strokes.length} nét${rt}`);wr.animateCharacter()};
  if(chars.length&&window.HanziWriter)load(chars[0]);else msg('Chưa tải được dữ liệu nét. Thử tải lại trang.');
  d.onclick=e=>{const t=e.target;if(t.dataset.c)load(t.dataset.c);if(t.id==='wx')d.remove();if(t.id==='wa')wr?.animateCharacter();
    if(t.id==='wq'){msg('Viết từng nét vào ô. Sai 3 lần sẽ hiện gợi ý nét.');wr?.quiz({onComplete:s=>msg(`Hoàn thành! Số nét vẽ lệch: ${s.totalMistakes}`)})}};
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-write]');if(b)openWriter(b.dataset.write)});

/* ---- ngân hàng 36 câu cấu tạo chữ Hán & bộ thủ (HSK 1–3) ---- */
const RADICAL_BANK=[
  {lv:1,word:'写字',py:'xiězì',vi:'viết chữ',show:'写 [ 宀 + ？ ]',ans:'子',pool:['子','木','口','日','月','力'],note:'字 (tự - chữ) gồm bộ Miên (宀 - mái nhà) ở trên và chữ Tử (子) ở dưới.'},
  {lv:1,word:'明天',py:'míngtiān',vi:'ngày mai',show:'[ 日 + ？ ] 天',ans:'月',pool:['月','目','口','田','人','心'],note:'明 (minh - sáng) ghép từ chữ Nhật (日) và chữ Nguyệt (月).'},
  {lv:1,word:'你好',py:'nǐ hǎo',vi:'xin chào',show:'你 [ 女 + ？ ]',ans:'子',pool:['子','马','也','口','木','心'],note:'好 (hảo - tốt) ghép từ bộ Nữ (女) và chữ Tử (子).'},
  {lv:1,word:'妈妈',py:'māma',vi:'mẹ',show:'[ 女 + ？ ] 妈',ans:'马',pool:['马','子','也','巴','门','木'],note:'妈 (ma - mẹ) gồm bộ Nữ (女) chỉ nghĩa và chữ Mã (马) gợi âm.'},
  {lv:1,word:'爸爸',py:'bàba',vi:'bố',show:'[ 父 + ？ ] 爸',ans:'巴',pool:['巴','马','子','力','口','日'],note:'爸 (ba - bố) gồm bộ Phụ (父) ở trên và chữ Ba (巴) ở dưới.'},
  {lv:1,word:'男人',py:'nánrén',vi:'đàn ông',show:'[ 田 + ？ ] 人',ans:'力',pool:['力','心','口','木','子','日'],note:'男 (nam) gồm chữ Điền (田 - ruộng) ở trên và chữ Lực (力 - sức) ở dưới.'},
  {lv:1,word:'休息',py:'xiūxi',vi:'nghỉ ngơi',show:'[ 亻 + ？ ] 息',ans:'木',pool:['木','本','人','日','田','口'],note:'休 (hưu - nghỉ) vẽ hình người (亻) tựa vào gốc cây (木).'},
  {lv:1,word:'看见',py:'kànjiàn',vi:'nhìn thấy',show:'[ ？ + 目 ] 见',ans:'手',pool:['手','木','日','口','人','心'],note:'看 (khán - nhìn) gồm chữ Thủ (手 - tay che lên) trên chữ Mục (目 - mắt).'},
  {lv:1,word:'问题',py:'wèntí',vi:'câu hỏi',show:'[ 门 + ？ ] 题',ans:'口',pool:['口','日','人','心','月','木'],note:'问 (vấn - hỏi) gồm bộ Môn (门 - cửa) và chữ Khẩu (口 - miệng hỏi).'},
  {lv:1,word:'时间',py:'shíjiān',vi:'thời gian',show:'时 [ 门 + ？ ]',ans:'日',pool:['日','口','月','木','心','人'],note:'间 (gian - khoảng) gồm bộ Môn (门 - cửa) và chữ Nhật (日 - ánh nắng lọt qua).'},
  {lv:1,word:'听见',py:'tīngjiàn',vi:'nghe thấy',show:'[ 口 + ？ ] 见',ans:'斤',pool:['斤','门','舌','青','力','巴'],note:'听 (thính - nghe) gồm bộ Khẩu (口) bên trái và chữ Cân (斤) bên phải.'},
  {lv:1,word:'请坐',py:'qǐngzuò',vi:'mời ngồi',show:'[ 讠 + ？ ] 坐',ans:'青',pool:['青','舌','吾','反','先','化'],note:'请 (thỉnh - mời) gồm bộ Ngôn (讠 - lời nói) và chữ Thanh (青) gợi âm.'},
  {lv:2,word:'晴天',py:'qíngtiān',vi:'trời nắng',show:'[ ？ + 青 ] 天',ans:'日',pool:['日','讠','氵','目','口','月'],note:'晴 (tình - trời nắng quang) có bộ Nhật (日 - mặt trời) ghép với chữ Thanh (青).'},
  {lv:1,word:'说话',py:'shuōhuà',vi:'nói chuyện',show:'说 [ 讠 + ？ ]',ans:'舌',pool:['舌','青','口','古','木','先'],note:'话 (thoại - lời nói) gồm bộ Ngôn (讠) và chữ Thiệt (舌 - cái lưỡi).'},
  {lv:1,word:'米饭',py:'mǐfàn',vi:'cơm trắng',show:'米 [ 饣 + ？ ]',ans:'反',pool:['反','包','青','先','化','巴'],note:'饭 (phạn - cơm) gồm bộ Thực (饣 - đồ ăn) và chữ Phản (反) gợi âm.'},
  {lv:1,word:'想家',py:'xiǎngjiā',vi:'nhớ nhà',show:'[ 相 + ？ ] 家',ans:'心',pool:['心','日','月','力','口','木'],note:'想 (tưởng - nhớ, nghĩ) có bộ Tâm (心 - trái tim, tâm trí) ở dưới chữ Tương (相).'},
  {lv:2,word:'忘了',py:'wàngle',vi:'quên rồi',show:'[ 亡 + ？ ] 了',ans:'心',pool:['心','口','日','力','女','木'],note:'忘 (vong - quên) gồm chữ Vong (亡 - mất) ở trên và bộ Tâm (心) ở dưới.'},
  {lv:1,word:'您好',py:'nín hǎo',vi:'chào ngài',show:'[ 你 + ？ ] 好',ans:'心',pool:['心','力','口','人','子','日'],note:'您 (nẫm - ngài) đặt chữ Nhĩ (你) lên trên bộ Tâm (心) để tỏ lòng kính trọng.'},
  {lv:2,word:'红花',py:'hónghuā',vi:'hoa đỏ',show:'红 [ 艹 + ？ ]',ans:'化',pool:['化','约','采','先','巴','青'],note:'花 (hoa) gồm bộ Thảo đầu (艹 - cây cỏ) ở trên và chữ Hóa (化) gợi âm.'},
  {lv:2,word:'买药',py:'mǎiyào',vi:'mua thuốc',show:'买 [ 艹 + ？ ]',ans:'约',pool:['约','化','采','先','反','木'],note:'药 (dược - thuốc) có bộ Thảo đầu (艹 - thảo dược) ở trên và chữ Ước (约) ở dưới.'},
  {lv:2,word:'洗手',py:'xǐshǒu',vi:'rửa tay',show:'[ 氵 + ？ ] 手',ans:'先',pool:['先','青','舌','反','化','也'],note:'洗 (tẩy - rửa) gồm bộ Chấm thủy (氵 - nước) bên trái và chữ Tiên (先) bên phải.'},
  {lv:1,word:'他们',py:'tāmen',vi:'họ',show:'他 [ 亻 + ？ ]',ans:'门',pool:['门','也','木','口','心','子'],note:'们 (môn - số nhiều cho người) gồm bộ Nhân đứng (亻) và chữ Môn (门).'},
  {lv:3,word:'饿了',py:'è le',vi:'đói bụng rồi',show:'[ ？ + 我 ] 了',ans:'饣',pool:['饣','氵','讠','扌','忄','钅'],note:'饿 (ngạ - đói) gồm bộ Thực (饣 - đồ ăn) chỉ nghĩa và chữ Ngã (我) gợi âm.'},
  {lv:3,word:'河边',py:'hébiān',vi:'bờ sông',show:'[ ？ + 可 ] 边',ans:'氵',pool:['氵','讠','亻','扌','口','土'],note:'河 (hà - con sông) gồm bộ Thủy (氵 - nước) ghép với chữ Khả (可).'},
  {lv:3,word:'讲课',py:'jiǎngkè',vi:'giảng bài',show:'[ ？ + 井 ] 课',ans:'讠',pool:['讠','氵','扌','亻','钅','饣'],note:'讲 (giảng - giảng giải) có bộ Ngôn (讠 - lời nói) ghép với chữ Tỉnh (井).'},
  {lv:3,word:'担心',py:'dānxīn',vi:'lo lắng',show:'[ ？ + 旦 ] 心',ans:'扌',pool:['扌','氵','讠','亻','木','日'],note:'担 (đam - gánh vác, lo) gồm bộ Thủ (扌 - bàn tay) và chữ Đán (旦).'},
  {lv:3,word:'刮风',py:'guāfēng',vi:'gió thổi',show:'[ 舌 + ？ ] 风',ans:'刂',pool:['刂','力','口','月','斤','攵'],note:'刮 (quát - cạo, gió thổi quét) gồm chữ Thiệt (舌) và bộ Đao đứng (刂).'},
  {lv:3,word:'骑车',py:'qíchē',vi:'đạp xe, cưỡi',show:'[ ？ + 奇 ] 车',ans:'马',pool:['马','车','⻊','亻','扌','女'],note:'骑 (kỵ - cưỡi ngựa, đi xe hai bánh) có bộ Mã (马 - con ngựa) bên trái.'},
  {lv:3,word:'草地',py:'cǎodì',vi:'bãi cỏ',show:'草 [ ？ + 也 ]',ans:'土',pool:['土','亻','氵','女','口','木'],note:'地 (địa - mặt đất) có bộ Thổ (土 - đất) bên trái; chú ý phân biệt với 他 (亻) và 她 (女).'},
  {lv:3,word:'结婚',py:'jiéhūn',vi:'kết hôn',show:'结 [ ？ + 昏 ]',ans:'女',pool:['女','亻','心','口','氵','纟'],note:'婚 (hôn - hôn nhân) gồm bộ Nữ (女) bên trái và chữ Hôn (昏) gợi âm.'},
  {lv:3,word:'干净',py:'gānjìng',vi:'sạch sẽ',show:'干 [ 氵 + ？ ]',ans:'争',pool:['争','青','先','可','平','生'],note:'净 (tịnh - sạch) có bộ Băng/Thủy bên trái và chữ Tranh (争) bên phải.'},
  {lv:3,word:'衬衫',py:'chènshān',vi:'áo sơ mi',show:'衬 [ ？ + 彡 ]',ans:'衤',pool:['衤','氵','讠','扌','纟','亻'],note:'衫 (sam - áo) có bộ Y (衤 - quần áo, 2 chấm ở vai) bên trái.'},
  {lv:3,word:'花园',py:'huāyuán',vi:'vườn hoa',show:'花 [ 囗 + ？ ]',ans:'元',pool:['元','云','玉','木','人','古'],note:'园 (viên - khu vườn) gồm khung tường vây quanh bộ Vi (囗) và chữ Nguyên (元) bên trong.'},
  {lv:3,word:'银行',py:'yínháng',vi:'ngân hàng',show:'[ ？ + 艮 ] 行',ans:'钅',pool:['钅','氵','讠','扌','饣','亻'],note:'银 (ngân - bạc, tiền bạc) mang bộ Kim (钅 - kim loại) bên trái.'},
  {lv:3,word:'害怕',py:'hàipà',vi:'sợ hãi',show:'害 [ ？ + 白 ]',ans:'忄',pool:['忄','亻','氵','扌','口','木'],note:'怕 (phạ - sợ) gồm bộ Tâm đứng (忄 - cảm xúc) ghép với chữ Bạch (白).'},
  {lv:3,word:'筷子',py:'kuàizi',vi:'đôi đũa',show:'[ ？ + 快 ] 子',ans:'⺮',pool:['⺮','艹','宀','氵','木','钅'],note:'筷 (khoái - đũa) có bộ Trúc (⺮ - tre trúc) trên đầu và chữ Khoái (快) gợi âm.'}
];

/* ---- bộ câu hỏi dùng chung (hỗ trợ cả gõ chữ + khay chọn chữ Hán nhanh) ---- */
function runQuiz(box,qs,onEnd,{feedback=true,onProgress=null}={}){
  let i=0,score=[];
  const next=()=>{
    if(onProgress)onProgress(i,qs.length);
    if(i>=qs.length){onEnd(score);return}
    const q=qs[i];
    box.innerHTML=`<div class="card"><p class="soft">Câu ${i+1}/${qs.length}${q.tag?` · <span class="lv-pill">${esc(q.tag)}</span>`:''}</p><h3>${esc(q.ask)}</h3>${q.hint?`<p class="py" style="margin-bottom:6px">${esc(q.hint)}</p>`:''}${q.audio?`<p class="row"><button type="button" class="primary" data-say="${esc(q.audio)}">Phát âm thanh</button><button type="button" data-say="${esc(q.audio)}" data-rate="0.55">Nghe chậm</button></p>`:''}${q.show?`<div class="${q.small?'zh':'big'}" lang="zh">${esc(q.show)}</div>`:''}<div class="a"></div><p class="fb" aria-live="polite"></p></div>`;
    const a=$('.a',box),fb=$('.fb',box);
    const finish=ok=>{score.push({ok,q});if(q.id!==undefined&&S.cards[q.id])grade(q.id,ok);else recordStudy(1);
      if(!feedback){i++;next();return}
      fb.innerHTML=`<b style="color:var(--${ok?'jade':'red'})">${ok?'Đúng.':'Chưa đúng.'}</b> ${ok?'':'Đáp án: <span class="zh" style="font-size:18px">'+esc(q.ans)+'</span>'} ${q.note?'<br><span class="soft">'+esc(q.note)+'</span>':''} <div style="margin-top:10px"><button type="button" class="primary nx">Câu tiếp theo</button></div>`;
      $('.nx',fb).onclick=()=>{i++;next()};$('.nx',fb).focus()};
    if(q.type==='input'){
      const picksHtml=q.picks?.length?`<div class="soft" style="margin-top:8px">Gõ bằng bộ gõ Pinyin hoặc bấm chọn chữ Hán bên dưới:</div><div class="char-picks">${q.picks.map(c=>`<button type="button" data-pick="${esc(c)}">${esc(c)}</button>`).join('')}</div>`:'';
      a.innerHTML=`<form class="row" style="margin:14px 0 6px"><input id="ans" autocomplete="off" lang="zh" placeholder="${esc(q.placeholder||'Nhập chữ Hán…')}" aria-label="Câu trả lời"><button class="primary">Trả lời</button></form>${picksHtml}`;
      const inp=$('#ans',a);inp.focus();
      const submitVal=v=>{v=v.trim();if(!v||a.dataset.x)return;a.dataset.x=1;inp.value=v;inp.disabled=true;$$('button',a).forEach(b=>b.disabled=true);finish(v===q.ans)};
      $('form',a).onsubmit=e=>{e.preventDefault();submitVal(inp.value)};
      $$('[data-pick]',a).forEach(b=>b.onclick=()=>{inp.value=b.dataset.pick;inp.focus()});
    }else if(q.type==='order'){
      const toks=shuf(q.tokens.map((t,k)=>({t,k})));let chosen=[];
      const draw=()=>{a.innerHTML=`<p class="zh" style="min-height:42px;border-bottom:2px solid var(--line);margin:12px 0;padding:4px 0">${chosen.map(c=>esc(c.t)).join(' ')}</p><div class="row tokens">${toks.filter(t=>!chosen.includes(t)).map(t=>`<button type="button" data-k="${t.k}">${esc(t.t)}</button>`).join('')}</div><p class="row" style="margin-top:12px"><button type="button" class="un">Bỏ từ cuối</button><button type="button" class="primary ck">Kiểm tra</button></p>`;
        $$('[data-k]',a).forEach(b=>b.onclick=()=>{chosen.push(toks.find(t=>t.k==b.dataset.k));draw()});
        $('.un',a).onclick=()=>{chosen.pop();draw()};
        $('.ck',a).onclick=()=>{if(chosen.length<toks.length)return;const ok=chosen.map(c=>c.t).join('')===q.tokens.join('');$$('button',a).forEach(b=>b.disabled=true);finish(ok)}};
      draw();
    }else{
      a.innerHTML=`<div class="opt">${q.opts.map((o,k)=>`<button type="button" data-o="${k}">${esc(o)}</button>`).join('')}</div>`;
      $$('[data-o]',a).forEach(b=>b.onclick=()=>{const ok=q.opts[b.dataset.o]===q.ans;$$('[data-o]',a).forEach(x=>{x.disabled=true;if(feedback&&q.opts[x.dataset.o]===q.ans)x.classList.add('ok')});if(feedback&&!ok)b.classList.add('no');finish(ok)});
    }
    if(q.audio)say(q.audio);
  };
  next();
  return()=>score;
}

const opts=(ans,pool,cnt=3)=>shuf([ans,...pick([...new Set(pool)].filter(x=>x!==ans),cnt)]);
const punct=/^[，。！？、：；]$/;
const lines=ls=>ls.flatMap(l=>l.dialog.map((d,k)=>({z:text(d[1]),v:d[2],seg:d[1],next:l.dialog[k+1]?text(l.dialog[k+1][1]):null,nextV:l.dialog[k+1]?l.dialog[k+1][2]:null,l})));
const gramLines=ls=>ls.flatMap(l=>l.grammar.flatMap(g=>g.x.map(([seg,v])=>({z:text(seg),v,seg,next:null,l}))));
const orderable=ls=>[...lines(ls),...gramLines(ls)].map(x=>({...x,t:x.seg.map(s=>s[0]).filter(t=>!punct.test(t))})).filter(x=>x.t.length>=3&&x.t.length<=9);

const Q={
  listen:(w,pool=W)=>({tag:'Nghe từ',ask:'Nghe và chọn nghĩa đúng',audio:w.z,ans:w.v,opts:opts(w.v,pool.map(x=>x.v)),note:`${w.z} (${w.p}) — Hán Việt: ${w.h}`,id:w.id}),
  mean:(w,pool=W)=>({tag:'Đọc chữ',ask:'Từ chữ Hán này nghĩa là gì?',show:w.z,ans:w.v,opts:opts(w.v,pool.map(x=>x.v)),note:`${w.z} (${w.p} · Hán Việt: ${w.h})`,id:w.id}),
  zh:(w,pool=W)=>({tag:'Nhận diện chữ',ask:`Chữ nào có nghĩa là “${w.v}”?`,ans:w.z,opts:opts(w.z,pool.filter(x=>x.z.length===w.z.length).map(x=>x.z).concat(W.filter(x=>x.z.length===w.z.length).map(x=>x.z))),note:`${w.z} (${w.p})`,id:w.id}),
  py:(w,pool=W)=>({tag:'Pinyin',ask:'Chọn Pinyin đúng cho từ sau',show:w.z,ans:w.p,opts:opts(w.p,toneVariants(w.p).concat(pool.map(x=>x.p))),note:`${w.v} (Hán Việt: ${w.h})`,id:w.id}),
  order:x=>({tag:'Viết · Ghép câu',ask:'Sắp xếp các từ thành câu hoàn chỉnh: '+x.v,type:'order',tokens:x.t,ans:x.t.join(''),note:`Câu chuẩn: ${x.z}`}),
  radical:r=>({tag:'Viết · Cấu tạo chữ',ask:`Chọn bộ phận/bộ thủ còn thiếu để ghép thành từ “${r.vi}”`,hint:`Pinyin: ${r.py}`,show:r.show,small:true,ans:r.ans,opts:shuf(r.pool),note:`${r.word} (${r.py}): ${r.note}`})
};
function toneVariants(p){const sets=['āáǎà','ēéěè','īíǐì','ōóǒò','ūúǔù'];const out=[];for(const s of sets)for(const c of s){const i=p.indexOf(c);if(i>=0){for(const d of s)if(d!==c)out.push(p.slice(0,i)+d+p.slice(i+1));return out}}return out}

/* Tạo câu hỏi Phần Viết điền chữ Hán theo Pinyin (hỗ trợ cả chế độ có Pinyin cả câu của HSK 2 & không Pinyin cả câu của HSK 3) */
function makeWriteBlankQuestions(n,{lessonsPool=L,wordsPool=W,noFullPy=false,withPicks=false}={}){
  const homophones=new Set(['他','她','它','的','得','地']);
  const singleCharPool=[...new Set(wordsPool.filter(w=>w.z.length===1&&/[\u4e00-\u9fff]/.test(w.z)).map(w=>w.z))];
  const cands=[];
  const srcLines=shuf([...lines(lessonsPool),...gramLines(lessonsPool)]);
  for(const ln of srcLines){
    const singleToks=ln.seg.filter(([t,p])=>t.length===1&&/[\u4e00-\u9fff]/.test(t)&&p&&!homophones.has(t)&&wordsPool.some(w=>w.z===t));
    if(!singleToks.length)continue;
    const [target,tpy]=pick(singleToks,1)[0];
    let replaced=false;
    const masked=ln.seg.map(([t])=>{if(!replaced&&t===target){replaced=true;return`（ ${tpy} ）`}return t}).join('');
    const fullPy=ln.seg.map(([t,p])=>p||t).join(' ');
    cands.push({
      tag:'Viết · Điền chữ Hán',
      ask:`Viết đúng 1 chữ Hán cho âm Pinyin “${tpy}” trong ngoặc`,
      hint:noFullPy?`Nghĩa gợi ý: ${ln.v}`:`Pinyin cả câu: ${fullPy} — Nghĩa: ${ln.v}`,
      show:masked,
      small:true,
      type:'input',
      picks:withPicks?opts(target,singleCharPool.length>=8?singleCharPool:W.filter(w=>w.z.length===1).map(w=>w.z),7):null,
      placeholder:`Gõ chữ Hán cho âm “${tpy}”…`,
      ans:target,
      note:`Câu đầy đủ: ${ln.z} (${ln.v})`
    });
    if(cands.length>=n)break;
  }
  return cands;
}

/* Tạo câu hỏi Đọc hiểu điền từ vào chỗ trống không Pinyin */
function makeReadBlankQuestions(n,lessonsPool,wordsPool){
  const out=[];
  for(const x of shuf(lines(lessonsPool))){
    const c=x.seg.map(s=>s[0]).filter(t=>!punct.test(t)&&wordsPool.some(w=>w.z===t&&w.z.length>=1));
    const multi=c.filter(t=>t.length>1);
    const poolC=multi.length?multi:c;
    if(!poolC.length)continue;
    const t=pick(poolC,1)[0];
    const distractPool=wordsPool.filter(w=>w.z.length===t.length).map(w=>w.z);
    const fallbackPool=W.filter(w=>w.z.length===t.length).map(w=>w.z);
    out.push({
      tag:'Đọc hiểu · Điền từ',
      ask:'Chọn từ thích hợp điền vào chỗ trống trong câu',
      show:x.z.replace(t,'（ ＿＿ ）'),
      small:true,
      ans:t,
      opts:opts(t,distractPool.length>=4?distractPool:distractPool.concat(fallbackPool)),
      note:`${x.z} — ${x.v}`
    });
    if(out.length>=n)break;
  }
  return out;
}

/* ---- 10 cột mốc Mini-test sau mỗi ~5 bài ---- */
const MILESTONES=[
  {id:1,from:0,to:4,lv:1,title:'Mini-test Cột mốc 1 (Bài 1–5)',desc:'Kiểm tra chào hỏi, tên tuổi, số đếm, gia đình và trường học.'},
  {id:2,from:5,to:9,lv:1,title:'Mini-test Cột mốc 2 (Bài 6–10)',desc:'Kiểm tra ngày tháng, giờ giấc, ăn uống, mua sắm và nơi chốn.'},
  {id:3,from:10,to:14,lv:1,title:'Mini-test Cột mốc 3 (Bài 11–15)',desc:'Kiểm tra phương tiện, thời tiết, gọi điện, sức khỏe và sở thích.'},
  {id:4,from:15,to:19,lv:2,title:'Mini-test Cột mốc 4 (Bài 16–20)',desc:'Tổng kết cuối HSK 1 và bước sang gia đình, thể thao, hỏi đường HSK 2.'},
  {id:5,from:20,to:24,lv:2,title:'Mini-test Cột mốc 5 (Bài 21–25)',desc:'Kiểm tra bổ ngữ xu hướng, du lịch, màu sắc trang phục và trường lớp.'},
  {id:6,from:25,to:28,lv:2,title:'Mini-test Cột mốc 6 · Tổng kết HSK 2 (Bài 26–29)',desc:'Đánh giá toàn diện chặng HSK 2 trước khi bước vào giai đoạn tắt Pinyin của HSK 3.'},
  {id:7,from:29,to:33,lv:3,title:'Mini-test Cột mốc 7 (Bài 30–34)',desc:'Kiểm tra HSK 3: thăm nhà, câu chữ 把, gọi đồ ăn, thanh toán thẻ và bốn mùa.'},
  {id:8,from:34,to:38,lv:3,title:'Mini-test Cột mốc 8 (Bài 35–39)',desc:'Kiểm tra HSK 3: phương hướng, tàu cao tốc, ôn thi, du học và công sở.'},
  {id:9,from:39,to:43,lv:3,title:'Mini-test Cột mốc 9 (Bài 40–44)',desc:'Kiểm tra HSK 3: thiết bị số, chăm sóc sức khỏe, hội thao, âm nhạc và dã ngoại.'},
  {id:10,from:44,to:48,lv:3,title:'Mini-test Cột mốc 10 · Tổng kết HSK 3 (Bài 45–49)',desc:'Tổng duyệt 1.000 từ: cảm xúc, câu bị động 被, so sánh, giả thiết và liên từ nâng cao.'}
];

/* ---- các trang ---- */
function stopExamTimer(){if(examTimer){clearInterval(examTimer);examTimer=null}}
const nextLesson=()=>L.findIndex((l,i)=>!S.done[i]);

function home(){
  const n=nextLesson(),done=Object.keys(S.done).length,learned=Object.keys(S.cards).length,due=totalDueCount();
  const msDone=Object.keys(S.milestones).length, aiSaved=(S.aiCards||[]).length;
  const hb=calcHabitStats(), goalPct=Math.min(100,Math.round(hb.todayPts/hb.goal*100));
  app.innerHTML=`<div class="hero-head"><picture class="hero-logo"><source srcset="logo.png" media="(prefers-reduced-motion: reduce)"><img src="logo.gif" alt="Biểu trưng Từ số 0 đến HSK 3" width="84" height="116" decoding="async"></picture><div class="hero-copy"><h1>${done?'Học tiếp hành trình HSK 3':'Từ con số 0 đến HSK 3'}</h1>
  <p style="margin:0">Khóa tự học tiếng Trung chuẩn <b>HSK 3.0 mới</b> bằng tiếng Việt: Pinyin & 30 bộ thủ cốt lõi, <b>${L.length} bài học 5 bước</b> (Flashcard → Ngữ pháp → Nghe → Đọc & Phát âm → Viết), đủ <b>${W.length.toLocaleString('vi-VN')} từ vựng</b> kèm âm Hán Việt, Gia sư <b>Cô giáo AI</b> và thi thử HSK 2 & HSK 3.</p></div></div>
  <div class="habit-card">
    <div class="row" style="justify-content:space-between">
      <div>
        <b style="font-size:17px">🔥 Chuỗi học liên tiếp: ${hb.streak} ngày</b>
        <span class="soft" style="margin-left:8px">Kỷ lục: <b>${hb.best} ngày</b></span>
      </div>
      <div class="row" style="gap:6px">
        <span class="badge" style="${hb.metToday?'':'background:var(--amber-soft);color:var(--amber)'}">${hb.metToday?'✓ Đã đạt mục tiêu hôm nay':`Hôm nay: ${hb.todayPts}/${hb.goal} điểm`}</span>
        <select id="home-goal" aria-label="Đặt mục tiêu học mỗi ngày" style="padding:4px 8px;font-size:13px">
          <option value="10" ${hb.goal===10?'selected':''}>Mục tiêu: 10 điểm/ngày (~10p)</option>
          <option value="15" ${hb.goal===15?'selected':''}>Mục tiêu: 15 điểm/ngày (~15p)</option>
          <option value="30" ${hb.goal===30?'selected':''}>Mục tiêu: 30 điểm/ngày (~30p)</option>
        </select>
      </div>
    </div>
    <div class="bar" style="margin:10px 0 4px"><i class="goal-fill ${hb.metToday?'done-goal':''}" style="width:${goalPct}%"></i></div>
    <div class="week-strip" aria-label="Hoạt động 7 ngày gần nhất">
      ${hb.week.map(d=>`<div class="day-pill ${d.met?'met':''} ${d.isToday?'today':''}" title="${d.key}: ${d.pts}/${hb.goal} điểm"><span>${d.label}</span><span class="day-dot">${d.met?'✓':d.dayNum}</span><span>${d.pts}đ</span></div>`).join('')}
    </div>
  </div>
  <div class="card"><div class="row" style="justify-content:space-between"><b>${done}/${L.length} bài hoàn thành · ${msDone}/${MILESTONES.length} cột mốc · ${learned}/${W.length} từ${aiSaved?` + ${aiSaved} câu AI`:''} đang ôn</b><span class="badge">${due} thẻ đến hạn hôm nay</span></div><div class="bar" style="margin:10px 0 16px"><i style="width:${done/L.length*100}%"></i></div>
  <div class="row">${!done?'<a class="btn primary" href="#phat-am">1. Nhập môn Pinyin & 30 Bộ thủ</a>':''}<a class="btn ${done?'primary':''}" href="#bai-${(n<0?0:n)+1}">${n<0?'Xem lại Bài 1':`Vào Bài ${n+1} (HSK ${L[n].level}): ${esc(L[n].title)}`}</a>${due?`<a class="btn jade-btn" href="#on-tap">Ôn ngay ${due} thẻ</a>`:''}<a class="btn" href="#thi-thu">Thi thử HSK 2 & 3</a></div></div>
  <h2>Luồng 5 bước chuẩn sư phạm trong mỗi bài học</h2>
  <div class="grid">
    <div class="card"><h3>1 · Flashcard Từ mới</h3><p class="soft">Thẻ lật 3 lớp có gợi ý <b>bộ thủ cấu tạo</b>, âm Hán Việt, câu ví dụ và nút <b>Hỏi AI</b> mở rộng ngay.</p></div>
    <div class="card"><h3>2 · Ngữ pháp trọng tâm</h3><p class="soft">Nắm nhanh 2–3 khung câu cốt lõi, bấm <b>Hỏi Cô giáo AI</b> để xem thêm ví dụ và lỗi hay mắc.</p></div>
    <div class="card"><h3>3 · Luyện Nghe</h3><p class="soft">Nghe từ, câu và phản xạ hội thoại không nhìn chữ để rèn tai phân biệt thanh điệu.</p></div>
    <div class="card"><h3>4 · Đọc hiểu & Phát âm</h3><p class="soft">Đọc hội thoại (tự động <b>ẩn Pinyin ở HSK 3</b>), trả lời câu hỏi đọc hiểu và chấm phát âm micro.</p></div>
    <div class="card"><h3>5 · Đặt câu AI & Luyện Viết</h3><p class="soft">Tập viết nét ô Điền tự cách, <b>tự đặt câu nhờ Cô giáo AI chấm sửa</b>, ghép bộ thủ và điền chữ Hán.</p></div>
    <div class="card"><h3>Đóng vai AI & Cột mốc</h3><p class="soft">10 bài Mini-test khóa chặng + đóng vai hội thoại có <b>chấm điểm phản xạ</b> và lưu sổ tay câu sai.</p></div>
  </div>
  <h2>Đồng bộ tiến độ & Cài ứng dụng lên điện thoại</h2>
  <div class="card">
    <p class="soft" style="margin-bottom:12px">Gói sao lưu lưu trọn tiến độ 49 bài, hộp thẻ Leitner, chuỗi ngày học Streak, sổ tay câu sai và lịch sử trò chuyện Cô giáo AI để chuyển giữa máy tính và điện thoại trong vài giây.</p>
    <div class="row">
      <button type="button" class="primary" id="home-dl-bk">Tải tệp sao lưu (.json)</button>
      <button type="button" id="home-up-bk">Nhập tệp sao lưu từ máy khác</button>
      <button type="button" id="home-open-sync">Mã đồng bộ & Chia sẻ nhanh</button>
      <button type="button" id="home-open-pwa">Cài thành App điện thoại</button>
    </div>
    <input id="home-bk-file" type="file" accept=".json,application/json" hidden>
    <p id="home-bk-msg" class="soft" style="margin:8px 0 0" aria-live="polite"></p>
  </div>`;
  $('#home-goal').onchange=e=>{S.habit.goal=+e.target.value||15;save();home()};
  $('#home-dl-bk').onclick=()=>{downloadBackupFile();$('#home-bk-msg').textContent='Đã tải tệp sao lưu đầy đủ về máy.'};
  $('#home-up-bk').onclick=()=>$('#home-bk-file').click();
  $('#home-bk-file').onchange=e=>{
    const f=e.target.files?.[0];if(!f)return;
    importBackupFile(f,true,msg=>{$('#home-bk-msg').textContent=msg;home()});
  };
  $('#home-open-sync').onclick=()=>openSyncDialog();
  $('#home-open-pwa').onclick=()=>triggerPwaInstall();
}

function roadmap(filterLv=0){
  const n1=L.filter(l=>l.level===1).length, n2=L.filter(l=>l.level===2).length, n3=L.filter(l=>l.level===3).length;
  const msAfter={};MILESTONES.forEach(m=>{msAfter[m.to]=m});
  const renderStage=lv=>{
    const items=[];
    L.forEach((l,i)=>{
      if(l.level!==lv)return;
      const stCount=Object.keys(S.steps[i]||{}).length;
      items.push(`<a class="card" href="#bai-${i+1}" style="text-decoration:none;color:var(--ink)"><div class="row" style="justify-content:space-between;margin-bottom:4px"><span class="soft">Bài ${i+1} · ${l.words.length} từ</span>${S.done[i]?`<span class="done">✓ ${S.done[i]}%</span>`:stCount?`<span class="soft">${stCount}/5 bước</span>`:lvBadge(lv)}</div><h3>${esc(l.title)}</h3><p class="soft" style="margin:0">${esc(l.goal)}</p></a>`);
      const m=msAfter[i];
      if(m){
        const sc=S.milestones[m.id];
        items.push(`<a class="milestone-card ${sc?'passed':''}" href="#mini-test-${m.id}"><div><span class="lv-pill lv${m.lv}">Cột mốc ${m.id}/10</span><div class="milestone-title">${esc(m.title)}</div><div class="soft">${esc(m.desc)}</div></div><div><span class="btn ${sc?'jade-btn':'primary'}">${sc?`✓ Đã đạt ${sc}% · Làm lại`:'Làm Mini-test (15 câu) →'}</span></div></a>`);
      }
    });
    return `<div class="grid">${items.join('')}</div>`;
  };
  app.innerHTML=`<h1>Lộ trình 36 tuần từ số 0 đến HSK 3</h1><p>Thiết kế bài bản cho người tự học 45–60 phút/ngày, đi trọn <b>1.000 từ chuẩn HSK 3.0</b> và làm quen dần với việc đọc chữ Hán không cần Pinyin.</p>
  <div class="scroll card"><table>
    <tr><th>Giai đoạn</th><th>Thời lượng</th><th>Nội dung trọng tâm</th><th>Mục tiêu đầu ra</th></tr>
    <tr><td><b>0 · Nhập môn</b></td><td>Tuần 1–2</td><td>Bảng Pinyin, 4 thanh điệu, 3 quy tắc biến điệu, bút thuận & <b>30 bộ thủ cốt lõi</b></td><td>Phát âm chuẩn, nhìn chữ Hán tách được bộ thủ gợi nghĩa</td></tr>
    <tr><td><b>1 · HSK 1</b></td><td>Tuần 3–13</td><td>Bài 1–${n1} (<b>300 từ</b>) · Ưu tiên Flashcard + Nghe + Phát âm (có Pinyin)</td><td>Giao tiếp chào hỏi, gia đình, ngày giờ, mua sắm, đi lại cơ bản</td></tr>
    <tr><td><b>2 · HSK 2</b></td><td>Tuần 14–21</td><td>Bài ${n1+1}–${n1+n2} (<b>+200 từ = 500 từ</b>) · Tập tắt Pinyin lượt đọc 2 + ghép bộ thủ</td><td>Hỏi đường, bổ ngữ xu hướng, so sánh, nối câu nhân quả, đạt HSK 2</td></tr>
    <tr><td><b>3 · HSK 3</b></td><td>Tuần 22–36</td><td>Bài ${n1+n2+1}–${L.length} (<b>+500 từ = 1.000 từ</b>) · Đọc hiểu <b>không Pinyin</b> + Viết ghép câu</td><td>Đọc hiểu văn bản thuần chữ Hán, làm chủ câu chữ 把/被, đạt HSK 3 (≥ 180/300)</td></tr>
  </table></div>
  <div class="row" style="margin-top:20px;justify-content:space-between">
    <div class="seg-tabs" role="tablist" aria-label="Lọc chặng học">
      <button type="button" data-flv="0" class="${!filterLv?'on':''}">Tất cả (${L.length} bài)</button>
      <button type="button" data-flv="1" class="${filterLv===1?'on':''}">HSK 1 (${n1} bài)</button>
      <button type="button" data-flv="2" class="${filterLv===2?'on':''}">HSK 2 (${n2} bài)</button>
      <button type="button" data-flv="3" class="${filterLv===3?'on':''}">HSK 3 (${n3} bài)</button>
    </div>
    <a class="btn" href="#phat-am">Giai đoạn 0: Pinyin & 30 Bộ thủ →</a>
  </div>
  ${(!filterLv||filterLv===1)?`<h2>Chặng 1 · HSK 1 (${n1} bài · 300 từ · Hiển thị Pinyin)</h2>${renderStage(1)}`:''}
  ${(!filterLv||filterLv===2)?`<h2>Chặng 2 · HSK 2 (${n2} bài · +200 từ · Tập giảm dần Pinyin)</h2>${renderStage(2)}`:''}
  ${(!filterLv||filterLv===3)?`<h2>Chặng 3 · HSK 3 (${n3} bài · +500 từ · Mặc định ẩn Pinyin chuẩn thi)</h2>${renderStage(3)}`:''}`;
  $$('[data-flv]').forEach(b=>b.onclick=()=>roadmap(+b.dataset.flv));
}

function findWordExample(l,w){
  for(const d of l.dialog){const z=text(d[1]);if(z.includes(w.z))return{z,v:d[2]}}
  for(const g of l.grammar)for(const [seg,v] of g.x){const z=text(seg);if(z.includes(w.z))return{z,v}}
  return null;
}
function markStep(i,step){
  S.steps[i]=S.steps[i]||{};
  if(!S.steps[i][step]){S.steps[i][step]=1;recordStudy(3)}
}

function lesson(i,step=0){
  clearFcKey();
  const l=L[i];if(!l){location.hash='lo-trinh';return}
  const names=['Flashcard Từ mới','Ngữ pháp','Luyện Nghe','Đọc & Phát âm','Luyện Viết'];
  const ws=W.filter(w=>w.lesson===i);
  const stMap=S.steps[i]||{};
  const ms=MILESTONES.find(m=>m.to===i);
  app.innerHTML=`<div class="row" style="justify-content:space-between"><span class="soft">Bài ${i+1}/${L.length} · ${lvBadge(l.level)} ${S.done[i]?`· <span class="done">✓ Đã hoàn thành (${S.done[i]}%)</span>`:''}</span><a class="soft" href="#lo-trinh">← Về lộ trình</a></div>
  <h1 style="margin-top:6px">${esc(l.title)}</h1><p>${esc(l.goal)}</p>
  <div class="steps" role="tablist" aria-label="5 bước bài học">${names.map((n,k)=>`<button type="button" role="tab" aria-selected="${k===step}" data-s="${k}" class="${k===step?'on':''}"><span>${k+1}. ${n}</span>${stMap[k]?'<span class="st-ok" aria-label="Đã học">✓</span>':''}</button>`).join('')}</div>
  <div id="body"></div>
  <div class="row" style="margin-top:24px;justify-content:space-between">
    <div class="row">${i?`<a class="btn" href="#bai-${i}">← Bài ${i}</a>`:''}${step>0?`<button type="button" id="prev-step">← Bước ${step}</button>`:''}</div>
    <div class="row">${step<4?`<button type="button" class="primary" id="go">Sang bước ${step+2}: ${names[step+1]} →</button>`:''}${ms?`<a class="btn jade-btn" href="#mini-test-${ms.id}">Làm ${esc(ms.title)} →</a>`:''}${i<L.length-1?`<a class="btn" href="#bai-${i+2}">Bài ${i+2} →</a>`:''}</div>
  </div>`;
  $$('[data-s]').forEach(b=>b.onclick=()=>lesson(i,+b.dataset.s));
  $('#prev-step')&&($('#prev-step').onclick=()=>{lesson(i,step-1);scrollTo(0,0)});
  $('#go')&&($('#go').onclick=()=>{markStep(i,step);lesson(i,step+1);scrollTo(0,0)});
  const b=$('#body');

  /* BƯỚC 1: FLASHCARD TỪ MỚI (Thẻ lật 3 lớp + Bảng danh sách) */
  if(step===0){
    let mode='fc', deck=[...ws], idx=0, flipped=false, frontPy=l.level===1;
    const renderVocabStep=()=>{
      clearFcKey();
      const allIn=ws.every(w=>S.cards[w.id]);
      const headBar=`<div class="row" style="justify-content:space-between;margin-bottom:12px">
        <div class="seg-tabs"><button type="button" id="m-fc" class="${mode==='fc'?'on':''}">Thẻ lật Flashcard (${ws.length})</button><button type="button" id="m-list" class="${mode==='list'?'on':''}">Bảng danh sách</button></div>
        <div class="row">
          ${mode==='fc'?`<button type="button" id="fc-py-btn" class="say">Pinyin mặt trước: <b>${frontPy?'Bật':'Ẩn'}</b></button>`:`<button type="button" id="list-py-btn" class="say">${frontPy?'Ẩn Pinyin':'Hiện Pinyin'}</button>`}
          <button type="button" id="add-all" class="say ${allIn?'':'primary'}" ${allIn?'disabled':''}>${allIn?'✓ Đã có trong hộp Leitner':`+ Đưa ${ws.length} từ vào hộp ôn`}</button>
        </div>
      </div>`;
      if(mode==='list'){
        b.innerHTML=headBar+`<p class="soft">Bấm “Nghe” để nghe mẫu, “Đọc” để chấm phát âm qua micro, và “Viết” để luyện thứ tự nét chữ Hán.</p><div id="wgrid" class="grid ${frontPy?'':'no-py'}">${ws.map(w=>wordCard(w)).join('')}</div>`;
      }else if(idx>=deck.length){
        markStep(i,0);addCards(ws);
        b.innerHTML=headBar+`<div class="fc-wrap"><h3>🎉 Bạn đã lật thuộc hết ${ws.length} từ mới của bài!</h3><p class="soft">Toàn bộ ${ws.length} từ đã được đưa vào hộp thẻ Leitner để nhắc ôn tự động.</p><div class="row" style="justify-content:center;margin-top:14px"><button type="button" id="fc-reset">Lật lại từ đầu</button><button type="button" id="fc-next-step" class="primary">Sang Bước 2: Ngữ pháp →</button></div></div>`;
        $('#fc-reset').onclick=()=>{deck=[...ws];idx=0;flipped=false;renderVocabStep()};
        $('#fc-next-step').onclick=()=>{lesson(i,1);scrollTo(0,0)};
      }else{
        const w=deck[idx], rt=wordRadicalTip(w.z), sh=wordSandhiHint(w), ex=findWordExample(l,w);
        b.innerHTML=headBar+`${l.level>=2&&!frontPy?'<div class="notice-box">Mẹo nhớ mặt chữ HSK 2–3: Mặt trước đang ẩn Pinyin để não tập nhận diện chữ Hán và bộ thủ trước khi lật thẻ.</div>':''}
        <div class="fc-wrap">
          <div class="fc-meta"><span>Thẻ <b>${idx+1}/${deck.length}</b></span><span>${lvBadge(l.level)}</span></div>
          ${rt?`<div style="margin-bottom:6px"><span class="rad-tag">Gợi ý bộ thủ: ${esc(rt)}</span></div>`:''}
          ${tian(w.z,'fc-tian')}
          ${frontPy||flipped?`<div class="py" style="font-size:20px">${esc(w.p)}</div>`:'<div class="soft" style="font-size:13px">Nhìn chữ đoán âm & nghĩa rồi bấm lật thẻ</div>'}
          ${!flipped?`<div class="row" style="justify-content:center;margin-top:16px">${sayBtn(w.z,'Nghe âm')}<button type="button" class="primary" id="fc-flip">Lật thẻ xem nghĩa (Space)</button></div>`:`
            <div style="margin-top:6px"><b style="font-size:20px">${esc(w.v)}</b>${w.h?`<div class="hv" style="margin-top:2px">Âm Hán Việt: <b>${esc(w.h)}</b></div>`:''}${sh?`<div class="sandhi-tag">${esc(sh)}</div>`:''}</div>
            ${ex?`<div class="fc-ex"><div class="row" style="justify-content:space-between"><span class="zh" style="font-size:19px">${esc(ex.z)}</span>${sayBtn(ex.z,'Nghe câu')}</div><div class="soft">${esc(ex.v)}</div></div>`:''}
            <div class="row" style="justify-content:center;margin-top:14px">${sayBtn(w.z,'Nghe lại')}${micBtn(w.z,w.p,w.v,'Đọc micro')}<button type="button" class="say" data-write="${esc(w.z)}">Tập viết nét</button><button type="button" class="ai-ask-btn" data-ask-word="${esc(w.id)}">Hỏi Cô giáo AI</button></div>
            <div class="row" style="justify-content:center;margin-top:14px">
              ${idx>0?'<button type="button" id="fc-prev">← Thẻ trước</button>':''}
              <button type="button" id="fc-again">Chưa chắc (Xem lại sau)</button>
              <button type="button" class="jade-btn" id="fc-good">Đã nhớ →</button>
            </div>
          `}
        </div>`;
        $('#fc-flip')&&($('#fc-flip').onclick=()=>{flipped=true;say(w.z);renderVocabStep()});
        $('#fc-prev')&&($('#fc-prev').onclick=()=>{idx=Math.max(0,idx-1);flipped=false;renderVocabStep()});
        $('#fc-again')&&($('#fc-again').onclick=()=>{recordStudy(1);deck.push(w);idx++;flipped=false;renderVocabStep()});
        $('#fc-good')&&($('#fc-good').onclick=()=>{recordStudy(1);idx++;flipped=false;renderVocabStep()});
        activeFcKeyHandler=e=>{
          if(e.target.matches('input,textarea,select')||document.querySelector('dialog[open]'))return;
          if(e.code==='Space'){e.preventDefault();if(!flipped){flipped=true;say(w.z);renderVocabStep()}else{idx++;flipped=false;renderVocabStep()}}
          else if(e.key==='ArrowRight'&&flipped){idx++;flipped=false;renderVocabStep()}
          else if(e.key==='ArrowLeft'&&idx>0){idx--;flipped=false;renderVocabStep()}
        };
        document.addEventListener('keydown',activeFcKeyHandler);
      }
      $('#m-fc').onclick=()=>{mode='fc';renderVocabStep()};
      $('#m-list').onclick=()=>{mode='list';markStep(i,0);renderVocabStep()};
      $('#fc-py-btn')&&($('#fc-py-btn').onclick=()=>{frontPy=!frontPy;renderVocabStep()});
      $('#list-py-btn')&&($('#list-py-btn').onclick=()=>{frontPy=!frontPy;renderVocabStep()});
      $('#add-all')&&($('#add-all').onclick=e=>{addCards(ws);e.target.textContent='✓ Đã có trong hộp Leitner';e.target.classList.remove('primary');e.target.disabled=true});
    };
    renderVocabStep();
  }

  /* BƯỚC 2: NGỮ PHÁP & MẪU CÂU */
  if(step===1){
    markStep(i,1);
    let showGramPy=l.level<3;
    const drawGram=()=>{
      b.innerHTML=`<div class="row" style="justify-content:space-between;margin-bottom:12px">
        <span class="soft">Nắm vững ${l.grammar.length} khung ngữ pháp của bài trước khi vào Luyện Nghe & Đọc hiểu.</span>
        <button type="button" id="g-py" class="say">${showGramPy?'Ẩn Pinyin ví dụ':'Hiện Pinyin ví dụ'}</button>
      </div>
      <div id="g-box" class="${showGramPy?'':'no-py'}">${l.grammar.map((g,gi)=>`<div class="card" style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><span class="soft">Điểm ngữ pháp ${gi+1}/${l.grammar.length}</span><button type="button" class="ai-ask-btn" data-ask-gram="${esc(g.p)}" data-ask-desc="${esc(g.e)}" data-ask-lv="${l.level}">Hỏi Cô giáo AI</button></div><h3 style="margin-top:4px;color:var(--red)">${esc(g.p)}</h3><p>${esc(g.e)}</p>${g.x.map(([seg,v])=>`<div class="line"><div style="flex:1"><div>${ruby(seg)}</div><div class="soft">${esc(v)}</div></div><div class="row">${sayBtn(text(seg))}${micBtn(text(seg),segPy(seg),v,'Đọc thử')}</div></div>`).join('')}</div>`).join('')}</div>`;
      $('#g-py').onclick=()=>{showGramPy=!showGramPy;drawGram()};
    };
    drawGram();
  }

  /* BƯỚC 3: LUYỆN NGHE (Không nhìn chữ Hán trước khi chọn) */
  if(step===2){
    const lns=lines([l]);
    const pairs=lns.filter(x=>x.next);
    const poolW=W.filter(w=>w.level<=l.level);
    const startListen=()=>{
      const s=shuf(ws);
      const qWords=s.slice(0,Math.min(4,s.length)).map(w=>Q.listen(w,poolW));
      const allLinesVs=lines(L.filter(x=>x.level<=l.level)).map(x=>x.v);
      const qSents=pick(lns,Math.min(2,lns.length)).map(x=>({
        tag:'Nghe câu hội thoại',
        ask:'Nghe câu sau và chọn ý nghĩa đúng (không nhìn chữ)',
        audio:x.z,
        ans:x.v,
        opts:opts(x.v,lns.map(y=>y.v).concat(allLinesVs)),
        note:`Câu vừa nghe: ${x.z} (${segPy(x.seg)})`
      }));
      const replyPool=lines(L.filter(x=>x.level<=l.level)).filter(x=>x.next).map(x=>x.next);
      const qReplies=pick(pairs,Math.min(2,pairs.length)).map(x=>({
        tag:'Nghe & Phản xạ',
        ask:'Nghe lời thoại và chọn câu đáp lại hợp lý nhất',
        audio:x.z,
        ans:x.next,
        opts:opts(x.next,pairs.map(p=>p.next).concat(replyPool)),
        note:`Lời thoại: ${x.z} (${x.v}) → Đáp: ${x.next} (${x.nextV||''})`
      }));
      const qs=[...qWords,...qSents,...qReplies];
      b.innerHTML=`<div class="notice-box ${l.level===3?'':'amber'}">${l.level===3?'Chuẩn nghe HSK 3: Hãy cố gắng chỉ nghe 1 lần duy nhất mỗi câu để rèn phản xạ phòng thi.':'Mẹo luyện nghe HSK 1–2: Trong đề thi thật bạn được nghe 2 lần. Hãy nghe kỹ thanh điệu trước khi chọn.'}</div><div id="l-qz"></div>`;
      runQuiz($('#l-qz'),qs,sc=>{
        markStep(i,2);
        const okCnt=sc.filter(x=>x.ok).length, pct=Math.round(okCnt/sc.length*100);
        b.innerHTML=`<div class="card"><h3>Hoàn thành Luyện Nghe: ${pct}% (${okCnt}/${sc.length} câu đúng)</h3><p class="soft">Tai của bạn đã quen với từ vựng và nhịp hội thoại của bài này. Hãy chuyển sang Bước 4 để đọc hiểu mặt chữ và luyện nói Shadowing!</p><div class="row"><button type="button" id="l-again">Nghe lượt khác</button><button type="button" class="primary" id="l-next">Sang Bước 4: Đọc & Phát âm →</button></div></div>`;
        $('#l-again').onclick=startListen;
        $('#l-next').onclick=()=>{lesson(i,3);scrollTo(0,0)};
      });
    };
    startListen();
  }

  /* BƯỚC 4: ĐỌC HIỂU & PHÁT ÂM (Tự động tắt Pinyin ở HSK 3 + Câu hỏi đọc hiểu hội thoại) */
  if(step===3){
    let readPy=l.level===3?false:S.py;
    let readVi=l.level===3?false:S.vi;
    const all=l.dialog.map(d=>text(d[1])).join(' ');
    b.innerHTML=`${l.level===3?'<div class="notice-box"><b>Chế độ HSK 3 (Cai Pinyin):</b> Đề thi HSK 3 bỏ hoàn toàn Pinyin. Hệ thống đã tự động ẩn Pinyin & bản dịch để bạn thử sức đọc hiểu mặt chữ trước — bấm nút bên dưới bất cứ lúc nào nếu cần đối chiếu!</div>':l.level===2?'<div class="notice-box amber"><b>Mẹo chuyển tiếp HSK 2 → HSK 3:</b> Sau khi đọc hiểu lượt 1, hãy bấm “Ẩn/hiện Pinyin” để tập đọc mặt chữ Hán thuần túy.</div>':''}
    <p class="row">
      <button type="button" id="tp">${readPy?'Ẩn Pinyin':'Hiện Pinyin'}</button>
      <button type="button" id="tv">${readVi?'Ẩn nghĩa tiếng Việt':'Hiện nghĩa tiếng Việt'}</button>
      <button type="button" class="primary" data-say="${esc(all)}">Nghe cả hội thoại</button>
    </p>
    <p class="soft">Bấm vào từng từ để nghe lẻ (từ có <u style="text-decoration:underline dotted var(--amber)">gạch chấm dưới Pinyin</u> là chỗ có <b>biến điệu</b>). Bấm <b>“Đọc thử”</b> cuối mỗi câu để chấm phát âm Shadowing qua micro.</p>
    <p id="sandhi-tip" class="sandhi-tag" hidden></p>
    <div id="dlg" class="card ${readPy?'':'no-py'} ${readVi?'':'no-vi'}">${l.dialog.map(d=>`<div class="line"><span class="who">${esc(d[0])}</span><div style="flex:1"><div>${ruby(d[1])}</div><div class="vi soft">${esc(d[2])}</div></div><div class="row">${sayBtn(text(d[1]))}${micBtn(text(d[1]),segPy(d[1]),d[2],'Đọc thử')}</div></div>`).join('')}</div>
    <h2>Kiểm tra Đọc hiểu mặt chữ (Không Pinyin)</h2>
    <div id="rc-box"></div>`;
    $('#tp').onclick=e=>{readPy=!readPy;if(l.level<3){S.py=readPy;save()}$('#dlg').classList.toggle('no-py',!readPy);e.target.textContent=readPy?'Ẩn Pinyin':'Hiện Pinyin'};
    $('#tv').onclick=e=>{readVi=!readVi;if(l.level<3){S.vi=readVi;save()}$('#dlg').classList.toggle('no-vi',!readVi);e.target.textContent=readVi?'Ẩn nghĩa tiếng Việt':'Hiện nghĩa tiếng Việt'};
    $('#dlg').addEventListener('click',e=>{const r=e.target.closest('ruby[data-note]');if(r){const tip=$('#sandhi-tip');tip.textContent='Lưu ý biến điệu: '+r.dataset.note;tip.hidden=false}});

    const startReadQuiz=()=>{
      const lns=lines([l]), pairs=lns.filter(x=>x.next), poolW=W.filter(w=>w.level<=l.level);
      const qBlank=makeReadBlankQuestions(2,[l],ws.length>=4?ws:poolW);
      const qReply=pairs.length?pick(pairs,1).map(x=>({
        tag:'Đọc hiểu · Ngữ cảnh',
        ask:'Đọc câu thoại và chọn câu đáp lại đúng nội dung bài',
        show:x.z,
        small:true,
        ans:x.next,
        opts:opts(x.next,pairs.map(p=>p.next).concat(lines(L.filter(y=>y.level<=l.level)).map(y=>y.z))),
        note:`${x.z} (${x.v}) → ${x.next} (${x.nextV||''})`
      })):[];
      const qSent=pick(lns,1).map(x=>({
        tag:'Đọc hiểu · Ý câu',
        ask:'Câu chữ Hán sau trong hội thoại có nghĩa là gì?',
        show:x.z,
        small:true,
        ans:x.v,
        opts:opts(x.v,lns.map(y=>y.v).concat(lines(L.filter(y=>y.level<=l.level)).map(y=>y.v))),
        note:`Pinyin: ${segPy(x.seg)}`
      }));
      const qWord=pick(ws,1).map(w=>Q.zh(w,ws));
      const rqs=[...qBlank,...qReply,...qSent,...qWord].slice(0,4);
      runQuiz($('#rc-box'),rqs,sc=>{
        markStep(i,3);
        const okCnt=sc.filter(x=>x.ok).length;
        $('#rc-box').innerHTML=`<div class="card"><h3>Đọc hiểu đạt ${okCnt}/${sc.length} câu đúng</h3><p class="soft">Rất tốt! Bước cuối cùng là luyện viết nét chữ, sắp xếp câu và điền chữ Hán để hoàn tất bài học.</p><div class="row"><button type="button" id="rc-again">Làm lại câu đọc hiểu</button><button type="button" class="primary" id="rc-next">Sang Bước 5: Luyện Viết →</button></div></div>`;
        $('#rc-again').onclick=startReadQuiz;
        $('#rc-next').onclick=()=>{lesson(i,4);scrollTo(0,0)};
      });
    };
    startReadQuiz();
  }

  /* BƯỚC 5: LUYỆN VIẾT, ĐẶT CÂU VỚI CÔ GIÁO AI & TỔNG KẾT BÀI HỌC */
  if(step===4){
    const lessonChars=[...new Set(ws.flatMap(w=>[...w.z]).filter(c=>/[\u4e00-\u9fff]/.test(c)))];
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    b.innerHTML=`<div class="card" style="margin-bottom:16px">
      <h3>1. Tập viết bút thuận các chữ Hán trong bài (${lessonChars.length} chữ)</h3>
      <p class="soft">Bấm vào từng chữ để xem hoạt ảnh thứ tự nét bút chuẩn và tự viết vào ô Điền tự cách.</p>
      <div class="char-picks">${lessonChars.map(c=>`<button type="button" data-write="${esc(c)}" title="Tập viết chữ ${esc(c)}">${esc(c)}</button>`).join('')}</div>
    </div>
    <div class="card sent-lab">
      <h3>2. Thực hành đặt câu với từ mới (Cô giáo AI chấm trực tiếp)</h3>
      <p class="soft" style="margin-bottom:8px">Chọn nhanh 1–2 từ mới bên dưới để tự viết câu tiếng Trung của bạn. Cô giáo AI sẽ chấm điểm, sửa ngữ pháp và cho phép lưu câu sửa vào hộp thẻ ôn Leitner.</p>
      <div class="row" id="sent-words" style="margin-bottom:10px">${ws.map(w=>`<button type="button" class="say" data-ins-zh="${esc(w.z)}" title="${esc(w.p+' — '+w.v)}"><span class="zh" style="font-size:16px">${esc(w.z)}</span> <span class="soft">${esc(w.v.split(/[;,/]/)[0])}</span></button>`).join('')}</div>
      <form id="sent-form" class="row">
        <input id="sent-inp" lang="zh" maxlength="320" autocomplete="off" placeholder="Ví dụ: viết 1–2 câu tiếng Trung dùng từ mới của Bài ${i+1}…" aria-label="Nhập câu tiếng Trung thực hành" style="flex:1;min-width:220px">
        ${SR?'<button type="button" id="sent-mic" title="Đọc câu tiếng Trung qua Micro">🎤 Nói</button>':''}
        <button type="submit" class="primary" id="sent-go">Cô giáo AI chấm câu</button>
      </form>
      <div id="sent-res" class="sent-res" hidden aria-live="polite"></div>
    </div>
    <div id="w-qz"><div class="card">
      <h3>3. Bài tập Viết & Hoàn thành bài học (8 câu)</h3>
      <p>Kết hợp <b>sắp xếp từ thành câu</b> (chuẩn Viết HSK 3), <b>ghép bộ thủ cấu tạo chữ</b>, <b>điền chữ Hán theo Pinyin</b> và kiểm tra từ mới. Đạt từ <b>80%</b> trở lên bài học sẽ được đánh dấu hoàn thành!</p>
      <button type="button" class="primary" id="st">Bắt đầu bài tập Viết & Tổng kết</button>
    </div></div>`;

    const sInp=$('#sent-inp'), sRes=$('#sent-res'), sBtn=$('#sent-go');
    $$('[data-ins-zh]',b).forEach(btn=>btn.onclick=()=>{
      const z=btn.dataset.insZh||'';
      const st=sInp.selectionStart??sInp.value.length, en=sInp.selectionEnd??sInp.value.length;
      sInp.value=sInp.value.slice(0,st)+z+sInp.value.slice(en);
      sInp.focus();
      const pos=st+z.length;
      try{sInp.setSelectionRange(pos,pos)}catch(e){}
    });
    if(SR&&$('#sent-mic')){
      let sRec=null,sListen=false;
      const mBtn=$('#sent-mic');
      mBtn.onclick=()=>{
        if(sListen){try{sRec?.stop()}catch(e){}return}
        sRec=new SR();sRec.lang='zh-CN';sRec.interimResults=false;
        sListen=true;mBtn.classList.add('mic-pulse');mBtn.textContent='Đang nghe…';
        sRec.onresult=ev=>{const t=ev.results?.[0]?.[0]?.transcript||'';if(t){sInp.value=(sInp.value?sInp.value:'')+t;sInp.focus()}};
        sRec.onend=sRec.onerror=()=>{sListen=false;mBtn.classList.remove('mic-pulse');mBtn.textContent='🎤 Nói'};
        try{sRec.start()}catch(e){sListen=false;mBtn.classList.remove('mic-pulse');mBtn.textContent='🎤 Nói'}
      };
    }
    let sentAbort=null;
    $('#sent-form').onsubmit=async e=>{
      e.preventDefault();
      if(sentAbort){sentAbort.abort();sentAbort=null;return}
      const val=sInp.value.trim();
      if(!val){sInp.focus();return}
      const ctrl=new AbortController();
      sentAbort=ctrl;
      sBtn.textContent='Dừng';
      sRes.hidden=false;
      sRes.innerHTML='<span class="ai-typing"><i></i><i></i><i></i> Cô giáo AI đang chấm câu của bạn…</span>';
      let full='';
      try{
        await streamAiRequest({
          task:'check_sentence',
          message:`Câu học viên tự đặt: ${val}`,
          level:l.level,
          scenario:'tutor',
          lessonTitle:`Bài ${i+1} (HSK ${l.level}): ${l.title}`,
          lessonWords:ws.map(w=>`${w.z} (${w.p}: ${w.v})`).join(', '),
          lessonGrammar:l.grammar.map(g=>g.p).join('; ')
        },{
          signal:ctrl.signal,
          onText:chunk=>{full+=chunk;sRes.innerHTML=formatAiBotHtml(full,false)}
        });
        if(!full.trim())throw new Error('Cô giáo AI chưa trả về nhận xét. Bạn hãy bấm chấm lại nhé!');
        sRes.innerHTML=formatAiBotHtml(full,true);
        recordStudy(3);
      }catch(err){
        if(err?.name==='AbortError'){if(!full.trim())sRes.hidden=true;else sRes.innerHTML=formatAiBotHtml(full,true)}
        else sRes.innerHTML=`<div style="color:var(--red)">${esc(err?.message||'Không thể kết nối Cô giáo AI lúc này.')}</div>`;
      }finally{
        sentAbort=null;
        sBtn.textContent='Cô giáo AI chấm câu';
      }
    };
    $('#st').onclick=()=>{
      addCards(ws);
      const ordPool=orderable([l]);
      const qOrder=pick(ordPool.length>=3?ordPool:orderable(L.filter(x=>x.level===l.level)),3).map(Q.order);
      const radMatch=RADICAL_BANK.filter(r=>[...r.word].some(c=>lessonChars.includes(c)));
      const radPool=radMatch.length>=2?radMatch:RADICAL_BANK.filter(r=>r.lv<=l.level);
      const qRad=pick(radPool,2).map(Q.radical);
      const blanksLocal=makeWriteBlankQuestions(2,{lessonsPool:[l],wordsPool:W.filter(w=>w.level<=l.level),noFullPy:l.level===3,withPicks:true});
      const qBlank=blanksLocal.length>=2?blanksLocal:makeWriteBlankQuestions(2,{lessonsPool:L.filter(x=>x.level<=l.level),wordsPool:W.filter(w=>w.level<=l.level),noFullPy:l.level===3,withPicks:true});
      const needed=Math.max(1,8-(qOrder.length+qRad.length+qBlank.length));
      const qVocab=pick(ws,needed).map(w=>Q.mean(w,ws));
      const qs=[...qOrder,...qRad,...qBlank,...qVocab];
      runQuiz($('#w-qz'),qs,sc=>{
        const okCnt=sc.filter(x=>x.ok).length, pct=Math.round(okCnt/sc.length*100);
        if(pct>=80){
          markStep(i,4);
          S.done[i]=Math.max(pct,S.done[i]||0);
          save();
        }
        $('#w-qz').innerHTML=`<div class="card"><h3>Kết quả tổng kết Bài ${i+1}: ${pct}% (${okCnt}/${sc.length} câu đúng)</h3>
          <p>${pct>=80?'Xuất sắc! Bài học đã được đánh dấu hoàn thành và toàn bộ từ mới đã có trong lịch ôn tập Leitner.':'Chưa đạt mốc 80%. Hãy ôn lại Flashcard hoặc câu sai rồi thử lại một lượt nữa nhé.'}</p>
          <div class="row">
            <button type="button" id="rt">Làm lại</button>
            ${ms&&pct>=80?`<a class="btn jade-btn" href="#mini-test-${ms.id}">Thử sức ${esc(ms.title)} →</a>`:''}
            ${i<L.length-1&&pct>=80?`<a class="btn primary" href="#bai-${i+2}">Sang Bài ${i+2}: ${esc(L[i+1].title)} →</a>`:''}
          </div></div>`;
        $('#rt').onclick=()=>lesson(i,4);
      });
    };
  }
}

/* ---- trang Cột mốc Mini-test sau mỗi 5 bài ---- */
function milestoneTest(mid){
  clearFcKey();
  const m=MILESTONES.find(x=>x.id===mid);
  if(!m){location.hash='lo-trinh';return}
  const subL=L.slice(m.from,m.to+1);
  const subW=W.filter(w=>w.lesson>=m.from&&w.lesson<=m.to);
  const prevBest=S.milestones[m.id];
  app.innerHTML=`<p class="soft"><a href="#lo-trinh">← Về lộ trình</a> · Cột mốc ${m.id}/${MILESTONES.length} · ${lvBadge(m.lv)}</p>
  <h1>${esc(m.title)}</h1>
  <p>${esc(m.desc)} Bài kiểm tra gồm <b>15 câu</b> chia đều 3 kỹ năng: <b>5 câu Nghe</b> · <b>5 câu Đọc mặt chữ (không Pinyin)</b> · <b>5 câu Viết (ghép câu, bộ thủ & điền chữ)</b>. Đạt từ <b>80%</b> để chinh phục cột mốc này${prevBest?` (Kỷ lục hiện tại: <b class="done">${prevBest}%</b>)`:''}.</p>
  <div id="ms-box"><div class="card"><button type="button" class="primary" id="ms-go">Bắt đầu 15 câu Mini-test</button></div></div>`;
  $('#ms-go').onclick=()=>{
    const lns=lines(subL), pairs=lns.filter(x=>x.next);
    const qListen=[...pick(subW,3).map(w=>Q.listen(w,subW)),...pick(lns,2).map(x=>({
      tag:'Nghe hội thoại',ask:'Nghe câu sau và chọn nghĩa đúng',audio:x.z,ans:x.v,opts:opts(x.v,lns.map(y=>y.v)),note:`${x.z} (${segPy(x.seg)})`
    }))];
    const qRead=[...makeReadBlankQuestions(2,subL,subW),...pick(subW,2).map(w=>Q.mean(w,subW)),...(pairs.length?pick(pairs,1).map(x=>({
      tag:'Đọc phản xạ',ask:'Đọc câu thoại và chọn câu đáp phù hợp',show:x.z,small:true,ans:x.next,opts:opts(x.next,pairs.map(p=>p.next)),note:x.v
    })):pick(subW,1).map(w=>Q.zh(w,subW)))];
    const qWrite=[...pick(orderable(subL),2).map(Q.order),...pick(RADICAL_BANK.filter(r=>r.lv<=m.lv),1).map(Q.radical),...makeWriteBlankQuestions(2,{lessonsPool:subL,wordsPool:W.filter(w=>w.level<=m.lv),noFullPy:m.lv===3,withPicks:true})];
    const qs=[...qListen,...qRead,...qWrite];
    runQuiz($('#ms-box'),qs,sc=>{
      const okCnt=sc.filter(x=>x.ok).length, pct=Math.round(okCnt/qs.length*100);
      if(pct>=80){S.milestones[m.id]=Math.max(pct,S.milestones[m.id]||0);save()}
      $('#ms-box').innerHTML=`<div class="card"><h2>Kết quả Cột mốc ${m.id}: ${pct}% (${okCnt}/${qs.length} câu đúng)</h2>
        <p>${pct>=80?'Chúc mừng! Bạn đã nắm rất chắc kiến thức của chặng 5 bài này và sẵn sàng bước tiếp.':'Bạn còn nhầm vài câu, hãy xem lại các bài trong chặng rồi thử lại để đạt ≥ 80% nhé.'}</p>
        <div class="row">
          <button type="button" id="ms-rt">Làm lại Mini-test</button>
          ${m.to+1<L.length?`<a class="btn primary" href="#bai-${m.to+2}">Học tiếp Bài ${m.to+2} →</a>`:'<a class="btn primary" href="#thi-thu">Vào phòng Thi thử HSK 3 →</a>'}
          <a class="btn" href="#lo-trinh">Về lộ trình</a>
        </div></div>`;
      $('#ms-rt').onclick=()=>milestoneTest(mid);
    });
  };
}

function review(){
  clearFcKey();
  const dueW=dueWords().map(w=>({kind:'word',w})), dueA=dueAiCards().map(c=>({kind:'ai',c}));
  const allDue=[...dueA,...dueW], due=shuf(allDue).slice(0,20);
  const totalCards=Object.keys(S.cards).length, aiTotal=(S.aiCards||[]).length;
  const mastered=Object.values(S.cards).filter(c=>c.b>=3).length+(S.aiCards||[]).filter(c=>(c.b||0)>=3).length;
  app.innerHTML=`<h1>Ôn tập ngắt quãng (Hộp thẻ Leitner & Sổ tay AI)</h1><p>Nhớ đúng thì thẻ tăng bậc và quay lại sau 1 → 3 → 7 → 14 → 30 ngày. Quên thì thẻ quay về hộp đầu để ôn lại ngay.</p>
  <p class="soft">Từ vựng HSK đang ôn: <b>${totalCards}/${W.length}</b> · Sổ tay câu Cô giáo AI: <b>${aiTotal} câu</b> · Đã nhớ vững (bậc ≥ 3): <b>${mastered}</b> · Đến hạn hôm nay: <b>${allDue.length}</b></p>
  <div id="box"></div>
  <h2>Sổ tay câu sai & mẫu câu Cô giáo AI (${aiTotal})</h2>
  <div id="ai-nb">${aiTotal?`<div class="card">${(S.aiCards||[]).map(c=>{
    const isDue=(c.due||0)<=Date.now();
    return `<div class="line"><div style="flex:1;min-width:0"><div class="row" style="gap:6px;margin-bottom:2px"><span class="lv-pill lv${c.level||2}">Hộp bậc ${(c.b||0)+1}/6</span>${isDue?'<span class="badge">Đến hạn ôn</span>':''}</div><div class="zh" lang="zh" style="font-size:20px">${esc(c.z)}</div>${c.p?`<div class="py">${esc(c.p)}</div>`:''}<div>${esc(c.v||'')}</div>${c.note?`<div class="soft">✏️ ${esc(c.note)}</div>`:''}</div><div class="row">${sayBtn(c.z)}${micBtn(c.z.slice(0,48),c.p||'',c.v||'','Đọc thử')}${!isDue?`<button type="button" class="say" data-due-ai="${esc(c.id)}">Ôn ngay</button>`:''}<button type="button" class="say" data-del-ai="${esc(c.id)}" title="Xóa câu này khỏi sổ tay">Xóa</button></div></div>`;
  }).join('')}</div>`:`<div class="card"><p class="soft" style="margin:0">Chưa có câu nào trong sổ tay. Khi chat đóng vai hoặc luyện đặt câu ở Bước 5 của bài học, hãy bấm <b>“+ Lưu câu sửa vào Ôn tập”</b> dưới lời nhận xét của Cô giáo AI để đưa câu vào hộp thẻ Leitner ôn lại hằng ngày!</p></div>`}</div>`;

  $$('[data-del-ai]').forEach(btn=>btn.onclick=()=>{
    S.aiCards=(S.aiCards||[]).filter(c=>c.id!==btn.dataset.delAi);
    save();review();
  });
  $$('[data-due-ai]').forEach(btn=>btn.onclick=()=>{
    const c=(S.aiCards||[]).find(x=>x.id===btn.dataset.dueAi);
    if(c){c.due=Date.now();save();review();scrollTo(0,0)}
  });

  const box=$('#box');
  if(!due.length){box.innerHTML=`<div class="card"><p>${(totalCards||aiTotal)?'Tuyệt vời! Hôm nay bạn đã ôn hết toàn bộ thẻ từ vựng và câu sổ tay đến hạn.':'Bạn chưa có thẻ nào trong hộp ôn. Hãy vào một bài học bất kỳ để lật Flashcard hoặc lưu câu sửa của Cô giáo AI.'}</p><a class="btn primary" href="#lo-trinh">Chọn bài học</a></div>`;return}
  let k=0;
  const card=()=>{
    if(k>=due.length){review();return}
    const entry=due[k];
    if(entry.kind==='ai'){
      const c=entry.c, lv=c.b||0;
      box.innerHTML=`<div class="card" style="text-align:center"><p class="soft">Thẻ ${k+1}/${due.length} · Hộp bậc ${lv+1}/6 · <span class="lv-pill lv${c.level||2}">Sổ tay Cô giáo AI</span></p><div class="zh" lang="zh" style="font-size:30px;margin:14px 0;line-height:1.45">${esc(c.z)}</div><div id="back"><button type="button" class="primary" id="fl">Lật thẻ kiểm tra câu</button></div></div>`;
      $('#fl').onclick=()=>{
        say(c.z);
        $('#back').innerHTML=`<div style="max-width:520px;margin:0 auto">${c.p?`<div class="py" style="font-size:17px">${esc(c.p)}</div>`:''}<div style="margin-top:4px"><b>${esc(c.v||'')}</b></div>${c.note?`<div class="sandhi-tag" style="margin-top:6px">✏️ ${esc(c.note)}</div>`:''}</div><div class="row" style="justify-content:center;margin-top:14px">${sayBtn(c.z,'Nghe câu')}${micBtn(c.z.slice(0,48),c.p||'',c.v||'','Đọc thử')}</div><div class="row" style="justify-content:center;margin-top:12px"><button type="button" id="no">Chưa nhớ (ôn lại)</button><button type="button" class="primary" id="ok">Nhớ rõ rồi</button></div>`;
        $('#no').onclick=()=>{gradeAiCard(c.id,false);k++;card()};
        $('#ok').onclick=()=>{gradeAiCard(c.id,true);k++;card()};
      };
      return;
    }
    const w=entry.w,lv=S.cards[w.id]?.b||0,rt=wordRadicalTip(w.z);
    box.innerHTML=`<div class="card" style="text-align:center"><p class="soft">Thẻ ${k+1}/${due.length} · Hộp bậc ${lv+1}/6 · ${lvBadge(w.level)}</p><div class="big" lang="zh">${esc(w.z)}</div><div id="back"><button type="button" class="primary" id="fl">Lật thẻ kiểm tra</button></div></div>`;
    $('#fl').onclick=()=>{say(w.z);$('#back').innerHTML=`<p style="margin:auto"><span class="py" style="font-size:18px">${esc(w.p)}</span><br><b>${esc(w.v)}</b>${w.h?`<br><span class="hv">Hán Việt: ${esc(w.h)}</span>`:''}${rt?`<br><span class="hv">${esc(rt)}</span>`:''}</p><div class="row" style="justify-content:center;margin-top:14px">${sayBtn(w.z)}${micBtn(w.z,w.p,w.v,'Đọc thử')}<button type="button" data-write="${esc(w.z)}" class="say">Viết</button><button type="button" class="ai-ask-btn" data-ask-word="${esc(w.id)}">Hỏi AI</button></div><div class="row" style="justify-content:center;margin-top:12px"><button type="button" id="no">Chưa nhớ (ôn lại)</button><button type="button" class="primary" id="ok">Nhớ rõ rồi</button></div>`;
      $('#no').onclick=()=>{grade(w.id,false);k++;card()};$('#ok').onclick=()=>{grade(w.id,true);k++;card()}};
  };
  card();
}

function vocab(){
  clearFcKey();
  app.innerHTML=`<h1>Từ điển ${W.length.toLocaleString('vi-VN')} từ HSK 1 – HSK 2 – HSK 3 (Chuẩn HSK 3.0)</h1><p>Đầy đủ 300 từ cấp 1, 200 từ cấp 2 và 500 từ cấp 3 kèm Pinyin, nghĩa tiếng Việt, âm Hán Việt, gợi ý bộ thủ, luyện đọc micro và tập viết nét chữ.</p>
  <p class="row">
    <input id="q" placeholder="Tìm chữ Hán, Pinyin, nghĩa hoặc âm Hán Việt…" aria-label="Tìm từ" style="min-width:240px;flex:1">
    <select id="lv" aria-label="Cấp">
      <option value="0">Tất cả 3 cấp (1.000 từ)</option>
      <option value="1">HSK 1 (300 từ)</option>
      <option value="2">HSK 2 (200 từ)</option>
      <option value="3">HSK 3 (500 từ)</option>
    </select>
    <button type="button" id="v-py">${S.dictPy?'Ẩn Pinyin (Dò mặt chữ)':'Hiện Pinyin'}</button>
  </p>
  <p class="soft" id="ct"></p><div class="grid ${S.dictPy?'':'no-py'}" id="ls"></div><p style="margin-top:14px"><button type="button" id="more">Xem thêm từ</button></p>`;
  const plain=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[\s']/g,'');
  let n=48;const draw=()=>{const q=plain($('#q').value),lv=+$('#lv').value;
    const r=W.filter(w=>(!lv||w.level===lv)&&(!q||[w.z,w.p,w.v,w.h].some(x=>plain(x).includes(q))));
    $('#ct').textContent=`Tìm thấy ${r.length} từ`;$('#ls').innerHTML=r.slice(0,n).map(w=>wordCard(w,true)).join('');$('#more').hidden=r.length<=n};
  $('#q').oninput=$('#lv').onchange=()=>{n=48;draw()};
  $('#more').onclick=()=>{n+=96;draw()};
  $('#v-py').onclick=e=>{S.dictPy=!S.dictPy;save();$('#ls').classList.toggle('no-py',!S.dictPy);e.target.textContent=S.dictPy?'Ẩn Pinyin (Dò mặt chữ)':'Hiện Pinyin'};
  draw();
}

function pron(tab='all'){
  clearFcKey();
  const ini=[['b','爸','bà','p không bật hơi'],['p','怕','pà','p bật hơi mạnh'],['m','妈','mā','như m'],['f','饭','fàn','như ph'],['d','大','dà','như t tiếng Việt'],['t','他','tā','như th'],['n','那','nà','như n'],['l','来','lái','như l'],['g','个','gè','như c/k'],['k','看','kàn','k bật hơi'],['h','喝','hē','giữa h và kh'],['j','家','jiā','gần ch, lưỡi phẳng, không bật hơi'],['q','七','qī','như j nhưng bật hơi'],['x','西','xī','gần x, lưỡi phẳng'],['zh','这','zhè','gần tr, không bật hơi'],['ch','车','chē','tr bật hơi'],['sh','是','shì','gần s (uốn lưỡi)'],['r','热','rè','uốn lưỡi, gần r nhẹ'],['z','在','zài','như ts'],['c','菜','cài','ts bật hơi'],['s','三','sān','như x'],['y','一','yī','như d miền Nam'],['w','五','wǔ','như u/w']];
  const fin=[['a','八','bā'],['o','我','wǒ'],['e','饿','è'],['i','你','nǐ'],['u','书','shū'],['ü','女','nǚ'],['ai','爱','ài'],['ei','北','běi'],['ao','好','hǎo'],['ou','口','kǒu'],['an','看','kàn'],['en','很','hěn'],['ang','忙','máng'],['eng','冷','lěng'],['ong','中','zhōng'],['er','二','èr'],['ia','下','xià'],['ie','写','xiě'],['iao','小','xiǎo'],['iu','六','liù'],['ian','天','tiān'],['in','您','nín'],['iang','想','xiǎng'],['ing','请','qǐng'],['iong','熊','xióng'],['ua','花','huā'],['uo','多','duō'],['uai','快','kuài'],['ui','水','shuǐ'],['uan','关','guān'],['un','问','wèn'],['uang','床','chuáng'],['üe','学','xué'],['üan','远','yuǎn'],['ün','云','yún']];
  const tile=([a,z,p,n])=>`<button type="button" data-say="${z}" style="text-align:left"><b style="font-size:20px">${a}</b> <span class="zh">${z}</span> <span class="py">${p}</span>${n?`<br><span class="soft">${n}</span>`:''}</button>`;
  const drills=[['你好','nǐ hǎo','Xin chào (biến điệu: ní hǎo)'],['不客气','bú kèqi','Không có gì (biến điệu: bú)'],['不是','bú shì','Không phải (biến điệu: bú)'],['一个','yí gè','Một cái (biến điệu: yí)'],['一起','yìqǐ','Cùng nhau (biến điệu: yì)'],['谢谢老师','xièxie lǎoshī','Cảm ơn thầy cô']];

  app.innerHTML=`<h1>Giai đoạn 0 · Phát âm Pinyin, Biến điệu & 30 Bộ thủ cốt lõi</h1>
  <p>Nền tảng bắt buộc trước khi học từ vựng: nắm vững <b>Pinyin + Biến điệu</b> để đọc chuẩn và thuộc <b>30 Bộ thủ thông dụng nhất</b> để nhìn chữ Hán đoán được nhóm nghĩa, không còn sợ quên mặt chữ khi lên HSK 3.</p>
  <div class="seg-tabs" style="margin-bottom:16px">
    <button type="button" data-pt="all" class="${tab==='all'?'on':''}">Xem tất cả</button>
    <button type="button" data-pt="py" class="${tab==='py'?'on':''}">1. Pinyin & Biến điệu</button>
    <button type="button" data-pt="rad" class="${tab==='rad'?'on':''}">2. 30 Bộ thủ cốt lõi</button>
    <button type="button" data-pt="stroke" class="${tab==='stroke'?'on':''}">3. Quy tắc Bút thuận</button>
  </div>

  ${(tab==='all'||tab==='py')?`
  <h2>4 thanh điệu chính và thanh nhẹ</h2><div class="grid">${[['1 · ā','妈','mā','cao và ngang đều'],['2 · á','麻','má','đi từ trung bình vút lên (gần dấu sắc)'],['3 · ǎ','马','mǎ','hạ xuống thấp rồi nhích lên'],['4 · à','骂','mà','rơi dứt khoát từ cao xuống'],['nhẹ · a','吗','ma','đọc ngắn, nhẹ, bám theo âm trước']].map(tile).join('')}</div>
  <h2>3 quy tắc biến điệu bắt buộc phải nhớ</h2><div class="card">
    <p><b>1. Hai thanh 3 đi liền nhau:</b> Âm tiết đầu đọc thành thanh 2, chữ viết Pinyin vẫn giữ dấu thanh 3 gốc. Ví dụ: <span class="zh">你好</span> viết <span class="py">nǐ hǎo</span> → đọc là <b>ní hǎo</b>. <button type="button" class="say" data-say="你好">Nghe</button></p>
    <p><b>2. Biến điệu của 不 (bù):</b> Đứng trước thanh 1, 2, 3 giữ nguyên <b>bù</b> (<span class="zh">不好</span> bù hǎo); đứng trước <b>thanh 4</b> đổi thành <b>bú</b> (<span class="zh">不是</span> <b>bú shì</b>, <span class="zh">不错</span> <b>búcuò</b>). <button type="button" class="say" data-say="不是">Nghe</button></p>
    <p style="margin:0"><b>3. Biến điệu của 一 (yī):</b> Khi đếm số, đọc số thứ tự (sau <span class="zh">第</span>) hoặc ngày/tháng (<span class="zh">一月, 一日</span>) giữ nguyên <b>yī</b>. Khi chỉ số lượng: trước <b>thanh 4</b> đọc thành <b>yí</b> (<span class="zh">一个</span> <b>yí gè</b>, <span class="zh">一下</span> <b>yíxià</b>); trước <b>thanh 1, 2, 3</b> đọc thành <b>yì</b> (<span class="zh">一本</span> <b>yì běn</b>, <span class="zh">一起</span> <b>yìqǐ</b>). <button type="button" class="say" data-say="一个">Nghe</button></p>
  </div>
  <h2>Luyện đọc & Chấm phát âm qua Micro</h2>
  <div class="grid">${drills.map(([z,p,v])=>`<div class="card"><div class="zh">${z}</div><div class="py">${p}</div><div class="soft" style="margin-bottom:8px">${v}</div><div class="row">${sayBtn(z)}${micBtn(z,p,v,'Chấm phát âm')}</div></div>`).join('')}</div>
  <h2>23 thanh mẫu (Phụ âm đầu)</h2><div class="grid">${ini.map(tile).join('')}</div>
  <h2>Vận mẫu (Vần)</h2><div class="grid">${fin.map(tile).join('')}</div><p class="soft" style="margin-top:8px">Quy tắc chính tả: Khi <span class="py">ü</span> đi sau <b>j, q, x, y</b> thì bỏ hai chấm trên đầu (viết là <b>ju, qu, xu, yu</b> nhưng vẫn tròn môi đọc âm ü).</p>
  <h2>Bài tập tai: Nghe và nhận diện thanh điệu</h2><div id="tq"><button type="button" class="primary" id="tb">Bắt đầu 10 câu nghe thanh điệu</button></div>
  `:''}

  ${(tab==='all'||tab==='rad')?`
  <h2>30 Bộ thủ chữ Hán cốt lõi nhất (HSK 1–3)</h2>
  <p>Hơn 80% chữ Hán trong HSK 1–3 là chữ <b>Hình thanh</b> (1 phần gợi nghĩa là <b>Bộ thủ</b> + 1 phần gợi âm đọc). Nắm vững 30 bộ thủ dưới đây giúp bạn đoán nghĩa chữ lạ và làm trọn điểm phần ghép bộ thủ.</p>
  <div id="rq" style="margin-bottom:14px"><button type="button" class="jade-btn" id="rb">Trắc nghiệm nhanh 10 câu nhận diện Bộ thủ</button></div>
  <div class="grid">${CORE_RADICALS.map((r,idx)=>`<div class="rad-card">
    <div class="rad-glyph" lang="zh">${esc(r.g.split(' / ')[0])}${r.g.includes('/')?`<span style="font-size:15px;color:var(--soft)">${esc(r.g.split(' / ')[1])}</span>`:''}</div>
    <div class="rad-body">
      <div><b>${idx+1}. Bộ ${esc(r.hv)}</b> · <span class="py">${esc(r.mean)}</span></div>
      <div class="soft" style="margin:3px 0 6px">${esc(r.tip)}</div>
      <div class="row">${r.ex.map(([z,v])=>`<button type="button" class="say" data-say="${esc(z)}"><span class="zh" style="font-size:16px">${esc(z)}</span> ${esc(v)}</button>`).join('')}</div>
    </div>
  </div>`).join('')}</div>
  `:''}

  ${(tab==='all'||tab==='stroke')?`
  <h2>7 Quy tắc bút thuận (Thứ tự nét chữ Hán)</h2><div class="card">
    <p>1. <b>Ngang trước sổ sau</b> (<span class="zh">十</span>) · 2. <b>Phẩy trước mác sau</b> (<span class="zh">人, 八</span>) · 3. <b>Trên trước dưới sau</b> (<span class="zh">三</span>) · 4. <b>Trái trước phải sau</b> (<span class="zh">好, 河</span>) · 5. <b>Ngoài trước trong sau</b> (<span class="zh">问, 同</span>) · 6. <b>Vào nhà trước, đóng cửa sau</b> (<span class="zh">国, 园</span>) · 7. <b>Giữa trước, hai bên sau</b> (<span class="zh">小, 水</span>).</p>
    <p class="row" style="margin:0">${['十','人','水','国','好','我','学','把','被'].map(c=>`<button type="button" class="zh" data-write="${c}">Tập viết ${c}</button>`).join('')}</p>
  </div>
  `:''}`;

  $$('[data-pt]').forEach(btn=>btn.onclick=()=>pron(btn.dataset.pt));
  $('#tb')&&($('#tb').onclick=()=>{
    const one=W.filter(w=>w.z.length===1&&/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(w.p));
    const tn=p=>/[āēīōūǖ]/.test(p)?'Thanh 1 (ngang cao)':/[áéíóúǘ]/.test(p)?'Thanh 2 (đi lên)':/[ǎěǐǒǔǚ]/.test(p)?'Thanh 3 (trầm xuống rồi lên)':'Thanh 4 (rơi dứt khoát)';
    const optsList=['Thanh 1 (ngang cao)','Thanh 2 (đi lên)','Thanh 3 (trầm xuống rồi lên)','Thanh 4 (rơi dứt khoát)'];
    const qs=pick(one,10).map(w=>({ask:'Bạn nghe thấy thanh điệu nào?',audio:w.z,opts:optsList,ans:tn(w.p),note:`${w.z} (${w.p}) — ${w.v} (Hán Việt: ${w.h})`}));
    runQuiz($('#tq'),qs,sc=>{$('#tq').innerHTML=`<div class="card"><p><b>Kết quả: Đúng ${sc.filter(x=>x.ok).length}/10 câu.</b></p><button type="button" id="ag">Luyện lượt khác</button></div>`;$('#ag').onclick=()=>pron('py')});
  });
  $('#rb')&&($('#rb').onclick=()=>{
    const allMeans=CORE_RADICALS.map(r=>`Bộ ${r.hv} — chỉ ${r.mean}`);
    const qs=pick(CORE_RADICALS,10).map(r=>({
      tag:'Nhận diện Bộ thủ',
      ask:'Bộ thủ này tên là gì và gợi ý nhóm nghĩa nào?',
      show:r.g,
      ans:`Bộ ${r.hv} — chỉ ${r.mean}`,
      opts:opts(`Bộ ${r.hv} — chỉ ${r.mean}`,allMeans),
      note:`${r.tip} Ví dụ: ${r.ex.map(x=>x[0]+' ('+x[1]+')').join(', ')}`
    }));
    runQuiz($('#rq'),qs,sc=>{$('#rq').innerHTML=`<div class="card"><p><b>Kết quả Bộ thủ: Đúng ${sc.filter(x=>x.ok).length}/10 câu!</b></p><button type="button" id="rag">Làm lượt khác</button></div>`;$('#rag').onclick=()=>pron('rad')});
  });
}

function exam(mode='hsk3'){
  clearFcKey();
  stopExamTimer();
  const cfg={
    hsk3:{lv:'HSK 3 (Đầy đủ)',mins:85,desc:'Đề mô phỏng <b>80 câu · 85 phút</b> phạm vi 1.000 từ HSK 1–3 (100% chữ Hán <b>không Pinyin</b> ở phần Đọc): <b>Nghe 40 câu</b> (100đ) · <b>Đọc 30 câu</b> (100đ: ghép câu đáp, điền từ, đọc hiểu ý) · <b>Viết 10 câu</b> (100đ: 5 câu sắp xếp từ thành câu + 5 câu điền chữ Hán theo Pinyin).'},
    hsk3fast:{lv:'HSK 3 (Rút gọn)',mins:45,desc:'Đề luyện nhanh <b>40 câu · 45 phút</b> theo đúng tỷ lệ đề HSK 3 không Pinyin: <b>Nghe 20 câu</b> (100đ) · <b>Đọc 15 câu</b> (100đ) · <b>Viết 5 câu</b> (100đ: 3 câu sắp xếp câu + 2 câu điền chữ Hán).'},
    hsk2:{lv:'HSK 2 (Chuẩn 3.0)',mins:55,desc:'Đề gồm <b>60 câu · 55 phút</b> phạm vi 500 từ HSK 1–2 chuẩn đề cương HSK 3.0: <b>Nghe 25 câu</b> (100đ) · <b>Đọc 25 câu</b> (100đ) · <b>Viết 10 câu</b> (100đ: 5 câu ghép bộ thủ + 5 câu gõ chữ Hán theo Pinyin).'}
  }[mode];

  app.innerHTML=`<h1>Phòng Thi thử HSK 2 & HSK 3 (Thang 300 điểm)</h1>
  <div class="seg-tabs" style="margin:8px 0 14px">
    <button type="button" data-em="hsk3" class="${mode==='hsk3'?'on':''}">Đề HSK 3 chuẩn (80 câu · 85p)</button>
    <button type="button" data-em="hsk3fast" class="${mode==='hsk3fast'?'on':''}">Đề HSK 3 rút gọn (40 câu · 45p)</button>
    <button type="button" data-em="hsk2" class="${mode==='hsk2'?'on':''}">Đề HSK 2 chuẩn 3.0 (60 câu · 55p)</button>
  </div>
  <div class="card" style="margin-bottom:16px">
    <p style="margin-bottom:8px">${cfg.desc}</p>
    <p class="soft" style="margin-bottom:14px">Mốc đạt: <b>≥ 180/300 điểm</b>. Đồng hồ đếm ngược chạy ngay khi bắt đầu; hết giờ hệ thống tự thu bài. Các câu điền chữ Hán hỗ trợ cả gõ bàn phím Pinyin lẫn khay chọn chữ Hán.</p>
    <button type="button" class="primary" id="st">Bắt đầu làm đề ${esc(cfg.lv)} (${cfg.mins}:00)</button>
  </div>
  <div id="box">${S.log.length?`<h2>Lịch sử thi thử gần đây</h2><div class="card">${S.log.slice(-8).reverse().map(r=>`<div style="padding:6px 0;border-bottom:1px solid var(--line)">${esc(r.d)} · <b>${esc(r.lv||'HSK 2')}</b>: <b>${r.t}/300</b> (${r.t>=180?'<span class="done">Đạt</span>':'<span style="color:var(--red)">Chưa đạt</span>'}) — Nghe ${r.a} · Đọc ${r.b} · Viết ${r.c}</div>`).join('')}</div>`:''}</div>`;
  $$('[data-em]').forEach(b=>b.onclick=()=>exam(b.dataset.em));

  $('#st').onclick=()=>{
    const box=$('#box');
    const isH3=mode!=='hsk2';
    const lPool=isH3?L:L.filter(x=>x.level<=2);
    const lFocus=isH3?L.filter(x=>x.level===3):lPool;
    const wPool=isH3?W:W.filter(w=>w.level<=2);
    const wFocus=isH3?W.filter(w=>w.level===3):wPool;
    const lnAll=lines(lPool), lnFocus=lines(lFocus);
    const pairsAll=lnAll.filter(x=>x.next), pairsFocus=lnFocus.filter(x=>x.next);
    const vs=lnAll.map(x=>x.v);
    const sent=x=>({tag:'Nghe câu',ask:'Nghe câu và chọn nghĩa tiếng Việt đúng',audio:x.z,ans:x.v,opts:opts(x.v,vs),note:x.z});
    const reply=(x,audio)=>({tag:audio?'Nghe hội thoại':'Đọc ghép câu',ask:audio?'Nghe lời thoại và chọn câu đáp phù hợp':'Đọc câu thoại và chọn câu đáp phù hợp',[audio?'audio':'show']:x.z,small:true,ans:x.next,opts:opts(x.next,pairsAll.map(p=>p.next)),note:`${x.z} → ${x.next}`});

    let parts;
    if(mode==='hsk2'){
      const P=shuf(pairsAll.filter(x=>/？/.test(x.z)));
      const listen=[...pick(wPool,5).map(w=>Q.listen(w,wPool)),...pick(lnAll,10).map(sent),...P.slice(0,10).map(x=>reply(x,true))];
      const blanks=makeReadBlankQuestions(5,lPool,wPool);
      const read=[...pick(wPool,5).map(w=>Q.py(w,wPool)),...blanks,...pick(lnAll,10).map(x=>({tag:'Đọc câu',ask:'Câu này có nghĩa là gì?',show:x.z,small:true,ans:x.v,opts:opts(x.v,vs)})),...P.slice(10,15).map(x=>reply(x,false))];
      const write=[...pick(RADICAL_BANK.filter(r=>r.lv<=2),5).map(Q.radical),...makeWriteBlankQuestions(5,{lessonsPool:lPool,wordsPool:wPool,noFullPy:false,withPicks:true})];
      parts=[['Nghe hiểu (25 câu)',listen],['Đọc hiểu (25 câu)',read],['Viết — 书写 (10 câu)',write]];
    }else{
      const fast=mode==='hsk3fast';
      const nL=fast?[6,7,7]:[12,14,14];
      const nR=fast?[5,5,5]:[10,10,10];
      const nW=fast?[3,2]:[5,5];
      const P=shuf([...pairsFocus,...pairsAll]);
      const listen=[...pick(wFocus,nL[0]).map(w=>Q.listen(w,wPool)),...pick(lnFocus,nL[1]).map(sent),...P.slice(0,nL[2]).map(x=>reply(x,true))];
      const read=[
        ...P.slice(nL[2],nL[2]+nR[0]).map(x=>reply(x,false)),
        ...makeReadBlankQuestions(nR[1],lFocus,wFocus),
        ...pick(lnFocus,nR[2]).map(x=>({tag:'Đọc hiểu (Không Pinyin)',ask:'Chọn nội dung đúng với câu chữ Hán sau',show:x.z,small:true,ans:x.v,opts:opts(x.v,vs)}))
      ];
      const write=[
        ...pick(orderable(lFocus),nW[0]).map(Q.order),
        ...makeWriteBlankQuestions(nW[1],{lessonsPool:lFocus,wordsPool:wPool,noFullPy:true,withPicks:true})
      ];
      parts=[[ `Nghe hiểu (${listen.length} câu)`,listen],[`Đọc hiểu không Pinyin (${read.length} câu)`,read],[`Viết — 书写 (${write.length} câu)`,write]];
    }

    const res=[];
    let curGetter=null,curPart=0,remain=cfg.mins*60,finished=false;
    const finalize=(autoSubmit=false)=>{
      if(finished)return;finished=true;stopExamTimer();
      if(curGetter&&res.length===curPart){
        const partial=curGetter(),totalLen=parts[curPart][1].length;
        const padded=[...partial,...parts[curPart][1].slice(partial.length).map(q=>({ok:false,q}))];
        res.push({sc:padded,pts:Math.round(padded.filter(x=>x.ok).length/totalLen*100)});
      }
      while(res.length<3){
        const qsLeft=parts[res.length][1];
        res.push({sc:qsLeft.map(q=>({ok:false,q})),pts:0});
      }
      const [a,b,c]=res.map(r=>r.pts),t=a+b+c;
      S.log.push({d:new Date().toLocaleDateString('vi-VN'),lv:cfg.lv,t,a,b,c});save();
      const wrong=res.flatMap(r=>r.sc).filter(x=>!x.ok);
      box.innerHTML=`<div class="card"><h2 style="margin-top:0">${t}/300 điểm · ${t>=180?`<span style="color:var(--jade)">ĐẠT CHUẨN ${esc(cfg.lv.toUpperCase())}</span>`:'<span style="color:var(--red)">CHƯA ĐẠT (Cần ≥ 180)</span>'}</h2>
        ${autoSubmit?`<p class="py">Đã hết ${cfg.mins} phút làm bài — hệ thống tự động thu bài.</p>`:''}
        <p><b>Nghe:</b> ${a}/100 · <b>Đọc:</b> ${b}/100 · <b>Viết:</b> ${c}/100</p>
        <button type="button" class="primary" id="ag">Chọn đề thi thử khác</button></div>
        <h2>Chi tiết ${wrong.length} câu cần xem lại</h2>
        <div class="card">${wrong.map(x=>`<div class="line"><div><b>${esc(x.q.ask)}</b> ${x.q.show||x.q.audio?`<span class="zh">${esc(x.q.show||x.q.audio)}</span>`:''}<br>Đáp án đúng: <b style="color:var(--jade)" class="zh">${esc(x.q.ans)}</b>${x.q.note?`<br><span class="soft">${esc(x.q.note)}</span>`:''}</div></div>`).join('')||'<p>Xuất sắc! Bạn đúng tuyệt đối 100% số câu trong đề.</p>'}</div>`;
      $('#ag').onclick=()=>exam(mode);scrollTo(0,0);
    };

    const fmt=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
    box.innerHTML=`<div class="exam-hud"><div><b id="epart">Phần 1/3</b> · <span id="eprog" class="soft">Câu 1</span></div><div class="row"><span id="etimer" class="timer">${fmt(remain)}</span><button type="button" id="esubmit" class="say">Nộp bài sớm</button></div></div><div id="qz"></div>`;
    $('#esubmit').onclick=()=>{if(confirm('Bạn muốn nộp bài ngay bây giờ? Các câu chưa làm sẽ tính 0 điểm.'))finalize(false)};
    examTimer=setInterval(()=>{
      remain--;const el=$('#etimer');if(!el){stopExamTimer();return}
      el.textContent=fmt(Math.max(0,remain));
      if(remain<=300)el.classList.add('warn');
      if(remain<=0)finalize(true);
    },1000);

    const run=k=>{
      if(k===3){finalize(false);return}
      curPart=k;$('#epart').textContent=`Phần ${k+1}/3: ${parts[k][0]}`;
      curGetter=runQuiz($('#qz'),parts[k][1],sc=>{
        res.push({sc,pts:Math.round(sc.filter(x=>x.ok).length/sc.length*100)});
        curGetter=null;run(k+1);
      },{feedback:false,onProgress:(idx,tot)=>{const ep=$('#eprog');if(ep)ep.textContent=`Câu ${Math.min(idx+1,tot)}/${tot}`}});
    };
    run(0);
  };
}

function resources(){
  clearFcKey();
  const link=(u,t)=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
  const table=(h,r)=>`<div class="scroll card"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${r.map(x=>`<tr>${x.map(y=>`<td>${y}</td>`).join('')}</tr>`).join('')}</table></div>`;
  const pairsHsk3=[
    ['<b>Câu chữ 把</b>','Đưa tân ngữ xác định lên trước động từ để nhấn mạnh việc xử lý/làm thay đổi vị trí hoặc trạng thái của vật. Động từ bắt buộc có thành phần theo sau (bổ ngữ, 了, 着).',[['请把门关上。','Qǐng bǎ mén guān shàng.','Xin hãy đóng cửa lại.'],['我把书放在桌子上了。','Wǒ bǎ shū fàng zài zhuōzi shàng le.','Tôi để cuốn sách lên bàn rồi.']]],
    ['<b>Câu bị động 被</b>','Chủ ngữ là đối tượng chịu tác động: <b>A + 被 (+ B) + Động từ + Kết quả</b>. Thường dùng cho sự cố hoặc việc không mong muốn.',[['我的伞被别人拿走了。','Wǒ de sǎn bèi biérén ná zǒu le.','Ô của tôi bị người khác cầm đi mất rồi.'],['大衣被雨淋脏了。','Dàyī bèi yǔ lín zāng le.','Áo khoác bị mưa làm bẩn rồi.']]],
    ['<b>刚</b> vs <b>刚才</b>','<b>刚</b> là phó từ chỉ đứng ngay trước động từ (có thể thêm thời gian phía trước: 前天刚来); <b>刚才</b> là danh từ chỉ “vừa nãy” (đứng đầu câu hoặc sau chủ ngữ, dùng được với phủ định 刚才没去).',[['他上个月刚来中国。','Tā shàng ge yuè gāng lái Zhōngguó.','Anh ấy vừa mới tới Trung Quốc tháng trước.'],['刚才谁给你打电话了？','Gāngcái shéi gěi nǐ dǎ diànhuà le?','Vừa nãy ai gọi điện cho bạn thế?']]],
    ['<b>又</b> vs <b>再</b>','<b>又</b> dùng cho hành động lặp lại <b>đã xảy ra</b> (hoặc cấu trúc 又A又B); <b>再</b> dùng cho hành động lặp lại <b>ở tương lai</b> hoặc trình tự 先…再….',[['他昨天来了，今天又来了。','Tā zuótiān lái le, jīntiān yòu lái le.','Hôm qua anh ấy đến, hôm nay lại đến.'],['请再说一遍。','Qǐng zài shuō yí biàn.','Xin hãy nói lại một lượt nữa.']]],
    ['<b>才</b> vs <b>就</b>','<b>就</b> nhấn mạnh việc diễn ra <b>sớm, nhanh, thuận lợi</b> (đi với 了); <b>才</b> nhấn mạnh việc diễn ra <b>muộn, khó khăn</b> hoặc chỉ khi đủ điều kiện (không đi với 了 cuối câu).',[['他八点就来了。','Tā bā diǎn jiù lái le.','8 giờ anh ấy đã đến sớm rồi.'],['他十点才来。','Tā shí diǎn cái lái.','Mãi 10 giờ anh ấy mới đến.']]],
    ['<b>除了…以外</b><br>(都 vs 还/也)','Đi với <b>都</b> mang nghĩa <b>loại trừ</b> (“Trừ… ra, tất cả đều…”); đi với <b>还 / 也</b> mang nghĩa <b>bổ sung</b> (“Ngoài… ra, vẫn còn…”).',[['除了周日以外，我都上班。','Chúle Zhōurì yǐwài, wǒ dōu shàngbān.','Trừ Chủ nhật ra, ngày nào tôi cũng đi làm.'],['除了汉语以外，她还会英语。','Chúle Hànyǔ yǐwài, tā hái huì Yīngyǔ.','Ngoài tiếng Trung ra, cô ấy còn biết tiếng Anh.']]],
    ['<b>Bổ ngữ khả năng</b><br>(V得/不+K) vs <b>能/可以</b>','<b>Động từ + 得/不 + Kết quả</b> (听得懂, 看不完) nhấn mạnh điều kiện thực tế có đạt được kết quả hay không; <b>可以</b> thiên về xin phép.',[['作业太多，今天做不完。','Zuòyè tài duō, jīntiān zuò bu wán.','Bài tập nhiều quá, hôm nay làm không xuể.'],['老师讲得清楚，我听得懂。','Lǎoshī jiǎng de qīngchu, wǒ tīng de dǒng.','Thầy giảng rõ nên tôi nghe hiểu được.']]],
    ['<b>越来越…</b> vs <b>越 A 越 B</b>','<b>越来越 + Tính từ</b>: mức độ tự tăng dần theo thời gian (không thêm 很); <b>越 A 越 B</b>: B thay đổi tỷ lệ thuận theo điều kiện A.',[['天气越来越凉快了。','Tiānqì yuèláiyuè liángkuai le.','Thời tiết ngày càng mát mẻ rồi.'],['汉语越学越有意思。','Hànyǔ yuè xué yuè yǒuyìsi.','Tiếng Trung càng học càng thú vị.']]]
  ];
  const pairsHsk12=[
    ['<b>二</b> vs <b>两</b>','Dùng <b>两</b> trước lượng từ/đơn vị đếm; dùng <b>二</b> khi đếm số, số thứ tự, ngày tháng.',[['两个人','liǎng gè rén','2 người'],['二月','èryuè','tháng Hai']]],
    ['<b>不</b> vs <b>没</b>','Dùng <b>不</b> phủ định hiện tại/tương lai, thói quen hoặc ý chí; dùng <b>没</b> phủ định việc đã xảy ra hoặc sở hữu (有).',[['我不喝茶。','Wǒ bù hē chá.','Tôi không uống trà.'],['他没来。','Tā méi lái.','Anh ấy chưa đến.']]],
    ['<b>会</b> vs <b>能</b> vs <b>可以</b>','<b>会</b>: kỹ năng do học mà biết (hoặc “sẽ”); <b>能</b>: đủ năng lực/điều kiện; <b>可以</b>: được phép làm.',[['我会说汉语。','Wǒ huì shuō Hànyǔ.','Tôi biết nói tiếng Hán.'],['这里可以坐吗？','Zhèlǐ kěyǐ zuò ma?','Ngồi đây được không?']]],
    ['<b>一点儿</b> vs <b>有点儿</b>','<b>一点儿</b> đứng sau tính từ/động từ (“hơn một chút / một ít”); <b>有点儿</b> đứng trước tính từ (“hơi…”, thường mang ý chê).',[['便宜一点儿','piányi yìdiǎnr','rẻ hơn một chút'],['今天有点儿冷。','Jīntiān yǒudiǎnr lěng.','Hôm nay hơi lạnh.']]],
    ['<b>的</b> vs <b>得</b> vs <b>地</b>','<b>的</b> đứng trước danh từ (sở hữu/định ngữ); <b>得</b> đứng sau động từ nối bổ ngữ mức độ; <b>地</b> đứng sau tính từ làm trạng ngữ trước động từ.',[['我的书','wǒ de shū','sách của tôi'],['跑得很快','pǎo de hěn kuài','chạy rất nhanh'],['高兴地说','gāoxìng de shuō','vui vẻ nói']]],
    ['<b>还是</b> vs <b>或者</b>','Dùng <b>还是</b> trong câu hỏi lựa chọn (“hay là?”); dùng <b>或者</b> trong câu trần thuật (“hoặc là”).',[['你喝茶还是咖啡？','Nǐ hē chá háishi kāfēi?','Bạn uống trà hay cà phê?'],['今天或者明天','jīntiān huòzhě míngtiān','hôm nay hoặc ngày mai']]],
    ['<b>了</b> vs <b>过</b>','<b>了</b> báo hành động hoàn thành hoặc tình huống mới xuất hiện; <b>过</b> nhấn mạnh trải nghiệm đã từng có trong quá khứ.',[['下雨了。','Xiàyǔ le.','Trời mưa rồi.'],['我去过北京。','Wǒ qù guo Běijīng.','Tôi từng đi Bắc Kinh.']]],
    ['<b>怎么</b> vs <b>怎么样</b>','<b>怎么</b> đứng trước động từ hỏi cách thức/lý do; <b>怎么样</b> thường đứng cuối câu hỏi đánh giá/tình trạng (“như thế nào?”).',[['怎么去学校？','Zěnme qù xuéxiào?','Đến trường bằng cách nào?'],['今天天气怎么样？','Jīntiān tiānqì zěnmeyàng?','Thời tiết hôm nay thế nào?']]]
  ];
  const stripTags=s=>String(s||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
  const renderPairs=(arr,lv)=>table(['Cấu trúc / Cặp từ','Quy tắc phân biệt nhanh','Ví dụ thực tế (Bấm để nghe)'],arr.map(([pair,rule,exs])=>[`<div>${pair}</div><div style="margin-top:6px"><button type="button" class="ai-ask-btn" data-ask-gram="${esc(stripTags(pair))}" data-ask-desc="${esc(stripTags(rule))}" data-ask-lv="${lv}">Hỏi AI</button></div>`,rule,exs.map(([z,p,v])=>`<div style="margin-bottom:6px"><span class="zh" style="font-size:18px">${esc(z)}</span> <span class="py">${esc(p)}</span> — ${esc(v)} ${sayBtn(z)}</div>`).join('')]));

  app.innerHTML=`<h1>Tài liệu, Cẩm nang ngữ pháp & Chuẩn HSK 1 – 2 – 3</h1><p class="soft">Cập nhật theo chuẩn đề cương HSK 3.0 mới (công bố cuối 2025, áp dụng từ 2026). Hãy đối chiếu lịch thi cụ thể tại điểm thi trên trang chính thức trước khi đăng ký.</p>
  <h2>Bảng đối chiếu lộ trình HSK 1 → HSK 2 → HSK 3 (Chuẩn HSK 3.0 mới)</h2>
  ${table(['Cấp độ','Từ vựng tích lũy','Đặc điểm Pinyin & Chữ Hán','Trọng tâm bài thi'],[
    ['<b>HSK 1</b>','<b>300 từ</b> (Bài 1–17)','Có kèm Pinyin trên đề thi; nhận diện ~300 chữ cơ bản','Nghe & Đọc hiểu câu đơn, hội thoại giao tiếp hằng ngày'],
    ['<b>HSK 2</b>','<b>500 từ</b> (+200 từ · Bài 18–29)','Có Pinyin ở phần Đọc; bắt đầu thi <b>Viết (10 câu)</b>','60 câu · ~55 phút: Nghe 25 + Đọc 25 + Viết 10 (ghép bộ thủ & điền chữ theo Pinyin)'],
    ['<b>HSK 3</b>','<b>1.000 từ</b> (+500 từ · Bài 30–49)','<b>Bỏ hoàn toàn Pinyin</b>; nhận diện 655 chữ Hán, viết 250 chữ cốt lõi','Nghe hội thoại nhiều lượt + Đọc đoạn văn thuần chữ Hán + Viết sắp xếp câu & viết chữ Hán (kèm đánh giá khẩu ngữ tích hợp)']
  ])}
  <p class="soft">Đề cương gốc & Đăng ký dự thi: ${link('https://www.chinesetest.cn','chinesetest.cn')} · ${link('https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf','PDF Đề cương HSK 3.0 chính thức')}</p>

  <h2>Cẩm nang 8 cấu trúc & cặp từ trọng tâm cấp HSK 3</h2>
  ${renderPairs(pairsHsk3,3)}

  <h2>Cẩm nang 8 cặp ngữ pháp & từ vựng dễ nhầm nhất cấp HSK 1–2</h2>
  ${renderPairs(pairsHsk12,2)}

  <h2>Giáo trình và nguồn luyện thêm khuyên dùng</h2>${table(['Tài liệu / Nguồn học','Công dụng','Lưu ý khi học'],[
    ['<b>新HSK教程 1, 2, 3</b> (NXB FLTRP, chuẩn HSK 3.0)','Giáo trình chính thống bám sát danh mục 1.000 từ mới','Kết hợp song song với bài học 5 bước trên trang web này'],
    ['<b>Giáo trình chuẩn HSK 1, 2, 3</b> (bản tiếng Việt)','Giải thích ngữ pháp tiếng Việt chi tiết, bài đọc phong phú','Biên soạn theo khung 600 từ cũ nên cần học đủ 1.000 từ trên web'],
    ['Vở luyện viết ô Điền tự cách (田字格)','Tập viết tay 5–10 chữ mỗi ngày theo đúng 30 bộ thủ','Giúp vượt qua bước ngoặt bỏ Pinyin ở HSK 3 rất nhẹ nhàng'],
    [`${link('https://mandarinbean.com','Mandarin Bean')} · ${link('https://duchinese.net','Du Chinese')}`,'Luyện đọc & nghe truyện ngắn phân cấp HSK 1–3','Tắt Pinyin khi đọc bài cấp HSK 3 để rèn phản xạ mắt']])}
  <p class="soft" style="margin-top:14px">Giấy phép mã nguồn mở: Dữ liệu nét chữ theo <a href="vendor/stroke-data-LICENSE.txt" target="_blank">Arphic Public License</a>; thư viện Hanzi Writer theo <a href="vendor/hanzi-writer-LICENSE.txt" target="_blank">giấy phép MIT</a>.</p>`;
}

updateNavBadges=()=>{
  const hb=calcHabitStats();
  const sn=document.getElementById('sb-streak-num'), gt=document.getElementById('sb-goal-txt'), gb=document.getElementById('sb-goal-bar');
  if(sn)sn.textContent=String(hb.streak);
  if(gt){
    gt.textContent=hb.metToday?`✓ ${hb.todayPts}/${hb.goal}`:`${hb.todayPts}/${hb.goal}`;
    gt.classList.toggle('done-goal',hb.metToday);
  }
  if(gb){
    gb.style.width=`${Math.min(100,Math.round(hb.todayPts/hb.goal*100))}%`;
    gb.classList.toggle('done-goal',hb.metToday);
  }
  if(!L.length)return;
  const doneCnt=Object.keys(S.done).length, dueCnt=totalDueCount(), pct=Math.round(doneCnt/L.length*100);
  const nd=document.getElementById('nav-done'), nb=document.getElementById('nav-due'),
    pp=document.getElementById('sb-prog-pct'), pb=document.getElementById('sb-prog-bar');
  if(nd)nd.textContent=`${doneCnt}/${L.length}`;
  if(nb){nb.textContent=String(dueCnt);nb.hidden=!dueCnt}
  if(pp)pp.textContent=`${pct}%`;
  if(pb)pb.style.width=`${pct}%`;
};

const routes={'trang-chu':home,'lo-trinh':roadmap,'phat-am':pron,'on-tap':review,'tu-vung':vocab,'thi-thu':exam,'tai-lieu':resources};
function route(){
  clearFcKey();
  stopExamTimer();
  const h=location.hash.slice(1)||'trang-chu';
  ['wd','pd','habit-dlg','sync-dlg','pwa-dlg'].forEach(id=>document.getElementById(id)?.remove());
  const isLesson=/^bai-\d+$/.test(h), isMs=/^mini-test-\d+$/.test(h);
  const navKey=(isLesson||isMs)?'lo-trinh':(routes[h]?h:'trang-chu');
  $$('#nav a',document).forEach(a=>{
    const on=a.hash==='#'+navKey;
    a.classList.toggle('on',on);
    if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  const m=h.match(/^bai-(\d+)$/), mm=h.match(/^mini-test-(\d+)$/);
  if(m)lesson(+m[1]-1);
  else if(mm)milestoneTest(+mm[1]);
  else(routes[h]||home)();
  scrollTo(0,0);
}

/* ---- Hộp thoại Chuỗi ngày học (Streak), Sao lưu & Đồng bộ đa thiết bị, và Cài App PWA ---- */
function openHabitDialog(){
  let d=document.getElementById('habit-dlg');if(d)d.remove();
  const hb=calcHabitStats(), pct=Math.min(100,Math.round(hb.todayPts/hb.goal*100));
  d=document.createElement('dialog');d.id='habit-dlg';d.className='card wide-dlg';d.style.color='var(--ink)';
  d.innerHTML=`<div class="row" style="justify-content:space-between">
      <h3 style="margin:0">🔥 Chuỗi ngày học & Mục tiêu mỗi ngày</h3>
      <span class="badge">${hb.metToday?'✓ Đã hoàn thành hôm nay':`Hôm nay: ${hb.todayPts}/${hb.goal} điểm`}</span>
    </div>
    <p class="soft" style="margin:8px 0">Chuỗi hiện tại: <b style="color:var(--ink)">${hb.streak} ngày liên tiếp</b> · Kỷ lục cao nhất: <b style="color:var(--ink)">${hb.best} ngày</b></p>
    <div class="bar" style="margin:8px 0 10px"><i class="goal-fill ${hb.metToday?'done-goal':''}" style="width:${pct}%"></i></div>
    <div class="week-strip">${hb.week.map(x=>`<div class="day-pill ${x.met?'met':''} ${x.isToday?'today':''}"><span>${x.label}</span><span class="day-dot">${x.met?'✓':x.dayNum}</span><span>${x.pts}đ</span></div>`).join('')}</div>
    <div style="margin-top:14px">
      <label class="soft" style="display:block;margin-bottom:6px">Chọn mức mục tiêu hằng ngày (mỗi thẻ ôn/câu hỏi = +1đ, đặt câu AI = +3đ):</label>
      <div class="seg-tabs" style="width:100%;display:flex">
        ${[[10,'Nhẹ nhàng (10đ ~10p)'],[15,'Đều đặn (15đ ~15p)'],[30,'Tăng tốc (30đ ~30p)']].map(([g,lbl])=>`<button type="button" data-g="${g}" class="${hb.goal===g?'on':''}" style="flex:1">${lbl}</button>`).join('')}
      </div>
    </div>
    <div class="row" style="justify-content:flex-end;margin-top:16px"><button type="button" id="hb-close">Đóng</button></div>`;
  document.body.appendChild(d);d.showModal?d.showModal():d.setAttribute('open','');
  $$('[data-g]',d).forEach(btn=>btn.onclick=()=>{
    S.habit.goal=+btn.dataset.g||15;
    save();
    d.remove();
    if((location.hash.slice(1)||'trang-chu')==='trang-chu')home();
    openHabitDialog();
  });
  $('#hb-close',d).onclick=()=>d.remove();
}
document.getElementById('sb-habit-btn')?.addEventListener('click',openHabitDialog);

function buildBackupBundle(){
  normalizeState();
  return{
    app:'totrang99-hsk3',
    version:2,
    exportedAt:new Date().toISOString(),
    S,
    CFG,
    AI:getAiSnapshot()
  };
}
function downloadBackupFile(){
  const json=JSON.stringify(buildBackupBundle(),null,2);
  const blob=new Blob([json],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=`totrang99-hsk3-sao-luu-${localDateKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}
async function shareBackupFile(onStatus){
  const json=JSON.stringify(buildBackupBundle());
  const fname=`totrang99-hsk3-sao-luu-${localDateKey()}.json`;
  try{
    if(navigator.canShare){
      const file=new File([json],fname,{type:'application/json'});
      if(navigator.canShare({files:[file]})){
        await navigator.share({title:'Sao lưu tiến độ HSK 3 (totrang99)',files:[file]});
        onStatus?.('Đã chia sẻ tệp sao lưu thành công.');
        return;
      }
    }
    if(navigator.share){
      await navigator.share({title:'Mã đồng bộ HSK 3 (totrang99)',text:json});
      onStatus?.('Đã chia sẻ mã đồng bộ.');
      return;
    }
  }catch(e){
    if(e?.name==='AbortError')return;
  }
  downloadBackupFile();
  onStatus?.('Thiết bị không mở menu chia sẻ trực tiếp — hệ thống đã tải tệp sao lưu (.json) về máy.');
}
function restoreFromObject(raw,merge=true){
  if(!raw||typeof raw!=='object')throw new Error('Dữ liệu không hợp lệ');
  const incomingS=(raw.S&&typeof raw.S==='object')?raw.S:(raw.cards||raw.done?raw:null);
  if(!incomingS)throw new Error('Không tìm thấy dữ liệu tiến độ HSK trong tệp/mã này.');
  normalizeState();
  if(!merge){
    S={done:{},cards:{},log:[],milestones:{},steps:{},aiCards:[],habit:{goal:15,days:{},best:0},py:true,vi:true,dictPy:true,...incomingS};
    normalizeState();
  }else{
    Object.entries(incomingS.done||{}).forEach(([k,v])=>{S.done[k]=Math.max(+(S.done[k]||0),+v||0)});
    Object.entries(incomingS.milestones||{}).forEach(([k,v])=>{S.milestones[k]=Math.max(+(S.milestones[k]||0),+v||0)});
    Object.entries(incomingS.steps||{}).forEach(([k,st])=>{
      if(st&&typeof st==='object')S.steps[k]={...(S.steps[k]||{}),...st};
    });
    Object.entries(incomingS.cards||{}).forEach(([k,c])=>{
      if(!c||typeof c!=='object')return;
      const cur=S.cards[k];
      if(!cur||(+c.b||0)>(+cur.b||0))S.cards[k]={b:+c.b||0,due:+c.due||Date.now()};
    });
    if(Array.isArray(incomingS.aiCards)){
      incomingS.aiCards.forEach(c=>{
        if(!c||!c.z)return;
        const ex=S.aiCards.find(x=>x.z===c.z);
        if(!ex)S.aiCards.push(c);
        else if((+c.b||0)>(+ex.b||0)){ex.b=+c.b||0;ex.due=+c.due||Date.now()}
      });
    }
    if(incomingS.habit&&typeof incomingS.habit==='object'){
      if([10,15,30].includes(+incomingS.habit.goal))S.habit.goal=+incomingS.habit.goal;
      S.habit.best=Math.max(S.habit.best||0,+incomingS.habit.best||0);
      Object.entries(incomingS.habit.days||{}).forEach(([d,pts])=>{
        S.habit.days[d]=Math.max(+(S.habit.days[d]||0),+pts||0);
      });
    }
    if(Array.isArray(incomingS.log)){
      const seen=new Set(S.log.map(r=>`${r.d}|${r.lv}|${r.t}`));
      incomingS.log.forEach(r=>{const sig=`${r.d}|${r.lv}|${r.t}`;if(r&&!seen.has(sig)){seen.add(sig);S.log.push(r)}});
    }
  }
  if(raw.CFG&&typeof raw.CFG==='object'){
    Object.assign(CFG,raw.CFG);
    saveCfg();
    applyTheme(true);
  }
  if(raw.AI&&typeof raw.AI==='object'){
    applyAiSnapshot(raw.AI,merge);
  }
  calcHabitStats();
  save();
}
function importBackupFile(file,merge,cb){
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const parsed=JSON.parse(String(reader.result||''));
      restoreFromObject(parsed,merge);
      cb?.('✓ Đã đồng bộ thành công toàn bộ tiến độ, thẻ ôn, Streak và sổ tay Cô giáo AI!');
    }catch(err){
      cb?.('Tệp sao lưu không đúng định dạng JSON của trang web. Bạn hãy kiểm tra lại tệp nhé.');
    }
  };
  reader.onerror=()=>cb?.('Không đọc được tệp đã chọn.');
  reader.readAsText(file);
}
function openSyncDialog(){
  let d=document.getElementById('sync-dlg');if(d)d.remove();
  const hb=calcHabitStats(), doneCnt=Object.keys(S.done).length, cardCnt=Object.keys(S.cards).length, aiCnt=(S.aiCards||[]).length;
  d=document.createElement('dialog');d.id='sync-dlg';d.className='card wide-dlg';d.style.color='var(--ink)';
  d.innerHTML=`<h3>Sao lưu & Đồng bộ giữa Máy tính – Điện thoại</h3>
    <p class="soft" style="margin-bottom:10px">Dữ liệu hiện tại trên thiết bị này: <b>${doneCnt}/${L.length||49} bài</b> · <b>${cardCnt} thẻ từ</b> · <b>${aiCnt} câu sổ tay AI</b> · <b>🔥 Chuỗi ${hb.streak} ngày</b>.</p>
    <div class="sync-grid">
      <button type="button" class="primary" id="sy-dl">⬇ Tải tệp sao lưu (.json)</button>
      <button type="button" id="sy-share">📤 Gửi qua Zalo / AirDrop</button>
      <button type="button" class="jade-btn" id="sy-up">📂 Nhập từ tệp sao lưu</button>
    </div>
    <input id="sy-file" type="file" accept=".json,application/json" hidden>
    <label class="row soft" style="margin:6px 0 12px;cursor:pointer">
      <input id="sy-merge" type="checkbox" checked style="width:auto;padding:0">
      <span><b>Gộp thông minh</b> (giữ điểm cao nhất & gộp thẻ ôn của cả 2 máy, không lo mất bài mới học)</span>
    </label>
    <details>
      <summary style="cursor:pointer;font-weight:600;font-size:14px">Hoặc sao chép / dán mã đồng bộ dạng chữ</summary>
      <div style="margin-top:8px">
        <textarea id="sy-code" rows="3" style="width:100%;font-size:13px" placeholder="Bấm “Sao chép mã” ở máy cũ rồi dán mã vào đây trên máy mới…"></textarea>
        <div class="row" style="margin-top:8px">
          <button type="button" id="sy-copy" class="say">Sao chép mã của máy này</button>
          <button type="button" id="sy-paste" class="say primary">Nạp mã vừa dán</button>
        </div>
      </div>
    </details>
    <p id="sy-msg" class="soft" style="margin:10px 0 0;color:var(--jade);font-weight:600" aria-live="polite"></p>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" id="sy-close">Đóng</button></div>`;
  document.body.appendChild(d);d.showModal?d.showModal():d.setAttribute('open','');
  const msgEl=$('#sy-msg',d), isMerge=()=>$('#sy-merge',d).checked;
  const setMsg=(m,err=false)=>{msgEl.style.color=err?'var(--red)':'var(--jade)';msgEl.textContent=m};
  $('#sy-dl',d).onclick=()=>{downloadBackupFile();setMsg('✓ Đã tải tệp sao lưu (.json) về máy!')};
  $('#sy-share',d).onclick=()=>shareBackupFile(m=>setMsg(m));
  $('#sy-up',d).onclick=()=>$('#sy-file',d).click();
  $('#sy-file',d).onchange=e=>{
    const f=e.target.files?.[0];if(!f)return;
    importBackupFile(f,isMerge(),m=>{
      const bad=m.startsWith('Tệp')||m.startsWith('Không');
      setMsg(m,bad);
      if(!bad){const h=location.hash.slice(1)||'trang-chu';(routes[h]||route)()}
    });
  };
  $('#sy-copy',d).onclick=()=>{
    const t=$('#sy-code',d);
    t.value=JSON.stringify(buildBackupBundle());
    t.select();
    navigator.clipboard?.writeText(t.value).then(()=>setMsg('✓ Đã sao chép mã đồng bộ vào bộ nhớ tạm!'),()=>setMsg('Hãy sao chép đoạn mã vừa hiện trong ô.'));
  };
  $('#sy-paste',d).onclick=()=>{
    try{
      const parsed=JSON.parse($('#sy-code',d).value.trim());
      restoreFromObject(parsed,isMerge());
      setMsg('✓ Đã nạp mã đồng bộ thành công!');
      const h=location.hash.slice(1)||'trang-chu';
      if(routes[h])routes[h]();
    }catch(e){
      setMsg('Mã đồng bộ chưa đúng hoặc bị cắt thiếu. Bạn hãy dán đầy đủ mã JSON nhé.',true);
    }
  };
  $('#sy-close',d).onclick=()=>d.remove();
}
document.getElementById('sync-btn')?.addEventListener('click',openSyncDialog);
document.getElementById('sb-sync-open')?.addEventListener('click',openSyncDialog);

/* ---- PWA: Đăng ký Service Worker ngoại tuyến & Cài ứng dụng ra màn hình chính ---- */
let deferredPwaPrompt=null, swReady=false;
const isStandaloneApp=()=>window.matchMedia?.('(display-mode: standalone)').matches||window.navigator.standalone===true;
function syncPwaBtnUi(){
  const btn=document.getElementById('pwa-btn');
  if(btn)btn.hidden=isStandaloneApp();
}
syncPwaBtnUi();
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();
  deferredPwaPrompt=e;
  syncPwaBtnUi();
});
window.addEventListener('appinstalled',()=>{
  deferredPwaPrompt=null;
  syncPwaBtnUi();
});
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('sw.js').then(reg=>{
      swReady=true;
      setTimeout(()=>{
        reg.active?.postMessage({type:'WARM_STROKES'});
        navigator.serviceWorker.controller?.postMessage({type:'WARM_STROKES'});
      },3000);
    }).catch(()=>{});
  });
}
function openPwaDialog(){
  let d=document.getElementById('pwa-dlg');if(d)d.remove();
  const ua=navigator.userAgent||'';
  const isIOS=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const isAndroid=/Android/i.test(ua);
  d=document.createElement('dialog');d.id='pwa-dlg';d.className='card wide-dlg';d.style.color='var(--ink)';
  d.innerHTML=`<h3>📱 Cài “Từ số 0 đến HSK 3” thành Ứng dụng</h3>
    <p class="soft">Sau khi ghim ra màn hình chính, ứng dụng mở <b>toàn màn hình không vướng thanh địa chỉ</b> và vẫn xem được <b>1.000 từ vựng, bài học & tập viết 727 chữ Hán ngay cả khi mất mạng</b> ${swReady?'<span class="badge">✓ Bộ đệm Offline đã sẵn sàng</span>':''}.</p>
    ${isStandaloneApp()?'<div class="notice-box">🎉 Bạn đang mở trang web ở chế độ Ứng dụng độc lập (PWA) rồi!</div>':isIOS?`
      <div class="pwa-steps">
        <div><b>Cách cài trên iPhone / iPad (trình duyệt Safari):</b></div>
        <div>1. Bấm nút <b>Chia sẻ</b> (biểu tượng ô vuông có mũi tên hướng lên <b>↑</b>) ở thanh công cụ Safari.</div>
        <div>2. Cuộn xuống chọn <b>“Thêm vào MH chính”</b> (<i>Add to Home Screen</i>).</div>
        <div>3. Bấm <b>“Thêm”</b> ở góc phải trên cùng là biểu tượng HSK 3 xuất hiện ngay ngoài màn hình!</div>
      </div>
    `:isAndroid?`
      <div class="pwa-steps">
        <div><b>Cách cài trên điện thoại Android (Chrome):</b></div>
        <div>1. Bấm biểu tượng menu <b>⋮</b> (3 chấm góc trên bên phải trình duyệt).</div>
        <div>2. Chọn <b>“Thêm vào màn hình chính”</b> hoặc <b>“Cài đặt ứng dụng”</b>.</div>
      </div>
    `:`
      <div class="pwa-steps">
        <div><b>Cách cài trên Máy tính hoặc Điện thoại:</b></div>
        <div>• <b>Trên Chrome / Edge máy tính:</b> Bấm biểu tượng <b>Cài đặt ứng dụng</b> nằm ở bên phải thanh địa chỉ URL.</div>
        <div>• <b>Trên iPhone / iPad:</b> Mở <b>totrang99.vercel.app</b> bằng Safari → bấm <b>Chia sẻ ↑</b> → chọn <b>Thêm vào MH chính</b>.</div>
      </div>
    `}
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" id="pwa-x" class="primary">Đã hiểu</button></div>`;
  document.body.appendChild(d);d.showModal?d.showModal():d.setAttribute('open','');
  $('#pwa-x',d).onclick=()=>d.remove();
}
async function triggerPwaInstall(){
  if(deferredPwaPrompt){
    deferredPwaPrompt.prompt();
    try{await deferredPwaPrompt.userChoice}catch(e){}
    deferredPwaPrompt=null;
    syncPwaBtnUi();
  }else{
    openPwaDialog();
  }
}
document.getElementById('pwa-btn')?.addEventListener('click',triggerPwaInstall);

/* ---- Bộ xử lý định dạng câu trả lời Cô giáo AI & Luồng SSE dùng chung ---- */
const aiInlineFmt=str=>esc(str).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');

function extractZhForAudio(raw){
  const linesArr=String(raw||'').split('\n');
  const zhParts=[];
  for(const ln of linesArr){
    const m=ln.match(/^(?:🇨🇳\s*)?(?:Chữ Hán|Tiếng Trung)\s*[:：]\s*(.+)$/i);
    if(m){
      const onlyZh=m[1].replace(/[A-Za-zÀ-ỹ0-9()[\]]+/g,' ').trim();
      if(/[\u4e00-\u9fff]/.test(onlyZh))zhParts.push(m[1].trim());
    }
  }
  if(zhParts.length)return zhParts.join(' ');
  const fallback=(String(raw||'').match(/[\u4e00-\u9fff][，。！？、；：,\s\u4e00-\u9fff]{0,80}/g)||[]).join(' ').trim();
  return fallback.slice(0,120);
}

function extractSavableAiCard(raw){
  const linesArr=String(raw||'').split('\n').map(x=>x.trim()).filter(Boolean);
  let fixBody='', mainZh='', mainPy='', mainVi='';
  for(const ln of linesArr){
    let m;
    if((m=ln.match(/^(?:✏️\s*)?Sửa(?:\s+câu|\s+lỗi)?\s*[:：]\s*(.+)$/i)))fixBody=m[1].trim();
    else if((m=ln.match(/^(?:🇨🇳\s*)?Chữ Hán\s*[:：]\s*(.+)$/i))&&!mainZh)mainZh=m[1].replace(/\*\*/g,'').trim();
    else if((m=ln.match(/^(?:🔤\s*)?Pinyin\s*[:：]\s*(.+)$/i))&&!mainPy)mainPy=m[1].replace(/\*\*/g,'').trim();
    else if((m=ln.match(/^(?:🇻🇳\s*)?Nghĩa(?:\s+Việt|\s+tiếng\s+Việt)?\s*[:：]\s*(.+)$/i))&&!mainVi)mainVi=m[1].replace(/\*\*/g,'').trim();
  }
  let fixZh='', fixPy='', fixNote='';
  if(fixBody&&/[\u4e00-\u9fff]{2,}/.test(fixBody)&&!/đều đúng ngữ pháp|không có lỗi/i.test(fixBody)){
    const cleanFix=fixBody.replace(/\*\*/g,'');
    const zm=cleanFix.match(/([\u4e00-\u9fff][\u4e00-\u9fff0-9，。！？、；：“”‘’\s]*)/);
    if(zm)fixZh=zm[1].trim();
    const pm=cleanFix.match(/\(([^)]*[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][^)]*)\)/);
    if(pm)fixPy=pm[1].trim();
    const parts=cleanFix.split(/\s*[—–]\s*|\s+-\s+/);
    if(parts.length>1)fixNote=parts.slice(1).join(' — ').trim();
  }
  if(fixZh){
    const sameAsMain=mainZh&&stripPunct(fixZh)===stripPunct(mainZh);
    return{
      z:sameAsMain?mainZh:fixZh,
      p:sameAsMain?(mainPy||fixPy):fixPy,
      v:sameAsMain?(mainVi||fixNote||'Câu đã sửa'):(fixNote||mainVi||'Câu Cô giáo AI đã sửa'),
      note:(sameAsMain&&fixNote&&fixNote!==mainVi)?fixNote:(sameAsMain?'':'Sổ tay câu sai Cô giáo AI sửa'),
      isFix:true
    };
  }
  if(mainZh&&/[\u4e00-\u9fff]/.test(mainZh)){
    return{z:mainZh,p:mainPy,v:mainVi||'Mẫu câu Cô giáo AI',note:'',isFix:false};
  }
  return null;
}

function formatAiBotHtml(raw,withTools=true){
  const linesArr=String(raw||'').split('\n');
  const out=[];
  for(const rawLn of linesArr){
    const ln=rawLn.trim();
    if(!ln)continue;
    let m;
    if((m=ln.match(/^(?:🏆\s*)?Điểm(?:\s+phản\s+xạ)?\s*[:：]\s*(.+)$/i))){
      out.push(`<div class="ai-line-score">🏆 <b>Điểm phản xạ:</b> ${aiInlineFmt(m[1])}</div>`);
    }else if((m=ln.match(/^(?:🎯\s*)?Đánh\s+giá\s*[:：]\s*(.+)$/i))){
      out.push(`<div class="ai-line-score">🎯 <b>Đánh giá:</b> ${aiInlineFmt(m[1])}</div>`);
    }else if((m=ln.match(/^(?:✅\s*)?Điểm\s+làm\s+tốt\s*[:：]\s*(.+)$/i))){
      out.push(`<div class="ai-line-good">✅ <b>Điểm làm tốt:</b> ${aiInlineFmt(m[1])}</div>`);
    }else if((m=ln.match(/^(?:✏️\s*)?Sửa(?:\s+câu|\s+lỗi)?\s*[:：]\s*(.+)$/i))){
      out.push(`<div class="ai-line-fix"><b>✏️ Sửa câu:</b> ${aiInlineFmt(m[1])}</div>`);
    }else if((m=ln.match(/^(?:🇨🇳\s*)?Chữ Hán\s*[:：]\s*(.+)$/i))){
      out.push(`<div class="ai-line-zh" lang="zh">${aiInlineFmt(m[1])}</div>`);
    }else if((m=ln.match(/^(?:🔤\s*)?Pinyin\s*[:：]\s*(.+)$/i))){
      out.push(`<div class="ai-line-py">${aiInlineFmt(m[1])}</div>`);
    }else if((m=ln.match(/^(?:🇻🇳\s*)?Nghĩa(?:\s+Việt|\s+tiếng\s+Việt)?\s*[:：]\s*(.+)$/i))){
      out.push(`<div class="ai-line-vi">${aiInlineFmt(m[1])}</div>`);
    }else if((m=ln.match(/^(?:💡\s*)?Gợi ý(?:\s+đáp)?\s*[:：]\s*(.+)$/i))){
      out.push(`<div class="ai-line-tip"><b>💡 Gợi ý:</b> ${aiInlineFmt(m[1])}</div>`);
    }else{
      out.push(`<div class="ai-line-plain">${aiInlineFmt(ln)}</div>`);
    }
  }
  if(withTools){
    const zh=extractZhForAudio(raw);
    const card=extractSavableAiCard(raw);
    if(zh||card){
      const shortZh=(zh||card?.z||'').replace(/\s+/g,'').slice(0,48);
      const saved=card&&(S.aiCards||[]).some(c=>c&&c.z===card.z);
      out.push(`<div class="ai-msg-tools">${zh?`<button type="button" class="say" data-say="${esc(zh)}">Nghe câu</button><button type="button" class="say" data-pron="${esc(shortZh)}" data-vi="Đọc lại theo câu của Giáo viên AI">Đọc thử</button>`:''}${card?`<button type="button" class="ai-save-btn ${saved?'saved':''}" data-save-z="${esc(card.z)}" data-save-p="${esc(card.p)}" data-save-v="${esc(card.v)}" data-save-note="${esc(card.note)}">${saved?'✓ Đã lưu thẻ ôn':(card.isFix?'+ Lưu câu sửa vào Ôn tập':'+ Lưu thẻ ôn')}</button>`:''}</div>`);
    }
  }
  return out.join('');
}

async function streamAiRequest(payload,{signal,onText,onId}={}){
  const resp=await fetch('/api/chat',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    signal,
    body:JSON.stringify(payload)
  });
  const ctype=(resp.headers.get('content-type')||'').toLowerCase();
  if(!resp.ok){
    let errMsg='';
    if(ctype.includes('application/json')){
      const j=await resp.json().catch(()=>({}));
      errMsg=j.error||'';
    }
    if(!errMsg){
      errMsg=(resp.status===404||resp.status===501)
        ?'Máy chủ tĩnh nội bộ không chạy Serverless API. Trên bản trực tuyến totrang99.vercel.app, Cô giáo AI sẽ chấm và trả lời trực tiếp bằng GEMINI_API_KEY của bạn!'
        :`Không gọi được Giáo viên AI (mã ${resp.status}). Bạn hãy thử lại sau giây lát nhé.`;
    }
    throw new Error(errMsg);
  }
  if(!resp.body||!ctype.includes('text/event-stream')){
    throw new Error('Phản hồi từ máy chủ không đúng định dạng luồng trực tiếp (SSE).');
  }
  const reader=resp.body.getReader();
  const decoder=new TextDecoder();
  let buf='';
  const handleLine=line=>{
    const tr=line.trim();
    if(!tr.startsWith('data:'))return;
    const raw=tr.slice(5).trim();
    if(!raw||raw==='[DONE]')return;
    let obj;
    try{obj=JSON.parse(raw)}catch(e){return}
    if(obj.id&&typeof obj.id==='string')onId?.(obj.id);
    if(obj.t)onText?.(obj.t);
    if(obj.err)throw new Error(obj.err);
  };
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    buf+=decoder.decode(value,{stream:true});
    const linesArr=buf.split('\n');
    buf=linesArr.pop()||'';
    for(const ln of linesArr)handleLine(ln);
  }
  buf+=decoder.decode();
  if(buf.trim()){
    for(const ln of buf.split('\n'))handleLine(ln);
  }
}

/* Bấm nút "Hỏi AI" trên từ vựng / ngữ pháp & nút "+ Lưu thẻ ôn" dưới tin nhắn AI */
document.addEventListener('click',e=>{
  const saveBtn=e.target.closest('[data-save-z]');
  if(saveBtn){
    const lvSelEl=document.getElementById('ai-level');
    const res=saveAiNoteCard({
      z:saveBtn.dataset.saveZ,
      p:saveBtn.dataset.saveP||'',
      v:saveBtn.dataset.saveV||'',
      note:saveBtn.dataset.saveNote||'',
      level:lvSelEl?+lvSelEl.value:2
    });
    if(res){
      saveBtn.textContent='✓ Đã lưu thẻ ôn';
      saveBtn.classList.add('saved');
    }
    return;
  }
  const askWordBtn=e.target.closest('[data-ask-word]');
  if(askWordBtn&&askAiTutor){
    const w=W.find(x=>x.id===askWordBtn.dataset.askWord);
    if(w){
      askAiTutor({
        level:w.level,
        prompt:`Giải thích ngắn gọn cách dùng từ “${w.z}” (${w.p} — nghĩa: ${w.v}${w.h?`, Hán Việt: ${w.h}`:''}), đặt 2 câu ví dụ sát trình độ HSK ${w.level} và lưu ý từ dễ nhầm nếu có.`
      });
    }
    return;
  }
  const askGramBtn=e.target.closest('[data-ask-gram]');
  if(askGramBtn&&askAiTutor){
    const title=askGramBtn.dataset.askGram||'', desc=askGramBtn.dataset.askDesc||'', lv=+askGramBtn.dataset.askLv||2;
    askAiTutor({
      level:lv,
      prompt:`Giảng dễ hiểu điểm ngữ pháp “${title}”${desc?` (${desc})`:''}, cho 2 câu ví dụ thực tế cấp HSK ${lv} và lưu ý lỗi người Việt hay mắc.`
    });
  }
});
fetch('data/lessons.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{
  L=d;
  L.forEach((l,i)=>l.words.forEach(([z,p,v,h])=>{
    W.push({z,p,v,h,lesson:i,level:l.level,id:z+'|'+p+'|'+i});
    if(z.length===1&&!CHAR_PY[z])CHAR_PY[z]=basePy(p);
  }));
  L.forEach(l=>{
    const collect=seg=>seg.forEach(([t,p])=>{if(t.length===1&&p&&!CHAR_PY[t])CHAR_PY[t]=basePy(p)});
    l.dialog.forEach(d=>collect(d[1]));
    l.grammar.forEach(g=>g.x.forEach(([seg])=>collect(seg)));
  });
  updateNavBadges();
  addEventListener('hashchange',route);route();
}).catch(()=>{app.innerHTML='<div class="card"><p>Không tải được dữ liệu bài học. Nếu bạn mở tệp trực tiếp từ máy, hãy chạy máy chủ tĩnh (ví dụ <code>python3 -m http.server 8126</code> trong thư mục <code>public</code>) hoặc mở đường dẫn trên Vercel.</p></div>'});

/* ---- Bong bóng Chat Giáo viên tiếng Trung AI (Gemini Streaming) ---- */
{
  const SCENARIOS={
    tutor:{
      sub:'Hỏi đáp từ vựng, sửa câu & ngữ pháp',
      greet:'🇨🇳 Chữ Hán: 你好！我是你的汉语老师。今天想练习什么？\n🔤 Pinyin: Nǐ hǎo! Wǒ shì nǐ de Hànyǔ lǎoshī. Jīntiān xiǎng liànxí shénme?\n🇻🇳 Nghĩa: Xin chào! Cô là giáo viên tiếng Trung của bạn. Hôm nay bạn muốn luyện nội dung gì nào?',
      chips:['Phân biệt 不 và 没','Sửa câu: 我很喜欢吃中国菜','Đặt câu với 把','Hỏi bài đang học']
    },
    shop:{
      sub:'Đóng vai: Chủ cửa hàng bán quần áo',
      greet:'🇨🇳 Chữ Hán: 欢迎光临！你想买什么衣服？随便看看吧！\n🔤 Pinyin: Huānyíng guānglín! Nǐ xiǎng mǎi shénme yīfu? Suíbiàn kànkan ba!\n🇻🇳 Nghĩa: Chào mừng quý khách! Bạn muốn mua quần áo gì? Cứ tự nhiên xem nhé!\n💡 Gợi ý đáp: 我想买一件衬衫 (Wǒ xiǎng mǎi yí jiàn chènshān — Tôi muốn mua 1 chiếc áo sơ mi)',
      chips:['我想买一件衬衫。','这件多少钱？','太贵了，便宜一点儿吧！','可以试一下吗？']
    },
    taxi:{
      sub:'Đóng vai: Bác tài xế taxi Bắc Kinh',
      greet:'🇨🇳 Chữ Hán: 你好，请上车！请问你要去哪儿？\n🔤 Pinyin: Nǐ hǎo, qǐng shàng chē! Qǐngwèn nǐ yào qù nǎr?\n🇻🇳 Nghĩa: Xin chào, mời lên xe! Cho hỏi bạn muốn đi đâu?\n💡 Gợi ý đáp: 师傅，我去机场 (Shīfu, wǒ qù jīchǎng — Bác tài ơi, cho tôi đi sân bay)',
      chips:['师傅，我去北京机场。','大概需要多长时间？','请开快一点儿。','多少钱？我用手机付。']
    },
    food:{
      sub:'Đóng vai: Nhân viên phục vụ nhà hàng',
      greet:'🇨🇳 Chữ Hán: 欢迎光临！请问几位？这是菜单，你想点什么菜？\n🔤 Pinyin: Huānyíng guānglín! Qǐngwèn jǐ wèi? Zhè shì càidān, nǐ xiǎng diǎn shénme cài?\n🇻🇳 Nghĩa: Chào mừng quý khách! Cho hỏi đi mấy người ạ? Đây là thực đơn, bạn muốn gọi món gì?\n💡 Gợi ý đáp: 两位，我要一碗牛肉面 (Liǎng wèi, wǒ yào yì wǎn niúròumiàn — 2 người, cho tôi 1 bát mì bò)',
      chips:['两位，我想看一下菜单。','我要一碗牛肉面，不要太辣。','请给我一杯冰水。','服务员，买单！']
    },
    interview:{
      sub:'Đóng vai: Nhà tuyển dụng phỏng vấn',
      greet:'🇨🇳 Chữ Hán: 你好，请坐！先用汉语简单介绍一下你自己吧。\n🔤 Pinyin: Nǐ hǎo, qǐng zuò! Xiān yòng Hànyǔ jiǎndān jièshào yíxià nǐ zìjǐ ba.\n🇻🇳 Nghĩa: Xin chào, mời ngồi! Trước tiên bạn hãy tự giới thiệu ngắn gọn về bản thân bằng tiếng Trung nhé.\n💡 Gợi ý đáp: 你好，我叫…，我学汉语一年了 (Nǐ hǎo, wǒ jiào…, wǒ xué Hànyǔ yì nián le)',
      chips:['你好！我来自越南，今年二十二岁。','我学汉语已经一年多了。','我喜欢跟中国人交流。','请问上班时间是怎么安排的？']
    },
    friend:{
      sub:'Đóng vai: Tiểu Minh — bạn mới quen',
      greet:'🇨🇳 Chữ Hán: 嗨，你好！我叫小明。很高兴认识你，你平时喜欢做什么？\n🔤 Pinyin: Hāi, nǐ hǎo! Wǒ jiào Xiǎomíng. Hěn gāoxìng rènshi nǐ, nǐ píngshí xǐhuan zuò shénme?\n🇻🇳 Nghĩa: Chào bạn! Mình tên là Tiểu Minh. Rất vui được làm quen, lúc rảnh bạn thích làm gì?\n💡 Gợi ý đáp: 我喜欢听音乐和看电影 (Wǒ xǐhuan tīng yīnyuè hé kàn diànyǐng)',
      chips:['你好小明！我喜欢听音乐和旅游。','这个周末你有什么打算？','今天天气真不错！','你平时怎么学外语？']
    }
  };

  const fab=document.getElementById('ai-fab'),
    panel=document.getElementById('ai-panel'),
    closeBtn=document.getElementById('ai-close-btn'),
    voiceBtn=document.getElementById('ai-voice-btn'),
    pyBtn=document.getElementById('ai-py-btn'),
    clearBtn=document.getElementById('ai-clear-btn'),
    scSel=document.getElementById('ai-scenario'),
    lvSel=document.getElementById('ai-level'),
    roleBarEl=document.getElementById('ai-role-bar'),
    roleTurnsEl=document.getElementById('ai-role-turns'),
    scoreBtnEl=document.getElementById('ai-score-btn'),
    subEl=document.getElementById('ai-sub'),
    msgsEl=document.getElementById('ai-msgs'),
    voiceBarEl=document.getElementById('ai-voice-bar'),
    sttLangBtn=document.getElementById('ai-stt-lang'),
    liveTextEl=document.getElementById('ai-live-text'),
    stopTtsBtn=document.getElementById('ai-stop-tts'),
    pttBtn=document.getElementById('ai-ptt-btn'),
    pttLabelEl=document.getElementById('ai-ptt-label'),
    chipsEl=document.getElementById('ai-chips'),
    formEl=document.getElementById('ai-form'),
    inputEl=document.getElementById('ai-input'),
    micBtnEl=document.getElementById('ai-mic-btn'),
    sendBtnEl=document.getElementById('ai-send-btn');

  if(fab&&panel){
    let aiState={open:false,showPy:true,voiceMode:false,sttLang:'zh-CN',scenario:'tutor',level:2,threads:{}};
    try{
      const saved=JSON.parse(localStorage.getItem(AI_KEY)||'{}');
      if(saved&&typeof saved==='object'){
        if(typeof saved.showPy==='boolean')aiState.showPy=saved.showPy;
        if(typeof saved.voiceMode==='boolean')aiState.voiceMode=saved.voiceMode;
        if(saved.sttLang==='vi-VN'||saved.sttLang==='zh-CN')aiState.sttLang=saved.sttLang;
        if(saved.scenario&&SCENARIOS[saved.scenario])aiState.scenario=saved.scenario;
        if([1,2,3].includes(Number(saved.level)))aiState.level=Number(saved.level);
        if(saved.threads&&typeof saved.threads==='object')aiState.threads=saved.threads;
      }
    }catch(e){}

    const saveAi=()=>{
      try{
        localStorage.setItem(AI_KEY,JSON.stringify({
          showPy:aiState.showPy,
          voiceMode:aiState.voiceMode,
          sttLang:aiState.sttLang,
          scenario:aiState.scenario,
          level:aiState.level,
          threads:aiState.threads
        }));
      }catch(e){}
    };

    getAiSnapshot=()=>({
      showPy:aiState.showPy,
      voiceMode:aiState.voiceMode,
      sttLang:aiState.sttLang,
      scenario:aiState.scenario,
      level:aiState.level,
      threads:aiState.threads
    });
    applyAiSnapshot=(snap,merge=true)=>{
      if(!snap||typeof snap!=='object')return;
      if(typeof snap.showPy==='boolean')aiState.showPy=snap.showPy;
      if(typeof snap.voiceMode==='boolean')aiState.voiceMode=snap.voiceMode;
      if(snap.sttLang==='vi-VN'||snap.sttLang==='zh-CN')aiState.sttLang=snap.sttLang;
      if(snap.scenario&&SCENARIOS[snap.scenario])aiState.scenario=snap.scenario;
      if([1,2,3].includes(+snap.level))aiState.level=+snap.level;
      if(snap.threads&&typeof snap.threads==='object'){
        if(!merge)aiState.threads=snap.threads;
        else{
          Object.entries(snap.threads).forEach(([k,th])=>{
            if(!th||!Array.isArray(th.msgs))return;
            const cur=aiState.threads[k];
            if(!cur||!Array.isArray(cur.msgs)||cur.msgs.length<th.msgs.length)aiState.threads[k]=th;
          });
        }
      }
      saveAi();
      syncPyUi();
      syncVoiceUi();
      renderThread();
    };

    const getThread=sc=>{
      if(!aiState.threads[sc]||!Array.isArray(aiState.threads[sc].msgs)){
        aiState.threads[sc]={id:'',msgs:[]};
      }
      return aiState.threads[sc];
    };

    const currentLessonDetails=()=>{
      const m=(location.hash||'').slice(1).match(/^bai-(\d+)$/);
      if(!m)return{title:'',words:'',grammar:''};
      const idx=+m[1]-1;
      const item=L[idx];
      if(!item)return{title:'',words:'',grammar:''};
      const lws=W.filter(w=>w.lesson===idx);
      return{
        title:`Bài ${idx+1} (HSK ${item.level}): ${item.title}`,
        words:lws.map(w=>`${w.z} (${w.p}: ${w.v})`).join(', '),
        grammar:item.grammar.map(g=>g.p).join('; ')
      };
    };

    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    let activeAbort=null,chatRec=null,chatListening=false,lastVoiceText='',holdTimer=null,didHold=false;

    const setLiveStatus=(text,isListening=false)=>{
      if(!liveTextEl)return;
      liveTextEl.textContent=text;
      liveTextEl.classList.toggle('listening',!!isListening);
    };

    const setTtsSpeaking=on=>{
      if(stopTtsBtn)stopTtsBtn.hidden=!on;
      if(!chatListening&&aiState.voiceMode){
        setLiveStatus(on?'🔊 Cô giáo đang đọc… (chạm mic để nói xen)':'Chạm hoặc giữ nút mic để nói…',false);
      }
    };

    const stopAiSpeech=()=>{
      stopSpeech();
      setTtsSpeaking(false);
    };

    const speakAiReply=rawText=>{
      if(!aiState.voiceMode)return;
      const zh=extractZhForAudio(rawText);
      if(!zh)return;
      setTtsSpeaking(true);
      say(zh,undefined,()=>setTtsSpeaking(false));
    };

    const syncVoiceUi=()=>{
      if(voiceBtn){
        voiceBtn.textContent=aiState.voiceMode?'Thoại: Bật':'Thoại: Tắt';
        voiceBtn.classList.toggle('on-jade',aiState.voiceMode);
        voiceBtn.classList.toggle('off',!aiState.voiceMode);
        voiceBtn.setAttribute('aria-pressed',String(aiState.voiceMode));
      }
      if(voiceBarEl)voiceBarEl.hidden=!aiState.voiceMode;
      if(sttLangBtn){
        sttLangBtn.textContent=aiState.sttLang==='vi-VN'?'🇻🇳 Việt':'🇨🇳 Trung';
      }
      if(pttBtn){
        pttBtn.disabled=!SR;
        if(!SR&&pttLabelEl)pttLabelEl.textContent='Trình duyệt chưa hỗ trợ mic';
      }
      if(aiState.voiceMode&&!SR){
        setLiveStatus('Trình duyệt chưa hỗ trợ thu âm (vẫn tự đọc tiếng AI).',false);
      }else if(aiState.voiceMode&&!chatListening){
        setLiveStatus('Chạm hoặc giữ nút mic để nói…',false);
      }
    };

    const stopVoiceCapture=(abortOnly=false)=>{
      if(!chatRec)return;
      try{abortOnly?chatRec.abort():chatRec.stop()}catch(e){}
    };

    const startVoiceCapture=({autoSend=false}={})=>{
      if(!SR)return;
      if(chatListening){stopVoiceCapture(false);return}
      stopAiSpeech();
      if(activeAbort){activeAbort.abort();activeAbort=null}
      lastVoiceText='';
      try{
        chatRec=new SR();
        chatRec.lang=aiState.sttLang||'zh-CN';
        chatRec.interimResults=true;
        chatRec.maxAlternatives=1;
      }catch(e){
        setLiveStatus('Không khởi tạo được micro trên trình duyệt này.',false);
        return;
      }
      chatListening=true;
      micBtnEl?.classList.add('mic-pulse');
      pttBtn?.classList.add('listening');
      pttBtn?.setAttribute('aria-pressed','true');
      if(pttLabelEl)pttLabelEl.textContent='Đang nghe… (thả hoặc bấm để gửi)';
      if(micBtnEl)micBtnEl.title='Đang nghe… (bấm để dừng)';
      setLiveStatus(aiState.sttLang==='vi-VN'?'Đang nghe tiếng Việt…':'Đang nghe tiếng Trung…',true);

      chatRec.onresult=ev=>{
        let finalStr='',interimStr='';
        for(let i=0;i<(ev.results?.length||0);i++){
          const r=ev.results[i];
          const t=r?.[0]?.transcript||'';
          if(r?.isFinal)finalStr+=t;
          else interimStr+=t;
        }
        const combined=(finalStr||interimStr).trim();
        if(combined){
          lastVoiceText=combined;
          setLiveStatus(combined,true);
          if(!autoSend){
            inputEl.value=combined;
            autoGrow();
          }
        }
      };

      chatRec.onerror=ev=>{
        const errCode=ev?.error||'';
        if(errCode==='not-allowed'||errCode==='service-not-allowed'){
          setLiveStatus('Bạn chưa cấp quyền Micro cho trang web này.',false);
        }else if(errCode==='no-speech'){
          setLiveStatus('Chưa nghe thấy giọng nói, bạn thử nói gần mic hơn nhé.',false);
        }else if(errCode&&errCode!=='aborted'){
          setLiveStatus('Lỗi micro tạm thời, hãy thử bấm lại nhé.',false);
        }
      };

      chatRec.onend=()=>{
        const spoken=lastVoiceText.trim();
        chatListening=false;
        chatRec=null;
        micBtnEl?.classList.remove('mic-pulse');
        pttBtn?.classList.remove('listening');
        pttBtn?.setAttribute('aria-pressed','false');
        if(pttLabelEl)pttLabelEl.textContent=SR?'Bấm hoặc giữ để nói':'Trình duyệt chưa hỗ trợ mic';
        if(micBtnEl)micBtnEl.title='Nói qua Micro';
        if(autoSend&&spoken){
          setLiveStatus(`Đã nghe: “${spoken}”`,false);
          sendChatMessage(spoken,{task:'chat'});
        }else if(spoken){
          inputEl?.focus();
          setLiveStatus(`Đã chép: “${spoken}”`,false);
        }else if(aiState.voiceMode&&liveTextEl?.classList.contains('listening')){
          setLiveStatus('Chạm hoặc giữ nút mic để nói…',false);
        }
      };

      try{chatRec.start()}catch(e){
        chatListening=false;
        chatRec=null;
        micBtnEl?.classList.remove('mic-pulse');
        pttBtn?.classList.remove('listening');
        pttBtn?.setAttribute('aria-pressed','false');
        setLiveStatus('Không mở được Micro. Hãy thử bấm lại.',false);
      }
    };

    const syncPyUi=()=>{
      panel.classList.toggle('hide-ai-py',!aiState.showPy);
      pyBtn.textContent=aiState.showPy?'Pinyin: Bật':'Pinyin: Ẩn';
      pyBtn.classList.toggle('off',!aiState.showPy);
    };

    const syncRoleBar=()=>{
      if(!roleBarEl)return;
      const isRole=aiState.scenario!=='tutor';
      roleBarEl.hidden=!isRole;
      if(!isRole)return;
      const th=getThread(aiState.scenario);
      const userTurns=th.msgs.filter(m=>m.role==='user'&&!m.isScoreReq).length;
      if(roleTurnsEl)roleTurnsEl.textContent=userTurns?`Đã hội thoại ${userTurns} lượt`:'Nhắn 1–2 câu đóng vai để chấm điểm';
      if(scoreBtnEl)scoreBtnEl.disabled=userTurns<1;
    };

    const renderChips=()=>{
      const sc=SCENARIOS[aiState.scenario]||SCENARIOS.tutor;
      const chips=[...sc.chips];
      const lctx=currentLessonDetails().title;
      if(aiState.scenario==='tutor'&&lctx){
        chips[3]=`Giảng nhanh từ vựng ${lctx.split(':')[0]}`;
      }
      chipsEl.innerHTML=chips.map(c=>`<button type="button" class="ai-chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('');
    };

    const scrollBottom=()=>{msgsEl.scrollTop=msgsEl.scrollHeight};

    const renderThread=()=>{
      const sc=SCENARIOS[aiState.scenario]||SCENARIOS.tutor;
      subEl.textContent=sc.sub;
      scSel.value=aiState.scenario;
      lvSel.value=String(aiState.level);
      const th=getThread(aiState.scenario);
      const items=[];
      items.push(`<div class="ai-msg bot" tabindex="0">${formatAiBotHtml(sc.greet,true)}</div>`);
      for(const m of th.msgs){
        if(m.role==='user'){
          items.push(`<div class="ai-msg user">${esc(m.content)}</div>`);
        }else if(m.role==='error'){
          items.push(`<div class="ai-msg bot err">${esc(m.content)}</div>`);
        }else{
          items.push(`<div class="ai-msg bot" tabindex="0">${formatAiBotHtml(m.content,true)}</div>`);
        }
      }
      msgsEl.innerHTML=items.join('');
      syncRoleBar();
      renderChips();
      scrollBottom();
    };

    const togglePanel=forceOpen=>{
      const next=typeof forceOpen==='boolean'?forceOpen:!panel.classList.contains('open');
      panel.classList.toggle('open',next);
      panel.setAttribute('aria-hidden',String(!next));
      fab.setAttribute('aria-expanded',String(next));
      if(next){
        syncRoleBar();
        syncVoiceUi();
        renderChips();
        scrollBottom();
        if(!aiState.voiceMode)setTimeout(()=>inputEl?.focus(),180);
      }else{
        stopVoiceCapture(true);
        stopAiSpeech();
      }
    };

    fab.addEventListener('click',()=>togglePanel());
    closeBtn?.addEventListener('click',()=>togglePanel(false));
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&panel.classList.contains('open')&&!document.querySelector('dialog[open]')){
        togglePanel(false);
        fab.focus();
      }
    });

    voiceBtn?.addEventListener('click',()=>{
      aiState.voiceMode=!aiState.voiceMode;
      saveAi();
      syncVoiceUi();
      if(!aiState.voiceMode){
        stopVoiceCapture(true);
        stopAiSpeech();
      }else{
        setLiveStatus(SR?'Đã bật thoại hai chiều! Chạm hoặc giữ mic để nói.':'Đã bật tự đọc tiếng AI (trình duyệt chưa hỗ trợ thu âm).',false);
      }
    });

    sttLangBtn?.addEventListener('click',()=>{
      aiState.sttLang=aiState.sttLang==='vi-VN'?'zh-CN':'vi-VN';
      saveAi();
      syncVoiceUi();
      setLiveStatus(aiState.sttLang==='vi-VN'?'Sẽ nghe tiếng Việt để hỏi bài…':'Sẽ nghe tiếng Trung để luyện thoại…',false);
    });

    stopTtsBtn?.addEventListener('click',stopAiSpeech);

    pyBtn?.addEventListener('click',()=>{
      aiState.showPy=!aiState.showPy;
      saveAi();
      syncPyUi();
    });

    scSel?.addEventListener('change',()=>{
      aiState.scenario=SCENARIOS[scSel.value]?scSel.value:'tutor';
      saveAi();
      renderThread();
    });

    lvSel?.addEventListener('change',()=>{
      aiState.level=[1,2,3].includes(+lvSel.value)?+lvSel.value:2;
      saveAi();
    });

    clearBtn?.addEventListener('click',()=>{
      aiState.threads[aiState.scenario]={id:'',msgs:[]};
      saveAi();
      renderThread();
      inputEl?.focus();
    });

    const autoGrow=()=>{
      if(!inputEl)return;
      if(!inputEl.value){inputEl.style.height='38px';inputEl.style.overflowY='hidden';return}
      inputEl.style.height='auto';
      const sh=inputEl.scrollHeight;
      inputEl.style.height=Math.min(96,Math.max(38,sh))+'px';
      inputEl.style.overflowY=sh>96?'auto':'hidden';
    };
    inputEl?.addEventListener('input',autoGrow);
    inputEl?.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
        e.preventDefault();
        formEl?.requestSubmit();
      }
    });

    chipsEl?.addEventListener('click',e=>{
      const b=e.target.closest('[data-chip]');
      if(!b||activeAbort)return;
      inputEl.value=b.dataset.chip;
      autoGrow();
      formEl?.requestSubmit();
    });

    addEventListener('hashchange',()=>{if(panel.classList.contains('open'))renderChips()});

    /* Nhập tiếng Trung/Việt bằng giọng nói: nút mic nhỏ + nút thoại hai chiều (nhấn giữ hoặc bấm) */
    if(SR&&micBtnEl){
      micBtnEl.hidden=false;
      micBtnEl.addEventListener('click',()=>{
        startVoiceCapture({autoSend:aiState.voiceMode});
      });
    }
    if(SR&&pttBtn){
      pttBtn.addEventListener('pointerdown',e=>{
        if(e.button!==0&&e.pointerType==='mouse')return;
        didHold=false;
        clearTimeout(holdTimer);
        holdTimer=setTimeout(()=>{
          didHold=true;
          if(!chatListening)startVoiceCapture({autoSend:true});
        },260);
      });
      const finishHold=()=>{
        clearTimeout(holdTimer);
        if(didHold&&chatListening){
          stopVoiceCapture(false);
        }
      };
      pttBtn.addEventListener('pointerup',finishHold);
      pttBtn.addEventListener('pointercancel',()=>{clearTimeout(holdTimer);if(didHold)stopVoiceCapture(true)});
      pttBtn.addEventListener('click',e=>{
        if(didHold){didHold=false;e.preventDefault();return}
        startVoiceCapture({autoSend:true});
      });
    }

    async function sendChatMessage(rawText,{task='chat',isScoreReq=false}={}){
      const text=String(rawText||'').trim();
      if(!text)return;
      if(activeAbort){activeAbort.abort();activeAbort=null;return}

      const scKey=aiState.scenario;
      const sc=SCENARIOS[scKey]||SCENARIOS.tutor;
      const th=getThread(scKey);
      const historyLimit=task==='score_roleplay'?16:10;
      const historyForApi=[
        {role:'assistant',content:sc.greet},
        ...th.msgs.filter(m=>m.role==='user'||m.role==='assistant').slice(-historyLimit)
      ];

      th.msgs.push({role:'user',content:text,isScoreReq});
      if(th.msgs.length>28)th.msgs=th.msgs.slice(-28);
      saveAi();
      syncRoleBar();

      const userDiv=document.createElement('div');
      userDiv.className='ai-msg user';
      userDiv.textContent=text;
      msgsEl.appendChild(userDiv);

      const botDiv=document.createElement('div');
      botDiv.className='ai-msg bot';
      botDiv.tabIndex=0;
      botDiv.innerHTML=`<span class="ai-typing"><i></i><i></i><i></i> ${task==='score_roleplay'?'Cô giáo đang chấm điểm phiên đóng vai…':'Cô giáo đang soạn…'}</span>`;
      msgsEl.appendChild(botDiv);
      scrollBottom();

      if(!isScoreReq){
        inputEl.value='';
        autoGrow();
      }

      const ctrl=new AbortController();
      activeAbort=ctrl;
      sendBtnEl.textContent='Dừng';
      if(scoreBtnEl)scoreBtnEl.disabled=true;

      const lctx=currentLessonDetails();
      let fullReply='';
      try{
        await streamAiRequest({
          task,
          message:text,
          level:aiState.level,
          scenario:scKey,
          voiceMode:aiState.voiceMode&&task==='chat',
          lessonTitle:lctx.title,
          lessonWords:scKey==='tutor'?lctx.words:'',
          lessonGrammar:scKey==='tutor'?lctx.grammar:'',
          previousInteractionId:task==='score_roleplay'?'':(th.id||''),
          history:historyForApi
        },{
          signal:ctrl.signal,
          onId:id=>{if(task!=='score_roleplay')th.id=id},
          onText:chunk=>{
            fullReply+=chunk;
            botDiv.innerHTML=formatAiBotHtml(fullReply,false);
            scrollBottom();
          }
        });

        if(!fullReply.trim()){
          throw new Error('Cô giáo AI chưa trả về nội dung. Bạn hãy thử gửi lại câu hỏi nhé!');
        }

        botDiv.innerHTML=formatAiBotHtml(fullReply,true);
        th.msgs.push({role:'assistant',content:fullReply});
        if(th.msgs.length>28)th.msgs=th.msgs.slice(-28);
        saveAi();
        recordStudy(2);
        scrollBottom();
        if(task==='chat'&&aiState.voiceMode&&panel.classList.contains('open')){
          speakAiReply(fullReply);
        }
      }catch(err){
        if(err&&err.name==='AbortError'){
          if(fullReply.trim()){
            botDiv.innerHTML=formatAiBotHtml(fullReply,true);
            th.msgs.push({role:'assistant',content:fullReply});
            saveAi();
          }else{
            botDiv.remove();
          }
        }else{
          const msg=(err&&err.message)||'Kết nối mạng bị gián đoạn, bạn hãy thử lại nhé.';
          botDiv.classList.add('err');
          botDiv.textContent=msg;
        }
        scrollBottom();
      }finally{
        activeAbort=null;
        sendBtnEl.textContent='Gửi';
        syncRoleBar();
      }
    }

    scoreBtnEl?.addEventListener('click',()=>{
      if(activeAbort||aiState.scenario==='tutor')return;
      const th=getThread(aiState.scenario);
      const userTurns=th.msgs.filter(m=>m.role==='user'&&!m.isScoreReq).length;
      if(userTurns<1)return;
      sendChatMessage(`🏆 Em muốn kết thúc phiên đóng vai này (${userTurns} lượt). Cô tổng kết và chấm điểm phản xạ giúp em nhé!`,{task:'score_roleplay',isScoreReq:true});
    });

    askAiTutor=({prompt,level}={})=>{
      if(!prompt)return;
      if(activeAbort){activeAbort.abort();activeAbort=null}
      aiState.scenario='tutor';
      if([1,2,3].includes(+level))aiState.level=+level;
      saveAi();
      renderThread();
      togglePanel(true);
      sendChatMessage(prompt,{task:'chat'});
    };

    formEl?.addEventListener('submit',e=>{
      e.preventDefault();
      sendChatMessage(inputEl.value,{task:'chat'});
    });

    syncPyUi();
    syncVoiceUi();
    renderThread();
  }
}
