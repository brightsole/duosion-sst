import { Condition, model } from 'dynamoose';
import { nanoid } from 'nanoid';
import { LRUCache } from 'lru-cache';
import type {
  MutationCreateUserArgs,
  UpdateUserInput,
} from './generated/graphql';
import type { DBUser, ModelType } from './types';
import UserSchema from './User.schema';
import env from './env';

const cache = new LRUCache<string, DBUser>({
  max: 1000,
});

export const createUserController = (UserModel: ModelType) => ({
  getById: async (id: string) => {
    const cachedUser = cache.get(id);
    if (cachedUser) return cachedUser;

    const user = await UserModel.get(id);
    if (user) cache.set(id, user);
    return user;
  },

  listByOwner: (ownerId?: string | null) =>
    UserModel.query('ownerId').eq(ownerId).using('ownerId').exec(),

  create: async (
    input: Pick<MutationCreateUserArgs, 'name' | 'description'>,
    ownerId?: string,
  ) => {
    if (!ownerId) throw new Error('Unauthorized');
    const user = await UserModel.create(
      {
        id: nanoid(),
        ownerId,
        ...input,
      },
      {
        overwrite: false,
      },
    );
    cache.set(user.id, user);
    return user;
  },

  update: async (input: UpdateUserInput, ownerId?: string) => {
    const { id, ...rest } = input;

    const updatedUser = await UserModel.update(
      { id },
      { ...rest, ownerId },
      {
        condition: new Condition()
          .where('ownerId')
          .eq(ownerId)
          .and()
          .attribute('id')
          .exists(),
        returnValues: 'ALL_NEW',
      },
    );
    if (updatedUser?.id) cache.set(updatedUser.id, updatedUser);
    return updatedUser;
  },

  remove: async (id: string, ownerId?: string) => {
    await UserModel.delete(id, {
      condition: new Condition().where('ownerId').eq(ownerId),
    });

    cache.delete(id);
    return { ok: true };
  },
});

export const startController = () => {
  const userModel = model<DBUser>(env.tableName, UserSchema);

  return createUserController(userModel);
};
