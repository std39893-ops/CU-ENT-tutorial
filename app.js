/* CU-ENT AI Tutor
   Static-first architecture: data lives in localStorage. AI is powered by a deterministic tutor engine
   and can optionally call a user-provided secure backend endpoint (never store an API key here).
*/
const STORAGE_PREFIX = 'cuent_ai_profile_v2_';
const LOCAL_SESSION = 'cuent_ai_session_v2';
const SUBJECTS = ['คณิตศาสตร์','ฟิสิกส์','เคมี','การเขียนแบบ','พื้นฐานวิศวกรรม'];
const TOPICS = {
  'คณิตศาสตร์':['จำนวนและพีชคณิต','ฟังก์ชัน','การวัดและเรขาคณิต','สถิติและความน่าจะเป็น','แคลคูลัส'],
  'ฟิสิกส์':['กลศาสตร์','คลื่นและแสง','ไฟฟ้า','แม่เหล็ก','อุณหพลศาสตร์'],
  'เคมี':['อะตอมและตารางธาตุ','สมการเคมี','ปริมาณสาร','พันธะเคมี','สมดุลและกรดเบส'],
  'การเขียนแบบ':['มุมมองภาพ','Orthographic','Isometric','มาตราส่วน','สัญลักษณ์งานเขียนแบบ'],
  'พื้นฐานวิศวกรรม':['ตรรกะและปัญหาเชาวน์','เครื่องมือช่าง','วัสดุและกระบวนการ','ความปลอดภัย','ความรู้วิศวกรรมรอบตัว']
};
const state = {page:'dashboard', quiz:null, chart:null, logged:false, tutorLastTopic:null};
// ผู้ใช้เลือกวิชา/หัวข้อเองได้อิสระสำหรับ Adaptive Quiz — ถ้าไม่เลือกอะไรเลย (null,null) ให้ AI แนะนำอัตโนมัติเหมือนเดิม
let adaptiveFilter = {subject:null, topic:null};

// สูตร/หลักการหลักต่อหัวข้อ ใช้โดย local Tutor Engine (ฟรี ไม่ต้องมี backend)
const FORMULAS = {
  'จำนวนและพีชคณิต':['a² − b² = (a − b)(a + b)','การแก้สมการเชิงเส้น: ย้ายข้างแล้วหารด้วยสัมประสิทธิ์ของตัวแปร'],
  'ฟังก์ชัน':['f(x) หาค่าโดยแทนค่า x ตามนิยามของฟังก์ชัน'],
  'การวัดและเรขาคณิต':['พื้นที่สี่เหลี่ยมผืนผ้า = กว้าง × ยาว','พื้นที่วงกลม = πr²'],
  'สถิติและความน่าจะเป็น':['ค่าเฉลี่ย = ผลรวมข้อมูล ÷ จำนวนข้อมูล','ความน่าจะเป็น = จำนวนผลลัพธ์ที่ต้องการ ÷ จำนวนผลลัพธ์ทั้งหมด'],
  'แคลคูลัส':['power rule: d(xⁿ)/dx = n·xⁿ⁻¹'],
  'กลศาสตร์':['F = ma','v = u + at','s = ut + ½at²','v² = u² + 2as'],
  'คลื่นและแสง':['v = fλ (ความเร็วคลื่น = ความถี่ × ความยาวคลื่น)'],
  'ไฟฟ้า':['I = V/R (กฎของโอห์ม)','P = VI (กำลังไฟฟ้า)'],
  'แม่เหล็ก':['EMF เหนี่ยวนำแปรผันตามอัตราการเปลี่ยนแปลงฟลักซ์แม่เหล็ก'],
  'อุณหพลศาสตร์':['ΔU = Q − W (กฎข้อที่หนึ่งของอุณหพลศาสตร์)','ที่ปริมาตรคงที่ P แปรผันตรงกับ T'],
  'อะตอมและตารางธาตุ':['เลขอะตอม = จำนวนโปรตอนในนิวเคลียส'],
  'สมการเคมี':['ดุลสมการโดยทำให้จำนวนอะตอมแต่ละธาตุเท่ากันทั้งสองข้าง'],
  'ปริมาณสาร':['mol = มวล (g) ÷ มวลโมลาร์ (g/mol)','จำนวนอนุภาค = mol × 6.02×10²³'],
  'สมดุลและกรดเบส':['pH < 7 → กรด, pH = 7 → กลาง, pH > 7 → เบส'],
};
// คำที่คนพิมพ์จริงมักไม่ตรงชื่อหัวข้อเป๊ะ ๆ เลยแมปคำถามพบบ่อย → หัวข้อ
const FORMULA_KEYWORDS = {
  'ความเร็ว':'กลศาสตร์','ความเร่ง':'กลศาสตร์','แรง':'กลศาสตร์',
  'กระแส':'ไฟฟ้า','โวลต์':'ไฟฟ้า','ความต้านทาน':'ไฟฟ้า','วงจร':'ไฟฟ้า',
  'ความยาวคลื่น':'คลื่นและแสง','ความถี่':'คลื่นและแสง',
  'โมล':'ปริมาณสาร','ph':'สมดุลและกรดเบส','กรดเบส':'สมดุลและกรดเบส',
  'อนุพันธ์':'แคลคูลัส','พื้นที่':'การวัดและเรขาคณิต','ความน่าจะเป็น':'สถิติและความน่าจะเป็น','ค่าเฉลี่ย':'สถิติและความน่าจะเป็น',
};
function findTopicInText(text){
  const low=text.toLowerCase();
  for(const t of Object.keys(FORMULAS)) if(low.includes(t.toLowerCase())) return t;
  for(const [kw,t] of Object.entries(FORMULA_KEYWORDS)) if(low.includes(kw)) return t;
  return null;
}

function defaultData(email=''){
  return {name:'',email,examDate:'',createdAt:Date.now(),history:[],topicStats:{},confidenceStats:{},plan:[],aiEndpoint:'',useRemoteAI:false,emailDomainOk:false};
}
function normalizeEmail(email){return String(email||'').trim().toLowerCase()}
function storageKey(email){return STORAGE_PREFIX + encodeURIComponent(normalizeEmail(email)).replace(/%/g,'_')}
function loadProfile(email){
  try{return {...defaultData(email), ...JSON.parse(localStorage.getItem(storageKey(email))||'{}'), email:normalizeEmail(email)}}catch{return defaultData(normalizeEmail(email))}
}
function save(){
  if(!data.email)return;
  localStorage.setItem(storageKey(data.email),JSON.stringify(data));
}
function clearSession(){sessionStorage.removeItem(LOCAL_SESSION)}
function rememberLocalSession(email){sessionStorage.setItem(LOCAL_SESSION,normalizeEmail(email))}
function getLocalSession(){return normalizeEmail(sessionStorage.getItem(LOCAL_SESSION)||'')}

// ---------- Email domain check (no backend needed) ----------
// บล็อกโดเมนอีเมลทิ้ง/อีเมลชั่วคราวที่พบบ่อย ป้องกันคนสมัครด้วยอีเมลปลอมแบบง่ายที่สุด
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com','10minutemail.com','10minutemail.net','guerrillamail.com','guerrillamail.info',
  'tempmail.com','temp-mail.org','yopmail.com','yopmail.fr','throwawaymail.com','trashmail.com',
  'fakeinbox.com','getnada.com','sharklasers.com','dispostable.com','maildrop.cc','mohmal.com',
  'mintemail.com','emailondeck.com','moakt.com','tempail.com','mailnesia.com','burnermail.io',
  'crazymailing.com','spamgourmet.com','mailcatch.com','discard.email','tempinbox.com','fake-mail.net'
]);
const emailCheckCache = new Map();
// เช็คว่าโดเมนของอีเมลนี้ "รับจดหมายได้จริง" โดยดู MX record ผ่าน DNS-over-HTTPS ของ Google
// (ไม่ต้องมี API key, เรียกจาก client ได้ตรง ๆ เพราะเป็น public DoH endpoint)
async function checkEmailDomain(email){
  const domain=(email.split('@')[1]||'').toLowerCase().trim();
  if(!domain) return {ok:false,reason:'invalid'};
  if(DISPOSABLE_DOMAINS.has(domain)) return {ok:false,reason:'disposable'};
  if(emailCheckCache.has(domain)) return emailCheckCache.get(domain);
  let result;
  try{
    const mxRes=await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`);
    const mxJson=await mxRes.json();
    if(mxJson.Answer?.length){
      result={ok:true,reason:'mx'};
    }else{
      // บางโดเมนไม่มี MX แต่ตั้ง mail server ไว้ที่ A record แทน (ตาม RFC 5321 fallback)
      const aRes=await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A`);
      const aJson=await aRes.json();
      result=aJson.Answer?.length ? {ok:true,reason:'a-fallback'} : {ok:false,reason:'no-mx'};
    }
  }catch(err){
    console.warn('Email domain check failed (network) — allowing through unchecked',err);
    result={ok:true,reason:'unchecked'};
  }
  emailCheckCache.set(domain,result);
  return result;
}
function emailCheckMessage(res){
  if(res.reason==='invalid') return 'รูปแบบอีเมลไม่ถูกต้อง';
  if(res.reason==='disposable') return 'ดูเหมือนเป็นอีเมลทิ้ง/อีเมลชั่วคราว กรุณาใช้อีเมลจริงที่เช็คได้';
  if(res.reason==='no-mx') return 'ไม่พบเซิร์ฟเวอร์รับอีเมลของโดเมนนี้ ลองตรวจสอบว่าพิมพ์อีเมลถูกต้อง';
  return '';
}

