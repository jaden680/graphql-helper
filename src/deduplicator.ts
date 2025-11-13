import { parse, print, DocumentNode, FragmentDefinitionNode, Kind } from "graphql";

export interface DeduplicationResult {
  document: string;
  duplicatesRemoved: number;
  conflicts: Array<{
    fragmentName: string;
    message: string;
  }>;
}

/**
 * GraphQL 문서에서 중복된 fragment 정의를 제거합니다.
 * 같은 이름의 fragment가 여러 번 정의된 경우:
 * - 내용이 동일하면 하나만 남깁니다
 * - 내용이 다르면 첫 번째 정의만 유지하고 경고를 반환합니다
 */
export function removeDuplicateFragments(
  graphqlDocument: string
): DeduplicationResult {
  let ast: DocumentNode;

  try {
    ast = parse(graphqlDocument);
  } catch (error) {
    throw new Error(
      `GraphQL 문서 파싱 실패: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  const fragmentMap = new Map<string, FragmentDefinitionNode>();
  const conflicts: Array<{ fragmentName: string; message: string }> = [];
  let duplicatesRemoved = 0;

  for (const definition of ast.definitions) {
    if (definition.kind !== Kind.FRAGMENT_DEFINITION) {
      continue;
    }

    const fragmentName = definition.name.value;
    const existing = fragmentMap.get(fragmentName);

    if (!existing) {
      fragmentMap.set(fragmentName, definition);
      continue;
    }

    // 이미 같은 이름의 fragment가 존재하는 경우
    const existingContent = print(existing);
    const currentContent = print(definition);

    if (existingContent === currentContent) {
      // 내용이 동일한 중복 fragment
      duplicatesRemoved++;
    } else {
      // 내용이 다른 충돌
      conflicts.push({
        fragmentName,
        message: `Fragment '${fragmentName}'의 정의가 여러 개 존재하며 내용이 다릅니다. 첫 번째 정의만 유지됩니다.`,
      });
      duplicatesRemoved++;
    }
  }

  // fragment가 아닌 정의들 (Query, Mutation 등)
  const nonFragmentDefinitions = ast.definitions.filter(
    (def) => def.kind !== Kind.FRAGMENT_DEFINITION
  );

  // 중복 제거된 fragment 정의들
  const uniqueFragments = Array.from(fragmentMap.values());

  // 새 AST 생성
  const dedupedAst: DocumentNode = {
    kind: Kind.DOCUMENT,
    definitions: [...nonFragmentDefinitions, ...uniqueFragments],
  };

  const document = print(dedupedAst);

  return {
    document,
    duplicatesRemoved,
    conflicts,
  };
}

/**
 * GraphQL 문서에서 fragment 통계를 반환합니다.
 */
export function analyzeFragments(graphqlDocument: string): {
  totalFragments: number;
  uniqueFragments: number;
  duplicates: number;
  fragmentNames: string[];
} {
  let ast: DocumentNode;

  try {
    ast = parse(graphqlDocument);
  } catch (error) {
    throw new Error(
      `GraphQL 문서 파싱 실패: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  const fragmentNames: string[] = [];
  const uniqueNames = new Set<string>();

  for (const definition of ast.definitions) {
    if (definition.kind === Kind.FRAGMENT_DEFINITION) {
      const name = definition.name.value;
      fragmentNames.push(name);
      uniqueNames.add(name);
    }
  }

  return {
    totalFragments: fragmentNames.length,
    uniqueFragments: uniqueNames.size,
    duplicates: fragmentNames.length - uniqueNames.size,
    fragmentNames: Array.from(uniqueNames).sort(),
  };
}
