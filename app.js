// Tempo: cronômetros por categoria. Local-first: tudo funciona offline.
// Cada mudança vai para uma fila (outbox) guardada no aparelho.
// A sincronização com o banco é feita por sync.js, quando configurado.

import { sincronizar, configurado } from './sync.js';

const KEY_ESTADO = 'tempo-v2';
const KEY_FILA = 'tempo-fila-v1';
const PADRAO = ['Exercício físico','Cuidados com a casa','Instrumento','Sono','Higiene pessoal','Alimentação','Concurso','12tons','Contingências e descanso'];

let cats = [];
let sess = [];    // {id, c, s, e}
let run = {};     // chave -> {c, s}
let fila = [];    // operações pendentes de envio
let periodo = 1;

// ---------- persistência ----------
function lerJSON(chave, padrao){
  try{
    const v = JSON.parse(localStorage.getItem(chave));
    return v ?? padrao;
  }catch(e){ return padrao; }
}
function salvarJSON(chave, valor){
  try{ localStorage.setItem(chave, JSON.stringify(valor)); }catch(e){}
}
function carregar(){
  const e = lerJSON(KEY_ESTADO, null);
  if(e){ cats = e.cats || PADRAO.slice(); sess = e.sess || []; run = e.run || {}; }
  else { cats = PADRAO.slice(); }
  fila = lerJSON(KEY_FILA, []);
}
function salvarEstado(){
  salvarJSON(KEY_ESTADO, { cats, sess, run });
}
function enfileirar(op){
  fila.push({ ...op, t: Date.now() });
  salvarJSON(KEY_FILA, fila);
  atualizarStatus();
}

// ---------- utilidades ----------
function chave(cat){ return encodeURIComponent(cat).replace(/\./g, '%2E'); }
function novoId(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function inicioDia(i){
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - i).getTime();
}
function sobreposicao(s, e, de, ate){ return Math.max(0, Math.min(e, ate) - Math.max(s, de)); }
function tempoDe(ms){
  const t = Math.floor(ms/1000);
  return [Math.floor(t/3600), Math.floor((t%3600)/60), t%60].map(v => String(v).padStart(2,'0')).join(':');
}
function resumo(ms){
  const m = Math.round(ms/60000);
  const h = Math.floor(m/60), r = m%60;
  if(h===0) return r+' min';
  return h+'h'+(r ? ' '+String(r).padStart(2,'0')+'min' : '');
}
function totalCat(cat, de, ate){
  const agora = Date.now();
  let t = 0;
  for(const x of sess) if(x.c===cat) t += sobreposicao(x.s, x.e, de, ate);
  const r = run[chave(cat)];
  if(r) t += sobreposicao(r.s, agora, de, ate);
  return t;
}

// ---------- ações ----------
function alternar(cat){
  const k = chave(cat), agora = Date.now();
  if(run[k]){
    const reg = { id: novoId(), c: cat, s: run[k].s, e: agora };
    sess.push(reg);
    delete run[k];
    enfileirar({ tipo: 'registro', dado: reg });
    enfileirar({ tipo: 'fimTimer', chave: k });
  } else {
    run[k] = { c: cat, s: agora };
    enfileirar({ tipo: 'inicioTimer', chave: k, dado: run[k] });
  }
  salvarEstado(); render();
}
function removerCategoria(cat){
  if(run[chave(cat)]) alternar(cat);
  cats = cats.filter(c => c !== cat);
  salvarEstado(); enfileirar({ tipo: 'categorias', dado: cats }); render();
}
function adicionarCategoria(nome){
  if(!nome || cats.includes(nome)) return;
  cats.push(nome);
  salvarEstado(); enfileirar({ tipo: 'categorias', dado: cats }); render();
}
function apagarRegistro(id){
  sess = sess.filter(x => x.id !== id);
  salvarEstado(); enfileirar({ tipo: 'apagarRegistro', id }); render();
}

// ---------- tela ----------
function atualizarStatus(){
  const el = document.getElementById('status');
  if(!el) return;
  const pendentes = fila.length;
  const online = navigator.onLine;
  if(!configurado){
    el.hidden = false;
    el.textContent = 'Salvo neste aparelho. Sincronização ainda não configurada.';
    return;
  }
  el.hidden = pendentes === 0 && online;
  el.textContent = !online
    ? 'Sem internet. ' + pendentes + ' alteração(ões) aguardando envio.'
    : pendentes + ' alteração(ões) aguardando envio.';
}

