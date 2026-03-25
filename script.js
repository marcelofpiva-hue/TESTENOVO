// ════════════════════════════════════════════════════════════
// SIDEBAR TOGGLE
// ════════════════════════════════════════════════════════════
let sidebarCollapsed = false;
function toggleReqField(){
  const cb=document.getElementById('f-sem-req');
  const inp=document.getElementById('f-req');
  if(!cb||!inp)return;
  inp.disabled=cb.checked;
  if(cb.checked) inp.value='';
}
function toggleReclamacao(){
  const tipo=document.getElementById('f-tipo')?.value;
  const grp=document.getElementById('f-rec-group');
  if(grp) grp.style.display=(tipo==='reclamacao')?'block':'none';
  if(tipo!=='reclamacao'){const r=document.getElementById('f-reclamacao');if(r) r.value='';}
  const semCb=document.getElementById('f-sem-req');
  const reqIn=document.getElementById('f-req');
  if(tipo==='reclamacao'){ if(semCb)semCb.checked=true; if(reqIn){reqIn.disabled=true;reqIn.value='';} }
  else { if(semCb)semCb.checked=false; if(reqIn)reqIn.disabled=false; }
}
function toggleSidebar(){
  sidebarCollapsed = !sidebarCollapsed;
  const sb = document.getElementById('sidebar');
  const ma = document.getElementById('main-area');
  const syncb = document.getElementById('sync-bar');
  const btn = document.getElementById('sidebar-btn');
  if(sidebarCollapsed){
    sb.classList.add('collapsed');
    document.documentElement.style.setProperty('--sw','52px');
    btn.textContent='▶'; btn.title='Maximizar menu';
  } else {
    sb.classList.remove('collapsed');
    document.documentElement.style.setProperty('--sw','228px');
    btn.textContent='◀'; btn.title='Minimizar menu';
  }
}

// ════════════════════════════════════════════════════════════
// STORAGE
// ════════════════════════════════════════════════════════════
const STORE_KEY = 'rivulis_fup_v1';
let saveTimer = null;
let lastSaved = null;

const SAMPLE_DATA = {
  projetos:[
    {nome:'Expansão Linha de Produção'},
    {nome:'Modernização Caldeiras'},
    {nome:'Reforma Almoxarifado'},
  ],
  fornecedores:[
    {cnpj:'12.345.678/0001-90',nome:'Metalúrgica Sudeste Ltda.',cont:'Rodrigo Alves',email:'rodrigo@metalsud.com.br',cat:'Materiais'},
    {cnpj:'98.765.432/0001-10',nome:'TechEquip Brasil S.A.',cont:'Patricia Nunes',email:'patricia@techequip.com.br',cat:'Equipamentos'},
    {cnpj:'55.444.333/0001-22',nome:'LogiSul Transportes',cont:'Marcos Freitas',email:'marcos@logisul.com.br',cat:'Logística'},
  ],
  pedidos:[
    {
      po:'PO-2025-001',planta:'QP01',projs:['Expansão Linha de Produção'],forn:'Metalúrgica Sudeste Ltda.',
      itens:[{id:'1',cod:'CH-001',desc:'Chapa aço carbono 6mm 2m×1m',qtd:20,st:'atrasado'},{id:'2',cod:'PF-001',desc:'Perfil U 50×30mm 6m',qtd:40,st:'atrasado'}],
      dtped:'2025-02-10',dtent:'2025-03-15',status:'atrasado',valor:42000,obs:'Verificar urgência',
      fuUlt:'2025-03-10',fuProx:'2025-03-22',fuLog:[
        {tipo:'ligacao',data:'2025-03-10',prox:'2025-03-22',resp:'Ana Costa',desc:'Fornecedor confirmou atraso na produção. Novo prazo: 22/03.',ts:'2025-03-10T14:30:00Z'},
      ],attachOC:'',attachNF:''
    },
    {
      po:'PO-2025-002',planta:'QP02',projs:['Modernização Caldeiras'],forn:'TechEquip Brasil S.A.',
      itens:[{id:'1',cod:'VL-001',desc:'Válvula de segurança 2pol ANSI 150',qtd:3,st:'faturado'}],
      dtped:'2025-02-20',dtent:'2025-04-05',status:'faturado',valor:17400,obs:'NF emitida',
      fuUlt:'2025-03-15',fuProx:'2025-03-28',fuLog:[],attachOC:'',attachNF:''
    },
    {
      po:'PO-2025-003',planta:'QP01',projs:['Expansão Linha de Produção','Reforma Almoxarifado'],forn:'LogiSul Transportes',
      itens:[{id:'1',cod:'LOG-001',desc:'Frete carga pesada MG-SP',qtd:1,st:'prazo'}],
      dtped:'2025-03-01',dtent:'2025-03-25',status:'prazo',valor:7600,obs:'',
      fuUlt:'',fuProx:'2025-03-20',fuLog:[],attachOC:'',attachNF:''
    },
  ]
};

function loadData(){
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(raw){
      const d = JSON.parse(raw);
      projetos     = d.projetos     || [];
      fornecedores = d.fornecedores || [];
      pedidos      = d.pedidos      || [];
      lastSaved    = d._savedAt     || null;
      if(d._attSplit){
        try{
          const ar=localStorage.getItem(STORE_KEY+'_att');
          if(ar){ const am=JSON.parse(ar); pedidos.forEach(p=>{ if(am[p.po]){p.attachOCName=am[p.po].ocN||'';p.attachOCData=am[p.po].ocD||null;p.attachNFName=am[p.po].nfN||'';p.attachNFData=am[p.po].nfD||null;} }); }
        }catch(e2){}
      }
      setSyncStatus('ok', lastSaved ? 'Carregado · ' + fmtSaveTime(lastSaved) : 'Carregado');
    } else {
      loadSampleData(false);
    }
  } catch(e){ projetos=[]; fornecedores=[]; pedidos=[]; setSyncStatus('error','Erro ao carregar'); }
  updateRecCount();
}

function _buildPayload(now){
  return {projetos,fornecedores,pedidos,_savedAt:now,_version:'2.0'};
}
function _buildPayloadLite(now){
  const pedidosLite=pedidos.map(p=>{const q={...p};delete q.attachOCData;delete q.attachNFData;return q;});
  return {projetos,fornecedores,pedidos:pedidosLite,_savedAt:now,_version:'2.0',_attSplit:true};
}
function _saveAttachments(){
  const m={};
  pedidos.forEach(p=>{ if(p.attachOCData||p.attachNFData) m[p.po]={ocN:p.attachOCName||'',ocD:p.attachOCData||null,nfN:p.attachNFName||'',nfD:p.attachNFData||null}; });
  try{ localStorage.setItem(STORE_KEY+'_att',JSON.stringify(m)); }catch(e){}
}
function _doSave(){
  const now=new Date().toISOString();
  try{
    localStorage.setItem(STORE_KEY,JSON.stringify(_buildPayload(now)));
    lastSaved=now; setSyncStatus('ok','Salvo · '+fmtSaveTime(now)); updateRecCount();
  }catch(quotaErr){
    try{
      localStorage.setItem(STORE_KEY,JSON.stringify(_buildPayloadLite(now)));
      _saveAttachments();
      lastSaved=now; setSyncStatus('ok','Salvo · '+fmtSaveTime(now)+' (anexos separados)'); updateRecCount();
    }catch(e2){ setSyncStatus('error','Armazenamento cheio. Exporte um backup e limpe os dados.'); showToast('⚠ Armazenamento cheio! Exporte um backup.','danger'); }
  }
}
function saveData(){
  setSyncStatus('saving','Salvando...'); clearTimeout(saveTimer);
  saveTimer=setTimeout(_doSave,800);
}
function forceSave(){
  clearTimeout(saveTimer); _doSave(); showToast('✓ Dados salvos!','success');
}

function fmtSaveTime(iso){ try{ const d=new Date(iso); return d.toLocaleDateString('pt-BR')+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}); }catch{ return iso; } }
function setSyncStatus(state,msg){ const dot=document.getElementById('sync-dot'); const lbl=document.getElementById('sync-label'); if(!dot||!lbl)return; dot.className='sync-dot'+(state==='saving'?' saving':state==='error'?' error':''); lbl.textContent=msg; }
function updateRecCount(){ const el=document.getElementById('rec-count'); if(el)el.textContent=`${pedidos.length} POs · ${projetos.length} proj · ${fornecedores.length} forn`; }

