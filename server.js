import './lib/env.js';
import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import webcamsHandler from './api/webcams/index.js';
import captureHandler from './api/webcams/[webcamId]/capture.js';
import historyHandler from './api/webcams/[webcamId]/history.js';
import cronHandler from './api/cron/process-webcams.js';

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.get('/api/webcams', (req, res) => webcamsHandler(req, res));
app.post('/api/webcams', (req, res) => webcamsHandler(req, res));

app.post('/api/webcams/:webcamId/capture', (req, res) => {
    captureHandler(req, res);
});

app.get('/api/webcams/:webcamId/history', (req, res) => {
    historyHandler(req, res);
});

app.get('/api/cron/process-webcams', (req, res) => {
    cronHandler(req, res);
});

// Start Vite dev server and integrate with Express
async function startServer() {
    const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
    });

    app.use(vite.middlewares);

    app.listen(PORT, () => {
        console.log(`🚀 Server running at http://localhost:${PORT}`);
        console.log(`📡 API available at http://localhost:${PORT}/api`);
    });
}

startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
});
