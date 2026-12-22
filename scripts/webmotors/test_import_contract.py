"""Testes do contrato de importação Car Hunter → Garagem."""

from __future__ import annotations

import unittest

from webmotors.import_contract import (
    SCHEMA_VERSION,
    build_import_bundle,
    build_import_bundle_from_reports,
)
from webmotors.lane import LaneSpec
from webmotors.normalize import VehicleListing
from webmotors.search_url import SearchFilters
from webmotors.triage import TriageVerdict, dedupe_verdicts_by_fingerprint, pick_best_fingerprint_verdict


def _vehicle(**overrides) -> VehicleListing:
    base = dict(
        id=100,
        url="https://www.webmotors.com.br/comprar/x/y/z/4-portas/2020/100",
        marca="CITROËN",
        modelo="C4 CACTUS",
        versao="1.6",
        ano_fabricacao=2019,
        ano_modelo=2020,
        km=50000,
        preco=55000.0,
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
        descricao="ok",
        foto_principal=None,
        qtd_fotos=5,
        lane_id="HOT-PARADO",
        lane_ids=["HOT-PARADO"],
        raw_unique_id=100,
    )
    base.update(overrides)
    return VehicleListing(**base)


def _lane(lane_id: str) -> LaneSpec:
    return LaneSpec(
        id=lane_id,
        name=lane_id,
        group="test",
        filters=SearchFilters(),
        enabled=True,
        price_target=55000,
    )


