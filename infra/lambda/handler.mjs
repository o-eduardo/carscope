import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.TABLE_NAME;
const USER_PK = 'USER#default';
const DATA_SK = 'APP_DATA';

const DEFAULT_DATA = {
  budget: { salario: '', outrasReceitas: '', aporteInvestimento: '' },
  expenses: [],
  scenarios: [],
  goals: { metaAporte: '', metaLazer: '' },
  thresholds: { excellent: 50, good: 65, warning: 80 },
  darkMode: false,
};

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type,x-api-key',
      'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
    },
    body: JSON.stringify(body),
  };
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') {
    return jsonResponse(200, {});
  }

  try {
    if (event.httpMethod === 'GET') {
      const result = await client.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { PK: USER_PK, SK: DATA_SK },
        })
      );

      if (!result.Item?.data) {
        return jsonResponse(404, { message: 'No data found' });
      }

      return jsonResponse(200, result.Item.data);
    }

    if (event.httpMethod === 'PUT') {
      const payload = JSON.parse(event.body || '{}');

      await client.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: {
            PK: USER_PK,
            SK: DATA_SK,
            data: { ...DEFAULT_DATA, ...payload },
            updatedAt: new Date().toISOString(),
          },
        })
      );

      return jsonResponse(200, { ok: true });
    }

    return jsonResponse(405, { message: 'Method not allowed' });
  } catch (error) {
    console.error(error);
    return jsonResponse(500, { message: 'Internal server error' });
  }
}