let data=defaultData(getLocalSession());
if(getLocalSession()) {data=loadProfile(getLocalSession());state.logged=!!data.name}
function esc(s){return String(s??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[m]))}
function initials(){return (data.name||data.email||'U').trim().slice(0,1).toUpperCase()}
function daysLeft(){if(!data.examDate)return null; const diff=Math.ceil((new Date(data.examDate+'T23:59:59')-new Date())/86400000); return diff}
function toast(msg){const el=document.querySelector('#toast');if(!el)return;el.textContent=msg;el.classList.add('show');clearTimeout(window._toast);window._toast=setTimeout(()=>el.classList.remove('show'),2400)}
function icon(){if(window.lucide)lucide.createIcons()}
function renderAuth(title='สมัคร / เข้าสู่ระบบ',message='ข้อมูลการเรียนจะแยกตามอีเมลของคุณ และระบบจะตรวจว่าโดเมนอีเมลรับจดหมายได้จริง ไม่ใช่อีเมลทิ้ง'){
  $('#authView').classList.remove('hidden');$('#appView').classList.add('hidden');
  const note=$('#authModeNote'); if(note) note.innerHTML=`<i data-lucide="mail-check"></i><span>${esc(message)}</span>`;
  const submit=$('#loginForm button[type="submit"]'); if(submit) submit.innerHTML='<i data-lucide="sparkles"></i> '+esc(title);
  const email=$('#emailInput'); if(email&&data.email) email.value=data.email;
  const name=$('#nameInput'); if(name&&data.name) name.value=data.name;
  const date=$('#examDateInput'); if(date&&data.examDate) date.value=data.examDate;
  icon();
}
function showAuthStatus(msg,kind='info'){
  const note=$('#authModeNote');if(!note)return;note.className='auth-mode '+kind;note.innerHTML=`<i data-lucide="${kind==='error'?'circle-alert':'info'}"></i><span>${esc(msg)}</span>`;icon();
}