class ImportContractTests(unittest.TestCase):
    def test_filters_destaques_and_schema(self):
        report = {
            "meta": {
                "date": "2026-07-16",
                "generated_at": "2026-07-16T02:00:00",
                "schedule": "daily",
                "lanes_ids": ["HOT-PARADO", "ACH-2020"],
                "search": {"run_id": "abc"},
            },
            "verdicts": [
                {
                    "status": "lead_quente",
                    "motivos": ["FIPE < 95%"],
                    "sinais_quentes": ["FIPE < 95%"],
                    "lane_id": "HOT-PARADO",
                    "matched_lane_ids": ["HOT-PARADO", "ACH-2020"],
                    "atencao": [],
                    "vehicle": {
                        "id": 1,
                        "url": "https://example.com/1",
                        "marca": "Peugeot",
                        "modelo": "208",
                        "versao": "Allure",
                        "ano_fabricacao": 2019,
                        "ano_modelo": 2020,
                        "km": 40000,
                        "preco": 52000,
                        "cambio": "Automática",
                        "cor": "Branco",
                        "vendedor_tipo": "PF",
                        "fipe_percent": 88,
                        "revisao_agenda": False,
                        "revisao_concessionaria": True,
                        "atributos": [],
                        "descricao": "x",
                        "qtd_fotos": 10,
                        "foto_principal": None,
                        "lane_id": "HOT-PARADO",
                        "lane_ids": ["HOT-PARADO", "ACH-2020"],
                        "raw_unique_id": 1,
                    },
                },
                {
                    "status": "rebaixar",
                    "motivos": [],
                    "sinais_quentes": [],
                    "lane_id": "OBV-55K",
                    "matched_lane_ids": ["OBV-55K"],
                    "atencao": [],
                    "vehicle": {
                        "id": 2,
                        "url": "https://example.com/2",
                        "marca": "Nissan",
                        "modelo": "Kicks",
                        "versao": "S",
                        "ano_modelo": 2019,
                        "km": 60000,
                        "preco": 58000,
                        "cambio": "CVT",
                        "vendedor_tipo": "PJ",
                        "fipe_percent": 100,
                        "lane_ids": ["OBV-55K"],
                        "raw_unique_id": 2,
                    },
                },
                {
                    "status": "descartado",
                    "motivos": ["manual"],
                    "sinais_quentes": [],
                    "lane_id": "ACH-2018",
                    "matched_lane_ids": ["ACH-2018"],
                    "atencao": [],
                    "vehicle": {
                        "id": 3,
                        "url": "https://example.com/3",
                        "marca": "Ford",
                        "modelo": "Ka",
                        "ano_modelo": 2018,
                        "km": 80000,
                        "preco": 40000,
                        "lane_ids": ["ACH-2018"],
                        "raw_unique_id": 3,
                    },
                },
            ],
        }

        bundle = build_import_bundle(report)
        self.assertEqual(bundle["schemaVersion"], SCHEMA_VERSION)
        self.assertEqual(bundle["summary"]["imported"], 1)
        self.assertEqual(bundle["summary"]["byStatus"]["lead_quente"], 1)
        self.assertEqual(len(bundle["opportunities"]), 1)
        opp = bundle["opportunities"][0]
        self.assertEqual(opp["listingId"], 1)
        self.assertEqual(set(opp["lanes"]), {"HOT-PARADO", "ACH-2020"})
        self.assertNotIn("view", bundle)

    def test_dedupes_same_listing_id_and_unions_lanes(self):
        report = {
            "meta": {"generated_at": "t", "lanes_ids": [], "search": {}},
            "verdicts": [
                {
                    "status": "achado",
                    "motivos": ["preço"],
                    "sinais_quentes": [],
                    "lane_id": "ACH-2020",
                    "matched_lane_ids": ["ACH-2020"],
                    "atencao": [],
                    "vehicle": {
                        "id": 99,
                        "url": "https://example.com/99",
                        "marca": "Honda",
                        "modelo": "City",
                        "ano_modelo": 2020,
                        "km": 30000,
                        "preco": 50000,
                        "lane_ids": ["ACH-2020"],
                        "raw_unique_id": 99,
                    },
                },
                {
                    "status": "lead_quente",
                    "motivos": ["FIPE"],
                    "sinais_quentes": ["FIPE"],
                    "lane_id": "HOT-PRECO-47",
                    "matched_lane_ids": ["HOT-PRECO-47"],
                    "atencao": [],
                    "vehicle": {
                        "id": 99,
                        "url": "https://example.com/99",
                        "marca": "Honda",
                        "modelo": "City",
                        "ano_modelo": 2020,
                        "km": 30000,
                        "preco": 50000,
                        "lane_ids": ["HOT-PRECO-47"],
                        "raw_unique_id": 99,
                    },
                },
            ],
        }
        bundle = build_import_bundle(report)
        self.assertEqual(bundle["summary"]["imported"], 1)
        opp = bundle["opportunities"][0]
        self.assertEqual(opp["status"], "lead_quente")
        self.assertEqual(set(opp["lanes"]), {"ACH-2020", "HOT-PRECO-47"})

    def test_union_across_reports_appends_and_merges(self):
        """Report parcial (1 lane) + daily: une listingIds; não descarta o daily."""
        daily = {
            "meta": {
                "date": "2026-07-20",
                "generated_at": "2026-07-20T10:00:00",
                "schedule": "daily",
                "lanes_ids": ["ACH-2020", "HOT-PARADO"],
                "search": {"run_id": "daily-1"},
            },
            "verdicts": [
                {
                    "status": "achado",
                    "motivos": ["preço"],
                    "sinais_quentes": [],
                    "lane_id": "ACH-2020",
                    "matched_lane_ids": ["ACH-2020"],
                    "atencao": [],
                    "vehicle": {
                        "id": 10,
                        "url": "https://example.com/10",
                        "marca": "Peugeot",
                        "modelo": "208",
                        "ano_modelo": 2020,
                        "km": 40000,
                        "preco": 52000,
                        "lane_ids": ["ACH-2020"],
                        "raw_unique_id": 10,
                    },
                },
                {
                    "status": "lead_quente",
                    "motivos": ["FIPE"],
                    "sinais_quentes": ["FIPE"],
                    "lane_id": "HOT-PARADO",
                    "matched_lane_ids": ["HOT-PARADO"],
                    "atencao": [],
                    "vehicle": {
                        "id": 11,
                        "url": "https://example.com/11",
                        "marca": "Citroën",
                        "modelo": "C4",
                        "ano_modelo": 2020,
                        "km": 50000,
                        "preco": 55900,
                        "lane_ids": ["HOT-PARADO"],
                        "raw_unique_id": 11,
                    },
                },
            ],
        }
        partial = {
            "meta": {
                "date": "2026-07-25",
                "generated_at": "2026-07-25T12:00:00",
                "schedule": "loja",
                "lanes_ids": ["LOJ-208"],
                "search": {"run_id": "loja-1"},
            },
            "verdicts": [
                {
                    "status": "achado",
                    "motivos": ["loja"],
                    "sinais_quentes": [],
                    "lane_id": "LOJ-208",
                    "matched_lane_ids": ["LOJ-208"],
                    "atencao": [],
                    "vehicle": {
                        "id": 10,
                        "url": "https://example.com/10",
                        "marca": "Peugeot",
                        "modelo": "208",
                        "ano_modelo": 2020,
                        "km": 40000,
                        "preco": 49900,
                        "lane_ids": ["LOJ-208"],
                        "raw_unique_id": 10,
                    },
                },
                {
                    "status": "obvio",
                    "motivos": ["novo"],
                    "sinais_quentes": [],
                    "lane_id": "LOJ-208",
                    "matched_lane_ids": ["LOJ-208"],
                    "atencao": [],
                    "vehicle": {
                        "id": 12,
                        "url": "https://example.com/12",
                        "marca": "Nissan",
                        "modelo": "Kicks",
                        "ano_modelo": 2021,
                        "km": 30000,
                        "preco": 61000,
                        "lane_ids": ["LOJ-208"],
                        "raw_unique_id": 12,
                    },
                },
            ],
        }

        bundle = build_import_bundle_from_reports([daily, partial])
        self.assertEqual(bundle["source"]["reportsMerged"], 2)
        self.assertEqual(bundle["summary"]["imported"], 3)
        by_id = {o["listingId"]: o for o in bundle["opportunities"]}
        self.assertIn(10, by_id)
        self.assertIn(11, by_id)
        self.assertIn(12, by_id)
        # Mesmo listing: une lanes + preço do report mais novo (empate de status)
        self.assertEqual(set(by_id[10]["lanes"]), {"ACH-2020", "LOJ-208"})
        self.assertEqual(by_id[10]["vehicle"]["preco"], 49900)
        # Lead do daily permanece
        self.assertEqual(by_id[11]["status"], "lead_quente")


