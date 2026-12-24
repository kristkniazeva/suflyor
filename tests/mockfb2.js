window.FB = (()=>{ const cols={items:new Map(),tasks:new Map(),pubstatus:new Map()}; let L=[]; let authCb=null; let n=0;
 const emit=()=>{ L.forEach(({c,cb})=>{ const arr=[...cols[c].entries()].sort((a,b)=>(a[1].order??0)-(b[1].order??0)).map(([id,d])=>({id,data:()=>({...d})})); cb({docs:arr,metadata:{fromCache:false}}); }); };
 const ref=(db,c,id)=> (typeof db==='object'&&db.c) ? {c:db.c,id:'auto'+(++n)} : {c,id};
 return { initializeApp:()=>({}), initializeAuth:()=>({}), indexedDBLocalPersistence:1, browserLocalPersistence:2,
  onAuthStateChanged:(a,cb)=>{authCb=cb; setTimeout(()=>cb(null),0);},
  signInWithEmailAndPassword:async(a,e,p)=>{ setTimeout(()=>authCb({email:e}),0); },
  signOut:async()=>authCb(null), initializeFirestore:()=>({}), persistentLocalCache:()=>0, persistentSingleTabManager:()=>0,
  collection:(db,c)=>({c}), query:(c)=>c, orderBy:()=>0, doc:ref, serverTimestamp:()=>Date.now(),
  onSnapshot:(q,o,cb,err)=>{ if(typeof o==='function'){cb=o;} const e={c:q.c,cb}; L.push(e); setTimeout(emit,0); return ()=>{L=L.filter(f=>f!==e)}; },
  updateDoc:async(r,f)=>{ Object.assign(cols[r.c].get(r.id),f); emit(); },
  setDoc:async(r,d)=>{ cols[r.c].set(r.id,{...d}); emit(); },
  deleteDoc:async(r)=>{ cols[r.c].delete(r.id); emit(); },
  writeBatch:()=>{ const ops=[]; return { set:(r,d,o)=>ops.push(()=>cols[r.c].set(r.id,{...(o&&o.merge?cols[r.c].get(r.id)||{}:{}),...d})), update:(r,f)=>ops.push(()=>Object.assign(cols[r.c].get(r.id),f)), delete:(r)=>ops.push(()=>cols[r.c].delete(r.id)), commit:async()=>{ops.forEach(f=>f()); emit();} }; },
  _cols:cols };
})();
