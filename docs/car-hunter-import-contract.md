# Contrato Car Hunter → Garagem

O schema `schemaVersion: 1` é dono do repositório de dados:

[carscope-data/docs/car-hunter-import-contract.md](https://github.com/o-eduardo/carscope-data/blob/main/docs/car-hunter-import-contract.md)

Esta app consome o contrato. Até o Gold existir, o caminho continua `GET /api/import-bundle` em `:8765`, via proxy Vite `/api/car-hunter/import-bundle`.

A troca para o arquivo Gold sincronizado será explícita. A app não lê Bronze, Silver, Iceberg, Parquet nem DuckDB.
