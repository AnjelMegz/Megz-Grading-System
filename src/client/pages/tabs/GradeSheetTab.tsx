import React, { useState, useEffect, useMemo } from 'react';
import { apiRequest } from '../../utils/api';
import {
  computeClientTermGrade,
  getGradeColorClass,
  getGradeBadgeStyle,
} from '../../utils/clientCalculator';
import {
  Plus,
  Save,
  Trash2,
  CheckCircle2,
  Calculator,
  Sliders,
  HelpCircle,
} from 'lucide-react';
import { ConfirmModal } from '../../components/ConfirmModal';

interface GradeSheetTabProps {
  classId: string;
  termName: string;
  classData: any;
  onRefresh: () => void;
}

export const GradeSheetTab: React.FC<GradeSheetTabProps> = ({
  classId,
  termName,
  classData,
  onRefresh,
}) => {
  // Sort students by seqNumber then lastName
  const students = useMemo(
    () =>
      [...classData.students].sort((a: any, b: any) => {
        if (a.seqNumber !== b.seqNumber) return a.seqNumber - b.seqNumber;
        return a.lastName.localeCompare(b.lastName);
      }),
    [classData.students]
  );

  const termDeliverables = useMemo(
    () =>
      [...classData.deliverables]
        .filter((d: any) => d.termName === termName)
        .sort((a: any, b: any) => {
          const typeOrder = { QUIZ: 1, LAB: 2, ATTENDANCE: 3, EXAM: 4 } as Record<string, number>;
          const orderDiff = (typeOrder[a.type] || 9) - (typeOrder[b.type] || 9);
          if (orderDiff !== 0) return orderDiff;
          return (a.order || 0) - (b.order || 0);
        }),
    [classData.deliverables, termName]
  );

  const termSetting = useMemo(
    () =>
      classData.termSettings?.find((s: any) => s.termName === termName) || {
        termName,
        quizWeight: 25,
        labWeight: 35,
        attendanceWeight: 10,
        examWeight: 30,
        termWeight: classData.termMode === 'FOUR_TERMS' ? 25 : 50,
      },
    [classData.termSettings, termName, classData.termMode]
  );

  const transmutationTable = useMemo(
    () =>
      classData.transmutationTable?.length > 0
        ? classData.transmutationTable
        : [
            { minScore: 97.0, maxScore: 100.0, gradeEquivalent: 1.0, label: 'Excellent' },
            { minScore: 94.0, maxScore: 96.99, gradeEquivalent: 1.25, label: 'Excellent' },
            { minScore: 91.0, maxScore: 93.99, gradeEquivalent: 1.5, label: 'Very Good' },
            { minScore: 88.0, maxScore: 90.99, gradeEquivalent: 1.75, label: 'Very Good' },
            { minScore: 85.0, maxScore: 87.99, gradeEquivalent: 2.0, label: 'Good' },
            { minScore: 82.0, maxScore: 84.99, gradeEquivalent: 2.25, label: 'Good' },
            { minScore: 79.0, maxScore: 81.99, gradeEquivalent: 2.5, label: 'Satisfactory' },
            { minScore: 76.0, maxScore: 78.99, gradeEquivalent: 2.75, label: 'Satisfactory' },
            { minScore: 70.0, maxScore: 75.99, gradeEquivalent: 3.0, label: 'Passing' },
            { minScore: 0.0, maxScore: 69.99, gradeEquivalent: 5.0, label: 'Failed' },
          ],
    [classData.transmutationTable]
  );

  // Map scores: studentId -> deliverableId -> value
  const [scoresMap, setScoresMap] = useState<Record<string, Record<string, number | null>>>({});
  // Map removal grades: studentId -> number | null
  const [removalMap, setRemovalMap] = useState<Record<string, number | null>>({});

  // Local dirty state for batch saving
  const [pendingUpdates, setPendingUpdates] = useState<
    Array<{ studentId: string; deliverableId: string; score: number | null }>
  >([]);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [newType, setNewType] = useState('QUIZ');
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newMaxScore, setNewMaxScore] = useState(20);

  const [deleteDelivId, setDeleteDelivId] = useState<string | null>(null);

  // Initialize scores map from server data
  useEffect(() => {
    const sMap: Record<string, Record<string, number | null>> = {};
    const rMap: Record<string, number | null> = {};

    for (const stu of students) {
      sMap[stu.id] = {};
      rMap[stu.id] = null;
    }

    if (Array.isArray(classData.scores)) {
      for (const sc of classData.scores) {
        if (sMap[sc.studentId]) {
          sMap[sc.studentId][sc.deliverableId] = sc.score;
        }
      }
    }

    if (Array.isArray(classData.removalGrades)) {
      for (const rg of classData.removalGrades) {
        if (rg.termName === termName && rMap[rg.studentId] !== undefined) {
          rMap[rg.studentId] = rg.adjustedGrade ?? null;
        }
      }
    }

    setScoresMap(sMap);
    setRemovalMap(rMap);
    setPendingUpdates([]);
  }, [classData, termName, students]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Real-time calculation of term grades for each student
  const studentResults = useMemo(() => {
    const results: Record<string, any> = {};
    for (const stu of students) {
      const studentScores = scoresMap[stu.id] || {};
      const removalVal = removalMap[stu.id];
      const res = computeClientTermGrade(
        stu.id,
        termName,
        termDeliverables,
        studentScores,
        termSetting,
        transmutationTable,
        removalVal,
        classData.useCilo,
        classData.ciloWeight,
        classData.ciloAssessmentWeight
      );
      results[stu.id] = res;
    }
    return results;
  }, [
    students,
    termName,
    termDeliverables,
    scoresMap,
    termSetting,
    transmutationTable,
    removalMap,
    classData.useCilo,
    classData.ciloWeight,
    classData.ciloAssessmentWeight,
  ]);

  // Handle live score input (real-time spreadsheet feeling)
  const handleScoreChange = (studentId: string, delivId: string, rawValue: string) => {
    const numValue = rawValue.trim() === '' ? null : Number(rawValue);

    setScoresMap((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [delivId]: numValue,
      },
    }));

    setPendingUpdates((prev) => {
      const filtered = prev.filter(
        (u) => !(u.studentId === studentId && u.deliverableId === delivId)
      );
      return [...filtered, { studentId, deliverableId: delivId, score: numValue }];
    });
  };

  // Handle live removal grade input
  const handleRemovalChange = async (studentId: string, rawValue: string) => {
    const numValue = rawValue.trim() === '' ? null : Number(rawValue);
    setRemovalMap((prev) => ({
      ...prev,
      [studentId]: numValue,
    }));

    // Save removal grade immediately to server
    try {
      await apiRequest(`/classes/${classId}/scores/removal`, {
        method: 'POST',
        body: JSON.stringify({
          studentId,
          termName,
          adjustedGrade: numValue,
        }),
      });
      showToast('✅ Removal / adjustment grade updated');
    } catch (err: any) {
      console.error('Failed to save removal grade:', err);
    }
  };

  // Save batch of scores
  const handleSaveScores = async () => {
    if (pendingUpdates.length === 0) {
      showToast('No pending score changes to save');
      return;
    }

    setSaving(true);
    try {
      await apiRequest(`/classes/${classId}/scores/batch`, {
        method: 'POST',
        body: JSON.stringify({ updates: pendingUpdates }),
      });
      setPendingUpdates([]);
      showToast(`✅ Successfully saved ${pendingUpdates.length} score update(s)!`);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to save scores');
    } finally {
      setSaving(false);
    }
  };

  // Create new deliverable column
  const handleAddDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/classes/${classId}/deliverables`, {
        method: 'POST',
        body: JSON.stringify({
          termName,
          type: newType,
          name: newName || `${newType} item`,
          code: newCode,
          maxScore: Number(newMaxScore),
        }),
      });
      setShowAddModal(false);
      setNewName('');
      setNewCode('');
      setNewMaxScore(20);
      showToast('✅ Added new deliverable column');
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to add deliverable column');
    }
  };

  // Delete deliverable column
  const handleDeleteDeliverable = async () => {
    if (!deleteDelivId) return;
    try {
      await apiRequest(`/classes/${classId}/deliverables/${deleteDelivId}`, {
        method: 'DELETE',
      });
      setDeleteDelivId(null);
      showToast('✅ Deliverable column removed');
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to remove deliverable');
    }
  };

  const termTitle =
    termName === 'PRELIM'
      ? 'Prelim Grade Sheet (CRP Spreadsheet)'
      : termName === 'MIDTERM'
      ? 'Midterm Grade Sheet (CRP Spreadsheet)'
      : termName === 'SEMI_FINAL'
      ? 'Semi-Final Grade Sheet (CRP Spreadsheet)'
      : 'Final Grade Sheet (CRP Spreadsheet)';

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-xl animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="h-5 w-5" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top action row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-primary-600" />
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{termTitle}</h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Real-time calculation engine: raw score → auto equivalent (Eq.) → weighted component totals → Transmuted Period Grade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors shadow-sm"
          >
            <Plus className="h-4 w-4 text-primary-600" />
            <span>Add Deliverable Column</span>
          </button>

          <button
            onClick={handleSaveScores}
            disabled={saving || pendingUpdates.length === 0}
            className="inline-flex items-center gap-2 rounded-2xl bg-primary-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-primary-700 transition-colors disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>
              {saving
                ? 'Saving...'
                : pendingUpdates.length > 0
                ? `Save (${pendingUpdates.length}) Changes`
                : 'All Scores Saved'}
            </span>
          </button>
        </div>
      </div>

      {/* Component Weights Summary Badge Bar */}
      <div className="flex flex-wrap items-center gap-3 px-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800">
          <Sliders className="h-3.5 w-3.5 text-primary-600" />
          <span>Quizzes Weight: </span>
          <strong className="text-slate-900 dark:text-white">{termSetting.quizWeight}%</strong>
        </span>
        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800">
          <span>Labs Weight: </span>
          <strong className="text-slate-900 dark:text-white">{termSetting.labWeight}%</strong>
        </span>
        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800">
          <span>Attendance/Prac Weight: </span>
          <strong className="text-slate-900 dark:text-white">{termSetting.attendanceWeight}%</strong>
        </span>
        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800">
          <span>Exam Weight: </span>
          <strong className="text-slate-900 dark:text-white">{termSetting.examWeight}%</strong>
        </span>
        {classData.useCilo && (
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            <span>CILO Enabled: </span>
            <strong>
              {classData.ciloWeight}% / {classData.ciloAssessmentWeight}%
            </strong>
          </span>
        )}
      </div>

      {/* THE CRP REAL-TIME SPREADSHEET TABLE */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="overflow-x-auto grade-sheet-scroll max-h-[680px]">
          <table className="w-full text-left border-collapse text-xs">
            {/* Header row 1: Deliverable groups */}
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase font-extrabold border-b border-slate-200 dark:border-slate-700 sticky top-0 z-30">
                <th className="py-3 px-3 w-12 text-center sticky left-0 bg-slate-100 dark:bg-slate-800 z-40 border-r border-slate-200 dark:border-slate-700">
                  #
                </th>
                <th className="py-3 px-3 min-w-[200px] sticky left-12 bg-slate-100 dark:bg-slate-800 z-40 border-r border-slate-200 dark:border-slate-700">
                  Student Name
                </th>

                {/* Render Deliverable columns with Score + Eq */}
                {termDeliverables.map((deliv: any) => (
                  <th
                    key={deliv.id}
                    colSpan={2}
                    className="py-2 px-2 text-center border-r border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 group relative"
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <span className="font-bold text-slate-900 dark:text-white">{deliv.code}</span>
                      <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                        ({deliv.maxScore} pts)
                      </span>
                      <button
                        onClick={() => setDeleteDelivId(deliv.id)}
                        className="opacity-0 group-hover:opacity-100 ml-1 rounded p-0.5 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950 transition-opacity"
                        title="Remove column"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate max-w-[110px] mx-auto">
                      {deliv.name}
                    </div>
                  </th>
                ))}

                {/* Summary / Calculation Columns */}
                <th className="py-2 px-3 text-center bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-r border-slate-200 dark:border-slate-700">
                  Quiz %
                </th>
                <th className="py-2 px-3 text-center bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-r border-slate-200 dark:border-slate-700">
                  Lab %
                </th>
                <th className="py-2 px-3 text-center bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-r border-slate-200 dark:border-slate-700">
                  Att %
                </th>
                <th className="py-2 px-3 text-center bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-r border-slate-200 dark:border-slate-700">
                  Exam %
                </th>
                <th className="py-2 px-3 text-center bg-primary-100 dark:bg-primary-950 text-primary-800 dark:text-primary-300 border-r border-slate-200 dark:border-slate-700">
                  Period Grade
                </th>
                {classData.useCilo && (
                  <th className="py-2 px-3 text-center bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border-r border-slate-200 dark:border-slate-700">
                    CILO Grade
                  </th>
                )}
                <th className="py-2 px-3 text-center bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-r border-slate-200 dark:border-slate-700">
                  Removal / Adj
                </th>
                <th className="py-2 px-3 text-center bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  Effective Grade
                </th>
              </tr>

              {/* Sub-header row for Raw and Eq */}
              <tr className="bg-slate-50 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 border-b-2 border-slate-300 dark:border-slate-700 text-[10px] uppercase font-bold sticky top-[49px] z-30">
                <th className="py-1 px-1 text-center sticky left-0 bg-slate-50 dark:bg-slate-800/90 z-40 border-r border-slate-200 dark:border-slate-700"></th>
                <th className="py-1 px-3 sticky left-12 bg-slate-50 dark:bg-slate-800/90 z-40 border-r border-slate-200 dark:border-slate-700"></th>

                {termDeliverables.map((deliv: any) => (
                  <React.Fragment key={deliv.id}>
                    <th className="py-1 px-1.5 text-center bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700">
                      Score
                    </th>
                    <th className="py-1 px-1.5 text-center bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700">
                      Eq.
                    </th>
                  </React.Fragment>
                ))}

                <th className="py-1 px-2 text-center bg-sky-100/50 dark:bg-sky-900/30 border-r border-slate-200 dark:border-slate-700">
                  ({termSetting.quizWeight}%)
                </th>
                <th className="py-1 px-2 text-center bg-sky-100/50 dark:bg-sky-900/30 border-r border-slate-200 dark:border-slate-700">
                  ({termSetting.labWeight}%)
                </th>
                <th className="py-1 px-2 text-center bg-sky-100/50 dark:bg-sky-900/30 border-r border-slate-200 dark:border-slate-700">
                  ({termSetting.attendanceWeight}%)
                </th>
                <th className="py-1 px-2 text-center bg-sky-100/50 dark:bg-sky-900/30 border-r border-slate-200 dark:border-slate-700">
                  ({termSetting.examWeight}%)
                </th>
                <th className="py-1 px-2 text-center bg-primary-100/60 dark:bg-primary-900/40 border-r border-slate-200 dark:border-slate-700">
                  1.0 - 5.0
                </th>
                {classData.useCilo && (
                  <th className="py-1 px-2 text-center bg-indigo-100/60 dark:bg-indigo-900/40 border-r border-slate-200 dark:border-slate-700">
                    70/30
                  </th>
                )}
                <th className="py-1 px-2 text-center bg-amber-100/60 dark:bg-amber-900/40 border-r border-slate-200 dark:border-slate-700">
                  Override
                </th>
                <th className="py-1 px-2 text-center bg-emerald-100/60 dark:bg-emerald-900/40">
                  Final
                </th>
              </tr>
            </thead>

            {/* Students rows */}
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
              {students.map((stu: any) => {
                const res = studentResults[stu.id];
                return (
                  <tr
                    key={stu.id}
                    className="hover:bg-primary-50/30 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    {/* Seq number */}
                    <td className="py-2.5 px-3 text-center text-slate-500 font-bold sticky left-0 bg-white dark:bg-slate-900 z-20 border-r border-slate-200 dark:border-slate-800">
                      {stu.seqNumber}
                    </td>

                    {/* Student Name */}
                    <td className="py-2.5 px-3 sticky left-12 bg-white dark:bg-slate-900 z-20 border-r border-slate-200 dark:border-slate-800">
                      <div className="font-bold text-slate-900 dark:text-white truncate max-w-[200px]">
                        {stu.lastName}, {stu.firstName} {stu.middleInitial || ''}
                      </div>
                      <div className="text-[10px] text-primary-600 dark:text-primary-400 font-mono">
                        {stu.studentId}
                      </div>
                    </td>

                    {/* Score inputs + Eq columns */}
                    {termDeliverables.map((deliv: any) => {
                      const scoreVal = scoresMap[stu.id]?.[deliv.id];
                      const eqData = res?.deliverableEquivalents[deliv.id];
                      const gradeEq = eqData ? eqData.gradeEquivalent.toFixed(2) : '5.00';

                      return (
                        <React.Fragment key={deliv.id}>
                          <td className="p-1 text-center border-r border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
                            <input
                              type="number"
                              min="0"
                              max={deliv.maxScore}
                              step="0.5"
                              value={scoreVal === null || scoreVal === undefined ? '' : scoreVal}
                              onChange={(e) => handleScoreChange(stu.id, deliv.id, e.target.value)}
                              placeholder="-"
                              className="w-14 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800 px-1.5 py-1 text-center font-bold text-slate-900 dark:text-white focus:bg-white focus:ring-2 focus:ring-primary-500 transition-all text-xs"
                            />
                          </td>
                          <td
                            className={`p-1 text-center font-bold text-xs border-r border-slate-200 dark:border-slate-800 ${getGradeColorClass(
                              parseFloat(gradeEq)
                            )}`}
                          >
                            {scoreVal === null || scoreVal === undefined ? '-' : gradeEq}
                          </td>
                        </React.Fragment>
                      );
                    })}

                    {/* Component percentage columns */}
                    <td className="py-2.5 px-2 text-center font-semibold text-sky-700 dark:text-sky-300 border-r border-slate-200 dark:border-slate-800">
                      {res?.quizPercent?.toFixed(1) || '0.0'}%
                    </td>
                    <td className="py-2.5 px-2 text-center font-semibold text-sky-700 dark:text-sky-300 border-r border-slate-200 dark:border-slate-800">
                      {res?.labPercent?.toFixed(1) || '0.0'}%
                    </td>
                    <td className="py-2.5 px-2 text-center font-semibold text-sky-700 dark:text-sky-300 border-r border-slate-200 dark:border-slate-800">
                      {res?.attendancePercent?.toFixed(1) || '0.0'}%
                    </td>
                    <td className="py-2.5 px-2 text-center font-semibold text-sky-700 dark:text-sky-300 border-r border-slate-200 dark:border-slate-800">
                      {res?.examPercent?.toFixed(1) || '0.0'}%
                    </td>

                    {/* Transmuted Period Grade (1.00 - 5.00) */}
                    <td className="py-2 px-2 text-center border-r border-slate-200 dark:border-slate-800">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold border ${getGradeBadgeStyle(
                          res?.transmutedPeriodGrade || 5.0
                        )}`}
                      >
                        {res?.transmutedPeriodGrade?.toFixed(2) || '5.00'}
                      </span>
                    </td>

                    {/* Optional CILO Grade */}
                    {classData.useCilo && (
                      <td className="py-2 px-2 text-center border-r border-slate-200 dark:border-slate-800">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold border ${getGradeBadgeStyle(
                            res?.ciloAdjustedGrade || 5.0
                          )}`}
                        >
                          {res?.ciloAdjustedGrade?.toFixed(2) || '5.00'}
                        </span>
                      </td>
                    )}

                    {/* Removal / Adjustment Grade override */}
                    <td className="p-1 text-center border-r border-slate-200 dark:border-slate-800 bg-amber-50/30 dark:bg-amber-950/20">
                      <input
                        type="number"
                        min="1.0"
                        max="5.0"
                        step="0.25"
                        value={removalMap[stu.id] === null || removalMap[stu.id] === undefined ? '' : removalMap[stu.id]!}
                        onChange={(e) => handleRemovalChange(stu.id, e.target.value)}
                        placeholder="-"
                        className="w-14 rounded-lg border border-amber-300 bg-white dark:border-amber-700 dark:bg-slate-900 px-1.5 py-1 text-center font-bold text-amber-800 dark:text-amber-300 text-xs focus:ring-2 focus:ring-amber-500"
                        title="Enter Removal Exam or Adjustment Grade (e.g. 3.00)"
                      />
                    </td>

                    {/* Effective Period Grade */}
                    <td className="py-2 px-2 text-center bg-emerald-50/40 dark:bg-emerald-950/30">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-lg text-xs font-extrabold border shadow-sm ${getGradeBadgeStyle(
                          res?.effectiveGrade || 5.0
                        )}`}
                      >
                        {res?.effectiveGrade?.toFixed(2) || '5.00'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Deliverable Column Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Add Deliverable Column to {termName}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Create a new Quiz, Lab, Attendance/Practical, or Exam column.
            </p>

            <form onSubmit={handleAddDeliverable} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Category Type *
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="QUIZ">Quiz / Recitation</option>
                  <option value="LAB">Laboratory / Practical / Project</option>
                  <option value="ATTENDANCE">Attendance / Participation</option>
                  <option value="EXAM">Major Period Exam</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Deliverable Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Quiz 3 - React Hooks"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Code / Abbr
                  </label>
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="Auto (Q3, L3...)"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Max Score (Points) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.5"
                    value={newMaxScore}
                    onChange={(e) => setNewMaxScore(parseFloat(e.target.value) || 20)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-primary-600 px-5 py-2 text-sm font-bold text-white shadow-md hover:bg-primary-700"
                >
                  Add Column
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      <ConfirmModal
        isOpen={!!deleteDelivId}
        title="Remove Deliverable Column"
        message="Are you sure you want to remove this column? All student scores for this deliverable will be deleted."
        confirmLabel="Remove Column"
        isDanger={true}
        onConfirm={handleDeleteDeliverable}
        onCancel={() => setDeleteDelivId(null)}
      />
    </div>
  );
};
