// Global state: login, language and live data from the server
/* ---------- Global context ---------- */
const Ctx=createContext();const useC=()=>useContext(Ctx);
const EMPTY={me:null,unlocked:false,contacts:[],messages:[],withId:null,unread:0,ann:[],sch:[],reps:[]};
function Provider({children}){
  const [lang,setLang]=useLocalStorage('nh_lang','en');
  const [data,setData]=useState(EMPTY);const [ready,setReady]=useState(false);
  const [chatId,setChatId]=useState(null);const chatRef=useRef(null);const seq=useRef(0);
  const [page,setPage]=useState(location.hash.slice(1)||'landing');
  const [toastMsg,setToast]=useState('');const [cf,setCf]=useState(null);
  useEffect(()=>{const h=()=>setPage(location.hash.slice(1)||'landing');addEventListener('hashchange',h);return()=>removeEventListener('hashchange',h)},[]);
  const t=k=>(TR[lang]&&TR[lang][k])||TR.en[k]||k;
  const fd=s=>{if(!s)return '';const [y,m,d]=s.split('-').map(Number);return `${MN[lang][m-1]} ${d}, ${y}`};
  const toast=m=>{setToast(m);setTimeout(()=>setToast(''),3000)};
  const ask=(m,fn,label)=>setCf({m,fn,label});
  const go=p=>{location.hash=p;window.scrollTo(0,0)};

  // Get the latest data. Older replies that arrive late are ignored.
  const refresh=async()=>{
    const n=++seq.current,w=chatRef.current;
    try{const v=await api('/sync'+(w?'?with='+encodeURIComponent(w):''));if(n===seq.current)setData(v)}
    catch(e){if(e.status===401&&n===seq.current)setData(EMPTY)}
    setReady(true);
  };
  const openChat=id=>{chatRef.current=id;setChatId(id);setData(d=>({...d,messages:[],withId:null}));refresh()};
  // Auto-refresh every 2.5 seconds so messages arrive on every device
  useEffect(()=>{
    let stop=false,timer;
    const loop=async()=>{await refresh();if(!stop)timer=setTimeout(loop,2500)};
    // Messages start locked each time the page is opened
    api('/pin/lock',{}).catch(()=>{}).then(()=>{if(!stop)loop()});
    return()=>{stop=true;clearTimeout(timer)};
  },[]);

  const act=async(path,body,okKey)=>{
    try{await api(path,body);await refresh();if(okKey)toast(t(okKey));return true}
    catch(e){toast(t(e.code));await refresh();return false}
  };
  const login=async()=>{await refresh();go('dashboard')};
  const logout=async()=>{try{await api('/logout',{})}catch(e){if(e.status!==401){toast(t(e.code));return}}
    seq.current++;chatRef.current=null;setChatId(null);setData(EMPTY);go('landing')};

  const v={lang,setLang,t,fd,...data,con:data.contacts,chatId,openChat,page,go,toast,ask,act,refresh,login,logout,ready};
  return html`<${Ctx.Provider} value=${v}>${children}
    ${toastMsg&&html`<div class="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-4 py-2 rounded-lg shadow-lg z-50 fade">${toastMsg}</div>`}
    ${cf&&data.me&&html`<div class="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"><div class="bg-white rounded-xl p-5 max-w-sm w-full"><p class="mb-4">${cf.m}</p><div class="flex justify-end gap-2"><button class=${B2} onClick=${()=>setCf(null)}>${t('cancel')}</button><button class=${BR} onClick=${()=>{cf.fn();setCf(null)}}>${t(cf.label||'delete')}</button></div></div></div>`}
  <//>`;
}