function exportJSON(){
  const now=new Date(); const stamp=now.toISOString().slice(0,10);
  const data=JSON.stringify({projetos,fornecedores,pedidos,_savedAt:now.toISOString(),_version:'2.0'},null,2);
  const blob=new Blob([data],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=`rivulis_fup_${stamp}.json`; a.click(); URL.revokeObjectURL(url);
  showToast('⬇ Backup exportado','success');
}

let pendingImport=null;
function izDragOver(e){ e.preventDefault(); document.getElementById('import-zone').classList.add('over'); }
function izDragLeave(){ document.getElementById('import-zone').classList.remove('over'); }
function izDrop(e){ e.preventDefault(); document.getElementById('import-zone').classList.remove('over'); const f=e.dataTransfer.files[0]; if(f)readImportFile(f); }
function izFileSelected(e){ const f=e.target.files[0]; if(f)readImportFile(f); }
function readImportFile(file){ const r=new FileReader(); r.onload=ev=>parseImportText(ev.target.result); r.readAsText(file,'utf-8'); }
function parseImportText(text){
  document.getElementById('import-err').style.display='none';
  try{
    const d=JSON.parse(text);
    if(!d.pedidos&&!d.projetos&&!d.fornecedores)throw new Error('JSON não reconhecido');
    pendingImport=d;
    document.getElementById('import-preview').textContent=`Pedidos: ${(d.pedidos||[]).length}\nProjetos: ${(d.projetos||[]).length}\nFornecedores: ${(d.fornecedores||[]).length}\nSalvo: ${d._savedAt||'—'}\n\n${text.slice(0,300)}...`;
    document.getElementById('import-preview-wrap').style.display='block';
  }catch(e){ const el=document.getElementById('import-err'); el.textContent='⚠ '+e.message; el.style.display='block'; }
}
function confirmImport(){
  if(!pendingImport)return;
  if(!confirm(`Substituir TODOS os dados?\n\nPedidos: ${(pendingImport.pedidos||[]).length}, Projetos: ${(pendingImport.projetos||[]).length}, Fornecedores: ${(pendingImport.fornecedores||[]).length}`))return;
  projetos=pendingImport.projetos||[]; fornecedores=pendingImport.fornecedores||[]; pedidos=pendingImport.pedidos||[];
  saveData(); clearImportPreview(); closeModal('modal-dados'); renderTable(); showToast('✓ Importação concluída!','success');
}
function importFromPaste(){ const text=document.getElementById('paste-json-area').value.trim(); if(text)parseImportText(text); }
function clearImportPreview(){ pendingImport=null; document.getElementById('import-preview-wrap').style.display='none'; document.getElementById('import-err').style.display='none'; }
function clearAll(){ if(!confirm('Apagar TODOS os dados?'))return; projetos=[]; fornecedores=[]; pedidos=[]; saveData(); renderTable(); closeModal('modal-dados'); showToast('Dados apagados','warn'); }
function loadSampleData(notify=true){ projetos=JSON.parse(JSON.stringify(SAMPLE_DATA.projetos)); fornecedores=JSON.parse(JSON.stringify(SAMPLE_DATA.fornecedores)); pedidos=JSON.parse(JSON.stringify(SAMPLE_DATA.pedidos)); saveData(); if(notify){renderTable();closeModal('modal-dados');showToast('Dados de exemplo carregados','success');} }
function openDataModal(){
  try{ const raw=localStorage.getItem(STORE_KEY)||''; const bytes=new Blob([raw]).size; const kb=(bytes/1024).toFixed(1); const pct=Math.min((bytes/(5*1024*1024))*100,100).toFixed(1); document.getElementById('storage-size-label').textContent=`${kb} KB (${pct}%)`; document.getElementById('storage-fill').style.width=pct+'%'; }catch{}
  document.getElementById('data-summary').innerHTML=[{l:'Pedidos (POs)',v:pedidos.length,c:'var(--accent)'},{l:'Projetos',v:projetos.length,c:'var(--accent2)'},{l:'Fornecedores',v:fornecedores.length,c:'var(--accent3)'}].map(c=>`<div style="background:var(--surface2);border:1px solid var(--border);border-radius:var(--r);padding:12px;text-align:center;"><div style="font-size:22px;font-weight:800;color:${c.c}">${c.v}</div><div style="font-size:10px;color:var(--text3);font-family:'Courier New',monospace;margin-top:3px;">${c.l}</div></div>`).join('');
  document.getElementById('modal-dados').classList.add('open');
}

// ════════════════════════════════════════════════════════════
// DATA
// ════════════════════════════════════════════════════════════
let projetos=[], fornecedores=[], pedidos=[];
let currentFilter='todos', editIndex=-1, editProjIdx=-1, editFornIdx=-1;

const today=new Date(); today.setHours(0,0,0,0);
function diffDays(d){ if(!d)return null; const dt=new Date(d); dt.setHours(0,0,0,0); return Math.round((dt-today)/864e5); }
function fmtDate(s){ if(!s)return'—'; const[y,m,d]=s.split('-'); return`${d}/${m}/${y}`; }
function fmtMoney(v){ if(!v&&v!==0)return'—'; return'R$ '+Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2}); }
function escHtml(s){ return(s||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

const ST={
  atrasado:{l:'Atrasado',cls:'atrasado'},
  faturado:{l:'Faturado',cls:'faturado'},
  fatparcial:{l:'Faturado Parcial',cls:'fatparcial'},
  parcial:{l:'Entregue Parcial',cls:'parcial'},
  prazo:{l:'Dentro do Prazo',cls:'prazo'},
  entregue:{l:'Entregue Total',cls:'entregue'},
  cancelado:{l:'Cancelado',cls:'cancelado'},
};
const ILST={
  atrasado:{l:'Atrasado'},faturado:{l:'Faturado'},parcial:{l:'Parcial'},
  prazo:{l:'No Prazo'},faturado:{l:'Faturado'},fatparcial:{l:'Fat.Parcial'},parcial:{l:'Parcial'},entregue:{l:'Entregue'},cancelado:{l:'Cancelado'},
};
function stLabel(s){ return ST[s]?.l||s; }
function stHtml(s){ const d=ST[s]||{l:s,cls:''}; return`<span class="status ${d.cls}"><span class="status-dot"></span>${d.l}</span>`; }

// ════════════════════════════════════════════════════════════
// KPI
// ════════════════════════════════════════════════════════════
function updateKPI(){
  const cnt=s=>pedidos.filter(p=>p.status===s).length;
  const sum=s=>{ let t=0; pedidos.forEach(p=>{ if(p.status===s) t+=Number(p.valor||0); }); return t; };
  const se=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v;};
  let tot=0; pedidos.forEach(p=>tot+=Number(p.valor||0));
  se('kpi-total',pedidos.length); se('kpi-total-val',fmtMoney(tot));
  se('kpi-prazo',cnt('prazo')); se('kpi-prazo-val',fmtMoney(sum('prazo')));
  se('kpi-fatparcial',cnt('fatparcial')); se('kpi-fatparcial-val',fmtMoney(sum('fatparcial')));
  se('kpi-parcial',cnt('parcial')); se('kpi-parcial-val',fmtMoney(sum('parcial')));
  const atrasados=cnt('atrasado');
  se('kpi-atrasados',atrasados); se('kpi-atrasados-val',fmtMoney(sum('atrasado')));
  se('badge-atrasados',atrasados);
  se('kpi-entregue',cnt('entregue')); se('kpi-entregue-val',fmtMoney(sum('entregue')));
  const alertCount=pedidos.filter(p=>!(p.fuLog||[]).length).length
    +pedidos.filter(p=>{if(!(p.fuLog||[]).length||!p.fuProx)return false;const d=diffDays(p.fuProx);return d!==null&&d<=7;}).length
    +pedidos.filter(p=>(p.fuLog||[]).length&&!p.fuProx).length;
  const ab=document.getElementById('badge-alertas');
  if(alertCount>0){ab.textContent=alertCount;ab.style.display='';}else ab.style.display='none';
}

// ════════════════════════════════════════════════════════════
// FILTER DROPDOWNS
// ════════════════════════════════════════════════════════════
function populateFilters(){
  const ff=document.getElementById('fil-forn'); const pf=document.getElementById('fil-proj');
  if(!ff||!pf)return;
  const selForn=ff.value, selProj=pf.value;
  ff.innerHTML='<option value="">Todos</option>'+[...new Set(pedidos.map(p=>p.forn).filter(Boolean))].map(f=>`<option${f===selForn?' selected':''}>${f}</option>`).join('');
  pf.innerHTML='<option value="">Todos</option>'+projetos.map(p=>`<option${p.nome===selProj?' selected':''}>${p.nome}</option>`).join('');
}
function clearFilters(){ ['fil-forn','fil-proj','fil-planta','fil-de','fil-ate'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';}); renderTable(); }

// ════════════════════════════════════════════════════════════
// RENDER TABLE
// ════════════════════════════════════════════════════════════
function renderTable(){
  populateFilters();
  const q=(document.getElementById('search-input')?.value||'').toLowerCase();
  const ff=(document.getElementById('fil-forn')?.value||'');
  const fp=(document.getElementById('fil-proj')?.value||'');
  const fpl=(document.getElementById('fil-planta')?.value||'');
  const fde=(document.getElementById('fil-de')?.value||'');
  const fate=(document.getElementById('fil-ate')?.value||'');

  const list=pedidos.filter(p=>{
    if(currentFilter!=='todos'&&p.status!==currentFilter)return false;
    if(q&&!(p.po+p.forn+(p.projs||[]).join(' ')+(p.planta||'')+p.itens.map(i=>i.desc).join(' ')).toLowerCase().includes(q))return false;
    if(ff&&p.forn!==ff)return false;
    if(fp&&!(p.projs||[]).includes(fp))return false;
    if(fpl&&p.planta!==fpl)return false;
    if(fde&&p.dtped&&p.dtped<fde)return false;
    if(fate&&p.dtped&&p.dtped>fate)return false;
    return true;
  });

  document.getElementById('table-body').innerHTML=list.map(p=>{
    const ri=pedidos.indexOf(p);
    const days=diffDays(p.dtent);
    let dc='days-ok',dl='—';
    if(p.status!=='entregue'&&p.status!=='cancelado'&&days!==null){
      if(days<0){dc='days-danger';dl=`${Math.abs(days)}d atraso`;}
      else if(days<=7){dc='days-warn';dl=`${days}d`;}
      else{dc='days-ok';dl=`${days}d`;}
    }
    const projChips=(p.projs||[]).map(n=>`<span class="proj-chip">${n}</span>`).join('');
    const stOpts=Object.keys(ST).map(s=>`<option value="${s}"${s===p.status?' selected':''}>${ST[s].l}</option>`).join('');
    const logs=p.fuLog||[];
    const lastLog=logs.length?[...logs].sort((a,b)=>new Date(b.data)-new Date(a.data))[0]:null;
    const fuBubble=`<button class="fu-bubble ${logs.length?'has-log':'no-log'}" onclick="openFUModal(${ri})" title="${logs.length?logs.length+' registro(s)':'Registrar'}">💬${logs.length?`<span class="fu-count">${logs.length}</span>`:''}</button>`;
    // Table: only the date of the last registered FU
    const fuLastCell = lastLog
      ? `<span class="mono" style="font-size:11.5px;">${fmtDate(lastLog.data)}</span>`
      : `<span style="color:var(--text3);font-size:11px;">—</span>`;
    const attachCell = (p.attachOCData||p.attachNFData) ? `<div class="attach-icons-cell">
      ${p.attachOCData?`<button class="attach-btn attach-btn-oc" onclick="openDocViewer(${ri},'oc')" title="Ver Ordem de Compra: ${p.attachOCName||'OC'}">📄 OC</button><button onclick="removeAttach(${ri},'oc')" title="Remover OC" style="background:none;border:none;cursor:pointer;color:var(--text3);font-size:11px;padding:0 2px;" onmouseover="this.style.color='#b91c1c'" onmouseout="this.style.color='var(--text3)'">✕</button>`:''}
      ${p.attachNFData?`<button class="attach-btn attach-btn-nf" onclick="openDocViewer(${ri},'nf')" title="Ver Nota Fiscal: ${p.attachNFName||'NF'}">🧾 NF</button><button onclick="removeAttach(${ri},'nf')" title="Remover NF" style="background:none;border:none;cursor:pointer;color:var(--text3);font-size:11px;padding:0 2px;" onmouseover="this.style.color='#b91c1c'" onmouseout="this.style.color='var(--text3)'">✕</button>`:''}
    </div>` : `<span style="color:var(--text3);font-size:11px;">—</span>`;
    return`<tr>
      <td><span class="po-link" onclick="openPOPopup(${ri})">${p.po}</span></td>
      <td>${p.planta?`<span class="planta-badge">${p.planta}</span>`:'—'}</td>
      <td><div class="chips-row">${projChips||'—'}</div></td>
      <td style="max-width:160px;overflow:hidden;text-overflow:ellipsis;">${p.forn||'—'}</td>
      <td class="mono">${fmtMoney(p.valor)}</td>
      <td class="mono">${fmtDate(p.dtped)}</td>
      <td class="mono">${fmtDate(p.dtent)}</td>
      <td><span class="days-badge ${dc}">${dl}</span></td>
      <td><select class="st-sel ${p.status}" onchange="changeStatus(${ri},this)">${stOpts}</select></td>
      <td>${fuLastCell}</td>
      <td style="text-align:center">${fuBubble}</td>
      <td><div style="display:flex;gap:4px">
        <button class="btn btn-ghost btn-xs" title="Enviar e-mail de cobrança" onclick="sendEmailCobranca(${ri})">📧</button>
        <button class="btn btn-ghost btn-xs" onclick="editPedidoFn(${ri})">✏️</button>
        <button class="btn btn-danger btn-xs" onclick="delPedido(${ri})">🗑</button>
      </div></td>
    </tr>`;
  }).join('');
  updateKPI();
}

function changeStatus(idx,sel){ pedidos[idx].status=sel.value; sel.className='st-sel '+sel.value; updateKPI(); saveData(); }

// ════════════════════════════════════════════════════════════
// RENDER PROJETOS (apenas nome)
// ════════════════════════════════════════════════════════════
function renderProjetos(){
  const q=(document.getElementById('search-proj')?.value||'').toLowerCase();
  document.getElementById('table-projetos').innerHTML=projetos
    .filter(p=>!q||p.nome.toLowerCase().includes(q))
    .map(p=>{
      const cnt=pedidos.filter(x=>(x.projs||[]).includes(p.nome)).length;
      const ri=projetos.indexOf(p);
      return`<tr>
        <td><strong>${p.nome}</strong></td>
        <td style="text-align:center"><span class="chip">${cnt}</span></td>
        <td><div style="display:flex;gap:4px">
          <button class="btn btn-ghost btn-xs" onclick="editProjetoFn(${ri})">✏️</button>
          <button class="btn btn-danger btn-xs" onclick="delProjeto(${ri})">🗑</button>
        </div></td>
      </tr>`;
    }).join('');
}

// ════════════════════════════════════════════════════════════
// RENDER FORNECEDORES
// ════════════════════════════════════════════════════════════
function renderFornecedores(){
  const q=(document.getElementById('search-forn')?.value||'').toLowerCase();
  document.getElementById('table-fornecedores').innerHTML=fornecedores
    .filter(f=>!q||(f.nome+f.cnpj+f.cont+f.cat).toLowerCase().includes(q))
    .map(f=>{
      const cnt=pedidos.filter(x=>x.forn===f.nome).length;
      const ri=fornecedores.indexOf(f);
      return`<tr>
        <td><strong>${f.nome}</strong></td><td class="mono">${f.cnpj||'—'}</td>
        <td>${f.cont||'—'}</td><td class="mono" style="font-size:11.5px">${f.email||'—'}</td>
        <td><span class="chip">${f.cat||'—'}</span></td>
        <td style="text-align:center"><span class="chip">${cnt}</span></td>
        <td><div style="display:flex;gap:4px">
          <button class="btn btn-ghost btn-xs" onclick="editFornecedorFn(${ri})">✏️</button>
          <button class="btn btn-danger btn-xs" onclick="delFornecedor(${ri})">🗑</button>
        </div></td>
      </tr>`;
    }).join('');
}

// ════════════════════════════════════════════════════════════
// CALENDAR
// ════════════════════════════════════════════════════════════
let calYear=new Date().getFullYear(), calMonth=new Date().getMonth();
const MONTHS_PT=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const DOWS_PT=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
function calPrev(){ calMonth--; if(calMonth<0){calMonth=11;calYear--;} renderCalendar(); }
function calNext(){ calMonth++; if(calMonth>11){calMonth=0;calYear++;} renderCalendar(); }

function renderCalendar(){
  document.getElementById('cal-month-title').textContent=`${MONTHS_PT[calMonth]} ${calYear}`;
  const firstDay=new Date(calYear,calMonth,1).getDay();
  const daysInMonth=new Date(calYear,calMonth+1,0).getDate();
  const prevDays=new Date(calYear,calMonth,0).getDate();
  const todayStr=new Date().toISOString().slice(0,10);
  let html=DOWS_PT.map(d=>`<div class="cal-dow">${d}</div>`).join('');
  for(let i=0;i<firstDay;i++){
    const d=prevDays-firstDay+1+i;
    html+=`<div class="cal-cell other-month"><div class="cal-day-num">${d}</div></div>`;
  }
  for(let d=1;d<=daysInMonth;d++){
    const mm=String(calMonth+1).padStart(2,'0'), dd=String(d).padStart(2,'0');
    const key=`${calYear}-${mm}-${dd}`;
    const isToday=key===todayStr;
    const pos=pedidos.filter(p=>p.dtent===key);
    // Show ALL events — cell scrolls if > ~3
    const evHtml=pos.map(p=>{
      const projNames=(p.projs||[]).join(', ');
      return`<div class="cal-event ${p.status}" onclick="openPOPopup(${pedidos.indexOf(p)})" title="${p.po} · ${p.forn} · ${projNames}">
        <div style="font-weight:800;font-size:10px;">${p.po}</div>
        <div style="font-size:9.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.85;">${p.forn}</div>
        <div style="font-size:9px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.7;">${projNames}</div>
        <div style="font-size:9px;font-weight:700;margin-top:1px;">${fmtMoney(p.valor)}</div>
      </div>`;
    }).join('');
    const countBadge=pos.length>3?`<div style="font-size:9px;color:var(--text3);font-family:'Courier New',monospace;text-align:right;flex-shrink:0;padding-top:2px;">${pos.length} pedidos ↕</div>`:'';
    html+=`<div class="cal-cell${isToday?' today':''}"><div class="cal-day-num">${d}</div>${evHtml}${countBadge}</div>`;
  }
  const trailing=(7-(firstDay+daysInMonth)%7)%7;
  for(let d=1;d<=trailing;d++) html+=`<div class="cal-cell other-month"><div class="cal-day-num">${d}</div></div>`;
  document.getElementById('cal-grid-wrap').innerHTML=`<div class="cal-grid">${html}</div>`;
}

// ════════════════════════════════════════════════════════════
// ALERTAS — visão simples por linha com FU inline
// ════════════════════════════════════════════════════════════
function renderAlertas(){
  const semFU     = pedidos.filter(p => !(p.fuLog||[]).length);
  const comFU     = pedidos.filter(p => {
    if(!(p.fuLog||[]).length) return false;
    if(!p.fuProx) return true; // sem data agendada também aparece
    const d = diffDays(p.fuProx);
    return d !== null && d <= 30;
  }).sort((a,b)=>(diffDays(a.fuProx)||999)-(diffDays(b.fuProx)||999));

  if(!semFU.length && !comFU.length){
    document.getElementById('alertas-body').innerHTML=`
      <div style="text-align:center;padding:60px 20px;color:var(--text3)">
        <div style="font-size:44px;margin-bottom:12px">✅</div>
        <div style="font-size:15px;font-weight:700;color:var(--text2)">Tudo em dia!</div>
        <div style="font-size:12.5px;margin-top:5px">Nenhuma ordem requer atenção agora.</div>
      </div>`;
    return;
  }

  function urgBadge(p){
    if(!(p.fuLog||[]).length) return {label:'SEM FU',bg:'#fef2f2',color:'#b91c1c',border:'#fecaca'};
    if(!p.fuProx) return {label:'SEM DATA',bg:'#f9fafb',color:'#6b7280',border:'#e5e7eb'};
    const d=diffDays(p.fuProx);
    if(d<0)  return {label:`${Math.abs(d)}d atraso`,bg:'#fef2f2',color:'#b91c1c',border:'#fecaca'};
    if(d===0)return {label:'HOJE',bg:'#fffbeb',color:'#b45309',border:'#fde68a'};
    if(d<=2) return {label:`${d}d`,bg:'#fff7ed',color:'#c2410c',border:'#fed7aa'};
    if(d<=7) return {label:`${d}d`,bg:'#fffbeb',color:'#b45309',border:'#fde68a'};
    return {label:`${d}d`,bg:'#eff6ff',color:'#1d4ed8',border:'#bfdbfe'};
  }

  function row(p){
    const ri=pedidos.indexOf(p);
    const logs=p.fuLog||[];
    const last=logs.length?[...logs].sort((a,b)=>new Date(b.data)-new Date(a.data))[0]:null;
    const ub=urgBadge(p);
    const days=diffDays(p.dtent);
    const daysStr=p.status==='entregue'?'':(days!==null?(days<0?`<span style="color:#b91c1c;font-size:10px;font-family:'Courier New',monospace">${Math.abs(days)}d atraso</span>`:`<span style="color:var(--text3);font-size:10px;font-family:'Courier New',monospace">${days}d</span>`):'');
    return `<tr class="alerta-row" onclick="triggerAlertaFU(${ri})" title="Clique para registrar follow-up">
      <td style="padding:9px 14px;white-space:nowrap;">
        <span style="font-family:'Courier New',monospace;font-size:12px;font-weight:800;color:var(--accent);cursor:pointer">${p.po}</span>
      </td>
      <td style="padding:9px 14px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
        <span style="font-size:12.5px;font-weight:600">${p.forn||'—'}</span>
      </td>
      <td style="padding:9px 14px;">
        <div style="display:flex;gap:3px;flex-wrap:wrap">${(p.projs||[]).map(n=>`<span class="proj-chip" style="font-size:9px;padding:1px 6px;">${n}</span>`).join('')||'—'}</div>
      </td>
      <td style="padding:9px 14px;white-space:nowrap;">
        ${p.planta?`<span class="planta-badge">${p.planta}</span>`:'—'}
      </td>
      <td style="padding:9px 14px;white-space:nowrap;">
        ${stHtml(p.status)}
      </td>
      <td style="padding:9px 14px;white-space:nowrap;">
        <span style="background:${ub.bg};color:${ub.color};border:1px solid ${ub.border};padding:2px 9px;border-radius:99px;font-size:10px;font-weight:700;font-family:'Courier New',monospace;">${ub.label}</span>
      </td>
      <td style="padding:9px 14px;font-size:11.5px;color:var(--text2);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
        ${last?`${fmtDate(last.data)} — ${last.desc.slice(0,55)}${last.desc.length>55?'...':''}`:'<span style="color:var(--text3)">—</span>'}
      </td>
      <td style="padding:9px 14px;white-space:nowrap;">
        <button class="btn btn-primary btn-xs" onclick="event.stopPropagation();openFUModal(${ri})" style="font-size:10.5px;">💬 Registrar FU</button>
      </td>
    </tr>`;
  }

  const semFURows  = semFU.map(row).join('');
  const comFURows  = comFU.map(row).join('');

  const tableHead = `<thead><tr style="background:var(--surface2);">
    <th style="padding:8px 14px;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;color:var(--text3);border-bottom:1px solid var(--border);white-space:nowrap">Nº PO</th>
    <th style="padding:8px 14px;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;color:var(--text3);border-bottom:1px solid var(--border)">Fornecedor</th>
    <th style="padding:8px 14px;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;color:var(--text3);border-bottom:1px solid var(--border)">Projetos</th>
    <th style="padding:8px 14px;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;color:var(--text3);border-bottom:1px solid var(--border)">Planta</th>
    <th style="padding:8px 14px;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;color:var(--text3);border-bottom:1px solid var(--border)">Status</th>
    <th style="padding:8px 14px;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;color:var(--text3);border-bottom:1px solid var(--border)">FU</th>
    <th style="padding:8px 14px;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;color:var(--text3);border-bottom:1px solid var(--border)">Último Follow-Up</th>
    <th style="padding:8px 14px;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;color:var(--text3);border-bottom:1px solid var(--border)"></th>
  </tr></thead>`;

  let html = '';

  if(semFU.length){
    html += `
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
        <div style="width:6px;height:22px;background:#dc2626;border-radius:3px;flex-shrink:0;"></div>
        <div style="font-size:13px;font-weight:800;color:#b91c1c;">Pedidos Sem Follow-Up</div>
        <span style="background:#dc2626;color:#fff;padding:1px 9px;border-radius:99px;font-size:11px;font-weight:800;font-family:'Courier New',monospace;">${semFU.length}</span>
      </div>
      <div class="panel" style="margin-bottom:22px;overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;">
          ${tableHead}<tbody>${semFURows}</tbody>
        </table>
      </div>`;
  }

  if(comFU.length){
    html += `
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
        <div style="width:6px;height:22px;background:#d97706;border-radius:3px;flex-shrink:0;"></div>
        <div style="font-size:13px;font-weight:800;color:#b45309;">Follow-Ups a Acompanhar</div>
        <span style="background:#d97706;color:#fff;padding:1px 9px;border-radius:99px;font-size:11px;font-weight:800;font-family:'Courier New',monospace;">${comFU.length}</span>
      </div>
      <div class="panel" style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;">
          ${tableHead}<tbody>${comFURows}</tbody>
        </table>
      </div>`;
  }

  document.getElementById('alertas-body').innerHTML = html;

  // Hover effect via CSS class
  document.querySelectorAll('.alerta-row').forEach(r=>{
    r.style.cursor='pointer';
    r.onmouseenter=()=>r.style.background='#f8faff';
    r.onmouseleave=()=>r.style.background='';
  });
}

function triggerAlertaFU(ri){
  openFUModal(ri);
}

// ════════════════════════════════════════════════════════════
// RELATÓRIO CALENDÁRIO — 3 meses
// ════════════════════════════════════════════════════════════
function buildRelCalendario(){
  const now = new Date();
  document.getElementById('rel-subtitle').textContent =
    `Calendário · Gerado em ${now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})}`;

  const stBgs={atrasado:'#fef2f2',faturado:'#eff6ff',parcial:'#faf5ff',prazo:'#fff7ed',entregue:'#f0fdf4'};
  const stCs ={atrasado:'#b91c1c',faturado:'#1d4ed8',parcial:'#6d28d9',prazo:'#c2410c',entregue:'#15803d'};
  const todayStr = now.toISOString().slice(0,10);

  function makeMonth(year, month, interactive){
    const firstDay   = new Date(year, month, 1).getDay();
    const daysInMo   = new Date(year, month+1, 0).getDate();
    const prevDays   = new Date(year, month, 0).getDate();
    const monthPfx   = `${year}-${String(month+1).padStart(2,'0')}`;
    const monthTotal = pedidos.filter(p=>p.dtent&&p.dtent.startsWith(monthPfx)).length;

    // day-of-week header
    let cells = DOWS_PT.map(d=>`<div style="background:#f1f5f9;padding:7px;text-align:center;font-size:10px;font-family:'Courier New',monospace;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#9ca3af;">${d}</div>`).join('');

    // leading blanks
    for(let i=0;i<firstDay;i++){
      cells+=`<div style="background:#fafafa;min-height:${interactive?90:70}px;padding:6px;"><span style="font-size:10px;color:#d1d5db">${prevDays-firstDay+1+i}</span></div>`;
    }

    // days
    for(let d=1;d<=daysInMo;d++){
      const dd=String(d).padStart(2,'0');
      const key=`${monthPfx}-${dd}`;
      const isToday=key===todayStr;
      const pos=pedidos.filter(p=>p.dtent===key);

      const evs=pos.map((p,pi)=>{
        const bg=stBgs[p.status]||'#f9fafb', col=stCs[p.status]||'#6b7280';
        const click=interactive?`onclick="openPOPopup(${pedidos.indexOf(p)})"`:'' ;
        return `<div style="border-radius:4px;padding:2px 5px;font-size:9px;font-weight:700;margin-bottom:2px;background:${bg};color:${col};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${interactive?'cursor:pointer;':''}" ${click} title="${p.po} · ${p.forn}">${p.po}</div>`;
      }).join('');

      const overflow = interactive
        ? `style="max-height:160px;overflow-y:auto;"`
        : (pos.length>4?`title="+${pos.length-4} mais não exibidos"`:'');

      cells+=`<div style="background:${isToday?'#eff6ff':'#fff'};border:${isToday?'2px solid #2563eb':'1px solid transparent'};min-height:${interactive?90:70}px;padding:6px;display:flex;flex-direction:column;" ${interactive?overflow:''}>
        <div style="font-size:${interactive?11.5:11}px;font-weight:700;font-family:'Courier New',monospace;color:${isToday?'#2563eb':'#374151'};${isToday?'background:#2563eb;color:#fff;border-radius:50%;':''}width:20px;height:20px;display:flex;align-items:center;justify-content:center;margin-bottom:3px;flex-shrink:0;">${d}</div>
        ${interactive?evs:pos.slice(0,4).map((p,pi)=>{const bg=stBgs[p.status]||'#f9fafb',col=stCs[p.status]||'#6b7280';return`<div style="border-radius:3px;padding:1px 4px;font-size:8.5px;font-weight:700;margin-bottom:1px;background:${bg};color:${col};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p.po}</div>`;}).join('')}
        ${!interactive&&pos.length>4?`<div style="font-size:8px;color:#9ca3af">+${pos.length-4}</div>`:''}
      </div>`;
    }

    // trailing blanks
    const trailing=(7-(firstDay+daysInMo)%7)%7;
    for(let d=1;d<=trailing;d++){
      cells+=`<div style="background:#fafafa;min-height:${interactive?90:70}px;padding:6px;"><span style="font-size:10px;color:#d1d5db">${d}</span></div>`;
    }

    const borderColor=interactive?'var(--border)':'#e5e7eb';
    const header=`<div style="font-size:${interactive?15:13}px;font-weight:800;margin-bottom:${interactive?12:8}px;display:flex;align-items:center;gap:10px;">
      <span style="color:${interactive?'var(--text)':'#111827'}">${MONTHS_PT[month]} ${year}</span>
      <span style="background:${interactive?'var(--surface2)':'#f1f5f9'};border:1px solid ${borderColor};border-radius:99px;padding:2px 10px;font-size:11px;font-weight:600;color:#9ca3af;font-family:'Courier New',monospace;">${monthTotal} entrega${monthTotal!==1?'s':''}</span>
    </div>`;

    const grid=`<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:1px;background:${borderColor};border:1px solid ${borderColor};border-radius:${interactive?'var(--rl)':'6px'};overflow:hidden;">${cells}</div>`;

    return `<div style="margin-bottom:${interactive?28:20}px;${interactive?'':'page-break-inside:avoid;'}">${header}${grid}</div>`;
  }

  // compute 3 months
  const m0y=now.getFullYear(), m0m=now.getMonth();
  const m1y=m0m===11?m0y+1:m0y, m1m=(m0m+1)%12;
  const m2y=m1m===11?m1y+1:m1y, m2m=(m1m+1)%12;

  // Preview (interactive, full size)
  document.getElementById('relatorio-body').innerHTML =
    makeMonth(m0y,m0m,true) +
    makeMonth(m1y,m1m,true) +
    makeMonth(m2y,m2m,true);

  // Print (compact)
  window._relPrintData = {
    title: 'Calendário de Entregas',
    subtitle: `${MONTHS_PT[m0m]} ${m0y} · ${MONTHS_PT[m1m]} ${m1y} · ${MONTHS_PT[m2m]} ${m2y}`,
    body: makeMonth(m0y,m0m,false) + makeMonth(m1y,m1m,false) + makeMonth(m2y,m2m,false)
  };
}
// ════════════════════════════════════════════════════════════
let currentRelTab = 'sintetico';

function renderRelatorio(tab, tabEl){
  if(tab && tab !== currentRelTab){
    currentRelTab = tab;
    document.querySelectorAll('#view-relatorio .tab').forEach(t=>t.classList.remove('active'));
    if(tabEl) tabEl.classList.add('active');
    else { const el=document.getElementById('rel-tab-'+tab); if(el)el.classList.add('active'); }
  }
  if(currentRelTab==='sintetico')       buildRelSintetico();
  else if(currentRelTab==='status')     buildRelStatus();
  else if(currentRelTab==='analitico')  buildRelAnalitico();
  else if(currentRelTab==='followups')  buildRelFollowUps();
  else if(currentRelTab==='calendario') buildRelCalendario();
}

function relPrintFrame(title, subtitle, body){
  const w=window.open('','_blank');
  const css=`body{font-family:'Malgun Gothic','Segoe UI',sans-serif;font-size:12px;color:#111827;padding:24px;background:#fff;margin:0;}
  h1{font-size:18px;font-weight:800;color:#2563eb;margin:0;}.header{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:20px;padding-bottom:14px;border-bottom:3px solid #2563eb;}
  .header-right{font-size:11px;color:#6b7280;text-align:right;line-height:1.7;}
  table{width:100%;border-collapse:collapse;margin-bottom:14px;font-size:11.5px;}
  thead th{background:#f1f5f9;padding:7px 10px;text-align:left;border-bottom:2px solid #d1d5db;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.5px;white-space:nowrap;}
  tbody td{padding:7px 10px;border-bottom:1px solid #e5e7eb;vertical-align:top;}
  tbody tr:nth-child(even) td{background:#f9fafb;}
  .badge-status{display:inline-block;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700;font-family:'Courier New',monospace;}
  .s-atrasado{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;}.s-faturado{background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;}
  .s-parcial{background:#faf5ff;color:#6d28d9;border:1px solid #ddd6fe;}.s-prazo{background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;}
  .s-entregue{background:#f0fdf4;color:#15803d;border:1px solid #bbf7d0;}
  .planta{background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;font-family:'Courier New',monospace;}
  .kpi-row{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-bottom:20px;}
  .kpi{border:1px solid #e5e7eb;border-radius:8px;padding:12px;text-align:center;}
  .kpi-num{font-size:22px;font-weight:800;line-height:1;margin-bottom:4px;}
  .kpi-lbl{font-size:9.5px;color:#9ca3af;font-family:'Courier New',monospace;text-transform:uppercase;}
  .po-card{border:1px solid #e5e7eb;border-radius:8px;margin-bottom:12px;overflow:hidden;page-break-inside:avoid;}
  .po-card-head{background:#f8fafc;padding:10px 14px;border-bottom:1px solid #e5e7eb;display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
  .po-card-body{padding:10px 14px;}
  .meta-row{display:flex;gap:16px;flex-wrap:wrap;font-size:11px;margin-bottom:8px;}
  .fu-badge{display:inline-block;padding:1px 7px;border-radius:99px;font-size:10px;font-weight:700;font-family:'Courier New',monospace;}
  .fu-ligacao{background:#eff6ff;color:#1d4ed8;}.fu-email{background:#faf5ff;color:#6d28d9;}
  .fu-whatsapp{background:#f0fdf4;color:#15803d;}.fu-reuniao{background:#fffbeb;color:#b45309;}
  .fu-visita{background:#fef2f2;color:#b91c1c;}.fu-nota{background:#f9fafb;color:#6b7280;}
  .week-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-bottom:18px;}
  .week-cell{border:1px solid #e5e7eb;border-radius:6px;padding:7px;min-height:65px;}
  .week-cell.today{border-color:#2563eb;background:#eff6ff;}
  .week-day-name{font-size:9px;color:#9ca3af;text-transform:uppercase;font-weight:700;margin-bottom:2px;}
  .week-day-num{font-size:15px;font-weight:800;margin-bottom:4px;}
  .week-ev{font-size:9px;font-weight:700;border-radius:3px;padding:1px 4px;margin-bottom:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .week-ev.atrasado{background:#fef2f2;color:#b91c1c;}.week-ev.faturado{background:#eff6ff;color:#1d4ed8;}
  .week-ev.prazo{background:#fff7ed;color:#c2410c;}.week-ev.parcial{background:#faf5ff;color:#6d28d9;}.week-ev.entregue{background:#f0fdf4;color:#15803d;}
  .mono{font-family:'Courier New',monospace;}.text-right{text-align:right;}
  .section-label{font-size:10.5px;font-family:'Courier New',monospace;letter-spacing:1px;text-transform:uppercase;color:#9ca3af;font-weight:700;margin:18px 0 8px;border-bottom:1px solid #e5e7eb;padding-bottom:4px;}
  @media print{@page{margin:10mm;size:A4 landscape;}body{padding:0;}}`;
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${title} · Rivulis</title><style>${css}</style></head><body>
    <div class="header"><div><h1>Rivulis Nacional FUP</h1><div style="font-size:12px;color:#6b7280;margin-top:2px;">${title}</div></div>
    <div class="header-right">${subtitle}<br>Total: ${pedidos.length} ordens</div></div>${body}</body></html>`);
  w.document.close(); setTimeout(()=>w.print(),500);
}

function stBadge(s){ const m={atrasado:'s-atrasado',faturado:'s-faturado',parcial:'s-parcial',prazo:'s-prazo',entregue:'s-entregue'}; return`<span class="badge-status ${m[s]||''}">${stLabel(s)}</span>`; }

function weekCalHtml(now){
  const start=new Date(now); start.setDate(now.getDate()-now.getDay()); start.setHours(0,0,0,0);
  let h='';
  for(let i=0;i<7;i++){
    const d=new Date(start); d.setDate(start.getDate()+i);
    const key=d.toISOString().slice(0,10), isT=key===now.toISOString().slice(0,10);
    const pos=pedidos.filter(p=>p.dtent===key);
    h+=`<div class="week-cell${isT?' today':''}"><div class="week-day-name">${DOWS_PT[d.getDay()]}</div><div class="week-day-num">${d.getDate()}</div>${pos.slice(0,3).map(p=>`<div class="week-ev ${p.status}">${p.po}</div>`).join('')}${pos.length>3?`<div style="font-size:9px;color:#2563eb">+${pos.length-3}</div>`:''}</div>`;
  }
  return`<div class="week-grid">${h}</div>`;
}

function weekPrevHtml(now){
  const start=new Date(now); start.setDate(now.getDate()-now.getDay()); start.setHours(0,0,0,0);
  let h='';
  for(let i=0;i<7;i++){
    const d=new Date(start); d.setDate(start.getDate()+i);
    const key=d.toISOString().slice(0,10), isT=key===now.toISOString().slice(0,10);
    const pos=pedidos.filter(p=>p.dtent===key);
    const stBgs={atrasado:'#fef2f2',faturado:'#eff6ff',parcial:'#faf5ff',prazo:'#fff7ed',entregue:'#f0fdf4'};
    const stCs={atrasado:'#b91c1c',faturado:'#1d4ed8',parcial:'#6d28d9',prazo:'#c2410c',entregue:'#15803d'};
    h+=`<div style="background:${isT?'#eff6ff':'var(--surface)'};border:1px solid ${isT?'var(--accent)':'var(--border)'};border-radius:var(--r);padding:8px;min-height:80px;">
      <div style="font-size:9.5px;font-family:'Courier New',monospace;font-weight:700;color:var(--text3);text-transform:uppercase">${DOWS_PT[d.getDay()]}</div>
      <div style="font-size:16px;font-weight:800;color:${isT?'var(--accent)':'var(--text2)'};margin-bottom:5px">${d.getDate()}</div>
      ${pos.slice(0,2).map(p=>`<div style="font-size:9.5px;font-weight:700;padding:2px 5px;border-radius:3px;margin-bottom:2px;background:${stBgs[p.status]||'#f9fafb'};color:${stCs[p.status]||'#6b7280'}">${p.po}</div>`).join('')}
      ${pos.length>2?`<div style="font-size:9px;color:var(--accent)">+${pos.length-2} mais</div>`:''}
    </div>`;
  }
  return`<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-bottom:18px">${h}</div>`;
}

// ─── STATUS DAS ORDENS (relatório simples) ──────────────────
function buildRelStatus(){
  const now = new Date();
  document.getElementById('rel-subtitle').textContent =
    `Status das Ordens · ${now.toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric'})} · ${pedidos.length} ordens`;

  // sort: atrasado first, then by dtent asc
  const order={atrasado:0,faturado:1,prazo:2,parcial:3,entregue:4,cancelado:5};
  const sorted=[...pedidos].sort((a,b)=>{
    const od=(order[a.status]||9)-(order[b.status]||9);
    if(od!==0)return od;
    return(a.dtent||'').localeCompare(b.dtent||'');
  });

  const stBgMap={atrasado:'#fef2f2',faturado:'#eff6ff',parcial:'#faf5ff',prazo:'#fff7ed',entregue:'#f0fdf4',cancelado:'#f9fafb'};
  const stCoMap={atrasado:'#b91c1c',faturado:'#1d4ed8',parcial:'#6d28d9',prazo:'#c2410c',entregue:'#15803d',cancelado:'#6b7280'};
  const stBrMap={atrasado:'#fecaca',faturado:'#bfdbfe',parcial:'#ddd6fe',prazo:'#fed7aa',entregue:'#bbf7d0',cancelado:'#e5e7eb'};

  // Group by status
  const groups={
    atrasado:sorted.filter(p=>p.status==='atrasado'),
    faturado:sorted.filter(p=>p.status==='faturado'),
    prazo:sorted.filter(p=>p.status==='prazo'),
    parcial:sorted.filter(p=>p.status==='parcial'),
    entregue:sorted.filter(p=>p.status==='entregue'),
    cancelado:sorted.filter(p=>p.status==='cancelado'),
  };

  const valorTotal=pedidos.reduce((a,p)=>a+(p.valor||0),0);

  // ── KPI strip ──
  const kpiHtml=`<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin-bottom:22px;">
    ${Object.entries(groups).map(([s,list])=>{
      const v=list.reduce((a,p)=>a+(p.valor||0),0);
      return`<div style="background:${stBgMap[s]};border:1px solid ${stBrMap[s]};border-radius:var(--r);padding:12px 14px;text-align:center;">
        <div style="font-size:22px;font-weight:800;color:${stCoMap[s]};line-height:1">${list.length}</div>
        <div style="font-size:10px;font-weight:700;color:${stCoMap[s]};margin-top:4px;text-transform:uppercase;letter-spacing:.4px">${stLabel(s)}</div>
        ${v>0?`<div style="font-size:10px;color:${stCoMap[s]};opacity:.75;margin-top:3px;font-family:'Courier New',monospace">${fmtMoney(v)}</div>`:''}
      </div>`;
    }).join('')}
  </div>`;

  // ── Table ──
  const tableHead=`<thead><tr>
    <th style="width:10%">Nº PO</th>
    <th style="width:7%">Planta</th>
    <th style="width:18%">Projetos</th>
    <th style="width:18%">Fornecedor</th>
    <th style="width:10%">Valor</th>
    <th style="width:9%">Pedido</th>
    <th style="width:9%">Entrega</th>
    <th style="width:8%">Dias</th>
    <th style="width:11%">Status</th>
  </tr></thead>`;

  function tableRow(p,alt){
    const days=diffDays(p.dtent);
    const dl=p.status==='entregue'||p.status==='cancelado'?'—':(days===null?'—':(days<0?`${Math.abs(days)}d atraso`:`${days}d`));
    const dcolor=days!==null&&days<0&&p.status!=='entregue'&&p.status!=='cancelado'?'#b91c1c':days!==null&&days<=7&&p.status!=='entregue'&&p.status!=='cancelado'?'#b45309':'var(--text2)';
    const projs=(p.projs||[]).map(n=>`<span class="proj-chip" style="font-size:9px;padding:1px 6px;">${n}</span>`).join(' ');
    return`<tr style="background:${alt?'var(--surface2)':'var(--surface)'};" onmouseenter="this.style.background='#f0f9ff'" onmouseleave="this.style.background='${alt?'var(--surface2)':'var(--surface)'}'">
      <td style="padding:9px 14px;"><span class="po-link" onclick="openPOPopup(${pedidos.indexOf(p)})">${p.po}</span></td>
      <td style="padding:9px 14px;">${p.planta?`<span class="planta-badge">${p.planta}</span>`:'—'}</td>
      <td style="padding:9px 14px;max-width:180px;">${projs||'—'}</td>
      <td style="padding:9px 14px;font-size:12.5px;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p.forn||'—'}</td>
      <td style="padding:9px 14px;font-family:'Courier New',monospace;font-size:12px;font-weight:700;">${fmtMoney(p.valor)}</td>
      <td style="padding:9px 14px;font-family:'Courier New',monospace;font-size:11.5px;">${fmtDate(p.dtped)}</td>
      <td style="padding:9px 14px;font-family:'Courier New',monospace;font-size:11.5px;">${fmtDate(p.dtent)}</td>
      <td style="padding:9px 14px;font-family:'Courier New',monospace;font-size:11.5px;font-weight:700;color:${dcolor};">${dl}</td>
      <td style="padding:9px 14px;">${stHtml(p.status)}</td>
    </tr>`;
  }

  // render one section per status group (only non-empty)
  const sections=Object.entries(groups).filter(([,list])=>list.length>0).map(([s,list])=>`
    <div style="margin-bottom:22px;">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
        <div style="width:4px;height:22px;background:${stCoMap[s]};border-radius:2px;flex-shrink:0;"></div>
        <div style="font-size:13px;font-weight:800;color:${stCoMap[s]};">${stLabel(s)}</div>
        <span style="background:${stBgMap[s]};color:${stCoMap[s]};border:1px solid ${stBrMap[s]};padding:1px 10px;border-radius:99px;font-size:11px;font-weight:700;font-family:'Courier New',monospace;">${list.length} pedido${list.length!==1?'s':''}</span>
        <span style="margin-left:auto;font-size:12px;font-weight:700;color:${stCoMap[s]};font-family:'Courier New',monospace;">${fmtMoney(list.reduce((a,p)=>a+(p.valor||0),0))}</span>
      </div>
      <div class="panel" style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;">
          ${tableHead}<tbody>${list.map((p,i)=>tableRow(p,i%2===1)).join('')}</tbody>
        </table>
      </div>
    </div>`).join('');

  document.getElementById('relatorio-body').innerHTML = kpiHtml + sections;


  document.getElementById('relatorio-body').innerHTML = kpiHtml + sections;

  // print version
  const printRows = sorted.map((p,i)=>{
    const days=diffDays(p.dtent);
    const dl=p.status==='entregue'||p.status==='cancelado'?'—':(days===null?'—':(days<0?`${Math.abs(days)}d atraso`:`${days}d`));
    return`<tr style="background:${i%2===1?'#f9fafb':'#fff'}">
      <td style="padding:6px 8px;font-family:'Courier New',monospace;font-size:10.5px;font-weight:700;color:#2563eb">${p.po}</td>
      <td style="padding:6px 8px;font-size:10px">${p.planta||'—'}</td>
      <td style="padding:6px 8px;font-size:10.5px">${(p.projs||[]).join(', ')||'—'}</td>
      <td style="padding:6px 8px;font-size:10.5px">${p.forn||'—'}</td>
      <td style="padding:6px 8px;font-family:'Courier New',monospace;font-size:10.5px;font-weight:700">${fmtMoney(p.valor)}</td>
      <td style="padding:6px 8px;font-family:'Courier New',monospace;font-size:10.5px">${fmtDate(p.dtped)}</td>
      <td style="padding:6px 8px;font-family:'Courier New',monospace;font-size:10.5px">${fmtDate(p.dtent)}</td>
      <td style="padding:6px 8px;font-family:'Courier New',monospace;font-size:10.5px;color:${days!==null&&days<0?'#b91c1c':'#374151'}">${dl}</td>
      <td style="padding:6px 8px"><span style="background:${stBgMap[p.status]||'#f9fafb'};color:${stCoMap[p.status]||'#6b7280'};border:1px solid ${stBrMap[p.status]||'#e5e7eb'};padding:2px 7px;border-radius:99px;font-size:9.5px;font-weight:700;font-family:'Courier New',monospace;">${stLabel(p.status)}</span></td>
    </tr>`;
  }).join('');

  const printBody=`
    <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-bottom:18px;">
      ${Object.entries(groups).map(([s,list])=>`
        <div style="background:${stBgMap[s]};border:1px solid ${stBrMap[s]};border-radius:6px;padding:10px 12px;text-align:center">
          <div style="font-size:20px;font-weight:800;color:${stCoMap[s]}">${list.length}</div>
          <div style="font-size:9px;font-weight:700;color:${stCoMap[s]};text-transform:uppercase;margin-top:3px">${stLabel(s)}</div>
        </div>`).join('')}
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:11.5px">
      <thead><tr style="background:#f1f5f9">
        <th style="padding:7px 10px;text-align:left;border-bottom:2px solid #d1d5db;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase">PO</th>
        <th style="padding:7px 10px;text-align:left;border-bottom:2px solid #d1d5db;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase">Planta</th>
        <th style="padding:7px 10px;text-align:left;border-bottom:2px solid #d1d5db;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase">Projetos</th>
        <th style="padding:7px 10px;text-align:left;border-bottom:2px solid #d1d5db;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase">Fornecedor</th>
        <th style="padding:7px 10px;text-align:left;border-bottom:2px solid #d1d5db;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase">Valor</th>
        <th style="padding:7px 10px;text-align:left;border-bottom:2px solid #d1d5db;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase">Pedido</th>
        <th style="padding:7px 10px;text-align:left;border-bottom:2px solid #d1d5db;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase">Entrega</th>
        <th style="padding:7px 10px;text-align:left;border-bottom:2px solid #d1d5db;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase">Dias</th>
        <th style="padding:7px 10px;text-align:left;border-bottom:2px solid #d1d5db;font-size:10px;font-family:'Courier New',monospace;text-transform:uppercase">Status</th>
      </tr></thead>
      <tbody>${printRows}</tbody>
    </table>
    <div style="margin-top:14px;text-align:right;font-size:11px;color:#6b7280;font-family:'Courier New',monospace;">
      Total: ${pedidos.length} ordens · Valor total: ${fmtMoney(valorTotal)}
    </div>`;

  window._relPrintData={
    title:'Relatório de Status das Ordens',
    subtitle:now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}),
    body:printBody
  };
}

// ─── SINTÉTICO ──────────────────────────────────────────────
function buildRelSintetico(){
  const now=new Date();
  const valorTotal=pedidos.reduce((a,p)=>a+(p.valor||0),0);
  const counts={atrasado:0,faturado:0,parcial:0,prazo:0,entregue:0};
  pedidos.forEach(p=>{ if(counts[p.status]!==undefined)counts[p.status]++; });
  const totalFU=pedidos.reduce((a,p)=>a+(p.fuLog||[]).length,0);
  const semFU=pedidos.filter(p=>!(p.fuLog||[]).length).length;
  const fornMap={}, projMap={}, plantaMap={};
  pedidos.forEach(p=>{
    if(p.forn){if(!fornMap[p.forn])fornMap[p.forn]={count:0,valor:0,atrasados:0}; fornMap[p.forn].count++; fornMap[p.forn].valor+=(p.valor||0); if(p.status==='atrasado')fornMap[p.forn].atrasados++;}
    (p.projs||[]).forEach(pr=>{if(!projMap[pr])projMap[pr]={count:0,valor:0}; projMap[pr].count++; projMap[pr].valor+=(p.valor||0);});
    const pl=p.planta||'N/D'; if(!plantaMap[pl])plantaMap[pl]={count:0,valor:0}; plantaMap[pl].count++; plantaMap[pl].valor+=(p.valor||0);
  });
  const maxC=Math.max(...Object.values(counts),1);
  const stColors={atrasado:'#b91c1c',faturado:'#1d4ed8',parcial:'#6d28d9',prazo:'#c2410c',entregue:'#15803d'};
  const stBgs2={atrasado:'#fef2f2',faturado:'#eff6ff',parcial:'#faf5ff',prazo:'#fff7ed',entregue:'#f0fdf4'};

  const barChart=Object.entries(counts).map(([s,n])=>`<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
    <div style="width:120px;font-size:11.5px;font-weight:600;color:${stColors[s]}">${stLabel(s)}</div>
    <div style="flex:1;background:#f1f5f9;border-radius:99px;height:14px;overflow:hidden"><div style="height:100%;width:${Math.round(n/maxC*100)}%;background:${stColors[s]};border-radius:99px"></div></div>
    <div style="width:36px;text-align:right;font-family:'Courier New',monospace;font-size:12px;font-weight:700">${n}</div>
  </div>`).join('');

  const preview=`
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:22px;">
      ${[{l:'Total POs',v:pedidos.length,c:'var(--accent)',bg:'#eff6ff'},{l:'Atrasados',v:counts.atrasado,c:'#b91c1c',bg:'#fef2f2'},{l:'Entregue Parcial',v:counts.parcial,c:'#6d28d9',bg:'#faf5ff'},{l:'Entregue Total',v:counts.entregue,c:'#15803d',bg:'#f0fdf4'},{l:'Valor Total',v:fmtMoney(valorTotal),c:'var(--accent)',bg:'#eff6ff',s:true}]
        .map(k=>`<div style="background:${k.bg};border:1px solid ${k.bg};border-radius:var(--rl);padding:16px;text-align:center;box-shadow:var(--shadow)"><div style="font-size:${k.s?'15px':'24px'};font-weight:800;color:${k.c};line-height:1.2">${k.v}</div><div style="font-size:10px;color:var(--text3);font-family:'Courier New',monospace;margin-top:5px;text-transform:uppercase;letter-spacing:.5px">${k.l}</div></div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:22px;">
      <div class="panel" style="padding:18px"><div style="font-size:11px;font-weight:700;color:var(--text3);font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;margin-bottom:14px">Distribuição por Status</div>${barChart}</div>
      <div class="panel" style="padding:18px"><div style="font-size:11px;font-weight:700;color:var(--text3);font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;margin-bottom:14px">Follow-Up</div>
        ${[{l:'Total de registros',v:totalFU,c:'var(--text)'},{l:'POs sem follow-up',v:semFU,c:semFU>0?'#b91c1c':'#15803d'},{l:'FU próximo (≤7d)',v:pedidos.filter(p=>{const d=diffDays(p.fuProx);return d!==null&&d>=0&&d<=7;}).length,c:'var(--warn)'},{l:'FU vencido',v:pedidos.filter(p=>{const d=diffDays(p.fuProx);return d!==null&&d<0;}).length,c:'#b91c1c'}]
          .map(r=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)"><span style="font-size:12.5px;color:var(--text2)">${r.l}</span><span style="font-size:14px;font-weight:800;color:${r.c}">${r.v}</span></div>`).join('')}
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px">
      <div class="panel"><div style="padding:12px 16px;font-size:11px;font-weight:700;border-bottom:1px solid var(--border);color:var(--text3);font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px">Por Fornecedor</div><div style="overflow-x:auto"><table><thead><tr><th>Fornecedor</th><th>POs</th><th>Valor</th><th>Atr.</th></tr></thead><tbody>${Object.entries(fornMap).sort((a,b)=>b[1].valor-a[1].valor).map(([n,d])=>`<tr><td style="max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${n}</td><td style="text-align:center">${d.count}</td><td class="mono">${fmtMoney(d.valor)}</td><td style="text-align:center;color:${d.atrasados?'#b91c1c':'#15803d'};font-weight:700">${d.atrasados}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="panel"><div style="padding:12px 16px;font-size:11px;font-weight:700;border-bottom:1px solid var(--border);color:var(--text3);font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px">Por Projeto</div><div style="overflow-x:auto"><table><thead><tr><th>Projeto</th><th>POs</th><th>Valor</th></tr></thead><tbody>${Object.entries(projMap).sort((a,b)=>b[1].valor-a[1].valor).map(([n,d])=>`<tr><td style="max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${n}</td><td style="text-align:center">${d.count}</td><td class="mono">${fmtMoney(d.valor)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="panel"><div style="padding:12px 16px;font-size:11px;font-weight:700;border-bottom:1px solid var(--border);color:var(--text3);font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px">Por Planta</div><div style="overflow-x:auto"><table><thead><tr><th>Planta</th><th>POs</th><th>Valor</th></tr></thead><tbody>${Object.entries(plantaMap).map(([pl,d])=>`<tr><td><span class="planta-badge">${pl}</span></td><td style="text-align:center">${d.count}</td><td class="mono">${fmtMoney(d.valor)}</td></tr>`).join('')}</tbody></table></div></div>
    </div>`;

  document.getElementById('relatorio-body').innerHTML=preview;
  document.getElementById('rel-subtitle').textContent=`Sintético · Gerado em ${now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})} · ${pedidos.length} ordens`;

  // ── Executive print layout ────────────────────────────────
  const stColorsPrint={atrasado:'#b91c1c',faturado:'#1d4ed8',fatparcial:'#854d0e',parcial:'#6d28d9',prazo:'#c2410c',entregue:'#15803d',cancelado:'#6b7280'};
  const stBgsPrint={atrasado:'#fef2f2',faturado:'#eff6ff',fatparcial:'#fef9c3',parcial:'#faf5ff',prazo:'#fff7ed',entregue:'#f0fdf4',cancelado:'#f9fafb'};
  const stBordersPrint={atrasado:'#fecaca',faturado:'#bfdbfe',fatparcial:'#fde68a',parcial:'#ddd6fe',prazo:'#fed7aa',entregue:'#bbf7d0',cancelado:'#e5e7eb'};

  const kpiCards=Object.entries(counts).map(([s,n])=>`
    <div style="border:1px solid ${stBordersPrint[s]||'#e5e7eb'};border-radius:8px;padding:14px 16px;text-align:center;background:${stBgsPrint[s]||'#f9fafb'}">
      <div style="font-size:28px;font-weight:900;color:${stColors[s]||'#6b7280'};line-height:1">${n}</div>
      <div style="font-size:9px;font-weight:700;text-transform:uppercase;color:${stColorsPrint[s]||'#6b7280'};letter-spacing:.5px;margin:4px 0 3px">${stLabel(s)}</div>
      <div style="font-size:10px;font-weight:700;color:${stColors[s]||'#6b7280'};opacity:.8;font-family:'Courier New',monospace">${fmtMoney(sum(s))}</div>
    </div>`).join('');

  // Pedidos table for print - sorted by criticality
  const sortedPrint=[...pedidos].sort((a,b)=>{
    const o={atrasado:0,faturado:1,fatparcial:2,prazo:3,parcial:4,entregue:5,cancelado:6};
    return (o[a.status]||9)-(o[b.status]||9)||(a.dtent||'').localeCompare(b.dtent||'');
  });
  const poTableRows=sortedPrint.map((p,i)=>{
    const days=diffDays(p.dtent);
    const dl=p.status==='entregue'||p.status==='cancelado'?'—':(days===null?'—':(days<0?`${Math.abs(days)}d atraso`:`${days}d`));
    const dlColor=days!==null&&days<0&&p.status!=='entregue'?'#b91c1c':'#374151';
    const logs=p.fuLog||[];
    const ll=logs.length?[...logs].sort((a,b)=>new Date(b.data)-new Date(a.data))[0]:null;
    return`<tr style="background:${i%2===1?'#f9fafb':'#fff'}">
      <td style="padding:7px 10px;font-family:'Courier New',monospace;font-size:11px;font-weight:800;color:#2563eb;white-space:nowrap">${p.po}</td>
      <td style="padding:7px 10px;font-size:10px;white-space:nowrap">${p.planta||'—'}</td>
      <td style="padding:7px 10px;font-size:11px">${(p.projs||[]).join(', ')||'—'}</td>
      <td style="padding:7px 10px;font-size:11px">${p.forn||'—'}</td>
      <td style="padding:7px 10px;font-family:'Courier New',monospace;font-size:11px;font-weight:700;text-align:right">${fmtMoney(p.valor)}</td>
      <td style="padding:7px 10px;font-family:'Courier New',monospace;font-size:10.5px;white-space:nowrap">${fmtDate(p.dtped)}</td>
      <td style="padding:7px 10px;font-family:'Courier New',monospace;font-size:10.5px;white-space:nowrap">${fmtDate(p.dtent)}</td>
      <td style="padding:7px 10px;font-family:'Courier New',monospace;font-size:10.5px;color:${dlColor};font-weight:700;white-space:nowrap">${dl}</td>
      <td style="padding:7px 10px"><span style="display:inline-block;padding:2px 8px;border-radius:99px;font-size:9.5px;font-weight:700;background:${stBgsPrint[p.status]||'#f9fafb'};color:${stColorsPrint[p.status]||'#6b7280'};border:1px solid ${stBordersPrint[p.status]||'#e5e7eb'};white-space:nowrap">${stLabel(p.status)}</span></td>
      <td style="padding:7px 10px;font-size:10.5px;color:#4b5563;max-width:180px">${ll?`${fmtDate(ll.data)}: ${ll.desc.slice(0,60)}${ll.desc.length>60?'...':''}`:''}</td>
    </tr>`;
  }).join('');

  const printBody=`
    <div style="display:grid;grid-template-columns:repeat(${Object.keys(counts).length},1fr);gap:10px;margin-bottom:22px;">
      ${kpiCards}
    </div>
    <div style="margin-bottom:16px;display:flex;gap:24px;flex-wrap:wrap;font-size:12px;color:#374151">
      <div><strong>Total de ordens:</strong> ${pedidos.length}</div>
      <div><strong>Valor total carteira:</strong> <span style="font-weight:800;color:#2563eb;font-family:'Courier New',monospace">${fmtMoney(valorTotal)}</span></div>
      <div><strong>FU realizados:</strong> ${totalFU}</div>
      <div><strong>POs sem FU:</strong> <span style="color:${semFU>0?'#b91c1c':'#15803d'};font-weight:700">${semFU}</span></div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:11px">
      <thead>
        <tr style="background:#1e3a5f">
          <th style="padding:8px 10px;text-align:left;color:#fff;font-size:9.5px;font-family:'Courier New',monospace;text-transform:uppercase;white-space:nowrap">Nº PO</th>
          <th style="padding:8px 10px;text-align:left;color:#fff;font-size:9.5px;font-family:'Courier New',monospace;text-transform:uppercase">Planta</th>
          <th style="padding:8px 10px;text-align:left;color:#fff;font-size:9.5px;font-family:'Courier New',monospace;text-transform:uppercase">Projetos</th>
          <th style="padding:8px 10px;text-align:left;color:#fff;font-size:9.5px;font-family:'Courier New',monospace;text-transform:uppercase">Fornecedor</th>
          <th style="padding:8px 10px;text-align:right;color:#fff;font-size:9.5px;font-family:'Courier New',monospace;text-transform:uppercase">Valor</th>
          <th style="padding:8px 10px;text-align:left;color:#fff;font-size:9.5px;font-family:'Courier New',monospace;text-transform:uppercase">Pedido</th>
          <th style="padding:8px 10px;text-align:left;color:#fff;font-size:9.5px;font-family:'Courier New',monospace;text-transform:uppercase">Entrega</th>
          <th style="padding:8px 10px;text-align:left;color:#fff;font-size:9.5px;font-family:'Courier New',monospace;text-transform:uppercase">Dias</th>
          <th style="padding:8px 10px;text-align:left;color:#fff;font-size:9.5px;font-family:'Courier New',monospace;text-transform:uppercase">Status</th>
          <th style="padding:8px 10px;text-align:left;color:#fff;font-size:9.5px;font-family:'Courier New',monospace;text-transform:uppercase">Último FU</th>
        </tr>
      </thead>
      <tbody>${poTableRows}</tbody>
      <tfoot>
        <tr style="background:#f1f5f9;border-top:2px solid #d1d5db">
          <td colspan="4" style="padding:8px 10px;font-size:11px;font-weight:700;color:#374151">TOTAL</td>
          <td style="padding:8px 10px;font-family:'Courier New',monospace;font-size:11px;font-weight:900;color:#1e3a5f;text-align:right">${fmtMoney(valorTotal)}</td>
          <td colspan="5" style="padding:8px 10px;font-size:10.5px;color:#6b7280">${pedidos.length} ordens de compra</td>
        </tr>
      </tfoot>
    </table>`;

  window._relPrintData={title:'Relatório Sintético — Visão Gerencial',subtitle:now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}),body:printBody};
}

// ─── ANALÍTICO ──────────────────────────────────────────────
function buildRelAnalitico(){
  const now=new Date();
  const sorted=[...pedidos].sort((a,b)=>({atrasado:0,faturado:1,prazo:2,parcial:3,entregue:4,cancelado:5}[a.status]||9)-({atrasado:0,faturado:1,prazo:2,parcial:3,entregue:4,cancelado:5}[b.status]||9));
  const cardsPreview=sorted.map(p=>{
    const days=diffDays(p.dtent);
    const ds=p.status==='entregue'?'Entregue':(days!==null?(days<0?`${Math.abs(days)}d de atraso`:`${days}d restantes`):'—');
    const logs=p.fuLog||[]; const ll=logs.length?[...logs].sort((a,b)=>new Date(b.data)-new Date(a.data))[0]:null;
    return`<div class="rel-po-card"><div class="rel-po-card-head">
      <span class="rel-po-po">${p.po}</span>${p.planta?`<span class="planta-badge">${p.planta}</span>`:''}${stHtml(p.status)}
      <span style="margin-left:auto;font-size:11px;font-family:'Courier New',monospace;color:var(--text3)">${ds}</span>
      <strong style="font-size:13px;color:var(--accent);font-family:'Courier New',monospace">${fmtMoney(p.valor)}</strong>
    </div><div class="rel-po-body">
      <div class="rel-po-meta">
        <div class="rel-po-meta-item"><strong>Fornecedor:</strong> ${p.forn||'—'}</div>
        <div class="rel-po-meta-item"><strong>Projetos:</strong> ${(p.projs||[]).join(', ')||'—'}</div>
        <div class="rel-po-meta-item"><strong>Pedido:</strong> ${fmtDate(p.dtped)}</div>
        <div class="rel-po-meta-item"><strong>Previsão:</strong> ${fmtDate(p.dtent)}</div>
        ${p.fuUlt?`<div class="rel-po-meta-item"><strong>Último FU:</strong> ${fmtDate(p.fuUlt)}</div>`:''}
        ${p.fuProx?`<div class="rel-po-meta-item"><strong>Próx. FU:</strong> <span style="color:var(--accent);font-weight:700">${fmtDate(p.fuProx)}</span></div>`:''}
      </div>
      ${p.obs?`<div style="font-size:12px;color:var(--text2);margin-bottom:8px;padding:7px 10px;background:var(--surface2);border-radius:5px;border-left:3px solid var(--border2)">${p.obs}</div>`:''}
      ${ll?`<div style="font-size:12px;color:var(--text2);margin-bottom:8px;padding:7px 10px;background:#f0fdf4;border-radius:5px;border-left:3px solid var(--accent3)"><strong>Último FU (${fmtDate(ll.data)} · ${FU_TYPE_MAP[ll.tipo]?.i||'📝'} ${FU_TYPE_MAP[ll.tipo]?.l||ll.tipo}):</strong> ${ll.desc}</div>`:''}
      <div class="rel-items-mini"><table><thead><tr><th>ID</th><th>Código</th><th>Descrição</th><th>Qtd</th><th>Status</th></tr></thead>
      <tbody>${(p.itens||[]).map(it=>`<tr><td>${it.id||'—'}</td><td class="mono">${it.cod||'—'}</td><td>${it.desc}</td><td>${it.qtd}</td><td>${stLabel(it.st||'prazo')}</td></tr>`).join('')}</tbody></table></div>
    </div></div>`;
  }).join('');

  const printCards=sorted.map(p=>{
    const days=diffDays(p.dtent);const ds=p.status==='entregue'?'Entregue':(days!==null?(days<0?`${Math.abs(days)}d de atraso`:`${days}d restantes`):'—');
    const ll=(p.fuLog||[]).length?[...(p.fuLog||[])].sort((a,b)=>new Date(b.data)-new Date(a.data))[0]:null;
    return`<div class="po-card"><div class="po-card-head"><span class="mono" style="font-size:13px;font-weight:800;color:#2563eb">${p.po}</span>${p.planta?`<span class="planta">${p.planta}</span>`:''}${stBadge(p.status)}<span style="margin-left:auto;font-size:11px;color:#9ca3af">${ds}</span><strong class="mono">${fmtMoney(p.valor)}</strong></div>
    <div class="po-card-body"><div class="meta-row"><div><strong>Fornecedor:</strong> ${p.forn||'—'}</div><div><strong>Projetos:</strong> ${(p.projs||[]).join(', ')||'—'}</div><div><strong>Pedido:</strong> ${fmtDate(p.dtped)}</div><div><strong>Previsão:</strong> ${fmtDate(p.dtent)}</div>${p.fuProx?`<div><strong>Próx. FU:</strong> ${fmtDate(p.fuProx)}</div>`:''}</div>
    ${p.obs?`<div style="font-size:11px;margin-bottom:7px;padding:5px 8px;background:#f9fafb;border-radius:3px">${p.obs}</div>`:''}
    ${ll?`<div style="font-size:11px;margin-bottom:7px;padding:5px 8px;background:#f0fdf4;border-radius:3px;border-left:3px solid #16a34a"><strong>Último FU:</strong> ${ll.desc}</div>`:''}
    <table><thead><tr><th>ID</th><th>Código</th><th>Descrição</th><th>Qtd</th><th>Status</th></tr></thead><tbody>${(p.itens||[]).map(it=>`<tr><td>${it.id||'—'}</td><td class="mono">${it.cod||'—'}</td><td>${it.desc}</td><td>${it.qtd}</td><td>${stLabel(it.st||'prazo')}</td></tr>`).join('')}</tbody></table>
    </div></div>`;
  }).join('');

  document.getElementById('relatorio-body').innerHTML=`<div style="margin-bottom:18px;"><div style="font-size:11px;font-weight:700;color:var(--text3);font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;margin-bottom:10px">Calendário da Semana</div>${weekPrevHtml(now)}</div><div style="font-size:11px;font-weight:700;color:var(--text3);font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;margin-bottom:12px">Ordens de Compra — Detalhamento Completo</div>${cardsPreview}`;
  document.getElementById('rel-subtitle').textContent=`Analítico · Gerado em ${now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})} · ${pedidos.length} ordens`;
  window._relPrintData={title:'Relatório Analítico',subtitle:now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}),body:`<div class="section-label">Calendário da Semana</div>${weekCalHtml(now)}<div class="section-label">Ordens de Compra</div>${printCards}`};
}

// ─── FOLLOW-UPS REALIZADOS ──────────────────────────────────
function buildRelFollowUps(){
  const now=new Date();
  const allEntries=[];
  pedidos.forEach(p=>(p.fuLog||[]).forEach(e=>allEntries.push({...e,_po:p.po,_forn:p.forn,_projs:p.projs||[],_planta:p.planta||'—',_status:p.status,_idx:pedidos.indexOf(p)})));
  allEntries.sort((a,b)=>new Date(b.data)-new Date(a.data));
  const semFU=pedidos.filter(p=>!(p.fuLog||[]).length);
  const typeIcons={ligacao:'📞',email:'📧',whatsapp:'💬',reuniao:'🤝',visita:'🏭',nota:'📝'};
  const typeLabels={ligacao:'Ligação',email:'E-mail',whatsapp:'WhatsApp',reuniao:'Reunião',visita:'Visita',nota:'Nota'};
  const typeCounts={};
  allEntries.forEach(e=>{ typeCounts[e.tipo]=(typeCounts[e.tipo]||0)+1; });

  if(!allEntries.length){
    document.getElementById('relatorio-body').innerHTML=`<div style="text-align:center;padding:48px;color:var(--text3)"><div style="font-size:36px;margin-bottom:10px">💬</div><div style="font-size:14px;font-weight:700">Nenhum follow-up registrado</div></div>`;
    document.getElementById('rel-subtitle').textContent='Follow-Ups · Nenhum registro';
    return;
  }

  const kpis=[{l:'Total FUs',v:allEntries.length,c:'var(--accent)',bg:'#eff6ff'},{l:'POs com FU',v:new Set(allEntries.map(e=>e._po)).size,c:'#15803d',bg:'#f0fdf4'},{l:'POs sem FU',v:semFU.length,c:semFU.length>0?'#b91c1c':'#15803d',bg:semFU.length>0?'#fef2f2':'#f0fdf4'},{l:'Responsáveis',v:new Set(allEntries.map(e=>e.resp)).size,c:'#6d28d9',bg:'#faf5ff'}];
  const maxTC=Math.max(...Object.values(typeCounts),1);

  const preview=`
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:22px;">
      ${kpis.map(k=>`<div style="background:${k.bg};border:1px solid ${k.bg};border-radius:var(--rl);padding:16px;text-align:center;box-shadow:var(--shadow)"><div style="font-size:24px;font-weight:800;color:${k.c}">${k.v}</div><div style="font-size:10px;color:var(--text3);font-family:'Courier New',monospace;margin-top:4px;text-transform:uppercase;letter-spacing:.5px">${k.l}</div></div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:22px;">
      <div class="panel" style="padding:18px">
        <div style="font-size:11px;font-weight:700;color:var(--text3);font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;margin-bottom:12px">Por Tipo de Contato</div>
        ${Object.entries(typeCounts).sort((a,b)=>b[1]-a[1]).map(([tipo,cnt])=>`<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px"><div style="width:22px;text-align:center">${typeIcons[tipo]||'📝'}</div><div style="width:80px;font-size:12px;font-weight:600">${typeLabels[tipo]||tipo}</div><div style="flex:1;background:#f1f5f9;border-radius:99px;height:12px;overflow:hidden"><div style="height:100%;width:${Math.round(cnt/maxTC*100)}%;background:var(--accent);border-radius:99px"></div></div><div style="width:28px;text-align:right;font-family:'Courier New',monospace;font-size:12px;font-weight:700">${cnt}</div></div>`).join('')}
      </div>
      <div class="panel" style="padding:18px">
        <div style="font-size:11px;font-weight:700;color:var(--text3);font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;margin-bottom:12px">POs Sem Follow-Up</div>
        ${semFU.length===0?`<div style="color:#15803d;font-size:12.5px;font-weight:600">✅ Todos os pedidos têm follow-up!</div>`:
          semFU.map(p=>`<div style="display:flex;align-items:center;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border)"><div><span class="po-link" onclick="openFUModal(${pedidos.indexOf(p)})">${p.po}</span><span style="font-size:11px;color:var(--text3);margin-left:8px">${p.forn||''}</span></div>${stHtml(p.status)}</div>`).join('')}
      </div>
    </div>
    <div style="font-size:11px;font-weight:700;color:var(--text3);font-family:'Courier New',monospace;text-transform:uppercase;letter-spacing:.8px;margin-bottom:12px">Histórico Completo de Interações</div>
    <div class="panel">${allEntries.map(e=>{
      const ti=FU_TYPE_MAP[e.tipo]||FU_TYPE_MAP.nota;
      const initials=(e.resp||'?').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
      return`<div style="display:flex;gap:12px;padding:13px 18px;border-bottom:1px solid var(--border)">
        <div style="width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff;flex-shrink:0;margin-top:2px">${initials}</div>
        <div style="flex:1">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap">
            <span class="po-link" onclick="openPOPopup(${e._idx})">${e._po}</span>
            <span style="font-size:11px;color:var(--text3);font-family:'Courier New',monospace">${fmtDate(e.data)}</span>
            <span class="fu-type ${ti.cls}">${ti.i} ${ti.l}</span>
            ${e._planta?`<span class="planta-badge">${e._planta}</span>`:''}
            <span style="margin-left:auto;font-size:11px;color:var(--text3)">${e.resp||'—'}</span>
          </div>
          <div style="font-size:12.5px;color:var(--text2)">${e.desc||'—'}</div>
          <div style="font-size:11px;color:var(--text3);margin-top:3px">${e._forn||''} · ${(e._projs||[]).join(', ')||''}</div>
          ${e.prox?`<div style="font-size:11px;color:var(--accent);margin-top:3px;font-family:'Courier New',monospace">📅 Próximo: ${fmtDate(e.prox)}</div>`:''}
        </div>
      </div>`;
    }).join('')}</div>`;

  const printBody=`<div class="kpi-row">${kpis.map(k=>`<div class="kpi"><div class="kpi-num" style="color:${k.c}">${k.v}</div><div class="kpi-lbl">${k.l}</div></div>`).join('')}</div>
    ${semFU.length?`<div class="section-label">POs Sem Follow-Up</div><table><thead><tr><th>PO</th><th>Fornecedor</th><th>Planta</th><th>Projetos</th><th>Status</th></tr></thead><tbody>${semFU.map(p=>`<tr><td class="mono" style="color:#2563eb">${p.po}</td><td>${p.forn||'—'}</td><td>${p.planta||'—'}</td><td>${(p.projs||[]).join(', ')||'—'}</td><td>${stBadge(p.status)}</td></tr>`).join('')}</tbody></table>`:''}
    <div class="section-label">Histórico de Interações</div>
    <table><thead><tr><th>Data</th><th>PO</th><th>Tipo</th><th>Responsável</th><th>Descrição</th><th>Fornecedor</th><th>Próx. FU</th></tr></thead>
    <tbody>${allEntries.map(e=>`<tr><td class="mono">${fmtDate(e.data)}</td><td class="mono" style="color:#2563eb">${e._po}</td><td><span class="fu-badge fu-${e.tipo}">${typeIcons[e.tipo]||''} ${typeLabels[e.tipo]||e.tipo}</span></td><td>${e.resp||'—'}</td><td>${e.desc||'—'}</td><td>${e._forn||'—'}</td><td class="mono">${e.prox?fmtDate(e.prox):'—'}</td></tr>`).join('')}</tbody></table>`;

  document.getElementById('relatorio-body').innerHTML=preview;
  document.getElementById('rel-subtitle').textContent=`Follow-Ups · ${allEntries.length} interações · ${now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})}`;
  window._relPrintData={title:'Relatório de Follow-Ups Realizados',subtitle:now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}),body:printBody};
}

function printRelatorio(){
  if(!window._relPrintData){showToast('Selecione um modelo primeiro.','warn');return;}
  relPrintFrame(window._relPrintData.title,window._relPrintData.subtitle,window._relPrintData.body);
}

// ════════════════════════════════════════════════════════════
// PO POPUP
// ════════════════════════════════════════════════════════════
let popupCurrentIdx=-1;
function openPOPopup(idx){
  popupCurrentIdx=idx;
  const p=pedidos[idx];
  document.getElementById('pop-po').textContent=p.po;
  document.getElementById('pop-dtped').textContent='Pedido em '+fmtDate(p.dtped);
  document.getElementById('pop-planta-badge').innerHTML=p.planta?`<span class="planta-badge">${p.planta}</span>`:'';
  document.getElementById('pop-status-badge').innerHTML=stHtml(p.status);
  document.getElementById('pop-forn').textContent=p.forn||'—';
  document.getElementById('pop-dtent').textContent=fmtDate(p.dtent);
  document.getElementById('pop-valor').textContent=fmtMoney(p.valor)||'—';
  document.getElementById('pop-projs').innerHTML=(p.projs||[]).map(n=>`<span class="proj-chip" style="margin-right:4px">${n}</span>`).join('')||'—';
  document.getElementById('pop-total').textContent=fmtMoney(p.valor)||'—';

  // FU info — always show section, always from last fuLog entry
  const logs=p.fuLog||[];
  const popFuInfo=document.getElementById('pop-fu-info');
  const lastLog=logs.length?[...logs].sort((a,b)=>new Date(b.data)-new Date(a.data))[0]:null;

  popFuInfo.style.display='block';

  // Header row: último FU + próximo FU
  document.getElementById('pop-fu-ult-wrap').innerHTML = lastLog
    ? `<div style="font-size:9.5px;color:var(--text3);font-family:'Courier New',monospace;margin-bottom:2px;text-transform:uppercase;letter-spacing:.5px;">Último Follow-Up</div>
       <div style="font-size:13px;font-weight:700;color:var(--text)">${fmtDate(lastLog.data)}</div>`
    : `<div style="font-size:9.5px;color:var(--text3);font-family:'Courier New',monospace;margin-bottom:2px;text-transform:uppercase;letter-spacing:.5px;">Último Follow-Up</div>
       <div style="font-size:12px;color:var(--text3)">Nenhum registrado</div>`;

  document.getElementById('pop-fu-prox-wrap').innerHTML = p.fuProx
    ? `<div style="font-size:9.5px;color:var(--text3);font-family:'Courier New',monospace;margin-bottom:2px;text-transform:uppercase;letter-spacing:.5px;">Próximo Follow-Up</div>
       <div style="font-size:13px;font-weight:700;color:var(--accent)">${fmtDate(p.fuProx)}</div>`
    : `<div style="font-size:9.5px;color:var(--text3);font-family:'Courier New',monospace;margin-bottom:2px;text-transform:uppercase;letter-spacing:.5px;">Próximo Follow-Up</div>
       <div style="font-size:12px;color:var(--text3)">Não agendado</div>`;

  // Last log full detail
  if(lastLog){
    const ti = FU_TYPE_MAP[lastLog.tipo]||FU_TYPE_MAP.nota;
    const initials=(lastLog.resp||'?').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
    document.getElementById('pop-fu-last-wrap').innerHTML=`
      <div style="font-size:9.5px;color:var(--text3);font-family:'Courier New',monospace;margin-bottom:6px;text-transform:uppercase;letter-spacing:.5px;">Última Interação</div>
      <div style="display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid #bbf7d0;border-radius:7px;padding:10px 12px;">
        <div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff;flex-shrink:0;">${initials}</div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:7px;margin-bottom:5px;flex-wrap:wrap;">
            <span style="font-size:11.5px;font-weight:700;">${lastLog.resp||'—'}</span>
            <span style="font-size:10.5px;color:var(--text3);font-family:'Courier New',monospace;">${fmtDate(lastLog.data)}</span>
            <span class="fu-type ${ti.cls}" style="font-size:10px;">${ti.i} ${ti.l}</span>
          </div>
          <div style="font-size:13px;color:var(--text2);line-height:1.55;">${lastLog.desc||'—'}</div>
          ${lastLog.prox?`<div style="font-size:11px;color:var(--accent);font-family:'Courier New',monospace;margin-top:5px;">📅 Próximo agendado: ${fmtDate(lastLog.prox)}</div>`:''}
        </div>
      </div>`;
  } else {
    document.getElementById('pop-fu-last-wrap').innerHTML='';
  }

  // FU button
  document.getElementById('pop-fu-btn').textContent=logs.length?`💬 ${logs.length} FU · Histórico`:'+ Registrar FU';
  document.getElementById('pop-fu-btn').onclick=()=>{ document.getElementById('po-popup-overlay').classList.remove('open'); openFUModal(idx); };

  // Items
  const stItemOpts=(sel)=>Object.keys(ILST).map(s=>`<option value="${s}"${s===sel?' selected':''}>${ILST[s].l}</option>`).join('');
  document.getElementById('pop-items-tbody').innerHTML=(p.itens||[]).map((it,iIdx)=>`<tr>
    <td class="mono">${it.id||'—'}</td>
    <td class="mono">${it.cod||'—'}</td>
    <td style="min-width:200px;">${it.desc}</td>
    <td class="mono" style="text-align:right">${it.qtd}</td>
    <td><select class="st-sel ${it.st||'prazo'}" onchange="popupChangeItemStatus(${idx},${iIdx},this)" style="font-size:10.5px;padding:3px 6px;">${stItemOpts(it.st||'prazo')}</select></td>
  </tr>`).join('');

  // Obs
  const obsBox=document.getElementById('pop-obs-box');
  if(p.obs){ obsBox.textContent='💬 '+p.obs; obsBox.style.display='block'; } else obsBox.style.display='none';

  // Attachments in popup
  const attBox=document.getElementById('pop-attach-box');
  if(p.attachOCData||p.attachNFData){
    attBox.style.display='block';
    attBox.innerHTML=`<div style="font-size:10px;font-family:'Courier New',monospace;color:var(--text3);font-weight:700;margin-bottom:8px;text-transform:uppercase;letter-spacing:.8px;">Anexos</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      ${p.attachOCData?`<button class="attach-btn attach-btn-oc" onclick="openDocViewer(${idx},'oc')" style="padding:6px 12px;font-size:12px;">📄 Ordem de Compra<br><span style="font-weight:400;font-size:10px;">${p.attachOCName||''}</span></button><button onclick="removeAttach(${idx},'oc');document.getElementById('po-popup-overlay').classList.remove('open')" title="Remover OC" style="background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;cursor:pointer;border-radius:5px;padding:4px 8px;font-size:11px;font-weight:700;align-self:flex-start;">✕ Remover</button>`:''}
      ${p.attachNFData?`<button class="attach-btn attach-btn-nf" onclick="openDocViewer(${idx},'nf')" style="padding:6px 12px;font-size:12px;">🧾 Nota Fiscal<br><span style="font-weight:400;font-size:10px;">${p.attachNFName||''}</span></button><button onclick="removeAttach(${idx},'nf');document.getElementById('po-popup-overlay').classList.remove('open')" title="Remover NF" style="background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;cursor:pointer;border-radius:5px;padding:4px 8px;font-size:11px;font-weight:700;align-self:flex-start;">✕ Remover</button>`:''}
    </div>`;
  } else attBox.style.display='none';

  document.getElementById('pop-edit-btn').onclick=()=>{ document.getElementById('po-popup-overlay').classList.remove('open'); editPedidoFn(idx); };
  document.getElementById('po-popup-overlay').classList.add('open');
}

function popupBulkStatus(){
  const sel=document.getElementById('pop-bulk-st');
  const newSt=sel.value;
  if(!newSt){showToast('Selecione um status para aplicar.','warn');return;}
  if(popupCurrentIdx<0)return;
  const p=pedidos[popupCurrentIdx];
  p.itens.forEach(it=>it.st=newSt);
  // re-render items in popup
  const stItemOpts=(cur)=>Object.keys(ILST).map(s=>`<option value="${s}"${s===cur?' selected':''}>${ILST[s].l}</option>`).join('');
  document.querySelectorAll('#pop-items-tbody .st-sel').forEach((el,i)=>{
    el.value=newSt; el.className='st-sel '+newSt;
  });
  document.getElementById('pop-items-tbody').querySelectorAll('select').forEach((el)=>{
    el.value=newSt; el.className='st-sel '+newSt;
  });
  saveData();
  sel.value='';
  showToast(`✓ Todos os itens marcados como "${stLabel(newSt)}"!`,'success');
  // check if all entregue
  if(newSt==='entregue'&&p.status!=='entregue'){
    if(confirm('Todos os itens entregues. Marcar PO como Entregue Total?')){ p.status='entregue'; saveData(); renderTable(); document.getElementById('pop-status-badge').innerHTML=stHtml('entregue'); }
  }
}

// ── EMAIL DE COBRANÇA ────────────────────────────────────────
function sendEmailCobranca(idx){
  const p=pedidos[idx];
  const forn=fornecedores.find(f=>f.nome===p.forn)||{};
  const to=forn.email||'';
  const days=diffDays(p.dtent);
  const daysStr=days===null?'—':(days<0?`${Math.abs(days)} dia(s) de atraso`:(days===0?'entrega prevista para hoje':`${days} dia(s) restantes`));
  const logs=p.fuLog||[];
  const lastLog=logs.length?[...logs].sort((a,b)=>new Date(b.data)-new Date(a.data))[0]:null;



  const subject=encodeURIComponent(`[Cobrança] Pedido ${p.po} — Rivulis Nacional`);
  const body=encodeURIComponent(
`Prezado(a) ${p.forn},

Entramos em contato referente ao pedido abaixo, cujo prazo requer sua atenção.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ORDEM DE COMPRA: ${p.po}
Planta: ${p.planta||'—'}
Projeto(s): ${(p.projs||[]).join(', ')||'—'}
Valor Total: ${fmtMoney(p.valor)}
Data do Pedido: ${fmtDate(p.dtped)}
Previsão de Entrega: ${fmtDate(p.dtent)}
Situação: ${daysStr}
Status: ${stLabel(p.status)}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ITENS:
${(p.itens||[]).map(it=>`  - ${it.cod?'['+it.cod+'] ':''}${it.desc} (Qtd: ${it.qtd}) — ${stLabel(it.st||'prazo')}`).join('\n')}
${lastLog?`\nÚltimo Follow-Up: ${fmtDate(lastLog.data)} — ${lastLog.desc}`:''}${p.fuProx?`\nPróximo acompanhamento: ${fmtDate(p.fuProx)}`:''}
${p.obs?`\nObservações: ${p.obs}`:''}

Solicitamos gentilmente a confirmação do status de entrega ou posição atualizada do pedido.

Atenciosamente,
Rivulis Nacional — Gestão de Compras`
  );

  const mailto=`mailto:${to}?subject=${subject}&body=${body}`;
  window.location.href=mailto;
}

function popupChangeItemStatus(pedidoIdx,itemIdx,sel){
  pedidos[pedidoIdx].itens[itemIdx].st=sel.value;
  sel.className='st-sel '+sel.value;
  saveData();
  const p=pedidos[pedidoIdx];
  if(p.itens.every(i=>i.st==='entregue')&&p.status!=='entregue'){
    if(confirm('Todos os itens entregues. Marcar PO como Entregue Total?')){ p.status='entregue'; saveData(); renderTable(); document.getElementById('pop-status-badge').innerHTML=stHtml('entregue'); }
  }
}

function closePOPopup(e){ if(e.target===document.getElementById('po-popup-overlay')) document.getElementById('po-popup-overlay').classList.remove('open'); }

// ════════════════════════════════════════════════════════════
// FOLLOW-UP LOG
// ════════════════════════════════════════════════════════════
let fuCurrentIdx=-1;
const FU_TYPE_MAP={ ligacao:{l:'Ligação',cls:'ligacao',i:'📞'}, email:{l:'E-mail',cls:'email',i:'📧'}, whatsapp:{l:'WhatsApp',cls:'whatsapp',i:'💬'}, reuniao:{l:'Reunião',cls:'reuniao',i:'🤝'}, visita:{l:'Visita',cls:'visita',i:'🏭'}, nota:{l:'Nota',cls:'nota',i:'📝'} };

function openFUModal(idx){
  fuCurrentIdx=idx;
  const p=pedidos[idx];
  document.getElementById('fu-modal-title').textContent=`Follow-Up · ${p.po}`;
  document.getElementById('fu-modal-sub').textContent=`${p.forn} · ${(p.projs||[]).join(', ')}`;
  document.getElementById('fu-data').value=new Date().toISOString().slice(0,10);
  document.getElementById('fu-prox').value=p.fuProx||'';
  document.getElementById('fu-resp').value='';
  document.getElementById('fu-desc').value='';
  document.getElementById('fu-tipo').value='ligacao';
  renderFULog(idx);
  document.getElementById('modal-fu').classList.add('open');
}

function renderFULog(idx){
  const p=pedidos[idx];
  const logs=(p.fuLog||[]).slice().reverse();
  document.getElementById('fu-log-count').textContent=logs.length+' registro'+(logs.length!==1?'s':'');
  if(!logs.length){ document.getElementById('fu-log-body').innerHTML=`<div class="fu-empty"><div style="font-size:28px;margin-bottom:6px">📋</div><div style="font-size:12.5px;">Nenhum follow-up registrado.</div></div>`; return; }
  document.getElementById('fu-log-body').innerHTML=logs.map((entry,i)=>{
    const ti=FU_TYPE_MAP[entry.tipo]||FU_TYPE_MAP.nota;
    const initials=(entry.resp||'?').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
    const realIdx=logs.length-1-i;
    return`<div class="fu-entry">
      <div class="fu-av" title="${entry.resp||''}">${initials}</div>
      <div class="fu-entry-body">
        <div class="fu-entry-hdr">
          <span class="fu-entry-user">${entry.resp||'—'}</span>
          <span class="fu-entry-date">${fmtDate(entry.data)}</span>
          <span class="fu-type ${ti.cls}">${ti.i} ${ti.l}</span>
          <button onclick="deleteFUEntry(${idx},${realIdx})" style="margin-left:auto;background:none;border:none;cursor:pointer;color:var(--text3);font-size:12px;" title="Excluir">✕</button>
        </div>
        <div class="fu-entry-text">${entry.desc||'—'}</div>
        ${entry.prox?`<div class="fu-entry-next">📅 Próximo: ${fmtDate(entry.prox)}</div>`:''}
      </div>
    </div>`;
  }).join('');
}

function saveFUEntry(){
  if(fuCurrentIdx<0)return;
  const desc=document.getElementById('fu-desc').value.trim();
  if(!desc){showToast('Descreva o resultado.','warn');return;}
  const entry={ tipo:document.getElementById('fu-tipo').value, data:document.getElementById('fu-data').value||new Date().toISOString().slice(0,10), prox:document.getElementById('fu-prox').value, resp:document.getElementById('fu-resp').value.trim()||'Eu', desc, ts:new Date().toISOString() };
  const p=pedidos[fuCurrentIdx];
  if(!p.fuLog)p.fuLog=[];
  p.fuLog.push(entry);
  p.fuUlt=entry.data;
  if(entry.prox)p.fuProx=entry.prox;
  saveData(); renderTable(); renderFULog(fuCurrentIdx);
  document.getElementById('fu-desc').value=''; document.getElementById('fu-resp').value='';
  showToast('✓ Follow-up registrado!','success');
}

function deleteFUEntry(pedidoIdx,entryIdx){
  if(!confirm('Excluir este registro?'))return;
  pedidos[pedidoIdx].fuLog.splice(entryIdx,1);
  const logs=pedidos[pedidoIdx].fuLog;
  if(logs.length){ const s=[...logs].sort((a,b)=>new Date(b.data)-new Date(a.data)); pedidos[pedidoIdx].fuUlt=s[0].data; pedidos[pedidoIdx].fuProx=s[0].prox||pedidos[pedidoIdx].fuProx; } else { pedidos[pedidoIdx].fuUlt=''; }
  saveData(); renderTable(); renderFULog(pedidoIdx);
}

// ════════════════════════════════════════════════════════════
// FILE ATTACHMENTS — Base64 stored in localStorage
// ════════════════════════════════════════════════════════════
let attachOCFile=null, attachNFFile=null;
let attachOCData=null, attachNFData=null; // Base64 data URLs

function attachDrag(e,type){ e.preventDefault(); document.getElementById('attach-'+type+'-zone').style.borderColor='var(--accent)'; }
function attachDrop(e,type){ e.preventDefault(); document.getElementById('attach-'+type+'-zone').style.borderColor=''; const f=e.dataTransfer.files[0]; if(f)setAttachFile(f,type); }
function attachFile(e,type){ const f=e.target.files[0]; if(f)setAttachFile(f,type); }

function setAttachFile(file,type){
  const allowedTypes=['application/pdf','image/jpeg','image/jpg','image/png'];
  if(!allowedTypes.includes(file.type)){ showToast('Formato inválido. Use PDF, JPG ou PNG.','warn'); return; }
  const maxSize=8*1024*1024; // 8MB limit
  if(file.size>maxSize){ showToast('Arquivo muito grande. Limite: 8 MB.','warn'); return; }

  const reader=new FileReader();
  reader.onload=ev=>{
    const dataUrl=ev.target.result;
    const displaySize=file.size>1024*1024?(file.size/1024/1024).toFixed(1)+' MB':(file.size/1024).toFixed(0)+' KB';
    const listEl=document.getElementById('attach-'+type+'-list');
    listEl.innerHTML=`<div class="attach-item">
      <span style="font-size:15px">${file.type==='application/pdf'?'📄':'🖼'}</span>
      <span class="file-name">${file.name}</span>
      <span class="file-size">${displaySize}</span>
      <button style="background:none;border:none;cursor:pointer;color:var(--accent);font-size:11px;font-weight:700;" onclick="previewAttach('${type}')">👁 Ver</button>
      <button style="background:none;border:none;cursor:pointer;color:var(--danger);font-size:12px;" onclick="clearAttach('${type}')">✕</button>
    </div>`;
    if(type==='oc'){ attachOCFile=file; attachOCData=dataUrl; }
    else { attachNFFile=file; attachNFData=dataUrl; }
  };
  reader.readAsDataURL(file);
}

function previewAttach(type){
  const data = type==='oc' ? attachOCData : attachNFData;
  const name = type==='oc' ? attachOCFile?.name : attachNFFile?.name;
  if(!data){ showToast('Nenhum arquivo carregado ainda.','warn'); return; }
  showDocViewer(data, name, type==='oc'?'Ordem de Compra':'Nota Fiscal', '');
}

function clearAttach(type){
  document.getElementById('attach-'+type+'-list').innerHTML='';
  if(type==='oc'){ attachOCFile=null; attachOCData=null; }
  else { attachNFFile=null; attachNFData=null; }
}

// ── DOCUMENT VIEWER ─────────────────────────────────────────
function removeAttach(pedidoIdx, type){
  const p=pedidos[pedidoIdx];
  if(!confirm(`Remover o anexo de ${type==='oc'?'Ordem de Compra':'Nota Fiscal'}?`)) return;
  if(type==='oc'){ p.attachOCData=null; p.attachOCName=''; }
  else { p.attachNFData=null; p.attachNFName=''; }
  saveData();
  renderTable();
  showToast(`✓ Anexo removido.`, 'success');
}
function openDocViewer(pedidoIdx, type){
  const p = pedidos[pedidoIdx];
  const data = type==='oc' ? p.attachOCData : p.attachNFData;
  const name = type==='oc' ? (p.attachOCName||'Ordem de Compra') : (p.attachNFName||'Nota Fiscal');
  const label = type==='oc' ? 'Ordem de Compra' : 'Nota Fiscal';
  if(!data){ showToast('Arquivo não encontrado.','warn'); return; }
  showDocViewer(data, name, label, p.po);
}

function showDocViewer(dataUrl, fileName, label, po){
  document.getElementById('doc-viewer-title').textContent = label;
  document.getElementById('doc-viewer-subtitle').textContent = po ? `${po} · ${fileName}` : fileName;
  document.getElementById('doc-viewer-meta').textContent = fileName;

  // Download link
  const dlLink = document.getElementById('doc-viewer-download');
  dlLink.href = dataUrl;
  dlLink.download = fileName;

  // Render content
  const body = document.getElementById('doc-viewer-body');
  const isPDF = dataUrl.startsWith('data:application/pdf') || fileName?.toLowerCase().endsWith('.pdf');
  const isImage = dataUrl.startsWith('data:image/');

  if(isPDF){
    body.innerHTML = `<iframe src="${dataUrl}" style="width:100%;height:100%;border:none;"></iframe>`;
  } else if(isImage){
    body.innerHTML = `<img src="${dataUrl}" alt="${label}" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:4px;margin:16px;">`;
  } else {
    body.innerHTML = `<div style="color:#9ca3af;font-size:13px;text-align:center;padding:40px"><div style="font-size:40px;margin-bottom:12px">📎</div><div>Formato não visualizável no navegador.</div><div style="margin-top:10px"><a href="${dataUrl}" download="${fileName}" style="color:#2563eb">⬇ Baixar arquivo</a></div></div>`;
  }

  document.getElementById('doc-viewer-overlay').classList.add('open');
}

