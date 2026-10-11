import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {loadStore,type StoreData} from '@/lib/demo-store';
import type {StaffSession} from '@/lib/api';
const Context=createContext<{data:StoreData|null;session:StaffSession;refresh:()=>Promise<void>}|null>(null);
export function OpsProvider({session,children}:{session:StaffSession;children:ReactNode}){const[data,setData]=useState<StoreData|null>(null);const[error,setError]=useState('');async function refresh(){try{setData(await loadStore());}catch(e){setError(e instanceof Error?e.message:'Could not load records.');}}useEffect(()=>{refresh();},[]);return <Context.Provider value={{data,session,refresh}}>{error?<div className="ops-content"><p role="alert" className="notice">{error}</p></div>:children}</Context.Provider>}
export function useOps(){const c=useContext(Context);if(!c)throw new Error('Operations context unavailable');return c;}
