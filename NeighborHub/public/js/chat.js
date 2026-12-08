// Private messenger, protected by a 6-digit PIN
/* ---------- PIN lock screen ---------- */
function PinGate(){
  const {t,me,refresh}=useC();
  const [mode,setMode]=useState(me.hasPin?'unlock':'set');
  const [pin,setPin]=useState('');const [pin2,setPin2]=useState('');const [pw,setPw]=useState('');
  const [err,setErr]=useState('');const [busy,setBusy]=useState(false);
  const digits=set=>e=>set(e.target.value.replace(/\D/g,'').slice(0,6));
  const submit=async e=>{e.preventDefault();if(busy)return;setErr('');
    if(pin.length!==6)return setErr(t('pinDigits'));
    if(mode!=='unlock'&&pin!==pin2)return setErr(t('pinMismatch'));
    setBusy(true);
    try{await api('/pin/'+mode,{pin,password:pw});await refresh()}
    catch(x){setErr(t(x.code));setPin('');setPin2('')}
    setBusy(false)};
  const box=(label,val,set)=>html`<div><label class="block text-sm font-medium mb-1">${label}</label>
    <${PasswordInput} value=${val} onChange=${digits(set)} inputMode="numeric" autoComplete="off" aria-label=${label} /></div>`;
  return html`<div class=${CARD+' max-w-sm mx-auto'}>
    <div class="text-center"><${Ico} n="lock" cls="w-10 h-10 mx-auto mb-2 text-purple-600" />
      <h2 class="font-bold text-lg">${mode==='unlock'?t('pinEnter'):t('pinTitle')}</h2><p class="text-sm text-gray-600 mb-3">${t('pinText')}</p></div>
    ${err&&html`<p class="bg-red-50 text-red-700 text-sm p-2 rounded mb-3">${err}</p>`}
    <form onSubmit=${submit} class="space-y-3">
      ${mode==='reset'&&html`<div><label class="block text-sm font-medium mb-1">${t('currentPass')}</label><${PasswordInput} value=${pw} onChange=${e=>setPw(e.target.value)} autoComplete="current-password" /></div>`}
      ${box(mode==='unlock'?'PIN':t('newPin'),pin,setPin)}
      ${mode!=='unlock'&&box(t('pinConfirm'),pin2,setPin2)}
      <button class=${B1+' w-full'} disabled=${busy}>${mode==='unlock'?t('unlock'):t('save')}</button></form>
    ${me.hasPin&&html`<button class="text-purple-700 underline text-sm mt-3" onClick=${()=>{setErr('');setPin('');setPin2('');setMode(mode==='unlock'?'reset':'unlock')}}>${mode==='unlock'?t('forgotPin'):t('back')}</button>`}</div>`;
}

/* ---------- Chat ---------- */
function Chat(){
  const {t,con,messages,withId,chatId,openChat,unlocked,act,refresh}=useC();
  const [txt,setTxt]=useState('');const [busy,setBusy]=useState(false);const end=useRef();
  const c=con.find(x=>x.userId&&x.userId===chatId)||con.find(x=>'c:'+x.id===chatId);
  const list=withId===chatId?messages:[];
  const lastId=list.length?list[list.length-1].id:'';
  // Switch to the real conversation once an unregistered contact signs up
  useEffect(()=>{if(c&&c.userId&&chatId!==c.userId)openChat(c.userId)},[c&&c.userId]);
  // Mark as read only while the conversation is open on screen
  useEffect(()=>{if(unlocked&&c&&c.userId&&c.unread&&list.length&&!document.hidden)act('/messages/read',{from:c.userId})},[unlocked,lastId,c&&c.unread]);
  useEffect(()=>{if(end.current)end.current.scrollIntoView({block:'nearest'})},[lastId]);
  if(!unlocked)return html`<div><${Head} title=${t('chat')} /><${PinGate} /></div>`;
  const send=async e=>{e.preventDefault();const s=txt.trim();if(!s||!c||!c.userId||busy)return;
    setBusy(true);if(await act('/messages',{to:c.userId,text:s}))setTxt('');setBusy(false)};
  const tm=ts=>new Date(ts).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const sorted=[...con].sort((a,b)=>b.lastTs.localeCompare(a.lastTs)||a.name.localeCompare(b.name));
  return html`<div><${Head} title=${t('chat')}><button class=${B2+' bg-white text-gray-800'} onClick=${async()=>{await api('/pin/lock',{}).catch(()=>{});openChat(null);refresh()}}><${Ico} n="lock" />${t('lockNow')}</button><//>
    <div class="grid md:grid-cols-3 gap-3 h-[75vh]">
      <div class=${`${CARD} overflow-y-auto sb p-2 ${c?'hidden md:block':''}`}>${sorted.length?sorted.map(x=>html`<button key=${x.id} onClick=${()=>openChat(x.userId||'c:'+x.id)} class=${`w-full text-left p-2 rounded-lg flex gap-2 items-center ${c&&c.id===x.id?'bg-purple-100':'hover:bg-gray-50'}`}>
          <span class="w-9 h-9 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0">${x.name[0]}</span>
          <span class="flex-1 min-w-0"><span class="block font-medium truncate">${x.name}</span><span class="block text-xs text-gray-500 truncate">${x.last?x.last.text:x.userId?t('noMsg'):t('notOnApp')}</span></span>
          ${x.unread>0&&html`<span class="bg-red-500 text-white text-xs rounded-full px-1.5">${x.unread}</span>`}</button>`):html`<${Empty} />`}</div>
      <div class=${`${CARD} md:col-span-2 flex flex-col p-0 overflow-hidden min-h-0 ${c?'':'hidden md:flex'}`}>${c?html`
        <div class="p-3 border-b flex items-center gap-2"><button class="md:hidden" onClick=${()=>openChat(null)}>← ${t('back')}</button><b>${c.name}</b><span class="text-xs text-gray-500 truncate">${c.email}</span></div>
        <div class="flex-1 overflow-y-auto sb p-3 space-y-2 bg-purple-50/40">${list.length?list.map(m=>html`<div key=${m.id} class=${`flex ${m.mine?'justify-end':''}`}><div class=${`max-w-[80%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap break-words ${m.mine?'bg-purple-600 text-white':'bg-white border'}`}>${m.text}<div class="text-[10px] opacity-70 text-right">${tm(m.ts)}${m.mine?' · '+t(m.read?'seen':'sent'):''}</div></div></div>`):html`<p class="text-center text-gray-500 mt-10">${c.userId?t('noMsg'):t('notOnAppText')}</p>`}<div ref=${end}></div></div>
        ${c.blocked?html`<p class="p-3 border-t text-sm text-gray-500">${t('youBlocked')}</p>`:html`<form onSubmit=${send} class="p-2 border-t flex gap-2"><input class=${INP} placeholder=${t('typeMessage')} maxLength="2000" value=${txt} disabled=${!c.userId} onChange=${e=>setTxt(e.target.value)} /><button class=${B1} disabled=${!c.userId||busy}>${t('send')}</button></form>`}`
        :html`<div class="m-auto text-gray-500 text-center"><${Ico} n="chat" cls="w-10 h-10 mx-auto mb-2" />${t('pickContact')}</div>`}</div></div></div>`;
}
