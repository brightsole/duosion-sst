import { GraphQLDateTime, GraphQLJSONObject } from 'graphql-scalars';
import type { Resolvers } from './generated/graphql';
import type { Context } from './types';

const resolvers: Resolvers<Context> = {
  Query: {
    user: async (_parent, { id }, { userController }) =>
      userController.getById(id),
    // for extra security, we could ignore the props passed in, and instead only grab users that belong to
    // the ownerId passed in the headers. This could also be overly limiting if users aren't private
    users: async (_parent, { query: { ownerId } }, { userController }) =>
      userController.listByOwner(ownerId),
  },

  Mutation: {
    createUser: async (
      _parent,
      { name, description },
      { ownerId, userController },
    ) => userController.create({ name, description }, ownerId),

    updateUser: async (_parent, { input }, { ownerId, userController }) =>
      userController.update(input, ownerId),

    deleteUser: async (_parent, { id }, { ownerId, userController }) =>
      userController.remove(id, ownerId),
  },

  User: {
    // for finding out the info of the other users in the system
    __resolveReference: async ({ id }, { userController }) =>
      userController.getById(id),
  },

  DateTime: GraphQLDateTime,
  JSONObject: GraphQLJSONObject,
};

export default resolvers;
