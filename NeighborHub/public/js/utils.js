// React setup, useLocalStorage hook and small helpers
const {useState,useEffect,useContext,createContext,useRef}=React;
const html=htm.bind(React.createElement);

/* ---------- Persistent storage hook ---------- */
function useLocalStorage(key,init){
  const [v,setV]=useState(()=>{try{const s=localStorage.getItem(key);return s?JSON.parse(s):init}catch(e){return init}});
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(v))}catch(e){}},[key,v]);
  return [v,setV];
}

/* ---------- Helpers ---------- */
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const off=n=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d)};
const uid=()=>Math.random().toString(36).slice(2,9);

/* ---------- Server calls ---------- */
async function api(path,body){
  let r;
  try{r=await fetch('/api'+path,body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}
  catch(e){throw {code:'offline'}}
  const v=await r.json().catch(()=>({}));
  if(!r.ok)throw {code:v.error||'server',status:r.status};
  return v;
}

