// Sincronização com o banco (Firebase). Ainda não configurada.
//
// Para ativar: preencha CONFIG com os dados do seu projeto Firebase e
// troque configurado para true. Até lá, o app funciona só neste aparelho.
//
// Contrato:
//   sincronizar(fila, aplicarRemoto) -> Promise<fila restante>
//   - envia as operações pendentes da fila (ordem de chegada);
//   - devolve as que não couberam (ex.: sem internet), para tentar depois;
//   - recebe o estado do servidor e chama aplicarRemoto(estado).

export const configurado = false;

const CONFIG = {
  // apiKey: '',
  // authDomain: '',
  // projectId: '',
  // appId: '',
};

export async function sincronizar(fila /*, aplicarRemoto */){
  if(!configurado) return fila;
  // Implementação entra aqui, quando o Firebase estiver configurado.
  void CONFIG;
  return fila;
}
