import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from './auth.js';
export const deliverablesRouter = Router({ mergeParams: true });
deliverablesRouter.use(requireAuth);
async function verifyClassOwnership(req, res, next) {
    try {
        const classId = String(req.params.classId);
        const existing = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Class not found or unauthorized' });
        }
        next();
    }
    catch (error) {
        res.status(500).json({ error: 'Verification error' });
    }
}
// GET /api/classes/:classId/deliverables - list deliverables
deliverablesRouter.get('/', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const { termName } = req.query;
        const whereClause = { classId };
        if (termName) {
            whereClause.termName = String(termName);
        }
        const deliverables = await prisma.deliverable.findMany({
            where: whereClause,
            orderBy: [{ type: 'asc' }, { order: 'asc' }, { createdAt: 'asc' }],
        });
        res.json({ deliverables });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch deliverables' });
    }
});
// POST /api/classes/:classId/deliverables - create deliverable column
deliverablesRouter.post('/', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const { termName, type, name, code, maxScore, order } = req.body;
        if (!termName || !type || !name) {
            return res.status(400).json({ error: 'termName, type, and name are required' });
        }
        let itemCode = code ? String(code).trim() : '';
        if (!itemCode) {
            const existingTypeCount = await prisma.deliverable.count({
                where: {
                    classId,
                    termName: String(termName),
                    type: String(type),
                },
            });
            const prefix = type === 'QUIZ' ? 'Q' : type === 'LAB' ? 'L' : type === 'ATTENDANCE' ? 'A' : 'E';
            itemCode = `${prefix}${existingTypeCount + 1}`;
        }
        let itemOrder = order ? Number(order) : 0;
        if (!itemOrder) {
            const existingMax = await prisma.deliverable.findFirst({
                where: {
                    classId,
                    termName: String(termName),
                    type: String(type),
                },
                orderBy: { order: 'desc' },
            });
            itemOrder = (existingMax?.order || 0) + 1;
        }
        const created = await prisma.deliverable.create({
            data: {
                classId,
                termName: String(termName),
                type: String(type),
                name: String(name).trim(),
                code: itemCode,
                maxScore: maxScore ? Number(maxScore) : 100,
                order: itemOrder,
            },
        });
        res.status(201).json({ deliverable: created });
    }
    catch (error) {
        console.error('Create deliverable error:', error);
        res.status(500).json({ error: 'Failed to create deliverable' });
    }
});
// PUT /api/classes/:classId/deliverables/:id - update deliverable column
deliverablesRouter.put('/:id', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const id = String(req.params.id);
        const { name, code, maxScore, order } = req.body;
        const existing = await prisma.deliverable.findFirst({
            where: { id, classId },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Deliverable not found' });
        }
        const updated = await prisma.deliverable.update({
            where: { id: existing.id },
            data: {
                name: name !== undefined ? String(name).trim() : existing.name,
                code: code !== undefined ? String(code).trim() : existing.code,
                maxScore: maxScore !== undefined ? Number(maxScore) : existing.maxScore,
                order: order !== undefined ? Number(order) : existing.order,
            },
        });
        res.json({ deliverable: updated });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to update deliverable' });
    }
});
// DELETE /api/classes/:classId/deliverables/:id - delete deliverable
deliverablesRouter.delete('/:id', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const id = String(req.params.id);
        const existing = await prisma.deliverable.findFirst({
            where: { id, classId },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Deliverable not found' });
        }
        await prisma.deliverable.delete({
            where: { id: existing.id },
        });
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to delete deliverable' });
    }
});
