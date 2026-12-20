const {scrypt,randomBytes,createHash,createHmac,timingSafeEqual}=require('node:crypto');
const derive=require('node:util').promisify(scrypt);
const origin='https://drape-wardrobe-theta.vercel.app';
const cookie='__Host-drape';
const digest=str=>createHash('sha256').update(str).digest('hex');
const newToken=()=>randomBytes(32).toString('hex');
const validPass=p=>typeof p==='string'&&p.length>=12&&p.length<=128;
async function verifier(password,existing){
 const salt=existing?existing.split('.')[0]:randomBytes(16).toString('hex');
 const result=await derive(password,salt,64,{N:131072,p:1,r:8,maxmem:192*1024*1024});
 return salt+'.'+result.toString('hex')
}
const clientId=process.env.DRAPE_GOOGLE_CLIENT_ID;
let googleClient;
async function call(action,args,endpoint='drape_api'){
 const response=await fetch(process.env.DRAPE_URL+'/rest/v1/rpc/'+endpoint,{
  method:'POST',headers:{apikey:process.env.DRAPE_PUBLIC,'Content-Type':'application/json','x-drape-server':process.env.DRAPE_SERVER},
  body:JSON.stringify({action,args}),signal:AbortSignal.timeout(15000)
 });
 if(!response.ok){console.error('Store request failed',response.status);throw Error('Store failed')}
 return response.json()
}
const identity=(action,args)=>call(action,args,'drape_identity');
const issueCode=async (session,handle,old)=>{
 const raw=randomBytes(16).toString('hex').toUpperCase();
 const result=await identity('issue',{session,handle,old,recovery:digest(raw)});
 return result.ok?{code:raw.match(/.{4}/g).join('-')}:result
};
const nonceCookie=(s='')=>'__Host-drape-nonce='+s+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(s?300:0);
async function googleSubject(req,b){
 const nonce=(req.headers.cookie||'').match(/(?:^|;\s*)__Host-drape-nonce=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(!clientId||!nonce||typeof b.credential!=='string'||b.credential.length>8192)return;
 if(!googleClient)googleClient=new (require('google-auth-library').OAuth2Client)(clientId);
 try{
  const ticket=await googleClient.verifyIdToken({idToken:b.credential,audience:clientId});
  const claims=ticket.getPayload();
  if(!claims||claims.nonce!==digest(nonce)||claims.email_verified!==true||!claims.sub||!Number.isFinite(claims.iat)||claims.iat<Date.now()/1000-320||claims.exp<=Date.now()/1000)return;
  return digest('google:'+claims.sub)
 }catch{return}
}
const colors=new Set(['White','Cream','Beige','Brown','Black','Gray','Navy','Blue','Light blue','Green','Yellow','Orange','Red','Burgundy','Pink','Purple']);
const num=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const userId=id=>typeof id==='string'&&/^u[0-9a-f-]{10,40}$/.test(id);
function normalize(data,images){
 if(!data||!Array.isArray(data.items)||!Array.isArray(data.liked)||!Array.isArray(data.saved)||!images||typeof images!=='object'||Array.isArray(images))return;
 if(data.items.length>166||data.liked.length>166||data.saved.length>500)return;
 const ids=new Set(),items=[],saved=[];
 for(const i of data.items){
  if(!i||!num(i.cat,5)||!num(i.style,3)||!colors.has(i.color)||typeof i.name!=='string'||i.name.length>64||!i.name.trim()||ids.has(i.id))return;
  const {id,name,cat,color,style,sample}=i;
  if(sample===undefined?!userId(id):(!num(sample,15)||id!=='s'+sample))return;
  ids.add(id);items.push({id,name,cat,color,style,sample,sig:checkedSig(i.sig),kind:garmentTypes[cat].includes(i.kind)?i.kind:undefined})
 }
 for(const [id,img] of Object.entries(images)){
  if(!ids.has(id)||!userId(id)||typeof img!=='string'||img.length>2000000||!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(img))return;
 }
 if(!data.liked.every(id=>ids.has(id)))return;
 for(const l of data.saved){
  if(!l||!num(l.occasion,3)||!Array.isArray(l.ids)||l.ids.length<2||l.ids.length>4||!l.ids.every(id=>ids.has(id)))return;
  saved.push({key:[...l.ids].sort().join('_'),ids:l.ids,occasion:l.occasion})
 }
 return {items,liked:[...new Set(data.liked)],saved}
}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const send=(status,obj={})=>res.status(status).json(obj);
 const setCookie=(value,clearNonce=false)=>{
  const attrs='; Secure; SameSite=Strict; Path=/; Max-Age='+(value?1209600:0);
  res.setHeader('Set-Cookie',[cookie+'='+value+'; HttpOnly'+attrs,'__Host-drape-active='+(value?'1':'')+attrs,...(clearNonce?[nonceCookie()]:[])])
 };
 if(req.method!=='POST'||req.headers.origin!==origin||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')||req.headers['x-drape']!=='1')return send(403);
 try{
  const b=req.body||{},action=b.action;
  const raw=(req.headers.cookie||'').match(/(?:^|;\s*)__Host-drape=([0-9a-f]{64})(?:;|$)/)?.[1];
  const session=raw&&digest(raw);
  const reply=result=>result.status?send(result.status):send(200,result);
  const rate=async handle=>{
    const ip=createHmac('sha256',process.env.DRAPE_SERVER).update(String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||'local').split(',')[0]).digest('hex');
    return call('attempt',{handle,ip})
  };
  if(action==='challenge'){
   if(!clientId)return send(200,{enabled:false});
   const n=newToken();res.setHeader('Set-Cookie',nonceCookie(n));
   return send(200,{enabled:true,clientId,nonce:digest(n)})
  }
  if(action==='methods')return session?reply(await identity('methods',{session})):send(401);
  if(action==='google'||action==='google_reset'){
   if(action==='google_reset'&&!validPass(b.replacement))return send(400);
   const check=await rate('oidc:'+newToken().slice(0,16));if(check.status)return reply(check);
   const google=await googleSubject(req,b);if(!google)return send(401);
   if(action==='google_reset'){
    const result=await identity(action,{google,replacement:await verifier(b.replacement)});
    if(result.ok)setCookie('',true);return reply(result)
   }
   const token=newToken(),join=b.join===true;
   const result=await identity('google',{google,join:join?'yes':'no',handle:'drape_'+newToken().slice(0,10),verifier:join?await verifier(newToken()):null,newToken:digest(token)});
   if(result.handle)setCookie(token,true);return reply(result)
  }
  if(action==='recover'){
   const handle=String(b.handle||'').trim().toLowerCase(),code=String(b.code||'').toUpperCase().replace(/[-\s]/g,'');
   if(!/^[a-z0-9_]{3,24}$/.test(handle)||!validPass(b.replacement)||!/^[A-F0-9]{32}$/.test(code))return send(400);
   const check=await rate('reset:'+handle);if(check.status)return reply(check);
   const result=await identity('recover',{handle,recovery:digest(code),replacement:await verifier(b.replacement)});
   if(result.ok)setCookie('',true);return reply(result)
  }
  if(['signup','login','password','link','unlink','issue'].includes(action)){
    const handle=String(b.handle||'').trim().toLowerCase();
    if(!/^[a-z0-9_]{3,24}$/.test(handle)||!validPass(b.password)||(action==='password'&&!validPass(b.replacement)))return send(400);
    if(!['signup','login'].includes(action)&&!session)return send(401);
    const check=await rate(handle);
    if(check.status){console.warn('Sign-in rate limited');return reply(check)}
    const hash=await verifier(b.password,action==='signup'?null:check.verifier);
    if(action!=='signup'&&(!check.verifier||!timingSafeEqual(Buffer.from(check.verifier),Buffer.from(hash)))){
      console.warn('Sign-in failed');return send(401)
    }
    if(action==='issue')return reply(await issueCode(session,handle,hash));
    if(action==='unlink')return reply(await identity('unlink',{session,handle,old:hash}));
    if(action==='link'){
     const google=await googleSubject(req,b);if(!google)return send(401);
     const result=await identity('link',{session,handle,old:hash,google});
     if(result.ok)res.setHeader('Set-Cookie',nonceCookie());return reply(result)
    }
    if(action==='password'){
     if(!session)return send(401);
     const result=await call('password',{session,old:hash,replacement:await verifier(b.replacement)});
     if(result.ok)setCookie('');return reply(result)
    }
    const token=newToken();
    const result=await call(action==='signup'?'create':'enter',{handle,verifier:hash,newToken:digest(token)});
    if(result.handle){
     setCookie(token);
     if(action==='signup'){
       try{result.code=(await issueCode(digest(token),handle,hash)).code}catch{console.warn('Recovery code not generated')}
     }
    }
    return reply(result);
  }
  if(!session)return send(401);
  if(action==='social')return reply(await community(b,session));
  if(['load','info','logout','everywhere'].includes(action)){
   const data=await call(action,{session});
   if(action==='logout'||action==='everywhere')setCookie('');
   return reply(data)
  }
  if(action==='page'&&userId(b.after)&&num(b.revision,2147483646))return reply(await call('page',{session,after:b.after,revision:b.revision,handle:b.handle}));
  if(action==='save'&&num(b.revision,2147483646)){
   const wardrobe=normalize(b.wardrobe,b.images);
   if(!wardrobe)return send(400);
   return reply(await call('save',{session,handle:b.handle,revision:b.revision,wardrobe,images:b.images}))
  }
  return send(400)
 }catch(e){console.error('Wardrobe request failed');return send(503)}
};

