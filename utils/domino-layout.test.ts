import { describe, expect, it } from "vitest";
import { dimensoesCorrente, escalaCorrente, layoutCorrente, type PedraDeLayout, type PosicaoCorrente } from "./domino-layout";

type LadoFisico = "esquerda" | "direita" | "topo" | "base";
type Ponta = "esquerda" | "direita";
type ValoresPedra = { esquerda: number; direita: number };

function ocupa(posicao: PosicaoCorrente, lado: number) {
  return {
    left: posicao.x,
    right: posicao.x + (posicao.vertical ? lado / 2 : lado),
    top: posicao.y,
    bottom: posicao.y + (posicao.vertical ? lado : lado / 2),
  };
}

function assertSemSobreposicao(layout: readonly PosicaoCorrente[], lado: number) {
  for (let i = 0; i < layout.length; i += 1) {
    const a = ocupa(layout[i], lado);
    for (let j = i + 1; j < layout.length; j += 1) {
      const b = ocupa(layout[j], lado);
      const sobrepoe = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      expect(sobrepoe).toBe(false);
    }
  }
}

/** Lado físico onde cada ponta da pedra é desenhada. */
function ladoDaPonta(posicao: PosicaoCorrente, ponta: Ponta): LadoFisico {
  if (posicao.vertical) return ponta === "esquerda" ? "topo" : "base";
  if (posicao.sentido === 1) return ponta === "esquerda" ? "esquerda" : "direita";
  return ponta === "esquerda" ? "direita" : "esquerda";
}

/** Números visíveis em cada lado da pedra, segundo o sentido da fileira. */
function numerosNaPedra(posicao: PosicaoCorrente, valores: ValoresPedra): Partial<Record<LadoFisico, number>> {
  return {
    [ladoDaPonta(posicao, "esquerda")]: valores.esquerda,
    [ladoDaPonta(posicao, "direita")]: valores.direita,
  };
}

describe("layoutCorrente", () => {
  it("mantém pedras e carroças dentro de 184x160 sem sobreposição", () => {
    const pedras: PedraDeLayout[] = Array.from({ length: 24 }, (_, index) => ({
      a: index % 5 === 0 ? 4 : index % 6,
      b: index % 5 === 0 ? 4 : (index + 2) % 6,
    }));
    const lado = 24;
    const largura = 184;
    const altura = 160;
    const layout = layoutCorrente(24, largura, lado, pedras);
    const dimensoes = dimensoesCorrente(layout, lado);
    expect(layout).toHaveLength(24);
    expect(layout.some((posicao) => posicao.vertical)).toBe(true);
    expect(dimensoes.width).toBeLessThanOrEqual(largura);
    expect(dimensoes.height).toBeLessThanOrEqual(altura);
    assertSemSobreposicao(layout, lado);
    for (const posicao of layout) {
      const caixa = ocupa(posicao, lado);
      expect(caixa.left).toBeGreaterThanOrEqual(0);
      expect(caixa.top).toBeGreaterThanOrEqual(0);
      expect(caixa.right).toBeLessThanOrEqual(largura);
      expect(caixa.bottom).toBeLessThanOrEqual(altura);
    }
  });

  it("alterna o sentido e mantém a curva com distância para a próxima linha", () => {
    const layout = layoutCorrente(8, 176, 44);
    expect(layout).toEqual([
      { x: 0, y: 11, vertical: false, sentido: 1 },
      { x: 44, y: 11, vertical: false, sentido: 1 },
      { x: 88, y: 11, vertical: false, sentido: 1 },
      { x: 143, y: 0, vertical: true, sentido: 1 },
      { x: 132, y: 63, vertical: false, sentido: -1 },
      { x: 88, y: 63, vertical: false, sentido: -1 },
      { x: 44, y: 63, vertical: false, sentido: -1 },
      { x: 0, y: 63, vertical: false, sentido: -1 },
    ]);
    assertSemSobreposicao(layout, 44);
  });

  it("posiciona uma carroça em pé mesmo no meio da fileira", () => {
    const layout = layoutCorrente(3, 180, 44, [{ a: 1, b: 1 }, { a: 2, b: 4 }, { a: 3, b: 5 }]);
    expect(layout[0]).toEqual({ x: 11, y: 0, vertical: true, sentido: 1 });
    expect(layout[1]).toEqual({ x: 44, y: 11, vertical: false, sentido: 1 });
  });

  it("retorna vazio para dimensões inválidas", () => {
    expect(layoutCorrente(3, 0, 44)).toEqual([]);
    expect(layoutCorrente(0, 220, 44)).toEqual([]);
  });
});

