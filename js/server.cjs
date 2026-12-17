'use strict';
// Authenticated, single-process demo service. No third-party dependencies.
// Server-side role/ownership/approval checks are the authority for every mutation.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const fixture=require('./server-fixtures.json');
const ROOT=path.resolve(__dirname,'..');
const PORT=Number(process.env.PORT||8080);
const HOST=process.env.HOST||'127.0.0.1';
const STORE=path.resolve(process.env.OPS_STORE||path.join(ROOT,'.ops-demo-store.json'));
const users=fixture.users, ops=Object.keys(users).filter(id=>users[id].role!=='admin');
const known=id=>typeof id==='string'&&Object.hasOwn(users,id);
const isOps=id=>ops.includes(id);
const manager=user=>['admin','ops_head'].includes(user.role);
const clientNames=Object.fromEntries(fixture.clients.map(c=>[c.id,c.name]));
const final=['submitted','closed'];
const needsProof=['tech_issue','link_issue','other','closed'];
const labels={unclaimed:'Not started',in_progress:'In progress',waiting_client:'Awaiting client',tech_issue:'Technical issue',link_issue:'Inaccessible link',otp_pending:'OTP / info pending',other:'Other issue',submitted:'Successfully applied',closed:'Closed'};
const mimeTypes={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',bmp:'image/bmp',avif:'image/avif'};
const passwords=JSON.parse(process.env.OPS_PASSWORDS||'{}');
if(Object.keys(users).some(id=>typeof passwords[id]!=='string'||passwords[id].length<12)||new Set(Object.keys(users).map(id=>passwords[id])).size!==Object.keys(users).length){
  console.error('Set OPS_PASSWORDS to a JSON object with distinct passwords of at least 12 characters for admin, sunny, nivedita, rashmita. See SERVER_README.md.');process.exit(1);
}
const salts=Object.fromEntries(Object.keys(users).map(id=>[id,crypto.randomBytes(16)]));
const hashes=Object.fromEntries(Object.keys(users).map(id=>[id,crypto.scryptSync(passwords[id],salts[id],32)]));
for(const id of Object.keys(passwords))delete passwords[id];
delete process.env.OPS_PASSWORDS;
const sessions=new Map(), loginAttempts=new Map();
const ttl=12*60*60*1000;
const atLabel=at=>new Date(at).toLocaleString('en-US',{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'});
const clone=o=>structuredClone(o);
function createState(){
  const jobs=clone(fixture.jobs).map(j=>({...j,approved:true}));
  const sample=jobs.find(j=>j.clientId==='sk'&&j.status==='link_issue');
  return {revision:0,owners:Object.fromEntries(Object.entries(fixture.owners).map(([id,owner])=>[id,{owner,version:0}])),history:[],jobs,qa:clone(fixture.qa),audit:[],opsJobFeedback:[],feedback:[],clientJobFeedback:sample?[{clientId:'sk',appId:sample.id,text:'The application link is not opening for me. Please check the original posting before proceeding.',receivedAt:'Demo',demo:true}]:[]};
}
let db;
if(fs.existsSync(STORE)){db=JSON.parse(fs.readFileSync(STORE,'utf8'));if(!Number.isSafeInteger(db.revision)||!db.owners||!Array.isArray(db.jobs))throw Error('Invalid demo data store');}
else{db=createState();save(db);}
function save(next){
  fs.mkdirSync(path.dirname(STORE),{recursive:true});
  const temp=STORE+'.'+crypto.randomUUID()+'.tmp';
  fs.writeFileSync(temp,JSON.stringify(next),{mode:0o600,flag:'wx'});
  try{fs.renameSync(temp,STORE);}catch(e){fs.rmSync(temp,{force:true});throw e;}
}
function fail(status,message){throw Object.assign(new Error(message),{status});}
function assert(condition,status,message){if(!condition)fail(status,message);}
function owner(data,cid){return data.owners[cid]?.owner??null;}
function visible(data,user,cid){return typeof cid==='string'&&Object.hasOwn(clientNames,cid)&&(manager(user)||owner(data,cid)===user.id);}
function operate(data,user,cid){return isOps(user.id)&&typeof cid==='string'&&Object.hasOwn(clientNames,cid)&&owner(data,cid)===user.id;}
function approvedJob(data,id){
  const job=data.jobs.find(j=>j.id===id&&j.approved===true);
  assert(job,404,'Approved job unavailable.');
  return job;
}
function operationalJob(data,user,id,claimed=true){
  const j=approvedJob(data,id);
  assert(operate(data,user,j.clientId),403,'This client is not assigned to your operational account.');
  if(claimed)assert(j.status!=='unclaimed'&&j.claimRecord,409,'Claim this job first.');
  return j;
}
function event(data,user,cid,msg,job=null,extra={}){
  let at=Date.now();
  const e={eventId:crypto.randomUUID(),at,t:atLabel(at),who:user.name,whoId:user.id,clientId:cid,appId:job?.id??null,job:job?job.company+' — '+job.title:'',msg,kind:'activity',tone:'',...extra};
  data.audit.unshift(e);
}
function snapshot(data,user,since){
  if(Number(since)===data.revision&&since!==null)return {unchanged:true,user,revision:data.revision};
  const cids=Object.keys(clientNames).filter(cid=>visible(data,user,cid));
  const allowed=new Set(cids);
  const jobs=data.jobs.filter(j=>j.approved===true&&allowed.has(j.clientId));
  return {revision:data.revision,user,owners:Object.fromEntries(cids.map(cid=>[cid,data.owners[cid]])),history:data.history.filter(e=>allowed.has(e.clientId)),jobs,qa:Object.fromEntries(cids.map(cid=>[cid,data.qa[cid]||[]])),audit:data.audit.filter(e=>allowed.has(e.clientId)),opsJobFeedback:data.opsJobFeedback.filter(e=>allowed.has(e.clientId)),feedback:data.feedback.filter(e=>allowed.has(e.clientId)),clientJobFeedback:data.clientJobFeedback.filter(e=>allowed.has(e.clientId))};
}
function text(value,max,field='Text'){
  assert(typeof value==='string'&&value.trim()&&value.trim().length<=max,400,field+' is missing or too long.');
  return value.trim();
}
function change(data,user,action,b){
  assert(b&&typeof b==='object'&&!Array.isArray(b),400,'Invalid request.');
  if(action==='assign'){
    assert(manager(user),403,'Only Admin or Ops Head may assign clients.');
    const entries=b.clients,reason=text(b.reason,500,'Reason');
    assert(Array.isArray(entries)&&entries.length>0&&entries.length<=fixture.clients.length,400,'Select clients.');
    const ids=new Set();
    for(const c of entries){
      assert(c&&typeof c.id==='string'&&Object.hasOwn(clientNames,c.id)&&!ids.has(c.id),400,'Invalid or duplicate client.');ids.add(c.id);
      assert(isOps(c.target)&&c.target!==owner(data,c.id),400,'Choose a different Ops recipient.');
      assert(c.owner===owner(data,c.id)&&c.version===data.owners[c.id].version,409,'Client ownership changed. Refresh and retry.');
    }
    const at=Date.now();
    for(const c of entries){
      const e={clientId:c.id,owner:c.target,previous:c.owner,version:c.version+1,actor:user.id,at,reason,jobIds:data.jobs.filter(j=>j.clientId===c.id&&j.approved===true).map(j=>j.id)};
      data.owners[c.id]=e;data.history.push(e);
      event(data,user,c.id,(c.owner?'Reassigned':'Assigned')+': '+clientNames[c.id]+' · '+(users[c.owner]?.name||'Unassigned')+' → '+users[c.target].name+' · Reason: '+reason,null,{at,t:atLabel(at),clientAssignment:true,previousOwner:c.owner,assignedTo:c.target,jobIds:e.jobIds});
      // Jobs (including completed jobs) retain claim history, status, proof and data.
      // Their active execution entitlement is derived from the new client owner.
    }
    return true;
  }
  if(action==='claim'){
    const job=operationalJob(data,user,b.jobId,false);
    assert(job.status==='unclaimed'&&!job.claimRecord,409,'This job has already been claimed.');
    const at=Date.now();
    job.claimRecord={claimed_by:user.id,claimed_by_name:user.name,claimed_at:at};
    job.claimedBy=user.id;job.claimedByName=user.name;job.claimedAt=at;job.status='in_progress';job.claimedInDemoSession=true;
    event(data,user,job.clientId,'Claimed job and started work',job,{at,t:atLabel(at)});
    return true;
  }
  if(action==='status'){
    const job=operationalJob(data,user,b.jobId);
    assert(!final.includes(job.status)&&job.status===b.expected,409,'Job status changed or is final.');
    const st=b.status;
    let label=labels[st],reason=typeof b.reason==='string'?b.reason.trim().slice(0,2000):'';
    if(typeof st==='string'&&st.startsWith('custom:')){
      label=text(b.label,40,'Status');
      const slug=label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'');
      assert(slug&&st==='custom:'+slug,400,'Invalid custom status.');job.statusLabel=label;
    }else{
      assert(typeof st==='string'&&Object.hasOwn(labels,st)&&st!=='unclaimed',400,'Invalid progress status.');
      if(st==='closed'&&typeof b.label==='string'&&b.label.startsWith('Closed: '))label=b.label.slice(0,100);
    }
    if(needsProof.includes(st))assert(job.evidence.some(e=>typeof e.data==='string'&&e.data.length),409,'Attach an evidence file before selecting this status.');
    if(st==='other')assert(reason,400,'A reason is required.');
    const at=Date.now();job.status=st;job.reason=reason;
    if(final.includes(st)){job.doneAt=at;job.completedBy=user.id;}
    event(data,user,job.clientId,'Status: '+label+(reason?' — '+reason:''),job,{at,t:atLabel(at),progressStatus:st});
    return true;
  }
  if(action==='proof'){
    const job=operationalJob(data,user,b.jobId),name=text(b.name,255,'Filename');
    const ext=name.split('.').pop().toLowerCase();
    assert(Object.hasOwn(mimeTypes,ext)&&mimeTypes[ext]===b.mime,400,'Unsupported file type.');
    assert(typeof b.data==='string'&&b.data.length<=Math.ceil(25*1024*1024/3)*4&&/^[A-Za-z0-9+/]+={0,2}$/.test(b.data),400,'Invalid evidence file.');
    const bytes=Buffer.from(b.data,'base64');
    assert(bytes.length>0&&bytes.length<=25*1024*1024&&bytes.toString('base64')===b.data,400,'Invalid evidence file.');
    const prefix=bytes.subarray(0,16), ascii=prefix.toString('ascii'), hex=prefix.toString('hex');
    const signatureOk=ext==='pdf'?ascii.startsWith('%PDF-'):ext==='png'?hex.startsWith('89504e470d0a1a0a'):['jpg','jpeg'].includes(ext)?hex.startsWith('ffd8ff'):ext==='gif'?/^GIF8[79]a/.test(ascii):ext==='webp'?ascii.startsWith('RIFF')&&ascii.slice(8,12)==='WEBP':ext==='bmp'?ascii.startsWith('BM'):ext==='avif'?ascii.includes('ftyp')&&/avif|avis/.test(ascii):false;
    assert(signatureOk,400,'Evidence contents do not match the declared file type.');
    const at=Date.now();
    job.evidence=job.evidence.filter(e=>e.data);
    job.evidence.push({key:crypto.randomUUID(),appId:job.id,clientId:job.clientId,company:job.company,title:job.title,name,mime:b.mime,data:b.data,t:atLabel(at),by:user.name});
    event(data,user,job.clientId,'Evidence attached: '+name,job);
    return true;
  }
  if(action==='question'){
    assert(operate(data,user,b.clientId),403,'Only the assigned Ops person may add questions.');
    const q=text(b.question,2000,'Question');
    assert(!/why|interested|this (role|job|company|position)|motivat/i.test(q),400,'Job-specific questions do not belong in the Question Bank.');
    const key=s=>s.trim().toLowerCase().replace(/[?]+$/,'').trim();
    const rows=data.qa[b.clientId];
    assert(!rows.some(r=>key(r[0])===key(q)),409,'This client already has that question.');
    rows.push([q,'Pending client answer']);
    event(data,user,b.clientId,'Added client-specific question: '+q);
    return true;
  }
  if(action==='feedback'){
    assert(operate(data,user,b.clientId),403,'Only the assigned Ops person may submit feedback.');
    const j=b.jobId===null?null:operationalJob(data,user,b.jobId);
    assert(!j||j.clientId===b.clientId,400,'Job does not belong to this client.');
    const msg=text(b.text,2000),type=b.type;
    assert(['Question','Issue'].includes(type),400,'Invalid feedback type.');
    data.feedback.unshift({id:crypto.randomUUID(),clientId:b.clientId,appId:j?.id??null,type,text:msg,t:atLabel(Date.now()),by:user.name,reply:null});
    event(data,user,b.clientId,type+' raised: '+msg,j);
    return true;
  }
  if(action==='reply'){
    const f=data.feedback.find(f=>f.id===b.feedbackId);
    assert(f&&operate(data,user,f.clientId),403,'Only the assigned Ops person may simulate a reply.');
    f.reply='Thanks, I have added the answer to my profile.';f.replyAt=atLabel(Date.now());
    event(data,user,f.clientId,'Client replied (demo): '+f.reply,f.appId===null?null:approvedJob(data,f.appId),{kind:'notification'});
    return true;
  }
  if(action==='note'){
    const job=operationalJob(data,user,b.jobId,false),msg=text(b.text,2000);
    data.opsJobFeedback.push({appId:job.id,clientId:job.clientId,company:job.company,title:job.title,authorId:user.id,authorName:user.name,text:msg,savedAt:Date.now()});
    event(data,user,job.clientId,'Saved Ops feedback: '+msg,job);return true;
  }
  if(action==='post-link'){
    const job=operationalJob(data,user,b.jobId),url=text(b.url,3000,'URL');let parsed;
    try{parsed=new URL(url);}catch(_){fail(400,'Invalid posting URL.');}
    assert(['http:','https:'].includes(parsed.protocol)&&!parsed.username&&!parsed.password,400,'Invalid posting URL.');
    job.originalPostUrl=parsed.href;event(data,user,job.clientId,'Saved original job posting link',job);return true;
  }
  if(action==='authorize-operation'){
    const job=operationalJob(data,user,b.jobId);
    assert(job.recruiterEmail&&['sk','sa'].includes(job.clientId),403,'Recruiter outreach unavailable.');
    return false;
  }
  if(action==='activity'){
    assert(visible(data,user,b.clientId),403,'Client unavailable.');
    const job=b.jobId===null?null:approvedJob(data,b.jobId);
    assert(!job||job.clientId===b.clientId,400,'Invalid job.');
    const msg=text(b.message,3000);
    if(b.kind==='notification'){
      // Local notification observation only; never treated as a state-changing event.
      const key=typeof b.key==='string'?b.key.slice(0,3500):null;
      if(key&&data.audit.some(e=>e.observationKey===key))return false;
      event(data,user,b.clientId,msg,job,{kind:'notification',observationKey:key,...(key?.startsWith('alert:')?{eventId:key}:{})});return true;
    }
    // Only harmless view/access logs can be caller-reported; authoritative mutations have dedicated APIs.
    const reading=/^(Opened (?:custom CV|persona base CV|evidence file)|Requested (?:custom CV|persona base CV|evidence download)|Copied answer to:)/;
    const operational=/^(Opened original job posting|Attempted to open career mailbox|Attempted to view ATS password|Created Gmail recruiter draft|Requested recruiter)/;
    assert(reading.test(msg)||(operational.test(msg)&&operate(data,user,b.clientId)),403,'Activity must use its dedicated action.');
    event(data,user,b.clientId,msg,job);return true;
  }
  fail(404,'Unknown operation.');
}
function json(res,status,obj){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(obj));
}
function body(req){
  return new Promise((resolve,reject)=>{
    let chunks=[],size=0,tooLarge=false;
    req.on('data',chunk=>{size+=chunk.length;if(size>36*1024*1024){tooLarge=true;chunks=[];}else if(!tooLarge)chunks.push(chunk);});
    req.on('end',()=>{if(tooLarge)return reject(Object.assign(Error('Upload too large.'),{status:413}));try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}'));}catch(_){reject(Object.assign(Error('Invalid JSON.'),{status:400}));}});
    req.on('error',reject);
  });
}
function session(req){
  const token=(req.headers.authorization||'').match(/^Bearer ([a-f0-9]{64})$/)?.[1], s=sessions.get(token);
  assert(s&&s.expires>Date.now(),401,'Sign in required.');
  return {token,user:users[s.id]};
}
const staticFiles={'/':'index.html','/index.html':'index.html','/js/app.js':'js/app.js','/css/styles.css':'css/styles.css','/assets/interviewsurge-logo.png':'assets/interviewsurge-logo.png'};
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(!url.pathname.startsWith('/api/ops/')){
      const file=staticFiles[url.pathname];if(req.method!=='GET'||!file)return json(res,404,{error:'Not found.'});
      let bytes=fs.readFileSync(path.join(ROOT,file));
      if(file==='index.html')bytes=Buffer.from(bytes.toString().replace('</head>','<meta name="interviewsurge-ops-server" content="enabled"></head>'));
      const mime=file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':file.endsWith('.js')?'text/javascript; charset=utf-8':'image/png';
      res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});return res.end(bytes);
    }
    const action=url.pathname.slice('/api/ops/'.length);
    if(action==='login'&&req.method==='POST'){
      const b=await body(req), ip=req.socket.remoteAddress, now=Date.now();
      const attempts=loginAttempts.get(ip)||{count:0,until:0};
      if(attempts.until<now){attempts.count=0;attempts.until=now+60000;}
      assert(attempts.count<20,429,'Too many sign-in attempts. Try again in a minute.');attempts.count++;loginAttempts.set(ip,attempts);
      assert(known(b.id)&&typeof b.password==='string'&&b.password.length<=512,401,'Invalid credentials.');
      assert(crypto.timingSafeEqual(crypto.scryptSync(b.password,salts[b.id],32),hashes[b.id]),401,'Invalid credentials.');
      loginAttempts.delete(ip);
      const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{id:b.id,expires:now+ttl});
      return json(res,200,{token,state:snapshot(db,users[b.id],null)});
    }
    const {user,token}=session(req);
    if(action==='state'&&req.method==='GET')return json(res,200,snapshot(db,user,url.searchParams.get('since')));
    assert(req.method==='POST',405,'Method not allowed.');
    const b=await body(req);
    // Recheck the authenticated session after the asynchronous body read.
    const current=session(req);assert(current.user.id===user.id,401,'Sign in again.');
    if(action==='logout'){sessions.delete(token);return json(res,200,{ok:true});}
    // Synchronous, validated copy-on-write transaction. No await between permission
    // check, stale owner comparison, persistence and commit, preventing duplicate claims.
    const next=clone(db);
    if(change(next,user,action,b)){next.revision=db.revision+1;save(next);db=next;}
    return json(res,200,{ok:true,state:snapshot(db,user,null)});
  }catch(e){if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'Server operation failed.'});if(!e.status)console.error(e);}
});
server.listen(PORT,HOST,()=>console.log('InterviewSurge authenticated demo: http://'+HOST+':'+server.address().port));
const cleanup=setInterval(()=>{for(const [key,s] of sessions)if(s.expires<=Date.now())sessions.delete(key);for(const [key,v] of loginAttempts)if(v.until<=Date.now())loginAttempts.delete(key);},60000);cleanup.unref();

