'use strict';
const KEY='hsk2v1', CFG_KEY='hsk2cfg1', DAY=864e5, GAPS=[0,1,3,7,14,30];
let S={done:{},cards:{},log:[],py:true,vi:true};
let CFG={ttsMode:'auto',rate:0.8,theme:'',sbHidden:false};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
try{Object.assign(CFG,JSON.parse(localStorage.getItem(CFG_KEY)||'{}'))}catch(e){}
let updateNavBadges=()=>{};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}updateNavBadges()};
const saveCfg=()=>{try{localStorage.setItem(CFG_KEY,JSON.stringify(CFG))}catch(e){}};

let L=[],W=[],STROKES={},STROKE_REQ={},CHAR_PY={},examTimer=null;
const app=document.getElementById('app');
const $=(q,el=app)=>el.querySelector(q), $$=(q,el=app)=>[...el.querySelectorAll(q)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=(a,n)=>shuf(a).slice(0,n);
const stripPunct=s=>String(s).replace(/[^\u4e00-\u9fffA-Za-z0-9]/g,'');
const basePy=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ü/g,'v').replace(/[^a-z]/g,'');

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

function sayLocal(clean,rate){
  if(!window.speechSynthesis)return false;
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(clean);
  u.lang='zh-CN';if(voice)u.voice=voice;u.rate=rate;
  speechSynthesis.speak(u);
  return true;
}
function sayOnline(clean,rate,allowFallback=true){
  try{
    if(cloudAudio){cloudAudio.pause();cloudAudio=null}
    if(window.speechSynthesis)speechSynthesis.cancel();
    const url=`https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean)}&le=zh`;
    const a=new Audio(url);
    a.playbackRate=Math.max(0.55,Math.min(1.2,rate<=0.6?0.75:rate>=1?1:0.9));
    cloudAudio=a;
    a.onerror=()=>{if(allowFallback)sayLocal(clean,rate)};
    a.play().catch(()=>{if(allowFallback)sayLocal(clean,rate)});
    return true;
  }catch(e){return allowFallback?sayLocal(clean,rate):false}
}
function say(t,customRate){
  const clean=String(t).replace(/\s+/g,'').trim();
  if(!clean)return;
  const rate=customRate||CFG.rate||0.8;
  if(CFG.ttsMode==='online'){sayOnline(clean,rate,true);return}
  if(CFG.ttsMode==='local'){sayLocal(clean,rate);return}
  if(voice)sayLocal(clean,rate);
  else sayOnline(clean,rate,true);
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-say]');if(b)say(b.dataset.say,b.dataset.rate?+b.dataset.rate:undefined)});
const sayBtn=(t,label='Nghe')=>`<button type="button" class="say" data-say="${esc(t)}">${label}</button>`;
const micBtn=(z,p='',v='',label='Đọc thử')=>`<button type="button" class="say" data-pron="${esc(z)}" data-py="${esc(p)}" data-vi="${esc(v)}">${label}</button>`;

/* ---- chấm phát âm qua Micro (Web Speech API) ---- */
function toApproxPy(zhStr){
  return [...stripPunct(zhStr)].map(c=>CHAR_PY[c]||c).join('');
}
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

/* ---- ôn tập ngắt quãng (hộp Leitner) ---- */
const addCards=words=>{words.forEach(w=>{if(!S.cards[w.id])S.cards[w.id]={b:0,due:Date.now()}});save()};
const grade=(id,ok)=>{const c=S.cards[id]||{b:0};c.b=ok?Math.min(c.b+1,GAPS.length-1):0;c.due=Date.now()+GAPS[c.b]*DAY-(ok?36e5:0);S.cards[id]=c;save()};
const dueWords=()=>W.filter(w=>S.cards[w.id]&&S.cards[w.id].due<=Date.now());

/* ---- ghi chú biến điệu trên từ vựng có 不 và 一 ---- */
function wordSandhiHint(w){
  if(w.z==='不')return'Trước thanh 4 đọc là bú (vd: 不是 bú shì)';
  if(w.z==='一')return'Trước thanh 4 đọc yí, trước thanh 1/2/3 đọc yì, đếm số giữ yī';
  if(/^不/.test(w.z)&&/^bú/.test(w.p))return'不 biến điệu thành bú trước thanh 4';
  if(/^一/.test(w.z)&&/^y[íì]/.test(w.p))return`一 biến điệu thành ${w.p.slice(0,2)}`;
  return'';
}

/* ---- thành phần hiển thị ---- */
const tian=z=>`<span class="tian ${z.length>3?'l4':z.length>2?'l3':z.length>1?'l2':''}" lang="zh">${esc(z)}</span>`;
const wordCard=w=>{
  const sh=wordSandhiHint(w);
  return `<div class="word">${tian(w.z)}<div><div class="py">${esc(w.p)}</div><div>${esc(w.v)}</div>${w.h?`<div class="hv">Hán Việt: ${esc(w.h)}</div>`:''}${sh?`<div class="sandhi-tag">${esc(sh)}</div>`:''}<div class="row" style="margin-top:6px">${sayBtn(w.z)}${micBtn(w.z,w.p,w.v,'Đọc')}<button type="button" class="say" data-write="${esc(w.z)}">Viết</button></div></div></div>`;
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
    msg(`Chữ ${c}: ${STROKES[c].strokes.length} nét`);wr.animateCharacter()};
  if(chars.length&&window.HanziWriter)load(chars[0]);else msg('Chưa tải được dữ liệu nét. Thử tải lại trang.');
  d.onclick=e=>{const t=e.target;if(t.dataset.c)load(t.dataset.c);if(t.id==='wx')d.remove();if(t.id==='wa')wr?.animateCharacter();
    if(t.id==='wq'){msg('Viết từng nét vào ô. Sai 3 lần sẽ hiện gợi ý nét.');wr?.quiz({onComplete:s=>msg(`Hoàn thành! Số nét vẽ lệch: ${s.totalMistakes}`)})}};
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-write]');if(b)openWriter(b.dataset.write)});

