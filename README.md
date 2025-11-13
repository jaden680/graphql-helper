# gql-helper CLI

## 소개
GraphQL 관련 작업을 도와주는 CLI 모음

## 기능

### fragment generator
지정한 타입을 인트로스펙션하여 의존 프래그먼트를 모두 수집한 뒤 `.graphql` 파일로 생성합니다. 인트로스펙션 헤더는 `.env` 값 또는 CLI 옵션(`--introspection-key`, `--introspection-value`)으로 지정할 수 있습니다.

```bash
npx gql-helper generate fragments <TypeName> \
  --endpoint <ENDPOINT URL> \
  --introspection-key <HEADER NAME> \
  --introspection-value <HEADER VALUE>
```

생성 결과는 기본적으로 `./graphql/<TypeName>/GraphQL<TypeName>Fragments.graphql` 파일에 저장

### remove-duplicates (중복 fragment 제거)
GraphQL 파일에서 중복된 fragment 정의를 찾아 제거합니다. 같은 이름의 fragment가 여러 번 정의된 경우:
- 내용이 동일하면 하나만 남깁니다
- 내용이 다르면 첫 번째 정의만 유지하고 경고를 표시합니다

```bash
npx gql-helper remove-duplicates <파일경로>
```

옵션:
- `--dry-run`: 실제로 파일을 수정하지 않고 미리보기만 표시
- `-v, --verbose`: 자세한 정보 출력 (fragment 개수, 중복 개수 등)

별칭: `dedupe`, `dedup`

예시:
```bash
# 기본 사용
npx gql-helper remove-duplicates ./graphql/fragments.graphql

# Dry run으로 미리보기
npx gql-helper dedupe ./graphql/fragments.graphql --dry-run

# 자세한 정보와 함께 실행
npx gql-helper dedupe ./graphql/fragments.graphql --verbose
```

## 개발 스크립트

- `npm run dev`: `ts-node`를 이용해 CLI를 로컬에서 실행 (예: `npm run dev -- generate fragments <TypeName>`)
- `npm run build`: TypeScript 코드를 `dist` 디렉터리로 빌드

## 기타 사항
- 필수 인자를 가진 필드는 기본 프래그먼트에서 제외
- 순환 참조가 감지되면 TODO 주석으로 표시

## 설치 및 실행

```bash
npm install
npx gql-helper generate fragments <TypeName>
```

### GitHub 커밋에서 바로 실행하기

원격 저장소에 올린 버전을 `npx`로 바로 실행할 수 있습니다. 커밋 해시나 태그를 붙이면 특정 시점을 고정할 수 있습니다.

```bash
npx --yes github:jaden680/graphql-helper#<tag|branch|commit|> \
  generate fragments <TypeName> \
  --endpoint <ENDPOINT URL> \
  --introspection-key <HEADER NAME> \
  --introspection-value <HEADER VALUE>
```

⚠️ GitHub 소스를 직접 설치할 때 구버전 npm에서는 `GitFetcher requires an Arborist constructor to pack a tarball` 오류가 날 수 있습니다. 이 경우

```bash
npm install -g npm@latest
```

으로 npm을 최신 버전으로 올린 뒤 다시 실행하면 해결됩니다. 또는 `https://github.com/<repo>/archive/<commit>.tar.gz`와 같은 tarball URL을 `npx`에 직접 넘겨도 됩니다.

처음 설치하거나 `npx`로 실행할 때 `prepare` 스크립트가 자동으로 `tsc` 빌드를 수행해 실행 가능한 `dist/`를 생성합니다.

`.env` 예시:

```
ENDPOINT=<End Point URL>
INTROSPECTION_KEY=<Introspection header key>
INTROSPECTION_VALUE=<Introspection header value>
```
