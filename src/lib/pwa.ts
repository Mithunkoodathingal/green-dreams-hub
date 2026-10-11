export async function registerOffline() {
 if (!('serviceWorker' in navigator)) return;
 const hostname=window.location.hostname;
 const refused=!import.meta.env.PROD || window.self!==window.top || /^(id-preview--|preview--)/.test(hostname) || ['lovableproject.com','lovableproject-dev.com','beta.lovable.dev'].some(d=>hostname===d||hostname.endsWith(`.${d}`)) || new URLSearchParams(window.location.search).get('sw')==='off';
 if(refused){const registrations=await navigator.serviceWorker.getRegistrations();await Promise.all(registrations.filter(r=>[r.active,r.waiting,r.installing].some(w=>w&&new URL(w.scriptURL).pathname==='/sw.js')).map(r=>r.unregister()));return;}
 const {registerSW}=await import('virtual:pwa-register');registerSW({immediate:true});
}