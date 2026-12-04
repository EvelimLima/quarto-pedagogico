/**
 * painel.js — de quem é a vez, placar e janela de fim de partida.
 */
import { LEGENDA, bit, bits, descrever } from '../logica/pecas.js';
import { POVOS } from '../logica/regras.js';
import { LINHAS } from '../logica/vitoria.js';
import { pecaSVG } from './desenho.js';
import { htmlMapa } from './grafo.js'

const COR_POVO = ['var(--tf-forte)', 'var(--ig-forte)'];

/** Emblemas dos povos (SVG, traço claro sobre a cor do povo). */
export const EMBLEMA = [
  //terra Firme: Samaúma, com copa larga em camadas e raízes tabulares
  `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d="M30 22h4v26h-4z" fill="currentColor"/>
    <path d="M30 44c-3 6-9 10-16 12h36c-7-2-13-6-16-12z" fill="currentColor"/>
    <path d="M32 26l-9-6M32 24l10-7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="14" cy="17" r="7" fill="currentColor"/>
    <circle cx="24" cy="12" r="8" fill="currentColor"/>
    <circle cx="36" cy="10" r="8.5" fill="currentColor"/>
    <circle cx="48" cy="13" r="7.5" fill="currentColor"/>
    <circle cx="54" cy="19" r="5" fill="currentColor"/>
    <circle cx="8" cy="21" r="4.5" fill="currentColor"/>
    <path d="M6 20h52v4H6z" fill="currentColor"/>
  </svg>`,
  // Igarapé: peixe sobre as ondas
  `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d="M12 28c8-10 24-10 32 0-8 10-24 10-32 0z" fill="currentColor"/>
    <path d="M44 28l10-8v16z" fill="currentColor"/>
    <circle cx="20" cy="26" r="2.2" fill="var(--emblema-fundo)"/>
    <path d="M6 46c5-4 9-4 13 0s9 4 13 0 9-4 13 0 9 4 13 0" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M10 55c5-4 9-4 13 0s9 4 13 0 9-4 13 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".7"/>
  </svg>`,
];

let ultimaVez = null; // para animar só quando a vez troca

const CADEADO = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="cadeado">
  <rect x="5" y="10.5" width="14" height="10" rx="2.2" fill="currentColor"/>
  <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/>
