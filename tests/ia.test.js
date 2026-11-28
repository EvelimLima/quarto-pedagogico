// Testes do adversário computador. Rodar com: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarPartida, escolherPeca, posicionarPeca } from '../js/logica/regras.js';
import { venceCom, pecasSeguras, avaliar, jogadaComputador } from '../js/logica/ia.js';

// Gerador de números previsível, para os testes darem sempre o mesmo resultado
function semente(s) {
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

// Monta um estado de partida a partir de um tabuleiro (16 posições, null = vazia)
function estadoCom(tabuleiro, mao, vez = 1) {
    const usadas = new Set(tabuleiro.filter(p => p !== null));
    if (mao !== null) usadas.add(mao);
    const reserva = [...Array(16).keys()].filter(p => !usadas.has(p));
    return { tabuleiro, reserva, vez, fase: mao === null ? 'escolher' : 'posicionar', mao, resultado: null };
}

const vazio = () => Array(16).fill(null);

test('reconhece a casa que completa uma linha vencedora', () => {
  const t = vazio(); t[0] = 0b0100; t[1] = 0b0101; t[2] = 0b0110;  // 3 peças claras e altas na linha 1
  assert.equal(venceCom(t, 3, 0b0111), true);    // clara e alta: vence
  assert.equal(venceCom(t, 3, 0b1000), false);   // escura e baixa: nada em comum com todas
});

test('peças seguras: não entrega peça que dá vitória ao adversário', () => {
    const t = vazio(); t[0] = 0b0100; t[1] = 0b0101; t[2] = 0b0110;
    const seguras = pecasSeguras(t, [0b0111, 0b1000, 0b1011]);
  assert.deepEqual(seguras, [0b1000, 0b1011]);  // 0111 é clara e alta como as outras 3: completaria a linha
});

for (const nivel of ['facil', 'medio', 'dificil']) {
    test(`nível ${nivel}: sempre aproveita a vitória imediata`, () => {
        const t = vazio(); t[0] = 0b0100; t[1] = 0b0101; t[2] = 0b0110;
        const j = jogadaComputador(estadoCom(t, 0b0111), nivel, { aleatorio: semente(1) });
        assert.equal(j.casa, 3);
    });
}

for (const nivel of ['medio', 'dificil']) {
    test(`nível ${nivel}: nunca entrega peça perigosa quando existe uma segura`, () => {
        const aleatorio = semente(7);
        for (let rodada = 0; rodada < 40; rodada++) {
        // partida aleatória até o meio
        let e = criarPartida(0);
        const passos = 4 + Math.floor(aleatorio() * 6);
        for (let k = 0; k < passos && e.fase !== 'fim'; k++) {
            e = escolherPeca(e, e.reserva[Math.floor(aleatorio() * e.reserva.length)]);
            const livres = e.tabuleiro.map((p, i) => (p === null ? i : -1)).filter(i => i >= 0);
            e = posicionarPeca(e, livres[Math.floor(aleatorio() * livres.length)]);
        }
        if (e.fase !== 'escolher') continue;
        const j = jogadaComputador(e, nivel, { aleatorio, limiteMs: 300 });
        const seguras = pecasSeguras(e.tabuleiro, e.reserva);
        if (seguras.length) assert.ok(seguras.includes(j.peca), `entregou ${j.peca}, seguras: ${seguras}`);
        }
    });
}

test('poda alfa-beta dá o MESMO resultado do minimax completo, visitando menos caminhos', () => {
    const aleatorio = semente(3);
    let comparadas = 0;
    for (let rodada = 0; rodada < 30 && comparadas < 12; rodada++) {
        // posição de final de partida: 5 casas vazias
        let e = criarPartida(0);
        while (e.fase !== 'fim' && e.tabuleiro.filter(p => p === null).length > 5) {
        e = escolherPeca(e, e.reserva[Math.floor(aleatorio() * e.reserva.length)]);
        const livres = e.tabuleiro.map((p, i) => (p === null ? i : -1)).filter(i => i >= 0);
        e = posicionarPeca(e, livres[Math.floor(aleatorio() * livres.length)]);
        }
        if (e.fase !== 'escolher') continue;
        const mao = e.reserva[0];
        const reserva = e.reserva.slice(1);
        const comPoda = avaliar(e.tabuleiro, reserva, mao, 5, { poda: true });
        const semPoda = avaliar(e.tabuleiro, reserva, mao, 5, { poda: false });
        assert.equal(comPoda.valor, semPoda.valor);
        assert.ok(comPoda.nos <= semPoda.nos);
        comparadas++;
    }
    assert.ok(comparadas >= 5, `só ${comparadas} posições comparadas`);
});

    test('difícil: no fim da partida analisa até o final (jogo perfeito)', () => {
    // tabuleiro sem vitória com 6 casas vazias
    const ordem = [0, 1, 2, 12, 3, 4, 5, 8, 6, 9];  // peças de uma partida que termina empatada
    const t = vazio(); ordem.forEach((p, i) => { t[i] = p; });
    const e = estadoCom(t, 10);
    const j = jogadaComputador(e, 'dificil', { aleatorio: semente(5), limiteMs: 3000 });
    assert.equal(j.completa, true);
    assert.ok(t[j.casa] === null);
});

test('todas as jogadas são válidas e cada partida contra si mesmo termina', () => {
    const aleatorio = semente(11);
    for (const nivel of ['facil', 'medio', 'dificil']) {
        let e = criarPartida(0);
        let guarda = 0;
        while (e.fase !== 'fim' && guarda++ < 40) {
        const j = jogadaComputador(e, nivel, { aleatorio, limiteMs: 150 });
        if (e.fase === 'posicionar') {
            const depois = posicionarPeca(e, j.casa);
            assert.notEqual(depois, e, `${nivel}: casa inválida ${j.casa}`);
            e = depois;
            if (e.fase === 'fim') break;
        }
        const depois = escolherPeca(e, j.peca);
        assert.notEqual(depois, e, `${nivel}: peça inválida ${j.peca}`);
        e = depois;
        }
        assert.equal(e.fase, 'fim', `${nivel}: a partida não terminou`);
    }
});

test('difícil decide rápido em qualquer momento da partida', () => {
    const aleatorio = semente(21);
    let e = criarPartida(0);
    while (e.fase !== 'fim') {
        const inicio = Date.now();
        const j = jogadaComputador(e, 'dificil', { aleatorio, limiteMs: 900 });
        assert.ok(Date.now() - inicio < 2000, 'demorou mais de 2 s');
        if (e.fase === 'posicionar') { e = posicionarPeca(e, j.casa); if (e.fase === 'fim') break; }
        e = escolherPeca(e, j.peca);
    }
});
