import {
  GraphQLSchema,
  getNamedType,
  isCompositeType,
  isEnumType,
  isObjectType,
  isScalarType,
  isUnionType,
  isInterfaceType,
  isNonNullType,
} from "graphql";
import type {
  GraphQLCompositeType,
  GraphQLField,
  GraphQLNamedType,
  GraphQLUnionType,
  GraphQLObjectType,
  GraphQLInterfaceType,
} from "graphql";

interface FragmentDefinition {
  name: string;
  onType: string;
  lines: Array<FragmentLine>;
  dependencies: Set<string>;
}

interface FragmentLine {
  indent: number;
  content: string;
}

interface GenerationContext {
  schema: GraphQLSchema;
  fragments: Map<string, FragmentDefinition>;
  inProgress: Set<string>;
}

export interface GeneratedFragments {
  rootFragment: string;
  fragments: FragmentDefinition[];
}

// 요청한 타입을 기준으로 필요한 프래그먼트 정의를 모두 생성한다.
export function generateFragments(
  schema: GraphQLSchema,
  typeName: string
): GeneratedFragments {
  const type = schema.getType(typeName);

  if (!type) {
    throw new Error(`Type ${typeName} does not exist in the schema.`);
  }

  if (!isCompositeType(type)) {
    throw new Error(
      `Type ${typeName} is not a composite type and cannot have fragments generated.`
    );
  }

  const context: GenerationContext = {
    schema,
    fragments: new Map(),
    inProgress: new Set(),
  };

  const ancestors = new Set<string>();
  visitCompositeType(type, context, ancestors);

  const orderedFragments = orderFragments(context.fragments, typeName);

  return {
    rootFragment: typeName,
    fragments: orderedFragments,
  };
}

// 복합 타입을 깊이 우선으로 순회하며 필드와 의존 프래그먼트를 수집한다.
function visitCompositeType(
  type: GraphQLCompositeType,
  context: GenerationContext,
  ancestors: Set<string>
) {
  if (context.fragments.has(type.name) || context.inProgress.has(type.name)) {
    return;
  }

  const typeName = type.name;
  context.inProgress.add(typeName);

  if (isUnionType(type)) {
    buildUnionFragment(type, context, ancestors);
    context.inProgress.delete(typeName);
    return;
  }

  if (!isObjectType(type) && !isInterfaceType(type)) {
    context.inProgress.delete(typeName);
    return;
  }

  const concreteType = type as GraphQLObjectType | GraphQLInterfaceType;
  const lines: FragmentLine[] = [];
  const dependencies = new Set<string>();

  const sortedFields = Object.values(concreteType.getFields()).sort(
    (leftField, rightField) => leftField.name.localeCompare(rightField.name)
  );

  const nextAncestors = new Set(ancestors);
  nextAncestors.add(typeName);

  for (const field of sortedFields) {
    if (shouldSkipField(field)) {
      continue;
    }

    const targetType = getNamedType(field.type);

    if (isScalarOrEnum(targetType)) {
      lines.push({ indent: 1, content: field.name });
      continue;
    }

    if (!isCompositeType(targetType)) {
      continue;
    }

    if (nextAncestors.has(targetType.name)) {
      lines.push({
        indent: 1,
        content: `# TODO: handle cyclic reference on ${field.name}`,
      });
      continue;
    }

    if (isUnionType(targetType)) {
      handleUnionField(field.name, targetType, context, lines, dependencies, nextAncestors);
      continue;
    }

    if (isObjectType(targetType) || isInterfaceType(targetType)) {
      visitCompositeType(targetType, context, nextAncestors);
      dependencies.add(targetType.name);
      lines.push({ indent: 1, content: `${field.name} {` });
      lines.push({ indent: 2, content: `...${targetType.name}` });
      lines.push({ indent: 1, content: "}" });
      continue;
    }
  }

  if (isInterfaceType(type)) {
    const interfaceAncestors = new Set(ancestors);
    interfaceAncestors.add(type.name);
    const possibleTypes = context.schema
      .getPossibleTypes(type)
      .filter((possible) => !interfaceAncestors.has(possible.name))
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const possibleType of possibleTypes) {
      visitCompositeType(possibleType, context, interfaceAncestors);
      dependencies.add(possibleType.name);
      lines.push({ indent: 1, content: `...${possibleType.name}` });
    }
  }

  const fragmentDefinition: FragmentDefinition = {
    name: type.name,
    onType: type.name,
    lines,
    dependencies,
  };

  context.fragments.set(typeName, fragmentDefinition);
  context.inProgress.delete(typeName);
}

