// Sincronização com o Firebase: login com Google + Firestore com cache offline.
// Os dados ficam em users/{uid}/..., e as regras do banco garantem que só o dono lê e escreve.
// Se o carregamento falhar (ex.: primeira abertura sem internet), o app segue só neste aparelho.

const FB = 'https://www.gstatic.com/firebasejs/10.14.1/';

const CONFIG = {
  apiKey: "AIzaSyBvp1xt0ytq0GKFCrC5kYsLzar0a_uT5xc",
  authDomain: "tempo-ec5c1.firebaseapp.com",
  projectId: "tempo-ec5c1",
  storageBucket: "tempo-ec5c1.firebasestorage.app",
  messagingSenderId: "13966030546",
  appId: "1:13966030546:web:3ac0c1160e3b2b0b419f0b"
};

let F = null;          // funções do Firebase
let db = null, auth = null, uid = null;
let pararOuvintes = [];

function escrever(promessa){
  promessa.catch(e => console.warn('Tempo: falha ao gravar', e));
}

// aoDados({cats?, sess?, run?}) e aoUsuario(user|null) são chamados pelo app.
// catsAtuais() devolve as categorias locais, para criar a configuração no primeiro login.
export async function iniciar({ catsAtuais, aoDados, aoUsuario }){
  const [appMod, authMod, fsMod] = await Promise.all([
    import(FB + 'firebase-app.js'),
    import(FB + 'firebase-auth.js'),
    import(FB + 'firebase-firestore.js'),
  ]);
  F = { ...appMod, ...authMod, ...fsMod };
  const app = F.initializeApp(CONFIG);
  auth = F.getAuth(app);
  db = F.initializeFirestore(app, {
    localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() })
  });
  F.getRedirectResult(auth).catch(() => {});
  F.onAuthStateChanged(auth, user => {
    pararTudo();
    if(!user){ uid = null; aoUsuario(null); return; }
    uid = user.uid;
    aoUsuario(user);
    ouvir(catsAtuais, aoDados);
  });
}

function pararTudo(){
  pararOuvintes.forEach(f => f());
  pararOuvintes = [];
}

function ouvir(catsAtuais, aoDados){
  const cfg = F.doc(db, 'users', uid, 'meta', 'config');
  pararOuvintes.push(F.onSnapshot(cfg, s => {
    if(s.exists()){
      aoDados({ cats: s.data().cats || catsAtuais() });
    } else if(!s.metadata.fromCache){
      const cats = catsAtuais();
      escrever(F.setDoc(cfg, { cats }));
      aoDados({ cats });
    }
  }));
  pararOuvintes.push(F.onSnapshot(F.collection(db, 'users', uid, 'sessoes'), snap => {
    aoDados({ sess: snap.docs.map(d => ({ id: d.id, ...d.data() })) });
  }));
  pararOuvintes.push(F.onSnapshot(F.collection(db, 'users', uid, 'timers'), snap => {
    const run = {};
    snap.docs.forEach(d => { run[d.id] = d.data(); });
    aoDados({ run });
  }));
}

export const logado = () => !!uid;

export function entrar(){
  if(!F) return;
  F.signInWithRedirect(auth, new F.GoogleAuthProvider());
}

export function sair(){
  if(!F) return;
  F.signOut(auth);
}

export function gravarConfig(cats){
  if(!uid) return;
  escrever(F.setDoc(F.doc(db, 'users', uid, 'meta', 'config'), { cats }));
}

export function gravarSessao(reg){
  if(!uid) return;
  escrever(F.setDoc(F.doc(db, 'users', uid, 'sessoes', reg.id), { c: reg.c, s: reg.s, e: reg.e }));
}

export function apagarSessao(id){
  if(!uid) return;
  escrever(F.deleteDoc(F.doc(db, 'users', uid, 'sessoes', id)));
}

export function gravarTimer(k, dado){
  if(!uid) return;
  escrever(F.setDoc(F.doc(db, 'users', uid, 'timers', k), { c: dado.c, s: dado.s }));
}

export function apagarTimer(k){
  if(!uid) return;
  escrever(F.deleteDoc(F.doc(db, 'users', uid, 'timers', k)));
}

// Envia para a conta os registros e timers que existiam neste aparelho antes do login.
export function subirLocais(sess, run){
  if(!uid) return;
  sess.forEach(gravarSessao);
  Object.entries(run).forEach(([k, v]) => gravarTimer(k, v));
}
