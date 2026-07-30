export interface TransmutationRange {
  id?: string;
  minScore: number;
  maxScore: number;
  gradeEquivalent: number;
  label: string;
  order?: number;
}

export interface DeliverableItem {
  id: string;
  termName: string;
  type: string; // QUIZ, LAB, ATTENDANCE, EXAM
  name: string;
  code: string;
  maxScore: number;
  order: number;
}

export interface ScoreItem {
  studentId: string;
  deliverableId: string;
  score: number | null;
  isExcused?: boolean;
  isInc?: boolean;
}

export interface TermWeightSetting {
  termName: string;
  quizWeight: number;       // e.g. 25.0
  labWeight: number;        // e.g. 35.0
  attendanceWeight: number; // e.g. 10.0
  examWeight: number;       // e.g. 30.0
  termWeight: number;       // e.g. 25.0 for 4 terms, 50.0 for 2 terms
}

export interface StudentCalculationResult {
  studentId: string;
  termResults: Record<string, TermGradeResult>; // termName -> result
  finalAverage: number;       // Weighted average of term transmuted grades (or raw % transmuted)
  finalAverageGrade: number;  // 1.00 - 5.00
  rank: number;               // 1 = best (lowest numeric grade)
  status: string;             // ACTIVE, INC, PASSED, FAILED
}

export interface TermGradeResult {
  termName: string;
  quizTotalScore: number;
  quizMaxScore: number;
  quizPercent: number;
  
  labTotalScore: number;
  labMaxScore: number;
  labPercent: number;

  attendanceTotalScore: number;
  attendanceMaxScore: number;
  attendancePercent: number;

  examTotalScore: number;
  examMaxScore: number;
  examPercent: number;

  rawPeriodPercent: number;        // Weighted sum of percentages
  transmutedPeriodGrade: number;   // Looked up in transmutation table (e.g. 1.00 - 5.00)
  ciloAdjustedGrade?: number;      // Optional 70/30 or custom CILO adjustment
  removalGrade?: number | null;    // If student has a removal grade override
  effectiveGrade: number;          // Final effective grade for this term (after removal if present)
  deliverableEquivalents: Record<string, { percent: number; gradeEquivalent: number; score: number | null }>;
}

export const DEFAULT_TRANSMUTATION_TABLE: TransmutationRange[] = [
  { minScore: 97.0, maxScore: 100.0, gradeEquivalent: 1.00, label: "Excellent", order: 1 },
  { minScore: 94.0, maxScore: 96.99, gradeEquivalent: 1.25, label: "Excellent", order: 2 },
  { minScore: 91.0, maxScore: 93.99, gradeEquivalent: 1.50, label: "Very Good", order: 3 },
  { minScore: 88.0, maxScore: 90.99, gradeEquivalent: 1.75, label: "Very Good", order: 4 },
  { minScore: 85.0, maxScore: 87.99, gradeEquivalent: 2.00, label: "Good", order: 5 },
  { minScore: 82.0, maxScore: 84.99, gradeEquivalent: 2.25, label: "Good", order: 6 },
  { minScore: 79.0, maxScore: 81.99, gradeEquivalent: 2.50, label: "Satisfactory", order: 7 },
  { minScore: 76.0, maxScore: 78.99, gradeEquivalent: 2.75, label: "Satisfactory", order: 8 },
  { minScore: 70.0, maxScore: 75.99, gradeEquivalent: 3.00, label: "Passing", order: 9 },
  { minScore: 0.0, maxScore: 69.99, gradeEquivalent: 5.00, label: "Failed", order: 10 }
];

export function lookupTransmutation(percent: number, table: TransmutationRange[]): number {
  if (isNaN(percent) || percent === null || percent === undefined) {
    return 5.00;
  }
  // Sort table descending by minScore
  const sorted = [...table].sort((a, b) => b.minScore - a.minScore);
  for (const range of sorted) {
    if (percent >= range.minScore - 0.001 && percent <= range.maxScore + 0.001) {
      return range.gradeEquivalent;
    }
  }
  if (percent > 100) return 1.00;
  if (percent < 0) return 5.00;
  return 5.00;
}

