import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../db.js';
import { requireAuth } from './auth.js';
import { parseExcelStudentList } from '../utils/excelParser.js';
import { parsePdfStudentList } from '../utils/pdfParser.js';
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});
export const studentsRouter = Router({ mergeParams: true });
studentsRouter.use(requireAuth);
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
// GET /api/classes/:classId/students - list students
studentsRouter.get('/', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const students = await prisma.student.findMany({
            where: { classId },
            orderBy: [{ seqNumber: 'asc' }, { lastName: 'asc' }],
        });
        res.json({ students });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch students' });
    }
});
// POST /api/classes/:classId/students - create single student
studentsRouter.post('/', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const { studentId, lastName, firstName, middleInitial, section, gender, status, seqNumber } = req.body;
        if (!lastName || !firstName) {
            return res.status(400).json({ error: 'Last Name and First Name are required' });
        }
        let seq = seqNumber ? Number(seqNumber) : 0;
        if (!seq) {
            const highest = await prisma.student.findFirst({
                where: { classId },
                orderBy: { seqNumber: 'desc' },
            });
            seq = (highest?.seqNumber || 0) + 1;
        }
        const created = await prisma.student.create({
            data: {
                classId,
                seqNumber: seq,
                studentId: studentId ? String(studentId) : `2025-${String(seq).padStart(5, '0')}`,
                lastName: String(lastName).trim(),
                firstName: String(firstName).trim(),
                middleInitial: middleInitial ? String(middleInitial).trim().substring(0, 2) : undefined,
                section: section ? String(section).trim() : undefined,
                gender: gender ? String(gender) : 'M',
                status: status ? String(status) : 'ACTIVE',
            },
        });
        res.status(201).json({ student: created });
    }
    catch (error) {
        console.error('Create student error:', error);
        res.status(500).json({ error: 'Failed to create student' });
    }
});
// PUT /api/classes/:classId/students/:id - update student
studentsRouter.put('/:id', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const id = String(req.params.id);
        const { studentId, lastName, firstName, middleInitial, section, gender, status, seqNumber } = req.body;
        const existing = await prisma.student.findFirst({
            where: { id, classId },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Student not found' });
        }
        const updated = await prisma.student.update({
            where: { id: existing.id },
            data: {
                seqNumber: seqNumber !== undefined ? Number(seqNumber) : existing.seqNumber,
                studentId: studentId !== undefined ? String(studentId).trim() : existing.studentId,
                lastName: lastName !== undefined ? String(lastName).trim() : existing.lastName,
                firstName: firstName !== undefined ? String(firstName).trim() : existing.firstName,
                middleInitial: middleInitial !== undefined ? String(middleInitial).trim().substring(0, 2) : existing.middleInitial,
                section: section !== undefined ? String(section).trim() : existing.section,
                gender: gender !== undefined ? String(gender) : existing.gender,
                status: status !== undefined ? String(status) : existing.status,
            },
        });
        res.json({ student: updated });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to update student' });
    }
});
// DELETE /api/classes/:classId/students/:id - delete student
studentsRouter.delete('/:id', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const id = String(req.params.id);
        const existing = await prisma.student.findFirst({
            where: { id, classId },
        });
        if (!existing) {
            return res.status(404).json({ error: 'Student not found' });
        }
        await prisma.student.delete({
            where: { id: existing.id },
        });
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to delete student' });
    }
});
// POST /api/classes/:classId/students/upload/preview - upload Excel or PDF for preview
studentsRouter.post('/upload/preview', verifyClassOwnership, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        const fileType = req.file.mimetype;
        const origName = req.file.originalname.toLowerCase();
        let parsed = [];
        if (origName.endsWith('.pdf') || fileType === 'application/pdf') {
            parsed = await parsePdfStudentList(req.file.buffer);
        }
        else if (origName.endsWith('.xlsx') ||
            origName.endsWith('.xls') ||
            origName.endsWith('.csv') ||
            fileType.includes('spreadsheet') ||
            fileType.includes('excel')) {
            parsed = parseExcelStudentList(req.file.buffer);
        }
        else {
            try {
                parsed = parseExcelStudentList(req.file.buffer);
            }
            catch {
                parsed = await parsePdfStudentList(req.file.buffer);
            }
        }
        if (!parsed || parsed.length === 0) {
            return res.status(400).json({
                error: 'No valid student entries found in file. Ensure columns include Student ID, Last Name, and First Name.',
            });
        }
        res.json({ preview: parsed, totalCount: parsed.length });
    }
    catch (error) {
        console.error('File parse error:', error);
        res.status(500).json({ error: 'Error parsing file: ' + (error.message || 'Unknown format') });
    }
});
// POST /api/classes/:classId/students/upload/confirm - import confirmed students
studentsRouter.post('/upload/confirm', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const { students } = req.body;
        if (!Array.isArray(students) || students.length === 0) {
            return res.status(400).json({ error: 'Student list is empty or invalid' });
        }
        const highest = await prisma.student.findFirst({
            where: { classId },
            orderBy: { seqNumber: 'desc' },
        });
        let seqCounter = (highest?.seqNumber || 0) + 1;
        const createdList = [];
        for (const stu of students) {
            if (!stu.lastName || !stu.firstName)
                continue;
            const created = await prisma.student.create({
                data: {
                    classId,
                    seqNumber: stu.seqNumber ? Number(stu.seqNumber) : seqCounter++,
                    studentId: stu.studentId ? String(stu.studentId) : `2025-${String(seqCounter).padStart(5, '0')}`,
                    lastName: String(stu.lastName).trim(),
                    firstName: String(stu.firstName).trim(),
                    middleInitial: stu.middleInitial ? String(stu.middleInitial).trim().substring(0, 2) : undefined,
                    section: stu.section ? String(stu.section).trim() : undefined,
                    gender: stu.gender ? String(stu.gender) : 'M',
                    status: 'ACTIVE',
                },
            });
            createdList.push(created);
        }
        res.status(201).json({
            success: true,
            importedCount: createdList.length,
            students: createdList,
        });
    }
    catch (error) {
        console.error('Import students error:', error);
        res.status(500).json({ error: 'Failed to import students' });
    }
});