describe("escalaCorrente", () => {
  it("respeita o zoom mínimo e máximo", () => {
    expect(escalaCorrente(300, 500, 20, 30)).toBe(3.05);
    expect(escalaCorrente(300, 500, 1000, 900, 1.1)).toBe(1.1);
  });

  it("nunca aumenta quando o conteúdo da corrente cresce", () => {
    const escalas = [
      escalaCorrente(300, 500, 30, 36, 1.1),
      escalaCorrente(300, 500, 180, 36, 1.1),
      escalaCorrente(300, 500, 360, 72, 1.1),
      escalaCorrente(300, 500, 720, 108, 1.1),
    ];
    expect(escalas).toEqual([...escalas].sort((a, b) => b - a));
    expect(escalas.every((escala) => escala >= 1.1 && escala <= 3.05)).toBe(true);
  });
});

describe("encaixe dos números na corrente", () => {
  it("encosta números iguais nas 24 pedras, inclusive nas curvas e nas carroças", () => {
    const lado = 24;
    const largura = 184;
    const carrocas = new Set([2, 5, 9, 16, 19]);

    // Corrente encadeada: a direita de cada pedra é a esquerda da seguinte.
    const pedras: ValoresPedra[] = [];
    let esquerda = 3;
    for (let index = 0; index < 24; index += 1) {
      const direita = carrocas.has(index) ? esquerda : (esquerda + 1 + (index % 3)) % 7;
      pedras.push({ esquerda, direita });
      esquerda = direita;
    }
    for (let index = 0; index < pedras.length - 1; index += 1) {
      expect(pedras[index].direita).toBe(pedras[index + 1].esquerda);
    }
    expect(pedras.filter((pedra) => pedra.esquerda === pedra.direita)).toHaveLength(carrocas.size);

    const layout = layoutCorrente(pedras.length, largura, lado, pedras.map((pedra) => ({ a: pedra.esquerda, b: pedra.direita })));
    expect(layout).toHaveLength(24);
    expect(layout.filter((posicao) => posicao.sentido === 1).length).toBeGreaterThan(0);
    expect(layout.filter((posicao) => posicao.sentido === -1).length).toBeGreaterThan(0);
    expect(layout.filter((posicao) => posicao.vertical).length).toBeGreaterThanOrEqual(6);
    assertSemSobreposicao(layout, lado);

    const fileira = (posicao: PosicaoCorrente) => Math.floor(posicao.y / (lado + 8));

    for (let index = 0; index < layout.length - 1; index += 1) {
      const atual = layout[index];
      const proxima = layout[index + 1];
      const desce = fileira(proxima) > fileira(atual);
      const mapaAtual = numerosNaPedra(atual, pedras[index]);
      const mapaProxima = numerosNaPedra(proxima, pedras[index + 1]);

      // Lado de cada pedra que encosta na vizinha da corrente.
      const paraODireita = proxima.x > atual.x;
      const ladoAtual: LadoFisico = atual.vertical || desce ? "base" : paraODireita ? "direita" : "esquerda";
      const ladoProxima: LadoFisico = proxima.vertical
        ? "topo"
        : desce
          ? (proxima.sentido === 1 ? "esquerda" : "direita")
          : (paraODireita ? "esquerda" : "direita");

      expect(mapaAtual[ladoAtual]).toBe(pedras[index].direita);
      expect(mapaProxima[ladoProxima]).toBe(pedras[index + 1].esquerda);
      expect(mapaAtual[ladoAtual]).toBe(mapaProxima[ladoProxima]);

      if (!atual.vertical && !desce) {
        // Pedra deitada: a direita fica voltada para a pedra seguinte.
        expect(ladoDaPonta(atual, "direita")).toBe(paraODireita ? "direita" : "esquerda");
        expect(ladoDaPonta(atual, "esquerda")).toBe(paraODireita ? "esquerda" : "direita");
      }

      if (!proxima.vertical && !desce) {
        // E a esquerda da seguinte fica voltada para a pedra anterior.
        expect(ladoDaPonta(proxima, "esquerda")).toBe(paraODireita ? "esquerda" : "direita");
        expect(ladoDaPonta(proxima, "direita")).toBe(paraODireita ? "direita" : "esquerda");
      }

      if (desce) {
        // Curva em pé: a direita desce para a fileira seguinte, que expõe a
        // esquerda no lado de fora da mesa.
        expect(atual.vertical).toBe(true);
        expect(ladoDaPonta(atual, "direita")).toBe("base");
        expect(ladoDaPonta(proxima, "esquerda")).toBe(proxima.sentido === 1 ? "esquerda" : "direita");
      }
    }

    // Carroças e curvas continuam com topo = esquerda e base = direita.
    for (const [index, posicao] of layout.entries()) {
      if (!posicao.vertical) continue;
      expect(ladoDaPonta(posicao, "esquerda")).toBe("topo");
      expect(ladoDaPonta(posicao, "direita")).toBe("base");
      expect(numerosNaPedra(posicao, pedras[index]).topo).toBe(pedras[index].esquerda);
      expect(numerosNaPedra(posicao, pedras[index]).base).toBe(pedras[index].direita);
    }
  });
});