export function computeStudentTermGrade(
  studentId: string,
  termName: string,
  deliverables: DeliverableItem[],
  scores: ScoreItem[],
  termSetting: TermWeightSetting,
  transmutationTable: TransmutationRange[],
  removalGrade?: number | null,
  useCilo: boolean = true,
  ciloWeight: number = 70.0,
  ciloAssessmentWeight: number = 30.0
): TermGradeResult {
  const termDeliverables = deliverables.filter((d) => d.termName === termName);
  const studentScores = scores.filter((s) => s.studentId === studentId);

  let quizTotalScore = 0, quizMaxScore = 0;
  let labTotalScore = 0, labMaxScore = 0;
  let attendanceTotalScore = 0, attendanceMaxScore = 0;
  let examTotalScore = 0, examMaxScore = 0;

  const deliverableEquivalents: Record<string, { percent: number; gradeEquivalent: number; score: number | null }> = {};

  for (const deliv of termDeliverables) {
    const s = studentScores.find((sc) => sc.deliverableId === deliv.id);
    const scoreVal = s?.score !== undefined && s?.score !== null ? s.score : 0;
    const isExcused = s?.isExcused || false;

    // Calculate item percentage and equivalent
    let percent = deliv.maxScore > 0 ? (scoreVal / deliv.maxScore) * 100 : 0;
    if (isExcused) {
      percent = 100; // Excused score doesn't penalize
    }
    const gradeEquivalent = lookupTransmutation(percent, transmutationTable);
    deliverableEquivalents[deliv.id] = {
      percent: Math.round(percent * 100) / 100,
      gradeEquivalent,
      score: s?.score ?? null
    };

    if (!isExcused) {
      if (deliv.type === "QUIZ") {
        quizTotalScore += scoreVal;
        quizMaxScore += deliv.maxScore;
      } else if (deliv.type === "LAB") {
        labTotalScore += scoreVal;
        labMaxScore += deliv.maxScore;
      } else if (deliv.type === "ATTENDANCE") {
        attendanceTotalScore += scoreVal;
        attendanceMaxScore += deliv.maxScore;
      } else if (deliv.type === "EXAM") {
        examTotalScore += scoreVal;
        examMaxScore += deliv.maxScore;
      }
    }
  }

  const quizPercent = quizMaxScore > 0 ? (quizTotalScore / quizMaxScore) * 100 : 100;
  const labPercent = labMaxScore > 0 ? (labTotalScore / labMaxScore) * 100 : 100;
  const attendancePercent = attendanceMaxScore > 0 ? (attendanceTotalScore / attendanceMaxScore) * 100 : 100;
  const examPercent = examMaxScore > 0 ? (examTotalScore / examMaxScore) * 100 : 100;

  // Weighted raw period percentage using instructor's freely set percentages
  const qW = (termSetting.quizWeight || 0) / 100;
  const lW = (termSetting.labWeight || 0) / 100;
  const aW = (termSetting.attendanceWeight || 0) / 100;
  const eW = (termSetting.examWeight || 0) / 100;

  const rawPeriodPercent =
    quizPercent * qW +
    labPercent * lW +
    attendancePercent * aW +
    examPercent * eW;

  const transmutedPeriodGrade = lookupTransmutation(rawPeriodPercent, transmutationTable);

  // CILO adjustment calculation
  // Traditional component (e.g. 70%) + CILO assessment factor (e.g. 30%)
  // In Philippine OBE systems, CILO grade can adjust the period grade
  let ciloAdjustedGrade = transmutedPeriodGrade;
  if (useCilo) {
    const tradFactor = (ciloWeight || 70) / 100;
    const ciloFactor = (ciloAssessmentWeight || 30) / 100;
    // CILO assessment grade equivalent based on exam and practical performance
    const ciloAssessmentPercent = (examPercent * 0.6 + labPercent * 0.4);
    const ciloEquivalent = lookupTransmutation(ciloAssessmentPercent, transmutationTable);
    const combinedNumeric = transmutedPeriodGrade * tradFactor + ciloEquivalent * ciloFactor;
    // Round to nearest standard grade interval (e.g. 1.0, 1.25, etc.)
    ciloAdjustedGrade = Math.round(combinedNumeric * 4) / 4;
    if (ciloAdjustedGrade < 1.0) ciloAdjustedGrade = 1.0;
    if (ciloAdjustedGrade > 5.0) ciloAdjustedGrade = 5.0;
  }

  const effectiveGrade =
    removalGrade !== undefined && removalGrade !== null
      ? removalGrade
      : ciloAdjustedGrade;

  return {
    termName,
    quizTotalScore: Math.round(quizTotalScore * 100) / 100,
    quizMaxScore: Math.round(quizMaxScore * 100) / 100,
    quizPercent: Math.round(quizPercent * 100) / 100,
    labTotalScore: Math.round(labTotalScore * 100) / 100,
    labMaxScore: Math.round(labMaxScore * 100) / 100,
    labPercent: Math.round(labPercent * 100) / 100,
    attendanceTotalScore: Math.round(attendanceTotalScore * 100) / 100,
    attendanceMaxScore: Math.round(attendanceMaxScore * 100) / 100,
    attendancePercent: Math.round(attendancePercent * 100) / 100,
    examTotalScore: Math.round(examTotalScore * 100) / 100,
    examMaxScore: Math.round(examMaxScore * 100) / 100,
    examPercent: Math.round(examPercent * 100) / 100,
    rawPeriodPercent: Math.round(rawPeriodPercent * 100) / 100,
    transmutedPeriodGrade,
    ciloAdjustedGrade,
    removalGrade: removalGrade ?? null,
    effectiveGrade,
    deliverableEquivalents
  };
}

