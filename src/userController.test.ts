import type { ModelType, DBUser } from './types';
import { Query as QueryType } from 'dynamoose/dist/ItemRetriever';

type UserModelMock = jest.Mocked<ModelType & QueryType<DBUser>>;

let createUserController: (typeof import('./userController'))['createUserController'];

beforeEach(async () => {
  jest.resetModules();
  ({ createUserController } = await import('./userController'));
});

const createUserModelMock = (
  overrides: Partial<UserModelMock> = {},
): UserModelMock => {
  return {
    get: jest.fn().mockReturnThis(),
    query: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    using: jest.fn().mockReturnThis(),
    exec: jest.fn().mockReturnThis(),
    create: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    ...overrides,
  } as UserModelMock; // the user is partial, which spooks ts
};

describe('user controller', () => {
  describe('.get(userId): User', () => {
    it('fetches a user given an id', async () => {
      const User = createUserModelMock({
        get: jest.fn().mockResolvedValue({ id: 'niner' }),
      });

      const user = await createUserController(User).getById('niner');
      expect(user).toEqual({ id: 'niner' });
    });

    it('returns a cached user without hitting the database twice', async () => {
      const User = createUserModelMock({
        get: jest
          .fn()
          .mockResolvedValue({ id: 'cached', owner: 'you', name: 'Cachey' }),
      });

      const controller = createUserController(User);
      const first = await controller.getById('cached');
      const second = await controller.getById('cached');

      expect(first).toEqual({ id: 'cached', owner: 'you', name: 'Cachey' });
      expect(second).toEqual(first);
      expect(User.get).toHaveBeenCalledTimes(1);
    });

    it('returns undefined when fetching something nonexistent', async () => {
      const User = createUserModelMock({
        get: jest.fn().mockResolvedValue(undefined),
      });

      const user = await createUserController(User).getById('niner');
      expect(user).toEqual(undefined);
    });

    it("allows you to grab someone else's user", async () => {
      const User = createUserModelMock({
        get: jest.fn().mockResolvedValue({ id: 'niner', owner: 'not-you' }),
      });

      const user = await createUserController(User).getById('niner');
      expect(user).toEqual({ id: 'niner', owner: 'not-you' });
    });
  });

  describe('.listByOwner(ownerId): User[]', () => {
    it('fetches all users of a given ownerId', async () => {
      const User = createUserModelMock({
        exec: jest.fn().mockResolvedValue([
          { id: 'niner', owner: 'you' },
          { id: 'five', owner: 'you' },
        ]),
      });

      const users = await createUserController(User).listByOwner('you');
      expect(users).toEqual([
        { id: 'niner', owner: 'you' },
        { id: 'five', owner: 'you' },
      ]);
    });

    it('returns nothing if it is given an unused ownerId', async () => {
      const User = createUserModelMock({
        exec: jest.fn().mockResolvedValue([]),
      });

      const users = await createUserController(User).listByOwner('someguy');
      expect(users).toEqual([]);
    });

    it("allows you to grab someone else's users", async () => {
      const User = createUserModelMock({
        exec: jest.fn().mockResolvedValue([
          { id: 'niner', owner: 'not-you' },
          { id: 'five', owner: 'not-you' },
        ]),
      });

      const users = await createUserController(User).listByOwner('not-you');
      expect(users).toEqual([
        { id: 'niner', owner: 'not-you' },
        { id: 'five', owner: 'not-you' },
      ]);
    });
  });

  describe('.create(Partial<User>, ownerId): User', () => {
    it('creates an user when given good info', async () => {
      const User = createUserModelMock({
        create: jest.fn().mockResolvedValue({
          id: 'niner',
          name: 'Niner',
          ownerId: 'yourself',
          description: 'My favorite number',
        }),
      });

      const user = await createUserController(User).create(
        { name: 'Niner', description: 'My favorite number' },
        'yourself',
      );
      expect(user).toEqual({
        id: 'niner',
        name: 'Niner',
        ownerId: 'yourself',
        description: 'My favorite number',
      });
      expect(User.create).toHaveBeenCalledWith(
        expect.objectContaining({
          id: expect.any(String),
          name: 'Niner',
          description: 'My favorite number',
          ownerId: 'yourself',
        }),
        {
          overwrite: false,
        },
      );
    });

    it('explodes if not logged in, because orphan users are verboten', async () => {
      const User = createUserModelMock({
        create: jest.fn(),
      });

      await expect(
        createUserController(User).create({
          name: 'Niner',
          description: 'My favorite number',
        }),
      ).rejects.toThrow('Unauthorized');
      expect(User.create).not.toHaveBeenCalled();
    });
  });

  describe('.update(Partial<User>, ownerId): User', () => {
    it('updates an user when given good info', async () => {
      const User = createUserModelMock({
        update: jest.fn().mockResolvedValue({
          id: 'niner',
          name: 'Niner',
          ownerId: 'yourself',
          description: 'My favorite number',
        }),
        get: jest.fn().mockResolvedValue({
          id: 'niner',
          name: 'Niner',
          ownerId: 'yourself',
          description: 'My favorite number',
        }),
      });

      const user = await createUserController(User).update(
        {
          id: 'niner',
          name: 'Niner',
          description: 'My favorite number',
        },
        'yourself',
      );
      expect(user).toEqual({
        id: 'niner',
        name: 'Niner',
        ownerId: 'yourself',
        description: 'My favorite number',
      });
      expect(User.update).toHaveBeenCalledWith(
        { id: 'niner' },
        {
          description: 'My favorite number',
          name: 'Niner',
          ownerId: 'yourself',
        },
        expect.objectContaining({ returnValues: 'ALL_NEW' }),
      );
      expect(User.update.mock.calls[0][2].condition).toBeDefined();
      expect(User.update.mock.calls[0][2].condition?.constructor?.name).toBe(
        'Condition',
      );
    });

    it('explodes if no match for id, because its a required property', async () => {
      const User = createUserModelMock({
        update: jest
          .fn()
          .mockRejectedValue(new Error('ConditionalCheckFailedException')),
      });

      await expect(
        createUserController(User).update(
          {
            id: 'niner',
            name: 'Niner',
            description: 'My favorite number',
          },
          'yourself',
        ),
      ).rejects.toThrow('ConditionalCheckFailedException');
      expect(User.update).toHaveBeenCalledWith(
        { id: 'niner' },
        {
          description: 'My favorite number',
          name: 'Niner',
          ownerId: 'yourself',
        },
        expect.objectContaining({ returnValues: 'ALL_NEW' }),
      );
      expect(User.update.mock.calls[0][2].condition).toBeDefined();
      expect(User.update.mock.calls[0][2].condition?.constructor?.name).toBe(
        'Condition',
      );
    });

    it("never lets you overwrite another user's user because auth sets ownerId", async () => {
      const User = createUserModelMock({
        update: jest
          .fn()
          .mockRejectedValue(new Error('ConditionalCheckFailedException')),
      });

      await expect(
        createUserController(User).update(
          {
            id: 'niner',
            name: 'Niner',
            description: 'My favorite number',
          },
          'yourself',
        ),
      ).rejects.toThrow('ConditionalCheckFailedException');
    });
  });

  describe('.deleteUser(userId): Affirmative', () => {
    it('deletes an user when given good info', async () => {
      const User = createUserModelMock({
        delete: jest.fn().mockResolvedValue(undefined),
      });

      await expect(
        createUserController(User).remove('niner', 'yourself'),
      ).resolves.toEqual({ ok: true });

      expect(User.delete).toHaveBeenCalledWith(
        'niner',
        expect.objectContaining({ condition: expect.anything() }),
      );
      expect(User.delete.mock.calls[0][1].condition).toBeDefined();
      expect(User.delete.mock.calls[0][1].condition?.constructor?.name).toBe(
        'Condition',
      );
    });

    it("explodes if the auth owner id doesn't match the target user", async () => {
      const User = createUserModelMock({
        delete: jest
          .fn()
          .mockRejectedValue(new Error('ConditionalCheckFailedException')),
      });

      await expect(
        createUserController(User).remove('niner', 'yourself'),
      ).rejects.toThrow('ConditionalCheckFailedException');

      expect(User.delete).toHaveBeenCalledWith(
        'niner',
        expect.objectContaining({ condition: expect.anything() }),
      );
      expect(User.delete.mock.calls[0][1].condition).toBeDefined();
      expect(User.delete.mock.calls[0][1].condition?.constructor?.name).toBe(
        'Condition',
      );
    });
  });
});
