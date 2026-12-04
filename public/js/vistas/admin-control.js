/**
 * Panel de control admin: resumen, leads, órdenes, usuarios/matriculados.
 */
const adminControlState = { loaded: false, tab: 'resumen', data: null, pages: { leads:1, orders:1, users:1, enrollments:1, audit:1 } };

function acEsc(v){ return (typeof lxEscape==='function'?lxEscape:String)(v==null?'':v); }
function acFmtDate(v){ if(!v) return '—'; try { return new Date(v).toLocaleString('es-CO'); } catch { return String(v); } }
function acBadge(text, cls=''){ return `<span class="ac-badge ${cls}">${acEsc(text)}</span>`; }
function acPager(key, total, page, limit) {
  const pages = Math.max(1, Math.ceil((total||0)/(limit||50)));
  if (pages <= 1) return '';
  return `<div class="ac-pager"><button class="btn btn-outline btn-sm" type="button" data-action="admin-page" data-key="${key}" data-page="${Math.max(1,page-1)}" ${page<=1?'disabled':''}>Anterior</button><span>Página ${page} de ${pages} (${total})</span><button class="btn btn-outline btn-sm" type="button" data-action="admin-page" data-key="${key}" data-page="${Math.min(pages,page+1)}" ${page>=pages?'disabled':''}>Siguiente</button></div>`;
}

async function loadAdminControl() {
  const notice = document.getElementById('adminControlNotice');
  if (notice) { notice.textContent = 'Cargando datos...'; notice.className = 'admin-notice'; }
  try {
    const p = adminControlState.pages;
    const leadQ = encodeURIComponent(adminControlState.leadQ || '');
    const leadEstado = encodeURIComponent(adminControlState.leadEstado || '');
    const [dash, leads, orders, users, enrollments, audit] = await Promise.all([
      apiFetch('/admin/dashboard'),
      apiFetch(`/admin/leads?page=${p.leads}&limit=50&q=${leadQ}&estado=${leadEstado}`),
      apiFetch(`/admin/orders?page=${p.orders}&limit=50`),
      apiFetch(`/admin/users?page=${p.users}&limit=50`),
      apiFetch(`/admin/enrollments?page=${p.enrollments}&limit=50`),
      apiFetch(`/admin/audit?page=${p.audit}&limit=50`).catch(() => ({ audit: [], total:0, page:1, limit:50 })),
    ]);
    adminControlState.data = {
      dash,
      leads: leads.leads||[], leadsTotal: leads.total||0, leadsPage: leads.page||1, leadsLimit: leads.limit||50,
      orders: orders.orders||[], ordersTotal: orders.total||0, ordersPage: orders.page||1, ordersLimit: orders.limit||50,
      users: users.users||[], usersTotal: users.total||0, usersPage: users.page||1, usersLimit: users.limit||50,
      enrollments: enrollments.enrollments||[], enrollmentsTotal: enrollments.total||0, enrollmentsPage: enrollments.page||1, enrollmentsLimit: enrollments.limit||50,
      audit: audit.audit||[], auditTotal: audit.total||0, auditPage: audit.page||1, auditLimit: audit.limit||50,
    };
    adminControlState.loaded = true;
    if (notice) { notice.textContent = 'Datos actualizados ' + new Date().toLocaleTimeString('es-CO'); notice.className = 'admin-notice is-ok'; }
    renderAdminControl();
  } catch (e) {
    if (notice) { notice.textContent = e.message || 'No se pudo cargar el panel.'; notice.className = 'admin-notice is-error'; }
  }
}

function renderAdminControl() {
  const root = document.getElementById('adminControlContent');
  if (!root || !adminControlState.data) return;
  const d = adminControlState.data;
  const tab = adminControlState.tab;
  const tabs = [['resumen','Resumen'],['leads','Interesados'],['orders','Pagos/Órdenes'],['users','Usuarios'],['enrollments','Matriculados'],['audit','Auditoría']];
  root.innerHTML = `
    <div class="ac-tabs">
      ${tabs.map(([k,l])=>`<button class="ac-tab ${tab===k?'is-active':''}" data-action="admin-control-tab" data-tab="${k}" type="button">${l}</button>`).join('')}
      <button class="btn btn-outline btn-sm" data-action="admin-control-refresh" type="button"><i class="fas fa-sync-alt"></i> Actualizar</button>
    </div>
    <div class="ac-panel">${renderAdminControlTab(tab, d)}</div>`;
}

