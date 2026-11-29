// npm i express
// รันไฟล์เดียวจบ: เสิร์ฟหน้าเว็บผู้ใช้ + หน้าแอดมิน + API ทั้งหมดจากที่เดียวกัน
// ไม่ต้องกรอก URL ข้ามไปข้ามมา เพราะทุกอย่างอยู่โดเมนเดียวกันหมด
//
// เข้าใช้งาน:
//   https://โดเมนของคุณ/           -> หน้าผู้ใช้ กรอกรหัสผ่านรับ loader
//   https://โดเมนของคุณ/admin      -> หน้าแอดมิน สร้างลิงก์ + สั่งอัปเดตโค้ด
//
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');

const app = express();
app.disable('x-powered-by');

const PASSWORD = 'gu tee kub';          // <<< แก้รหัสผ่านตรงนี้
const SRC_PATH = './private/main.lua';  // ซอสจริง ห้าม push ขึ้น GitHub

let SRC = fs.readFileSync(SRC_PATH, 'utf8');

const deny = (res) => res.status(404).type('text/plain').send('Not found');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const safeEq = (a, b) => {
  const A = Buffer.from(a), B = Buffer.from(b);
  return A.length === B.length && crypto.timingSafeEqual(A, B);
};

// ---------- หน้าเว็บผู้ใช้ ----------
app.get('/', (req, res) => {
  res.type('html').send(VAULT_HTML);
});

// ---------- หน้าแอดมิน ----------
app.get('/admin', (req, res) => {
  res.type('html').send(ADMIN_HTML);
});

