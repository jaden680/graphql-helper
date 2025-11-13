#!/usr/bin/env node
import "dotenv/config";
import { Command } from "commander";
import { resolveConfig, type CliOptions } from "./config.js";
import { runGenerator } from "./runner.js";
import { runDeduplicator } from "./deduplicateRunner.js";

const program = new Command();

program
  .name("gql-helper")
  .description("GraphQL 작업을 도와주는 헬퍼 모음");

const generateCommand = program
  .command("generate")
  .alias("gen")
  .description("GraphQL 아티팩트를 생성하는 명령 그룹");

generateCommand
  .command("fragments")
  .aliases(["fragment", "frag"])
  .description("지정한 타입을 기준으로 필요한 프래그먼트 파일을 생성")
  .argument("<typeName>", "GraphQL 타입 이름")
  .option(
    "-e, --endpoint <url>",
    "GraphQL endpoint to query (defaults to ENDPOINT environment variable)"
  )
  .option(
    "-o, --out-dir <path>",
    "Directory where fragment files should be written",
    "graphql"
  )
  .option(
    "--introspection-key <header>",
    "Header name used for enabling introspection (overrides INTROSPECTION_KEY)"
  )
  .option(
    "--introspection-value <value>",
    "Header value sent with the introspection request (overrides INTROSPECTION_VALUE)"
  )
  .action(async (typeName: string, options: CliOptions) => {
    try {
      const config = resolveConfig(typeName, options);
      await runGenerator(config);
    } catch (error) {
      handleError(error);
    }
  });

program
  .command("remove-duplicates")
  .aliases(["dedupe", "dedup"])
  .description("GraphQL 파일에서 중복된 fragment 정의를 제거")
  .argument("<file>", "처리할 GraphQL 파일 경로")
  .option("--dry-run", "실제로 파일을 수정하지 않고 미리보기만 표시", false)
  .option("-v, --verbose", "자세한 정보 출력", false)
  .action(async (file: string, options: { dryRun?: boolean; verbose?: boolean }) => {
    try {
      await runDeduplicator({
        filePath: file,
        dryRun: options.dryRun,
        verbose: options.verbose,
      });
    } catch (error) {
      handleError(error);
    }
  });

program.parse(process.argv);

function handleError(error: unknown) {
  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error("Unexpected error", error);
  }
  process.exitCode = 1;
}
