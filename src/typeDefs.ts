import { gql } from 'graphql-tag';

export default gql`
  scalar DateTime
  scalar JSONObject

  extend schema
    @link(
      url: "https://specs.apollo.dev/federation/v2.0"
      import: ["@key", "@shareable"]
    )

  type Affirmative {
    ok: Boolean!
  }

  type User @key(fields: "id") {
    id: ID!
    name: String
    description: String
    createdAt: DateTime
    updatedAt: DateTime
  }

  input UpdateUserInput {
    id: String!
    name: String
    description: String
  }

  input QueryObject {
    ownerId: String
  }

  type Query {
    user(id: ID!): User
    users(query: QueryObject!): [User]
  }

  type Mutation {
    updateUser(input: UpdateUserInput!): User
    createUser(name: String, description: String): User
    deleteUser(id: String!): Affirmative
  }
`;
