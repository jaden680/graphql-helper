import path from "node:path";
import fs from "node:fs/promises";
import { fetchRemoteSchema } from "./introspection.js";
import {
  buildQueryDocument,
  generateFragments,
  renderFragmentsDocument,
} from "./fragmentGenerator.js";
import type { GeneratorConfig } from "./config.js";

// 지정한 타입에 대한 스키마 정보를 기반으로 프래그먼트와 쿼리 파일을 생성한다.
export async function runGenerator(config: GeneratorConfig): Promise<void> {
  const { typeName, endpoint, outputRoot, headers } = config;

  const endpointLabel = getEndpointLabel(endpoint);
  console.log(`▶ 스키마 요청 중 (${endpointLabel})`);
  const schema = await fetchRemoteSchema({ endpoint, headers });
  console.log("  ✔ 스키마 로드 완료");

  console.log(`▶ 프래그먼트 생성: ${typeName}`);
  const { fragments } = generateFragments(schema, typeName);
  console.log(`  ✔ ${fragments.length}개 프래그먼트 수집`);
  const fragmentsDocument = renderFragmentsDocument(fragments);

  const outputDir = path.resolve(process.cwd(), outputRoot, typeName);
  await fs.mkdir(outputDir, { recursive: true });

  const fragmentsPath = path.join(
    outputDir,
    `GraphQL${typeName}Fragments.graphql`
  );

  console.log("▶ 결과 저장");
  await fs.writeFile(fragmentsPath, fragmentsDocument, "utf8");
  console.log(`  ✔ 프래그먼트 파일 작성: ${path.relative(process.cwd(), fragmentsPath)}`);

  console.log("✅ 작업이 완료되었습니다.");
}

function getEndpointLabel(endpoint: string): string {
  try {
    const url = new URL(endpoint);
    return url.host;
  } catch {
    return endpoint;
  }
}
