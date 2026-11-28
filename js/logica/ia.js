/**
 * ia.js — o adversário computador.
 * Lógica pura: não acessa o DOM.
 *
 * Na sua vez, o computador faz duas coisas:
 *   1. coloca no tabuleiro a peça que recebeu (fase 'posicionar');
 *   2. escolhe a peça que o adversário vai jogar (fase 'escolher').
 * As duas decisões são tomadas juntas, olhando os caminhos possíveis da partida.
 *
 * Como ele decide:
 *   - MINIMAX: supõe que os dois lados jogam o melhor possível. Uma vitória
 *     vale positivo para quem venceu e negativo para o outro; empate vale 0.
 *   - PODA ALFA-BETA: quando um caminho já se mostrou pior do que outro já
 *     analisado, o resto dele é descartado sem analisar. O resultado é o mesmo
 *     do minimax completo, só que visitando bem menos caminhos.
 *   - JOGADAS PREPARADAS: no começo da partida há caminhos demais. Ali o
 *     computador usa respostas prontas (abertura) e só garante não entregar
 *     uma peça que dê vitória ao adversário.
 *   - BUSCA COMPLETA NO FINAL: com poucas casas vazias, ele analisa todos os
 *     caminhos até o fim e joga perfeitamente.
 */
import { LINHAS } from './vitoria.js';

/** Níveis: 'facil', 'medio', 'dificil'. */
export const NIVEIS = {
    facil:   { nome: 'Fácil' },
    medio:   { nome: 'Médio' },
    dificil: { nome: 'Difícil' },
};

/** Respostas prontas para o início da partida (por simetria, todas as escolhas iniciais se equivalem). */
export const JOGADAS_PREPARADAS = {
  casasDeAbertura: [5, 6, 9, 10],   // centro do tabuleiro: cada casa central participa de 3 linhas
  limiteDeAbertura: 12,              // com 12 ou mais casas vazias, usa a abertura
  buscaCompletaAte: 9,               // com até 9 casas vazias, tenta analisar até o fim
};

// Para cada casa, as outras 3 casas de cada linha que passa por ela
const LINHAS_DA_CASA = Array.from({ length: 16 }, (_, c) =>
    LINHAS.filter(l => l.casas.includes(c)).map(l => l.casas.filter(x => x !== c)));

const INF = 1e9;
class TempoEsgotado extends Error {}

/** A peça completa uma linha vencedora se for colocada nesta casa? */
export function venceCom(tab, casa, peca) {
    for (const [a, b, c] of LINHAS_DA_CASA[casa]) {
        const x = tab[a], y = tab[b], z = tab[c];
        if (x === null || y === null || z === null) continue;
        if ((peca & x & y & z) !== 0) return true;                 // todas com bit 1
        if ((~peca & ~x & ~y & ~z & 0b1111) !== 0) return true;    // todas com bit 0
        }
        
        return false;
}

const vazias = tab => tab.reduce((v, p, i) => (p === null ? (v.push(i), v) : v), []);

/** Peças que o adversário NÃO consegue usar para vencer já na próxima jogada. */
export function pecasSeguras(tab, reserva) {
    const livres = vazias(tab);
    return reserva.filter(p => !livres.some(c => venceCom(tab, c, p)));
}

/**
 * Valor da posição para quem vai jogar (colocar `mao` e depois entregar uma peça).
 * Negamax: o valor para um lado é o negativo do valor para o outro.
 * @returns número > 0: quem joga vence; < 0: perde; 0: empate ou desconhecido.
 */
function negamax(tab, reserva, mao, prof, alfa, beta, ctx, poda) {
    ctx.nos++;
    if (ctx.prazo && (ctx.nos & 1023) === 0 && Date.now() > ctx.prazo) throw new TempoEsgotado();
    
    const livres = vazias(tab);
    for (const c of livres) if (venceCom(tab, c, mao)) return 100 + livres.length; // vence agora (quanto antes, melhor)
    if (reserva.length === 0) return 0;   // última peça, sem vitória: empate
    if (prof === 0) return 0;             // não olhou mais longe: valor desconhecido

    let melhor = -INF;
    for (const c of livres) {
    tab[c] = mao;
    for (let k = 0; k < reserva.length; k++) {
        const p = reserva[k];
        const resto = reserva.slice(0, k).concat(reserva.slice(k + 1));
        const v = -negamax(tab, resto, p, prof - 1, -beta, -alfa, ctx, poda);
        if (v > melhor) melhor = v;
        if (poda) {
            if (melhor > alfa) alfa = melhor;
            if (alfa >= beta) { tab[c] = null; return melhor; }   // poda: o resto deste caminho não muda a decisão
            }
        }
        tab[c] = null;
    }
    return melhor;
}

/** Avalia uma posição com ou sem poda (usado nos testes para comparar). */
export function avaliar(tab, reserva, mao, prof, { poda = true } = {}) {
    const ctx = { nos: 0 };
    const valor = negamax([...tab], [...reserva], mao, prof, -INF, INF, ctx, poda);
    return { valor, nos: ctx.nos };
}