function closeDocViewer(e){
  if(e.target===document.getElementById('doc-viewer-overlay'))
    document.getElementById('doc-viewer-overlay').classList.remove('open');
}

// ════════════════════════════════════════════════════════════
// PROJ ROWS
// ════════════════════════════════════════════════════════════
// PROJ ROWS + INLINE NEW PROJECT
// ════════════════════════════════════════════════════════════
function projOpts(sel=''){
  return projetos.map(p=>`<option value="${p.nome}"${p.nome===sel?' selected':''}>${p.nome}</option>`).join('');
}

function refreshAllProjSelects(){
  document.querySelectorAll('#proj-rows .proj-row datalist').forEach(dl=>{
    dl.innerHTML=projetos.map(p=>`<option value="${p.nome}">`).join('');
  });
}

function addProjRow(sel=''){
  const id='pr-'+Date.now()+Math.random().toString(36).slice(2);
  const dlId='dl-'+id;
  const div=document.createElement('div'); div.className='proj-row'; div.id=id;
  div.innerHTML=`<span style="font-size:10px;font-family:'Courier New',monospace;color:var(--text3);font-weight:600;flex-shrink:0;">Projeto</span>
    <input class="form-input proj-input" list="${dlId}" placeholder="Digite ou selecione..." value="${sel||''}" autocomplete="off" style="flex:1;min-width:0;">
    <datalist id="${dlId}">${projetos.map(p=>`<option value="${p.nome}">`).join('')}</datalist>
    <button class="btn btn-danger btn-xs" onclick="removeProjRow('${id}')">✕</button>`;
  document.getElementById('proj-rows').appendChild(div);
}

