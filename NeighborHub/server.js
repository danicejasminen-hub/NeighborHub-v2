// NeighborHub server: accounts, sessions, shared data, private messages, admin.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000;
const PUB=path.join(__dirname,'public');
const DATA=process.env.DATA_FILE||path.join(__dirname,'data','db.json');
const DAY=864e5, UNLOCK_MS=30*60e3, LOCK_MS=15*60e3;

/* ---------- Storage: PostgreSQL if DATABASE_URL is set, else a JSON file ---------- */
let db,pool,chain=Promise.resolve();
const id=()=>crypto.randomBytes(9).toString('base64url');
const day=n=>new Date(Date.now()+8*36e5+n*DAY).toISOString().slice(0,10); // Philippine date
const seed=()=>({users:[],sessions:{},contacts:[],messages:[],reps:[],
  ann:[{id:id(),title:'Welcome to NeighborHub',message:'Please read the community guidelines and keep our streets friendly.',category:'general',date:day(0),author:'Admin',authorId:null,pinned:true}],
  sch:[{id:id(),title:'Garbage collection',date:day(2),time:'07:00',category:'garbage',description:'Put bins out before 7 AM.',done:false,authorId:null},
       {id:id(),title:'Neighborhood meeting',date:day(5),time:'18:30',category:'meeting',description:'At the barangay hall.',done:false,authorId:null}]});
async function load(){
  if(process.env.DATABASE_URL){
    const {Pool}=require('pg');pool=new Pool({connectionString:process.env.DATABASE_URL});
    pool.on('error',e=>console.error('Database connection lost:',e.message));
    await pool.query('CREATE TABLE IF NOT EXISTS nh_state (id int PRIMARY KEY, data jsonb NOT NULL)');
    const r=await pool.query('SELECT data FROM nh_state WHERE id=1');
    db=r.rows[0]?r.rows[0].data:seed();
  }else{
    fs.mkdirSync(path.dirname(DATA),{recursive:true});
    // A damaged file stops the server instead of silently replacing all data
    db=fs.existsSync(DATA)?JSON.parse(fs.readFileSync(DATA,'utf8')):seed();
  }
}
function save(){
  const job=chain.then(async()=>{
    const s=JSON.stringify(db);
    if(pool)await pool.query('INSERT INTO nh_state (id,data) VALUES (1,$1) ON CONFLICT (id) DO UPDATE SET data=$1',[s]);
    else{await fs.promises.writeFile(DATA+'.tmp',s);await fs.promises.rename(DATA+'.tmp',DATA)}
  });
  chain=job.catch(()=>{});return job;
}

/* ---------- Security helpers ---------- */
const scrypt=(s,salt)=>new Promise((ok,no)=>crypto.scrypt(s,salt,32,(e,k)=>e?no(e):ok(k)));
const hash=async s=>{const salt=crypto.randomBytes(16).toString('hex');return {salt,hash:(await scrypt(s,salt)).toString('hex')}};
const check=async(s,h)=>!!h&&crypto.timingSafeEqual(await scrypt(String(s||''),h.salt),Buffer.from(h.hash,'hex'));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
class Err extends Error{constructor(code,status){super(code);this.code=code;this.status=status||400}}
const need=(c,code,status)=>{if(!c)throw new Err(code,status)};

const hits=new Map();
function limit(key,max){const now=Date.now(),h=hits.get(key);
  if(!h||h.until<now){hits.set(key,{n:1,until:now+LOCK_MS});return}
  need(++h.n<=max,'tooMany',429)}

const str=(v,max)=>String(v==null?'':v).trim().slice(0,max||200);
const mail=v=>str(v,120).toLowerCase();
const goodMail=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const pick=(v,list)=>list.includes(v)?v:list[0];
const goodDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d);