function embaralhar(lista, aleatorio) {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/** Busca na raiz: testa cada (casa, peça) e guarda a melhor. casa = null quando só falta entregar. */
function buscarRaiz(tab, reserva, mao, prof, ctx, aleatorio) {
    const casas = mao === null ? [null] : embaralhar(vazias(tab), aleatorio);
    let melhor = { valor: -INF, casa: null, peca: null };
    let alfa = -INF;
    for (const c of casas) {
        if (c !== null) {
        if (venceCom(tab, c, mao)) return { valor: INF, casa: c, peca: null };   // vitória imediata
        tab[c] = mao;
    }
    if (reserva.length === 0) {           // colocou a última peça: empate
        if (c !== null) tab[c] = null;
        if (melhor.valor < 0) melhor = { valor: 0, casa: c, peca: null };
        continue;
    }

    for (const p of embaralhar(reserva, aleatorio)) {
        const resto = reserva.filter(x => x !== p);
        const v = -negamax(tab, resto, p, prof - 1, -INF, -alfa, ctx, true);
        if (v > melhor.valor) melhor = { valor: v, casa: c, peca: p };
        if (v > alfa) alfa = v;
    }
    if (c !== null) tab[c] = null;
    }
    return melhor;
}

/**
 * Decide a jogada do computador.
 * @param estado  estado da partida (de regras.js), na vez do computador
 * @param nivel   'facil' | 'medio' | 'dificil'
 * @param opcoes  { aleatorio = Math.random, limiteMs = 900 }
 * @returns { casa, peca, caminhos, profundidade, completa, fonte }
 *   casa:  onde colocar a peça recebida (null se a fase é só escolher)
 *   peca:  peça a entregar (null se a partida termina ao colocar)
 *   caminhos: quantas posições foram analisadas
 *   completa: true se analisou até o fim da partida
 *   fonte: 'vitoria' (vence agora) | 'preparada' | 'busca' | 'aleatoria'
 */
export function jogadaComputador(estado, nivel = 'medio', { aleatorio = Math.random, limiteMs = 900 } = {}) {
    const tab = [...estado.tabuleiro];
    const reserva = [...estado.reserva];
    const mao = estado.fase === 'posicionar' ? estado.mao : null;
    const livres = vazias(tab);
  const sorteia = lista => lista[Math.floor(aleatorio() * lista.length)];

  // Vitória imediata: todos os níveis aproveitam
    if (mao !== null) {
        const vence = livres.find(c => venceCom(tab, c, mao));
        if (vence !== undefined) return { casa: vence, peca: null, caminhos: livres.length, profundidade: 1, completa: true, fonte: 'vitoria' };
    }

  // FÁCIL: joga ao acaso (pode entregar peça perigosa)
    if (nivel === 'facil') {
        const casa = mao === null ? null : sorteia(livres);
        const peca = reserva.length ? sorteia(reserva) : null;
        return { casa, peca, caminhos: 1, profundidade: 0, completa: false, fonte: 'aleatoria' };
    }

  // JOGADAS PREPARADAS (abertura) — Médio sempre usa; Difícil usa no começo
    const vaziasDepois = livres.length - (mao === null ? 0 : 1);
    if (nivel === 'medio' || vaziasDepois >= JOGADAS_PREPARADAS.limiteDeAbertura) {
        let casa = null;
        let caminhos = 0;
        if (mao !== null) {
        // prefere as casas centrais quando o tabuleiro está quase vazio; depois, qualquer casa
        const centro = JOGADAS_PREPARADAS.casasDeAbertura.filter(c => tab[c] === null);
        const candidatas = livres.length >= 14 && centro.length ? centro : livres;
        // escolhe uma casa que deixe pelo menos uma peça segura para entregar
        const comSeguras = embaralhar(candidatas, aleatorio).find(c => {
            tab[c] = mao; const ok = pecasSeguras(tab, reserva).length > 0; tab[c] = null; caminhos++; return ok;
        });
        casa = comSeguras ?? sorteia(candidatas);
        tab[casa] = mao;
    }
    const seguras = pecasSeguras(tab, reserva);
    caminhos += reserva.length;
    const peca = reserva.length ? sorteia(seguras.length ? seguras : reserva) : null;
    if (nivel === 'medio' || vaziasDepois >= JOGADAS_PREPARADAS.limiteDeAbertura) {
        return { casa, peca, caminhos, profundidade: 1, completa: false, fonte: livres.length >= 14 ? 'preparada' : 'busca' };
        }
    }

  // DIFÍCIL: minimax com poda alfa-beta, aprofundando enquanto houver tempo
    const ctx = { nos: 0, prazo: Date.now() + limiteMs };
    const maxProf = livres.length;          // número de vezes até o tabuleiro encher
    let melhor = null, prof = 0, completa = false;
    for (let d = 1; d <= maxProf; d++) {
        if (livres.length > JOGADAS_PREPARADAS.buscaCompletaAte && d > 2) break;
        try {
        const r = buscarRaiz([...tab], reserva, mao, d, ctx, aleatorio);
        melhor = r; prof = d;
        completa = d === maxProf;
        if (Math.abs(r.valor) >= 100) { completa = true; break; } // já achou vitória/derrota forçada
        } catch (e) {
        if (!(e instanceof TempoEsgotado)) throw e;
        break;
        }
    }
  if (!melhor) {                           // sem tempo nem para profundidade 1: joga seguro
    const casa = mao === null ? null : livres[0];
    if (casa !== null) tab[casa] = mao;
    const seguras = pecasSeguras(tab, reserva);
    return { casa, peca: (seguras[0] ?? reserva[0] ?? null), caminhos: ctx.nos, profundidade: 0, completa: false, fonte: 'busca' };
    }
    return { casa: melhor.casa, peca: melhor.peca, caminhos: ctx.nos, profundidade: prof, completa, fonte: 'busca' };
}
