// Minimal in-memory IndexedDB fake for Player Cache / outbox tests.
// Supports open+upgrade, object stores, indexes, get/put/add/delete/
// getAll/getAllKeys with transaction completion callbacks.
export function createFakeIndexedDb(seed={}){
 const databases=new Map();
 for(const [name,db] of Object.entries(seed))databases.set(name,db);
 const makeRequest=(produce)=>{
  const request={result:undefined,error:null,onsuccess:null,onerror:null};
  queueMicrotask(()=>{
   try{request.result=produce();request.onsuccess?.();}
   catch(error){request.error=error;request.onerror?.();}
  });
  return request;
 };
 const storeApi=(db,storeName,tx)=>{
  const store=db.stores.get(storeName);
  const track=request=>{tx.pending.push(request);return request;};
  const keyOf=row=>row[store.keyPath];
  return {
   get indexNames(){return {contains:n=>store.indexes.has(n)};},
   createIndex(name,keyPath){store.indexes.set(name,keyPath);},
   get(key){return track(makeRequest(()=>structuredClone(store.rows.get(key))));},
   put(row){return track(makeRequest(()=>{store.rows.set(keyOf(row),structuredClone(row));return keyOf(row);}));},
   add(row){return track(makeRequest(()=>{
    if(store.rows.has(keyOf(row)))throw new Error('ConstraintError');
    store.rows.set(keyOf(row),structuredClone(row));return keyOf(row);}));},
   delete(key){return track(makeRequest(()=>{store.rows.delete(key);}));},
   getAll(){return track(makeRequest(()=>[...store.rows.values()].map(r=>structuredClone(r))));},
   getAllKeys(){return track(makeRequest(()=>[...store.rows.keys()]));},
   index(name){
    const keyPath=store.indexes.get(name);
    const valueOf=row=>Array.isArray(keyPath)?keyPath.map(k=>row[k]):row[keyPath];
    return {getAll(value){return track(makeRequest(()=>
     [...store.rows.values()].filter(row=>
      JSON.stringify(valueOf(row))===JSON.stringify(value))
      .map(r=>structuredClone(r))));}};
   },
  };
 };
 const dbApi=db=>({
  get objectStoreNames(){return {contains:n=>db.stores.has(n)};},
  createObjectStore(name,{keyPath}={}){
   if(!db.stores.has(name))db.stores.set(name,{keyPath,indexes:new Map(),rows:new Map()});
   return storeApi(db,name,{pending:[]});
  },
  transaction(storeName){
   const tx={pending:[],oncomplete:null,onerror:null,onabort:null,
    objectStore:n=>storeApi(db,n,tx),abort(){}};
   // Complete after queued request microtasks settle.
   queueMicrotask(()=>queueMicrotask(()=>tx.oncomplete?.()));
   return tx;
  },
  close(){},
 });
 return {
  databases,
  open(name,version=1){
   const request={result:undefined,error:null,onsuccess:null,onerror:null,
    onupgradeneeded:null,onblocked:null,transaction:null};
   queueMicrotask(()=>{
    let db=databases.get(name);
    if(!db){db={version:0,stores:new Map()};databases.set(name,db);}
    request.result=dbApi(db);
    if(version>db.version){
     const tx={pending:[],objectStore:n=>storeApi(db,n,tx),abort(){}};
     request.transaction=tx;
     try{request.onupgradeneeded?.();}
     catch(error){request.error=error;request.onerror?.();return;}
     db.version=version;
    }
    request.onsuccess?.();
   });
   return request;
  },
 };
}
export function seedDatabase(rowsByStore,version=1){
 const stores=new Map();
 for(const [name,{keyPath='key',indexes={},rows=[]}] of Object.entries(rowsByStore)){
  stores.set(name,{keyPath,indexes:new Map(Object.entries(indexes)),
   rows:new Map(rows.map(r=>[r[keyPath],structuredClone(r)]))});
 }
 return {version,stores};
}
