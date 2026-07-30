import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import { authRouter } from './routes/auth.js';
import { classesRouter } from './routes/classes.js';
import { studentsRouter } from './routes/students.js';
import { deliverablesRouter } from './routes/deliverables.js';
import { scoresRouter } from './routes/scores.js';
import { reportsRouter } from './routes/reports.js';
dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Ensure PostgreSQL is started and database exists
try {
    console.log('Checking database connection...');
    execSync('/home/user/start-db.sh', { stdio: 'inherit' });
}
catch (e) {
    console.warn('Database start warning:', e);
}
const app = express();
const PORT = Number(process.env.PORT) || 3000;
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '20mb' }));
app.use(cookieParser());
// API routes
app.use('/api/auth', authRouter);
app.use('/api/classes', classesRouter);
app.use('/api/classes/:classId/students', studentsRouter);
app.use('/api/classes/:classId/deliverables', deliverablesRouter);
app.use('/api/classes/:classId/scores', scoresRouter);
app.use('/api/classes/:classId/reports', reportsRouter);
// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
// Setup Vite middleware for development or Static files for production
async function setupFrontend() {
    if (process.env.NODE_ENV === 'production') {
        const distPath = path.resolve(__dirname, '../../dist');
        app.use(express.static(distPath));
        app.get('*', (req, res) => {
            res.sendFile(path.join(distPath, 'index.html'));
        });
    }
    else {
        // Import Vite dynamically
        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
            server: { middlewareMode: true },
            appType: 'spa',
        });
        app.use(vite.middlewares);
    }
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`🚀 Megz Grading System server running on http://0.0.0.0:${PORT}`);
    });
}
setupFrontend().catch((err) => {
    console.error('Failed to setup frontend:', err);
});
