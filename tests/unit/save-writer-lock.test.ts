import {describe,expect,it} from 'vitest';
import {acquireSaveWriter} from '../../src/core/save-writer-lock';

describe('存档单写入会话锁',()=>{
 it('没有Web Locks时明确返回降级模式',async()=>{const access=await acquireSaveWriter(undefined);expect(access).toMatchObject({writable:true,supported:false});access.release();});
 it('没有可用锁或API拒绝时返回不可写，绝不接管其他标签',async()=>{
  const unavailable={request:async(_name:unknown,_options:unknown,callback:(value:null)=>unknown)=>callback(null)} as unknown as LockManager;
  expect((await acquireSaveWriter(unavailable)).writable).toBe(false);
  const rejected={request:async()=>{throw new Error('denied');}} as unknown as LockManager;expect((await acquireSaveWriter(rejected)).writable).toBe(false);
 });
 it('锁保持到显式释放，避免保存时异步排队',async()=>{
  let held=false;const callbacks:Promise<unknown>[]=[];
  const manager={request:(_name:unknown,_options:unknown,callback:(value:object|null)=>Promise<unknown>)=>{if(held)return callback(null);held=true;const pending=callback({name:'writer'}).finally(()=>{held=false;});callbacks.push(pending);return pending;}} as unknown as LockManager;
  const first=await acquireSaveWriter(manager);expect(first.writable).toBe(true);expect((await acquireSaveWriter(manager)).writable).toBe(false);expect(held).toBe(true);
  first.release();await Promise.all(callbacks);expect(held).toBe(false);const next=await acquireSaveWriter(manager);expect(next.writable).toBe(true);next.release();await Promise.all(callbacks);
 });
});
