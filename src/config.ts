import type { FetchSchemaOptions } from "./introspection.js";

export interface EnvConfig {
  endpoint?: string;
  headers?: FetchSchemaOptions["headers"];
}

export interface CliOptions {
  endpoint?: string;
  outDir?: string;
  introspectionKey?: string;
  introspectionValue?: string;
}

export interface GeneratorConfig {
  typeName: string;
  endpoint: string;
  outputRoot: string;
  headers?: FetchSchemaOptions["headers"];
}

// CLI 옵션과 환경 변수를 결합해 최종 실행 설정을 만든다.
export function resolveConfig(
  typeName: string,
  options: CliOptions,
  env: NodeJS.ProcessEnv = process.env
): GeneratorConfig {
  const envConfig = readEnv(env);

  const endpoint = options.endpoint ?? envConfig.endpoint;
  if (!endpoint) {
    throw new Error(
      "GraphQL endpoint is required. Provide via --endpoint or ENDPOINT environment variable."
    );
  }

  if ((options.introspectionKey && !options.introspectionValue) || (!options.introspectionKey && options.introspectionValue)) {
    throw new Error("Both --introspection-key and --introspection-value must be provided together.");
  }

  const outputRoot = options.outDir ?? "graphql";

  const headers = mergeHeaders(envConfig.headers, options);

  return {
    typeName,
    endpoint,
    outputRoot,
    headers,
  };
}

// 환경 변수에서 기본 엔드포인트와 헤더 정보를 읽어온다.
function readEnv(env: NodeJS.ProcessEnv): EnvConfig {
  const endpoint = env.ENDPOINT ?? env.FRAGMENT_GENERATOR_ENDPOINT;
  const headers = loadHeaders(env);
  return { endpoint, headers };
}

function mergeHeaders(
  baseHeaders: FetchSchemaOptions["headers"] | undefined,
  options: CliOptions
): FetchSchemaOptions["headers"] | undefined {
  const headers: Record<string, string> = {
    ...(baseHeaders ?? {}),
  };

  if (options.introspectionKey && options.introspectionValue) {
    headers[options.introspectionKey] = options.introspectionValue;
  }

  return Object.keys(headers).length > 0 ? headers : undefined;
}

// 헤더 관련 환경 변수를 파싱하여 요청 헤더 맵을 구성한다.
function loadHeaders(env: NodeJS.ProcessEnv): FetchSchemaOptions["headers"] | undefined {
  const headers: Record<string, string> = {};

  const raw = env.FRAGMENT_GENERATOR_HEADERS ?? env.HEADERS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") {
          headers[key] = value;
        }
      }
    } catch (error) {
      throw new Error(
        `Failed to parse FRAGMENT_GENERATOR_HEADERS as JSON: ${(error as Error).message}`
      );
    }
  }

  const introspectionKey = env.INTROSPECTION_KEY ?? env.CROQUIS_HEADER_KEY;
  const introspectionValue = env.INTROSPECTION_VALUE ?? env.CROQUIS_HEADER_VALUE;
  if (introspectionKey && introspectionValue) {
    headers[introspectionKey] = introspectionValue;
  }

  return Object.keys(headers).length > 0 ? headers : undefined;
}