// ---------- Question engine ----------
let seedCounter=0;
// กันตัวเลือกซ้ำ: ตัวเลือกแรก (index 0) คือคำตอบที่ถูกเสมอตามธรรมเนียมของไฟล์นี้ จึงไม่แตะ
// ตัวเลือกถัดไปถ้าซ้ำกับตัวที่เจอมาก่อน จะขยับ "ตัวเลขท้ายสุด" ในสตริงนั้นให้ไม่ชนกัน (คงหน่วย/ข้อความเดิมไว้)
function bumpNumeric(str, salt){
  const nums = str.match(/-?\d+(\.\d+)?/g);
  if(!nums) return str + ' ';
  const last = nums[nums.length - 1];
  const lastIndex = str.lastIndexOf(last);
  const bumped = +(parseFloat(last) + salt).toFixed(2);
  return str.slice(0, lastIndex) + bumped + str.slice(lastIndex + last.length);
}
function dedupeOptions(opts){
  const seen = new Set();
  return opts.map((opt, i) => {
    let val = String(opt), salt = i + 2, guard = 0;
    while (seen.has(val) && guard < 25){ val = bumpNumeric(String(opt), salt); salt += 3; guard++; }
    seen.add(val);
    return val;
  });
}
function mc(id,subject,topic,q,opts,answer,exp,difficulty='ปานกลาง'){return {id,subject,topic,q,opts:dedupeOptions(opts),answer,exp,difficulty}}
function makeQuestions(){
  const q=[]; let id=1;
  // Math - diverse, deterministic numerical questions
  for(let i=1;i<=14;i++){
    const a=3+i,b=2+(i%5), c=a+b;
    if(i<=4) q.push(mc('M'+id++,'คณิตศาสตร์','จำนวนและพีชคณิต',`ถ้า x = ${a} และ y = ${b} แล้ว ${a}x − ${b}y มีค่าเท่าใด?`,[String(a*a-b*b),String(a*a+b*b),String(a*b),String(c)],0,`แทนค่าได้ ${a}(${a}) − ${b}(${b}) = ${a*a} − ${b*b} = ${a*a-b*b}`,'ง่าย'));
    else if(i<=8){const r=i+2; q.push(mc('M'+id++,'คณิตศาสตร์','ฟังก์ชัน',`กำหนด f(x) = ${r}x − ${i}. ค่า f(${b}) เท่ากับเท่าใด?`,[String(r*b-i),String(r*b+i),String(r+b-i),String(r*(b-i))],0,`แทน x=${b}: ${r}(${b})−${i} = ${r*b-i}`,'ง่าย'))}
    else if(i<=11){const p=i+1, n=i+4; const val=n*(n+1)/2; q.push(mc('M'+id++,'คณิตศาสตร์','สถิติและความน่าจะเป็น',`มีลูกบอล ${n} ลูก โดย ${p} ลูกเป็นสีแดง ถ้าหยิบ 1 ลูกแบบสุ่ม ความน่าจะเป็นที่จะได้สีแดงคือเท่าใด?`,[`${p}/${n}`,`${n}/${p}`,`${p}/${n+1}`,`${p-1}/${n}`],0,`จำนวนผลที่พึงประสงค์ ${p} จากทั้งหมด ${n} จึงเป็น ${p}/${n}`,'ปานกลาง'))}
    else {const coef=i-8; q.push(mc('M'+id++,'คณิตศาสตร์','แคลคูลัส',`ถ้า f(x) = x² + ${coef}x แล้ว f′(x) คือข้อใด?`,[`2x + ${coef}`,`x + ${coef}`,`2x − ${coef}`,`x² + ${coef}`],0,'ใช้กฎ d(x²)/dx = 2x และ d(kx)/dx = k','ปานกลาง'))}
  }
  // Physics
  for(let i=1;i<=14;i++){
    if(i<=5){const m=2+i, a=3+(i%3), F=m*a; q.push(mc('P'+id++,'ฟิสิกส์','กลศาสตร์',`วัตถุมวล ${m} kg ถูกแรงลัพธ์ทำให้มีความเร่ง ${a} m/s² แรงลัพธ์มีค่าเท่าใด?`,[`${F} N`,`${m+a} N`,`${F+2} N`,`${m/a} N`],0,'ใช้กฎข้อที่ 2 ของนิวตัน F = ma'))}
    else if(i<=8){const v=5+i, r=2; q.push(mc('P'+id++,'ฟิสิกส์','คลื่นและแสง',`คลื่นเดินทางด้วยความเร็ว ${v*10} m/s และมีความถี่ ${r*5} Hz ความยาวคลื่นเท่าใด?`,[`${v} m`,`${v/2} m`,`${v*2} m`,`${r} m`],0,'ใช้ λ = v/f'))}
    else if(i<=11){const V=12+i, R=2+(i%4), I=+(V/R).toFixed(2); q.push(mc('P'+id++,'ฟิสิกส์','ไฟฟ้า',`วงจรมีความต่างศักย์ ${V} V และความต้านทาน ${R} Ω กระแสประมาณเท่าใด?`,[`${I} A`,`${R/V} A`,`${(V+R).toFixed(2)} A`,`${(V*R).toFixed(2)} A`],0,'ใช้กฎของโอห์ม I = V/R','ปานกลาง'))}
    else {const T=20+i, Q=4; q.push(mc('P'+id++,'ฟิสิกส์','อุณหพลศาสตร์',`หากระบบดูดความร้อนเข้า ${Q*25} J โดยไม่มีการทำงานออกจากระบบ การเปลี่ยนแปลงพลังงานภายในเป็นเท่าใด?`,[`${Q*25} J`,`${-Q*25} J`,`0 J`,`${Q*50} J`],0,'จากกฎข้อที่หนึ่งของอุณหพลศาสตร์ เมื่อ W=0 จะได้ ΔU=Q','ง่าย'))}
  }
  // Chemistry
  for(let i=1;i<=14;i++){
    if(i<=4){q.push(mc('C'+id++,'เคมี','อะตอมและตารางธาตุ',`ธาตุที่มีเลขอะตอม ${i+6} มีโปรตอนกี่ตัว?`,[String(i+6),String(i+5),String(i+7),String(2*i+6)],0,'เลขอะตอมเท่ากับจำนวนโปรตอน','ง่าย'))}
    else if(i<=8){q.push(mc('C'+id++,'เคมี','สมการเคมี',`สมการ ${2+i}H₂ + O₂ → H₂O ควรเติมสัมประสิทธิ์หน้า H₂ อย่างน้อยเป็นเท่าใดเพื่อดุลสมการเมื่อพิจารณา O₂ 1 โมเลกุล?`,[String(2),String(1),String(3),String(4)],0,'ต้องใช้ H₂ จำนวน 2 โมเลกุลต่อ O₂ 1 โมเลกุลเพื่อให้ H และ O สมดุล','ปานกลาง'))}
    else if(i<=11){const mol=1+(i%4), MM=10+i; q.push(mc('C'+id++,'เคมี','ปริมาณสาร',`สารมวล ${mol*MM} g มีมวลโมลาร์ ${MM} g/mol จะมีจำนวนกี่ mol?`,[String(mol),String(mol+1),String(MM),String((mol*MM))],0,'จำนวนโมล = มวล / มวลโมลาร์'))}
    else {const acid= i-7; q.push(mc('C'+id++,'เคมี','สมดุลและกรดเบส',`สารละลายกรดมี pH = ${acid}. ข้อใดอธิบายได้ถูกต้องที่สุด?`,['เป็นกรด','เป็นเบส','เป็นกลาง','สรุปไม่ได้'],0,'pH ต่ำกว่า 7 จัดว่าเป็นสารละลายกรด','ง่าย'))}
  }
  // Drawing / Engineering conceptual, no images needed
  const drawing = [
    ['ภาพฉาย Orthographic','ในการอ่านแบบ Orthographic มุมมองด้านหน้าใช้เพื่อสื่อข้อมูลหลักด้านใด?',['รูปทรงและรายละเอียดด้านหน้า','สีของชิ้นงาน','ความหนักของชิ้นงาน','ราคาวัตถุดิบ'],0,'ภาพฉายด้านหน้าเน้นรูปทรงและรายละเอียดที่มองจากด้านหน้า'],
    ['Isometric','มุมมาตรฐานที่ใช้สร้างแนวแกนหลักในภาพ Isometric โดยทั่วไปคือข้อใด?',['ประมาณ 120° ระหว่างแกน','30° ระหว่างแกน','45° ระหว่างแกน','90° ระหว่างแกน'],0,'แกนทั้งสามมีความสัมพันธ์สมมาตร โดยมุมระหว่างแกนประมาณ 120°'],
    ['มาตราส่วน','ถ้าแบบกำหนดมาตราส่วน 1:2 หมายความว่าอย่างไร?',['แบบมีขนาดครึ่งหนึ่งของของจริง','แบบใหญ่กว่าของจริง 2 เท่า','แบบเท่าของจริง','วัดไม่ได้'],0,'1:2 หมายถึง 1 หน่วยบนแบบแทน 2 หน่วยของจริง'],
    ['สัญลักษณ์งานเขียนแบบ','เส้นหนาทึบในแบบชิ้นงานมักใช้แทนอะไร?',['ขอบที่มองเห็น','แนวศูนย์กลาง','ขอบที่ซ่อน','แนวช่วย'],0,'เส้นทึบหนามักใช้บอกขอบหรือเส้นที่มองเห็น'],
    ['การวัด','เครื่องมือใดเหมาะกับการวัดเส้นผ่านศูนย์กลางภายนอกอย่างละเอียด?',['เวอร์เนียร์คาลิปเปอร์','ประแจ','ค้อน','เลื่อย'],0,'เวอร์เนียร์คาลิปเปอร์ใช้วัดมิติภายนอก/ภายในได้ละเอียด']
  ]; drawing.forEach((x,i)=>q.push(mc('D'+id++,'การเขียนแบบ',x[0],x[1],x[2],x[4],x[4],'ง่าย')));
  const eng=[
    ['ตรรกะและปัญหาเชาวน์','ถ้า A > B และ B > C ข้อใดต้องเป็นจริง?',['A > C','C > A','A = C','สรุปไม่ได้'],0,'อสมการเรียงลำดับแบบถ่ายทอดทำให้ A > C'],
    ['เครื่องมือช่าง','สว่านไฟฟ้าควรตรวจสิ่งใดก่อนเริ่มใช้งานมากที่สุด?',['สายไฟ/หัวจับและอุปกรณ์ป้องกัน','สีตัวเครื่อง','ยี่ห้อ','น้ำหนักกล่อง'],0,'ตรวจสภาพอุปกรณ์และความปลอดภัยก่อนใช้งาน'],
    ['วัสดุและกระบวนการ','วัสดุใดนำไฟฟ้าได้ดีโดยทั่วไป?',['ทองแดง','แก้ว','ยาง','ไม้แห้ง'],0,'ทองแดงมีอิเล็กตรอนอิสระและใช้ทำตัวนำไฟฟ้ากว้างขวาง'],
    ['ความปลอดภัย','เมื่อต้องทำงานกับเครื่องจักรที่มีชิ้นส่วนหมุน ควรทำอย่างไร?',['เก็บผม/เสื้อผ้าให้รัดกุม','สวมเสื้อหลวม','ถอดแว่นตา','เพิ่มความเร็วเครื่อง'],0,'ลดโอกาสที่สิ่งของหรือเสื้อผ้าจะเข้าไปพันชิ้นส่วนหมุน'],
    ['ความรู้วิศวกรรมรอบตัว','ข้อใดสื่อถึงแนวคิด “Factor of Safety” ได้ดีที่สุด?',['ออกแบบให้รับภาระได้มากกว่าภาระใช้งานที่คาด','ใช้วัสดุน้อยที่สุดเสมอ','ลดขนาดให้เล็กที่สุด','ทำงานโดยไม่ต้องตรวจสอบ'],0,'Factor of Safety คืออัตราส่วนความสามารถรับภาระต่อภาระออกแบบ/ใช้งานที่กำหนด']
  ]; eng.forEach((x,i)=>q.push(mc('E'+id++,'พื้นฐานวิศวกรรม',x[0],x[1],x[2],x[4],x[4],'ง่าย')));
  const extra = [
    ['คณิตศาสตร์','การวัดและเรขาคณิต','สี่เหลี่ยมผืนผ้ามีด้านยาว 12 และกว้าง 5 หน่วย พื้นที่เท่าใด?',['60','34','17','120'],0,'พื้นที่ = ยาว × กว้าง = 12 × 5'],
    ['คณิตศาสตร์','สถิติและความน่าจะเป็น','ค่าเฉลี่ยของ 4, 8, 10, 18 เท่ากับเท่าใด?',['10','8','9','12'],0,'ผลรวม 40 หาร 4 ได้ 10'],
    ['คณิตศาสตร์','แคลคูลัส','อนุพันธ์ของ 5x^3 คือข้อใด?',['15x²','5x²','15x³','3x²'],0,'ใช้ power rule: 3×5x²'],
    ['คณิตศาสตร์','ฟังก์ชัน','ถ้า 2x+6=20 แล้ว x เท่ากับเท่าใด?',['7','8','6','13'],0,'ย้าย 6 ได้ 2x=14 ดังนั้น x=7'],
    ['ฟิสิกส์','กลศาสตร์','รถวิ่งจากหยุดนิ่งด้วยความเร่งคงที่ 2 m/s² เป็นเวลา 5 s จะมีความเร็วเท่าใด?',['10 m/s','7 m/s','2.5 m/s','25 m/s'],0,'v=u+at=0+2(5)=10'],
    ['ฟิสิกส์','ไฟฟ้า','ตัวต้านทาน 6 Ω ต่อกับ 12 V มีกระแสเท่าใด?',['2 A','0.5 A','6 A','72 A'],0,'I=V/R=12/6=2'],
    ['ฟิสิกส์','คลื่นและแสง','เมื่อความถี่เพิ่มเป็น 2 เท่าโดยความเร็วคลื่นคงเดิม ความยาวคลื่นจะเป็นอย่างไร?',['ลดครึ่งหนึ่ง','เพิ่ม 2 เท่า','เท่าเดิม','เป็นศูนย์'],0,'จาก λ=v/f เมื่อ f เพิ่ม 2 เท่า λ จึงลดครึ่งหนึ่ง'],
    ['ฟิสิกส์','แม่เหล็ก','อุปกรณ์ใดใช้หลักการเหนี่ยวนำแม่เหล็กไฟฟ้าโดยตรง?',['เครื่องกำเนิดไฟฟ้า','ถ่านไฟฉาย','เทอร์โมมิเตอร์','หลอดแก้ว'],0,'เครื่องกำเนิดไฟฟ้าอาศัยการเปลี่ยนฟลักซ์แม่เหล็ก'],
    ['ฟิสิกส์','อุณหพลศาสตร์','ถ้าอุณหภูมิของแก๊สอุดมคติเพิ่มขึ้น โดยปริมาตรคงที่ ความดันจะเป็นอย่างไร?',['เพิ่มขึ้น','ลดลง','คงเดิม','เป็นศูนย์'],0,'ที่ V คงที่ P แปรผันตาม T สัมบูรณ์'],
    ['เคมี','พันธะเคมี','พันธะระหว่างไอออนบวกกับไอออนลบเรียกว่าอะไร?',['พันธะไอออนิก','พันธะโลหะ','พันธะไฮโดรเจน','พันธะโคเวเลนต์'],0,'แรงยึดเหนี่ยวทางไฟฟ้าสถิตระหว่างไอออนต่างประจุคือพันธะไอออนิก'],
    ['เคมี','ปริมาณสาร','สาร 0.5 mol มีอนุภาคประมาณเท่าใด?',['3.01×10^23','6.02×10^23','1.20×10^24','0.5×10^23'],0,'จำนวนอนุภาค = mol × เลขอาโวกาโดร'],
    ['เคมี','สมดุลและกรดเบส','สารละลาย pH=7 ที่อุณหภูมิห้องโดยทั่วไปจัดเป็นอะไร?',['กลาง','กรดแก่','เบสแก่','บัฟเฟอร์เสมอ'],0,'pH 7 โดยทั่วไปใช้เป็นค่ากลางสำหรับน้ำที่อุณหภูมิห้อง'],
    ['การเขียนแบบ','Orthographic','ภาพฉายด้านบนช่วยสื่อข้อมูลใดได้เด่นที่สุด?',['ความกว้างและความลึก','สี','มวล','ชนิดโลหะ'],0,'Top view ช่วยเห็นความกว้างและความลึกของชิ้นงาน'],
    ['การเขียนแบบ','Isometric','ภาพ Isometric ใช้ประโยชน์เด่นในข้อใด?',['สื่อรูปทรงสามมิติในภาพเดียว','แทนค่าแรง','บอกอุณหภูมิ','คำนวณกระแส'],0,'ช่วยให้มองความสัมพันธ์ของมิติทั้งสามได้ในภาพเดียว'],
    ['การเขียนแบบ','มาตราส่วน','แบบ 1:5 ถ้าชิ้นงานจริงยาว 100 mm บนแบบควรยาวเท่าใด?',['20 mm','50 mm','100 mm','500 mm'],0,'100 ÷ 5 = 20 mm'],
    ['พื้นฐานวิศวกรรม','ตรรกะและปัญหาเชาวน์','ลำดับ 2, 4, 8, 16, ? ควรเป็นเท่าใด?',['32','24','30','20'],0,'แต่ละพจน์คูณ 2'],
    ['พื้นฐานวิศวกรรม','วัสดุและกระบวนการ','โลหะใดมีน้ำหนักเบาและใช้ในงานอากาศยานอย่างแพร่หลาย?',['อะลูมิเนียม','ตะกั่ว','ปรอท','ทองคำ'],0,'อะลูมิเนียมมีความหนาแน่นต่ำและมีอัตราส่วนความแข็งแรงต่อน้ำหนักดี'],
    ['พื้นฐานวิศวกรรม','ความปลอดภัย','อุปกรณ์ป้องกันดวงตาเหมาะที่สุดเมื่อใด?',['งานที่มีเศษวัสดุหรือประกายไฟ','งานอ่านหนังสือ','งานพักผ่อน','การประชุม'],0,'ช่วยป้องกันเศษวัสดุและประกายไฟกระเด็นเข้าตา']
  ];
  extra.forEach((x,i)=>q.push(mc('X'+id++,x[0],x[1],x[2],x[3],x[4],x[5],i%3===0?'ยาก':'ปานกลาง')));
  return q;
}
const QUESTIONS=makeQuestions();
function shuffled(arr){return [...arr].sort(()=>Math.random()-.5)}
function sampleQuestions(n, filters={}){
  let list=QUESTIONS.filter(q=>!filters.subject||q.subject===filters.subject).filter(q=>!filters.topic||q.topic===filters.topic);
  return shuffled(list).slice(0,n);
}
function generatedQuestion(subject,topic,difficulty){
  const base=sampleQuestions(1,{subject,topic})[0] || shuffled(QUESTIONS.filter(q=>q.subject===subject))[0];
  if(!base)return null;
  return {...base,id:base.id+'-g'+(++seedCounter),generated:true,difficulty:difficulty||base.difficulty,q:`[AI Generated] ${base.q}`};
}

