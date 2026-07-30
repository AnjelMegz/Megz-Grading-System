import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from './auth.js';
import { calculateClassGrades, computeGradeBandStats, DEFAULT_TRANSMUTATION_TABLE, } from '../utils/gradeCalculator.js';
export const scoresRouter = Router({ mergeParams: true });
scoresRouter.use(requireAuth);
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
// GET /api/classes/:classId/scores - get all scores and removal grades
scoresRouter.get('/', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const [scores, removalGrades] = await Promise.all([
            prisma.studentScore.findMany({
                where: {
                    student: { classId },
                },
            }),
            prisma.removalGrade.findMany({
                where: {
                    student: { classId },
                },
            }),
        ]);
        res.json({ scores, removalGrades });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch scores' });
    }
});
// POST /api/classes/:classId/scores/batch - save or update scores
scoresRouter.post('/batch', verifyClassOwnership, async (req, res) => {
    try {
        const { updates } = req.body;
        if (!Array.isArray(updates)) {
            return res.status(400).json({ error: 'updates must be an array' });
        }
        const saved = [];
        for (const u of updates) {
            if (!u.studentId || !u.deliverableId)
                continue;
            const scoreVal = u.score === null || u.score === undefined || String(u.score).trim() === ''
                ? null
                : Number(u.score);
            const record = await prisma.studentScore.upsert({
                where: {
                    studentId_deliverableId: {
                        studentId: String(u.studentId),
                        deliverableId: String(u.deliverableId),
                    },
                },
                update: {
                    score: scoreVal,
                    isExcused: Boolean(u.isExcused),
                    isInc: Boolean(u.isInc),
                },
                create: {
                    studentId: String(u.studentId),
                    deliverableId: String(u.deliverableId),
                    score: scoreVal,
                    isExcused: Boolean(u.isExcused),
                    isInc: Boolean(u.isInc),
                },
            });
            saved.push(record);
        }
        res.json({ success: true, count: saved.length, scores: saved });
    }
    catch (error) {
        console.error('Batch score save error:', error);
        res.status(500).json({ error: 'Failed to save scores' });
    }
});
// POST /api/classes/:classId/scores/removal - save or clear removal grade
scoresRouter.post('/removal', verifyClassOwnership, async (req, res) => {
    try {
        const { studentId, termName, adjustedGrade, notes } = req.body;
        if (!studentId || !termName) {
            return res.status(400).json({ error: 'studentId and termName are required' });
        }
        const sId = String(studentId);
        const tName = String(termName);
        if (adjustedGrade === null || adjustedGrade === undefined || String(adjustedGrade).trim() === '') {
            await prisma.removalGrade.deleteMany({
                where: { studentId: sId, termName: tName },
            });
            return res.json({ success: true, removed: true });
        }
        const val = Number(adjustedGrade);
        const record = await prisma.removalGrade.upsert({
            where: {
                studentId_termName: {
                    studentId: sId,
                    termName: tName,
                },
            },
            update: {
                adjustedGrade: val,
                notes: notes ? String(notes) : null,
            },
            create: {
                studentId: sId,
                termName: tName,
                adjustedGrade: val,
                notes: notes ? String(notes) : null,
            },
        });
        res.json({ success: true, removalGrade: record });
    }
    catch (error) {
        console.error('Save removal grade error:', error);
        res.status(500).json({ error: 'Failed to save removal grade' });
    }
});
// GET /api/classes/:classId/calculations - core engine calculations
scoresRouter.get('/calculations', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const classItem = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
            include: {
                students: {
                    orderBy: [{ seqNumber: 'asc' }, { lastName: 'asc' }],
                },
                deliverables: {
                    orderBy: [{ type: 'asc' }, { order: 'asc' }],
                },
                termSettings: true,
                transmutationTable: {
                    orderBy: { order: 'asc' },
                },
            },
        });
        if (!classItem) {
            return res.status(404).json({ error: 'Class not found' });
        }
        const [scores, removalGrades] = await Promise.all([
            prisma.studentScore.findMany({
                where: { student: { classId } },
            }),
            prisma.removalGrade.findMany({
                where: { student: { classId } },
            }),
        ]);
        const termNames = classItem.termMode === 'FOUR_TERMS'
            ? ['PRELIM', 'MIDTERM', 'SEMI_FINAL', 'FINAL']
            : ['MIDTERM', 'FINAL'];
        const transmutationTable = classItem.transmutationTable.length > 0
            ? classItem.transmutationTable
            : DEFAULT_TRANSMUTATION_TABLE;
        const results = calculateClassGrades(classItem.students, termNames, classItem.deliverables, scores, classItem.termSettings, transmutationTable, removalGrades, classItem.useCilo, classItem.ciloWeight, classItem.ciloAssessmentWeight);
        const gradeBandStats = computeGradeBandStats(results);
        let passedCount = 0;
        let failedCount = 0;
        for (const r of results) {
            if (r.finalAverageGrade <= 3.0) {
                passedCount++;
            }
            else {
                failedCount++;
            }
        }
        res.json({
            classId,
            termMode: classItem.termMode,
            termNames,
            results,
            gradeBandStats,
            summaryStats: {
                totalStudents: classItem.students.length,
                passedCount,
                failedCount,
                passRate: classItem.students.length > 0
                    ? Math.round((passedCount / classItem.students.length) * 1000) / 10
                    : 100,
            },
        });
    }
    catch (error) {
        console.error('Calculation error:', error);
        res.status(500).json({ error: 'Server error computing grades' });
    }
});
