import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../db.js';
export const authRouter = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dynamic_philippine_grading_secret_key_2026_arena';
export function requireAuth(req, res, next) {
    const token = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.token;
    if (!token) {
        return res.status(401).json({ error: 'Authentication required' });
    }
    try {
        const payload = jwt.verify(token, JWT_SECRET);
        req.userId = payload.userId;
        next();
    }
    catch (error) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}
// POST /api/auth/login
authRouter.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }
        const user = await prisma.user.findUnique({
            where: { email: String(email).toLowerCase().trim() },
        });
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            maxAge: 7 * 24 * 3600 * 1000,
            sameSite: 'lax',
        });
        res.json({
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                title: user.title,
                department: user.department,
            },
        });
    }
    catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error during login' });
    }
});
// POST /api/auth/register
authRouter.post('/register', async (req, res) => {
    try {
        const { email, password, name, title, department } = req.body;
        if (!email || !password || !name) {
            return res.status(400).json({ error: 'Email, password, and name are required' });
        }
        const existing = await prisma.user.findUnique({
            where: { email: String(email).toLowerCase().trim() },
        });
        if (existing) {
            return res.status(400).json({ error: 'Email is already registered' });
        }
        const passwordHash = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
            data: {
                email: String(email).toLowerCase().trim(),
                passwordHash,
                name: String(name).trim(),
                title: title || 'Prof.',
                department: department || 'General Faculty',
            },
        });
        const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            maxAge: 7 * 24 * 3600 * 1000,
            sameSite: 'lax',
        });
        res.status(201).json({
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                title: user.title,
                department: user.department,
            },
        });
    }
    catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ error: 'Server error during registration' });
    }
});
// POST /api/auth/demo
authRouter.post('/demo', async (req, res) => {
    try {
        const demoEmail = 'teacher@university.edu.ph';
        let user = await prisma.user.findUnique({
            where: { email: demoEmail },
        });
        if (!user) {
            const passwordHash = await bcrypt.hash('password123', 10);
            user = await prisma.user.create({
                data: {
                    email: demoEmail,
                    passwordHash,
                    name: 'Dr. Roberto Dela Cruz',
                    title: 'Assoc. Prof.',
                    department: 'College of Computer Studies',
                },
            });
        }
        const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            maxAge: 7 * 24 * 3600 * 1000,
            sameSite: 'lax',
        });
        res.json({
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                title: user.title,
                department: user.department,
            },
        });
    }
    catch (error) {
        console.error('Demo login error:', error);
        res.status(500).json({ error: 'Server error during demo login' });
    }
});
// GET /api/auth/me
authRouter.get('/me', requireAuth, async (req, res) => {
    try {
        const user = await prisma.user.findUnique({
            where: { id: req.userId },
            select: {
                id: true,
                email: true,
                name: true,
                title: true,
                department: true,
            },
        });
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json({ user });
    }
    catch (error) {
        res.status(500).json({ error: 'Server error fetching profile' });
    }
});
// POST /api/auth/logout
authRouter.post('/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ success: true });
});
