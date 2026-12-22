"""Testes do rating proxy e promoção soft → segunda_olhada."""

from __future__ import annotations

import unittest

from webmotors.lane import LaneSpec
from webmotors.normalize import VehicleListing
from webmotors.rating import calcular_rating_proxy, get_rating_letra, pontuar_ano
from webmotors.search_url import SearchFilters
from webmotors.triage import triage_vehicle


def _lane(lane_id: str = "NET-SEM-REVISAO", price_target: int = 52000) -> LaneSpec:
    return LaneSpec(
        id=lane_id,
        name=lane_id,
        group="C",
        filters=SearchFilters(),
        price_target=price_target,
        enabled=True,
    )


def _vehicle(**overrides) -> VehicleListing:
    base = dict(
        id=1,
        url="https://example.com/1",
        marca="TOYOTA",
        modelo="YARIS",
        versao="XLS",
        ano_fabricacao=2020,
        ano_modelo=2020,
        km=45000,
        preco=55000,
        cambio="Automático",
        cor="Prata",
        cidade="São Paulo",
        estado="SP",
        vendedor_tipo="PJ",
        vendedor_nome="Loja Teste",
        fipe_percent=97,
        good_deal=False,
        revisao_agenda=True,
        revisao_concessionaria=True,
        atributos=[],
        descricao="Carro em ótimo estado",
        foto_principal=None,
        qtd_fotos=8,
        auction=False,
        alienado=False,
    )
    base.update(overrides)
    return VehicleListing(**base)


class RatingProxyTests(unittest.TestCase):
    def test_letra_thresholds(self):
        self.assertEqual(get_rating_letra(85), "A")
        self.assertEqual(get_rating_letra(70), "B")
        self.assertEqual(get_rating_letra(50), "C")
        self.assertEqual(get_rating_letra(49), "D")

    def test_toyota_recente_promovivel(self):
        rating = calcular_rating_proxy(_vehicle())
        self.assertTrue(rating["elegivel"])
        self.assertIn(rating["letra"], ("A", "B"))
        self.assertTrue(rating["promovivel"])
        self.assertTrue(rating["taxa_proxy"])

    def test_ano_2023_max(self):
        self.assertEqual(pontuar_ano(2024), 100)


class SoftPromoteTests(unittest.TestCase):
    def test_rebaixar_b_plus_vira_segunda_olhada(self):
        # Preço acima do alvo da lane, sem FIPE forte → antes era só rebaixar
        vehicle = _vehicle(preco=56000, fipe_percent=100, km=30000, ano_modelo=2021)
        verdict = triage_vehicle(vehicle, _lane(price_target=52000))
        self.assertEqual(verdict.status, "segunda_olhada")
        self.assertTrue(verdict.rating_promoted)
        self.assertIn(verdict.rating_letra, ("A", "B"))

    def test_preco_60_62k_com_b_promove(self):
        vehicle = _vehicle(preco=61000, fipe_percent=98, km=25000, ano_modelo=2021)
        verdict = triage_vehicle(vehicle, _lane())
        self.assertEqual(verdict.status, "segunda_olhada")
        self.assertTrue(verdict.rating_promoted)

    def test_preco_acima_folga_continua_hard(self):
        vehicle = _vehicle(preco=63000)
        verdict = triage_vehicle(vehicle, _lane())
        self.assertEqual(verdict.status, "descartado")
        self.assertTrue(any("folga" in m.lower() or "62" in m for m in verdict.motivos))

    def test_leilao_continua_hard(self):
        vehicle = _vehicle(descricao="Passagem por leilão de financeira")
        verdict = triage_vehicle(vehicle, _lane())
        self.assertEqual(verdict.status, "descartado")
        self.assertFalse(verdict.rating_promoted)


if __name__ == "__main__":
    unittest.main()
