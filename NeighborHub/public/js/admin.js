// Admin side (open at /admin). The server checks the admin session on every request.
const Ctx=createContext();const useC=()=>useContext(Ctx);
const t=k=>TR.en[k]||k;

function AdminLogin({onDone}){
  const [err,setErr]=useState('');
  const submit=async v=>{setErr('');try{await api('/admin/login',v);await onDone()}catch(e){setErr(t(e.code))}};
  return html`<div class=${CARD+' max-w-sm mx-auto mt-10'}><h1 class="text-2xl font-bold mb-3">Admin sign in</h1>
    ${err&&html`<p class="bg-red-50 text-red-700 text-sm p-2 rounded mb-3">${err}</p>`}
    <${Form} init=${{}} onSubmit=${submit} submitKey="login" fields=${[{k:'email',type:'email',req:1},{k:'password',type:'password',req:1}]} /></div>`;
}

const TABS=['Overview','Users','Reports','Announcements','Schedule'];
function Admin(){
  const [d,setD]=useState(null);const [ready,setReady]=useState(false);
  const [tab,setTab]=useState('Overview');const [ed,setEd]=useState(null);const [err,setErr]=useState('');
  const load=async()=>{try{setD(await api('/admin/data'))}catch(e){if(e.status===401)setD(null)}setReady(true)};
  useEffect(()=>{load();const i=setInterval(load,5000);return()=>clearInterval(i)},[]);
  const act=async(path,body)=>{setErr('');try{await api(path,body);await load();return true}catch(e){setErr(t(e.code));await load();return false}};
  const sure=(m,path,body)=>{if(confirm(m))act(path,body)};
  if(!ready)return html`<p class="text-white text-center p-10">Loading…</p>`;
  if(!d)return html`<${AdminLogin} onDone=${load} />`;
  const row=(key,main,sub,actions)=>html`<div key=${key} class=${CARD+' flex flex-wrap items-center gap-3'}><div class="flex-1 min-w-[200px] break-words"><div class="font-semibold">${main}</div><div class="text-sm text-gray-600">${sub}</div></div>${actions}</div>`;
  const del=(path,id)=>html`<button class=${B2+' text-red-600'} onClick=${()=>sure('Delete this item?',path,{id})}>Delete</button>`;
  const views={
    Overview:()=>html`<div class="grid grid-cols-2 md:grid-cols-4 gap-3">${[['Users',d.users.length],['Open reports',d.reps.filter(r=>r.status!=='resolved').length],['Announcements',d.ann.length],['Messages sent',d.messageCount]].map(([l,n])=>html`<div key=${l} class=${CARD}><div class="text-4xl font-bold text-purple-700">${n}</div><div class="text-sm text-gray-600">${l}</div></div>`)}</div>
      <p class="text-purple-100 text-sm mt-3">Private messages are not shown to the admin.</p>`,
    Users:()=>d.users.map(u=>row(u.id,u.name,`${u.email} · ${t(u.role)}${u.disabled?' · SUSPENDED':''}`,
      html`<button class=${B2} onClick=${()=>sure(`${u.disabled?'Restore':'Suspend'} ${u.name}?`,'/admin/users/disable',{id:u.id,disabled:!u.disabled})}>${u.disabled?'Restore':'Suspend'}</button>`)),
    Reports:()=>d.reps.map(r=>row(r.id,`${t(r.type)} · ${r.involved}`,`${r.date} · by ${r.by} · ${r.description}`,
      html`<select class="border rounded px-2 py-2 text-sm" value=${r.status} onChange=${e=>act('/admin/reports/status',{id:r.id,status:e.target.value})}>${['open','review','resolved'].map(s=>html`<option key=${s} value=${s}>${t(s)}</option>`)}</select>${del('/admin/reports/delete',r.id)}`)),
    Announcements:()=>[html`<button key="add" class=${B1} onClick=${()=>setEd({date:off(0)})}>+ Add</button>`,...d.ann.map(a=>row(a.id,`${a.pinned?'[Pinned] ':''}${a.title}`,`${a.date} · ${a.author} · ${a.message}`,
      html`<button class=${B2} onClick=${()=>act('/admin/ann',{...a,pinned:!a.pinned})}>${a.pinned?'Unpin':'Pin'}</button><button class=${B2} onClick=${()=>setEd(a)}>Edit</button>${del('/admin/ann/delete',a.id)}`))],
    Schedule:()=>d.sch.map(s=>row(s.id,s.title,`${s.date} ${s.time} · ${t(s.category)}`,del('/admin/sch/delete',s.id)))
  };
  const items=views[tab]();
  return html`<div class="max-w-5xl mx-auto p-4">
    <div class="flex flex-wrap items-center justify-between gap-2 text-white mb-4"><h1 class="text-2xl font-bold">NeighborHub Admin</h1>
      <button class=${B2+' bg-white text-gray-800'} onClick=${async()=>{await api('/admin/logout',{}).catch(()=>{});load()}}>Logout</button></div>
    <nav class="flex gap-2 overflow-x-auto mb-4">${TABS.map(x=>html`<button key=${x} onClick=${()=>setTab(x)} class=${`px-4 py-2 rounded-lg ${tab===x?'bg-purple-600 text-white':'bg-white text-gray-800'}`}>${x}</button>`)}</nav>
    ${err&&html`<p class="bg-red-50 text-red-700 text-sm p-2 rounded mb-3">${err}</p>`}
    <div class="space-y-3">${Array.isArray(items)&&!items.length?html`<${Empty} />`:items}</div>
    ${ed&&html`<${Modal} title="Announcement" onClose=${()=>setEd(null)}><${Form} init=${ed} onCancel=${()=>setEd(null)} onSubmit=${async v=>{if(await act('/admin/ann',v))setEd(null)}}
      fields=${[{k:'title',req:1},{k:'message',type:'textarea',req:1},{k:'category',o:['general','safety','businessCat','event','dispute']},{k:'date',type:'date',req:1}]} /><//>`}</div>`;
}
function Root(){return html`<${Ctx.Provider} value=${{t}}><${Admin} /><//>`}
ReactDOM.createRoot(document.getElementById('root')).render(html`<${Root} />`);