/* ---- ngân hàng câu cấu tạo chữ Hán (mô phỏng Phần Viết 1: câu 51-55 đề HSK 3.0 cấp 2) ---- */
const RADICAL_BANK=[
  {word:'写字',py:'xiězì',vi:'viết chữ',show:'写 [ 宀 + ？ ]',ans:'子',pool:['子','木','口','日','月','力'],note:'字 (tự - chữ) gồm bộ Miên (宀) ở trên và chữ Tử (子) ở dưới.'},
  {word:'明天',py:'míngtiān',vi:'ngày mai',show:'[ 日 + ？ ] 天',ans:'月',pool:['月','目','口','田','人','心'],note:'明 (minh - sáng) ghép từ chữ Nhật (日) và chữ Nguyệt (月).'},
  {word:'你好',py:'nǐ hǎo',vi:'xin chào',show:'你 [ 女 + ？ ]',ans:'子',pool:['子','马','也','口','木','心'],note:'好 (hảo - tốt) ghép từ bộ Nữ (女) và chữ Tử (子).'},
  {word:'妈妈',py:'māma',vi:'mẹ',show:'[ 女 + ？ ] 妈',ans:'马',pool:['马','子','也','巴','门','木'],note:'妈 (ma - mẹ) gồm bộ Nữ (女) chỉ nghĩa và chữ Mã (马) gợi âm.'},
  {word:'爸爸',py:'bàba',vi:'bố',show:'[ 父 + ？ ] 爸',ans:'巴',pool:['巴','马','子','力','口','日'],note:'爸 (ba - bố) gồm bộ Phụ (父) ở trên và chữ Ba (巴) ở dưới.'},
  {word:'男人',py:'nánrén',vi:'đàn ông',show:'[ 田 + ？ ] 人',ans:'力',pool:['力','心','口','木','子','日'],note:'男 (nam) gồm chữ Điền (田 - ruộng) ở trên và chữ Lực (力 - sức) ở dưới.'},
  {word:'休息',py:'xiūxi',vi:'nghỉ ngơi',show:'[ 亻 + ？ ] 息',ans:'木',pool:['木','本','人','日','田','口'],note:'休 (hưu - nghỉ) vẽ hình người (亻) tựa vào gốc cây (木).'},
  {word:'看见',py:'kànjiàn',vi:'nhìn thấy',show:'[ ？ + 目 ] 见',ans:'手',pool:['手','木','日','口','人','心'],note:'看 (khán - nhìn) gồm chữ Thủ (手 - tay che lên) trên chữ Mục (目 - mắt).'},
  {word:'问题',py:'wèntí',vi:'câu hỏi',show:'[ 门 + ？ ] 题',ans:'口',pool:['口','日','人','心','月','木'],note:'问 (vấn - hỏi) gồm bộ Môn (门 - cửa) và chữ Khẩu (口 - miệng hỏi).'},
  {word:'时间',py:'shíjiān',vi:'thời gian',show:'时 [ 门 + ？ ]',ans:'日',pool:['日','口','月','木','心','人'],note:'间 (gian - khoảng) gồm bộ Môn (门 - cửa) và chữ Nhật (日 - ánh nắng lọt qua).'},
  {word:'听见',py:'tīngjiàn',vi:'nghe thấy',show:'[ 口 + ？ ] 见',ans:'斤',pool:['斤','门','舌','青','力','巴'],note:'听 (thính - nghe) gồm bộ Khẩu (口) bên trái và chữ Cân (斤) bên phải.'},
  {word:'请坐',py:'qǐngzuò',vi:'mời ngồi',show:'[ 讠 + ？ ] 坐',ans:'青',pool:['青','舌','吾','反','先','化'],note:'请 (thỉnh - mời) gồm bộ Ngôn (讠 - lời nói) và chữ Thanh (青) gợi âm.'},
  {word:'晴天',py:'qíngtiān',vi:'trời nắng',show:'[ ？ + 青 ] 天',ans:'日',pool:['日','讠','氵','目','口','月'],note:'晴 (tình - trời nắng quang) có bộ Nhật (日 - mặt trời) ghép với chữ Thanh (青).'},
  {word:'说话',py:'shuōhuà',vi:'nói chuyện',show:'说 [ 讠 + ？ ]',ans:'舌',pool:['舌','青','口','古','木','先'],note:'话 (thoại - lời nói) gồm bộ Ngôn (讠) và chữ Thiệt (舌 - cái lưỡi).'},
  {word:'米饭',py:'mǐfàn',vi:'cơm trắng',show:'米 [ 饣 + ？ ]',ans:'反',pool:['反','包','青','先','化','巴'],note:'饭 (phạn - cơm) gồm bộ Thực (饣 - đồ ăn) và chữ Phản (反) gợi âm.'},
  {word:'想家',py:'xiǎngjiā',vi:'nhớ nhà',show:'[ 相 + ？ ] 家',ans:'心',pool:['心','日','月','力','口','木'],note:'想 (tưởng - nhớ, nghĩ) có bộ Tâm (心 - trái tim, tâm trí) ở dưới chữ Tương (相).'},
  {word:'忘了',py:'wàngle',vi:'quên rồi',show:'[ 亡 + ？ ] 了',ans:'心',pool:['心','口','日','力','女','木'],note:'忘 (vong - quên) gồm chữ Vong (亡 - mất) ở trên và bộ Tâm (心) ở dưới.'},
  {word:'您好',py:'nín hǎo',vi:'chào ngài',show:'[ 你 + ？ ] 好',ans:'心',pool:['心','力','口','人','子','日'],note:'您 (nẫm - ngài) đặt chữ Nhĩ (你) lên trên bộ Tâm (心) để tỏ lòng kính trọng.'},
  {word:'红花',py:'hónghuā',vi:'hoa đỏ',show:'红 [ 艹 + ？ ]',ans:'化',pool:['化','约','采','先','巴','青'],note:'花 (hoa) gồm bộ Thảo đầu (艹 - cây cỏ) ở trên và chữ Hóa (化) gợi âm.'},
  {word:'买药',py:'mǎiyào',vi:'mua thuốc',show:'买 [ 艹 + ？ ]',ans:'约',pool:['约','化','采','先','反','木'],note:'药 (dược - thuốc) có bộ Thảo đầu (艹 - thảo dược) ở trên và chữ Ước (约) ở dưới.'},
  {word:'洗手',py:'xǐshǒu',vi:'rửa tay',show:'[ 氵 + ？ ] 手',ans:'先',pool:['先','青','舌','反','化','也'],note:'洗 (tẩy - rửa) gồm bộ Chấm thủy (氵 - nước) bên trái và chữ Tiên (先) bên phải.'},
  {word:'他们',py:'tāmen',vi:'họ',show:'他 [ 亻 + ？ ]',ans:'门',pool:['门','也','木','口','心','子'],note:'们 (môn - số nhiều cho người) gồm bộ Nhân đứng (亻) và chữ Môn (门).'}
];

