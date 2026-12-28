// 65 of the 66 acceptance cases in docs/submission-hcmute/09 (E2E-19A needs two browsers: tests/e2e/call-audio.spec.ts).
// Run with a disposable local CIRCLE API and its matching PostgreSQL and Redis instances.
const assert = require('node:assert/strict');
const {PrismaClient}=require('@prisma/client'), Redis=require('ioredis');
const {randomUUID,randomInt}=require('node:crypto');
const {io}=require('socket.io-client');
for(const key of ['DATABASE_URL','REDIS_URL']) assert.equal(new URL(process.env[key]).hostname,'127.0.0.1');
assert.equal(process.env.CIRCLE_E2E_ISOLATED,'1');
const db=new PrismaClient(), redis=new Redis(process.env.REDIS_URL);
const tag=randomUUID().slice(0,8), password=process.env.CIRCLE_E2E_PASSWORD;
const base='http://127.0.0.1:4000', prefix=base+'/api/v1/';
let steps=[], results=[],clients=[];
function check(condition,label){if(!condition)throw Error(label)}
async function run(id,fn){
 steps=[];
 try{await fn();results.push({id,status:'PASS',steps});console.log(id,'PASS')}
 catch(e){const issue=String(e.message).split('\n')[0].slice(0,100);results.push({id,status:'FAIL',steps,issue});console.log(id,'FAIL',issue)}
}
async function http(u,method,path,body,denied,retried){
 const response=await fetch(prefix+path,{method,headers:{'content-type':'application/json',...(u?.token?{authorization:'Bearer '+u.token}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
 // The login limit is part of the product. Wait for the window instead of disabling it.
 if(response.status===429&&path.startsWith('auth/')&&!retried&&!denied?.includes(429)){
  await delay((Number(response.headers.get('retry-after'))||60)*1000+500);
  return http(u,method,path,body,denied,true);
 }
 const v=await response.json().catch(()=>({}));
 steps.push([method,path.split('?')[0].replace(/c[a-z0-9]{23,}/g,':id'),response.status]);
 check(denied?denied.includes(response.status):response.ok,method+' '+path.split('/')[0]+' HTTP '+response.status+' '+String(v.message||'').slice(0,55));
 return v.data??v;
}
const get=(u,p)=>http(u,'GET',p), post=(u,p,b={})=>http(u,'POST',p,b), patch=(u,p,b)=>http(u,'PATCH',p,b),put=(u,p,b={})=>http(u,'PUT',p,b);
const forbid=(u,m,p,b)=>http(u,m,p,b,[403,404]);
const invalid=(u,p,b)=>http(u,'POST',p,b,[400,401,422]);
const has=(o,s)=>s!=null&&JSON.stringify(o).includes(String(s));
const delay=ms=>new Promise(done=>setTimeout(done,ms));
const digest=x=>Object.keys(x||{}).join(',');
async function login(u,pw=password){
 const a=await post(null,u.globalRole==='ADMIN'?'auth/web-login':'auth/login',{email:u.email,password:pw});
 u.token=a.tokens?.accessToken||a.accessToken;
 u.refresh=a.tokens?.refreshToken;
 check(u.token,'login response '+digest(a));
 return a;
}
async function connect(u,channel){
 const s=io(base,{auth:{token:u.token},transports:['websocket'],forceNew:true,reconnection:false});
 clients.push(s);
 await new Promise((resolve,reject)=>{s.once('connect',resolve);s.once('connect_error',reject);setTimeout(()=>reject(Error('connect timeout')),6000).unref()});
 for(let i=0;i<6;i++){
 const a=await s.timeout(3000).emitWithAck('chat:join-channel',{channelId:channel});
 if(a.success)return s;
 check(a.error==='Unauthorized','membership'); await delay(100*(i+1))
 }
 throw Error('no room acknowledgement')
}
async function main(){
const hash=await require('bcryptjs').hash(password,10);
const [a,b,c,d,e,f,g,h,j,k]=await Promise.all(['owner','member','other','staff','new','expired','pending','help','second','visitor'].map((key,i)=>db.user.create({data:{email:tag+key+'@circle.local',passwordHash:hash,globalRole:[3,8].includes(i)?'ADMIN':'USER',isActivated:![4,5].includes(i),profile:{create:{displayName:'QA'+tag+key}}}})));
const otp=String(randomInt(100000,999999));
await run('API-01A',async()=>{await redis.set('otp:verify:'+e.email,otp,'EX',90);const v=await post(null,'auth/verify-otp',{email:e.email,otp});check((await db.user.findUnique({where:{id:e.id}})).isActivated,'inactive');check(has(await get({token:v.tokens?.accessToken},'auth/me'),e.id),'activation token rejected')});
await run('API-01B',async()=>{await redis.set('otp:verify:'+f.email,otp,'PX',40);await delay(100);await invalid(null,'auth/verify-otp',{email:f.email,otp});check(!(await db.user.findUnique({where:{id:f.id}})).isActivated,'activated')});
const active=userId=>db.refreshToken.findMany({where:{userId,isRevoked:false}});
await run('API-02A',async()=>{await login(a);check(has(await get(a,'auth/me'),a.id)&&(await active(a.id)).length===1,'session')});
await run('API-02B',async()=>{await invalid(null,'auth/login',{email:a.email,password:password+'x'});check((await active(a.id)).length===1,'extra session')});
const reset={email:e.email,otp,newPassword:password+'Aa9!'};
await run('API-03A',async()=>{await redis.set('otp:forgot:'+e.email,otp,'EX',60);await post(null,'auth/reset-password',reset);await login(e,reset.newPassword);check(has(await get(e,'auth/me'),e.id),'wrong account')});
await run('API-03B',()=>invalid(null,'auth/reset-password',{...reset,newPassword:password+'Aa8!'}));
for(const x of [b,c,d,g,h,j,k])await login(x);
await run('API-04A',async()=>{await patch(b,'auth/profile',{displayName:'Member'+tag});check(has(await get(b,'auth/me'),'Member'+tag),'profile')});
await run('API-04B',async()=>{await http(b,'PATCH','auth/profile',{displayName:123},[400,422]);check(has(await get(b,'auth/me'),'Member'+tag),'changed')});
await run('API-05B',async()=>{await http(b,'DELETE','auth/sessions/'+(await active(a.id))[0].id,null,[400,403,404]);check((await active(a.id)).length===1,'revoked')});
await run('API-05A',async()=>{const old={...c};const [session]=await active(c.id);await login(c);await http(c,'DELETE','auth/sessions/'+session.id);check((await db.refreshToken.findUnique({where:{id:session.id}})).isRevoked,'still active');await invalid(null,'auth/refresh',{refreshToken:old.refresh});await login(c)});
const lookup=async()=>get(a,'auth/users/search?q=Member'+tag);
await run('API-06A',async()=>check(has(await lookup(),b.id),'missing account'));
await run('API-06B',async()=>{const x=await lookup();check(has(x,b.id)&&!/passwordHash|refreshToken|accessToken|otpCode/i.test(JSON.stringify(x)),'sensitive fields')});
const group=(name,users,privateGroup=false)=>db.circle.create({data:{name,inviteCode:randomUUID().slice(0,8).toUpperCase(),isPrivate:privateGroup,members:{create:users.map((u,i)=>({userId:u.id,role:i?'MEMBER':'OWNER',status:'ACTIVE'}))},channels:{create:{name:'general',type:'TEXT'}}},include:{members:true,channels:true}});
const A=await group('Circle A',[a,b]),B=await group('Circle B',[c,k]),C=await group('Circle C',[a,b],true),D=await group('Circle D',[a,b,h]),E=await group('Circle E',[a,b]);
const circle=o=>'circles/'+o.id, root=circle(A)+'/', channel=A.channels[0].id;
const members=group=>db.circleMember.findMany({where:{circleId:group.id,status:'ACTIVE'}});
await run('API-07A',async()=>{const name='Create '+tag;await post(a,'circles',{name});const obj=await db.circle.findFirst({where:{name},include:{channels:true}});check(obj?.channels.length&& (await members(obj)).some(t=>t.userId===a.id&&t.role==='OWNER'),'owner/channel')});
await run('API-07B',()=>invalid(a,'circles',{name:'  '}));
await run('API-08A',async()=>{const x=await post(a,root+'invites');const row=await db.circleInvite.findFirst({where:{circleId:A.id}});check(row&&has(await get(k,'circles/invite-preview/'+row.code),A.name),'preview '+digest(x))});
await run('API-08B',async()=>{const count=()=>db.circleInvite.count({where:{circleId:A.id}});const before=await count();await forbid(c,'POST',root+'invites',{});check(before===await count(),'invite changed')});
const join={inviteCode:C.inviteCode};
const pending=()=>db.circleJoinRequest.findFirst({where:{circleId:C.id,userId:g.id,status:'PENDING'}});
await run('API-09A',async()=>{await post(g,'circles/join',join);check(await pending(),'missing request')});
await run('API-09B',async()=>{await http(g,'POST','circles/join',join,[200,201,400,409]);check(await db.circleJoinRequest.count({where:{userId:g.id,circleId:C.id}})===1&&!(await members(C)).some(m=>m.userId===g.id),'duplicate')});
const req=circle(C)+'/join-requests/'+(await pending())?.id;
await run('API-10B',async()=>{await forbid(b,'PATCH',req,{status:'APPROVED'});check(await pending(),'request altered')});
await run('API-10A',async()=>{await patch(a,req,{status:'APPROVED'});await get(g,circle(C)+'/members');check((await members(C)).some(m=>m.userId===g.id),'not joined')});
await run('API-11A',async()=>{await patch(a,circle(A),{name:'New'+tag});check(has(await get(b,circle(A)),'New'+tag),'wrong name')});
await run('API-11B',async()=>{await forbid(c,'PATCH',circle(A),{name:'Wrong'});check(has(await get(a,circle(A)),'New'+tag),'changed')});
const transfer=circle(D)+'/transfer-ownership';
await run('API-12B',()=>http(a,'POST',transfer,{newOwnerMemberId:B.members[0].id},[400,403,404]));
await run('API-12A',async()=>{await post(a,transfer,{newOwnerMemberId:D.members.find(x=>x.userId===b.id).id});const owners=(await members(D)).filter(x=>x.role==='OWNER');check(owners.length===1&&owners[0].userId===b.id,'owner')});
await run('API-13A',async()=>{await get(h,circle(D)+'/members');await post(h,circle(D)+'/leave');await forbid(h,'GET',circle(D)+'/members')});
await run('API-13B',async()=>{await http(a,'POST',root+'leave',{},[400,403,409]);check((await members(A)).some(m=>m.userId===a.id&&m.role==='OWNER'),'owner left')});
await run('API-14B',async()=>{await forbid(b,'DELETE',circle(E));await get(b,circle(E)+'/members')});
await run('API-14A',async()=>{await http(a,'DELETE',circle(E));await forbid(b,'GET',circle(E)+'/members')});

const file='/uploads/qa-'+tag+'.jpg';
let photo;
await run('API-15A',async()=>{await post(a,'moments',{photoUrl:file,circleIds:[A.id],caption:tag});photo=await db.moment.findFirst({where:{authorId:a.id},include:{visibilities:true}});check(photo.visibilities.length===1&&photo.visibilities[0].circleId===A.id&&has(await get(b,'moments/circle/'+A.id),photo.id),'scope')});
await run('API-15B',async()=>{check(photo&&!has(await get(c,'moments/feed'),photo.id),'exposed');await forbid(c,'GET','moments/circle/'+A.id)});
await run('API-16A',async()=>{await post(b,'moments/'+photo.id+'/react',{emoji:'👍'});check(has(await get(b,'moments/circle/'+A.id),'👍'),'missing reaction')});
await run('API-16B',()=>forbid(c,'POST','moments/'+photo.id+'/react',{emoji:'👍'}));
const sendPath='channels/'+channel+'/messages';
let msg,sender,receiver;
await run('API-17A',async()=>{sender=await connect(a,channel);receiver=await connect(b,channel);let event;receiver.on('chat:message',v=>{if(v.content===tag)event=v});
 await post(a,sendPath,{content:tag});msg=await db.message.findFirst({where:{channelId:channel,content:tag}});
 for(let i=0;i<30&&!event;i++)await delay(100);
 check(event?.id===msg.id&&event.channelId===channel,'wrong realtime message')});
await run('API-17B',async()=>{const path='channels/'+C.channels[0].id+'/messages';await post(a,path,{content:'other'+tag});const ref=await db.message.findFirst({where:{channelId:C.channels[0].id,content:'other'+tag}});await invalid(a,sendPath,{content:'wrong'+tag,replyToId:ref.id});check(!await db.message.count({where:{content:'wrong'+tag}}),'cross-channel reply')});
await run('API-18A',async()=>{check(has(await get(b,sendPath),msg.id),'missing message');await post(b,'messages/'+msg.id+'/read');const list=await get(a,sendPath);check((list.messages||list).find(m=>m.id===msg.id)?.readers?.some(r=>r.userId===b.id),'reader')});
await run('API-18B',async()=>{await post(b,'messages/'+msg.id+'/read');check(await db.messageReceipt.count({where:{messageId:msg.id,userId:b.id}})===1,'duplicate receipt')});
await run('API-19B',async()=>{const call=await post(a,root+'calls',{callType:'AUDIO'});const path='calls/'+(call.callSession||call).id;await forbid(c,'POST',path+'/join',{});await post(a,path+'/leave')});
let album;
await run('API-20A',async()=>{album=await post(a,root+'albums',{albumTitle:'QA Album'});await post(a,root+'albums/'+album.id+'/photos',{photos:[{fileUrl:file}]});check(has(await get(b,root+'albums/'+album.id),file),'photo '+digest(album))});
await run('API-20B',async()=>{check(album?.id,'missing album');await forbid(c,'GET',root+'albums/'+album.id)});
let poll;
await run('API-21A',async()=>{poll=await post(a,root+'polls',{question:'Meeting?',options:['Alpha','Beta']});const path=root+'polls/'+poll.id;
 await post(b,path+'/vote',{optionId:poll.options[0].id});
 for(const user of [a,b]){const q=await get(user,path);check(q.totalVotes===1||q.votes?.length===1||q.options?.[0]?.voteCount===1,'vote count '+digest(q))}});
await run('API-21B',async()=>{const path=root+'polls/'+poll.id;await put(a,path+'/close');await invalid(a,path+'/vote',{optionId:poll.options[1].id});check(await db.pollVote.count({where:{pollId:poll.id}})===1,'closed poll')});
let wheel;
await run('API-22A',async()=>{wheel=await post(a,root+'wheels',{title:'Team',options:['A','B'].map(optionLabel=>({optionLabel}))});const spin=await post(a,root+'wheels/'+wheel.id+'/spin');check(['A','B'].includes(spin.selectedOption.optionLabel),'selection')});
await run('API-22B',async()=>{check(wheel?.id,'missing wheel');await forbid(c,'POST',root+'wheels/'+wheel.id+'/spin',{})});
const date=n=>new Date(Date.now()+86400000*n).toISOString().slice(0,10);
let event;
await run('API-23A',async()=>{event=await post(a,root+'calendar-events',{eventTitle:'Schedule',eventType:'EVENT',startTime:date(4)+'T06:00:00.000Z',endTime:date(4)+'T07:00:00.000Z',description:'[RECURRENCE:{"frequency":"weekly","interval":1,"endType":"never"}]'});const path=root+'calendar-events/'+event.id+'/rsvp';
 await put(b,path,{status:'YES',occurrenceDate:date(4)});await put(b,path,{status:'NO',occurrenceDate:date(11)});
 check(await db.calendarEventRsvp.findFirst({where:{eventId:event.id,userId:b.id,occurrenceDate:date(11),status:'NO'}}),'second RSVP')});
await run('API-23B',async()=>{check(event?.id&&await db.calendarEventRsvp.count({where:{eventId:event.id,userId:b.id}})===2&&await db.calendarEventRsvp.findFirst({where:{eventId:event.id,userId:b.id,occurrenceDate:date(4),status:'YES'}}),'first RSVP')});
let sheet,cell;
await run('API-24A',async()=>{sheet=await post(a,root+'planning-sheets',{title:'Plan'});cell=sheet.rows[0].cells[0];await put(a,root+'planning-sheets/'+sheet.id+'/cells/'+cell.id,{cellValue:tag});check(has(await get(b,root+'planning-sheets/'+sheet.id),tag),'sheet cell')});
await run('API-24B',async()=>{const other=await post(a,root+'planning-sheets',{title:'Other'});await http(a,'PUT',root+'planning-sheets/'+other.id+'/cells/'+cell.id,{cellValue:'incorrect'},[400,403,404]);check((await db.sheetCell.findUnique({where:{id:cell.id}})).cellValue===tag,'cross sheet')});
const loc=root+'live-locations';let stopped=false,updates=0;
await run('API-25A',async()=>{const ack=await receiver.timeout(3000).emitWithAck('circle:join-feature',{feature:'location',circleId:A.id});check(ack.success,'location room');receiver.on('circle:location-stopped',()=>stopped=true);receiver.on('circle:location-updated',()=>updates++);
 await post(a,loc+'/start',{latitude:10.1,longitude:106.1,shareDuration:30});check(has(await get(b,loc),'10.1'),'not started');await post(a,loc+'/stop');await delay(350);check(stopped&&!has(await get(b,loc),'10.1'),'still active')});
await run('API-25B',async()=>{check(stopped&&updates>0,'no positive control');const n=updates;await http(a,'PUT',loc,{latitude:10.2,longitude:106.2},[400,404]);await delay(400);check(updates===n&&!has(await get(b,loc),'10.2'),'location published')});
await run('API-26A',async()=>{const text='Anonymous '+tag;await post(a,root+'anonymous-posts',{content:text});const page=await get(b,root+'anonymous-posts');check(has(page,text)&&!has(page,a.id)&&!has(page,'QA'+tag+'owner'),'identity')});
await run('API-26B',()=>forbid(c,'GET',root+'anonymous-posts'));
const note=await db.notification.create({data:{userId:h.id,title:'QA',content:tag}}), mark='notifications/'+note.id+'/read';
await run('API-27B',async()=>{await http(c,'PATCH',mark,{},[403,404,200]);check(!(await db.notification.findUnique({where:{id:note.id}})).isRead,'modified by third party')});
await run('API-27A',async()=>{const count=()=>get(h,'notifications/unread-count');const x=await count();await patch(h,mark,{});const y=await count();check((x.count??x.unreadCount??x)-(y.count??y.unreadCount??y)===1,'count '+digest(x))});

let report,support;
await run('API-28A',async()=>{const target={kind:'MESSAGE',targetId:msg.id,circleId:A.id};const preview=await get(b,'reports/preview?'+new URLSearchParams(target));report=await post(b,'reports',{...target,fingerprint:preview.fingerprint,reason:'SPAM',note:'Fixture'});const list=await get(b,'reports');check(has(list,report.id)&&has(list,'OPEN'),'report '+digest(list))});
await run('API-28B',async()=>{check(report?.id,'missing report');await http(c,'POST','reports/'+report.id+'/withdraw',{},[400,403,404]);check(has(await get(b,'reports'),report.id),'withdraw')});
await run('API-29A',async()=>{support=await post(h,'support',{kind:'HELP',subject:'Test '+tag,body:'Question'});await post(d,'admin/support/'+support.id+'/replies',{body:'Response '+tag});check(has(await get(h,'support/'+support.id),'Response '+tag),'not visible')});
await run('API-29B',async()=>{check(support?.id,'missing case');await forbid(k,'GET','support/'+support.id)});
await run('API-30A',async()=>{const m=await get(d,'admin/metrics');check(m.users===await db.user.count({where:{deletedAt:null}})&&m.circles===await db.circle.count({where:{deletedAt:null}})&&m.trend.length===7,'metrics '+digest(m))});
await run('API-30B',()=>http(b,'GET','admin/metrics',null,[401,403]));
const revoke=u=>post(d,'admin/users/'+u.id+'/revoke-sessions',{reason:'Acceptance test'});
await run('API-31A',async()=>{check((await active(k.id)).length>0,'not logged in');await revoke(k);check((await active(k.id)).length===0,'sessions still active');await invalid(null,'auth/refresh',{refreshToken:k.refresh})});
const decision='admin/moderation/'+report?.id+'/decisions';
await run('API-32B',async()=>{check(report?.id,'missing report');await http(c,'POST',decision,{action:'CLAIM'},[401,403]);check(!await db.moderationAudit.count({where:{caseId:report.id,actorId:c.id}}),'unauthorized audit')});
await run('API-32A',async()=>{await post(d,decision,{action:'CLAIM'});await post(d,decision,{action:'DISMISS',reason:'Fixture resolved'});check(await db.moderationAudit.count({where:{caseId:report.id,actorId:d.id,action:'DISMISS'}})===1,'missing audit')});
await run('API-33A',async()=>{await post(d,'admin/support/'+support.id+'/replies',{body:'Final '+tag});check(has(await get(h,'support/'+support.id),'Final '+tag),'message')});
await run('API-33B',async()=>{await http(j,'POST','admin/support/'+support.id+'/replies',{body:'Wrong staff'},[403,409]);check(!has(await get(h,'support/'+support.id),'Wrong staff'),'unauthorized reply')});
await run('REG-RESET-AFTER-REVOKE',async()=>{await redis.set('otp:forgot:'+k.email,otp,'EX',60);await post(null,'auth/reset-password',{email:k.email,otp,newPassword:reset.newPassword});await login(k,reset.newPassword);check(has(await get(k,'auth/me'),k.id),'new session rejected')});
await run('API-31B',async()=>{await get(j,'admin/metrics');await revoke(j);await http(j,'GET','admin/metrics',null,[401,403])});

}
main().catch(err=>{console.log('ERROR',String(err.message).slice(0,110));process.exitCode=1}).finally(async()=>{
 clients.forEach(s=>s.close());redis.disconnect();await db.$disconnect();
 console.log('SUMMARY',results.length,results.filter(x=>x.status==='PASS').length);
 if(process.env.ACCEPTANCE_REPORT)require('node:fs').writeFileSync(process.env.ACCEPTANCE_REPORT,JSON.stringify(results,null,2));
 if(results.some(x=>x.status!=='PASS'))process.exitCode=1;
});
