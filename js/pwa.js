/**
 * pwa.js — registra o service worker (modo offline) e mostra o botão "Instalar o jogo".
 * Usado pelas duas páginas (index.html e tutorial.html).
 */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(erro =>
      console.warn('Modo offline indisponível:', erro)
    );
  });
}

// ===== Versão do jogo no rodapé =====
// A versão vem do nome guardado pelo service worker (VERSAO em service-worker.js),
// então só existe um lugar para atualizar.
const rodape = document.createElement('footer');
rodape.className = 'rodape-versao';
document.body.append(rodape);

async function mostrarVersao() {
  if (!('caches' in window)) return;
  const nomes = await caches.keys();
  const versao = nomes.filter(n => n.startsWith('quarto-')).pop();   // a mais recente
  if (versao) rodape.textContent = `Versão: ${versao.replace('quarto-', '')}`;
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.ready.then(mostrarVersao);

  // Quando uma versão nova termina de baixar, avisa e oferece atualizar
  // (sem recarregar sozinho, para não interromper uma partida).
  const jaTinhaVersao = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    mostrarVersao();
    if (!jaTinhaVersao || document.querySelector('.aviso-versao')) return;
    const aviso = document.createElement('div');
    aviso.className = 'aviso-versao';
    aviso.setAttribute('role', 'status');
    aviso.innerHTML = '<span>Há uma versão nova do jogo.</span> <button type="button" class="botao principal">Atualizar</button>';
    aviso.querySelector('button').addEventListener('click', () => location.reload());
    document.body.append(aviso);
  });
}

// Android/Chrome: o navegador avisa quando o jogo pode ser instalado
const botao = document.querySelector('#instalar');
let pedido = null;

window.addEventListener('beforeinstallprompt', evento => {
  evento.preventDefault();       // guarda o pedido para usar no nosso botão
  pedido = evento;
  if (botao) botao.hidden = false;
});

botao?.addEventListener('click', async () => {
  if (!pedido) return;
  pedido.prompt();
  await pedido.userChoice;
  pedido = null;
  botao.hidden = true;
});

window.addEventListener('appinstalled', () => {
  if (botao) botao.hidden = true;
});