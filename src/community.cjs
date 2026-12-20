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
