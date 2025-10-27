import serverlessExpress from '@vendia/serverless-express';
import express from 'express';
import { startController } from './userController';

export const createRestApp = () => {
  const app = express();
  const userController = startController();

  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Headers', 'Content-Type, x-user-id');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');

    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }

    next();
  });

  app.use(express.json());

  app.get('/users/:id', async (req, res) => {
    const user = await userController.getById(req.params.id);
    res.json(user);
  });

  app.get('/users', async (req, res) => {
    const ownerId = req.query.ownerId || req.header('x-user-id');

    const users = await userController.listByOwner(ownerId as string);
    res.json(users);
  });

  app.post('/users', async (req, res) => {
    const user = await userController.create(req.body, req.header('id'));
    res.status(201).json(user);
  });

  app.put('/users/:id', async (req, res) => {
    const user = await userController.update(
      { id: req.params.id, ...req.body },
      req.header('x-user-id'),
    );

    res.json(user);
  });

  app.delete('/users/:id', async (req, res) => {
    const result = await userController.remove(req.params.id, req.header('id'));
    res.json(result);
  });

  return app;
};

export const handler = serverlessExpress({ app: createRestApp() });
