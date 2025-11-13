import assert from "node:assert/strict";
import { removeDuplicateFragments, analyzeFragments } from "../deduplicator.js";

// 테스트 1: 중복이 없는 경우
const noDuplicates = `
fragment UserFields on User {
  id
  name
  email
}

fragment PostFields on Post {
  id
  title
  content
}
`;

const result1 = removeDuplicateFragments(noDuplicates);
assert.equal(result1.duplicatesRemoved, 0);
assert.equal(result1.conflicts.length, 0);
console.log("✓ 테스트 1 통과: 중복이 없는 경우");

// 테스트 2: 완전히 동일한 중복 fragment
const identicalDuplicates = `
fragment UserFields on User {
  id
  name
  email
}

fragment UserFields on User {
  id
  name
  email
}

fragment PostFields on Post {
  id
  title
}
`;

const result2 = removeDuplicateFragments(identicalDuplicates);
assert.equal(result2.duplicatesRemoved, 1);
assert.equal(result2.conflicts.length, 0);
console.log("✓ 테스트 2 통과: 완전히 동일한 중복");

// 테스트 3: 이름은 같지만 내용이 다른 fragment
const conflictingDuplicates = `
fragment UserFields on User {
  id
  name
}

fragment UserFields on User {
  id
  email
}
`;

const result3 = removeDuplicateFragments(conflictingDuplicates);
assert.equal(result3.duplicatesRemoved, 1);
assert.equal(result3.conflicts.length, 1);
assert.equal(result3.conflicts[0].fragmentName, "UserFields");
console.log("✓ 테스트 3 통과: 충돌하는 fragment");

// 테스트 4: 여러 개의 중복
const multipleDuplicates = `
fragment A on TypeA {
  field1
}

fragment B on TypeB {
  field2
}

fragment A on TypeA {
  field1
}

fragment C on TypeC {
  field3
}

fragment B on TypeB {
  field2
}
`;

const result4 = removeDuplicateFragments(multipleDuplicates);
assert.equal(result4.duplicatesRemoved, 2);
assert.equal(result4.conflicts.length, 0);
console.log("✓ 테스트 4 통과: 여러 개의 중복");

// 테스트 5: analyzeFragments 함수 테스트
const analysis = analyzeFragments(multipleDuplicates);
assert.equal(analysis.totalFragments, 5);
assert.equal(analysis.uniqueFragments, 3);
assert.equal(analysis.duplicates, 2);
assert.deepEqual(analysis.fragmentNames.sort(), ["A", "B", "C"]);
console.log("✓ 테스트 5 통과: Fragment 분석");

// 테스트 6: Query와 fragment가 섞여 있는 경우
const mixedDocument = `
query GetUser {
  user {
    ...UserFields
  }
}

fragment UserFields on User {
  id
  name
}

fragment UserFields on User {
  id
  name
}

mutation UpdateUser {
  updateUser {
    ...UserFields
  }
}
`;

const result6 = removeDuplicateFragments(mixedDocument);
assert.equal(result6.duplicatesRemoved, 1);
// Query와 Mutation이 유지되는지 확인
assert(result6.document.includes("query GetUser"));
assert(result6.document.includes("mutation UpdateUser"));
console.log("✓ 테스트 6 통과: Query/Mutation과 혼합된 경우");

// 테스트 7: 잘못된 GraphQL 문법
try {
  removeDuplicateFragments("this is not valid graphql");
  assert.fail("예외가 발생해야 합니다");
} catch (error) {
  assert(error instanceof Error);
  assert(error.message.includes("파싱 실패"));
  console.log("✓ 테스트 7 통과: 잘못된 GraphQL 문법 처리");
}

console.log("\n✅ 모든 테스트 통과!");