// ---------- Analysis engine ----------
function getStats(){
  const stats={}; SUBJECTS.forEach(s=>stats[s]={attempts:0,correct:0,time:0,weighted:0});
  for(const h of data.history){const st=stats[h.subject]||{attempts:0,correct:0,time:0,weighted:0};st.attempts++;st.correct+=h.correct?1:0;st.time+=h.time||0;st.weighted+=h.correct?1:0;}
  return stats;
}
function scoreForSubject(s){const st=getStats()[s]; return st.attempts?Math.round(st.correct/st.attempts*100):null}
function topicScore(topic){const a=(data.topicStats||{})[topic];return a?.attempts?Math.round(a.correct/a.attempts*100):null}
function analyze(){
  const subjectScores=SUBJECTS.map(s=>({subject:s,score:scoreForSubject(s)??0,attempts:getStats()[s].attempts}));
  const sorted=[...subjectScores].sort((a,b)=>a.score-b.score);
  const weakest=sorted.slice(0,2), strongest=[...subjectScores].filter(x=>x.attempts>0).sort((a,b)=>b.score-a.score).slice(0,2);
  const topicRows=[]; for(const [sub,topics] of Object.entries(TOPICS)){for(const t of topics){topicRows.push({subject:sub,topic:t,score:topicScore(t)??0,attempts:(data.topicStats?.[t]?.attempts||0)})}}
  topicRows.sort((a,b)=>(a.attempts?0:1)-(b.attempts?0:1) || a.score-b.score);
  const focus=topicRows.slice(0,5);
  const overall=data.history.length?Math.round(data.history.filter(x=>x.correct).length/data.history.length*100):0;
  const conf=Object.values(data.confidenceStats||{});
  const avgConf=conf.length?Math.round(conf.reduce((a,b)=>a+(b.total||0),0)/Math.max(1,conf.reduce((a,b)=>a+(b.attempts||0),0))*100):0;
  return {subjectScores,weakest,strongest,focus,overall,avgConf};
}
function addHistory(q,selected,time,confidence,mode='practice'){
  const correct=selected===q.answer;
  data.history.push({id:q.id,subject:q.subject,topic:q.topic,correct,time,confidence:confidence||'ไม่ระบุ',mode,ts:Date.now()});
  data.topicStats[q.topic]??={attempts:0,correct:0}; data.topicStats[q.topic].attempts++; if(correct)data.topicStats[q.topic].correct++;
  data.confidenceStats[confidence||'ไม่ระบุ']??={attempts:0,total:0}; data.confidenceStats[confidence||'ไม่ระบุ'].attempts++; if(correct)data.confidenceStats[confidence||'ไม่ระบุ'].total++;
  save(); return correct;
}
function confidenceRisk(){const rows={}; for(const [k,v] of Object.entries(data.confidenceStats||{})) rows[k]=v.attempts?Math.round(v.total/v.attempts*100):0; return rows}
function estimatedReadiness(){
  if(!data.history.length)return 0;
  const a=analyze();
  const mock=data.history.filter(x=>x.mode==='mockFinal');
  const base=mock.length?Math.round(mock.reduce((s,x)=>s+(x.score||0),0)/mock.length):a.overall;
  return Math.round((base*.75)+Math.min(100,data.history.length/50*100)*.25);
}

