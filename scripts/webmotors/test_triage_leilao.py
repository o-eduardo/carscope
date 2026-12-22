"""Testes: descarte de leilão, Auction e Alienado."""

from __future__ import annotations

import unittest

from webmotors.lane import LaneSpec
from webmotors.normalize import VehicleListing, normalize_listing
from webmotors.search_url import SearchFilters
from webmotors.triage import triage_vehicle


def _lane() -> LaneSpec:
    return LaneSpec(
        id="NET-SEM-REVISAO",
        name="Rede",
        group="test",
        filters=SearchFilters(),
        price_target=55000,
    )


def _vehicle(**overrides) -> VehicleListing:
    base = dict(
        id=100,
        url="https://www.webmotors.com.br/comprar/x/y/z/4-portas/2020/100",
        marca="NISSAN",
        modelo="VERSA",
        versao="1.6",
        ano_fabricacao=2019,
        ano_modelo=2019,
        km=40000,
        preco=50000.0,
        cambio="Automática",
        cor="Branco",
        cidade="São Paulo",
        estado="SP",
        vendedor_tipo="PF",
        vendedor_nome="PF",
        fipe_percent=90,
        good_deal=False,
        revisao_agenda=False,
        revisao_concessionaria=False,
        atributos=[],
        descricao="Carro em ótimo estado",
        foto_principal=None,
        qtd_fotos=5,
        lane_id="NET-SEM-REVISAO",
        lane_ids=["NET-SEM-REVISAO"],
        raw_unique_id=100,
        auction=False,
        alienado=False,
    )
    base.update(overrides)
    return VehicleListing(**base)


class NormalizeAuctionAlienadoTests(unittest.TestCase):
    def test_normalize_auction_and_alienado(self):
        item = {
            "UniqueId": 123,
            "LongComment": "ok",
            "FipePercent": 90,
            "GoodDeal": False,
            "Specification": {
                "Make": {"Value": "NISSAN"},
                "Model": {"Value": "MARCH"},
                "Version": {"Value": "1.6"},
                "YearFabrication": "2017",
                "YearModel": 2018,
                "Odometer": 48000,
                "Transmission": "CVT",
                "NumberPorts": "4",
                "Auction": True,
                "VehicleAttributes": [{"Name": "Alienado"}, {"Name": "IPVA pago"}],
                "Color": {"Primary": "Prata"},
            },
            "Prices": {"Price": 55000},
            "Seller": {"SellerType": "PF", "City": "SP", "State": "SP"},
            "Media": {"Photos": []},
        }
        listing = normalize_listing(item, lane_id="TEST")
        assert listing is not None
        self.assertTrue(listing.auction)
        self.assertTrue(listing.alienado)
        self.assertIn("Alienado", listing.atributos)


class TriageLeilaoAlienadoTests(unittest.TestCase):
    def test_auction_true_descarta(self):
        v = _vehicle(auction=True)
        verdict = triage_vehicle(v, _lane())
        self.assertEqual(verdict.status, "descartado")
        self.assertTrue(any("Auction" in m for m in verdict.motivos))

    def test_alienado_attr_descarta(self):
        v = _vehicle(alienado=True, atributos=["Alienado", "IPVA pago"])
        verdict = triage_vehicle(v, _lane())
        self.assertEqual(verdict.status, "descartado")
        self.assertTrue(any("Alienado" in m for m in verdict.motivos))

    def test_leilao_financeira_texto_descarta(self):
        v = _vehicle(descricao="Veiculo possui Leilão de financeira. Revisões em dia.")
        verdict = triage_vehicle(v, _lane())
        self.assertEqual(verdict.status, "descartado")
        self.assertTrue(any("leilao" in m.lower() for m in verdict.motivos))

    def test_leilao_com_banco_assento_descarta(self):
        v = _vehicle(
            descricao=(
                "comprei o carro em dezembro no leilao por 54000,00 "
                "tem que colocar o sexto e setimo banco"
            )
        )
        verdict = triage_vehicle(v, _lane())
        self.assertEqual(verdict.status, "descartado")
        self.assertNotIn("leilao financeiro", verdict.atencao)

    def test_negacao_nao_descarta_por_leilao(self):
        v = _vehicle(
            descricao="NÃO é de leilão. Sem passagem por leilão. Carro particular, documentação ok."
        )
        verdict = triage_vehicle(v, _lane())
        self.assertNotEqual(verdict.status, "descartado")
        self.assertFalse(any("leilao" in m.lower() for m in verdict.motivos))

    def test_sem_leilao_limpo_nao_descarta(self):
        v = _vehicle(descricao="Carro único dono, sem leilão, documentação ok.")
        verdict = triage_vehicle(v, _lane())
        self.assertNotEqual(verdict.status, "descartado")


if __name__ == "__main__":
    unittest.main()
