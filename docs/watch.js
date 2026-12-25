// The same Source, hashText and compareList run in both contexts.
// Service workers have no DOMParser, so use SAX for gamelist text and paths.
importScripts('./app.js?v=5bda883ffab5','./sax.js')
const tag='ssc-collections',day=86400000
const db=new Promise((resolve,reject)=>{
 const req=indexedDB.open('ssc-watch-'+self.registration.scope,1)
 req.onupgradeneeded=()=>req.result.createObjectStore('books')
 req.onsuccess=()=>resolve(req.result)
 req.onerror=()=>reject(req.error)
})
async function store(action){
 const database=await db
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('books','readwrite')
  const request=action(tx.objectStore('books'))
  tx.oncomplete=()=>resolve(request.result)
  tx.onabort=()=>reject(tx.error)
 })
}
const all=()=>store(s=>s.getAll())
async function extract(raw,source,baseDir){
 if(/<!DOCTYPE/i.test(raw))throw Error('DTD')
 const parser=sax.parser(true,{strictEntities:true}),hidden=new Set(),rows=new Map(),titles=new Map()

 let depth=0,game,field=''
 parser.onopentag=({name})=>{
  depth++
  if(depth===1&&norm(name)!=='gamelist')throw Error('Invalid list')
  if(depth===2&&name==='game')game={text:'',path:'',hidden:'',name:''}
  if(depth===3)field=name
 }
 parser.ontext=parser.oncdata=text=>{
  if(!game)return
  game.text+=text
  if(field==='path'||field==='hidden'||field==='name')game[field]+=text
 }
 parser.onclosetag=()=>{
  if(depth===3)field=''
  if(depth===2&&game){
   const p=path(game.path.trim())
   if(/^(1|true)$/i.test(game.hidden.trim()))hidden.add(p)
   if(p&&!rows.has(p)){
    rows.set(p,hashText(game.text))
    titles.set(p,game.name.trim()||leaf(p).replace(/\.[^.]+$/,''))
   }
   game=null
  }
  depth--
 }
 parser.write(raw.replace(/\r\n?/g,'\n').replace(/&(?!#\d+;|#x[\da-f]+;|\w+;)/gi,'&amp;').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')).close()
 for(const p of hidden)rows.delete(p)
 if(source.ia||source.remote||source.github){
  await source.indexDiscZips(baseDir,rows.keys())
  for(const p of rows.keys())if(!source.match(baseDir+p,true))rows.delete(p)
  source.requireComplete()
 }
 if(!rows.size)throw Error('Empty list')
 return [...rows].map(([path,signature])=>({path,signature,name:titles.get(path)}))
}
async function schedule(){
 const periodic=self.registration.periodicSync
 if(!periodic)return
 try{
  const books=await all()
  if(!books.length)await periodic.unregister(tag)
  else if(!(await periodic.getTags()).includes(tag))await periodic.register(tag,{minInterval:day})
 }catch{/* Browser policy may allow checks only while the page is open. */}
}
async function save(record,alert){
 const {book,ru}=record,key=book.token
 normalizeCounts(book)
 const old=await store(s=>s.get(key))
 if(!book.days)await store(s=>s.delete(key))
 else{
  if(old&&old.book.stamp>book.stamp)return
  await store(s=>s.put(record,key))
 }
 const options={tag:'ssc-'+key}
 if(!book.notify||!book.days||!book.changes){
  for(const n of await self.registration.getNotifications(options))n.close()
 }else if(alert&&old?.book.revision!==book.revision){
  const summary=ru?'Изменений: ':'Changes: '
  try{await self.registration.showNotification('Save Sync Catalog',{
   ...options,body:book.title+' · '+summary+book.changes,icon:'./icon-192.png',data:{key}
  })}catch{/* Permission revoked. The in-app counter stays available. */}
 }
}
let queue=Promise.resolve()
function serialize(fn){
 const result=queue.then(fn)
 queue=result.catch(()=>{})
 return result
}
self.addEventListener('message',e=>{
 if(!e.source?.url.startsWith(self.registration.scope))return
 const {type,book,ru,base,alert}=e.data||{}
 if(type==='save'&&book?.token)e.waitUntil(serialize(async()=>{
  await save({book,ru,base},alert)
  await schedule()
 }))
 if(type==='read')e.waitUntil(serialize(async()=>{
  e.source.postMessage({type:'results',books:(await all()).map(r=>r.book)})
  await schedule()
 }))
})
async function periodicCheck(){
 for(const record of await all()){
  const {book,base}=record,stamp=book.stamp
  if(!base.length||Date.now()-stamp<book.days*day)continue
  const job=new AbortController(),timer=setTimeout(()=>job.abort(),60000)
  try{
   const source=new Source(book.url,job.signal,book.zip)
   await source.loadKnown(book)
   const games=mediaOnly(book)?mediaRows(source,folder(book.xml)):fromFiles(book)?await filesAsGames(source,book):await extract(await readGameXML(source,book.xml),source,await catalogBase(source,book))
   source.requireComplete()
   const current=games.map(row=>[row.path,row.signature])
   await serialize(async()=>{
    const latest=await store(s=>s.get(book.token))
    if(!latest||latest.book.stamp!==stamp)return
    compareList(latest.book,latest.base,current)
    await remember(latest.book,games)
    await save(latest,true)
    for(const page of await self.clients.matchAll({type:'window'}))page.postMessage({type:'results',books:[latest.book]})
   })
  }catch{/* Leave the last successful check intact. */}finally{clearTimeout(timer)}
 }
}
self.addEventListener('periodicsync',e=>{if(e.tag===tag)e.waitUntil(periodicCheck())})
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 const key=e.notification.data?.key
 if(/^[0-9-]+$/.test(key))e.waitUntil(self.clients.openWindow(self.registration.scope+'#bookmark='+key))
})
self.addEventListener('activate',e=>e.waitUntil(serialize(async()=>{
 try{
  for(const record of await all()){
   if(record.book.removed===undefined)continue
   if(record.book.removed){
    const tag='ssc-'+record.book.token
    for(const n of await self.registration.getNotifications({tag}).catch(()=>[]))n.close()
   }
   normalizeCounts(record.book)
   await store(s=>s.put(record,record.book.token))
  }
 }catch{/* Old counts are also normalized by the page on read. */}
 await self.clients.claim()
})))