export function calculateClassGrades(
  students: { id: string; status?: string }[],
  termNames: string[],
  deliverables: DeliverableItem[],
  scores: ScoreItem[],
  termSettings: TermWeightSetting[],
  transmutationTable: TransmutationRange[],
  removalGrades: { studentId: string; termName: string; adjustedGrade?: number | null }[] = [],
  useCilo: boolean = true,
  ciloWeight: number = 70.0,
  ciloAssessmentWeight: number = 30.0
): StudentCalculationResult[] {
  const results: StudentCalculationResult[] = [];

  for (const stu of students) {
    const termResults: Record<string, TermGradeResult> = {};
    let totalWeightedGrade = 0;
    let totalTermWeights = 0;

    for (const termName of termNames) {
      const setting = termSettings.find((s) => s.termName === termName) || {
        termName,
        quizWeight: 25,
        labWeight: 35,
        attendanceWeight: 10,
        examWeight: 30,
        termWeight: termNames.length === 4 ? 25 : 50
      };

      const rem = removalGrades.find(
        (r) => r.studentId === stu.id && r.termName === termName
      );

      const res = computeStudentTermGrade(
        stu.id,
        termName,
        deliverables,
        scores,
        setting,
        transmutationTable,
        rem?.adjustedGrade,
        useCilo,
        ciloWeight,
        ciloAssessmentWeight
      );

      termResults[termName] = res;
      totalWeightedGrade += res.effectiveGrade * (setting.termWeight / 100);
      totalTermWeights += setting.termWeight / 100;
    }

    const finalAverage =
      totalTermWeights > 0
        ? Math.round((totalWeightedGrade / totalTermWeights) * 1000) / 1000
        : 5.0;

    // Round final average to nearest 2 decimal places for grade display
    const finalAverageGrade = Math.round(finalAverage * 100) / 100;

    results.push({
      studentId: stu.id,
      termResults,
      finalAverage,
      finalAverageGrade,
      rank: 0, // Will be computed below
      status: stu.status || "ACTIVE"
    });
  }

  // Compute Rank based on finalAverage ascending (1.00 is best, lowest number = best rank)
  results.sort((a, b) => a.finalAverage - b.finalAverage);
  results.forEach((r, idx) => {
    r.rank = idx + 1;
  });

  return results;
}

export function computeGradeBandStats(results: StudentCalculationResult[]) {
  // Bands: 1.0-1.5, 1.6-2.0, 2.1-2.5, 2.6-3.0, 3.1-5.0
  const bands = [
    { label: "1.00 – 1.50 (Excellent)", min: 1.0, max: 1.509, color: "green", count: 0 },
    { label: "1.60 – 2.00 (Very Good)", min: 1.51, max: 2.009, color: "emerald", count: 0 },
    { label: "2.10 – 2.50 (Good)", min: 2.01, max: 2.509, color: "blue", count: 0 },
    { label: "2.60 – 3.00 (Satisfactory / Passing)", min: 2.51, max: 3.009, color: "yellow", count: 0 },
    { label: "> 3.00 (Failed / Conditional)", min: 3.01, max: 5.01, color: "red", count: 0 }
  ];

  for (const res of results) {
    const avg = res.finalAverageGrade;
    const band = bands.find((b) => avg >= b.min && avg <= b.max);
    if (band) {
      band.count++;
    } else if (avg > 3.0) {
      bands[4].count++;
    }
  }

  return bands;
}
