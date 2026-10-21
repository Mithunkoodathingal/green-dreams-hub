import {createContext,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {loadStore,type StoreData} from '@/lib/demo-store';
import type {StaffSession} from '@/lib/api';
import {scopeData} from '@/lib/access';
import type {LiveWorkspace} from '@/lib/workspace';
/** data = records scoped to the signed-in role; raw = full workspace, used only for permitted administrative writes. loadError = the workspace service failed; children still render so standalone live modules (geography) remain usable. */
const Context=createContext<{data:StoreData|null;raw:StoreData|null;live:LiveWorkspace|null;blocked?:string|undefined;loadError?:string|undefined;session:StaffSession;refresh:()=>Promise<void>}|null>(null);
export function OpsProvider({session,children}:{session:StaffSession;children:ReactNode}){const[raw,setRaw]=useState<StoreData|null>(null);const[live,setLive]=useState<LiveWorkspace|null>(null);const[error,setError]=useState('');async function refresh(){try{const loaded=await loadStore();if('schemaVersion' in loaded){setLive(loaded);setRaw(null);}else{setRaw(loaded);setLive(null);}setError('');}catch(e){setRaw(null);setLive(null);setError(e instanceof Error?e.message:'Could not load records.');}}useEffect(()=>{refresh();},[]);const scoped=useMemo(()=>raw?scopeData(raw,session):null,[raw,session]);return <Context.Provider value={{data:scoped?.data??null,raw,live,blocked:scoped?.blocked,loadError:error||undefined,session,refresh}}>{children}</Context.Provider>}
export function useOps(){const c=useContext(Context);if(!c)throw new Error('Operations context unavailable');return c;}
