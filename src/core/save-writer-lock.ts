import {SAVE_KEY} from './save-system';
export interface SaveWriterAccess { readonly writable:boolean; readonly supported:boolean; release():void }
/** A session owns the write lock, so autosaves remain synchronous even during navigation. */
export function acquireSaveWriter(locks:LockManager|undefined):Promise<SaveWriterAccess>{
  if(!locks)return Promise.resolve({writable:true,supported:false,release(){}});
  return new Promise(resolve=>{
    void locks.request(SAVE_KEY+':writer',{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock){resolve({writable:false,supported:true,release(){}});return;}
      await new Promise<void>(release=>resolve({writable:true,supported:true,release}));
    }).catch(()=>resolve({writable:false,supported:true,release(){}}));
  });
}