function renderAdminControlTab(tab, d) {
  if (tab==='resumen') return renderAcResumen(d.dash);
  if (tab==='leads') return renderAcLeads(d.leads);
  if (tab==='orders') return renderAcOrders(d.orders);
  if (tab==='users') return renderAcUsers(d.users);
  if (tab==='enrollments') return renderAcEnrollments(d.enrollments);
  if (tab==='audit') return renderAcAudit(d.audit||[]);
  return '';
}

function renderAcResumen(dash) {
  const u=dash.users||{}, l=dash.leads||{}, o=dash.orders||{}, e=dash.enrollments||{}, p=dash.promo||{};
  const cards = [
    ['Usuarios registrados', u.total||0, `${u.activos||0} activos · ${u.nuevos_7d||0} nuevos (7d)`],
    ['Interesados / leads', l.total||0, `${l.nuevos||0} nuevos · ${l.contactados||0} contactados`],
    ['Órdenes', o.total||0, `${o.pagadas||0} pagadas · ${o.pendientes||0} pendientes · ${o.fallidas||0} fallidas`],
    ['Ingresos confirmados', `$${(o.ingresos_cop||0).toLocaleString('es-CO')}`, 'COP por órdenes pagadas'],
    ['Matriculados', e.usuarios_matriculados||0, `${e.total_inscripciones||0} inscripciones a cursos`],
    ['Cupo promo 100', `${p.remaining||0} disponibles`, `${p.registered||0} registrados de ${p.limit||100}`],
  ];
  return `
    <div class="ac-cards">${cards.map(([t,v,s])=>`<article class="ac-card"><p class="ac-card__label">${acEsc(t)}</p><p class="ac-card__value">${acEsc(v)}</p><p class="ac-card__sub">${acEsc(s)}</p></article>`).join('')}</div>
    <div class="ac-grid-2">
      <section class="ac-section"><h4>Últimos interesados</h4>${renderAcLeadsTable((dash.recent?.leads)||[], true)}</section>
      <section class="ac-section"><h4>Últimas órdenes</h4>${renderAcOrdersTable((dash.recent?.orders)||[], true)}</section>
    </div>`;
}

