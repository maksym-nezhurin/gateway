import express from 'express';
import cors from 'cors';
import healthRoutes from './routes/health.routes';
import routes from './routes';
import { wrapDataMiddleware } from './middleware/wrapData.middleware';
import { errorMiddleware } from './middleware/error.middleware';
import { demoReadOnlyMiddleware } from './middleware/demo-read-only.middleware';
import { corsOptions } from './config/cors.config';

const app = express();

app.use(cors(corsOptions));
app.use(express.json({ limit: '5mb' }));
app.use(healthRoutes);
app.use(wrapDataMiddleware);
// Before every route: demo accounts can't change anything (AUT-89).
app.use(demoReadOnlyMiddleware);
app.use(routes);
app.use(errorMiddleware);

export default app;