function render(){
  const agora = Date.now();
  const hoje0 = inicioDia(0);
  document.getElementById('hoje').textContent =
    new Date().toLocaleDateString('pt-BR',{weekday:'long', day:'numeric', month:'long'});

  const cards = document.getElementById('cards');
  cards.innerHTML = '';
  for(const cat of cats){
    const r = run[chave(cat)];
    const div = document.createElement('div');
    div.className = 'card' + (r ? ' run' : '');
    const nome = document.createElement('div');
    nome.className = 'name';
    const sp = document.createElement('span');
    sp.textContent = cat;
    const x = document.createElement('button');
    x.className = 'x'; x.textContent = '×'; x.title = 'Remover categoria';
    x.onclick = () => removerCategoria(cat);
    nome.append(sp, x);
    const live = document.createElement('div');
    live.className = 'live';
    live.textContent = r ? tempoDe(agora - r.s) : '';
    const hj = document.createElement('div');
    hj.className = 'today';
    hj.textContent = 'Hoje: ' + resumo(totalCat(cat, hoje0, agora));
    const b = document.createElement('button');
    b.className = 'go' + (r ? ' stop' : '');
    b.textContent = r ? 'Parar' : 'Iniciar';
    b.onclick = () => alternar(cat);
    div.append(nome, live, hj, b);
    cards.appendChild(div);
  }

  const pe = document.getElementById('periodos');
  pe.innerHTML = '';
  for(const [n, lab] of [[1,'Hoje'],[7,'7 dias'],[30,'30 dias']]){
    const b = document.createElement('button');
    b.className = 'btn' + (periodo===n ? ' on' : '');
    b.textContent = lab;
    b.onclick = () => { periodo = n; render(); };
    pe.appendChild(b);
  }

  const de = inicioDia(periodo-1);
  const linhas = cats.map(c => [c, totalCat(c, de, agora)]);
  const total = linhas.reduce((a, l) => a + l[1], 0);
  const max = Math.max(1, ...linhas.map(l => l[1]));
  document.getElementById('resumo').textContent =
    'Total registrado no período: ' + resumo(total) + (periodo>1 ? ' (média de ' + resumo(total/periodo) + ' por dia)' : '');
  const tb = document.getElementById('tabela');
  tb.innerHTML = '';
  linhas.sort((a,b) => b[1]-a[1]);
  for(const [c, t] of linhas){
    const tr = document.createElement('tr');
    tr.innerHTML = '<td></td><td class="n"></td><td class="n"></td><td><div class="bar"><i></i></div></td>';
    tr.children[0].textContent = c;
    tr.children[1].textContent = resumo(t);
    tr.children[2].textContent = total ? Math.round(t/total*100) + '%' : '0%';
    tr.querySelector('i').style.width = (t/max*100) + '%';
    tb.appendChild(tr);
  }
  if(!linhas.length) tb.innerHTML = '<tr><td class="empty">Nenhuma categoria.</td></tr>';

  const dias = document.getElementById('dias');
  dias.innerHTML = '';
  const dados = [];
  for(let i=6; i>=0; i--){
    const d0 = inicioDia(i), d1 = inicioDia(i-1);
    let t = 0;
    for(const c of cats) t += totalCat(c, d0, Math.min(d1, agora));
    dados.push([d0, t]);
  }
  const mx = Math.max(1, ...dados.map(d => d[1]));
  for(const [d0, t] of dados){
    const col = document.createElement('div');
    col.className = 'day';
    const barra = document.createElement('b');
    barra.style.height = (t/mx*100) + '%';
    barra.title = resumo(t);
    const lab = document.createElement('span');
    lab.textContent = new Date(d0).toLocaleDateString('pt-BR',{weekday:'short', day:'numeric'});
    col.append(barra, lab);
    dias.appendChild(col);
  }

  const reg = document.getElementById('registros');
  reg.innerHTML = '';
  const hoje = sess.filter(x => x.e > hoje0).sort((a,b) => b.s - a.s);
  if(!hoje.length) reg.innerHTML = '<div class="empty">Nada registrado hoje.</div>';
  for(const x of hoje){
    const d = document.createElement('div');
    const hi = new Date(x.s).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
    const hf = new Date(x.e).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
    const span = document.createElement('span');
    span.textContent = hi + '–' + hf + '  ' + x.c + ' (' + resumo(x.e - x.s) + ')';
    const b = document.createElement('button');
    b.className = 'x'; b.textContent = '×'; b.title = 'Apagar registro';
    b.onclick = () => apagarRegistro(x.id);
    d.append(span, b);
    reg.appendChild(d);
  }
}

// ---------- eventos ----------
document.getElementById('addCat').onclick = () => {
  const inp = document.getElementById('nova');
  const v = inp.value.trim();
  if(!v) return;
  adicionarCategoria(v);
  inp.value = '';
};
document.getElementById('nova').addEventListener('keydown', e => {
  if(e.key === 'Enter') document.getElementById('addCat').click();
});
window.addEventListener('online', () => { atualizarStatus(); sincronizar(fila, aplicarRemoto).then(restantes => { fila = restantes; salvarJSON(KEY_FILA, fila); atualizarStatus(); }); });
window.addEventListener('offline', atualizarStatus);

// Recebe do servidor o estado mais recente (quando a sincronização estiver ativa).
function aplicarRemoto(estado){
  if(estado.cats) cats = estado.cats;
  if(estado.sess) sess = estado.sess;
  if(estado.run) run = estado.run;
  salvarEstado(); render();
}

// ---------- início ----------
carregar();
render();
atualizarStatus();
setInterval(render, 1000);

if('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
