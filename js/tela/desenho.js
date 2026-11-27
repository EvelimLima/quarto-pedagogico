/**
 * desenho.js — desenha uma peça em SVG, EM PÉ e vista em perspectiva, a partir dos seus bits.
 * Não há imagens: a peça é gerada pela sua representação binária.
 *
 *   cor       → madeira clara (Solimões) ou escura (Rio Negro)
 *   altura    → MESMA largura; só a altura muda (baixa ou alta)
 *   forma     → cilindro (semente de Olho-de-Boi) ou bloco quadrado (cesto)
 *   estrutura → maciça ou oca (furo no topo)
 *
 * Tudo cabe numa caixa 100 × 100, com a base sempre no mesmo lugar,
 * para que peças altas e baixas fiquem lado a lado na mesma linha de chão.
 */
import { bit } from '../logica/pecas.js';

const CX = 50;          // centro horizontal
const RX = 30;          // meia largura da peça (igual para todas)
const RY = 14;          // "achatamento" da perspectiva no topo
const CHAO = 82;        // centro da base (onde a peça encosta no chão)
const ALTURA = [24, 60];  // altura do corpo: baixa, alta

const MADEIRA = [
  // clara (Solimões)
  { topo: '#F1DDB4', luz: '#E6C893', sombra: '#B88A52', anel: '#C9A26C', borda: '#8F6B38' },
  // escura (Rio Negro)
  { topo: '#8A5634', luz: '#6E4126', sombra: '#3E2414', anel: '#B07A50', borda: '#D9B98F' },
];

export function pecaSVG(id) {
  const escura = bit(id, 0), alta = bit(id, 1), quadrada = bit(id, 2), oca = bit(id, 3);
  const m = MADEIRA[escura];
  const h = ALTURA[alta];
  const topo = CHAO - h;                 // centro do topo
  const g = `g${id}`;                    // ids únicos por peça (gradientes)

  // sombra no chão
  let d = `<ellipse cx="${CX}" cy="${CHAO + 4}" rx="${RX + 6}" ry="${RY * 0.8}" fill="rgba(0,0,0,.28)"/>`;

  if (quadrada) {
    // bloco: duas faces laterais + topo em losango
    const L = CX - RX, R = CX + RX;
    d += `<polygon points="${L},${topo} ${CX},${topo + RY} ${CX},${CHAO + RY} ${L},${CHAO}" fill="${m.luz}" stroke="${m.borda}" stroke-width="1.4"/>`;
    d += `<polygon points="${CX},${topo + RY} ${R},${topo} ${R},${CHAO} ${CX},${CHAO + RY}" fill="${m.sombra}" stroke="${m.borda}" stroke-width="1.4"/>`;
    d += `<polygon points="${L},${topo} ${CX},${topo - RY} ${R},${topo} ${CX},${topo + RY}" fill="${m.topo}" stroke="${m.borda}" stroke-width="1.4"/>`;
    // trama de cesto no topo
    for (const f of [0.33, 0.66]) {
      d += `<line x1="${L + RX * f}" y1="${topo - RY * f}" x2="${CX + RX * f}" y2="${topo + RY * (1 - f)}" stroke="${m.anel}" stroke-width="1"/>`;
      d += `<line x1="${L + RX * f}" y1="${topo + RY * f}" x2="${CX + RX * f}" y2="${topo - RY * (1 - f)}" stroke="${m.anel}" stroke-width="1"/>`;
    }
    if (oca) {
      const k = 0.42;
      d += `<polygon points="${CX - RX * k},${topo} ${CX},${topo - RY * k} ${CX + RX * k},${topo} ${CX},${topo + RY * k}" fill="#140B05"/>`;
    }
  } else {
    // cilindro: corpo com degradê + topo em elipse
    d += `<defs><linearGradient id="${g}" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="${m.luz}"/><stop offset=".45" stop-color="${m.topo}"/><stop offset="1" stop-color="${m.sombra}"/>
    </linearGradient></defs>`;
    d += `<path d="M${CX - RX},${topo} V${CHAO} A${RX},${RY} 0 0 0 ${CX + RX},${CHAO} V${topo} Z" fill="url(#${g})" stroke="${m.borda}" stroke-width="1.4"/>`;
    d += `<ellipse cx="${CX}" cy="${topo}" rx="${RX}" ry="${RY}" fill="${m.topo}" stroke="${m.borda}" stroke-width="1.4"/>`;
    // anéis da semente no topo
    d += `<ellipse cx="${CX}" cy="${topo}" rx="${RX * 0.68}" ry="${RY * 0.68}" fill="none" stroke="${m.anel}" stroke-width="1"/>`;
    if (oca) d += `<ellipse cx="${CX}" cy="${topo}" rx="${RX * 0.42}" ry="${RY * 0.42}" fill="#140B05"/>`;
    else d += `<ellipse cx="${CX}" cy="${topo}" rx="${RX * 0.36}" ry="${RY * 0.36}" fill="none" stroke="${m.anel}" stroke-width="1"/>`;
  }

  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${d}</svg>`;
}