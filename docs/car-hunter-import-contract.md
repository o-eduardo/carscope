# Contrato Car Hunter → Simulador (Garagem)

Integração oficial entre descoberta (Car Hunter) e análise financeira (Simulador).

O Simulador consome **exclusivamente** este contrato via `GET /api/import-bundle`. Não depende de `view`, markdown nem da UI do launcher.

## Endpoint

- `GET /api/import-bundle` (FastAPI local, porta `8765`)
- Proxy Vite em dev: `GET /api/car-hunter/import-bundle`

Fonte: **união (append)** dos reports dated em `results/achados-YYYYMMDD*.json` dos últimos **14 dias** (até 20 arquivos; ignora smoke/quick quando há dated), mais o JSON da varredura da sessão atual se ainda não estiver na lista.

- Não substitui a garagem: o app só acrescenta anúncios novos e atualiza listing/preço/lanes dos já ativos.
- Um run de 1 lane **não apaga** oportunidades de um daily anterior — os reports são mesclados por `listingId` (união de lanes; empate de status fica com o report mais novo).

## Filtro

Inclui status de destaque:

- `lead_quente`
- `achado`
- `obvio`
- `segunda_olhada`

Exclui `rebaixar` e `descartado`.

## Identidade e deduplicação

1. **Primária:** `listingId` = WebMotors `UniqueId`
2. **No hunter (pré-contrato):** merge cross-lane por UniqueId + fingerprint de conteúdo (republicações)
3. **No contrato:** uma oportunidade por `listingId`, com `lanes` = união de todas as lanes que encontraram o anúncio
4. **Na Garagem:** mesmo UniqueId / URL / fingerprint marca+modelo+ano+km → atualiza o veículo existente (não duplica)

## Schema (`schemaVersion: 1`)

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-07-16T02:06:33",
  "source": {
    "runId": "6d2da724-a75c-4a1a-8151-8369866e9ba9",
    "schedule": "daily",
    "lanesRun": ["ACH-2020", "HOT-PARADO", "LOJ-208"],
    "reportDate": "2026-07-25",
    "reportsMerged": 3,
    "reportDates": ["2026-07-16", "2026-07-20", "2026-07-25"],
    "schedules": ["daily", "loja"],
    "runIds": ["…"]
  },
  "summary": {
    "imported": 14,
    "byStatus": { "lead_quente": 13, "achado": 1, "obvio": 0, "segunda_olhada": 0 }
  },
  "opportunities": [
    {
      "listingId": 100003,
      "listingUrl": "https://www.webmotors.com.br/comprar/.../100003",
      "status": "lead_quente",
      "motivos": ["FIPE < 95%"],
      "sinaisQuentes": ["FIPE < 95%"],
      "atencao": [],
      "lanes": ["HOT-PARADO", "NET-SEM-REVISAO"],
      "primaryLane": "HOT-PARADO",
      "ratingLetra": "A",
      "ratingScore": 82.5,
      "ratingPromoted": false,
      "vehicle": {
        "marca": "CITROËN",
        "modelo": "C4 CACTUS",
        "versao": "1.6 VTI 120 FLEX FEEL EAT6",
        "anoFabricacao": 2019,
        "anoModelo": 2020,
        "km": 62000,
        "preco": 55900,
        "cambio": "Automática",
        "cor": "Branco",
        "vendedorTipo": "PF",
        "fipePercent": 82,
        "createdDate": "2026-01-10T10:00:00",
        "goodDeal": true,
        "revisaoAgenda": false,
        "revisaoConcessionaria": false,
        "atributos": ["Aceita troca"],
        "descricao": "...",
        "qtdFotos": 5,
        "fotoPrincipal": "https://..."
      }
    }
  ]
}
```

Campos mapeados na Garagem (além de marca/modelo/ano/km/preço/câmbio/cor/vendedor):

- `ratingLetra` / `ratingScore` / `ratingPromoted` → `hunter.*`
- `createdDate` / `goodDeal` / qualidade do anúncio → `dadosAnuncio.*`
- revisões → `historicoDocumentado` + `dadosAnuncio.revisoes`

Ainda exportados no contrato, mas ainda não persistidos no veículo: `versao`, `atributos`, `fotoPrincipal`.

## Builder

Implementação: `scripts/webmotors/import_contract.py` → `build_import_bundle_from_reports(reports)` (e `build_import_bundle` para um único report).