// ---------- ส่งโค้ด ถ้ารหัสผ่านถูก ----------
app.get('/src/:password', (req, res) => {
  if (!safeEq(sha(req.params.password || ''), sha(PASSWORD))) return deny(res);

  const ua = req.get('User-Agent') || '';
  const isKnownExecutor = /^Roblox\/|RobloxApp|Synapse|Script-Ware|KRNL|Fluxus|Wave|Electron/i.test(ua);
  if (!isKnownExecutor) return deny(res);
  if (req.get('Accept-Language') || req.get('Sec-Fetch-Mode') || req.get('Upgrade-Insecure-Requests')) {
    return deny(res);
  }

  res.set({ 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' });
  res.send(SRC);
});

// ---------- อัปเดตโค้ดใหม่ทันที ----------
app.post('/rebuild', express.text(), (req, res) => {
  const given = req.get('X-Rebuild-Secret') || '';
  if (!safeEq(given, PASSWORD)) return deny(res);
  try {
    SRC = fs.readFileSync(SRC_PATH, 'utf8');
    res.json({ ok: true, size: SRC.length, at: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

app.use((req, res) => deny(res));
app.listen(3000, () => console.log('listening on 3000'));

// ===================== หน้าเว็บฝัง HTML ไว้ในไฟล์เดียวกัน =====================

const VAULT_HTML = `<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vault</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0e1a2b;color:#e8eef5;font:16px system-ui,sans-serif;padding:20px}
main{width:100%;max-width:380px;background:#15253b;border:1px solid #2a4160;border-radius:16px;padding:28px 22px;text-align:center}
h1{font-size:1.3rem;margin:0 0 6px}
p{color:#8da2bb;margin:0 0 18px;font-size:.9rem}
input{width:100%;padding:12px 14px;border-radius:10px;border:1px solid #2a4160;background:#0e1a2b;color:#e8eef5;font:1rem monospace;text-align:center;box-sizing:border-box}
button{width:100%;margin-top:10px;padding:12px;border:0;border-radius:10px;background:#c9a45c;color:#14100a;font:700 1rem system-ui;cursor:pointer}
#msg{min-height:1.4em;margin-top:12px;font-size:.85rem;color:#8da2bb}
code{display:none;margin-top:14px;padding:10px;border-radius:8px;background:#0e1a2b;border:1px solid #2a4160;font-size:.75rem;word-break:break-all;text-align:left}
</style></head>
<body><main>
<h1>ใส่รหัสผ่านเพื่อเข้าใช้งาน</h1>
<p>รับโค้ดสำหรับ executor</p>
<input id="pw" type="password" placeholder="รหัสผ่าน" autocomplete="off">
<button id="go">ยืนยัน</button>
<div id="msg"></div>
<code id="out"></code>
<script>
document.getElementById('go').onclick = async function(){
  var pw = document.getElementById('pw').value.trim();
  var msg = document.getElementById('msg'), out = document.getElementById('out');
  if(!pw){ msg.textContent='กรอกรหัสผ่านก่อน'; return; }
  msg.textContent='กำลังตรวจสอบ...'; out.style.display='none';
  try{
    var r = await fetch('/src/'+encodeURIComponent(pw));
    if(!r.ok) throw 0;
    var loader = 'loadstring(game:HttpGet("'+location.origin+'/src/'+pw+'"))()';
    out.textContent = loader; out.style.display='block';
    msg.textContent='สำเร็จ คัดลอกโค้ดด้านล่างไปใช้ได้เลย'; msg.style.color='#4cc38a';
  }catch(e){
    msg.textContent='รหัสผ่านไม่ถูกต้อง'; msg.style.color='#e5484d'; out.style.display='none';
  }
};
</script>
</main></body></html>`;

const ADMIN_HTML = `<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Admin</title>
<style>
body{margin:0;min-height:100vh;background:#0e1a2b;color:#e8eef5;font:16px system-ui,sans-serif;padding:24px 16px;display:flex;justify-content:center}
main{width:100%;max-width:400px}
h1{font-size:1.2rem;margin:0 0 16px}
.card{background:#15253b;border:1px solid #2a4160;border-radius:14px;padding:18px;margin-bottom:14px}
label{display:block;font-size:.8rem;color:#8da2bb;margin-bottom:6px}
input{width:100%;padding:11px 13px;border-radius:8px;border:1px solid #2a4160;background:#0e1a2b;color:#e8eef5;font:.95rem monospace;box-sizing:border-box}
button{width:100%;margin-top:9px;padding:11px;border:0;border-radius:8px;background:#c9a45c;color:#14100a;font:700 .9rem system-ui;cursor:pointer}
.msg{min-height:1.3em;margin-top:8px;font-size:.8rem}
code{display:none;margin-top:8px;padding:9px;border-radius:7px;background:#0e1a2b;border:1px solid #2a4160;font-size:.72rem;word-break:break-all}
#panel{display:none}
</style></head>
<body><main>
<h1>แผงควบคุม</h1>
<div class="card" id="gate">
  <label>รหัสผ่านแอดมิน</label>
  <input id="pw" type="password" autocomplete="off">
  <button onclick="unlock()">เข้าสู่ระบบ</button>
  <div class="msg" id="gateMsg"></div>
</div>
<div id="panel">
  <div class="card">
    <label>สร้างลิงก์ loader</label>
    <button onclick="makeLink()">สร้างลิงก์</button>
    <div class="msg" id="linkMsg"></div>
    <code id="linkOut"></code>
  </div>
  <div class="card">
    <label>อัปเดตโค้ด (หลังแก้ private/main.lua แล้ว)</label>
    <button onclick="rebuild()">สั่งอัปเดตทันที</button>
    <div class="msg" id="rebuildMsg"></div>
  </div>
</div>
<script>
var pw = '';
function unlock(){
  pw = document.getElementById('pw').value.trim();
  if(!pw){ document.getElementById('gateMsg').textContent='กรอกรหัสผ่านก่อน'; return; }
  document.getElementById('gate').style.display='none';
  document.getElementById('panel').style.display='block';
}
async function makeLink(){
  var msg=document.getElementById('linkMsg'), out=document.getElementById('linkOut');
  msg.textContent='กำลังตรวจสอบ...'; msg.style.color='#8da2bb'; out.style.display='none';
  try{
    var r = await fetch('/src/'+encodeURIComponent(pw));
    if(!r.ok) throw 0;
    var loader = 'loadstring(game:HttpGet("'+location.origin+'/src/'+pw+'"))()';
    out.textContent=loader; out.style.display='block';
    msg.textContent='สำเร็จ'; msg.style.color='#4cc38a';
  }catch(e){ msg.textContent='รหัสผ่านผิด'; msg.style.color='#e5484d'; }
}
async function rebuild(){
  var msg=document.getElementById('rebuildMsg');
  msg.textContent='กำลังอัปเดต...'; msg.style.color='#8da2bb';
  try{
    var r = await fetch('/rebuild', { method:'POST', headers:{'X-Rebuild-Secret': pw} });
    var data = await r.json();
    if(!r.ok || !data.ok) throw 0;
    msg.textContent='อัปเดตสำเร็จ ('+data.size+' bytes)'; msg.style.color='#4cc38a';
  }catch(e){ msg.textContent='ไม่สำเร็จ ตรวจรหัสผ่าน'; msg.style.color='#e5484d'; }
}
</script>
</main></body></html>`;