/* ---------- Sessions (separate cookies for users and admin) ---------- */
const cookies=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(c=>c.trim().split('=')).filter(p=>p.length===2));
const secure=req=>req.headers['x-forwarded-proto']==='https'?'; Secure':'';
const cookie=(req,res,scope,val,age)=>res.setHeader('Set-Cookie',`nh_${scope}=${val}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${secure(req)}`);
function startSession(req,res,u,scope){
  const now=Date.now();for(const k in db.sessions)if(db.sessions[k].exp<now)delete db.sessions[k];
  const token=crypto.randomBytes(32).toString('base64url'),days=scope==='admin'?1:30;
  db.sessions[sha(token)]={uid:u.id,scope,exp:now+days*DAY,unlocked:0};
  cookie(req,res,scope,token,days*86400);
}
function auth(req,scope){
  const token=cookies(req)['nh_'+scope];const s=token&&db.sessions[sha(token)];
  const u=s&&s.scope===scope&&s.exp>Date.now()&&db.users.find(x=>x.id===s.uid);
  need(u&&!u.disabled&&(scope==='admin')===(u.role==='admin'),'notLoggedIn',401);
  return {u,s,key:sha(token)};
}
const dropSessions=(uid,keep)=>{for(const k in db.sessions)if(db.sessions[k].uid===uid&&k!==keep)delete db.sessions[k]};

/* ---------- Contacts linked by email ---------- */
const byMail=e=>db.users.find(u=>u.email===e&&u.role!=='admin');
const blocks=(a,b)=>a.blocked.includes(b.email);
// Make sure `other` also sees `from` in their contacts
function mirror(from,other){
  if(!other||other.id===from.id||blocks(other,from))return;
  if(db.contacts.some(c=>c.owner===other.id&&c.email===from.email))return;
  db.contacts.push({id:id(),owner:other.id,email:from.email,name:from.name,type:from.role==='business'?'vendor':'resident',businessName:'',category:'',phone:'',address:'',notes:''});
}
const publicMe=u=>({id:u.id,name:u.name,email:u.email,role:u.role,hasPin:!!u.pin});

/* ---------- Everything a logged-in user may see ---------- */
function snapshot(u,s,withId){
  const unlocked=!!u.pin&&s.unlocked>Date.now();
  const mine=db.messages.filter(m=>m.from===u.id||m.to===u.id);
  const contacts=db.contacts.filter(c=>c.owner===u.id).map(c=>{
    const o=byMail(c.email);
    const conv=o?mine.filter(m=>m.from===o.id||m.to===o.id):[];
    const last=conv[conv.length-1];
    return {...c,userId:o&&!o.disabled?o.id:null,blocked:u.blocked.includes(c.email),
      unread:o?conv.filter(m=>m.from===o.id&&!m.readAt).length:0,
      last:unlocked&&last?{text:last.text,ts:last.ts}:null,lastTs:last?last.ts:''};
  });
  const messages=unlocked&&withId?mine.filter(m=>m.from===withId||m.to===withId).slice(-300)
    .map(m=>({id:m.id,mine:m.from===u.id,text:m.text,ts:m.ts,read:!!m.readAt})):[];
  return {me:publicMe(u),unlocked,contacts,messages,withId:withId||null,
    unread:mine.filter(m=>m.to===u.id&&!m.readAt&&!u.blocked.includes((db.users.find(x=>x.id===m.from)||{}).email)).length,
    ann:db.ann,sch:db.sch,reps:db.reps.filter(r=>r.byId===u.id)};
}

/* ---------- Shared items (announcements, schedule, reports) ---------- */
function saveAnn(u,b){
  const old=b.id&&db.ann.find(a=>a.id===b.id);need(!b.id||old,'notFound',404);
  need(!old||u.role==='admin'||old.authorId===u.id,'forbidden',403);
  const v={title:str(b.title,120),message:str(b.message,3000),category:pick(b.category,['general','safety','businessCat','event','dispute']),date:str(b.date,10)};
  need(v.title&&v.message&&goodDate(v.date),'required');
  const pinned=u.role==='admin'?!!b.pinned:!!(old&&old.pinned);
  if(old)Object.assign(old,v,{pinned});else db.ann.unshift({id:id(),...v,pinned,author:u.name,authorId:u.id});
}
function saveSch(u,b){
  const old=b.id&&db.sch.find(a=>a.id===b.id);need(!b.id||old,'notFound',404);
  need(!old||u.role==='admin'||old.authorId===u.id,'forbidden',403);
  const v={title:str(b.title,120),date:str(b.date,10),time:str(b.time,5),category:pick(b.category,['meeting','garbage','market','vendorHours','event']),description:str(b.description,1000),done:!!b.done};
  need(v.title&&goodDate(v.date)&&/^\d{2}:\d{2}$/.test(v.time),'required');
  if(old)Object.assign(old,v);else db.sch.push({id:id(),...v,authorId:u.id});
}
function removeItem(u,list,itemId){
  const i=db[list].findIndex(a=>a.id===itemId);need(i>=0,'notFound',404);
  need(u.role==='admin'||db[list][i].authorId===u.id,'forbidden',403);db[list].splice(i,1);
}

