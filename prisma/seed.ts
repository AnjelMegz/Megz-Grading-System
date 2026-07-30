import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEFAULT_TRANSMUTATION_TABLE } from '../src/server/utils/gradeCalculator.js';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Megz Grading System database...');

  // Clear existing data
  await prisma.removalGrade.deleteMany();
  await prisma.studentScore.deleteMany();
  await prisma.deliverable.deleteMany();
  await prisma.student.deleteMany();
  await prisma.transmutationRange.deleteMany();
  await prisma.termSetting.deleteMany();
  await prisma.class.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Create Teacher Account
  const teacher = await prisma.user.create({
    data: {
      email: 'teacher@university.edu.ph',
      passwordHash,
      name: 'Dr. Roberto Dela Cruz',
      title: 'Assoc. Prof.',
      department: 'College of Computer Studies',
    },
  });

  console.log(`Created Teacher: ${teacher.name} (${teacher.email})`);

  // 2. Create Class 1: 4-Term Mode (IT-301 - Web Systems and Technologies)
  const class1 = await prisma.class.create({
    data: {
      teacherId: teacher.id,
      subjectCode: 'IT-301',
      subjectTitle: 'Web Systems and Technologies',
      edpCode: 'EDP-20419',
      section: 'BSIT 3-A',
      semester: '1st Semester',
      schoolYear: '2025-2026',
      termMode: 'FOUR_TERMS',
      useCilo: true,
      ciloWeight: 70.0,
      ciloAssessmentWeight: 30.0,
    },
  });

  // Add Transmutation Table to Class 1
  for (const range of DEFAULT_TRANSMUTATION_TABLE) {
    await prisma.transmutationRange.create({
      data: {
        classId: class1.id,
        minScore: range.minScore,
        maxScore: range.maxScore,
        gradeEquivalent: range.gradeEquivalent,
        label: range.label,
        order: range.order || 0,
      },
    });
  }

  // Add Term Settings for Class 1 (FOUR TERMS: PRELIM, MIDTERM, SEMI_FINAL, FINAL)
  const class1Terms = [
    { termName: 'PRELIM', quizWeight: 25, labWeight: 35, attendanceWeight: 10, examWeight: 30, termWeight: 25 },
    { termName: 'MIDTERM', quizWeight: 20, labWeight: 40, attendanceWeight: 10, examWeight: 30, termWeight: 25 },
    { termName: 'SEMI_FINAL', quizWeight: 30, labWeight: 30, attendanceWeight: 10, examWeight: 30, termWeight: 25 },
    { termName: 'FINAL', quizWeight: 20, labWeight: 35, attendanceWeight: 10, examWeight: 35, termWeight: 25 },
  ];

  for (const term of class1Terms) {
    await prisma.termSetting.create({
      data: {
        classId: class1.id,
        termName: term.termName,
        quizWeight: term.quizWeight,
        labWeight: term.labWeight,
        attendanceWeight: term.attendanceWeight,
        examWeight: term.examWeight,
        termWeight: term.termWeight,
      },
    });
  }

  // Create Students for Class 1 (15 Philippine Student Names)
  const studentsClass1Data = [
    { studentId: '2023-01001', lastName: 'Agbayani', firstName: 'Juan Gabriel', middleInitial: 'M', gender: 'M' },
    { studentId: '2023-01002', lastName: 'Bautista', firstName: 'Maria Clara', middleInitial: 'S', gender: 'F' },
    { studentId: '2023-01003', lastName: 'Castillo', firstName: 'Carlos Andres', middleInitial: 'R', gender: 'M' },
    { studentId: '2023-01004', lastName: 'Dela Rosa', firstName: 'Sophia Rose', middleInitial: 'P', gender: 'F' },
    { studentId: '2023-01005', lastName: 'Espiritu', firstName: 'Miguel Luis', middleInitial: 'L', gender: 'M' },
    { studentId: '2023-01006', lastName: 'Fernandez', firstName: 'Angela Mae', middleInitial: 'K', gender: 'F' },
    { studentId: '2023-01007', lastName: 'Gonzales', firstName: 'Rafael John', middleInitial: 'G', gender: 'M' },
    { studentId: '2023-01008', lastName: 'Hernandez', firstName: 'Beatrice Joy', middleInitial: 'C', gender: 'F' },
    { studentId: '2023-01009', lastName: 'Ignacio', firstName: 'Christian Paul', middleInitial: 'D', gender: 'M' },
    { studentId: '2023-01010', lastName: 'Javier', firstName: 'Hannah Patricia', middleInitial: 'V', gender: 'F' },
    { studentId: '2023-01011', lastName: 'Katigbak', firstName: 'Leonardo Ray', middleInitial: 'B', gender: 'M' },
    { studentId: '2023-01012', lastName: 'Lacanlale', firstName: 'Frances Marie', middleInitial: 'T', gender: 'F' },
    { studentId: '2023-01013', lastName: 'Manalo', firstName: 'Patrick James', middleInitial: 'A', gender: 'M' },
    { studentId: '2023-01014', lastName: 'Navarro', firstName: 'Alyssa Nicole', middleInitial: 'E', gender: 'F' },
    { studentId: '2023-01015', lastName: 'Ocampo', firstName: 'Vincent Kyle', middleInitial: 'F', gender: 'M' },
  ];

  const class1Students = [];
  for (let idx = 0; idx < studentsClass1Data.length; idx++) {
    const sData = studentsClass1Data[idx];
    const stu = await prisma.student.create({
      data: {
        classId: class1.id,
        seqNumber: idx + 1,
        studentId: sData.studentId,
        lastName: sData.lastName,
        firstName: sData.firstName,
        middleInitial: sData.middleInitial,
        section: 'BSIT 3-A',
        gender: sData.gender,
        status: 'ACTIVE',
      },
    });
    class1Students.push(stu);
  }

  // Create Deliverables & Scores for Class 1 (PRELIM and MIDTERM active)
  const termsToSeed = ['PRELIM', 'MIDTERM', 'SEMI_FINAL', 'FINAL'];
  for (const termName of termsToSeed) {
    const deliverables = [
      { type: 'QUIZ', name: `${termName} Quiz 1`, code: 'Q1', maxScore: 20, order: 1 },
      { type: 'QUIZ', name: `${termName} Quiz 2`, code: 'Q2', maxScore: 25, order: 2 },
      { type: 'LAB', name: `${termName} Lab 1`, code: 'L1', maxScore: 50, order: 3 },
      { type: 'LAB', name: `${termName} Lab 2`, code: 'L2', maxScore: 50, order: 4 },
      { type: 'ATTENDANCE', name: `${termName} Attendance & Recitation`, code: 'A1', maxScore: 100, order: 5 },
      { type: 'EXAM', name: `${termName} Period Exam`, code: 'E1', maxScore: 100, order: 6 },
    ];

    for (const deliv of deliverables) {
      const dbDeliv = await prisma.deliverable.create({
        data: {
          classId: class1.id,
          termName,
          type: deliv.type,
          name: deliv.name,
          code: deliv.code,
          maxScore: deliv.maxScore,
          order: deliv.order,
        },
      });

      // Seed varied scores for students
      for (let i = 0; i < class1Students.length; i++) {
        const student = class1Students[i];
        // Generate realistic scores based on student performance tier (top, average, lower)
        let factor = 0.88; // average student
        if (i < 5) factor = 0.95; // top tier (1.0 - 1.5)
        else if (i < 11) factor = 0.85; // middle tier (1.75 - 2.5)
        else factor = 0.74; // passing tier (2.75 - 3.0)

        // Random jitter
        const jitter = (Math.random() - 0.5) * 0.08;
        const scorePercent = Math.max(0.6, Math.min(1.0, factor + jitter));
        const rawScore = Math.round(deliv.maxScore * scorePercent * 10) / 10;

        await prisma.studentScore.create({
          data: {
            studentId: student.id,
            deliverableId: dbDeliv.id,
            score: rawScore,
          },
        });
      }
    }
  }

  // Add one sample removal grade for student #14 in PRELIM to demonstrate removal/adjustment grade feature
  await prisma.removalGrade.create({
    data: {
      studentId: class1Students[13].id,
      termName: 'PRELIM',
      adjustedGrade: 2.75,
      notes: 'Removal Exam passed on 2025-10-14',
    },
  });

  // 3. Create Class 2: 2-Term Mode (CS-102 - Data Structures and Algorithms)
  const class2 = await prisma.class.create({
    data: {
      teacherId: teacher.id,
      subjectCode: 'CS-102',
      subjectTitle: 'Data Structures and Algorithms',
      edpCode: 'EDP-19034',
      section: 'BSCS 2-B',
      semester: '1st Semester',
      schoolYear: '2025-2026',
      termMode: 'TWO_TERMS',
      useCilo: false,
      ciloWeight: 100.0,
      ciloAssessmentWeight: 0.0,
    },
  });

  for (const range of DEFAULT_TRANSMUTATION_TABLE) {
    await prisma.transmutationRange.create({
      data: {
        classId: class2.id,
        minScore: range.minScore,
        maxScore: range.maxScore,
        gradeEquivalent: range.gradeEquivalent,
        label: range.label,
        order: range.order || 0,
      },
    });
  }

  const class2Terms = [
    { termName: 'MIDTERM', quizWeight: 25, labWeight: 35, attendanceWeight: 10, examWeight: 30, termWeight: 50 },
    { termName: 'FINAL', quizWeight: 25, labWeight: 35, attendanceWeight: 10, examWeight: 30, termWeight: 50 },
  ];

  for (const term of class2Terms) {
    await prisma.termSetting.create({
      data: {
        classId: class2.id,
        termName: term.termName,
        quizWeight: term.quizWeight,
        labWeight: term.labWeight,
        attendanceWeight: term.attendanceWeight,
        examWeight: term.examWeight,
        termWeight: term.termWeight,
      },
    });
  }

  const studentsClass2Data = [
    { studentId: '2024-00201', lastName: 'Pascual', firstName: 'Mark Kevin', middleInitial: 'D', gender: 'M' },
    { studentId: '2024-00202', lastName: 'Quinto', firstName: 'Elaine Grace', middleInitial: 'R', gender: 'F' },
    { studentId: '2024-00203', lastName: 'Reyes', firstName: 'Antonio Jose', middleInitial: 'M', gender: 'M' },
    { studentId: '2024-00204', lastName: 'Santos', firstName: 'Chari Marie', middleInitial: 'L', gender: 'F' },
    { studentId: '2024-00205', lastName: 'Tolentino', firstName: 'Gerald Vince', middleInitial: 'B', gender: 'M' },
  ];

  for (let idx = 0; idx < studentsClass2Data.length; idx++) {
    const sData = studentsClass2Data[idx];
    const stu = await prisma.student.create({
      data: {
        classId: class2.id,
        seqNumber: idx + 1,
        studentId: sData.studentId,
        lastName: sData.lastName,
        firstName: sData.firstName,
        middleInitial: sData.middleInitial,
        section: 'BSCS 2-B',
        gender: sData.gender,
        status: 'ACTIVE',
      },
    });

    // Add deliverables and scores for Midterm & Final
    for (const tName of ['MIDTERM', 'FINAL']) {
      const d1 = await prisma.deliverable.create({
        data: { classId: class2.id, termName: tName, type: 'QUIZ', name: `${tName} Quiz 1`, code: 'Q1', maxScore: 30, order: 1 }
      });
      const d2 = await prisma.deliverable.create({
        data: { classId: class2.id, termName: tName, type: 'LAB', name: `${tName} Lab Exercise`, code: 'L1', maxScore: 50, order: 2 }
      });
      const d3 = await prisma.deliverable.create({
        data: { classId: class2.id, termName: tName, type: 'ATTENDANCE', name: `${tName} Attendance`, code: 'A1', maxScore: 100, order: 3 }
      });
      const d4 = await prisma.deliverable.create({
        data: { classId: class2.id, termName: tName, type: 'EXAM', name: `${tName} Major Exam`, code: 'E1', maxScore: 100, order: 4 }
      });

      await prisma.studentScore.createMany({
        data: [
          { studentId: stu.id, deliverableId: d1.id, score: 26 },
          { studentId: stu.id, deliverableId: d2.id, score: 45 },
          { studentId: stu.id, deliverableId: d3.id, score: 95 },
          { studentId: stu.id, deliverableId: d4.id, score: 88 },
        ]
      });
    }
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
