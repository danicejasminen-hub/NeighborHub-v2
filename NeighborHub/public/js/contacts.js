// Contacts: linked to real accounts by email
/* ---------- Contacts ---------- */
function Contacts(){
  const {t,con,act,ask,go,openChat}=useC();
  const [q,setQ]=useState('');const [ty,setTy]=useState('all');const [ed,setEd]=useState(null);
  const list=con.filter(c=>(ty==='all'||c.type===ty)&&[c.name,c.email,c.businessName,c.category,c.phone,c.address,c.notes].join(' ').toLowerCase().includes(q.toLowerCase()));
  const save=async v=>{if(await act('/contacts',{...v,id:ed.id},'saved'))setEd(null)};
  const del=c=>ask(t('confirmDel'),()=>act('/contacts/delete',{id:c.id},'deleted'));
  const line=(icon,text)=>text&&html`<div class="break-words"><${Ico} n=${icon} cls="inline w-4 h-4 -mt-0.5 mr-1 text-purple-600" />${text}</div>`;
  return html`<div><${Head} title=${t('contacts')}><button class=${B1} onClick=${()=>setEd({})}>+ ${t('add')}</button><//>
    <div class="flex flex-wrap gap-3 mb-4"><input class=${INP+' flex-1 min-w-[150px]'} placeholder=${t('search')} value=${q} onChange=${e=>setQ(e.target.value)} />
      <select class=${INP+' w-auto'} value=${ty} onChange=${e=>setTy(e.target.value)}><option value="all">${t('all')}</option><option value="resident">${t('resident')}</option><option value="vendor">${t('vendor')}</option></select></div>
    <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">${list.length?list.map(c=>html`<div key=${c.id} class=${CARD}>
      <div class="flex items-center gap-2"><span class="w-10 h-10 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0">${c.name[0]}</span>
        <div class="min-w-0"><div class="font-semibold truncate">${c.name}</div><span class=${`text-xs px-2 py-0.5 rounded-full ${c.type==='vendor'?'bg-amber-100':'bg-sky-100'}`}>${t(c.type)}</span>
          <span class=${`text-xs ml-1 ${c.userId?'text-green-700':'text-gray-500'}`}>${c.userId?t('onApp'):t('notOnApp')}</span></div></div>
      <div class="text-sm mt-2 space-y-0.5 text-gray-700">${line('store',c.businessName&&c.businessName+(c.category?` · ${c.category}`:''))}${line('phone',c.phone)}${line('mail',c.email)}${line('mapPin',c.address)}${c.notes&&html`<div class="text-gray-500">${c.notes}</div>`}</div>
      <div class="flex flex-wrap gap-2 mt-3">${c.userId&&html`<button class=${B1} onClick=${()=>{openChat(c.userId);go('chat')}}>${t('chat')}</button>`}
        <button class=${B2} onClick=${()=>setEd(c)}>${t('edit')}</button><button class=${B2+' text-red-600'} onClick=${()=>del(c)}>${t('delete')}</button>
        <button class=${B2} onClick=${()=>c.blocked?act('/block',{email:c.email,block:false},'saved'):ask(`${t('block')} ${c.name}?`,()=>act('/block',{email:c.email,block:true},'saved'),'block')}>${c.blocked?t('unblock'):t('block')}</button></div></div>`):html`<${Empty} />`}</div>
    ${ed&&html`<${Modal} title=${t('contacts')} onClose=${()=>setEd(null)}><p class="text-xs text-gray-500 mb-2">${t('emailHint')}</p><${Form} init=${ed} onCancel=${()=>setEd(null)} onSubmit=${save}
      fields=${[{k:'name',req:1},{k:'email',type:'email',req:1},{k:'type',o:['resident','vendor']},{k:'businessName'},{k:'category'},{k:'phone'},{k:'address'},{k:'notes',type:'textarea'}]} /><//>`}</div>`;
}
