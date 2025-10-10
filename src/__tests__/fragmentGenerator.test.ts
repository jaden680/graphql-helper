import assert from "node:assert/strict";
import { buildSchema } from "graphql";
import { generateFragments, renderFragmentsDocument } from "../fragmentGenerator.js";

const schema = buildSchema(`
  type ImageUrl {
    value: String!
  }

  type Image {
    id: ID!
    url: ImageUrl
  }

  type Query {
    image(id: ID!): Image
  }
`);

const { fragments, rootFragment } = generateFragments(schema, "Image");

assert.equal(rootFragment, "Image");
assert.equal(fragments.length, 2);

const document = renderFragmentsDocument(fragments);

const expected = `fragment ImageUrl on ImageUrl {
  __typename
  value
}

fragment Image on Image {
  __typename
  id
  url {
    ...ImageUrl
  }
}
`;

assert.equal(document, expected);

console.log("Fragment generator test passed");
