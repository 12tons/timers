// Tempo: cronômetros por categoria, com relatórios.
// Funciona só neste aparelho até você entrar com Google; depois sincroniza com a sua conta.

const KEY_ESTADO = 'tempo-v2';
const PADRAO = ['Exercício físico','Cuidados com a casa','Instrumento','Sono','Higiene pessoal','Alimentação','Concurso','12tons','Contingências e descanso'];

let cats = [];
let sess = [];    // {id, c, s, e}
let run = {};     // chave -> {c, s}
let periodo = 1;
let S = null;     // módulo sync.js, se carregar
let logado = false;

// ---------- persistência local (cache para abrir rápido e funcionar sem internet) ----------
function carregar(){
  try{
    const e = JSON.parse(localStorage.getItem(KEY_ESTADO));
    if(e){ cats = e.cats || PADRAO.slice(); sess = e.sess || []; run = e.run || {}; return; }
  }catch(err){}
  cats = PADRAO.slice();
}
function salvarEstado(){
  try{ localStorage.setItem(KEY_ESTADO, JSON.stringify({ cats, sess, run })); }catch(e){}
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
    S?.apagarTimer(k);
    S?.gravarSessao(reg);
  } else {
    run[k] = { c: cat, s: agora };
    S?.gravarTimer(k, run[k]);
  }
  salvarEstado(); render();
}
function removerCategoria(cat){
  if(run[chave(cat)]) alternar(cat);
  cats = cats.filter(c => c !== cat);
  salvarEstado(); S?.gravarConfig(cats); render();
}
function adicionarCategoria(nome){
  if(!nome || cats.includes(nome)) return;
  cats.push(nome);
  salvarEstado(); S?.gravarConfig(cats); render();
}
function apagarRegistro(id){
  sess = sess.filter(x => x.id !== id);
  salvarEstado(); S?.apagarSessao(id); render();
}

// Recebe dados da conta (quando o Firebase estiver ativo) e atualiza a tela.
function aoDados(parcial){
  if('cats' in parcial) cats = parcial.cats;
  if('sess' in parcial) sess = parcial.sess;
  if('run' in parcial) run = parcial.run;
  salvarEstado(); render();
}
function aoUsuario(user){
  logado = !!user;
  if(logado && S){
    // Registros feitos antes do login neste aparelho sobem para a conta.
    S.subirLocais(sess, run);
  }
  atualizarStatus();
}

// ---------- tela ----------
function atualizarStatus(){
  const el = document.getElementById('status');
  const bEntrar = document.getElementById('entrar');
  const bSair = document.getElementById('sair');
  let texto;
  if(!S){
    texto = 'Sincronização indisponível agora. Os dados ficam neste aparelho.';
  } else if(logado){
    texto = 'Sincronizado com a sua conta Google.';
  } else {
    texto = 'Dados salvos neste aparelho. Entre com Google para sincronizar.';
  }
  el.textContent = texto;
  el.hidden = false;
  bEntrar.hidden = !S || logado;
  bSair.hidden = !S || !logado;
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
document.getElementById('entrar').onclick = () => S?.entrar();
document.getElementById('sair').onclick = () => S?.sair();

// ---------- início ----------
carregar();
render();
atualizarStatus();
setInterval(render, 1000);

try{
  S = await import('./sync.js');
  await S.iniciar({ catsAtuais: () => cats, aoDados, aoUsuario });
}catch(e){
  console.warn('Tempo: sincronização indisponível', e);
  S = null;
}
atualizarStatus();

if('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