class FingerprintLaneUnionTests(unittest.TestCase):
    def test_fingerprint_dedupe_unions_vehicle_lane_ids(self):
        v1 = _vehicle(id=1, lane_id="LANE-A", lane_ids=["LANE-A"], raw_unique_id=1)
        v2 = _vehicle(id=2, lane_id="LANE-B", lane_ids=["LANE-B"], raw_unique_id=2)
        verdicts = [
            TriageVerdict(
                vehicle=v1,
                lane=_lane("LANE-A"),
                status="achado",
                motivos=["a"],
                matched_lane_ids=["LANE-A"],
            ),
            TriageVerdict(
                vehicle=v2,
                lane=_lane("LANE-B"),
                status="lead_quente",
                motivos=["b"],
                sinais_quentes=["hot"],
                matched_lane_ids=["LANE-B"],
            ),
        ]
        best = pick_best_fingerprint_verdict(verdicts)
        self.assertEqual(set(best.matched_lane_ids), {"LANE-A", "LANE-B"})
        self.assertEqual(set(best.vehicle.lane_ids), {"LANE-A", "LANE-B"})
        self.assertEqual(best.status, "lead_quente")

        deduped = dedupe_verdicts_by_fingerprint(verdicts)
        self.assertEqual(len(deduped), 1)
        self.assertEqual(set(deduped[0].vehicle.lane_ids), {"LANE-A", "LANE-B"})


if __name__ == "__main__":
    unittest.main()
