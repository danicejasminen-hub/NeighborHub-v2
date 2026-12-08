// Guidelines, Reports, Settings (admin tools live in admin.js)
/* ---------- Guidelines ---------- */
function Guidelines(){
  const {t,go}=useC();
  return html`<div><${Head} title=${t('rulesTitle')}><button class=${B1} onClick=${()=>go('reports')}><${Ico} n="flag" />${t('reports')}</button><//>
    <div class="space-y-3">${[1,2,3,4,5,6].map(n=>html`<div key=${n} class=${CARD+' flex gap-3'}><span class="w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0">${n}</span><p>${t('r'+n)}</p></div>`)}</div></div>`;
}

/* ---------- Reports ---------- */
const RS={open:'bg-red-100',review:'bg-amber-100',resolved:'bg-purple-100'};
function Reports(){
  const {t,fd,reps,act}=useC();
  const [ed,setEd]=useState(null);
  const fields=[{k:'type',o:['noise','pricing','property','safety','other']},{k:'description',type:'textarea',req:1},{k:'involved',req:1},{k:'date',type:'date',req:1}];
  const save=async v=>{if(await act('/reports',v,'saved'))setEd(null)};
  return html`<div><${Head} title=${t('reports')}><button class=${B1} onClick=${()=>setEd({date:off(0)})}>+ ${t('add')}</button><//>
    <div class="space-y-3">${reps.length?reps.map(r=>html`<div key=${r.id} class=${CARD}>
      <div class="flex flex-wrap items-center gap-2"><b>${t(r.type)}</b><span class="text-xs text-gray-500">${fd(r.date)}</span><span class=${`ml-auto text-xs px-2 py-0.5 rounded-full ${RS[r.status]}`}>${t(r.status)}</span></div>
      <p class="text-sm mt-1">${r.description}</p><p class="text-xs text-gray-500">${t('involved')}: ${r.involved}</p></div>`):html`<${Empty} />`}</div>
    ${ed&&html`<${Modal} title=${t('reports')} onClose=${()=>setEd(null)}><${Form} init=${ed} fields=${fields} onCancel=${()=>setEd(null)} onSubmit=${save} /><//>`}</div>`;
}

/* ---------- Settings + privacy ---------- */
function Settings(){
  const {t,me,lang,setLang,con,act}=useC();
  const [n,setN]=useState(0);
  const blocked=con.filter(c=>c.blocked);
  const done=async(path,v)=>{if(await act(path,v,'saved'))setN(n+1)};
  return html`<div><${Head} title=${t('settings')} />
    <div class="space-y-4 max-w-md">
      <div class=${CARD+' space-y-3'}><p class="break-words"><b>${me.name}</b> · ${me.email} · ${t(me.role)}</p>
        <div><label class="block text-sm font-medium mb-1">${t('language')}</label><select class=${INP} value=${lang} onChange=${e=>setLang(e.target.value)}><option value="en">English</option><option value="ceb">Bisaya</option><option value="tl">Tagalog</option></select></div></div>
      <div class=${CARD}><h2 class="font-semibold mb-2">${t('changePass')}</h2>
        <${Form} key=${'p'+n} init=${{}} onSubmit=${v=>done('/password',v)} fields=${[{k:'password',type:'password',req:1,l:'currentPass'},{k:'newPassword',type:'password',req:1,ac:'new-password'}]} /></div>
      ${me.hasPin&&html`<div class=${CARD}><h2 class="font-semibold mb-2">${t('changePin')}</h2>
        <${Form} key=${'n'+n} init=${{}} onSubmit=${v=>done('/pin/reset',v)} fields=${[{k:'password',type:'password',req:1,l:'currentPass'},{k:'pin',type:'password',req:1,l:'newPin',ac:'off'}]} /></div>`}
      <div class=${CARD}><h2 class="font-semibold mb-2">${t('blockedList')}</h2>
        ${blocked.length?blocked.map(c=>html`<div key=${c.id} class="flex items-center justify-between gap-2 py-1"><span class="break-all">${c.name} · ${c.email}</span><button class=${B2} onClick=${()=>act('/block',{email:c.email,block:false},'saved')}>${t('unblock')}</button></div>`):html`<p class="text-sm text-gray-500">${t('empty')}</p>`}</div></div></div>`;
}
