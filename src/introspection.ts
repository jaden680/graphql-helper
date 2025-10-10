import fetch, { type Response } from "cross-fetch";
import { buildClientSchema, getIntrospectionQuery } from "graphql";
import type { GraphQLSchema, IntrospectionQuery } from "graphql";

export interface FetchSchemaOptions {
  endpoint: string;
  headers?: Record<string, string>;
}

const INTROSPECTION_QUERY = getIntrospectionQuery({
  descriptions: false,
  schemaDescription: false,
});

// 원격 GraphQL 서버에 인트로스펙션 쿼리를 보내 스키마를 생성한다.
export async function fetchRemoteSchema(
  options: FetchSchemaOptions
): Promise<GraphQLSchema> {
  const { endpoint, headers = {} } = options;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify({ query: INTROSPECTION_QUERY }),
  });

  if (!response.ok) {
    const message = await safeReadBodyText(response);
    throw new Error(
      `Introspection query failed with status ${response.status}: ${message}`
    );
  }

  const payload = (await response.json()) as {
    data?: IntrospectionQuery;
    errors?: Array<{ message?: string }>;
  };

  if (payload.errors && payload.errors.length > 0) {
    const message = payload.errors.map((error) => error?.message ?? "Unknown error").join("; ");
    throw new Error(`GraphQL introspection returned errors: ${message}`);
  }

  if (!payload.data) {
    throw new Error("Introspection response did not include a data field.");
  }

  return buildClientSchema(payload.data);
}

// 응답 본문을 가능한 한 안전하게 문자열로 읽는다.
async function safeReadBodyText(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch (error) {
    return `Unable to read response body: ${String(error)}`;
  }
}
