# Tempo: notas técnicas

App web (PWA) de cronômetros por categoria, com relatórios de tempo.

## Arquivos
- `index.html`: estrutura e estilos. Carrega `app.js` como módulo.
- `app.js`: estado, timers, relatórios e eventos. Funciona sem internet.
- `sync.js`: ponte com o banco (Firebase). Hoje `configurado = false`, então nada é enviado.
- `sw.js`: service worker com cache do app shell. Estratégia: cache primeiro, rede em segundo plano.
- `manifest.webmanifest` e `icon.svg`: instalação como app.

## Dados
- Estado no `localStorage` (chave `tempo-v2`): `cats`, `sess` (`{id, c, s, e}`, em milissegundos) e `run` (timers em andamento, por chave de categoria).
- Fila de envio no `localStorage` (chave `tempo-fila-v1`): cada alteração vira uma operação (`registro`, `inicioTimer`, `fimTimer`, `categorias`, `apagarRegistro`). A fila só é esvaziada quando `sincronizar` devolve uma lista vazia.
- Chave de categoria: `encodeURIComponent` com `.` trocado por `%2E`.

## Sincronização (pendente)
- Contrato em `sync.js`: `sincronizar(fila, aplicarRemoto) -> Promise<fila restante>`.
- Plano: Firestore com persistência offline, um documento por registro para evitar sobrescrever o estado inteiro.
- Ao ativar, mudar `configurado` para `true` e preencher `CONFIG`. Não colocar credenciais reais no repositório sem antes confirmar as regras de segurança do banco.

## Cache
- Ao mudar qualquer arquivo do app, aumentar `VERSAO` em `sw.js`. O service worker antigo é descartado na ativação.

## Testes
- Abrir `index.html` por um servidor local (ex.: `python3 -m http.server`). Abrir direto como `file://` impede o service worker.
