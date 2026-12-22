"""Testes da detecção de falha silenciosa de busca (health check).

Motivação: em 2026-07-21 uma execução com 27 lanes retornou só 3 veículos em
8s (vs. 197-233 veículos em execuções saudáveis) — falha de auth/bloqueio que
o report não sinalizava, indistinguível de "mercado sem carros bons".
"""

from __future__ import annotations

import unittest
from dataclasses import dataclass, field

from webmotors.report import build_report_view
from webmotors.runner import _build_search_health, _lane_health_entries


@dataclass
class _FakeSearchResult:
    meta: dict
    errors: list = field(default_factory=list)


class TestLaneHealthEntries(unittest.TestCase):
    def test_extrai_total_e_erros_por_lane(self):
        results = [
            _FakeSearchResult(
                meta={"lane_id": "OBV-55K", "lane_name": "Óbvio", "total_returned": 12, "total_reported": 40},
                errors=[],
            ),
            _FakeSearchResult(
                meta={"lane_id": "NET-SEM-REVISAO", "lane_name": "Rede", "total_returned": 0, "total_reported": None},
                errors=["HTTP 401 na página 1"],
            ),
        ]
        entries = _lane_health_entries(results)
        self.assertEqual(entries[0]["lane_id"], "OBV-55K")
        self.assertEqual(entries[0]["errors"], [])
        self.assertEqual(entries[1]["errors"], ["HTTP 401 na página 1"])


class TestBuildSearchHealth(unittest.TestCase):
    def test_ok_quando_produtivo_e_sem_erros(self):
        entries = [
            {"lane_id": f"LANE-{i}", "errors": [], "total_returned": 8} for i in range(10)
        ]
        health = _build_search_health(lanes_run=10, total_vehicles=80, lane_entries=entries)
        self.assertEqual(health["status"], "ok")
        self.assertEqual(health["reasons"], [])
        self.assertEqual(health["avg_vehicles_per_lane"], 8.0)

    def test_suspeito_com_erro_http_explicito(self):
        entries = [{"lane_id": "OBV-55K", "errors": ["HTTP 401 na página 1"], "total_returned": 0}]
        health = _build_search_health(lanes_run=1, total_vehicles=0, lane_entries=entries)
        self.assertEqual(health["status"], "suspicious")
        self.assertEqual(len(health["lanes_with_errors"]), 1)
        self.assertTrue(any("erro HTTP" in r for r in health["reasons"]))

    def test_suspeito_reproduz_o_caso_real_07_21(self):
        # 27 lanes, só 3 veículos no total — reproduz a falha observada.
        entries = [{"lane_id": f"L{i}", "errors": [], "total_returned": 0} for i in range(27)]
        health = _build_search_health(lanes_run=27, total_vehicles=3, lane_entries=entries)
        self.assertEqual(health["status"], "suspicious")
        self.assertTrue(any("abaixo do esperado" in r for r in health["reasons"]))

    def test_nao_falso_positivo_em_lane_unica_com_poucos_resultados(self):
        # Lane estreita isolada (ex.: ACH-2014) legitimamente traz poucos carros.
        entries = [{"lane_id": "ACH-2014", "errors": [], "total_returned": 1}]
        health = _build_search_health(lanes_run=1, total_vehicles=1, lane_entries=entries)
        self.assertEqual(health["status"], "ok")

    def test_nao_falso_positivo_com_poucas_lanes_multiplas(self):
        # schedule "quick" com poucas lanes não deve disparar a heurística de média.
        entries = [{"lane_id": f"L{i}", "errors": [], "total_returned": 1} for i in range(4)]
        health = _build_search_health(lanes_run=4, total_vehicles=4, lane_entries=entries)
        self.assertEqual(health["status"], "ok")


class TestReportWarningSection(unittest.TestCase):
    def _base_meta(self, health=None):
        meta = {"date": "2026-07-21", "generated_at": "2026-07-21T23:30:41", "lanes_run": 27, "lanes_ids": []}
        if health is not None:
            meta["health"] = health
        return meta

    def test_secao_de_aviso_aparece_quando_suspeito(self):
        health = {
            "status": "suspicious",
            "avg_vehicles_per_lane": 0.11,
            "lanes_with_errors": [],
            "reasons": ["média de 0.11 veículo(s)/lane — muito abaixo do esperado"],
        }
        view = build_report_view([], self._base_meta(health))
        warning_sections = [s for s in view["sections"] if s.get("kind") == "warning"]
        self.assertEqual(len(warning_sections), 1)
        self.assertIn("muito abaixo do esperado", warning_sections[0]["text"])

    def test_sem_secao_de_aviso_quando_ok(self):
        health = {"status": "ok", "avg_vehicles_per_lane": 8.6, "lanes_with_errors": [], "reasons": []}
        view = build_report_view([], self._base_meta(health))
        warning_sections = [s for s in view["sections"] if s.get("kind") == "warning"]
        self.assertEqual(len(warning_sections), 0)

    def test_sem_health_no_meta_nao_quebra(self):
        view = build_report_view([], self._base_meta(None))
        warning_sections = [s for s in view["sections"] if s.get("kind") == "warning"]
        self.assertEqual(len(warning_sections), 0)


if __name__ == "__main__":
    unittest.main()