// ---------- UI ----------
const $=s=>document.querySelector(s); const $$=s=>[...document.querySelectorAll(s)];
function setPage(page){state.page=page; $('.nav-item.active')?.classList.remove('active'); $(`.nav-item[data-page="${page}"]`)?.classList.add('active'); render(); $('.sidebar').classList.remove('open')}
function header(page,title,eyebrow){$('#pageTitle').textContent=title;$('#pageEyebrow').textContent=eyebrow||'CU-ENT AI TUTOR';const d=daysLeft();$('#daysLeft').textContent=d===null?'—':Math.max(0,d)}
function render(){
  if(!data.name){$('#authView').classList.remove('hidden');$('#appView').classList.add('hidden');return}
  $('#authView').classList.add('hidden');$('#appView').classList.remove('hidden');$('#sideName').textContent=data.name||'ผู้เรียน';$('#sideGoal').textContent=data.email||'';$('#sideAvatar').textContent=initials();$('#topAvatar').textContent=initials();
  const pages={dashboard:['Dashboard','YOUR COMMAND CENTER'],diagnostic:['Diagnostic Test','BASELINE ANALYSIS'],adaptive:['Adaptive Quiz','PERSONALIZED PRACTICE'],mock:['Mock Exam','70 QUESTIONS • 180 MIN'],tutor:['AI Tutor','YOUR PRIVATE COACH'],plan:['Study Plan','AI PRIORITY ENGINE'],analytics:['Analytics','PERFORMANCE INTELLIGENCE'],topics:['คลังความรู้','KNOWLEDGE MAP'],settings:['ตั้งค่า AI','AI CONNECTION & PRIVACY']};
  header(state.page,...pages[state.page]);
  const fn={dashboard:renderDashboard,diagnostic:renderDiagnostic,adaptive:renderAdaptive,mock:renderMock,tutor:renderTutor,plan:renderPlan,analytics:renderAnalytics,topics:renderTopics,settings:renderSettings}[state.page]; fn(); icon();
}
function renderDashboard(){
  const a=analyze(), readiness=estimatedReadiness(), d=daysLeft();
  $('#content').innerHTML=`
  <section class="hero">
    <div class="hero-card glass">
      <div class="eyebrow">PERSONAL COMMAND CENTER</div>
      <h3>พร้อมลุย CU-ENT<br>แบบมี AI อยู่ข้าง ๆ 🤖</h3>
      <p>${data.history.length?`ตอนนี้ระบบเห็นภาพการเรียนของ ${esc(data.name)} แล้ว — จุดที่ควรเร่งที่สุดคือ <b>${esc(a.focus[0].topic)}</b> และ <b>${esc(a.focus[1].topic)}</b>`:'เริ่มจาก Diagnostic Test 10 ข้อ เพื่อให้ AI รู้ว่าควรติวอะไร ก่อนเสียเวลาอ่านทุกอย่างเท่ากัน'}</p>
      <div class="hero-actions"><button class="btn btn-primary" onclick="setPage('diagnostic')"><i data-lucide="scan-search"></i> ${data.history.length?'อัปเดตจุดอ่อน':'เริ่มวัดระดับ'}</button><button class="btn" onclick="setPage('adaptive')"><i data-lucide="brain-circuit"></i> ฝึกทันที</button></div>
    </div>
    <div class="hero-card glass"><div class="eyebrow">READINESS</div><div class="kpi"><div><div class="muted tiny">ความพร้อมโดยประมาณ</div><strong>${readiness}%</strong></div><div class="tag">ข้อมูลจากการทำข้อสอบ</div></div><div class="progress" style="margin:13px 0 8px"><span style="width:${readiness}%"></span></div><div class="muted tiny">${d===null?'ตั้งวันสอบเพื่อให้ AI คำนวณเวลา':d>0?`เหลือ ${d} วัน — ทุกนาทีมีค่า`: 'วันสอบผ่านแล้ว • ใช้โหมดฝึกต่อเนื่องได้'}</div></div>
  </section>
  <section class="grid-3">
    <div class="panel"><div class="panel-head"><h4>คะแนนรวม</h4><span class="tag">Accuracy</span></div><div class="kpi"><strong>${a.overall}%</strong><i data-lucide="target"></i></div><div class="progress" style="margin-top:10px"><span style="width:${a.overall}%"></span></div><div class="muted tiny" style="margin-top:7px">จาก ${data.history.length} ข้อที่เคยทำ</div></div>
    <div class="panel"><div class="panel-head"><h4>โจทย์ที่ทำ</h4><span class="tag">Volume</span></div><div class="kpi"><strong>${data.history.length}</strong><i data-lucide="list-checks"></i></div><div class="muted tiny" style="margin-top:10px">${data.history.length<20?'แนะนำให้เก็บข้อมูลอย่างน้อย 20–30 ข้อ':'ข้อมูลเริ่มแน่นพอให้ AI วิเคราะห์'}</div></div>
    <div class="panel"><div class="panel-head"><h4>เวลา/ความมั่นใจ</h4><span class="tag">Exam skill</span></div><div class="kpi"><strong>${avgTime()}s</strong><i data-lucide="timer"></i></div><div class="muted tiny" style="margin-top:10px">เฉลี่ยต่อข้อที่ตอบไปแล้ว</div></div>
  </section>
  <section class="grid-2">
    <div class="panel"><div class="panel-head"><h3>AI Priority Engine</h3><button class="btn btn-ghost" onclick="setPage('plan')">ดูแผน <i data-lucide="arrow-up-right"></i></button></div>${a.focus.slice(0,4).map((x,i)=>`<div class="recommendation"><div class="icon-wrap"><i data-lucide="${i<2?'flame':'book-open'}"></i></div><div><b>${esc(x.topic)} <span class="tag">${x.score}%</span></b><p>${!data.history.length?'ยังไม่มีข้อมูล — ทำ Diagnostic ก่อนเพื่อให้ AI จัด Priority ได้แม่นยำ':i===0?'เร่งก่อน เพราะคะแนนต่ำและมีโอกาสดึงคะแนนได้เร็วที่สุด':i===1?'ควรฝึกโจทย์ซ้ำเพื่อปิดช่องว่าง':'ทบทวนสม่ำเสมอเพื่อไม่ให้ความรู้ตก'}</p></div></div>`).join('')}</div>
    <div class="panel"><div class="panel-head"><h3>วิชาภาพรวม</h3><button class="btn btn-ghost" onclick="setPage('analytics')">ดูละเอียด</button></div>${a.subjectScores.map(s=>`<div class="subject-card"><div class="subject-top"><span class="subject-name">${esc(s.subject)}</span><span class="status-pill ${s.attempts===0?'status-mid':s.score>=75?'status-good':s.score>=55?'status-mid':'status-low'}">${s.score}%</span></div><div class="progress"><span style="width:${s.score}%"></span></div><div class="subject-meta"><span>${s.attempts} ข้อ</span><span>${s.attempts===0?'ยังไม่วัด':s.score>=75?'แข็งแรง':s.score>=55?'ควรเสริม':'ต้องเร่ง'}</span></div></div>`).join('')}</div>
  </section>`;
}
function avgTime(){const h=data.history.filter(x=>x.time);return h.length?Math.round(h.reduce((a,b)=>a+b.time,0)/h.length):0}
function renderDiagnostic(){
  if(state.quiz?.type==='diagnostic') return renderQuiz();
  $('#content').innerHTML=`<div class="quiz-wrap"><div class="panel quiz-card"><div class="eyebrow">BASELINE • 10 QUESTIONS</div><h3 style="font-size:28px;margin:6px 0">ให้ AI รู้จักคุณก่อน</h3><p class="muted">ชุดนี้ครอบคลุม 5 กลุ่มหลักของ CU-ENT แบบแนวใกล้เคียง ไม่ใช่ข้อสอบจริงที่หลุดมา ระบบจะเอาคำตอบ + เวลา + ความมั่นใจ ไปสร้างโปรไฟล์จุดแข็ง/จุดอ่อน</p><div class="grid-3" style="margin-top:14px"><div class="mini-stat"><div class="label">จำนวนข้อ</div><div class="value">10</div><small>ประมาณ 15–20 นาที</small></div><div class="mini-stat"><div class="label">วัดอะไร</div><div class="value">5</div><small>วิชาหลัก</small></div><div class="mini-stat"><div class="label">ผลลัพธ์</div><div class="value">AI</div><small>Priority + Tutor profile</small></div></div><div class="alert" style="margin:16px 0"><i data-lucide="info"></i><span>ตอบตามจริงและกดระดับความมั่นใจ จะช่วยให้ระบบแยก “รู้จริง / เดา / รู้แต่ช้า” ได้</span></div><button class="btn btn-primary btn-lg" onclick="startQuiz('diagnostic')"><i data-lucide="play"></i> เริ่ม Diagnostic</button></div></div>`;
}
function startQuiz(type){
  if(type==='diagnostic') state.quiz={type,index:0,questions:sampleQuestions(10),answers:[],started:Date.now()};
  if(type==='adaptive') state.quiz={type,index:0,questions:adaptiveSet(10,adaptiveFilter),answers:[],started:Date.now(),score:0};
  if(type==='mock') state.quiz={type,index:0,questions:sampleQuestions(70),answers:[],started:Date.now(),timeLimit:180*60};
  renderQuiz();
}
function adaptiveSet(n,filter={}){
  // ผู้ใช้เลือกหัวข้อเจาะจงเอง: เน้นหัวข้อนั้นเป็นหลัก ผสมข้ออื่นในวิชาเดียวกันเล็กน้อยกันซ้ำ
  if(filter.topic){
    const primary=sampleQuestions(Math.max(1,n-2),{topic:filter.topic});
    const rest=sampleQuestions(n,filter.subject?{subject:filter.subject}:{}).filter(q=>q.topic!==filter.topic);
    return shuffled([...primary,...rest]).slice(0,n);
  }
  // ผู้ใช้เลือกแค่วิชา ไม่เจาะจงหัวข้อ: สุ่มทั้งวิชานั้น
  if(filter.subject){
    return shuffled(sampleQuestions(40,{subject:filter.subject})).slice(0,n);
  }
  // ไม่เลือกอะไรเลย: ให้ AI แนะนำอัตโนมัติเหมือนเดิม (จุดอ่อนที่สุด + วิชาคะแนนต่ำสุด + สุ่มทั่วไป)
  const a=analyze(); const list=[]; const byFocus=sampleQuestions(20,{topic:a.focus[0]?.topic}); list.push(...byFocus.slice(0,Math.ceil(n*.4))); list.push(...sampleQuestions(30,{subject:a.weakest[0]?.subject}).slice(0,Math.ceil(n*.3))); list.push(...sampleQuestions(30).slice(0,n-list.length)); return shuffled(list).slice(0,n);
}
function renderQuiz(){
  const qz=state.quiz,q=qz.questions[qz.index]; if(!q){finishQuiz();return}
  if(qz.questionStarted===undefined) qz.questionStarted=Date.now();
  const elapsed=Math.floor((Date.now()-qz.started)/1000), remaining=qz.timeLimit?Math.max(0,qz.timeLimit-elapsed):null;
  const chosen=qz.answers[qz.index]?.selected; const answered=chosen!==undefined;
  $('#content').innerHTML=`<div class="quiz-wrap"><div class="quiz-header"><div><div class="eyebrow">${qz.type==='mock'?'FULL MOCK EXAM':qz.type==='adaptive'?'ADAPTIVE QUIZ':'DIAGNOSTIC'}</div><b>ข้อ ${qz.index+1} / ${qz.questions.length}</b><div class="quiz-progress">${qz.questions.map((_,i)=>`<i class="${i<qz.index?'done':''}"></i>`).join('')}</div></div><div class="timer">${remaining!==null?formatTime(remaining):formatTime(elapsed)}</div></div><div class="panel quiz-card"><div class="subject-meta"><span>${esc(q.subject)} • ${esc(q.topic)}</span><span class="tag">${esc(q.difficulty)}</span></div><div class="quiz-question">${esc(q.q)}</div><div class="option-grid">${q.opts.map((o,i)=>`<button class="option-btn ${chosen===i?'selected':''} ${answered&&i===q.answer?'correct':''} ${answered&&chosen===i&&chosen!==q.answer?'wrong':''}" onclick="selectAnswer(${i})"><span class="letter">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`).join('')}</div>${answered?`<div class="explain"><b>${chosen===q.answer?'✅ ถูก':'❌ ยังไม่ใช่'}</b><div style="margin-top:5px">${esc(q.exp)}</div></div><div style="margin-top:14px"><div class="muted tiny" style="margin-bottom:7px">ระดับความมั่นใจตอนตอบ</div><div class="confidence">${['เดาสุ่ม','ไม่แน่ใจ','พอมั่นใจ','มั่นใจมาก'].map(c=>`<button class="${qz.answers[qz.index]?.confidence===c?'active':''}" onclick="setConfidence('${c}')">${c}</button>`).join('')}</div></div>`:''}<div class="quiz-footer"><button class="btn" onclick="exitQuiz()">ออก</button><div>${answered?`<button class="btn btn-primary" onclick="nextQuestion()">${qz.index===qz.questions.length-1?'ส่งผลวิเคราะห์':'ข้อต่อไป'} <i data-lucide="arrow-right"></i></button>`:`<span class="muted tiny">เลือกคำตอบเพื่อไปต่อ</span>`}</div></div></div></div>`;
  icon();
}
function formatTime(s){s=Math.max(0,Math.floor(s));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function selectAnswer(i){if(!state.quiz)return; const q=state.quiz.questions[state.quiz.index]; const current=state.quiz.answers[state.quiz.index]||{}; if(current.selected!==undefined)return; const started=state.quiz.questionStarted||Date.now(); const seconds=Math.max(1,Math.round((Date.now()-started)/1000)); state.quiz.answers[state.quiz.index]={selected:i,start:started,time:seconds,confidence:'ไม่ระบุ'}; addHistory(q,i,seconds,'ไม่ระบุ', state.quiz.type==='mock'?'mock':state.quiz.type); state.quiz.answers[state.quiz.index].historyIndex=data.history.length-1; renderQuiz();}
function setConfidence(c){const a=state.quiz.answers[state.quiz.index]; if(!a)return; const old=a.confidence||'ไม่ระบุ'; a.confidence=c; const idx=a.historyIndex; const row=data.history[idx]; if(row){ if(old!==c){ if(data.confidenceStats?.[old]){data.confidenceStats[old].attempts=Math.max(0,data.confidenceStats[old].attempts-1); if(row.correct)data.confidenceStats[old].total=Math.max(0,data.confidenceStats[old].total-1);} data.confidenceStats[c]??={attempts:0,total:0}; data.confidenceStats[c].attempts++; if(row.correct)data.confidenceStats[c].total++; } row.confidence=c; save(); } renderQuiz();}
function nextQuestion(){const qz=state.quiz;if(!qz)return; qz.index++;qz.questionStarted=Date.now(); if(qz.index<qz.questions.length)renderQuiz();else finishQuiz()}
function exitQuiz(){state.quiz=null;render()}
function finishQuiz(){
  const qz=state.quiz; if(!qz)return; const recent=qz.answers.filter(Boolean); const correct=recent.filter((a,i)=>a.selected===qz.questions[i].answer).length; const score=Math.round(correct/qz.questions.length*100); if(qz.type==='mock'){data.history.push({id:'mock-'+Date.now(),subject:'Mock Exam',topic:'ภาพรวม',correct:score>=75,time:Math.round((Date.now()-qz.started)/1000),confidence:'รวม',mode:'mockFinal',score,ts:Date.now()});save()} state.quiz=null;
  const insights=analyze(); showModal(`<div class="eyebrow">RESULT • ${qz.type==='mock'?'MOCK EXAM':qz.type==='adaptive'?'ADAPTIVE':'DIAGNOSTIC'}</div><h2 style="margin:6px 0 14px">ผลของ ${esc(data.name)}</h2><div class="grid-3"><div class="mini-stat"><div class="label">คะแนน</div><div class="value">${score}%</div><small>${correct}/${qz.questions.length} ข้อ</small></div><div class="mini-stat"><div class="label">จุดที่ควรเร่ง</div><div class="value" style="font-size:18px">${esc(insights.focus[0]?.topic||'—')}</div><small>Priority #1</small></div><div class="mini-stat"><div class="label">จุดแข็ง</div><div class="value" style="font-size:18px">${esc(insights.strongest[0]?.subject||'—')}</div><small>ใช้รักษาคะแนน</small></div></div><div class="alert" style="margin:16px 0"><i data-lucide="sparkles"></i><span>${score>=75?'ทำได้ดี! ตอนนี้โฟกัสที่ความเร็วและโจทย์ยากขึ้น':'ยังมีแต้มให้ดึงขึ้นได้อีกมาก — AI ได้ปรับ Priority และ Study Plan ให้ตามข้อมูลล่าสุดแล้ว'}</span></div><div class="hero-actions"><button class="btn btn-primary" onclick="closeModal();setPage('plan')">ดูแผนติว</button><button class="btn" onclick="closeModal();setPage('adaptive')">ฝึกต่อ</button></div>`); icon(); render();
}
function selectAdaptiveSubject(s){adaptiveFilter = adaptiveFilter.subject===s ? {subject:null,topic:null} : {subject:s,topic:null}; renderAdaptive();}
function selectAdaptiveTopic(t){adaptiveFilter.topic = adaptiveFilter.topic===t ? null : t; renderAdaptive();}
function clearAdaptiveFilter(){adaptiveFilter={subject:null,topic:null}; renderAdaptive();}
function renderAdaptive(){
  if(state.quiz?.type==='adaptive') return renderQuiz();
  const a=analyze(); const recommended=a.focus[0];
  const subjectButtons=SUBJECTS.map(s=>{
    const sc=scoreForSubject(s)??0; const active=adaptiveFilter.subject===s;
    return `<button class="option-btn ${active?'selected':''}" onclick="selectAdaptiveSubject('${esc(s)}')"><span class="letter">${esc(s)}</span><span class="tag">${sc}%</span></button>`;
  }).join('');
  let topicSection='';
  if(adaptiveFilter.subject){
    topicSection=`<div class="muted tiny" style="margin:16px 0 8px">เลือกหัวข้อในวิชา “${esc(adaptiveFilter.subject)}” (จะเลือกหรือไม่เลือกก็ได้)</div><div class="grid-2">${TOPICS[adaptiveFilter.subject].map(t=>{
      const sc=topicScore(t)??0; const active=adaptiveFilter.topic===t; const rec=recommended?.topic===t;
      return `<div class="topic-chip ${active?'selected':''}" style="cursor:pointer" onclick="selectAdaptiveTopic('${esc(t)}')"><div><b>${esc(t)}</b>${rec?' <span class="tag priority-high">AI แนะนำ</span>':''}</div><span class="status-pill ${sc>=75?'status-good':sc>=55?'status-mid':'status-low'}">${sc}%</span></div>`;
    }).join('')}</div>`;
  }
  const summary = adaptiveFilter.topic ? `${adaptiveFilter.subject} • ${adaptiveFilter.topic}` : adaptiveFilter.subject ? `${adaptiveFilter.subject} (สุ่มทุกหัวข้อในวิชานี้)` : `ให้ AI แนะนำอัตโนมัติ — ตอนนี้คือ ${recommended?.topic||'ยังไม่มีข้อมูล'} (${recommended?.score??0}%)`;
  $('#content').innerHTML=`<div class="quiz-wrap"><div class="panel quiz-card">
    <div class="eyebrow">PERSONALIZED PRACTICE</div>
    <h3 style="font-size:27px;margin:6px 0">Adaptive Quiz</h3>
    <p class="muted">เลือกวิชา/หัวข้อที่อยากฝึกเองได้อิสระ — % ข้างๆ คือสถิติที่ AI วิเคราะห์จากข้อมูลของคุณ ใช้เป็นตัวช่วยตัดสินใจเฉยๆ ไม่บังคับเลือก</p>
    <div class="grid-2" style="margin-top:16px">${subjectButtons}</div>
    ${topicSection}
    <div class="alert" style="margin-top:16px"><i data-lucide="sparkles"></i><span>กำลังจะฝึก: <b>${esc(summary)}</b></span></div>
    <div class="hero-actions" style="margin-top:8px">
      <button class="btn btn-primary btn-lg" onclick="startQuiz('adaptive')"><i data-lucide="brain-circuit"></i> เริ่ม Adaptive 10 ข้อ</button>
      ${adaptiveFilter.subject?`<button class="btn" onclick="clearAdaptiveFilter()">ล้างตัวเลือก / ให้ AI เลือกให้</button>`:''}
    </div>
  </div></div>`; icon();
}
function renderMock(){
  if(state.quiz?.type==='mock') return renderQuiz();
  $('#content').innerHTML=`<div class="quiz-wrap"><div class="panel quiz-card"><div class="eyebrow">EXAM SIMULATOR</div><h3 style="font-size:29px;margin:6px 0">Mock Exam — 70 ข้อ / 180 นาที</h3><p class="muted">โหมดจำลองนี้ใช้ชุดโจทย์แนวใกล้เคียงจากหมวดที่ประกาศไว้ ไม่ใช่ข้อสอบจริงของจุฬาฯ และไม่มีการรับประกันว่าข้อสอบจริงจะเหมือนกัน</p><div class="grid-3" style="margin:16px 0"><div class="mini-stat"><div class="label">จำนวนข้อ</div><div class="value">70</div><small>5 กลุ่มเนื้อหา</small></div><div class="mini-stat"><div class="label">เวลา</div><div class="value">180</div><small>นาที</small></div><div class="mini-stat"><div class="label">ข้อมูลส่วนตัว</div><div class="value">AI</div><small>วิเคราะห์หลังทำข้อสอบ</small></div></div><div class="alert"><i data-lucide="clock-3"></i><span>เมื่อเริ่มแล้วให้คิดเหมือนสนามสอบจริง: ไม่เปิดเฉลย และฝึกตัดสินใจเรื่องเวลาระหว่างทำ</span></div><button class="btn btn-primary btn-lg" style="margin-top:16px" onclick="startQuiz('mock')"><i data-lucide="play-circle"></i> เริ่ม Mock Exam</button></div></div>`; icon();
}
function renderTutor(){
  $('#content').innerHTML=`<div class="panel tutor-layout"><div class="tutor-side"><div class="eyebrow">SMART PROMPTS</div><button class="prompt-card" onclick="sendPrompt('ช่วยวิเคราะห์ว่าตอนนี้ฉันควรอ่านอะไรก่อน')">🎯 ฉันควรอ่านอะไรก่อน?</button><button class="prompt-card" onclick="sendPrompt('สอนเรื่องที่ฉันอ่อนที่สุดแบบเข้าใจง่าย')">🧠 สอนเรื่องที่ฉันอ่อนที่สุด</button><button class="prompt-card" onclick="sendPrompt('สร้างโจทย์ 3 ข้อจากจุดอ่อนของฉัน')">⚡ สร้างโจทย์จากจุดอ่อน</button><button class="prompt-card" onclick="sendPrompt('ช่วยฝึกโจทย์จับเวลาแบบสนามสอบ')">⏱️ ฝึกโจทย์จับเวลา</button><div class="alert" style="margin-top:6px"><i data-lucide="shield"></i><span>โหมดเริ่มต้นใช้ Tutor Engine ภายในเครื่อง ไม่ส่งข้อมูลออก</span></div></div><div class="chat"><div id="chatMessages" class="chat-messages"></div><div class="chat-input"><textarea id="chatInput" placeholder="ถาม AI Tutor เช่น “ทำไมฉันผิดเรื่องไฟฟ้าบ่อย?”"></textarea><button class="btn btn-primary" onclick="sendChat()"><i data-lucide="send"></i></button></div></div></div>`;
  const box=$('#chatMessages'); const history=loadChat(); if(!history.length)pushChat('ai',`สวัสดี ${data.name || 'เพื่อน'} 👋\nฉันดูข้อมูลการทำข้อสอบของคุณแล้วได้ ${data.history.length} ข้อ\n\nตอนนี้ ${data.history.length?`หัวข้อที่ควรเร่งที่สุดคือ ${analyze().focus[0].topic}`:'ยังไม่มีข้อมูลพอ — ลองเริ่ม Diagnostic 10 ข้อก่อน'}\n\nถามฉันได้เลย เช่น “ช่วยสอนเรื่องที่อ่อนที่สุด” หรือ “สร้างโจทย์เพิ่ม”`); else history.forEach(x=>pushChat(x.role,x.text,false)); icon();
}
function chatKey(){return storageKey(data.email)+'_chat'}
function loadChat(){try{return JSON.parse(localStorage.getItem(chatKey())||'[]')}catch{return[]}}
function saveChat(arr){localStorage.setItem(chatKey(),JSON.stringify(arr.slice(-30)))}
function pushChat(role,text,persist=true){const box=$('#chatMessages');if(!box)return; const el=document.createElement('div');el.className='msg '+role;el.textContent=text;box.appendChild(el);box.scrollTop=box.scrollHeight;if(persist){const a=loadChat();a.push({role,text});saveChat(a)} }
async function sendChat(){const input=$('#chatInput');const t=input?.value.trim();if(!t)return;pushChat('user',t);input.value=''; const reply=await tutorReply(t);pushChat('ai',reply)}
async function sendPrompt(t){const input=$('#chatInput');if(input){input.value=t;await sendChat()}}
async function tutorReply(t){
  const a=analyze(); const focus=a.focus[0];
  if(data.useRemoteAI&&data.aiEndpoint){try{const res=await fetch(data.aiEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:t,profile:{name:data.name,email:data.email,daysLeft:daysLeft(),analysis:a,history:data.history.slice(-50)}})});if(res.ok){const j=await res.json();if(j.reply)return j.reply}}catch(e){/* fall back locally */}}
  const low=t.toLowerCase();
  const mentionedTopic=findTopicInText(t);
  if(mentionedTopic) state.tutorLastTopic=mentionedTopic; // จำหัวข้อไว้ ถ้าถามต่อแบบไม่ระบุหัวข้อซ้ำ

  if(/^(สวัสดี|หวัดดี|หวัดดีครับ|หวัดดีค่ะ|hi|hello)/i.test(t.trim())) return `สวัสดี ${data.name||'เพื่อน'} 👋 อยากให้ช่วยเรื่องไหนก่อนดี พิมพ์ชื่อหัวข้อได้เลย (เช่น "ไฟฟ้า") หรือขอ "สูตร<ชื่อหัวข้อ>" ก็ได้`;
  if(/ขอบคุณ|thank/i.test(low)) return `ยินดีเสมอ 🙌 อยากฝึกต่อ ลองไปที่ Adaptive Quiz แล้วเลือกหัวข้อที่เพิ่งคุยกันได้เลย`;

  if(low.includes('สูตร')){
    const topic=mentionedTopic||state.tutorLastTopic||focus?.topic;
    const list=topic&&FORMULAS[topic];
    if(list) return `สูตรหลักของ "${topic}":\n\n${list.map(f=>'• '+f).join('\n')}\n\nอยากให้สร้างโจทย์ที่ใช้สูตรนี้ไหม พิมพ์ "สร้างโจทย์${topic}" ได้เลย`;
    return `บอกชื่อหัวข้อที่อยากได้สูตรมาด้วยนะ เช่น "ขอสูตรไฟฟ้า" หรือ "ขอสูตรอนุพันธ์"`;
  }
  if(mentionedTopic&&(low.includes('สอน')||low.includes('อธิบาย')||low.includes('คือ')||low.includes('เรียน'))){
    const list=FORMULAS[mentionedTopic];
    return `มาดู "${mentionedTopic}" กัน:\n\n${list?list.map(f=>'• '+f).join('\n')+'\n\n':''}จำแก่น: เข้าใจ "สิ่งที่โจทย์ให้ + สิ่งที่โจทย์ถาม" ก่อนเลือกสูตร แล้วทำขั้นตอนให้ชัด 1→2→3\n\nลองทำโจทย์จากหัวข้อนี้เพื่อเช็คความเข้าใจ พิมพ์ "สร้างโจทย์${mentionedTopic}" ได้เลย`;
  }
  if(low.includes('โจทย์')||low.includes('สร้างข้อ')){
    const topic=mentionedTopic||focus?.topic;
    const qs=sampleQuestions(3,{topic});
    return `ได้เลย นี่คือ 3 แนวสำหรับฝึก ${topic||'หัวข้อที่อ่อน'}:\n\n${qs.map((q,i)=>`${i+1}. ${q.q}\n   A) ${q.opts[0]}  B) ${q.opts[1]}  C) ${q.opts[2]}  D) ${q.opts[3]}`).join('\n\n')}\n\nส่งคำตอบมาเป็น 1A 2C 3B แล้วฉันจะวิเคราะห์ให้`;
  }
  if(low.includes('อ่าน')||low.includes('ควร')||low.includes('prior')) return `จากข้อมูลล่าสุด ฉันจะจัดลำดับให้แบบนี้:\n1) ${focus?.topic||'ทำ Diagnostic ก่อน'} — ${focus?.score??0}% → จุดที่ดึงคะแนนได้เร็วที่สุด\n2) ${a.focus[1]?.topic||'หัวข้อที่ 2'} — ${a.focus[1]?.score??0}%\n3) ${a.weakest[0]?.subject||'วิชาที่คะแนนต่ำสุด'} — ฝึกโจทย์จับเวลา\n\nหลักคิดคือ "แก้จุดอ่อนที่ให้คะแนนกลับมาเร็ว" ไม่ใช่อ่านทุกบทเท่ากัน`;
  if(low.includes('เวลา')||low.includes('จับ')) return `สำหรับการจัดเวลา ฉันแนะนำกติกา 90 วินาที:\n\nโจทย์ง่าย → เก็บทันที\nโจทย์กลาง → ให้เวลาประมาณ 2–3 นาที\nโจทย์ที่ติด → ทำเครื่องหมายแล้วข้าม\n\nเป้าคือไม่ให้ข้อยาก 1 ข้อกินเวลาหลายข้อที่คุณทำได้`;
  if(low.includes('ผิด')||low.includes('วิเคราะห์')) return `จากข้อมูลของคุณ จุดที่ควรดูคือ "ผิดเพราะไม่รู้ / คำนวณ / อ่านโจทย์ / ช้า / เดา" บอกฉันชื่อโจทย์หรือหัวข้อที่ทำผิด แล้วฉันจะช่วยแยกสาเหตุทีละขั้น\n\nตอนนี้หัวข้อเสี่ยงสุดคือ ${focus?.topic||'ยังไม่มีข้อมูล'}`;

  return `รับคำถามแล้วครับ: "${t}"\n\nตอนนี้ยังไม่มีคำตอบสำเร็จรูปสำหรับคำถามนี้ในโหมด local engine (ฟรี ไม่ใช้ backend) — ลองถามให้เจาะจงขึ้น เช่น ระบุชื่อหัวข้อ ("ไฟฟ้า", "อนุพันธ์") หรือพิมพ์ "ขอสูตร<หัวข้อ>", "สร้างโจทย์<หัวข้อ>"\n\nถ้าอยากได้ AI ที่เข้าใจภาษาธรรมชาติเต็มรูปแบบ ต่อ Remote AI ของคุณเองได้ที่ ตั้งค่า AI → AI Connection`;
}
function renderPlan(){
  const plan=generatePlan(); $('#content').innerHTML=`<div class="grid-2"><div class="panel"><div class="panel-head"><h3>AI Priority Engine</h3><span class="tag">Adaptive</span></div><p class="muted tiny">ระบบจัดอันดับจากคะแนนปัจจุบัน + หัวข้ออ่อน + เวลาที่เหลือ + ความสำคัญเชิงสนามสอบ</p>${plan.focus.map((x,i)=>`<div class="topic-chip"><div><b>#${i+1} ${esc(x.topic)}</b><div class="muted tiny">${esc(x.subject)} • ปัจจุบัน ${x.score}%</div></div><span class="priority ${i<2?'priority-high':i<4?'priority-mid':'priority-low'}">${i<2?'HIGH':i<4?'MED':'MAINTAIN'}</span></div>`).join('')}</div><div class="panel"><div class="panel-head"><h3>วันนี้ทำอะไรดี?</h3><span class="tag">${daysLeft()??'—'} วัน</span></div>${plan.today.map(t=>`<div class="recommendation"><div class="icon-wrap"><i data-lucide="${t.icon}"></i></div><div><b>${esc(t.title)}</b><p>${esc(t.detail)}</p></div></div>`).join('')}</div></div><div class="panel"><div class="panel-head"><h3>แผน 7 วัน</h3><button class="btn" onclick="regeneratePlan()"><i data-lucide="refresh-cw"></i> รีคำนวณ</button></div><div class="plan-list">${plan.days.map(d=>`<div class="plan-day"><div class="day-badge"><b>DAY ${d.day}</b><small>${esc(d.label)}</small></div><div class="plan-focus"><b>${esc(d.focus)}</b><small>${esc(d.detail)}</small></div><span class="tag">${d.minutes} นาที</span></div>`).join('')}</div></div>`; icon();
}
function generatePlan(){const a=analyze();const focus=a.focus.length?a.focus:TOPICS['คณิตศาสตร์'].map((t,i)=>({topic:t,subject:'คณิตศาสตร์',score:0})); const today=[{icon:'target',title:`ปิดจุดอ่อน: ${focus[0].topic}`,detail:'ทำ Adaptive 10 ข้อ และอ่านเฉลยทุกข้อที่ผิด'},{icon:'timer',title:'ฝึกความเร็ว',detail:'ทำโจทย์ 5 ข้อโดยตั้งเป้าไม่เกิน 2 นาที/ข้อ'},{icon:'bot',title:'ถาม AI Tutor 10 นาที',detail:'ให้ AI อธิบาย misconception ที่ยังหลงเหลือ'}]; const days=[]; const available=Math.max(30,daysLeft()&&daysLeft()>0?Math.min(180,Math.ceil((daysLeft()/7)*30)):60); for(let d=1;d<=7;d++){const f=focus[(d-1)%focus.length];days.push({day:d,label:d===1?'วันนี้':`+${d-1}วัน`,focus:f.topic,detail:d%2?'Concept → Practice → Review':'Timed Practice → Error Analysis',minutes:Math.round(available + (d%3)*15)})} return {focus,today,days}}
function regeneratePlan(){toast('AI ได้รีคำนวณ Priority จากข้อมูลล่าสุดแล้ว');renderPlan()}
function renderAnalytics(){
  const a=analyze(), risks=confidenceRisk(); $('#content').innerHTML=`<section class="grid-2"><div class="panel"><div class="panel-head"><h3>Accuracy by Subject</h3><span class="tag">Live</span></div><canvas id="subjectChart" height="220"></canvas></div><div class="panel"><div class="panel-head"><h3>Confidence Pattern</h3><span class="tag">Calibration</span></div><div class="grid-2">${['เดาสุ่ม','ไม่แน่ใจ','พอมั่นใจ','มั่นใจมาก'].map(k=>`<div class="mini-stat"><div class="label">${k}</div><div class="value">${risks[k]??0}%</div><small>ถูกเมื่อเลือกความมั่นใจนี้</small></div>`).join('')}</div><div class="muted tiny" style="margin-top:10px">เคสที่ “มั่นใจมากแต่ผิด” ควรถูก AI ดึงกลับมาทบทวนเป็นพิเศษ</div></div></section><section class="panel"><div class="panel-head"><h3>Topic Heatmap</h3><span class="tag">จุดอ่อนละเอียด</span></div><div class="grid-3">${Object.entries(TOPICS).flatMap(([s,ts])=>ts.map(t=>{const sc=topicScore(t)??0; return `<div class="topic-chip"><div><b>${esc(t)}</b><div class="muted tiny">${esc(s)}</div></div><span class="status-pill ${sc>=75?'status-good':sc>=55?'status-mid':'status-low'}">${sc}%</span></div>`})).join('')}</div></section><section class="panel"><div class="panel-head"><h3>Recent Attempts</h3><span class="tag">${data.history.length} records</span></div><table class="table"><thead><tr><th>วิชา</th><th>หัวข้อ</th><th>ผล</th><th>เวลา</th><th>ความมั่นใจ</th></tr></thead><tbody>${data.history.slice(-12).reverse().map(h=>`<tr><td>${esc(h.subject)}</td><td>${esc(h.topic)}</td><td>${h.correct?'✅':'❌'}</td><td>${h.time}s</td><td>${esc(h.confidence||'—')}</td></tr>`).join('')||'<tr><td colspan="5">ยังไม่มีข้อมูล</td></tr>'}</tbody></table></div>`;
  setTimeout(()=>drawSubjectChart(a),0); icon();
}
function drawSubjectChart(a){const ctx=$('#subjectChart');if(!ctx||!window.Chart)return;state.chart?.destroy();state.chart=new Chart(ctx,{type:'bar',data:{labels:a.subjectScores.map(x=>x.subject),datasets:[{label:'Accuracy %',data:a.subjectScores.map(x=>x.score),borderRadius:8}]},options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,max:100,grid:{color:'rgba(255,255,255,.05)'},ticks:{color:'#8f9db6'}},x:{grid:{display:false},ticks:{color:'#8f9db6',font:{family:'Kanit'}}}}}})}
function renderTopics(){const groups=Object.entries(TOPICS);$('#content').innerHTML=`<div class="panel"><div class="panel-head"><h3>Knowledge Map</h3><span class="tag">5 หมวดหลัก</span></div><p class="muted tiny">หัวข้อด้านล่างจัดตามกลุ่มเนื้อหาที่ประกาศไว้สำหรับ CU-ENT; ส่วนโจทย์ในเว็บเป็นชุดฝึกแนวใกล้เคียง</p><div class="grid-2" style="margin-top:14px">${groups.map(([s,ts])=>`<div class="panel"><h4 style="margin:0 0 10px">${esc(s)}</h4><div style="display:grid;gap:8px">${ts.map(t=>{const sc=topicScore(t)??0;return `<div class="topic-chip"><div><b>${esc(t)}</b><div class="progress" style="width:170px;margin-top:7px"><span style="width:${sc}%"></span></div></div><span class="tag">${sc}%</span></div>`}).join('')}</div></div>`).join('')}</div></div>`;icon()}
function renderSettings(){ $('#content').innerHTML=`<div class="grid-2"><div class="panel"><div class="panel-head"><h3>Profile</h3><span class="tag">${esc(data.email||'—')}</span></div><div class="setting-row"><div><b>สถานะโดเมนอีเมล</b><div class="muted tiny">${data.emailDomainOk?'ตรวจแล้ว: โดเมนรับจดหมายได้จริง':'ยังไม่ได้ตรวจสอบ'}</div></div><span class="status-pill ${data.emailDomainOk?'status-good':'status-mid'}">${data.emailDomainOk?'Verified domain':'Unchecked'}</span></div><div class="setting-row"><div><b>ชื่อผู้เรียน</b><div class="muted tiny">ใช้ในคำแนะนำของ AI</div></div><input id="settingName" class="code-input" style="max-width:220px" value="${esc(data.name)}"/></div><div class="setting-row"><div><b>วันสอบ</b><div class="muted tiny">ใช้คำนวณแผนและเวลา</div></div><input id="settingDate" class="code-input" style="max-width:180px" type="date" value="${data.examDate||''}"/></div><button class="btn btn-primary" onclick="saveProfile()">บันทึก</button></div><div class="panel"><div class="panel-head"><h3>AI Connection</h3><span class="tag">Optional</span></div><div class="setting-row"><div><b>ใช้ Remote AI</b><div class="muted tiny">Endpoint ต้องเป็น backend ของคุณเอง</div></div><label class="switch"><input id="remoteToggle" type="checkbox" ${data.useRemoteAI?'checked':''}><span></span></label></div><div style="margin-top:12px"><div class="muted tiny" style="margin-bottom:6px">Backend endpoint</div><input id="aiEndpoint" class="code-input" placeholder="https://your-server.example/api/chat" value="${esc(data.aiEndpoint||'')}" /></div><div class="alert" style="margin-top:12px"><i data-lucide="triangle-alert"></i><span>อย่าวาง API key ของ Gemini/OpenAI ใน GitHub Pages front-end เพราะทุกคนจะเห็นได้ ให้เก็บ key ไว้ใน serverless/backend secret</span></div></div></div><div class="panel"><div class="panel-head"><h3>Data</h3></div><div class="hero-actions"><button class="btn" onclick="exportData()"><i data-lucide="download"></i> Export JSON</button><button class="btn" onclick="clearChat()">ล้างบทสนทนา</button><button class="btn" onclick="resetAll()"><i data-lucide="trash-2"></i> Reset ทั้งหมด</button></div></div>`;icon()}
function saveProfile(){data.name=$('#settingName').value.trim()||data.name;data.examDate=$('#settingDate').value;data.useRemoteAI=$('#remoteToggle').checked;data.aiEndpoint=$('#aiEndpoint').value.trim();save();toast('บันทึกโปรไฟล์แล้ว');render()}
function exportData(){const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='cuent-ai-tutor-data.json';a.click();URL.revokeObjectURL(a.href)}
function clearChat(){localStorage.removeItem(chatKey());toast('ล้างบทสนทนาแล้ว');renderTutor()}
function resetAll(){if(!confirm('ลบข้อมูลของโปรไฟล์นี้ในเบราว์เซอร์?'))return;localStorage.removeItem(storageKey(data.email));localStorage.removeItem(chatKey());data=defaultData();state.quiz=null;state.logged=false;clearSession();toast('ลบข้อมูลโปรไฟล์นี้แล้ว');renderAuth()}
function showModal(html){$('#modalCard').innerHTML=html;$('#modal').classList.remove('hidden')}
function closeModal(){$('#modal').classList.add('hidden')}

