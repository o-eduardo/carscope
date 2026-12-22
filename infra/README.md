# Fase 2 — Deploy AWS (Lambda + DynamoDB + API Gateway)

Infraestrutura serverless para persistência remota do Simulador Financeiro.

## Arquitetura

```
React SPA (S3/CloudFront)  →  API Gateway  →  Lambda  →  DynamoDB
```

## Pré-requisitos

- AWS CLI configurado
- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- Node.js 20+

## Deploy da API

```bash
cd infra/lambda
npm install
cd ..

sam build
sam deploy --guided \
  --parameter-overrides ApiKeyValue=SUA_API_KEY_SECRETA
```

Anote a `ApiUrl` nos outputs do deploy.

## Deploy do frontend

```bash
# Na raiz do projeto
cp .env.example .env.production

# Edite .env.production:
# VITE_STORAGE=remote
# VITE_API_URL=<ApiUrl do SAM>
# VITE_API_KEY=<sua api key>

npm run build

# Upload dist/ para S3 + CloudFront (ou use Amplify Hosting)
aws s3 sync dist/ s3://SEU-BUCKET --delete
```

## Modelo de dados (DynamoDB)

| PK | SK | data |
|----|-----|------|
| USER#default | APP_DATA | JSON completo (budget, expenses, scenarios, goals, thresholds, darkMode) |

Para multi-usuário futuro, substitua `USER#default` pelo ID do Cognito.

## Desenvolvimento local

```bash
# Frontend continua com localStorage
VITE_STORAGE=local npm run dev

# Testar API localmente (opcional)
sam local start-api
```

## Custo estimado

Com uso pessoal (1 usuário, poucas requisições/dia): **~$0/mês** dentro do free tier AWS.
