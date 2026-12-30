# Tempo: notas técnicas

App web (PWA) de cronômetros por categoria, com relatórios de tempo. Funciona sem internet e sincroniza entre aparelhos com login Google.

## Arquivos
- `index.html`: estrutura e estilos. Carrega `app.js` como módulo.
- `app.js`: estado, timers, relatórios e eventos. Carrega `sync.js` com `import()` dinâmico: se falhar, o app segue só neste aparelho.
- `sync.js`: Firebase via CDN (gstatic, versão 10.14.1). Login Google, Firestore com cache offline persistente.
- `sw.js`: service worker. Cache do app shell e do SDK do Firebase. Estratégia: cache primeiro, rede em segundo plano.
- `manifest.webmanifest` e `icon.svg`: instalação como app.

## Dados
- Cache local no `localStorage` (chave `tempo-v2`): `cats`, `sess` (`{id, c, s, e}`, em milissegundos) e `run` (timers em andamento, por chave de categoria). Serve para abrir rápido e para uso sem internet antes do login.
- Firestore, por conta (`users/{uid}/...`):
  - `meta/config`: `{cats}`
  - `sessoes/{id}`: `{c, s, e}`
  - `timers/{chave}`: `{c, s}`
- Chave de categoria: `encodeURIComponent` com `.` trocado por `%2E`.
- Gravações sem internet ficam na fila de escrita do próprio Firestore (cache persistente) e sobem quando a conexão volta.

## Regras do Firestore (obrigatório)
Sem estas regras, o banco nega leitura e escrita. Devem ficar assim:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

Também é preciso ativar o provedor Google em Authentication e autorizar o domínio do GitHub Pages em Authentication → Settings → Authorized domains.

## Pontos a manter
- O `apiKey` e os demais campos de `CONFIG` identificam o projeto; não dão acesso aos dados. A proteção é feita pelas regras acima.
- Ao mudar algum arquivo do app, aumentar `VERSAO` em `sw.js`.
- Os timers rodando são compartilhados entre aparelhos: um timer iniciado num aparelho aparece no outro.

## Testes
- Abrir por um servidor local (ex.: `python3 -m http.server`). Abrir como `file://` impede o service worker e o login.