function removeProjRow(id){
  if(document.getElementById('proj-rows').children.length<=1){alert('Mantenha ao menos um projeto.');return;}
  document.getElementById(id)?.remove();
}

function getProjsModal(){ return[...document.getElementById('proj-rows').querySelectorAll('input.proj-input')].map(i=>i.value.trim()).filter(Boolean); }

function toggleInlineProj(){
  const panel=document.getElementById('inline-proj');
  const lbl=document.getElementById('inline-proj-btn-label');
  const open=panel.classList.toggle('open');
  lbl.textContent=open?'✕ Fechar':'+ Novo Projeto';
  if(open) setTimeout(()=>document.getElementById('ip-nome')?.focus(),100);
}

function saveInlineProj(){
  const nome=document.getElementById('ip-nome').value.trim();
  if(!nome){showToast('Informe o nome do projeto.','warn');return;}
  if(projetos.some(p=>p.nome.toLowerCase()===nome.toLowerCase())){
    showToast('Projeto já existe. Selecione-o na lista.','warn');
    document.getElementById('ip-nome').value='';
    document.getElementById('inline-proj').classList.remove('open');
    document.getElementById('inline-proj-btn-label').textContent='+ Novo Projeto';
    refreshAllProjSelects();
    // set last proj-row to this project
    const selects=document.querySelectorAll('#proj-rows .proj-row select');
    if(selects.length) selects[selects.length-1].value=projetos.find(p=>p.nome.toLowerCase()===nome.toLowerCase())?.nome||'';
    return;
  }
  projetos.push({nome});
  saveData();
  refreshAllProjSelects();
  // If there are only empty rows, set the last one to the new project
  const rows=document.getElementById('proj-rows').children;
  if(rows.length>0){
    const lastInp=rows[rows.length-1].querySelector('input.proj-input');
    if(lastInp) lastInp.value=nome;
  } else {
    addProjRow(nome);
  }
  document.getElementById('ip-nome').value='';
  document.getElementById('inline-proj').classList.remove('open');
  document.getElementById('inline-proj-btn-label').textContent='+ Novo Projeto';
  showToast(`✓ Projeto "${nome}" criado e selecionado!`,'success');
}