const garmentTypes=[
 ['T-shirt','Shirt','Polo','Tank','Blouse','Hoodie','Sweater','Cardigan','Sweatshirt','Crop top','Kurta','Vest'],
 ['Jeans','Trousers','Chinos','Skirt','Shorts','Joggers','Leggings','Cargo pants','Palazzo'],
 ['Dress','Jumpsuit','Romper','Saree','Gown'],
 ['Jacket','Coat','Blazer','Bomber','Puffer','Windbreaker'],
 ['Sneakers','Loafers','Boots','Sandals','Heels','Flats','Oxfords','Slippers'],
 ['Bag','Sunglasses','Belt','Hat','Scarf','Watch','Necklace','Earrings','Bracelet','Ring','Tie']
];
const themes=['Old money','Streetwear','College fits','One color','Denim days','Dinner date','Weekend layers','Back to basics'];

const checkedSig=s=>typeof s==='string'&&/^[A-Za-z0-9+/]{683}=$/.test(s)?s:undefined;
const isJpeg=(s,max)=>typeof s==='string'&&s.length<=max&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(s);
async function community(b,session){
 const {op,handle,post,who,comment,before,mode}=b, args={session,handle};
 const invalid={status:400},id=x=>num(x,2147483646)&&x>0;
 const clean=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x08\x0b-\x1f]/.test(s);
 const week=Math.floor((Date.now()-Date.UTC(2025,0,6))/604800000);
 if(!clean(handle,24))return invalid;
 if(op==='feed'||op==='thread'){
  if(before!==undefined&&!id(before))return invalid;
  args.before=before;
 }
 if(op==='feed'){
  if(!['all','week','following','saved','profile','single','advice'].includes(mode))return invalid;
  args.mode=mode;args.week=week;
 }
 if(['block','unblock','follow'].includes(op)||args.mode==='profile'){
  if(typeof who!=='string'||!/^[a-z0-9_]{3,24}$/.test(who))return invalid;
  args.who=who
 }
 if(['thread','like','save','rate','comment','flag','report','remove','erase'].includes(op)||args.mode==='single'||(op==='publish'&&post!=null)){
  if(!id(post))return invalid;
  args.post=post
 }
 if(['flag','erase'].includes(op)){if(!id(comment))return invalid;args.comment=comment}
 if(['bio','comment','report','flag'].includes(op)){
  if(!clean(b.value,op==='bio'?140:300)||(!b.value.trim()&&op!=='bio'))return invalid;
  args.value=b.value.trim()
 }else if(['follow','save','like','block'].includes(op)){
  if(typeof b.on!=='boolean')return invalid;
  args.value=b.on?'yes':''
 }else if(op==='rate'){
  if(!num(b.value,5))return invalid;
  args.value=b.value?String(b.value):''
 }else if(op==='publish'){
  const cover=b.cover,tagged=b.photoTags===true;
  if(cover!==undefined&&!isJpeg(cover,195000)||tagged&&!cover)return invalid;
  if(!clean(b.caption,200)||!b.caption.trim()||!num(b.revision,2147483646)||!Array.isArray(b.pieces)||b.pieces.length<(tagged?1:2)||b.pieces.length>4)return invalid;
  if(b.week!==null&&b.week!==week)return {status:409};
  const cats=new Set(),pieces=[];
  args.ids=[];
  for(const i of b.pieces){
   if(!i||(!tagged&&(!userId(i.id)||args.ids.includes(i.id)))||!num(i.cat,5)||cats.has(i.cat)||!colors.has(i.color)||!num(i.style,3)||!clean(i.name,64)||!i.name.trim()||i.kind&&!garmentTypes[i.cat].includes(i.kind))return invalid;
   if(!isJpeg(i.src,tagged?50000:85000))return invalid;
   if(!tagged)args.ids.push(i.id);
   cats.add(i.cat);
   pieces.push({name:i.name.trim(),color:i.color,cat:i.cat,style:i.style,kind:i.kind||'',src:i.src,sig:checkedSig(i.sig)})
  }
  if(cats.has(2)?cats.has(0)||cats.has(1):!tagged&&!(cats.has(0)&&cats.has(1)))return invalid;
  args.week=b.week;args.revision=b.revision;
  args.body={pieces,cover,caption:b.caption.trim(),advice:b.advice===true}
 }else if(!['feed','remove','erase','thread','unblock'].includes(op))return invalid;
 const result=await call(op,args,'drape_social');
 return op==='feed'?{...result,week}:result
}
