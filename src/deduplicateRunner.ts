import fs from "node:fs/promises";
import path from "node:path";
import { removeDuplicateFragments, analyzeFragments } from "./deduplicator.js";

export interface DeduplicateOptions {
  filePath: string;
  dryRun?: boolean;
  verbose?: boolean;
}

/**
 * 파일에서 중복 fragment를 제거합니다.
 */
export async function runDeduplicator(
  options: DeduplicateOptions
): Promise<void> {
  const { filePath, dryRun = false, verbose = false } = options;

  // 파일 읽기
  console.log(`▶ 파일 읽는 중: ${filePath}`);
  let content: string;
  try {
    content = await fs.readFile(filePath, "utf8");
  } catch (error) {
    throw new Error(
      `파일을 읽을 수 없습니다: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  // 분석 (verbose 모드인 경우)
  if (verbose) {
    console.log("\n▶ Fragment 분석 중...");
    const analysis = analyzeFragments(content);
    console.log(`  전체 fragment 정의: ${analysis.totalFragments}개`);
    console.log(`  고유 fragment: ${analysis.uniqueFragments}개`);
    console.log(`  중복: ${analysis.duplicates}개`);
    if (analysis.fragmentNames.length > 0) {
      console.log(`  Fragment 목록: ${analysis.fragmentNames.join(", ")}`);
    }
  }

  // 중복 제거
  console.log("\n▶ 중복 fragment 제거 중...");
  const result = removeDuplicateFragments(content);

  // 결과 출력
  if (result.duplicatesRemoved === 0) {
    console.log("  ✔ 중복된 fragment가 없습니다.");
    return;
  }

  console.log(`  ✔ ${result.duplicatesRemoved}개의 중복 fragment 제거됨`);

  // 충돌 경고
  if (result.conflicts.length > 0) {
    console.log("\n⚠️  경고:");
    for (const conflict of result.conflicts) {
      console.log(`  - ${conflict.message}`);
    }
  }

  // Dry run 모드
  if (dryRun) {
    console.log("\n[DRY RUN] 파일이 실제로 수정되지 않았습니다.");
    if (verbose) {
      console.log("\n--- 결과 미리보기 ---");
      console.log(result.document);
      console.log("--- 미리보기 끝 ---");
    }
    return;
  }

  // 파일 쓰기
  console.log("\n▶ 파일 저장 중...");
  try {
    await fs.writeFile(filePath, result.document, "utf8");
    console.log(`  ✔ 파일 저장 완료: ${path.resolve(filePath)}`);
  } catch (error) {
    throw new Error(
      `파일을 쓸 수 없습니다: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  console.log("\n✅ 작업이 완료되었습니다.");
}
