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
  quizWeight: number;
  labWeight: number;
  attendanceWeight: number;
  examWeight: number;
  termWeight: number;
}

export interface ClientTermGradeResult {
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

  rawPeriodPercent: number;
  transmutedPeriodGrade: number;
  ciloAdjustedGrade?: number;
  removalGrade?: number | null;
  effectiveGrade: number;
  deliverableEquivalents: Record<string, { percent: number; gradeEquivalent: number; score: number | null }>;
}

export function lookupTransmutation(percent: number, table: TransmutationRange[]): number {
  if (isNaN(percent) || percent === null || percent === undefined) {
    return 5.00;
  }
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

export function computeClientTermGrade(
  studentId: string,
  termName: string,
  deliverables: DeliverableItem[],
  scores: Record<string, number | null>, // deliverableId -> score
  termSetting: TermWeightSetting,
  transmutationTable: TransmutationRange[],
  removalGrade?: number | null,
  useCilo: boolean = true,
  ciloWeight: number = 70.0,
  ciloAssessmentWeight: number = 30.0
): ClientTermGradeResult {
  const termDeliverables = deliverables.filter((d) => d.termName === termName);

  let quizTotalScore = 0, quizMaxScore = 0;
  let labTotalScore = 0, labMaxScore = 0;
  let attendanceTotalScore = 0, attendanceMaxScore = 0;
  let examTotalScore = 0, examMaxScore = 0;

  const deliverableEquivalents: Record<string, { percent: number; gradeEquivalent: number; score: number | null }> = {};

  for (const deliv of termDeliverables) {
    const scoreVal = scores[deliv.id];
    const numScore = scoreVal !== null && scoreVal !== undefined ? Number(scoreVal) : 0;

    let percent = deliv.maxScore > 0 ? (numScore / deliv.maxScore) * 100 : 0;
    const gradeEquivalent = lookupTransmutation(percent, transmutationTable);

    deliverableEquivalents[deliv.id] = {
      percent: Math.round(percent * 100) / 100,
      gradeEquivalent,
      score: scoreVal ?? null,
    };

    if (deliv.type === 'QUIZ') {
      quizTotalScore += numScore;
      quizMaxScore += deliv.maxScore;
    } else if (deliv.type === 'LAB') {
      labTotalScore += numScore;
      labMaxScore += deliv.maxScore;
    } else if (deliv.type === 'ATTENDANCE') {
      attendanceTotalScore += numScore;
      attendanceMaxScore += deliv.maxScore;
    } else if (deliv.type === 'EXAM') {
      examTotalScore += numScore;
      examMaxScore += deliv.maxScore;
    }
  }

  const quizPercent = quizMaxScore > 0 ? (quizTotalScore / quizMaxScore) * 100 : 100;
  const labPercent = labMaxScore > 0 ? (labTotalScore / labMaxScore) * 100 : 100;
  const attendancePercent = attendanceMaxScore > 0 ? (attendanceTotalScore / attendanceMaxScore) * 100 : 100;
  const examPercent = examMaxScore > 0 ? (examTotalScore / examMaxScore) * 100 : 100;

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

  let ciloAdjustedGrade = transmutedPeriodGrade;
  if (useCilo) {
    const tradFactor = (ciloWeight || 70) / 100;
    const ciloFactor = (ciloAssessmentWeight || 30) / 100;
    const ciloAssessmentPercent = examPercent * 0.6 + labPercent * 0.4;
    const ciloEquivalent = lookupTransmutation(ciloAssessmentPercent, transmutationTable);
    const combinedNumeric = transmutedPeriodGrade * tradFactor + ciloEquivalent * ciloFactor;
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
    deliverableEquivalents,
  };
}

export function getGradeColorClass(grade: number): string {
  if (grade <= 1.5) {
    return 'text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/40';
  } else if (grade <= 2.5) {
    return 'text-sky-700 dark:text-sky-300 font-medium bg-sky-50 dark:bg-sky-950/40';
  } else if (grade <= 3.0) {
    return 'text-amber-700 dark:text-amber-400 font-medium bg-amber-50 dark:bg-amber-950/40';
  } else {
    return 'text-rose-700 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/40';
  }
}

export function getGradeBadgeStyle(grade: number): string {
  if (grade <= 1.5) {
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700';
  } else if (grade <= 2.5) {
    return 'bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-300 border-sky-300 dark:border-sky-700';
  } else if (grade <= 3.0) {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 border-amber-300 dark:border-amber-700';
  } else {
    return 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300 border-rose-300 dark:border-rose-700';
  }
}
