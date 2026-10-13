import {createContext,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {loadStore,type StoreData} from '@/lib/demo-store';
import type {StaffSession} from '@/lib/api';
import {scopeData} from '@/lib/access';
/** data = records scoped to the signed-in role; raw = full workspace, used only for permitted administrative writes. */
const Context=createContext<{data:StoreData|null;raw:StoreData|null;blocked?:string|undefined;session:StaffSession;refresh:()=>Promise<void>}|null>(null);
export function OpsProvider({session,children}:{session:StaffSession;children:ReactNode}){const[raw,setRaw]=useState<StoreData|null>(null);const[error,setError]=useState('');async function refresh(){try{setRaw(await loadStore());}catch(e){setError(e instanceof Error?e.message:'Could not load records.');}}useEffect(()=>{refresh();},[]);const scoped=useMemo(()=>raw?scopeData(raw,session):null,[raw,session]);return <Context.Provider value={{data:scoped?.data??null,raw,blocked:scoped?.blocked,session,refresh}}>{error?<div className="ops-content"><p role="alert" className="notice">{error}</p></div>:children}</Context.Provider>}
export function useOps(){const c=useContext(Context);if(!c)throw new Error('Operations context unavailable');return c;}