// ════════════════════════════════════════════════════════════
// ITEM ROWS
// ════════════════════════════════════════════════════════════
const IT_OPTS=Object.entries(ILST).map(([v,d])=>`<option value="${v}">${d.l}</option>`).join('');
let itemCount=0;
function addItemRow(item={}){
  const idx=document.getElementById('items-tbody').children.length+1;
  const id='it-'+(itemCount++);
  const tr=document.createElement('tr'); tr.id=id;
  const stSel=Object.keys(ILST).map(s=>`<option value="${s}"${s===(item.st||'prazo')?' selected':''}>${ILST[s].l}</option>`).join('');
  tr.innerHTML=`
    <td><input class="form-input item-id" type="text" value="${item.id!==undefined?item.id:idx}" style="width:44px;text-align:center;font-family:'Courier New',monospace;font-size:11.5px;padding:4px 5px"></td>
    <td><input class="form-input item-cod" type="text" placeholder="COD-001" value="${escHtml(item.cod||'')}" style="font-family:'Courier New',monospace;font-size:11.5px"></td>
    <td><input class="form-input item-desc" placeholder="Descrição..." value="${escHtml(item.desc||'')}"></td>
    <td><input class="form-input item-qtd" type="number" min="1" value="${item.qtd||1}" style="text-align:right;width:60px"></td>
    <td><select class="form-input item-st" style="font-size:11.5px;padding:4px 7px">${stSel}</select></td>
    <td><button class="btn btn-danger btn-xs" onclick="removeItemRow('${id}')">✕</button></td>`;
  document.getElementById('items-tbody').appendChild(tr);
}
function removeItemRow(id){ if(document.getElementById('items-tbody').children.length<=1){alert('Mantenha ao menos um item.');return;} document.getElementById(id)?.remove(); }
function getItemsModal(){ return[...document.querySelectorAll('#items-tbody tr')].map(tr=>({ id:tr.querySelector('.item-id')?.value||'', cod:tr.querySelector('.item-cod')?.value||'', desc:tr.querySelector('.item-desc')?.value||'', qtd:parseFloat(tr.querySelector('.item-qtd')?.value)||1, st:tr.querySelector('.item-st')?.value||'prazo', })).filter(i=>i.desc); }

