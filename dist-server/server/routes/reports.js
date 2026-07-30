import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from './auth.js';
import { calculateClassGrades, computeGradeBandStats, DEFAULT_TRANSMUTATION_TABLE, } from '../utils/gradeCalculator.js';
import { generateSummaryExcel, generateSummaryPdf, generateStudentReportCardPdf, } from '../utils/reportGenerators.js';
export const reportsRouter = Router({ mergeParams: true });
reportsRouter.use(requireAuth);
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
// GET /api/classes/:classId/stats - summary statistics
reportsRouter.get('/stats', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const classItem = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
            include: {
                students: true,
                deliverables: true,
                termSettings: true,
                transmutationTable: { orderBy: { order: 'asc' } },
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
            if (r.finalAverageGrade <= 3.0)
                passedCount++;
            else
                failedCount++;
        }
        res.json({
            gradeBandStats,
            summary: {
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
        res.status(500).json({ error: 'Failed to compute stats' });
    }
});
// GET /api/classes/:classId/export/excel - export Class Summary sheet as .xlsx
reportsRouter.get('/export/excel', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const classItem = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
            include: {
                students: { orderBy: [{ seqNumber: 'asc' }, { lastName: 'asc' }] },
                deliverables: true,
                termSettings: true,
                transmutationTable: { orderBy: { order: 'asc' } },
                teacher: true,
            },
        });
        if (!classItem) {
            return res.status(404).json({ error: 'Class not found' });
        }
        const [scores, removalGrades] = await Promise.all([
            prisma.studentScore.findMany({ where: { student: { classId } } }),
            prisma.removalGrade.findMany({ where: { student: { classId } } }),
        ]);
        const termNames = classItem.termMode === 'FOUR_TERMS'
            ? ['PRELIM', 'MIDTERM', 'SEMI_FINAL', 'FINAL']
            : ['MIDTERM', 'FINAL'];
        const transmutationTable = classItem.transmutationTable.length > 0
            ? classItem.transmutationTable
            : DEFAULT_TRANSMUTATION_TABLE;
        const results = calculateClassGrades(classItem.students, termNames, classItem.deliverables, scores, classItem.termSettings, transmutationTable, removalGrades, classItem.useCilo, classItem.ciloWeight, classItem.ciloAssessmentWeight);
        const classInfo = {
            subjectCode: classItem.subjectCode,
            subjectTitle: classItem.subjectTitle,
            edpCode: classItem.edpCode,
            section: classItem.section,
            semester: classItem.semester,
            schoolYear: classItem.schoolYear,
            teacherName: classItem.teacher?.name || 'Instructor',
            termMode: classItem.termMode,
            termNames,
        };
        const buffer = await generateSummaryExcel(classInfo, classItem.students, results);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="Class_Summary_${classItem.subjectCode}_${classItem.edpCode}.xlsx"`);
        res.send(buffer);
    }
    catch (error) {
        console.error('Excel export error:', error);
        res.status(500).json({ error: 'Failed to generate Excel report' });
    }
});
// GET /api/classes/:classId/export/pdf - export Class Summary as .pdf
reportsRouter.get('/export/pdf', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const classItem = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
            include: {
                students: { orderBy: [{ seqNumber: 'asc' }, { lastName: 'asc' }] },
                deliverables: true,
                termSettings: true,
                transmutationTable: { orderBy: { order: 'asc' } },
                teacher: true,
            },
        });
        if (!classItem) {
            return res.status(404).json({ error: 'Class not found' });
        }
        const [scores, removalGrades] = await Promise.all([
            prisma.studentScore.findMany({ where: { student: { classId } } }),
            prisma.removalGrade.findMany({ where: { student: { classId } } }),
        ]);
        const termNames = classItem.termMode === 'FOUR_TERMS'
            ? ['PRELIM', 'MIDTERM', 'SEMI_FINAL', 'FINAL']
            : ['MIDTERM', 'FINAL'];
        const transmutationTable = classItem.transmutationTable.length > 0
            ? classItem.transmutationTable
            : DEFAULT_TRANSMUTATION_TABLE;
        const results = calculateClassGrades(classItem.students, termNames, classItem.deliverables, scores, classItem.termSettings, transmutationTable, removalGrades, classItem.useCilo, classItem.ciloWeight, classItem.ciloAssessmentWeight);
        const classInfo = {
            subjectCode: classItem.subjectCode,
            subjectTitle: classItem.subjectTitle,
            edpCode: classItem.edpCode,
            section: classItem.section,
            semester: classItem.semester,
            schoolYear: classItem.schoolYear,
            teacherName: classItem.teacher?.name || 'Instructor',
            termMode: classItem.termMode,
            termNames,
        };
        const buffer = generateSummaryPdf(classInfo, classItem.students, results);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="Class_Summary_${classItem.subjectCode}_${classItem.edpCode}.pdf"`);
        res.send(buffer);
    }
    catch (error) {
        console.error('PDF export error:', error);
        res.status(500).json({ error: 'Failed to generate PDF report' });
    }
});
// GET /api/classes/:classId/export/report-card/:studentId - export Individual Student Report Card as .pdf
reportsRouter.get('/export/report-card/:studentId', verifyClassOwnership, async (req, res) => {
    try {
        const classId = String(req.params.classId);
        const studentId = String(req.params.studentId);
        const classItem = await prisma.class.findFirst({
            where: { id: classId, teacherId: String(req.userId) },
            include: {
                students: true,
                deliverables: true,
                termSettings: true,
                transmutationTable: { orderBy: { order: 'asc' } },
                teacher: true,
            },
        });
        if (!classItem) {
            return res.status(404).json({ error: 'Class not found' });
        }
        const student = classItem.students.find((s) => s.id === studentId);
        if (!student) {
            return res.status(404).json({ error: 'Student not found in this class' });
        }
        const [scores, removalGrades] = await Promise.all([
            prisma.studentScore.findMany({ where: { student: { classId } } }),
            prisma.removalGrade.findMany({ where: { student: { classId } } }),
        ]);
        const termNames = classItem.termMode === 'FOUR_TERMS'
            ? ['PRELIM', 'MIDTERM', 'SEMI_FINAL', 'FINAL']
            : ['MIDTERM', 'FINAL'];
        const transmutationTable = classItem.transmutationTable.length > 0
            ? classItem.transmutationTable
            : DEFAULT_TRANSMUTATION_TABLE;
        const results = calculateClassGrades(classItem.students, termNames, classItem.deliverables, scores, classItem.termSettings, transmutationTable, removalGrades, classItem.useCilo, classItem.ciloWeight, classItem.ciloAssessmentWeight);
        const studentRes = results.find((r) => r.studentId === studentId);
        if (!studentRes) {
            return res.status(404).json({ error: 'Student results not found' });
        }
        const classInfo = {
            subjectCode: classItem.subjectCode,
            subjectTitle: classItem.subjectTitle,
            edpCode: classItem.edpCode,
            section: classItem.section,
            semester: classItem.semester,
            schoolYear: classItem.schoolYear,
            teacherName: classItem.teacher?.name || 'Instructor',
            termMode: classItem.termMode,
            termNames,
        };
        const buffer = generateStudentReportCardPdf(classInfo, student, studentRes);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="Report_Card_${student.studentId}_${student.lastName}.pdf"`);
        res.send(buffer);
    }
    catch (error) {
        console.error('Report card PDF error:', error);
        res.status(500).json({ error: 'Failed to generate report card PDF' });
    }
});
