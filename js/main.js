/**
 * main.js — liga a lógica (js/logica) à tela (js/tela).
 * É o único arquivo que guarda estado e trata eventos.
 */
import { criarPartida, escolherPeca, posicionarPeca } from './logica/regras.js';
import { renderTabuleiro, renderReserva } from './tela/tabuleiro.js';
import { renderMao } from './tela/bits.js';
import { renderVez, renderPlacar, preencherFim } from './tela/painel.js';
import { trocarAtributo } from './tela/grafo.js';
import { jogadaComputador, NIVEIS } from './logica/ia.js';

const $ = sel => document.querySelector(sel);
const el = {
  tabuleiro: $('#tabuleiro'), reserva: $('#reserva'), mao: $('#mao'),
  vez: $('#vez'), placar: $('#placar'),
  fim: $('#fim'), fimTitulo: $('#fim-titulo'), fimTexto: $('#fim-texto'),
  jogo: $('.jogo'), modo: $('#modo'),
};
el.fimTexto.addEventListener('click', trocarAtributo);

const placar = [0, 0, 0]; // Terra Firme, Igarapé, empates
let quemComeca = 0;
let estado;

// Adversário: 'pessoa' ou um nível do computador ('facil', 'medio', 'dificil').
// Contra o computador, ele joga como Igarapé (povo 1).
const COMPUTADOR = 1;
let modo = 'pessoa';
let pensando = false;      // true enquanto o computador decide e joga: a pessoa fica bloqueada
let analise = null;        // o que o computador analisou na última jogada
let partidaId = 0;         // evita que uma jogada atrasada caia numa partida nova

const contraComputador = () => modo !== 'pessoa';
const vezDoComputador = () => contraComputador() && estado.fase !== 'fim' && estado.vez === COMPUTADOR;
// Ritmo do computador (em milissegundos): devagar o bastante para a turma acompanhar.
const RITMO = {
  pensar: 1800,    // tempo mínimo mostrando "Pensando…" antes de colocar a peça
  entregar: 1800,  // pausa entre colocar a peça e entregar a próxima, para ver onde ele jogou
};

function render() {
  renderTabuleiro(el.tabuleiro, estado);
  renderReserva(el.reserva, estado);
  renderMao(el.mao, estado);
  renderVez(el.vez, estado, {
    computador: contraComputador() ? COMPUTADOR : null,
    nivel: contraComputador() ? NIVEIS[modo].nome : '',
    pensando, analise,
  });
  el.jogo.classList.toggle('pensando', pensando || vezDoComputador());
  renderPlacar(el.placar, placar);
}
/** no celular, traz a faixa da vez de volta à tela quando ela some de vista. */
function mostrarVez() {
  const r = el.vez.getBoundingClientRect();
  if (r.top < 0 || r.bottom > window.innerHeight) {
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.vez.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' });
  }
}

function focar(seletor) {
  document.querySelector(seletor)?.focus({ preventScroll: true });
}

function novaPartida() {
  partidaId++;
  pensando = false;
  analise = null;
  estado = criarPartida(quemComeca);
  quemComeca = 1 - quemComeca;
  el.fim.hidden = true;
  render();
  if (vezDoComputador()) jogarComputador();
  else focar('.ficha.disponivel');
}

/** A vez do computador: decide, coloca a peça recebida e entrega uma peça, com pausas para a turma acompanhar. */
function jogarComputador() {
  const id = partidaId;
  pensando = true;
  render();
  const inicio = Date.now();
  // um instante para a tela mostrar "Pensando…" antes de o computador começar a calcular
  setTimeout(() => {
    if (id !== partidaId) return;
    const j = jogadaComputador(estado, modo);
    // se ele decidiu rápido, espera até completar o tempo mínimo de "Pensando…"
    const falta = Math.max(0, RITMO.pensar - (Date.now() - inicio));
    setTimeout(() => {
      if (id !== partidaId) return;
      analise = j;
      if (estado.fase === 'posicionar') {
        atualizar(posicionarPeca(estado, j.casa));
        destacar(`[data-casa="${j.casa}"]`);
        if (estado.fase === 'fim') { pensando = false; render(); return; }
      }
      setTimeout(() => {
        if (id !== partidaId) return;
        pensando = false;
        atualizar(escolherPeca(estado, j.peca));
      }, RITMO.entregar);
    }, falta);
  }, 150);
}

/** Pisca a casa onde o computador jogou. */
function destacar(seletor) {
  const alvo = document.querySelector(seletor);
  if (!alvo) return;
  alvo.classList.add('recem');
  setTimeout(() => alvo.classList.remove('recem'), 1800);
}

function atualizar(novoEstado) {
  if (novoEstado === estado) return; // jogada inválida: nada muda
  estado = novoEstado;
  render();

  if (estado.fase === 'fim') {
    if (estado.resultado.tipo === 'vitoria') placar[estado.resultado.povo]++;
    else placar[2]++;
    renderPlacar(el.placar, placar);
    preencherFim(el.fimTitulo, el.fimTexto, estado.resultado, estado.tabuleiro);
    el.fim.hidden = false;
    $('#fim-nova').focus();
  } else if (vezDoComputador()) {
    if (!pensando) jogarComputador();
  } else if (estado.fase === 'posicionar') {
    focar('.casa.livre');
    mostrarVez();
  } else {
    focar('.ficha.disponivel');
  }
}

/** A pessoa só joga quando é a vez dela e o computador não está pensando. */
const podeJogar = () => !pensando && !vezDoComputador();

el.tabuleiro.addEventListener('click', e => {
  const b = e.target.closest('[data-casa]');
  if (b && podeJogar()) atualizar(posicionarPeca(estado, Number(b.dataset.casa)));
});
el.reserva.addEventListener('click', e => {
  const b = e.target.closest('[data-peca]');
  if (b && podeJogar()) atualizar(escolherPeca(estado, Number(b.dataset.peca)));
});
$('#nova').addEventListener('click', novaPartida);
el.modo.addEventListener('change', () => {
  modo = el.modo.value;
  placar.fill(0);       // novo adversário, placar novo
  quemComeca = 0;       // a pessoa começa
  novaPartida();
});
el.mao.addEventListener('click', e => {
  if (e.target.closest('#rever-bits')) {el.fim.hidden = false; $('#fim-nova').focus();}
});
$('#fim-nova').addEventListener('click', novaPartida);
$('#fim-ver').addEventListener('click', () => { el.fim.hidden = true; $('#nova').focus(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !el.fim.hidden) el.fim.hidden = true;
});

novaPartida();