// ════════════════════════════════════════════════════════════
// FORNECEDOR SELECT / INLINE
// ════════════════════════════════════════════════════════════
function populateFornSelect(sel=''){
  const dl=document.getElementById('forn-datalist');
  if(dl) dl.innerHTML=fornecedores.map(f=>`<option value="${f.nome}">`).join('');
  if(sel){
    const inp=document.getElementById('f-forn-input'); if(inp) inp.value=sel;
    const hid=document.getElementById('f-forn'); if(hid) hid.value=sel;
  }
}
function syncFornInput(){
  const v=(document.getElementById('f-forn-input')?.value||'').trim();
  const hid=document.getElementById('f-forn'); if(hid) hid.value=v;
}
function toggleInlineForn(){
  const panel=document.getElementById('inline-forn'); const lbl=document.getElementById('inline-forn-btn-label');
  const open=panel.classList.toggle('open'); lbl.textContent=open?'✕ Fechar':'+ Novo Fornecedor';
}
function saveInlineForn(){
  const nome=document.getElementById('if-nome').value.trim();
  if(!nome){alert('Informe a razão social.');return;}
  const f={cnpj:document.getElementById('if-cnpj').value,nome,cont:document.getElementById('if-cont').value,email:document.getElementById('if-email').value,cat:document.getElementById('if-cat').value};
  fornecedores.push(f); saveData(); populateFornSelect(nome);
  const fi=document.getElementById('f-forn-input'); if(fi) fi.value=nome;
  ['if-cnpj','if-nome','if-cont','if-email'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('inline-forn').classList.remove('open'); document.getElementById('inline-forn-btn-label').textContent='+ Novo Fornecedor';
}

// ════════════════════════════════════════════════════════════
// NAV
// ════════════════════════════════════════════════════════════
const VIEWS=['pedidos','projetos','fornecedores','calendario','alertas','relatorio'];
function setNav(el,view){
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  el.classList.add('active');
  const titles={pedidos:'Follow-Up de Pedidos',projetos:'Projetos',fornecedores:'Fornecedores',calendario:'Calendário de Entregas',alertas:'Alertas de Follow-Up',relatorio:'Relatório Gerencial'};
  document.getElementById('page-title').textContent=titles[view]||view;
  const btn=document.getElementById('btn-add');
  const addL={pedidos:'+ Nova Ordem',projetos:'+ Novo Projeto',fornecedores:'+ Novo Fornecedor'};
  if(addL[view]){btn.style.display='';btn.textContent=addL[view];btn.onclick=()=>openModal(view==='pedidos'?null:view);}
  else btn.style.display='none';
  VIEWS.forEach(v=>document.getElementById('view-'+v)?.classList.toggle('hidden',v!==view));
  if(view==='projetos')renderProjetos();
  if(view==='fornecedores')renderFornecedores();
  if(view==='calendario')renderCalendar();
  if(view==='alertas')renderAlertas();
  if(view==='relatorio')renderRelatorio(currentRelTab);
  if(view==='pedidos')renderTable();
}
function filterStatus(s,el){ currentFilter=s; document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active')); el.classList.add('active'); renderTable(); }

// ════════════════════════════════════════════════════════════
// MODAL OPEN / CLOSE
// ════════════════════════════════════════════════════════════
function openModal(type){
  if(type==='projeto'){
    editProjIdx=-1; document.getElementById('modal-proj-title').textContent='Novo Projeto';
    document.getElementById('p-nome').value='';
    document.getElementById('modal-projeto').classList.add('open'); return;
  }
  if(type==='fornecedor'){
    editFornIdx=-1; document.getElementById('modal-forn-title').textContent='Novo Fornecedor';
    ['fn-cnpj','fn-nome','fn-cont','fn-email','fn-tel'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('modal-fornecedor').classList.add('open'); return;
  }
  // PEDIDO
  editIndex=-1;
  document.getElementById('modal-pedido-title').textContent='Nova Ordem de Compra';
  ['f-req','f-po','f-reclamacao','f-valor','f-dtent','f-fu-ult','f-fu-prox'].forEach(id=>{const e=document.getElementById(id);if(e)e.value='';});
  const fsiEl=document.getElementById('f-sem-req'); if(fsiEl){fsiEl.checked=false;}
  const freqEl=document.getElementById('f-req'); if(freqEl) freqEl.disabled=false;
  const ftiEl=document.getElementById('f-planta'); if(ftiEl) ftiEl.value='';
  const ftoEl=document.getElementById('f-tipo'); if(ftoEl) ftoEl.value='venda';
  const frgEl=document.getElementById('f-rec-group'); if(frgEl) frgEl.style.display='none';
  document.getElementById('f-status').value='prazo';
  document.getElementById('f-dtped').value=new Date().toISOString().slice(0,10);
  const finpEl=document.getElementById('f-forn-input'); if(finpEl) finpEl.value='';
  const fhidEl=document.getElementById('f-forn'); if(fhidEl) fhidEl.value='';
  document.getElementById('proj-rows').innerHTML='';
  document.getElementById('items-tbody').innerHTML='';
  document.getElementById('inline-forn').classList.remove('open');
  document.getElementById('inline-forn-btn-label').textContent='+ Novo Fornecedor';
  document.getElementById('inline-proj').classList.remove('open');
  document.getElementById('inline-proj-btn-label').textContent='+ Novo Projeto';
  if(document.getElementById('ip-nome')) document.getElementById('ip-nome').value='';
  document.getElementById('csv-import-panel').classList.remove('open');
  document.getElementById('csv-toggle-btn').textContent='📂 Importar CSV';
  document.getElementById('attach-oc-list').innerHTML='';
  document.getElementById('attach-nf-list').innerHTML='';
  attachOCFile=null; attachNFFile=null; attachOCData=null; attachNFData=null;
  csvReset(); populateFornSelect(); addProjRow(); addItemRow();
  document.getElementById('modal-pedido').classList.add('open');
}
function closeModal(id){ document.getElementById(id).classList.remove('open'); }

// ════════════════════════════════════════════════════════════
// SAVE
// ════════════════════════════════════════════════════════════
function savePedido(){
  const projs=getProjsModal(), itens=getItemsModal();
  const forn=(document.getElementById('f-forn-input')?.value||document.getElementById('f-forn')?.value||'').trim();
  const planta=document.getElementById('f-planta').value;
  const tipo=document.getElementById('f-tipo')?.value||'venda';
  if(!projs.length){alert('Adicione ao menos um projeto.');return;}
  if(!planta){alert('Selecione a Planta.');return;}
  if(!forn){alert('Informe o fornecedor.');return;}
  if(!itens.length){alert('Adicione ao menos um item.');return;}
  if(tipo==='reclamacao'&&!(document.getElementById('f-reclamacao')?.value||'').trim()){alert('Informe o número da reclamação.');return;}
  const semReq=document.getElementById('f-sem-req')?.checked||false;
  const p={
    po:document.getElementById('f-po').value||`PO-${new Date().getFullYear()}-${String(pedidos.length+1).padStart(3,'0')}`,
    req:semReq?'SEM REQUISIÇÃO':(document.getElementById('f-req')?.value||''),
    planta, projs, forn, itens, tipo,
    reclamacao:tipo==='reclamacao'?(document.getElementById('f-reclamacao')?.value||''):'',
    dtped:document.getElementById('f-dtped').value,
    dtent:document.getElementById('f-dtent').value,
    status:document.getElementById('f-status').value,
    valor:parseFloat(document.getElementById('f-valor').value)||0,
    obs:'',
    fuUlt:document.getElementById('f-fu-ult').value,
    fuProx:document.getElementById('f-fu-prox').value,
    fuLog:editIndex>=0?(pedidos[editIndex].fuLog||[]):[],
    attachOCName:attachOCData?(attachOCFile?.name||'oc'):(editIndex>=0?pedidos[editIndex].attachOCName||'':''),
    attachOCData:attachOCData||(editIndex>=0?pedidos[editIndex].attachOCData||null:null),
    attachNFName:attachNFData?(attachNFFile?.name||'nf'):(editIndex>=0?pedidos[editIndex].attachNFName||'':''),
    attachNFData:attachNFData||(editIndex>=0?pedidos[editIndex].attachNFData||null:null),
  };
  if(editIndex>=0)pedidos[editIndex]=p; else pedidos.push(p);
  closeModal('modal-pedido'); saveData(); renderTable();
}

function saveProjeto(){
  const nome=document.getElementById('p-nome').value.trim();
  if(!nome){alert('Informe o nome.');return;}
  const obj={nome};
  if(editProjIdx>=0)projetos[editProjIdx]=obj; else projetos.push(obj);
  saveData(); closeModal('modal-projeto'); renderProjetos();
}

function saveFornecedor(){
  const obj={cnpj:document.getElementById('fn-cnpj').value,nome:document.getElementById('fn-nome').value,cont:document.getElementById('fn-cont').value,email:document.getElementById('fn-email').value,cat:document.getElementById('fn-cat').value};
  if(!obj.nome){alert('Informe a razão social.');return;}
  if(editFornIdx>=0)fornecedores[editFornIdx]=obj; else fornecedores.push(obj);
  saveData(); closeModal('modal-fornecedor'); renderFornecedores();
}

// ════════════════════════════════════════════════════════════
// EDIT
// ════════════════════════════════════════════════════════════
function editPedidoFn(i){
  editIndex=i; const p=pedidos[i];
  document.getElementById('modal-pedido-title').textContent='Editar Ordem — '+p.po;
  document.getElementById('f-po').value=p.po;
  const semReqE=p.req==='SEM REQUISIÇÃO';
  const freqE=document.getElementById('f-req'); if(freqE){freqE.value=semReqE?'':(p.req||'');freqE.disabled=semReqE;}
  const fsemE=document.getElementById('f-sem-req'); if(fsemE) fsemE.checked=semReqE;
  document.getElementById('f-planta').value=p.planta||'';
  const ftiE=document.getElementById('f-tipo'); if(ftiE) ftiE.value=p.tipo||'venda';
  const frgE=document.getElementById('f-rec-group'); if(frgE) frgE.style.display=(p.tipo==='reclamacao')?'block':'none';
  const frecE=document.getElementById('f-reclamacao'); if(frecE) frecE.value=p.reclamacao||'';
  document.getElementById('f-status').value=p.status;
  document.getElementById('f-dtped').value=p.dtped;
  document.getElementById('f-dtent').value=p.dtent;
  document.getElementById('f-valor').value=p.valor||'';
  document.getElementById('f-fu-ult').value=p.fuUlt||'';
  document.getElementById('f-fu-prox').value=p.fuProx||'';
  document.getElementById('inline-forn').classList.remove('open');
  document.getElementById('inline-forn-btn-label').textContent='+ Novo Fornecedor';
  document.getElementById('inline-proj').classList.remove('open');
  document.getElementById('inline-proj-btn-label').textContent='+ Novo Projeto';
  if(document.getElementById('ip-nome')) document.getElementById('ip-nome').value='';
  document.getElementById('csv-import-panel').classList.remove('open');
  document.getElementById('csv-toggle-btn').textContent='📂 Importar CSV';
  document.getElementById('attach-oc-list').innerHTML='';
  document.getElementById('attach-nf-list').innerHTML='';
  attachOCFile=null; attachNFFile=null; attachOCData=null; attachNFData=null;
  if(p.attachOCData){
    attachOCData=p.attachOCData; attachOCFile={name:p.attachOCName||'oc'};
    document.getElementById('attach-oc-list').innerHTML=`<div class="attach-item"><span style="font-size:15px">${(p.attachOCName||'').endsWith('.pdf')?'📄':'🖼'}</span><span class="file-name">${p.attachOCName||'Ordem de Compra'}</span><button style="background:none;border:none;cursor:pointer;color:var(--accent);font-size:11px;font-weight:700;" onclick="previewAttach('oc')">👁 Ver</button><button style="background:none;border:none;cursor:pointer;color:var(--danger);font-size:12px;" onclick="clearAttach('oc')">✕</button></div>`;
  }
  if(p.attachNFData){
    attachNFData=p.attachNFData; attachNFFile={name:p.attachNFName||'nf'};
    document.getElementById('attach-nf-list').innerHTML=`<div class="attach-item"><span style="font-size:15px">${(p.attachNFName||'').endsWith('.pdf')?'📄':'🖼'}</span><span class="file-name">${p.attachNFName||'Nota Fiscal'}</span><button style="background:none;border:none;cursor:pointer;color:var(--accent);font-size:11px;font-weight:700;" onclick="previewAttach('nf')">👁 Ver</button><button style="background:none;border:none;cursor:pointer;color:var(--danger);font-size:12px;" onclick="clearAttach('nf')">✕</button></div>`;
  }
  csvReset();
  document.getElementById('proj-rows').innerHTML='';
  (p.projs||[]).forEach(n=>addProjRow(n));
  if(!p.projs?.length)addProjRow();
  populateFornSelect(p.forn);
  const fiE=document.getElementById('f-forn-input'); if(fiE) fiE.value=p.forn||'';
  document.getElementById('items-tbody').innerHTML='';
  (p.itens||[]).forEach(it=>addItemRow(it));
  if(!p.itens?.length)addItemRow();
  document.getElementById('modal-pedido').classList.add('open');
}

function editProjetoFn(i){ editProjIdx=i; document.getElementById('p-nome').value=projetos[i].nome; document.getElementById('modal-proj-title').textContent='Editar Projeto'; document.getElementById('modal-projeto').classList.add('open'); }
function editFornecedorFn(i){ editFornIdx=i; const f=fornecedores[i]; ['fn-cnpj','fn-nome','fn-cont','fn-email','fn-tel'].forEach(id=>{ const key=id.replace('fn-',''); const el=document.getElementById(id); if(el)el.value=f[key]||''; }); document.getElementById('fn-cat').value=f.cat||'Materiais'; document.getElementById('modal-forn-title').textContent='Editar Fornecedor'; document.getElementById('modal-fornecedor').classList.add('open'); }

// ════════════════════════════════════════════════════════════
// DELETE
// ════════════════════════════════════════════════════════════
function delPedido(i){ if(confirm('Excluir este pedido?')){ pedidos.splice(i,1); saveData(); renderTable(); } }
function delProjeto(i){ if(confirm('Excluir projeto?')){ projetos.splice(i,1); saveData(); renderProjetos(); } }
function delFornecedor(i){ if(confirm('Excluir fornecedor?')){ fornecedores.splice(i,1); saveData(); renderFornecedores(); } }

document.querySelectorAll('.modal-overlay').forEach(o=>{ o.addEventListener('click',e=>{ if(e.target===o)o.classList.remove('open'); }); });

// ════════════════════════════════════════════════════════════
// CSV IMPORT
// ════════════════════════════════════════════════════════════
let csvParsedRows=[];
function toggleCsvPanel(){ const p=document.getElementById('csv-import-panel'); const b=document.getElementById('csv-toggle-btn'); const open=p.classList.toggle('open'); b.textContent=open?'✕ Fechar':'📂 Importar CSV'; if(!open)csvReset(); }
function setCsvTab(tab,el){ document.querySelectorAll('.csv-tab').forEach(t=>t.classList.remove('active')); el.classList.add('active'); document.getElementById('csv-body-upload').classList.toggle('hidden',tab!=='upload'); document.getElementById('csv-body-paste').classList.toggle('hidden',tab!=='paste'); csvReset(); }
function csvDragOver(e){ e.preventDefault(); document.getElementById('csv-drop-zone').classList.add('dragover'); }
function csvDragLeave(){ document.getElementById('csv-drop-zone').classList.remove('dragover'); }
function csvDrop(e){ e.preventDefault(); document.getElementById('csv-drop-zone').classList.remove('dragover'); const f=e.dataTransfer.files[0]; if(f)csvReadFile(f); }
function csvFileSelected(e){ const f=e.target.files[0]; if(f)csvReadFile(f); }
function csvReadFile(file){ if(!file.name.match(/\.(csv|txt)$/i)){csvShowError('Formato inválido.');return;} const r=new FileReader(); r.onload=ev=>csvParseText(ev.target.result); r.readAsText(file,'UTF-8'); }
function csvParsePaste(){ const t=document.getElementById('csv-paste-area').value; if(t.trim())csvParseText(t); else csvReset(); }

function csvParseText(raw){
  csvShowError(''); csvParsedRows=[];
  const lines=raw.trim().split(/\r?\n/).filter(l=>l.trim());
  if(lines.length<2){csvShowError('Mínimo: cabeçalho + 1 linha.');return;}
  const delim=lines[0].includes(';')?';':',';
  const headers=lines[0].split(delim).map(h=>h.trim().toUpperCase().replace(/^"|"$/g,''));
  const findCol=(...names)=>{for(const n of names){const i=headers.findIndex(h=>h===n||h.includes(n));if(i>=0)return i;}return -1;};
  const iID=findCol('ID'); const iCOD=findCol('CÓDIGO','CODIGO','COD'); const iDESC=findCol('DESCRIÇÃO','DESCRICAO','DESC'); const iQTD=findCol('QUANTIDADE','QTD','QT'); const iST=findCol('STATUS');
  if(iDESC<0){csvShowError('Coluna DESCRIÇÃO não encontrada.');return;}
  if(iQTD<0){csvShowError('Coluna QUANTIDADE não encontrada.');return;}
  const stMap={'dentro do prazo':'prazo','no prazo':'prazo','prazo':'prazo','faturado':'faturado','entregue parcial':'parcial','parcial':'parcial','atrasado':'atrasado','entregue total':'entregue','entregue':'entregue','cancelado':'cancelado'};
  const errors=[];
  for(let i=1;i<lines.length;i++){
    const cols=splitCSV(lines[i],delim); const get=idx=>(idx>=0&&idx<cols.length)?cols[idx].trim().replace(/^"|"$/g,''):'';
    const desc=get(iDESC); const qtdRaw=get(iQTD).replace(',','.'); const qtd=parseFloat(qtdRaw);
    if(!desc){errors.push(`Linha ${i+1}: descrição vazia.`);continue;}
    if(isNaN(qtd)||qtd<=0){errors.push(`Linha ${i+1}: quantidade inválida.`);continue;}
    let st=get(iST).toLowerCase().trim(); st=stMap[st]||'prazo';
    csvParsedRows.push({id:get(iID)||String(i),cod:get(iCOD)||'',desc,qtd,st});
  }
  if(errors.length)csvShowError(errors.slice(0,5).join('<br>'));
  if(csvParsedRows.length>0)csvRenderPreview();
  else if(!errors.length)csvShowError('Nenhuma linha válida.');
}

function splitCSV(line,delim){ const r=[]; let cur='',inQ=false; for(const c of line){if(c==='"')inQ=!inQ;else if(c===delim&&!inQ){r.push(cur);cur='';}else cur+=c;} r.push(cur); return r; }

function csvRenderPreview(){
  const stColors={prazo:'var(--warn)',faturado:'var(--accent)',parcial:'var(--purple)',atrasado:'var(--danger)',entregue:'var(--accent3)',cancelado:'var(--text3)'};
  document.getElementById('csv-count').textContent=csvParsedRows.length;
  document.getElementById('csv-import-count').textContent=csvParsedRows.length;
  document.getElementById('csv-preview-body').innerHTML=csvParsedRows.slice(0,30).map(r=>`<tr><td>${r.id}</td><td class="mono">${r.cod||'—'}</td><td>${r.desc}</td><td>${r.qtd}</td><td style="color:${stColors[r.st]||'var(--text2)'};font-size:10.5px;font-weight:700">${stLabel(r.st)}</td></tr>`).join('');
  if(csvParsedRows.length>30)document.getElementById('csv-preview-body').innerHTML+=`<tr><td colspan="5" style="text-align:center;color:var(--text3);font-size:10.5px;">…e mais ${csvParsedRows.length-30}</td></tr>`;
  document.getElementById('csv-preview').classList.add('show');
  document.getElementById('csv-import-btn').style.display='inline-flex';
}

function applyCSVImport(){
  if(!csvParsedRows.length)return;
  const existing=[...document.querySelectorAll('#items-tbody tr')];
  const isEmpty=existing.length===1&&!existing[0].querySelector('.item-desc')?.value;
  if(isEmpty)document.getElementById('items-tbody').innerHTML='';
  csvParsedRows.forEach(r=>addItemRow({id:r.id,cod:r.cod,desc:r.desc,qtd:r.qtd,st:r.st}));
  toggleCsvPanel(); csvReset();
}

function csvReset(){
  csvParsedRows=[];
  document.getElementById('csv-preview').classList.remove('show');
  document.getElementById('csv-import-btn').style.display='none';
  document.getElementById('csv-err').classList.remove('show');
  document.getElementById('csv-err').innerHTML='';
  document.getElementById('csv-count').textContent='0';
  const pa=document.getElementById('csv-paste-area'); if(pa)pa.value='';
  const inp=document.querySelector('#csv-drop-zone input[type=file]'); if(inp)inp.value='';
}
function csvShowError(msg){ const el=document.getElementById('csv-err'); if(msg){el.innerHTML='⚠ '+msg;el.classList.add('show');}else el.classList.remove('show'); }
function downloadTemplate(){
  const csv=['ID;CÓDIGO;DESCRIÇÃO;QUANTIDADE;STATUS','1;MAT-001;Chapa de aço carbono 6mm;20;prazo','2;MAT-002;Perfil U 50×30mm 6m;40;prazo','3;EQ-001;Válvula de segurança 2";3;faturado'].join('\r\n');
  const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='modelo_itens.csv'; a.click(); URL.revokeObjectURL(url);
}

// ════════════════════════════════════════════════════════════
// TOAST
// ════════════════════════════════════════════════════════════
function showToast(msg,type='success'){
  const colors={success:'#059669',warn:'#d97706',danger:'#dc2626'};
  const t=document.createElement('div');
  t.style.cssText=`position:fixed;bottom:50px;right:18px;z-index:999;background:#fff;border:1px solid var(--border);border-left:4px solid ${colors[type]||colors.success};border-radius:8px;padding:10px 15px;font-size:12.5px;font-weight:600;box-shadow:0 4px 16px rgba(0,0,0,.12);max-width:300px;`;
  t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),3000);
}

// ════════════════════════════════════════════════════════════
// INIT
// ════════════════════════════════════════════════════════════
(function init(){
  loadData();
  const now=new Date();
  document.getElementById('topbar-date').textContent=now.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short',year:'numeric'});
  calYear=now.getFullYear(); calMonth=now.getMonth();
  renderTable();
  setInterval(()=>{ if(pedidos.length||projetos.length||fornecedores.length)saveData(); },5*60*1000);
  window.addEventListener('beforeunload',()=>{ try{ localStorage.setItem(STORE_KEY,JSON.stringify({projetos,fornecedores,pedidos,_savedAt:new Date().toISOString(),_version:'2.0'})); }catch(e){} });
  document.addEventListener('keydown',e=>{ if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();forceSave();} });
})();