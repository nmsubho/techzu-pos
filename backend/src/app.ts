import path from 'node:path';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import env from './config/env';
import routes from './routes';
import errorHandler from './middlewares/errorHandler';
import notFound from './middlewares/notFound';

const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: env.CORS_ORIGINS.length > 0 ? env.CORS_ORIGINS : true }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '100kb' }));

app.use('/api', routes);

if (env.STATIC_DIR) {
    const staticDir = path.resolve(env.STATIC_DIR);
    app.use(express.static(staticDir, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api(\/|$)).*/, (req, res) => {
        res.sendFile(path.join(staticDir, 'index.html'));
    });
}

app.use(notFound);
app.use(errorHandler);

export default app;