function acFilterLeads(leads) {
  const q = (adminControlState.leadQ || '').toLowerCase().trim();
  const est = adminControlState.leadEstado || '';
  return leads.filter(l => {
    if (est && (l.estado_seguimiento||'nuevo') !== est) return false;
    if (!q) return true;
    const hay = [l.nombre,l.email,l.telefono,l.interes,l.fuente,l.notas_seguimiento].filter(Boolean).join(' ').toLowerCase();
    return hay.includes(q);
  });
}
function acExportCsv(rows, name) {
  const cols = Object.keys(rows[0] || {id:'',nombre:'',email:''});
  const esc = v => '"' + String(v==null?'':v).replace(/"/g,'""') + '"';
  const csv = [cols.join(','), ...rows.map(r => cols.map(c => esc(typeof r[c]==='object'?JSON.stringify(r[c]):r[c])).join(','))].join('\n');
  const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
function renderAcLeads(leads){
  const filtered = acFilterLeads(leads);
  const q = acEsc(adminControlState.leadQ||'');
  const est = adminControlState.leadEstado||'';
  const total = adminControlState.data?.leadsTotal ?? leads.length;
  return `<div class="ac-toolbar">
    <span>${filtered.length} en esta página · ${total} total</span>
    <div style="display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;">
      <input class="ac-inline-select" style="min-width:220px" placeholder="Buscar nombre, email, teléfono..." value="${q}" data-action="admin-lead-search" />
      <select class="ac-inline-select" data-action="admin-lead-filter">
        <option value="">Todos los estados</option>
        ${['nuevo','contactado','calificado','cerrado','no_interesado'].map(s=>`<option value="${s}" ${s===est?'selected':''}>${s}</option>`).join('')}
      </select>
      <button class="btn btn-outline btn-sm" type="button" data-action="admin-leads-export">Exportar CSV</button>
    </div>
  </div>
  <div class="ac-table-wrap"><table class="ac-table"><thead><tr><th>Fecha</th><th>Nombre</th><th>Email</th><th>Teléfono</th><th>Interés</th><th>Estado</th><th>Notas</th><th>Fuente</th><th>Acción</th></tr></thead><tbody>
  ${filtered.map(l=>`<tr>
    <td>${acFmtDate(l.creado_en)}</td><td>${acEsc(l.nombre)}</td><td>${acEsc(l.email)}</td><td>${acEsc(l.telefono||'—')}</td>
    <td>${acEsc(l.interes||'—')}</td>
    <td>${acBadge(l.estado_seguimiento||'nuevo', 'ac-badge--'+(l.estado_seguimiento||'nuevo'))}</td>
    <td title="${acEsc(l.notas_seguimiento||'')}">${acEsc((l.notas_seguimiento||'—').slice(0,40))}${(l.notas_seguimiento||'').length>40?'…':''}</td>
    <td>${acEsc(l.fuente||'—')}</td>
    <td style="white-space:nowrap"><button class="btn btn-outline btn-sm" type="button" data-action="admin-lead-detail" data-id="${l.id}">Ver</button>
    <select class="ac-inline-select" data-action="admin-lead-status" data-id="${l.id}">
      ${['nuevo','contactado','calificado','cerrado','no_interesado'].map(s=>`<option value="${s}" ${s===l.estado_seguimiento?'selected':''}>${s}</option>`).join('')}
    </select>
    <button class="btn btn-outline btn-sm" type="button" data-action="admin-lead-note" data-id="${l.id}">Nota</button></td></tr>`).join('') || '<tr><td colspan="9" class="ac-empty">Sin resultados.</td></tr>'}
  </tbody></table></div>${acPager('leads', adminControlState.data.leadsTotal,adminControlState.data.leadsPage,adminControlState.data.leadsLimit)}`;
}
function renderAcLeadsTable(leads, compact){
  if(!leads.length) return '<p class="ac-empty">Sin registros.</p>';
  return `<div class="ac-table-wrap"><table class="ac-table"><thead><tr><th>Nombre</th><th>Interés</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>
  ${leads.map(l=>`<tr><td>${acEsc(l.nombre)}</td><td>${acEsc(l.interes||'')}</td><td>${acBadge(l.estado_seguimiento||'nuevo','ac-badge--'+(l.estado_seguimiento||'nuevo'))}</td><td>${acFmtDate(l.creado_en)}</td></tr>`).join('')}
  </tbody></table></div>`;
}

function acFilterRows(rows, q, fields) {
  const s = (q||'').toLowerCase().trim();
  if (!s) return rows;
  return rows.filter(r => fields.some(f => String(r[f]||'').toLowerCase().includes(s)));
}
function renderAcOrders(orders){
  const q = adminControlState.orderQ || '';
  const est = adminControlState.orderEstado || '';
  let filtered = acFilterRows(orders, q, ['id','nombre','email','plan','estado','metodo_pago']);
  if (est) filtered = filtered.filter(o => o.estado === est);
  return `<div class="ac-toolbar"><span>${filtered.length} de ${orders.length} órdenes</span>
    <div style="display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;">
      <input class="ac-inline-select" style="min-width:220px" placeholder="Buscar orden, nombre, email..." value="${acEsc(q)}" data-action="admin-order-search" />
      <select class="ac-inline-select" data-action="admin-order-filter">
        <option value="">Todos</option>
        ${['pendiente','pagado','fallido','cancelado'].map(s=>`<option value="${s}" ${s===est?'selected':''}>${s}</option>`).join('')}
      </select>
      <button class="btn btn-outline btn-sm" type="button" data-action="admin-orders-export">Exportar CSV</button>
    </div></div>${renderAcOrdersTable(filtered,false, true)}${acPager('orders', adminControlState.data.ordersTotal,adminControlState.data.ordersPage,adminControlState.data.ordersLimit)}`;
}
function renderAcOrdersTable(orders, compact, skipEmpty){
  if(!orders.length) return '<p class="ac-empty">Sin órdenes.</p>';
  return `<div class="ac-table-wrap"><table class="ac-table"><thead><tr><th>ID</th><th>Fecha</th><th>Nombre</th><th>Email</th><th>Plan</th><th>Monto</th><th>Estado</th>${compact?'':'<th>Acceso</th><th>Acción</th>'}</tr></thead><tbody>
  ${orders.map(o=>{
    const acceso = o.metadata?.access_granted ? acBadge('Otorgado','ac-badge--pagado') : acBadge('Pendiente','ac-badge--nuevo');
    return `<tr><td>#${o.id}</td><td>${acFmtDate(o.creado_en)}</td><td>${acEsc(o.nombre)}</td><td>${acEsc(o.email)}</td><td>${acEsc(o.plan)}</td><td>$${Number(o.monto_cop||0).toLocaleString('es-CO')}</td>
    <td>${acBadge(o.estado,'ac-badge--'+o.estado)}</td>
    ${compact?'':`<td>${acceso}</td><td style="white-space:nowrap"><button class="btn btn-sm btn-outline" type="button" data-action="admin-order-detail" data-id="${o.id}">Ver</button> ${o.estado!=='pagado'?`<button class="btn btn-sm btn-outline" data-action="admin-order-paid" data-id="${o.id}">Marcar pagado</button>`:''}</td>`}
    </tr>`;}).join('')}
  </tbody></table></div>`;
}

function renderAcUsers(users){
  const q = adminControlState.userQ || '';
  const filtered = acFilterRows(users, q, ['nombre','email','telefono','rol']);
  return `<div class="ac-toolbar"><span>${filtered.length} de ${users.length} usuarios</span>
    <div style="display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;">
      <input class="ac-inline-select" style="min-width:220px" placeholder="Buscar nombre, email, teléfono..." value="${acEsc(q)}" data-action="admin-user-search" />
      <button class="btn btn-outline btn-sm" type="button" data-action="admin-users-export">Exportar CSV</button>
    </div></div>
  <div class="ac-table-wrap"><table class="ac-table"><thead><tr><th>Fecha</th><th>Nombre</th><th>Email</th><th>Teléfono</th><th>Rol</th><th>Inscripciones</th><th>Pago</th></tr></thead><tbody>
  ${filtered.map(u=>`<tr><td>${acFmtDate(u.fecha_registro)}</td><td>${acEsc(u.nombre)}</td><td>${acEsc(u.email)}</td><td>${acEsc(u.telefono||'—')}</td><td>${acEsc(u.rol)}</td><td>${u.inscripciones||0}</td><td>${u.tiene_pago?acBadge('Sí','ac-badge--pagado'):acBadge('No','ac-badge--nuevo')}</td></tr>`).join('') || '<tr><td colspan="7" class="ac-empty">Sin resultados.</td></tr>'}
  </tbody></table></div>${acPager('users', adminControlState.data.usersTotal,adminControlState.data.usersPage,adminControlState.data.usersLimit)}`;
}

function renderAcEnrollments(rows){
  const q = adminControlState.enrQ || '';
  const filtered = acFilterRows(rows, q, ['nombre','email','curso_titulo']);
  return `<div class="ac-toolbar"><span>${filtered.length} de ${rows.length} inscripciones</span>
    <div style="display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;">
      <input class="ac-inline-select" style="min-width:220px" placeholder="Buscar usuario, email, curso..." value="${acEsc(q)}" data-action="admin-enr-search" />
      <button class="btn btn-outline btn-sm" type="button" data-action="admin-enrollments-export">Exportar CSV</button>
    </div></div>
  <div class="ac-table-wrap"><table class="ac-table"><thead><tr><th>Fecha</th><th>Usuario</th><th>Email</th><th>Curso</th><th>Progreso</th><th>Pago</th></tr></thead><tbody>
  ${filtered.map(r=>`<tr><td>${acFmtDate(r.fecha_inscripcion)}</td><td>${acEsc(r.nombre)}</td><td>${acEsc(r.email)}</td><td>${acEsc(r.curso_titulo)}</td><td>${Number(r.progreso_total||0).toFixed(0)}%</td><td>${r.tiene_pago?acBadge('Pagado','ac-badge--pagado'):acBadge('Gratis/Pendiente','ac-badge--nuevo')}</td></tr>`).join('') || '<tr><td colspan="6" class="ac-empty">Sin resultados.</td></tr>'}
  </tbody></table></div>${acPager('enrollments', adminControlState.data.enrollmentsTotal,adminControlState.data.enrollmentsPage,adminControlState.data.enrollmentsLimit)}`;
}


function renderAcAudit(rows){
  return `<div class="ac-toolbar"><span>${rows.length} eventos</span><button class="btn btn-outline btn-sm" type="button" data-action="admin-audit-export">Exportar CSV</button></div>
  <div class="ac-table-wrap"><table class="ac-table"><thead><tr><th>Fecha</th><th>Admin</th><th>Entidad</th><th>ID</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>
  ${rows.map(r=>`<tr><td>${acFmtDate(r.creado_en)}</td><td>${acEsc(r.admin_nombre||r.admin_email||r.admin_id||'—')}</td><td>${acEsc(r.entidad)}</td><td>${acEsc(r.entidad_id)}</td><td>${acEsc(r.accion)}</td><td><code style="font-size:.75rem;white-space:pre-wrap">${acEsc(typeof r.detalle==='string'?r.detalle:JSON.stringify(r.detalle||{}))}</code></td></tr>`).join('') || '<tr><td colspan="6" class="ac-empty">Sin auditoría.</td></tr>'}
  </tbody></table></div>${acPager('audit', adminControlState.data.auditTotal,adminControlState.data.auditPage,adminControlState.data.auditLimit)}`;
}
window.adminControlTab = function(tab){ adminControlState.tab = tab; renderAdminControl(); };
window.adminControlRefresh = function(){ return loadAdminControl(); };
window.adminLeadStatusChange = async function(id, estado){
  try { await apiFetch(`/admin/leads/${id}`, { method:'PATCH', body:{ estado_seguimiento: estado } }); await loadAdminControl(); }
  catch(e){ alert(e.message || 'No se pudo actualizar el lead'); }
};
window.adminLeadNote = async function(id){
  const lead = (adminControlState.data?.leads||[]).find(l => String(l.id) === String(id));
  const current = lead?.notas_seguimiento || '';
  const notas = prompt('Nota de seguimiento para el lead #' + id + ':', current);
  if (notas === null) return;
  try { await apiFetch(`/admin/leads/${id}`, { method:'PATCH', body:{ notas_seguimiento: notas } }); await loadAdminControl(); }
  catch(e){ alert(e.message || 'No se pudo guardar la nota'); }
};
window.adminLeadSearch = function(value){ acSearchRender('leadQ', value, '[data-action="admin-lead-search"]', 'leads'); };
window.adminLeadFilter = function(value){ adminControlState.leadEstado = value || ''; adminControlState.pages.leads = 1; loadAdminControl(); };
window.adminLeadsExport = function(){
  const rows = acFilterLeads(adminControlState.data?.leads || []);
  if (!rows.length) return alert('No hay leads para exportar.');
  acExportCsv(rows, 'meritodocente-leads.csv');
};
function acSearchRender(key, value, selector, serverKey) {
  adminControlState[key] = value || '';
  const active = document.activeElement;
  const selStart = active?.selectionStart, selEnd = active?.selectionEnd;
  renderAdminControl();
  const input = document.querySelector(selector);
  if (input) { input.focus(); try { input.setSelectionRange(selStart, selEnd); } catch {} }
  if (serverKey) {
    clearTimeout(adminControlState._searchTimer);
    adminControlState._searchTimer = setTimeout(() => { adminControlState.pages[serverKey] = 1; loadAdminControl(); }, 350);
  }
}
window.adminOrderSearch = function(v){ acSearchRender('orderQ', v, '[data-action="admin-order-search"]'); };
window.adminOrderFilter = function(v){ adminControlState.orderEstado = v || ''; renderAdminControl(); };
window.adminOrdersExport = function(){ const rows = acFilterRows(adminControlState.data?.orders||[], adminControlState.orderQ, ['id','nombre','email','plan','estado','metodo_pago']).filter(o=>!adminControlState.orderEstado||o.estado===adminControlState.orderEstado); if(!rows.length) return alert('No hay órdenes.'); acExportCsv(rows,'meritodocente-orders.csv'); };
window.adminUserSearch = function(v){ acSearchRender('userQ', v, '[data-action="admin-user-search"]'); };
window.adminUsersExport = function(){ const rows = acFilterRows(adminControlState.data?.users||[], adminControlState.userQ, ['nombre','email','telefono','rol']); if(!rows.length) return alert('No hay usuarios.'); acExportCsv(rows,'meritodocente-users.csv'); };
window.adminEnrSearch = function(v){ acSearchRender('enrQ', v, '[data-action="admin-enr-search"]'); };
window.adminEnrollmentsExport = function(){ const rows = acFilterRows(adminControlState.data?.enrollments||[], adminControlState.enrQ, ['nombre','email','curso_titulo']); if(!rows.length) return alert('No hay inscripciones.'); acExportCsv(rows,'meritodocente-enrollments.csv'); };
window.adminAuditExport = function(){ const rows = adminControlState.data?.audit||[]; if(!rows.length) return alert('No hay auditoría.'); acExportCsv(rows,'meritodocente-audit.csv'); };
window.adminPageChange = async function(key, page){ if (!adminControlState.pages[key]) return; adminControlState.pages[key] = Math.max(1, parseInt(page,10)||1); await loadAdminControl(); };
function acShowDetail(title, obj) {
  const modal = document.getElementById('adminDetailModal');
  const body = document.getElementById('adminDetailBody');
  const t = document.getElementById('adminDetailTitle');
  if (!modal || !body) return;
  if (t) t.textContent = title;
  const rows = Object.entries(obj||{}).map(([k,v]) => {
    const val = typeof v === 'object' ? JSON.stringify(v, null, 2) : String(v ?? '—');
    return `<tr><th style="text-align:left;padding:.45rem .6rem;background:#f8fafc;width:220px;vertical-align:top">${acEsc(k)}</th><td style="padding:.45rem .6rem;white-space:pre-wrap;word-break:break-word">${acEsc(val)}</td></tr>`;
  }).join('');
  body.innerHTML = `<div class="ac-table-wrap"><table class="ac-table" style="margin:0"><tbody>${rows}</tbody></table></div>`;
  modal.classList.add('show');
}
window.adminLeadDetail = function(id){ const lead = (adminControlState.data?.leads||[]).find(x=>String(x.id)===String(id)); if(lead) acShowDetail('Lead #' + id, lead); };
window.adminOrderDetail = function(id){ const order = (adminControlState.data?.orders||[]).find(x=>String(x.id)===String(id)); if(order) acShowDetail('Orden #' + id, order); };
window.adminOrderMarkPaid = async function(id){
  if (!confirm('¿Marcar orden #' + id + ' como pagada y otorgar acceso?')) return;
  try { await apiFetch(`/orders/${id}/status`, { method:'PATCH', body:{ estado:'pagado' } }); await loadAdminControl(); }
  catch(e){ alert(e.message || 'No se pudo actualizar la orden'); }
};

window.openAdminControl = async function(){
  if (!state.user) { openLogin(); return; }
  if (state.user.rol !== 'admin') { showView('dashboard'); return; }
  showView('admin-control');
  await loadAdminControl();
};
