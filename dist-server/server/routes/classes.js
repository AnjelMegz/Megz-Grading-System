import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from './auth.js';
import { DEFAULT_TRANSMUTATION_TABLE } from '../utils/gradeCalculator.js';
export const classesRouter = Router();
classesRouter.use(requireAuth);
// GET /api/classes - list teacher classes
classesRouter.get('/', async (req, res) => {
    try {
        const classes = await prisma.class.findMany({
            where: { teacherId: String(req.userId) },
            include: {
                _count: {
                    select: { students: true, deliverables: true },
                },
                termSettings: true,
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ classes });
    }
    catch (error) {
        console.error('Get classes error:', error);
        res.status(500).json({ error: 'Failed to fetch classes' });
    }
});
// POST /api/classes - create a class
classesRouter.post('/', async (req, res) => {
    try {
        const { subjectCode, subjectTitle, edpCode, section, semester, schoolYear, termMode, useCilo, ciloWeight, ciloAssessmentWeight, } = req.body;
        const newClass = await prisma.class.create({
            data: {
                teacherId: String(req.userId),
                subjectCode: subjectCode ? String(subjectCode) : 'IT-101',
                subjectTitle: subjectTitle ? String(subjectTitle) : 'Introduction to Computing',
                edpCode: edpCode ? String(edpCode) : `EDP-${Math.floor(10000 + Math.random() * 90000)}`,
                section: section ? String(section) : 'BSIT 1-A',
                semester: semester ? String(semester) : '1st Semester',
                schoolYear: schoolYear ? String(schoolYear) : '2025-2026',
                termMode: termMode === 'TWO_TERMS' ? 'TWO_TERMS' : 'FOUR_TERMS',
                useCilo: useCilo ?? true,
                ciloWeight: ciloWeight ?? 70.0,
                ciloAssessmentWeight: ciloAssessmentWeight ?? 30.0,
            },
        });
        // 1. Initialize default Transmutation Table (standard Philippine 1.00-5.00 scale)
        for (const range of DEFAULT_TRANSMUTATION_TABLE) {
            await prisma.transmutationRange.create({
                data: {
                    classId: newClass.id,
                    minScore: range.minScore,
                    maxScore: range.maxScore,
                    gradeEquivalent: range.gradeEquivalent,
                    label: range.label,
                    order: range.order || 0,
                },
            });
        }
        // 2. Initialize default Term Settings
        const isFourTerms = newClass.termMode === 'FOUR_TERMS';
        const terms = isFourTerms
            ? ['PRELIM', 'MIDTERM', 'SEMI_FINAL', 'FINAL']
            : ['MIDTERM', 'FINAL'];
        for (const tName of terms) {
            await prisma.termSetting.create({
                data: {
                    classId: newClass.id,
                    termName: tName,
                    quizWeight: 25,
                    labWeight: 35,
                    attendanceWeight: 10,
                    examWeight: 30,
                    termWeight: isFourTerms ? 25 : 50,
                },
            });
        }
        const created = await prisma.class.findUnique({
            where: { id: newClass.id },
            include: {
                termSettings: true,
                transmutationTable: { orderBy: { order: 'asc' } },
                _count: { select: { students: true } },
            },
        });
        res.status(201).json({ class: created });
    }
    catch (error) {
        console.error('Create class error:', error);
        res.status(500).json({ error: 'Failed to create class' });
    }
});
// GET /api/classes/:id - get class details
classesRouter.get('/:id', async (req, res) => {
    try {
        const classId = String(req.params.id);
        const classItem = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
            include: {
                termSettings: true,
                transmutationTable: { orderBy: { order: 'asc' } },
                _count: { select: { students: true, deliverables: true } },
            },
        });
        if (!classItem) {
            return res.status(404).json({ error: 'Class not found' });
        }
        res.json({ class: classItem });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch class details' });
    }
});
// PUT /api/classes/:id - update class general settings and check dynamic term mode switching
classesRouter.put('/:id', async (req, res) => {
    try {
        const classId = String(req.params.id);
        const existing = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Class not found' });
        }
        const { subjectCode, subjectTitle, edpCode, section, semester, schoolYear, termMode, useCilo, ciloWeight, ciloAssessmentWeight, confirmModeSwitch, } = req.body;
        if (termMode && termMode !== existing.termMode) {
            if (existing.termMode === 'FOUR_TERMS' && termMode === 'TWO_TERMS' && !confirmModeSwitch) {
                const affectedDeliverables = await prisma.deliverable.count({
                    where: {
                        classId: existing.id,
                        termName: { in: ['PRELIM', 'SEMI_FINAL'] },
                    },
                });
                if (affectedDeliverables > 0) {
                    return res.status(409).json({
                        warning: true,
                        message: `Switching to 2-Term mode will hide ${affectedDeliverables} existing deliverable(s) and associated scores in Prelim and Semi-Final terms. Do you wish to proceed?`,
                        affectedCount: affectedDeliverables,
                    });
                }
            }
        }
        const updated = await prisma.class.update({
            where: { id: existing.id },
            data: {
                subjectCode: subjectCode !== undefined ? String(subjectCode) : existing.subjectCode,
                subjectTitle: subjectTitle !== undefined ? String(subjectTitle) : existing.subjectTitle,
                edpCode: edpCode !== undefined ? String(edpCode) : existing.edpCode,
                section: section !== undefined ? String(section) : existing.section,
                semester: semester !== undefined ? String(semester) : existing.semester,
                schoolYear: schoolYear !== undefined ? String(schoolYear) : existing.schoolYear,
                termMode: termMode !== undefined ? String(termMode) : existing.termMode,
                useCilo: useCilo !== undefined ? Boolean(useCilo) : existing.useCilo,
                ciloWeight: ciloWeight !== undefined ? Number(ciloWeight) : existing.ciloWeight,
                ciloAssessmentWeight: ciloAssessmentWeight !== undefined ? Number(ciloAssessmentWeight) : existing.ciloAssessmentWeight,
            },
        });
        const isFourTerms = updated.termMode === 'FOUR_TERMS';
        const activeTerms = isFourTerms
            ? ['PRELIM', 'MIDTERM', 'SEMI_FINAL', 'FINAL']
            : ['MIDTERM', 'FINAL'];
        for (const tName of activeTerms) {
            await prisma.termSetting.upsert({
                where: {
                    classId_termName: { classId: updated.id, termName: tName },
                },
                update: {},
                create: {
                    classId: updated.id,
                    termName: tName,
                    quizWeight: 25,
                    labWeight: 35,
                    attendanceWeight: 10,
                    examWeight: 30,
                    termWeight: isFourTerms ? 25 : 50,
                },
            });
        }
        const refreshed = await prisma.class.findUnique({
            where: { id: updated.id },
            include: {
                termSettings: true,
                transmutationTable: { orderBy: { order: 'asc' } },
                _count: { select: { students: true } },
            },
        });
        res.json({ class: refreshed });
    }
    catch (error) {
        console.error('Update class error:', error);
        res.status(500).json({ error: 'Failed to update class' });
    }
});
// PUT /api/classes/:id/term-settings - save Academic Freedom percentages
classesRouter.put('/:id/term-settings', async (req, res) => {
    try {
        const classId = String(req.params.id);
        const existing = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Class not found' });
        }
        const { termSettings } = req.body;
        if (!Array.isArray(termSettings)) {
            return res.status(400).json({ error: 'termSettings must be an array' });
        }
        for (const setting of termSettings) {
            const total = Number(setting.quizWeight || 0) +
                Number(setting.labWeight || 0) +
                Number(setting.attendanceWeight || 0) +
                Number(setting.examWeight || 0);
            if (Math.abs(total - 100) > 0.01) {
                return res.status(400).json({
                    error: `Weights for term ${setting.termName} must total exactly 100% (currently ${total}%)`,
                });
            }
        }
        for (const setting of termSettings) {
            await prisma.termSetting.upsert({
                where: {
                    classId_termName: {
                        classId: existing.id,
                        termName: String(setting.termName),
                    },
                },
                update: {
                    quizWeight: Number(setting.quizWeight),
                    labWeight: Number(setting.labWeight),
                    attendanceWeight: Number(setting.attendanceWeight),
                    examWeight: Number(setting.examWeight),
                    termWeight: Number(setting.termWeight ?? (existing.termMode === 'FOUR_TERMS' ? 25 : 50)),
                },
                create: {
                    classId: existing.id,
                    termName: String(setting.termName),
                    quizWeight: Number(setting.quizWeight),
                    labWeight: Number(setting.labWeight),
                    attendanceWeight: Number(setting.attendanceWeight),
                    examWeight: Number(setting.examWeight),
                    termWeight: Number(setting.termWeight ?? (existing.termMode === 'FOUR_TERMS' ? 25 : 50)),
                },
            });
        }
        const updated = await prisma.termSetting.findMany({
            where: { classId: existing.id },
        });
        res.json({ termSettings: updated });
    }
    catch (error) {
        console.error('Save term settings error:', error);
        res.status(500).json({ error: 'Failed to save term settings' });
    }
});
// PUT /api/classes/:id/transmutation - update customizable Transmutation Table
classesRouter.put('/:id/transmutation', async (req, res) => {
    try {
        const classId = String(req.params.id);
        const existing = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Class not found' });
        }
        const { ranges, resetToDefault } = req.body;
        if (resetToDefault) {
            await prisma.transmutationRange.deleteMany({
                where: { classId: existing.id },
            });
            for (const range of DEFAULT_TRANSMUTATION_TABLE) {
                await prisma.transmutationRange.create({
                    data: {
                        classId: existing.id,
                        minScore: range.minScore,
                        maxScore: range.maxScore,
                        gradeEquivalent: range.gradeEquivalent,
                        label: range.label,
                        order: range.order || 0,
                    },
                });
            }
        }
        else if (Array.isArray(ranges)) {
            await prisma.transmutationRange.deleteMany({
                where: { classId: existing.id },
            });
            let order = 1;
            for (const range of ranges) {
                await prisma.transmutationRange.create({
                    data: {
                        classId: existing.id,
                        minScore: Number(range.minScore),
                        maxScore: Number(range.maxScore),
                        gradeEquivalent: Number(range.gradeEquivalent),
                        label: String(range.label || ''),
                        order: order++,
                    },
                });
            }
        }
        const updatedTable = await prisma.transmutationRange.findMany({
            where: { classId: existing.id },
            orderBy: { order: 'asc' },
        });
        res.json({ transmutationTable: updatedTable });
    }
    catch (error) {
        console.error('Update transmutation error:', error);
        res.status(500).json({ error: 'Failed to update transmutation table' });
    }
});
// DELETE /api/classes/:id - delete class
classesRouter.delete('/:id', async (req, res) => {
    try {
        const classId = String(req.params.id);
        const existing = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Class not found' });
        }
        await prisma.class.delete({
            where: { id: existing.id },
        });
        res.json({ success: true, message: 'Class deleted successfully' });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to delete class' });
    }
});