/* ---------- API routes ---------- */
async function api(req,res,url,b){
  const route=req.method+' '+url.pathname.slice(4);
  const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',').pop().trim();

  if(route==='POST /signup'){
    limit('signup:'+ip,30);
    const name=str(b.name,60),email=mail(b.email),password=String(b.password||'');
    need(name&&email&&password,'required');need(goodMail(email),'invalid');need(password.length>=8&&password.length<=100,'shortPass');
    const ph=await hash(password);
    need(!db.users.some(u=>u.email===email),'emailUsed');
    // Only 'resident' or 'business' can ever be created here
    const u={id:id(),name,email,role:pick(b.role,['resident','business']),pass:ph,pin:null,pinFails:0,pinLockUntil:0,blocked:[],disabled:false,created:new Date().toISOString()};
    db.users.push(u);
    // People who already saved this email show up in the new account's contacts
    for(const c of db.contacts.filter(c=>c.email===email))mirror(db.users.find(x=>x.id===c.owner),u);
    startSession(req,res,u,'user');return {ok:true};
  }
  if(route==='POST /login'||route==='POST /admin/login'){
    const scope=route==='POST /login'?'user':'admin',email=mail(b.email);
    limit('login:'+ip+':'+email,10);limit('login-ip:'+ip,60);
    const u=db.users.find(x=>x.email===email&&(x.role==='admin')===(scope==='admin'));
    need(u&&await check(b.password,u.pass),'badLogin',401);need(!u.disabled,'disabled',403);
    hits.delete('login:'+ip+':'+email);startSession(req,res,u,scope);return {ok:true};
  }

  if(url.pathname.startsWith('/api/admin/'))return adminApi(req,res,route,b);

  const {u,s,key}=auth(req,'user');
  const unlocked=()=>need(u.pin&&s.unlocked>Date.now(),'locked',423);
  const myPassword=async()=>{limit('pw:'+u.id,10);need(await check(b.password,u.pass),'badPass',403);hits.delete('pw:'+u.id)};
  const newPin=async()=>{need(/^\d{6}$/.test(String(b.pin)),'pinDigits');u.pin=await hash(String(b.pin));u.pinFails=0;u.pinLockUntil=0;
    for(const x of Object.values(db.sessions))if(x.uid===u.id)x.unlocked=0;s.unlocked=Date.now()+UNLOCK_MS};

  switch(route){
    case 'GET /sync':return snapshot(u,s,url.searchParams.get('with'));
    case 'POST /logout':delete db.sessions[key];cookie(req,res,'user','',0);return {ok:true};

    case 'POST /pin/set':need(!u.pin,'forbidden',403);await newPin();return {ok:true};
    case 'POST /pin/reset':await myPassword();await newPin();return {ok:true};
    case 'POST /pin/unlock':{
      need(u.pin,'forbidden',403);need(u.pinLockUntil<Date.now(),'pinLocked',429);
      // Count the attempt before the slow hash check so parallel guesses cannot skip the limit
      if(++u.pinFails>=5){u.pinLockUntil=Date.now()+LOCK_MS}
      const ok=await check(String(b.pin),u.pin);
      if(!ok){const locked=u.pinFails>=5;if(locked)u.pinFails=0;await save();throw new Err(locked?'pinLocked':'badPin',403)}
      u.pinFails=0;u.pinLockUntil=0;s.unlocked=Date.now()+UNLOCK_MS;return {ok:true};
    }
    case 'POST /pin/lock':s.unlocked=0;return {ok:true};

    case 'POST /password':{
      await myPassword();const p=String(b.newPassword||'');need(p.length>=8&&p.length<=100,'shortPass');
      u.pass=await hash(p);dropSessions(u.id,key);return {ok:true};
    }

    case 'POST /contacts':{
      const old=b.id&&db.contacts.find(c=>c.id===b.id&&c.owner===u.id);need(!b.id||old,'notFound',404);
      const v={name:str(b.name,60),email:mail(b.email),type:pick(b.type,['resident','vendor']),businessName:str(b.businessName),category:str(b.category),phone:str(b.phone,40),address:str(b.address),notes:str(b.notes,1000)};
      need(v.name&&v.email,'required');need(goodMail(v.email),'invalid');need(v.email!==u.email,'selfContact');
      need(!db.contacts.some(c=>c.owner===u.id&&c.email===v.email&&c!==old),'dupContact');
      if(old)Object.assign(old,v);else{need(db.contacts.filter(c=>c.owner===u.id).length<500,'tooMany');db.contacts.push({id:id(),owner:u.id,...v})}
      mirror(u,byMail(v.email));return {ok:true};
    }
    case 'POST /contacts/delete':db.contacts=db.contacts.filter(c=>!(c.id===b.id&&c.owner===u.id));return {ok:true};
    case 'POST /block':{
      const e=mail(b.email);need(goodMail(e)&&e!==u.email,'invalid');
      u.blocked=u.blocked.filter(x=>x!==e);if(b.block)u.blocked.push(e);return {ok:true};
    }

    case 'POST /messages':{
      unlocked();limit('msg:'+u.id,600);
      const o=db.users.find(x=>x.id===b.to&&x.role!=='admin'&&!x.disabled),text=str(b.text,2000);
      need(o&&o.id!==u.id&&text,'cannotSend');
      // Only people in your contacts, or who already messaged you
      need(db.contacts.some(c=>c.owner===u.id&&c.email===o.email)||db.messages.some(m=>m.from===o.id&&m.to===u.id),'cannotSend',403);
      need(!blocks(o,u)&&!blocks(u,o),'cannotSend',403);
      db.messages.push({id:id(),from:u.id,to:o.id,text,ts:new Date().toISOString(),readAt:null});
      mirror(u,o);s.unlocked=Date.now()+UNLOCK_MS;return {ok:true};
    }
    case 'POST /messages/read':{
      unlocked();const now=new Date().toISOString();
      for(const m of db.messages)if(m.to===u.id&&m.from===b.from&&!m.readAt)m.readAt=now;
      return {ok:true};
    }

    case 'POST /ann':saveAnn(u,b);return {ok:true};
    case 'POST /ann/delete':removeItem(u,'ann',b.id);return {ok:true};
    case 'POST /sch':saveSch(u,b);return {ok:true};
    case 'POST /sch/delete':removeItem(u,'sch',b.id);return {ok:true};
    case 'POST /reports':{
      const v={type:pick(b.type,['noise','pricing','property','safety','other']),description:str(b.description,3000),involved:str(b.involved),date:str(b.date,10)};
      need(v.description&&v.involved&&goodDate(v.date),'required');limit('rep:'+u.id,30);
      db.reps.unshift({id:id(),...v,status:'open',by:u.name,byId:u.id});return {ok:true};
    }
  }
  throw new Err('notFound',404);
}

