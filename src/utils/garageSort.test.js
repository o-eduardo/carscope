import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  countVeiculosFavoritos,
  countVeiculosVisitaDemotados,
  filterFavoritos,
  filterSemVisitaDemotada,
  sortVeiculos,
} from './garageSort.js';
import { VISITA_PRIORIDADE } from './vehicleVisita.js';

describe('garageSort favoritos', () => {
  it('coloca favorito acima de rating A não-favorito', () => {
    const veiculos = [
      { id: 'a', rating: { letra: 'A', score: 95 }, favorito: false },
      { id: 'b', rating: { letra: 'C', score: 50 }, favorito: true, favoritadoEm: 100 },
    ];
    const sorted = sortVeiculos(veiculos, 'rating');
    assert.equal(sorted[0].id, 'b');
    assert.equal(sorted[1].id, 'a');
  });

  it('inativo favorito fica atrás de ativo não-favorito', () => {
    const veiculos = [
      { id: 'fav-inativo', favorito: true, favoritadoEm: 200, status: 'vendido' },
      { id: 'ativo', favorito: false, status: 'ativo', rating: { letra: 'D', score: 10 } },
    ];
    const sorted = sortVeiculos(veiculos, 'rating');
    assert.equal(sorted[0].id, 'ativo');
    assert.equal(sorted[1].id, 'fav-inativo');
  });

  it('entre favoritos, mais recente favoritadoEm vem primeiro', () => {
    const veiculos = [
      { id: 'old', favorito: true, favoritadoEm: 100, rating: { letra: 'A', score: 90 } },
      { id: 'new', favorito: true, favoritadoEm: 200, rating: { letra: 'B', score: 70 } },
    ];
    const sorted = sortVeiculos(veiculos, 'rating');
    assert.equal(sorted[0].id, 'new');
    assert.equal(sorted[1].id, 'old');
  });

  it('count e filter de favoritos', () => {
    const veiculos = [
      { id: '1', favorito: true },
      { id: '2', favorito: false },
      { id: '3', favorito: true },
    ];
    assert.equal(countVeiculosFavoritos(veiculos), 2);
    assert.deepEqual(
      filterFavoritos(veiculos).map((v) => v.id),
      ['1', '3']
    );
  });
});

describe('garageSort visita pós-check-in', () => {
  it('congelado vai para o fim mesmo sendo favorito A', () => {
    const veiculos = [
      {
        id: 'ruim',
        favorito: true,
        favoritadoEm: 999,
        rating: { letra: 'A', score: 95 },
        status: 'ativo',
        visita: { status: 'feita', prioridade: VISITA_PRIORIDADE.CONGELADO },
      },
      {
        id: 'ok',
        favorito: false,
        rating: { letra: 'B', score: 72 },
        status: 'ativo',
      },
    ];
    const sorted = sortVeiculos(veiculos, 'rating');
    assert.equal(sorted[0].id, 'ok');
    assert.equal(sorted[1].id, 'ruim');
  });

  it('rebaixado fica atrás de normal e à frente de congelado', () => {
    const veiculos = [
      {
        id: 'congelado',
        rating: { letra: 'A', score: 90 },
        visita: { status: 'feita', prioridade: VISITA_PRIORIDADE.CONGELADO },
      },
      {
        id: 'normal',
        rating: { letra: 'C', score: 55 },
      },
      {
        id: 'rebaixado',
        rating: { letra: 'A', score: 88 },
        visita: { status: 'feita', prioridade: VISITA_PRIORIDADE.REBAIXADO },
      },
    ];
    const sorted = sortVeiculos(veiculos, 'rating');
    assert.deepEqual(
      sorted.map((v) => v.id),
      ['normal', 'rebaixado', 'congelado']
    );
  });

  it('count e filter de demotados', () => {
    const veiculos = [
      { id: '1', visita: { prioridade: VISITA_PRIORIDADE.REBAIXADO } },
      { id: '2' },
      { id: '3', visita: { prioridade: VISITA_PRIORIDADE.CONGELADO } },
    ];
    assert.equal(countVeiculosVisitaDemotados(veiculos), 2);
    assert.deepEqual(
      filterSemVisitaDemotada(veiculos).map((v) => v.id),
      ['2']
    );
  });
});