</svg>`;

const fmt = n => n.toLocaleString('pt-BR');

/** O que o computador conta sobre a última jogada que fez. */
function relatoComputador(analise) {
  if (!analise) return '';
  if (analise.fonte === 'vitoria') return 'Vi que podia vencer agora.';
  if (analise.fonte === 'aleatoria') return 'Joguei sem pensar muito.';
  if (analise.fonte === 'preparada') return 'Usei uma jogada preparada de abertura.';
  if (analise.completa) return `Analisei ${fmt(analise.caminhos)} caminhos, até o fim da partida.`;
  return `Analisei ${fmt(analise.caminhos)} caminhos.`;
}

/**
 * Cartão de um povo: aceso quando é a vez dele, apagado e com cadeado quando não é.
 * extra = { computador: índice do povo do computador ou null, pensando, analise, nivel }
 */
function cartaoPovo(i, estado, extra = {}) {
  const { resultado, fase, vez, tabuleiro } = estado;
  const outro = POVOS[1 - i].curto;
  const ehComputador = extra.computador === i;
  const contraComputador = extra.computador !== null && extra.computador !== undefined;
  const etiqueta = ehComputador ? `<span class="povo-tag">computador · nível ${extra.nivel.toLowerCase()}</span>`
    : contraComputador ? '<span class="povo-tag">você</span>' : '';
  const cab = `<span class="povo-cab"><span class="povo-emblema">${EMBLEMA[i]}</span><span class="povo-nome">${POVOS[i].curto}</span></span>${etiqueta}`;

  if (resultado) {
    const venceu = resultado.tipo === 'vitoria' && resultado.povo === i;
    const classe = resultado.tipo === 'empate' ? 'empate' : venceu ? 'venceu' : 'perdeu';
    const texto = resultado.tipo === 'empate' ? 'Empate' : venceu ? 'Venceu!' : 'Não foi desta vez';
    const relato = ehComputador && extra.analise ? `<span class="povo-aviso">${relatoComputador(extra.analise)}</span>` : '';
    return `<div class="povo ${classe}" style="--cor-povo:${COR_POVO[i]}">${cab}<span class="povo-estado">${texto}</span>${relato}</div>`;
  }

  if (vez !== i) {
    const aviso = ehComputador
      ? (relatoComputador(extra.analise) || 'Vou receber uma peça sua.')
      : contraComputador
        ? 'O computador está pensando. Você vai receber uma peça dele.'
        : `Você vai receber uma peça do ${outro}.`;
    return `<div class="povo bloqueado" style="--cor-povo:${COR_POVO[i]}">${cab}
      <span class="povo-estado">${CADEADO} Aguarde</span>
      <span class="povo-aviso">${aviso}</span></div>`;
  }

  // Na sua vez: 1) colocar a peça recebida; 2) entregar uma peça ao outro povo.
  // Na primeira jogada da partida não há peça recebida: só o passo de entregar.
  const primeira = fase === 'escolher' && tabuleiro.every(p => p === null);
  const passos = [];
  if (!primeira) passos.push({ texto: 'Colocar a peça recebida', classe: fase === 'posicionar' ? 'atual' : 'feito' });
  passos.push({ texto: `Entregar uma peça ao ${outro}`, classe: fase === 'escolher' ? 'atual' : 'pendente' });
  const lista = passos.map((p, k) =>
    `<li class="${p.classe}"><span class="passo-num">${p.classe === 'feito' ? '✓' : k + 1}</span><span>${p.texto}</span></li>`).join('');
  const estadoTxt = ehComputador ? '<span>Pensando<span class="reticencias"><span>.</span><span>.</span><span>.</span></span></span>' : 'Sua vez';
  return `<div class="povo ativo" style="--cor-povo:${COR_POVO[i]}">${cab}
    <span class="povo-estado">${estadoTxt}</span>
    <ol class="povo-passos">${lista}</ol></div>`;
}

export function renderVez(el, estado, extra = {}) {
  const { resultado, fase, vez } = estado;
  const povo = resultado?.tipo === 'vitoria' ? resultado.povo : resultado ? null : vez;

  // Texto lido por leitores de tela (os cartões são visuais)
  let resumo;
  if (resultado?.tipo === 'vitoria') resumo = `Vitória dos ${POVOS[resultado.povo].nome}.`;
  else if (resultado) resumo = 'Empate na clareira.';
  else if (extra.computador === vez) resumo = 'O computador está pensando.';
  else resumo = fase === 'escolher'
    ? `Vez do ${POVOS[vez].curto}: escolham na reserva a peça que o ${POVOS[1 - vez].curto} vai colocar.`
    : `Vez do ${POVOS[vez].curto}: coloquem a peça recebida em uma casa vazia.`;

  const cor = povo === null ? 'var(--empate)' : COR_POVO[povo];
  el.style.setProperty('--cor-vez', cor);
  document.querySelector('.jogo')?.style.setProperty('--cor-vez', cor);

  el.innerHTML = `<p class="sr">${resumo}</p>${cartaoPovo(0, estado, extra)}${cartaoPovo(1, estado, extra)}`;

  // anima o cartão aceso quando muda de povo (ou quando a partida termina)
  const chave = `${povo}-${resultado ? 'fim' : ''}`;
  if (ultimaVez !== null && chave !== ultimaVez) el.classList.add('chegou');
  else el.classList.remove('chegou');
  ultimaVez = chave;
}

export function renderPlacar(el, placar) {
  el.innerHTML = `<span>Terra Firme <b>${placar[0]}</b></span><span>Igarapé <b>${placar[1]}</b></span><span>Empates <b>${placar[2]}</b></span>`;
}


/** Mini-tabuleiro 4×4 com as casas da linha destacadas. */
function mapaLinha(casas) {
  const marcadas = new Set(casas);
  const celulas = Array.from({ length: 16 }, (_, i) => `<i${marcadas.has(i) ? ' class="on"' : ''}></i>`).join('');
  return `<span class="mapa-linha" aria-hidden="true">${celulas}</span>`;
}

/**
 * Tabela de bits de uma linha vencedora: uma peça por linha da tabela,
 * um atributo por coluna. A coluna do atributo em comum fica destacada.
 */
function tabelaVitoria(linha, tabuleiro) {
  const ids = linha.casas.map(c => tabuleiro[c]);
  const comum = new Map(linha.comuns.map(c => [c.i, c.valor]));
  const cls = i => (comum.has(i) ? ' class="comum"' : '');

  const cabecalho = `<tr><th scope="col">Peça</th>${LEGENDA.map((a, i) => `<th scope="col"${cls(i)}>${a.atributo}</th>`).join('')}</tr>`;
  const corpo = ids.map(id => `
    <tr>
      <th scope="row"><span class="mini" aria-hidden="true">${pecaSVG(id)}</span><span class="sr">${descrever(id)}</span><code>${bits(id)}</code></th>
      ${LEGENDA.map((_, i) => `<td${cls(i)}>${bit(id, i)}</td>`).join('')}
    </tr>`).join('');
  const rodape = `<tr><th scope="row">Resultado</th>${LEGENDA.map((_, i) =>
    comum.has(i) ? `<td class="comum">todas ${comum.get(i)}</td>` : '<td class="misto">0 e 1</td>').join('')}</tr>`;

  const frases = linha.comuns.map(c =>
    `o bit de <b>${LEGENDA[c.i].atributo}</b> é <b>${c.valor}</b> nas 4 peças (todas ${LEGENDA[c.i].longo[c.valor]})`
  ).join('; e ');

  return `
    <h3 class="fim-linha">${mapaLinha(linha.casas)}<span>${linha.nome} do tabuleiro</span></h3>
    <div class="tabela-bits-caixa">
      <table class="tabela-bits"><thead>${cabecalho}</thead><tbody>${corpo}</tbody><tfoot>${rodape}</tfoot></table>
    </div>
    <p>Na ${linha.nome.toLowerCase()}, ${frases}.</p>
    ${htmlMapa(ids, linha.comuns.map(c => c.i))}`;
}

/**no empate: o tabuleiro final escrito em bits e a conferência das 10 linhas. */
function bitsEmpate(tabuleiro) {
  const grade = tabuleiro.map(id => `<code>${bits(id)}</code>`).join('');
  const linhas = LINHAS.map(l =>
    `<li><b>${l.nome}:</b> ${l.casas.map(c => `<code>${bits(tabuleiro[c])}</code>`).join(' ')}</li>`
  ).join('');
  return `
    <h3 class="fim-linha">A clareira em bits</h3>
    <div class="grade-bits" role="img" aria-label="Tabuleiro final em bits">${grade}</div>
    <p>Em todas as 10 linhas, cada posição de bit aparece com 0 e 1 misturados: nenhum atributo se repete nas 4 peças.</p>
    <details class="conferir">
      <summary>Conferir linha por linha</summary>
      <ul class="lista-bits">${linhas}</ul>
    </details>`;
}

export function preencherFim(tituloEl, textoEl, resultado, tabuleiro) {
  if (resultado.tipo === 'vitoria') {
    tituloEl.textContent = `Vitória dos ${POVOS[resultado.povo].nome}!`;
    textoEl.innerHTML = `<p>A peça que completou a linha foi entregue pelo ${POVOS[1 - resultado.povo].curto}.</p>`
      + resultado.linhas.map(l => tabelaVitoria(l, tabuleiro)).join('');
  }
  else {
    tituloEl.textContent = 'Empate na clareira';
    textoEl.innerHTML = '<p>As 16 moradas foram ocupadas sem nenhuma linha com característica em comum. Com dois jogadores perfeitos, todo QUARTO termina assim.</p>'
      + bitsEmpate(tabuleiro);
  }
}