/* ---------- Admin-only routes. Admin cannot read private messages. ---------- */
async function adminApi(req,res,route,b){
  const {u,key}=auth(req,'admin');
  switch(route){
    case 'GET /admin/data':return {me:{id:u.id,name:u.name,email:u.email,role:u.role},
      users:db.users.filter(x=>x.role!=='admin').map(x=>({id:x.id,name:x.name,email:x.email,role:x.role,disabled:x.disabled,created:x.created})),
      messageCount:db.messages.length,ann:db.ann,sch:db.sch,reps:db.reps};
    case 'POST /admin/logout':delete db.sessions[key];cookie(req,res,'admin','',0);return {ok:true};
    case 'POST /admin/users/disable':{
      const x=db.users.find(x=>x.id===b.id&&x.role!=='admin');need(x,'notFound',404);
      x.disabled=!!b.disabled;if(x.disabled)dropSessions(x.id);return {ok:true};
    }
    case 'POST /admin/ann':saveAnn(u,b);return {ok:true};
    case 'POST /admin/ann/delete':removeItem(u,'ann',b.id);return {ok:true};
    case 'POST /admin/sch/delete':removeItem(u,'sch',b.id);return {ok:true};
    case 'POST /admin/reports/status':{
      const r=db.reps.find(r=>r.id===b.id);need(r,'notFound',404);r.status=pick(b.status,['open','review','resolved']);return {ok:true};
    }
    case 'POST /admin/reports/delete':db.reps=db.reps.filter(r=>r.id!==b.id);return {ok:true};
  }
  throw new Err('notFound',404);
}

