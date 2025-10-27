import { startController } from './userController';
import resolvers from './resolvers';
import type { DBUser } from './types';

const defaultUser = {
  id: 'niner',
  ownerId: 'owner',
  name: 'Niner',
  description: 'My favorite number',
  createdAt: new Date('2024-01-01T00:00:00.000Z'),
  updatedAt: new Date('2024-01-02T00:00:00.000Z'),
} as unknown as DBUser;

type ResolverFunction = (
  parent: unknown,
  args: Record<string, unknown>,
  context: Record<string, unknown>,
  info: unknown,
) => unknown;

const callResolver = async (
  resolver: unknown,
  args: Record<string, unknown>,
  context: Record<string, unknown>,
) => {
  if (!resolver) throw new Error('Resolver is undefined');
  const fn = resolver as ResolverFunction;
  return fn(undefined, args, context, undefined);
};

const createUserControllerMock = (
  overrides: Partial<ReturnType<typeof startController>> = {},
): ReturnType<typeof startController> => ({
  getById: jest.fn().mockResolvedValue(undefined),
  listByOwner: jest.fn().mockResolvedValue([]),
  create: jest.fn().mockResolvedValue(defaultUser),
  update: jest.fn().mockResolvedValue(defaultUser),
  remove: jest.fn().mockResolvedValue({ ok: true }),
  ...overrides,
});

const Query = resolvers.Query!;
const Mutation = resolvers.Mutation!;

describe('Resolvers', () => {
  describe('Query', () => {
    it('fetches an user given an id', async () => {
      const userController = createUserControllerMock({
        getById: jest.fn().mockResolvedValue(defaultUser),
      });

      const user = await callResolver(
        Query.user,
        { id: 'niner' },
        { userController, event: {} },
      );

      expect(user).toEqual(defaultUser);
      expect(userController.getById).toHaveBeenCalledWith('niner');
    });

    it('returns null for an unknown user', async () => {
      const userController = createUserControllerMock({
        getById: jest.fn().mockResolvedValue(undefined),
      });

      const user = await callResolver(
        Query.user,
        { id: 'niner' },
        { userController, event: {} },
      );
      expect(user).toBeUndefined();
    });

    it('lists users for an owner', async () => {
      const results = [
        {
          id: 'niner',
          ownerId: 'you',
          createdAt: new Date('2024-01-01T00:00:00.000Z'),
          updatedAt: new Date('2024-01-03T00:00:00.000Z'),
        },
        {
          id: 'five',
          ownerId: 'you',
          createdAt: new Date('2024-01-01T00:00:00.000Z'),
          updatedAt: new Date('2024-01-03T00:00:00.000Z'),
        },
      ].map((user) => ({ ...defaultUser, ...user })) as unknown as DBUser[];

      const userController = createUserControllerMock({
        listByOwner: jest.fn().mockResolvedValue(results),
      });

      const users = await callResolver(
        Query.users,
        { query: { ownerId: 'you' } },
        { userController, event: {} },
      );

      expect(users).toEqual(results);
      expect(userController.listByOwner).toHaveBeenCalledWith('you');
    });
  });

  describe('Mutation', () => {
    it('creates an user when given valid data', async () => {
      const create = jest.fn().mockResolvedValue(defaultUser);
      const userController = createUserControllerMock({ create });

      const user = await callResolver(
        Mutation.createUser,
        { name: 'Niner', description: 'My favorite number' },
        { userController, event: {}, ownerId: 'yourself' },
      );

      expect(user).toEqual(defaultUser);
      expect(create).toHaveBeenCalledWith(
        { name: 'Niner', description: 'My favorite number' },
        'yourself',
      );
    });

    it('propagates create errors', async () => {
      const create = jest.fn().mockRejectedValue(new Error('Unauthorized'));
      const userController = createUserControllerMock({ create });

      await expect(
        callResolver(
          Mutation.createUser,
          { name: 'Niner', description: 'My favorite number' },
          { userController, event: {} },
        ),
      ).rejects.toThrow('Unauthorized');
    });

    it('updates an user when given valid data', async () => {
      const update = jest.fn().mockResolvedValue(defaultUser);
      const userController = createUserControllerMock({ update });

      const user = await callResolver(
        Mutation.updateUser,
        {
          input: {
            id: 'niner',
            name: 'Niner',
            description: 'My favorite number',
          },
        },
        { userController, event: {}, ownerId: 'yourself' },
      );

      expect(user).toEqual(defaultUser);
      expect(update).toHaveBeenCalledWith(
        {
          id: 'niner',
          name: 'Niner',
          description: 'My favorite number',
        },
        'yourself',
      );
    });

    it('propagates update errors', async () => {
      const update = jest
        .fn()
        .mockRejectedValue(new Error('User deleted or owned by another user'));
      const userController = createUserControllerMock({ update });

      await expect(
        callResolver(
          Mutation.updateUser,
          {
            input: {
              id: 'niner',
              name: 'Niner',
              description: 'My favorite number',
            },
          },
          { userController, event: {}, ownerId: 'yourself' },
        ),
      ).rejects.toThrow('User deleted or owned by another user');
    });

    it('deletes an user when given valid data', async () => {
      const remove = jest.fn().mockResolvedValue({ ok: true });
      const userController = createUserControllerMock({ remove });

      await expect(
        callResolver(
          Mutation.deleteUser,
          { id: 'niner' },
          { userController, event: {}, ownerId: 'yourself' },
        ),
      ).resolves.toEqual({ ok: true });

      expect(remove).toHaveBeenCalledWith('niner', 'yourself');
    });

    it('propagates delete errors', async () => {
      const remove = jest
        .fn()
        .mockRejectedValue(new Error('Conditional check failed'));
      const userController = createUserControllerMock({ remove });

      await expect(
        callResolver(
          Mutation.deleteUser,
          { id: 'niner' },
          { userController, event: {}, ownerId: 'yourself' },
        ),
      ).rejects.toThrow('Conditional check failed');
    });
  });
});