function buildUnionFragment(
  unionType: GraphQLUnionType,
  context: GenerationContext,
  ancestors: Set<string>
) {
  const lines: FragmentLine[] = [];
  const dependencies = new Set<string>();
  const unionAncestors = new Set(ancestors);
  unionAncestors.add(unionType.name);

  const possibleTypes = [...unionType.getTypes()].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  for (const possibleType of possibleTypes) {
    if (unionAncestors.has(possibleType.name)) {
      continue;
    }

    visitCompositeType(possibleType, context, unionAncestors);
    dependencies.add(possibleType.name);
    lines.push({ indent: 1, content: `... on ${possibleType.name} {` });
    lines.push({ indent: 2, content: `...${possibleType.name}` });
    lines.push({ indent: 1, content: "}" });
  }

  const fragmentDefinition: FragmentDefinition = {
    name: unionType.name,
    onType: unionType.name,
    lines,
    dependencies,
  };

  context.fragments.set(unionType.name, fragmentDefinition);
}

// 유니온 필드를 처리해 각 구현 타입의 프래그먼트를 참조한다.
function handleUnionField(
  fieldName: string,
  unionType: GraphQLUnionType,
  context: GenerationContext,
  lines: FragmentLine[],
  dependencies: Set<string>,
  ancestors: Set<string>
) {
  const possibleTypes = [...unionType.getTypes()].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  lines.push({ indent: 1, content: `${fieldName} {` });

  for (const possibleType of possibleTypes) {
    if (ancestors.has(possibleType.name)) {
      lines.push({
        indent: 2,
        content: `# TODO: handle cyclic union reference on ${possibleType.name}`,
      });
      continue;
    }
    visitCompositeType(possibleType, context, ancestors);
    dependencies.add(possibleType.name);
    lines.push({ indent: 2, content: `... on ${possibleType.name} {` });
    lines.push({ indent: 3, content: `...${possibleType.name}` });
    lines.push({ indent: 2, content: "}" });
  }

  lines.push({ indent: 1, content: "}" });
}

// 프래그먼트에 포함하면 안 되는 필드(메타 필드, 필수 인자 포함)를 필터링한다.
function shouldSkipField(field: GraphQLField<unknown, unknown>): boolean {
  if (field.name.startsWith("__")) {
    return true;
  }

  const hasRequiredArgs = field.args.some(
    (arg) => isNonNullType(arg.type) && arg.defaultValue === undefined
  );

  return hasRequiredArgs;
}

// 스칼라 또는 enum 타입인지 확인한다.
function isScalarOrEnum(type: GraphQLNamedType): boolean {
  return isScalarType(type) || isEnumType(type);
}

// 의존 관계를 고려해 프래그먼트 출력 순서를 정한다.
function orderFragments(
  fragments: Map<string, FragmentDefinition>,
  rootName: string
): FragmentDefinition[] {
  const ordered: FragmentDefinition[] = [];
  const visited = new Set<string>();

  function visit(name: string) {
    if (visited.has(name)) {
      return;
    }
    visited.add(name);
    const fragment = fragments.get(name);
    if (!fragment) {
      return;
    }

    for (const dependency of fragment.dependencies) {
      visit(dependency);
    }

    ordered.push(fragment);
  }

  visit(rootName);

  for (const name of fragments.keys()) {
    visit(name);
  }

  return ordered;
}

// 프래그먼트 정의 배열을 GraphQL 문서 문자열로 합친다.
export function renderFragmentsDocument(definitions: FragmentDefinition[]): string {
  const fragments = definitions.map((definition) => renderFragment(definition));
  return `${fragments.join("\n\n")}\n`;
}

// 단일 프래그먼트를 GraphQL 문자열로 렌더링한다.
function renderFragment(definition: FragmentDefinition): string {
  const lines = definition.lines.map((line) =>
    `${"  ".repeat(line.indent)}${line.content}`
  );
  const body = lines.length > 0 ? lines : ["  # TODO: add fields"];
  return [`fragment ${definition.name} on ${definition.onType} {`, ...body, `}`].join("\n");
}

// 생성된 루트 프래그먼트를 사용하는 기본 쿼리 스켈레톤을 만든다.
export function buildQueryDocument(
  typeName: string,
  fragmentName: string
): string {
  const placeholderField = lowerFirst(typeName);
  const lines = [
    `# TODO: Replace ${placeholderField} with the field that returns ${typeName}.`,
    `query GraphQL${typeName}Query {`,
    `  ${placeholderField} {`,
    `    ...${fragmentName}`,
    `  }`,
    `}`,
  ];
  return `${lines.join("\n")}\n`;
}

// 문자열 첫 글자를 소문자로 변환한다.
function lowerFirst(value: string): string {
  if (!value) {
    return value;
  }
  return value.charAt(0).toLowerCase() + value.slice(1);
}