// ---------- app boot ----------
let authMode='login';
function setAuthMode(mode){
  authMode=mode;
  $('#loginTab')?.classList.toggle('active',mode==='login');
  $('#signupTab')?.classList.toggle('active',mode==='signup');
  const nameField=$('#nameField');
  if(nameField) nameField.style.display=mode==='signup'?'grid':'none';
  const nameInput=$('#nameInput'); if(nameInput) nameInput.required=mode==='signup';
  const dateField=$('#examDateInput')?.closest('label'); if(dateField) dateField.style.display=mode==='signup'?'grid':'none';
  const submit=$('#authSubmit'); if(submit) submit.innerHTML=mode==='signup'?'<i data-lucide="user-plus"></i> สมัครสมาชิก':'<i data-lucide="log-in"></i> เข้าสู่ระบบ';
  icon();
}
$('#loginTab')?.addEventListener('click',()=>setAuthMode('login'));
$('#signupTab')?.addEventListener('click',()=>setAuthMode('signup'));
setAuthMode('login');
$('#loginForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const name=$('#nameInput').value.trim();
  const email=normalizeEmail($('#emailInput').value);
  const password=$('#passwordInput').value;
  const examDate=$('#examDateInput').value;
  if(!email||!password||(authMode==='signup'&&!name)){showAuthStatus('กรอกข้อมูลให้ครบ','error');return}
  if(!email.includes('@')||!email.split('@')[1]?.includes('.')){showAuthStatus('รูปแบบอีเมลไม่ถูกต้อง','error');return}
  if(password.length<6){showAuthStatus('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร','error');return}
  const existing=localStorage.getItem(storageKey(email));
  if(authMode==='signup' && existing){showAuthStatus('อีเมลนี้มีโปรไฟล์ในเครื่องนี้แล้ว ลองเข้าสู่ระบบแทน','error');return}
  if(authMode==='login' && !existing){showAuthStatus('ยังไม่พบโปรไฟล์อีเมลนี้ในเครื่องนี้ ให้กด “สมัครสมาชิก” ก่อน','error');return}

  // ตรวจโดเมนอีเมลเฉพาะตอนสมัครใหม่ (คนที่เคยสมัครผ่านแล้วไม่ต้องเช็คซ้ำทุกครั้งที่ล็อกอิน)
  if(authMode==='signup'){
    const submitBtn=$('#authSubmit');
    if(submitBtn){submitBtn.disabled=true;}
    showAuthStatus('กำลังตรวจสอบว่าโดเมนอีเมลนี้รับจดหมายได้จริง…','info');
    const check=await checkEmailDomain(email);
    if(submitBtn){submitBtn.disabled=false;}
    if(!check.ok){showAuthStatus(emailCheckMessage(check),'error');return}
    data=loadProfile(email); data.email=email; data.name=name; data.examDate=examDate; data.emailDomainOk=true;
  }else{
    data=loadProfile(email); data.email=email;
  }
  save(); rememberLocalSession(email); state.logged=true;
  toast((authMode==='signup'?'สมัคร':'เข้าสู่')+'โปรไฟล์ '+email); setTimeout(render,250);
});
$('#nav').addEventListener('click',e=>{const btn=e.target.closest('.nav-item');if(btn)setPage(btn.dataset.page)});
$('#collapseSide').addEventListener('click',()=>{$('.sidebar').classList.toggle('compact')});
$('#mobileMenu').addEventListener('click',()=>$('.sidebar').classList.toggle('open'));
$('#logoutBtn').addEventListener('click',()=>{if(!confirm('ออกจากโปรไฟล์นี้หรือไม่?'))return; state.quiz=null; state.logged=false; clearSession(); data=defaultData(); renderAuth();});
$('#dailyBtn').addEventListener('click',()=>{const a=analyze();const q=generatedQuestion(a.focus[0]?.subject||'คณิตศาสตร์',a.focus[0]?.topic||TOPICS['คณิตศาสตร์'][0],'ปานกลาง');showModal(`<div class="eyebrow">AI DAILY CHALLENGE</div><h2 style="margin:7px 0">โจทย์วันนี้</h2><div class="tag">${esc(q.subject)} • ${esc(q.topic)}</div><div class="quiz-question" style="font-size:21px">${esc(q.q)}</div><div class="option-grid">${q.opts.map((o,i)=>`<button class="option-btn" onclick="this.parentElement.querySelectorAll('button').forEach(b=>b.disabled=true);this.classList.add('${i===q.answer?'correct':'wrong'}')"><span class="letter">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`).join('')}</div><div class="muted tiny" style="margin-top:13px">เฉลย: ${'ABCD'[q.answer]} — ${esc(q.exp)}</div>`);icon()});
$('#modal').addEventListener('click',e=>{if(e.target.classList.contains('modal-backdrop'))closeModal()});

if(!getLocalSession()){
  renderAuth();
}
render();