/* ---- bộ câu hỏi dùng chung ---- */
function runQuiz(box,qs,onEnd,{feedback=true,onProgress=null}={}){
  let i=0,score=[];
  const next=()=>{
    if(onProgress)onProgress(i,qs.length);
    if(i>=qs.length){onEnd(score);return}
    const q=qs[i];
    box.innerHTML=`<div class="card"><p class="soft">Câu ${i+1}/${qs.length}</p><h3>${esc(q.ask)}</h3>${q.hint?`<p class="py" style="margin-bottom:6px">${esc(q.hint)}</p>`:''}${q.audio?`<p class="row"><button type="button" class="primary" data-say="${esc(q.audio)}">Phát âm thanh</button><button type="button" data-say="${esc(q.audio)}" data-rate="0.55">Đọc chậm</button></p>`:''}${q.show?`<div class="${q.small?'zh':'big'}">${esc(q.show)}</div>`:''}<div class="a"></div><p class="fb" aria-live="polite"></p></div>`;
    const a=$('.a',box),fb=$('.fb',box);
    const finish=ok=>{score.push({ok,q});q.id!==undefined&&S.cards[q.id]&&grade(q.id,ok);
      if(!feedback){i++;next();return}
      fb.innerHTML=`<b style="color:var(--${ok?'jade':'red'})">${ok?'Đúng.':'Chưa đúng.'}</b> ${ok?'':'Đáp án: '+esc(q.ans)} ${q.note?'<br><span class="soft">'+esc(q.note)+'</span>':''} <div style="margin-top:10px"><button type="button" class="primary nx">Câu tiếp theo</button></div>`;
      $('.nx',fb).onclick=()=>{i++;next()};$('.nx',fb).focus()};
    if(q.type==='input'){
      a.innerHTML=`<form class="row" style="margin:14px 0"><input id="ans" autocomplete="off" lang="zh" placeholder="${esc(q.placeholder||'Nhập chữ Hán…')}" aria-label="Câu trả lời"><button class="primary">Trả lời</button></form>`;
      const inp=$('#ans',a);inp.focus();
      $('form',a).onsubmit=e=>{e.preventDefault();const v=inp.value.trim();if(!v||a.dataset.x)return;a.dataset.x=1;inp.disabled=true;finish(v===q.ans)};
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
const punct=/^[，。！？、]$/;
const lines=ls=>ls.flatMap(l=>l.dialog.map((d,k)=>({z:text(d[1]),v:d[2],seg:d[1],next:l.dialog[k+1]?text(l.dialog[k+1][1]):null,l})));
const orderable=ls=>lines(ls).map(x=>({...x,t:x.seg.map(s=>s[0]).filter(t=>!punct.test(t))})).filter(x=>x.t.length>=3&&x.t.length<=7);
const Q={
  listen:w=>({ask:'Nghe và chọn nghĩa đúng',audio:w.z,ans:w.v,opts:opts(w.v,W.map(x=>x.v)),note:`${w.z} (${w.p}) — Hán Việt: ${w.h}`,id:w.id}),
  mean:w=>({ask:'Từ này nghĩa là gì?',show:w.z,ans:w.v,opts:opts(w.v,W.map(x=>x.v)),note:`${w.p} (Hán Việt: ${w.h})`,id:w.id}),
  zh:w=>({ask:`Chữ nào có nghĩa là “${w.v}”?`,ans:w.z,opts:opts(w.z,W.filter(x=>x.z.length===w.z.length).map(x=>x.z)),note:`${w.z} (${w.p})`,id:w.id}),
  py:w=>({ask:'Chọn pinyin đúng cho từ sau',show:w.z,ans:w.p,opts:opts(w.p,toneVariants(w.p).concat(W.map(x=>x.p))),note:`${w.v} (Hán Việt: ${w.h})`,id:w.id}),
  order:x=>({ask:'Xếp các từ thành câu đúng: '+x.v,type:'order',tokens:x.t,ans:x.t.join('')}),
  radical:r=>({ask:`Chọn bộ phận còn thiếu để ghép thành từ “${r.vi}”`,hint:`Pinyin: ${r.py}`,show:r.show,small:true,ans:r.ans,opts:shuf(r.pool),note:`${r.word} (${r.py}): ${r.note}`})
};
function toneVariants(p){const sets=['āáǎà','ēéěè','īíǐì','ōóǒò','ūúǔù'];const out=[];for(const s of sets)for(const c of s){const i=p.indexOf(c);if(i>=0){for(const d of s)if(d!==c)out.push(p.slice(0,i)+d+p.slice(i+1));return out}}return out}

/* Tạo câu hỏi Phần Viết 2 chuẩn HSK 3.0: điền 1 chữ Hán đơn vào câu có kèm Pinyin */
function makeWriteBlankQuestions(n){
  const homophones=new Set(['他','她','它','的','得','地']);
  const cands=[];
  for(const ln of shuf(lines(L))){
    const singleToks=ln.seg.filter(([t,p])=>t.length===1&&/[\u4e00-\u9fff]/.test(t)&&p&&!homophones.has(t)&&W.some(w=>w.z===t));
    if(!singleToks.length)continue;
    const [target,tpy]=pick(singleToks,1)[0];
    let replaced=false;
    const masked=ln.seg.map(([t])=>{if(!replaced&&t===target){replaced=true;return'（ ？ ）'}return t}).join('');
    const fullPy=ln.seg.map(([t,p])=>p||t).join(' ');
    cands.push({
      ask:`Gõ đúng 1 chữ Hán còn thiếu theo Pinyin gợi ý “${tpy}”`,
      hint:`Pinyin cả câu: ${fullPy} — Nghĩa: ${ln.v}`,
      show:masked,
      small:true,
      type:'input',
      placeholder:`Gõ chữ Hán cho âm “${tpy}”…`,
      ans:target,
      note:`Câu đầy đủ: ${ln.z} (${ln.v})`
    });
    if(cands.length>=n)break;
  }
  return cands;
}

/* ---- các trang ---- */
function stopExamTimer(){if(examTimer){clearInterval(examTimer);examTimer=null}}
const nextLesson=()=>L.findIndex((l,i)=>!S.done[i]);

function home(){
  const n=nextLesson(),done=Object.keys(S.done).length,learned=Object.keys(S.cards).length,due=dueWords().length;
  app.innerHTML=`<div class="hero-head"><picture class="hero-logo"><source srcset="logo.png" media="(prefers-reduced-motion: reduce)"><img src="logo.gif" alt="Biểu trưng Từ số 0 đến HSK2" width="84" height="116" decoding="async"></picture><div class="hero-copy"><h1>${done?'Học tiếp nào':'Bắt đầu từ chữ đầu tiên'}</h1>
  <p style="margin:0">Khóa tự học tiếng Trung từ số 0 đến HSK 2 bằng tiếng Việt: phát âm & biến điệu, ${L.length} bài học tình huống, đủ ${W.length} từ vựng chuẩn <b>HSK 3.0</b> kèm âm Hán Việt, chấm phát âm qua micro, tập viết nét chữ và thi thử 55 phút.</p></div></div>
  <div class="card"><div class="row" style="justify-content:space-between"><b>${done}/${L.length} bài hoàn thành · ${learned}/${W.length} từ đang ôn</b><span class="badge">${due} thẻ đến hạn hôm nay</span></div><div class="bar" style="margin:10px 0 16px"><i style="width:${done/L.length*100}%"></i></div>
  <div class="row">${!done?'<a class="btn primary" href="#phat-am">1. Học phát âm trước</a>':''}<a class="btn ${done?'primary':''}" href="#bai-${(n<0?0:n)+1}">${n<0?'Xem lại bài 1':`Vào bài ${n+1}: ${esc(L[n].title)}`}</a>${due?`<a class="btn jade-btn" href="#on-tap">Ôn ngay ${due} thẻ</a>`:''}<a class="btn" href="#thi-thu">Thi thử HSK 2</a></div></div>
  <h2>Một buổi học 45–60 phút hiệu quả</h2>
  <div class="grid"><div class="card"><h3>10 phút · Ôn thẻ Leitner</h3><p class="soft">Ôn các từ đến hạn (chu kỳ 1–3–7–14–30 ngày) trước khi nạp từ mới.</p></div><div class="card"><h3>25 phút · Học bài mới</h3><p class="soft">Từ mới kèm âm Hán Việt, hội thoại có đánh dấu biến điệu, ngữ pháp ứng dụng.</p></div><div class="card"><h3>10 phút · Tập nói & Viết nét</h3><p class="soft">Bấm “Đọc” để chấm phát âm qua micro và bấm “Viết” để luyện thứ tự nét.</p></div><div class="card"><h3>10 phút · Nghe nhại (Shadowing)</h3><p class="soft">Ẩn pinyin và nghĩa tiếng Việt, nghe cả đoạn hội thoại rồi nhại lại tự nhiên.</p></div></div>
  <h2>Sao lưu & Chuyển tiến độ sang máy khác</h2><p class="soft">Tiến độ tự động lưu trong trình duyệt này. Khi muốn chuyển sang điện thoại hoặc máy tính khác, hãy sao chép mã bên dưới rồi dán vào máy kia.</p>
  <textarea id="code" rows="3" style="width:100%" aria-label="Mã tiến độ"></textarea><p class="row" style="margin-top:8px"><button type="button" id="exp">Sao chép mã tiến độ</button><button type="button" id="imp">Nạp mã đã dán</button><span id="im" class="soft" aria-live="polite"></span></p>`;
  $('#exp').onclick=()=>{const t=$('#code');t.value=JSON.stringify(S);t.select();navigator.clipboard?.writeText(t.value).then(()=>$('#im').textContent='Đã sao chép mã vào bộ nhớ tạm.',()=>$('#im').textContent='Hãy tự sao chép đoạn mã trong ô.')};
  $('#imp').onclick=()=>{try{const d=JSON.parse($('#code').value);if(!d.cards||!d.done)throw 0;Object.assign(S,d);save();home()}catch(e){$('#im').textContent='Mã không hợp lệ. Hãy dán toàn bộ mã JSON đã sao chép.'}};
}

function roadmap(){
  const stage=lv=>L.map((l,i)=>({l,i})).filter(x=>x.l.level===lv).map(({l,i})=>`<a class="card" href="#bai-${i+1}" style="text-decoration:none;color:var(--ink)"><div class="soft">Bài ${i+1} · ${l.words.length} từ ${S.done[i]?`<span class="done">✓ ${S.done[i]}%</span>`:''}</div><h3>${esc(l.title)}</h3><p class="soft" style="margin:0">${esc(l.goal)}</p></a>`).join('');
  const n1=L.filter(l=>l.level===1).length;
  app.innerHTML=`<h1>Lộ trình 24 tuần từ số 0 đến HSK 2</h1><p>Thiết kế cho người học đều đặn 45–60 phút mỗi ngày, 6 ngày/tuần. Bạn hoàn toàn có thể đi nhanh hoặc chậm hơn tùy quỹ thời gian cá nhân.</p>
  <div class="scroll card"><table><tr><th>Tuần</th><th>Nội dung trọng tâm</th><th>Mục tiêu đầu ra</th></tr><tr><td>1–2</td><td>Pinyin, 4 thanh điệu + biến điệu, quy tắc bút thuận</td><td>Đọc chuẩn mọi âm tiết có pinyin, nắm biến điệu 不 / 一 / thanh 3</td></tr><tr><td>3–13</td><td>Bài 1–${n1} (300 từ HSK 1 chuẩn 3.0)</td><td>Chào hỏi, gia đình, ngày giờ, ăn uống, mua sắm, đi lại cơ bản</td></tr><tr><td>14–21</td><td>Bài ${n1+1}–${L.length} (thêm 200 từ HSK 2 chuẩn 3.0)</td><td>Hỏi đường, bổ ngữ xu hướng, so sánh, kể trải nghiệm, nối câu nhân quả</td></tr><tr><td>22–24</td><td>Thi thử 55 phút (Nghe – Đọc – Viết), rà từ yếu</td><td>Đạt ổn định trên 210/300 điểm (mốc đỗ là 180/300)</td></tr></table></div>
  <h2>Chặng 1 · HSK 1 (${n1} bài · 300 từ)</h2><div class="grid">${stage(1)}</div><h2>Chặng 2 · HSK 2 (${L.length-n1} bài · 200 từ)</h2><div class="grid">${stage(2)}</div>`;
}

function lesson(i,step=0){
  const l=L[i];if(!l){location.hash='lo-trinh';return}
  const names=['Từ mới','Hội thoại','Ngữ pháp','Luyện tập'];
  const ws=W.filter(w=>w.lesson===i);
  app.innerHTML=`<p class="soft">Bài ${i+1}/${L.length} · Cấp HSK ${l.level}</p><h1>${esc(l.title)}</h1><p>${esc(l.goal)}</p><div class="steps">${names.map((n,k)=>`<button type="button" data-s="${k}" class="${k===step?'on':''}">${k+1}. ${n}</button>`).join('')}</div><div id="body"></div>
  <p class="row" style="margin-top:24px">${i?`<a class="btn" href="#bai-${i}">← Bài trước</a>`:''}${step<3?'<button type="button" class="primary" id="go">Sang bước tiếp →</button>':''}${i<L.length-1?`<a class="btn" href="#bai-${i+2}">Bài sau →</a>`:''}</p>`;
  $$('[data-s]').forEach(b=>b.onclick=()=>lesson(i,+b.dataset.s));
  $('#go')&&($('#go').onclick=()=>{lesson(i,step+1);scrollTo(0,0)});
  const b=$('#body');
  if(step===0){
    const allIn=ws.every(w=>S.cards[w.id]);
    b.innerHTML=`<p class="soft">Nghe mẫu, bấm “Đọc” để kiểm tra phát âm qua micro, và bấm “Viết” để luyện thứ tự nét chữ Hán.</p><div class="grid">${ws.map(wordCard).join('')}</div><p style="margin-top:14px"><button type="button" id="add" class="${allIn?'':'primary'}" ${allIn?'disabled':''}>${allIn?'Đã có trong hộp thẻ ôn tập':`Đưa ${ws.length} từ bài này vào hộp ôn tập`}</button></p>`;
    $('#add').onclick=e=>{addCards(ws);e.target.textContent='Đã đưa vào hộp ôn tập';e.target.classList.remove('primary');e.target.disabled=true};
  }
  if(step===1){
    const all=l.dialog.map(d=>text(d[1])).join(' ');
    b.innerHTML=`<p class="row"><button type="button" id="tp">Ẩn/hiện pinyin</button><button type="button" id="tv">Ẩn/hiện nghĩa</button><button type="button" class="primary" data-say="${esc(all)}">Nghe cả hội thoại</button></p>
    <p class="soft">Mẹo học: Lần 1 ẩn chữ nghe ý; lần 2 hiện chữ bấm từng từ nghe kỹ (các chữ có <u style="text-decoration:underline dotted var(--amber)">gạch chấm dưới pinyin</u> là chỗ có <b>biến điệu</b> — bấm hoặc rê chuột vào để xem giải thích); lần 3 bấm “Đọc thử” để tự nói cả câu.</p>
    <p id="sandhi-tip" class="sandhi-tag" hidden></p>
    <div id="dlg" class="card ${S.py?'':'no-py'} ${S.vi?'':'no-vi'}">${l.dialog.map(d=>`<div class="line"><span class="who">${esc(d[0])}</span><div style="flex:1"><div>${ruby(d[1])}</div><div class="vi soft">${esc(d[2])}</div></div><div class="row">${sayBtn(text(d[1]))}${micBtn(text(d[1]),segPy(d[1]),d[2],'Đọc thử')}</div></div>`).join('')}</div>`;
    $('#tp').onclick=()=>{S.py=!S.py;save();$('#dlg').classList.toggle('no-py',!S.py)};
    $('#tv').onclick=()=>{S.vi=!S.vi;save();$('#dlg').classList.toggle('no-vi',!S.vi)};
    $('#dlg').addEventListener('click',e=>{const r=e.target.closest('ruby[data-note]');if(r){const tip=$('#sandhi-tip');tip.textContent='Lưu ý phát âm: '+r.dataset.note;tip.hidden=false}});
  }
  if(step===2){
    b.innerHTML=l.grammar.map(g=>`<div class="card" style="margin-bottom:12px"><h3>${esc(g.p)}</h3><p>${esc(g.e)}</p>${g.x.map(([seg,v])=>`<div class="line"><div style="flex:1"><div>${ruby(seg)}</div><div class="soft">${esc(v)}</div></div><div class="row">${sayBtn(text(seg))}${micBtn(text(seg),segPy(seg),v,'Đọc thử')}</div></div>`).join('')}</div>`).join('');
  }
  if(step===3){
    b.innerHTML=`<div class="card"><p>Bài kiểm tra ngắn gồm 12 câu kết hợp nghe, nghĩa, pinyin, nhận diện chữ Hán và sắp xếp câu. Đạt từ <b>80%</b> trở lên bài học sẽ được đánh dấu hoàn thành.</p><button type="button" class="primary" id="st">Bắt đầu luyện tập</button></div>`;
    $('#st').onclick=()=>{addCards(ws);const s=shuf(ws);
      const qs=[...s.slice(0,3).map(Q.listen),...s.slice(3,6).map(Q.mean),...s.slice(6,8).map(Q.py),...s.slice(8,10).map(Q.zh),...pick(orderable([l]),2).map(Q.order)];
      runQuiz(b,shuf(qs),sc=>{const pct=Math.round(sc.filter(x=>x.ok).length/sc.length*100);if(pct>=80){S.done[i]=Math.max(pct,S.done[i]||0);save()}
        b.innerHTML=`<div class="card"><h3>Kết quả: ${pct}% (${sc.filter(x=>x.ok).length}/${sc.length} câu đúng)</h3><p>${pct>=80?'Xuất sắc! Bài học đã được đánh dấu hoàn thành và từ mới đã thêm vào lịch ôn ngắt quãng.':'Chưa đạt mốc 80%. Hãy xem lại từ mới và hội thoại rồi thử lại nhé.'}</p><div class="row"><button type="button" id="rt">Làm lại</button>${i<L.length-1&&pct>=80?`<a class="btn primary" href="#bai-${i+2}">Sang bài ${i+2} →</a>`:''}</div></div>`;
        $('#rt').onclick=()=>lesson(i,3)})};
  }
}

function review(){
  const allDue=dueWords(),due=shuf(allDue).slice(0,20);
  const totalCards=Object.keys(S.cards).length;
  const mastered=Object.values(S.cards).filter(c=>c.b>=3).length;
  app.innerHTML=`<h1>Ôn tập ngắt quãng (Hộp thẻ Leitner)</h1><p>Nhớ đúng thì thẻ tăng bậc và quay lại sau 1 → 3 → 7 → 14 → 30 ngày. Quên thì thẻ quay về hộp đầu để ôn lại ngay.</p>
  <p class="soft">Tổng số thẻ đang theo dõi: <b>${totalCards}/${W.length}</b> · Đã nhớ vững (bậc ≥ 3): <b>${mastered}</b> · Đến hạn hôm nay: <b>${allDue.length}</b></p><div id="box"></div>`;
  const box=$('#box');
  if(!due.length){box.innerHTML=`<div class="card"><p>${totalCards?'Tuyệt vời! Hôm nay bạn đã ôn hết toàn bộ thẻ đến hạn.':'Bạn chưa có thẻ nào trong hộp ôn. Hãy vào một bài học bất kỳ và bấm đưa từ mới vào ôn tập.'}</p><a class="btn primary" href="#lo-trinh">Chọn bài học</a></div>`;return}
  let k=0;const card=()=>{if(k>=due.length){review();return}const w=due[k],lv=S.cards[w.id]?.b||0;
    box.innerHTML=`<div class="card" style="text-align:center"><p class="soft">Thẻ ${k+1}/${due.length} · Hộp bậc ${lv+1}/6</p><div class="big" lang="zh">${esc(w.z)}</div><div id="back"><button type="button" class="primary" id="fl">Lật thẻ kiểm tra</button></div></div>`;
    $('#fl').onclick=()=>{say(w.z);$('#back').innerHTML=`<p style="margin:auto"><span class="py" style="font-size:18px">${esc(w.p)}</span><br><b>${esc(w.v)}</b>${w.h?`<br><span class="hv">Hán Việt: ${esc(w.h)}</span>`:''}</p><div class="row" style="justify-content:center;margin-top:14px">${sayBtn(w.z)}${micBtn(w.z,w.p,w.v,'Đọc thử')}<button type="button" data-write="${esc(w.z)}" class="say">Viết</button></div><div class="row" style="justify-content:center;margin-top:12px"><button type="button" id="no">Chưa nhớ (ôn lại)</button><button type="button" class="primary" id="ok">Nhớ rõ rồi</button></div>`;
      $('#no').onclick=()=>{grade(w.id,false);k++;card()};$('#ok').onclick=()=>{grade(w.id,true);k++;card()}}};
  card();
}

function vocab(){
  app.innerHTML=`<h1>Từ điển ${W.length} từ HSK 1 & HSK 2 (chuẩn HSK 3.0)</h1><p>Đầy đủ 300 từ cấp 1 và 200 từ cấp 2 kèm Pinyin, nghĩa tiếng Việt, âm Hán Việt, luyện đọc micro và tập viết thứ tự nét.</p>
  <p class="row"><input id="q" placeholder="Tìm chữ Hán, pinyin, nghĩa hoặc âm Hán Việt…" aria-label="Tìm từ" style="min-width:260px;flex:1"><select id="lv" aria-label="Cấp"><option value="0">Cả hai cấp (500 từ)</option><option value="1">HSK 1 (300 từ)</option><option value="2">HSK 2 (200 từ)</option></select></p><p class="soft" id="ct"></p><div class="grid" id="ls"></div><p style="margin-top:14px"><button type="button" id="more">Xem thêm từ</button></p>`;
  const plain=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[\s']/g,'');
  let n=48;const draw=()=>{const q=plain($('#q').value),lv=+$('#lv').value;
    const r=W.filter(w=>(!lv||w.level===lv)&&(!q||[w.z,w.p,w.v,w.h].some(x=>plain(x).includes(q))));
    $('#ct').textContent=`Tìm thấy ${r.length} từ`;$('#ls').innerHTML=r.slice(0,n).map(wordCard).join('');$('#more').hidden=r.length<=n};
  $('#q').oninput=$('#lv').onchange=()=>{n=48;draw()};$('#more').onclick=()=>{n+=96;draw()};draw();
}

function pron(){
  const ini=[['b','爸','bà','p không bật hơi'],['p','怕','pà','p bật hơi mạnh'],['m','妈','mā','như m'],['f','饭','fàn','như ph'],['d','大','dà','như t tiếng Việt'],['t','他','tā','như th'],['n','那','nà','như n'],['l','来','lái','như l'],['g','个','gè','như c/k'],['k','看','kàn','k bật hơi'],['h','喝','hē','giữa h và kh'],['j','家','jiā','gần ch, lưỡi phẳng, không bật hơi'],['q','七','qī','như j nhưng bật hơi'],['x','西','xī','gần x, lưỡi phẳng'],['zh','这','zhè','gần tr, không bật hơi'],['ch','车','chē','tr bật hơi'],['sh','是','shì','gần s (uốn lưỡi)'],['r','热','rè','uốn lưỡi, gần r nhẹ'],['z','在','zài','như ts'],['c','菜','cài','ts bật hơi'],['s','三','sān','như x'],['y','一','yī','như d miền Nam'],['w','五','wǔ','như u/w']];
  const fin=[['a','八','bā'],['o','我','wǒ'],['e','饿','è'],['i','你','nǐ'],['u','书','shū'],['ü','女','nǚ'],['ai','爱','ài'],['ei','北','běi'],['ao','好','hǎo'],['ou','口','kǒu'],['an','看','kàn'],['en','很','hěn'],['ang','忙','máng'],['eng','冷','lěng'],['ong','中','zhōng'],['er','二','èr'],['ia','下','xià'],['ie','写','xiě'],['iao','小','xiǎo'],['iu','六','liù'],['ian','天','tiān'],['in','您','nín'],['iang','想','xiǎng'],['ing','请','qǐng'],['iong','熊','xióng'],['ua','花','huā'],['uo','多','duō'],['uai','快','kuài'],['ui','水','shuǐ'],['uan','关','guān'],['un','问','wèn'],['uang','床','chuáng'],['üe','学','xué'],['üan','远','yuǎn'],['ün','云','yún']];
  const tile=([a,z,p,n])=>`<button type="button" data-say="${z}" style="text-align:left"><b style="font-size:20px">${a}</b> <span class="zh">${z}</span> <span class="py">${p}</span>${n?`<br><span class="soft">${n}</span>`:''}</button>`;
  const drills=[['你好','nǐ hǎo','Xin chào (biến điệu: ní hǎo)'],['不客气','bú kèqi','Không có gì (biến điệu: bú)'],['不是','bú shì','Không phải (biến điệu: bú)'],['一个','yí gè','Một cái (biến điệu: yí)'],['一起','yìqǐ','Cùng nhau (biến điệu: yì)'],['谢谢老师','xièxie lǎoshī','Cảm ơn thầy cô']];
  app.innerHTML=`<h1>Phát âm Pinyin & Biến điệu</h1><p>Mỗi âm tiết tiếng Trung gồm <b>thanh mẫu</b> (phụ âm đầu), <b>vận mẫu</b> (vần) và <b>thanh điệu</b>. Bấm vào từng ô để nghe mẫu, sau đó dùng phần luyện micro bên dưới để tự kiểm tra phát âm.</p>
  <h2>4 thanh điệu chính và thanh nhẹ</h2><div class="grid">${[['1 · ā','妈','mā','cao và ngang đều'],['2 · á','麻','má','đi từ trung bình vút lên (gần dấu sắc)'],['3 · ǎ','马','mǎ','hạ xuống thấp rồi nhích lên'],['4 · à','骂','mà','rơi dứt khoát từ cao xuống'],['nhẹ · a','吗','ma','đọc ngắn, nhẹ, bám theo âm trước']].map(tile).join('')}</div>
  <h2>3 quy tắc biến điệu bắt buộc phải nhớ</h2><div class="card">
    <p><b>1. Hai thanh 3 đi liền nhau:</b> Âm tiết đầu đọc thành thanh 2, chữ viết pinyin vẫn giữ dấu thanh 3 gốc. Ví dụ: <span class="zh">你好</span> viết <span class="py">nǐ hǎo</span> → đọc là <b>ní hǎo</b>. <button type="button" class="say" data-say="你好">Nghe</button></p>
    <p><b>2. Biến điệu của 不 (bù):</b> Đứng trước thanh 1, 2, 3 giữ nguyên <b>bù</b> (<span class="zh">不好</span> bù hǎo); đứng trước <b>thanh 4</b> đổi thành <b>bú</b> (<span class="zh">不是</span> <b>bú shì</b>, <span class="zh">不错</span> <b>búcuò</b>). <button type="button" class="say" data-say="不是">Nghe</button></p>
    <p style="margin:0"><b>3. Biến điệu của 一 (yī):</b> Khi đếm số, đọc số thứ tự (sau <span class="zh">第</span>) hoặc ngày/tháng (<span class="zh">一月, 一日</span>) giữ nguyên <b>yī</b>. Khi chỉ số lượng: trước <b>thanh 4</b> đọc thành <b>yí</b> (<span class="zh">一个</span> <b>yí gè</b>, <span class="zh">一下</span> <b>yíxià</b>); trước <b>thanh 1, 2, 3</b> đọc thành <b>yì</b> (<span class="zh">一本</span> <b>yì běn</b>, <span class="zh">一起</span> <b>yìqǐ</b>). <button type="button" class="say" data-say="一个">Nghe</button></p>
  </div>
  <h2>Luyện đọc & Chấm phát âm qua Micro</h2>
  <div class="grid">${drills.map(([z,p,v])=>`<div class="card"><div class="zh">${z}</div><div class="py">${p}</div><div class="soft" style="margin-bottom:8px">${v}</div><div class="row">${sayBtn(z)}${micBtn(z,p,v,'Chấm phát âm')}</div></div>`).join('')}</div>
  <h2>23 thanh mẫu (Phụ âm đầu)</h2><div class="grid">${ini.map(tile).join('')}</div>
  <h2>Vận mẫu (Vần)</h2><div class="grid">${fin.map(tile).join('')}</div><p class="soft">Quy tắc chính tả: Khi <span class="py">ü</span> đi sau <b>j, q, x, y</b> thì bỏ hai chấm trên đầu (viết là <b>ju, qu, xu, yu</b> nhưng vẫn tròn môi đọc âm ü).</p>
  <h2>Bài tập tai: Nghe và nhận diện thanh điệu</h2><div id="tq"><button type="button" class="primary" id="tb">Bắt đầu 10 câu nghe thanh điệu</button></div>
  <h2>Quy tắc bút thuận (Thứ tự nét chữ Hán)</h2><div class="card"><p>Ngang trước sổ sau (<span class="zh">十</span>) · Phẩy trước mác sau (<span class="zh">人</span>) · Trên trước dưới sau · Trái trước phải sau · Ngoài trước, trong sau, đóng đáy cuối cùng (<span class="zh">国</span>).</p><p class="row">${['十','人','国','好','我','学'].map(c=>`<button type="button" class="zh" data-write="${c}">Tập viết ${c}</button>`).join('')}</p></div>`;
  $('#tb').onclick=()=>{const one=W.filter(w=>w.z.length===1&&/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(w.p));const tn=p=>/[āēīōūǖ]/.test(p)?'Thanh 1 (ngang cao)':/[áéíóúǘ]/.test(p)?'Thanh 2 (đi lên)':/[ǎěǐǒǔǚ]/.test(p)?'Thanh 3 (trầm xuống rồi lên)':'Thanh 4 (rơi dứt khoát)';
    const optsList=['Thanh 1 (ngang cao)','Thanh 2 (đi lên)','Thanh 3 (trầm xuống rồi lên)','Thanh 4 (rơi dứt khoát)'];
    const qs=pick(one,10).map(w=>({ask:'Bạn nghe thấy thanh điệu nào?',audio:w.z,opts:optsList,ans:tn(w.p),note:`${w.z} (${w.p}) — ${w.v} (Hán Việt: ${w.h})`}));
    runQuiz($('#tq'),qs,sc=>{$('#tq').innerHTML=`<div class="card"><p><b>Kết quả: Đúng ${sc.filter(x=>x.ok).length}/10 câu.</b></p><button type="button" id="ag">Luyện lượt khác</button></div>`;$('#ag').onclick=()=>pron()})};
}

function exam(){
  stopExamTimer();
  app.innerHTML=`<h1>Thi thử HSK 2 (Chuẩn HSK 3.0 · 55 phút)</h1>
  <p>Đề gồm <b>60 câu</b> theo cấu trúc đề cương HSK 3.0 cấp 2: <b>Nghe 25 câu</b> (100 điểm) · <b>Đọc 25 câu</b> (100 điểm) · <b>Viết 10 câu</b> (100 điểm: 5 câu ghép bộ phận chữ Hán + 5 câu gõ chữ Hán còn thiếu theo Pinyin). Tổng <b>300 điểm</b>, đạt từ <b>180/300</b>.</p>
  <p class="soft">Lưu ý: Đồng hồ đếm ngược 55 phút sẽ chạy ngay khi bắt đầu; hết giờ hệ thống tự động thu bài. Phần Viết 5 câu cuối cần bộ gõ tiếng Trung (Pinyin) trên máy hoặc điện thoại.</p>
  <div id="box"><button type="button" class="primary" id="st">Bắt đầu làm bài (55:00)</button>${S.log.length?`<h2>Lịch sử thi thử gần đây</h2><div class="card">${S.log.slice(-5).reverse().map(r=>`<div style="padding:4px 0;border-bottom:1px solid var(--line)">${esc(r.d)}: <b>${r.t}/300</b> (${r.t>=180?'<span class="done">Đạt</span>':'<span style="color:var(--red)">Chưa đạt</span>'}) — Nghe ${r.a} · Đọc ${r.b} · Viết ${r.c}</div>`).join('')}</div>`:''}</div>`;
  $('#st').onclick=()=>{
    const box=$('#box'),ln=lines(L),pairs=ln.filter(x=>x.next&&/？/.test(x.z)),vs=ln.map(x=>x.v);
    const sent=x=>({ask:'Nghe câu và chọn nghĩa tiếng Việt đúng',audio:x.z,ans:x.v,opts:opts(x.v,vs),note:x.z});
    const reply=(x,audio)=>({ask:audio?'Nghe câu hỏi và chọn câu đáp phù hợp':'Đọc câu hỏi và chọn câu đáp phù hợp',[audio?'audio':'show']:x.z,small:true,ans:x.next,opts:opts(x.next,pairs.map(p=>p.next))});
    const P=shuf(pairs);
    const listen=[...pick(W,5).map(Q.listen),...pick(ln,10).map(sent),...P.slice(0,10).map(x=>reply(x,true))];
    const blanks=shuf(ln).map(x=>{const c=x.seg.map(s=>s[0]).filter(t=>W.some(w=>w.z===t&&t.length>1));if(!c.length)return null;const t=pick(c,1)[0];return{ask:'Chọn từ thích hợp điền vào chỗ trống',show:x.z.replace(t,'（ ＿＿ ）'),small:true,ans:t,opts:opts(t,W.filter(w=>w.z.length===t.length).map(w=>w.z)),note:x.v}}).filter(Boolean).slice(0,5);
    const read=[...pick(W,5).map(Q.py),...blanks,...pick(ln,10).map(x=>({ask:'Câu này có nghĩa là gì?',show:x.z,small:true,ans:x.v,opts:opts(x.v,vs)})),...P.slice(10,15).map(x=>reply(x,false))];
    const write=[...pick(RADICAL_BANK,5).map(Q.radical),...makeWriteBlankQuestions(5)];
    const parts=[['Nghe hiểu (25 câu)',listen],['Đọc hiểu (25 câu)',read],['Viết — 书写 (10 câu)',write]],res=[];
    let curGetter=null,curPart=0,remain=55*60,finished=false;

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
      S.log.push({d:new Date().toLocaleDateString('vi-VN'),t,a,b,c});save();
      const wrong=res.flatMap(r=>r.sc).filter(x=>!x.ok);
      box.innerHTML=`<div class="card"><h2 style="margin-top:0">${t}/300 điểm · ${t>=180?'<span style="color:var(--jade)">ĐẠT CHUẨN HSK 2</span>':'<span style="color:var(--red)">CHƯA ĐẠT (Cần ≥ 180)</span>'}</h2>
        ${autoSubmit?'<p class="py">Đã hết 55 phút làm bài — hệ thống tự động thu bài.</p>':''}
        <p><b>Nghe:</b> ${a}/100 · <b>Đọc:</b> ${b}/100 · <b>Viết:</b> ${c}/100</p>
        <button type="button" class="primary" id="ag">Làm đề thi thử mới</button></div>
        <h2>Chi tiết ${wrong.length} câu cần xem lại</h2>
        <div class="card">${wrong.map(x=>`<div class="line"><div><b>${esc(x.q.ask)}</b> ${x.q.show||x.q.audio?`<span class="zh">${esc(x.q.show||x.q.audio)}</span>`:''}<br>Đáp án đúng: <b style="color:var(--jade)">${esc(x.q.ans)}</b>${x.q.note?`<br><span class="soft">${esc(x.q.note)}</span>`:''}</div></div>`).join('')||'<p>Xuất sắc! Bạn không sai câu nào trong cả 60 câu.</p>'}</div>`;
      $('#ag').onclick=()=>exam();scrollTo(0,0);
    };

    box.innerHTML=`<div class="exam-hud"><div><b id="epart">Phần 1/3</b> · <span id="eprog" class="soft">Câu 1</span></div><div class="row"><span id="etimer" class="timer">55:00</span><button type="button" id="esubmit" class="say">Nộp bài sớm</button></div></div><div id="qz"></div>`;
    $('#esubmit').onclick=()=>{if(confirm('Bạn muốn nộp bài ngay bây giờ? Các câu chưa làm sẽ tính 0 điểm.'))finalize(false)};
    const fmt=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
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
  const link=(u,t)=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
  const table=(h,r)=>`<div class="scroll card"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${r.map(x=>`<tr>${x.map(y=>`<td>${y}</td>`).join('')}</tr>`).join('')}</table></div>`;
  const pairs8=[
    ['<b>二</b> vs <b>两</b>','Dùng <b>两</b> trước lượng từ/đơn vị đếm; dùng <b>二</b> khi đếm số, số thứ tự, ngày tháng.',[['两个人','liǎng gè rén','2 người'],['二月','èryuè','tháng Hai']]],
    ['<b>不</b> vs <b>没</b>','Dùng <b>不</b> phủ định hiện tại/tương lai, thói quen hoặc ý chí; dùng <b>没</b> phủ định việc đã xảy ra hoặc sở hữu (有).',[['我不喝茶。','Wǒ bù hē chá.','Tôi không uống trà.'],['他没来。','Tā méi lái.','Anh ấy chưa đến.']]],
    ['<b>会</b> vs <b>能</b> vs <b>可以</b>','<b>会</b>: kỹ năng do học mà biết (hoặc “sẽ”); <b>能</b>: đủ năng lực/điều kiện; <b>可以</b>: được phép làm.',[['我会说汉语。','Wǒ huì shuō Hànyǔ.','Tôi biết nói tiếng Hán.'],['这里可以坐吗？','Zhèlǐ kěyǐ zuò ma?','Ngồi đây được không?']]],
    ['<b>一点儿</b> vs <b>有点儿</b>','<b>一点儿</b> đứng sau tính từ/động từ (“hơn một chút / một ít”); <b>有点儿</b> đứng trước tính từ (“hơi…”, thường mang ý chê).',[['便宜一点儿','piányi yìdiǎnr','rẻ hơn một chút'],['今天有点儿冷。','Jīntiān yǒudiǎnr lěng.','Hôm nay hơi lạnh.']]],
    ['<b>的</b> vs <b>得</b> vs <b>地</b>','<b>的</b> đứng trước danh từ (sở hữu/định ngữ); <b>得</b> đứng sau động từ nối bổ ngữ mức độ; <b>地</b> đứng sau tính từ làm trạng ngữ trước động từ.',[['我的书','wǒ de shū','sách của tôi'],['跑得很快','pǎo de hěn kuài','chạy rất nhanh'],['高兴地说','gāoxìng de shuō','vui vẻ nói']]],
    ['<b>还是</b> vs <b>或者</b>','Dùng <b>还是</b> trong câu hỏi lựa chọn (“hay là?”); dùng <b>或者</b> trong câu trần thuật (“hoặc là”).',[['你喝茶还是咖啡？','Nǐ hē chá háishi kāfēi?','Bạn uống trà hay cà phê?'],['今天或者明天','jīntiān huòzhě míngtiān','hôm nay hoặc ngày mai']]],
    ['<b>了</b> vs <b>过</b>','<b>了</b> báo hành động hoàn thành hoặc tình huống mới xuất hiện; <b>过</b> nhấn mạnh trải nghiệm đã từng có trong quá khứ.',[['下雨了。','Xiàyǔ le.','Trời mưa rồi.'],['我去过北京。','Wǒ qù guo Běijīng.','Tôi từng đi Bắc Kinh.']]],
    ['<b>怎么</b> vs <b>怎么样</b>','<b>怎么</b> đứng trước động từ hỏi cách thức/lý do (“bằng cách nào / sao lại”); <b>怎么样</b> thường đứng cuối câu hỏi đánh giá/tình trạng (“như thế nào?”).',[['怎么去学校？','Zěnme qù xuéxiào?','Đến trường bằng cách nào?'],['今天天气怎么样？','Jīntiān tiānqì zěnmeyàng?','Thời tiết hôm nay thế nào?']]]
  ];
  app.innerHTML=`<h1>Tài liệu, Cẩm nang ngữ pháp & Kỳ thi HSK 2</h1><p class="soft">Cập nhật theo chuẩn đề cương HSK 3.0 mới. Lịch thi và lệ phí tại từng điểm thi có thể thay đổi, hãy đối chiếu trên trang chính thức trước khi đăng ký.</p>
  <h2>Cấu trúc kỳ thi HSK 2 (Chuẩn HSK 3.0)</h2>${table(['Hạng mục','Thông tin chi tiết'],[
  ['Chuẩn áp dụng','<b>HSK 3.0</b> (áp dụng chính thức từ cuối tháng 12/2026)'],
  ['Lượng từ vựng','<b>500 từ tích lũy</b> (300 từ HSK 1 + 200 từ HSK 2; chuẩn 2.0 cũ chỉ có 300 từ)'],
  ['Cấu trúc đề & Thời gian','<b>60 câu · khoảng 55 phút</b>: Nghe 25 câu (~17 phút) · Đọc 25 câu (~25 phút) · Viết 10 câu (~10 phút)'],
  ['Chi tiết phần Viết (书写) mới','<b>Phần 1 (câu 51–55):</b> Chọn bộ phận/bộ thủ còn thiếu để hoàn thành từ 2 chữ Hán.<br><b>Phần 2 (câu 56–60):</b> Dựa vào ngữ cảnh câu và Pinyin gợi ý để viết 1 chữ Hán còn thiếu vào chỗ trống.'],
  ['Thang điểm & Điểm đạt','Tổng <b>300 điểm</b> (Nghe 100 + Đọc 100 + Viết 100) · Đạt từ <b>180/300 điểm</b>'],
  ['Lịch thi tham khảo 2027 (CTI)','9/1, 14/3, 10/4, 16/5, 26/6, 18/7, 21/8, 12/9, 16/10, 7/11, 11/12'],
  ['Đăng ký & Đề cương gốc',`${link('https://www.chinesetest.cn','chinesetest.cn')} · ${link('https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf','PDF Đề cương HSK 3.0 chính thức')}`]])}
  <h2>Cẩm nang 8 cặp ngữ pháp & từ vựng dễ nhầm nhất (HSK 1–2)</h2>
  ${table(['Cặp dễ nhầm','Quy tắc phân biệt nhanh','Ví dụ thực tế (Bấm để nghe)'],pairs8.map(([pair,rule,exs])=>[pair,rule,exs.map(([z,p,v])=>`<div style="margin-bottom:6px"><span class="zh" style="font-size:18px">${esc(z)}</span> <span class="py">${esc(p)}</span> — ${esc(v)} ${sayBtn(z)}</div>`).join('')]))}
  <h2>Giáo trình và sách khuyên dùng</h2>${table(['Sách / Tài liệu','Công dụng','Lưu ý khi học'],[
  ['<b>新HSK教程 1, 2</b> (New HSK Course — NXB FLTRP, 2026) kèm sách bài tập','Giáo trình chính thống bám sát đề cương HSK 3.0 mới','Bản gốc Trung–Anh, cập nhật đủ 500 từ và bài tập viết chữ'],
  ['<b>Giáo trình chuẩn HSK 1, 2</b> (bản tiếng Việt) kèm sách bài tập','Giải thích tiếng Việt chi tiết, dễ mua tại Việt Nam','Biên soạn theo HSK 2.0 cũ nên cần học bù thêm từ vựng mới trên trang web này'],
  ['<b>Giáo trình Hán ngữ</b> quyển 1, 2','Rèn nền tảng ngữ pháp và đoạn văn dài','Không chia theo cấp từ vựng HSK 3.0'],
  ['Vở luyện viết ô Điền tự cách (田字格)','Tập viết tay 5–10 chữ mỗi ngày','Rất cần thiết cho 10 câu phần Viết (书写) của HSK 2 mới']])}
  <h2>Phương pháp từ các ứng dụng lớn được tích hợp vào trang này</h2>${table(['Ứng dụng tham khảo','Điểm mạnh sư phạm','Trang web này đã áp dụng'],[
  [link('https://www.hellochinese.cc','HelloChinese'),'Chia bài học thành chuỗi từ mới → hội thoại → ngữ pháp → luyện tập + nhận diện giọng nói','Bài học 4 bước rõ ràng + nút “Đọc thử” chấm phát âm trực tiếp bằng micro'],
  [link('https://www.superchinese.com','SuperChinese'),'Học qua tình huống giao tiếp thực tế','29 bài xoay quanh các tình huống đời sống gần gũi'],
  [link('https://www.duolingo.com','Duolingo'),'Trộn nhiều dạng câu hỏi ngắn, phản hồi tức thì','Bài luyện cuối mỗi bài trộn 5 dạng câu hỏi khác nhau'],
  ['LingoDeer','Giải thích ngữ pháp mạch lạc cho người học châu Á','Ngữ pháp tiếng Việt ngắn gọn + bảng 8 cặp từ dễ nhầm + âm Hán Việt cho 100% từ'],
  [link('https://apps.ankiweb.net','Anki'),'Ôn tập ngắt quãng Spaced Repetition','Hộp thẻ Leitner 1–3–7–14–30 ngày lưu ngay trên trình duyệt'],
  [link('https://skritter.com','Skritter'),'Chấm thứ tự từng nét bút chữ Hán','Ô tập viết Điền tự cách chấm nét trực tiếp cho cả 371 chữ Hán'],
  [link('https://www.pleco.com','Pleco'),'Từ điển tra nhanh chữ Hán, bộ thủ, viết tay','Khuyên cài thêm trên điện thoại để tra từ ngoài phạm vi HSK 2']])}
  <h2>Nguồn luyện nghe – đọc miễn phí</h2>${table(['Nguồn học','Kỹ năng rèn luyện'],[
  [link('https://resources.allsetlearning.com/chinese/grammar/','Chinese Grammar Wiki (AllSet)'),'Tra cứu chuyên sâu từng mẫu ngữ pháp theo cấp độ (tiếng Anh)'],
  [link('https://mandarinbean.com','Mandarin Bean'),'Bài đọc ngắn và nghe phân cấp HSK có phiên âm'],
  [link('https://duchinese.net','Du Chinese'),'Truyện đọc phân cấp có giọng đọc tự nhiên'],
  [link('https://www.youtube.com/results?search_query=Mandarin+Corner+HSK+2','Mandarin Corner (YouTube)'),'Luyện nghe hội thoại người bản xứ kèm phụ đề Pinyin'],
  [link('https://www.youtube.com/results?search_query=Yoyo+Chinese+pinyin','Yoyo Chinese (YouTube)'),'Video hướng dẫn khẩu hình Pinyin trực quan']])}
  <p class="soft" style="margin-top:14px">Giấy phép mã nguồn mở: Dữ liệu nét chữ theo <a href="vendor/stroke-data-LICENSE.txt" target="_blank">Arphic Public License</a>; thư viện Hanzi Writer theo <a href="vendor/hanzi-writer-LICENSE.txt" target="_blank">giấy phép MIT</a>.</p>`;
}

updateNavBadges=()=>{
  if(!L.length)return;
  const doneCnt=Object.keys(S.done).length, dueCnt=dueWords().length, pct=Math.round(doneCnt/L.length*100);
  const nd=document.getElementById('nav-done'), nb=document.getElementById('nav-due'),
    pp=document.getElementById('sb-prog-pct'), pb=document.getElementById('sb-prog-bar');
  if(nd)nd.textContent=`${doneCnt}/${L.length}`;
  if(nb){nb.textContent=String(dueCnt);nb.hidden=!dueCnt}
  if(pp)pp.textContent=`${pct}%`;
  if(pb)pb.style.width=`${pct}%`;
};

const routes={'trang-chu':home,'lo-trinh':roadmap,'phat-am':pron,'on-tap':review,'tu-vung':vocab,'thi-thu':exam,'tai-lieu':resources};
function route(){
  stopExamTimer();
  const h=location.hash.slice(1)||'trang-chu';
  document.getElementById('wd')?.remove();
  document.getElementById('pd')?.remove();
  const navKey=/^bai-\d+$/.test(h)?'lo-trinh':(routes[h]?h:'trang-chu');
  $$('#nav a',document).forEach(a=>{
    const on=a.hash==='#'+navKey;
    a.classList.toggle('on',on);
    if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  const m=h.match(/^bai-(\d+)$/);m?lesson(+m[1]-1):(routes[h]||home)();scrollTo(0,0);
}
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
}).catch(()=>{app.innerHTML='<div class="card"><p>Không tải được dữ liệu bài học. Nếu bạn mở file trực tiếp từ máy, hãy chạy máy chủ tĩnh (ví dụ <code>python3 -m http.server 8123</code> trong thư mục <code>public</code>) hoặc mở đường dẫn trên Vercel.</p></div>'});