/* The admin account comes only from server settings, never from the sign-up page */
async function ensureAdmin(){
  const email=mail(process.env.ADMIN_EMAIL),password=process.env.ADMIN_PASSWORD||'';
  const old=db.users.find(u=>u.role==='admin');
  if(!email||password.length<8){if(!old)console.warn('No admin account. Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters).');return}
  if(db.users.some(u=>u.email===email&&u.role!=='admin')){console.warn('ADMIN_EMAIL is already a normal user. Use a different email.');return}
  if(old&&old.email===email&&await check(password,old.pass))return;
  if(old)dropSessions(old.id);
  const a=old||{id:id(),role:'admin',name:'Admin',blocked:[],pin:null,disabled:false,created:new Date().toISOString()};
  a.email=email;a.pass=await hash(password);if(!old)db.users.push(a);
  await save();
}

/* ---------- HTTP server ---------- */
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
function serve(res,pathname){
  const name=pathname==='/'?'/index.html':pathname==='/admin'?'/admin.html':pathname;
  const file=path.join(PUB,path.normalize(name));
  if(!file.startsWith(PUB+path.sep)||!TYPES[path.extname(file)]){res.writeHead(404);return res.end('Not found')}
  fs.readFile(file,(e,data)=>{
    if(e){res.writeHead(404);return res.end('Not found')}
    res.writeHead(200,{'Content-Type':TYPES[path.extname(file)],'Cache-Control':'no-cache','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'});res.end(data);
  });
}
function body(req){return new Promise((ok,no)=>{
  let s='';req.on('data',c=>{s+=c;if(s.length>50000){no(new Err('invalid',413));req.destroy()}});
  req.on('end',()=>{try{const v=JSON.parse(s||'{}');ok(v&&typeof v==='object'?v:{})}catch(e){no(new Err('invalid'))}});req.on('error',no);
})}
const server=http.createServer(async(req,res)=>{
  const send=(status,v)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(v))};
  try{
    const url=new URL(req.url,'http://x');
    if(!url.pathname.startsWith('/api/'))return serve(res,url.pathname);
    let b={};
    if(req.method==='POST'){
      // JSON-only requests block cross-site form posts
      need(String(req.headers['content-type']).startsWith('application/json'),'invalid',415);b=await body(req);
    }
    const out=await api(req,res,url,b);
    if(req.method==='POST')await save();
    send(200,out);
  }catch(e){
    if(!(e instanceof Err))console.error(e);
    res.removeHeader('Set-Cookie');
    send(e.status||500,{error:e.code&&e instanceof Err?e.code:'server'});
  }
});
load().then(ensureAdmin).then(save).then(()=>server.listen(PORT,'0.0.0.0',()=>{
  console.log(`NeighborHub running:  http://localhost:${PORT}   Admin: http://localhost:${PORT}/admin`);
  for(const n of Object.values(require('os').networkInterfaces()).flat())if(n.family==='IPv4'&&!n.internal)console.log(`Phones on the same Wi-Fi: http://${n.address}:${PORT}`);
})).catch(e=>{console.error('Could not start:',e.message);process.exit(1)});
