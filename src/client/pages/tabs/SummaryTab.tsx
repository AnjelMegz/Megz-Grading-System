import React, { useState, useEffect } from 'react';
import { apiRequest } from '../../utils/api';
import {
  getGradeColorClass,
  getGradeBadgeStyle,
} from '../../utils/clientCalculator';
import {
  FileSpreadsheet,
  FileText,
  Award,
  TrendingUp,
  Users,
  CheckCircle2,
  AlertCircle,
  Download,
  Eye,
  X,
} from 'lucide-react';

interface SummaryTabProps {
  classId: string;
  classData: any;
  onRefresh: () => void;
}

export const SummaryTab: React.FC<SummaryTabProps> = ({
  classId,
  classData,
  onRefresh,
}) => {
  const [calcData, setCalcData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedStudentRes, setSelectedStudentRes] = useState<any | null>(null);

  const fetchCalculations = async () => {
    try {
      setLoading(true);
      const data = await apiRequest(`/classes/${classId}/scores/calculations`);
      setCalcData(data);
    } catch (err) {
      console.error('Failed to load calculations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalculations();
  }, [classId, classData]);

  // Handle Excel download
  const handleExportExcel = () => {
    window.location.href = `/api/classes/${classId}/reports/export/excel`;
  };

  // Handle Summary PDF download
  const handleExportPdf = () => {
    window.location.href = `/api/classes/${classId}/reports/export/pdf`;
  };

  // Handle Report Card PDF download
  const handleExportReportCard = (studentId: string) => {
    window.location.href = `/api/classes/${classId}/reports/export/report-card/${studentId}`;
  };

  if (loading || !calcData) {
    return (
      <div className="py-20 text-center">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent align-[-0.125em]"></div>
        <p className="mt-2 text-sm text-slate-500">Computing class summary, averages, and rankings...</p>
      </div>
    );
  }

  const { results, gradeBandStats, summaryStats, termNames } = calcData;

  // Band visual colors
  const bandBgColors = [
    'bg-emerald-500',
    'bg-teal-500',
    'bg-sky-500',
    'bg-amber-500',
    'bg-rose-600',
  ];

  return (
    <div className="space-y-8">
      {/* Top Header & Exports */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Award className="h-5 w-5 text-primary-600" />
            <span>Official Class Summary &amp; Grade Band Statistics</span>
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Student ranking based on Final Course Average (lowest numerical average 1.00 = Rank #1).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-700 transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export Excel (.xlsx)</span>
          </button>

          <button
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-2xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-sky-700 transition-colors"
          >
            <FileText className="h-4 w-4" />
            <span>Export PDF Summary</span>
          </button>
        </div>
      </div>

      {/* STATISTICS DASHBOARD (Grade bands & Pass rate) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Pass rate card */}
        <div className="col-span-1 rounded-3xl bg-gradient-to-br from-primary-600 to-indigo-700 text-white p-6 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between opacity-80 text-xs font-semibold uppercase tracking-wider">
              <span>Overall Pass Rate</span>
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="mt-2 text-4xl font-extrabold tracking-tight">
              {summaryStats.passRate}%
            </div>
            <p className="mt-1 text-xs opacity-80">
              {summaryStats.passedCount} Passed • {summaryStats.failedCount} Failed
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-bold">
            <span>Total Enrolled:</span>
            <span>{summaryStats.totalStudents} Students</span>
          </div>
        </div>

        {/* Grade Bands distribution cards */}
        <div className="col-span-1 md:col-span-3 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm">
          <h3 className="text-sm font-extrabold uppercase text-slate-500 dark:text-slate-400 mb-4">
            Grade Band Distribution (Philippine Transmutation Scale)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {gradeBandStats.map((band: any, idx: number) => {
              const percent =
                summaryStats.totalStudents > 0
                  ? Math.round((band.count / summaryStats.totalStudents) * 100)
                  : 0;

              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col justify-between bg-slate-50/50 dark:bg-slate-800/40"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        {band.label.split(' ')[0]}
                      </span>
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {band.count}
                      </span>
                    </div>
                    {/* Bar */}
                    <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${bandBgColors[idx]}`}
                        style={{ width: `${percent}%` }}
                      ></div>
                    </div>
                  </div>
                  <span className="mt-2 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {band.label.replace(/^[\d\.\s–]+/, '')} ({percent}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SUMMARY TABLE */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm overflow-hidden">
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-6">
          Official Class Ranking Table
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-extrabold uppercase text-slate-500 dark:text-slate-400">
                <th className="py-3 px-3">Rank</th>
                <th className="py-3 px-3">Student ID</th>
                <th className="py-3 px-3">Student Name</th>
                {termNames.map((t: string) => (
                  <th key={t} className="py-3 px-3 text-center">
                    {t === 'PRELIM' ? 'Prelim' : t === 'MIDTERM' ? 'Midterm' : t === 'SEMI_FINAL' ? 'Semi-Final' : 'Final'}
                  </th>
                ))}
                <th className="py-3 px-3 text-center">Final Avg</th>
                <th className="py-3 px-3 text-center">Remarks</th>
                <th className="py-3 px-3 text-right">Report Card</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              {results.map((res: any) => {
                const stu = classData.students.find((s: any) => s.id === res.studentId);
                if (!stu) return null;

                const isTop3 = res.rank <= 3;

                return (
                  <tr key={res.studentId} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-bold text-xs ${
                          isTop3
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {res.rank}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-bold text-primary-600 dark:text-primary-400">
                      {stu.studentId}
                    </td>
                    <td className="py-3 px-3 font-extrabold text-slate-900 dark:text-white">
                      {stu.lastName}, {stu.firstName} {stu.middleInitial || ''}
                    </td>

                    {/* Active terms */}
                    {termNames.map((tName: string) => {
                      const tg = res.termResults[tName];
                      const val = tg ? tg.effectiveGrade.toFixed(2) : '-';
                      return (
                        <td key={tName} className="py-3 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-xs font-bold border ${
                              tg ? getGradeBadgeStyle(tg.effectiveGrade) : ''
                            }`}
                          >
                            {val}
                          </span>
                        </td>
                      );
                    })}

                    {/* Final Avg */}
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-block px-3 py-1 rounded-lg text-xs font-extrabold border shadow-sm ${getGradeBadgeStyle(
                          res.finalAverageGrade
                        )}`}
                      >
                        {res.finalAverageGrade.toFixed(2)}
                      </span>
                    </td>

                    {/* Remarks */}
                    <td className="py-3 px-3 text-center">
                      {res.finalAverageGrade <= 3.0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-extrabold text-xs">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>PASSED</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-extrabold text-xs">
                          <AlertCircle className="h-3.5 w-3.5" />
                          <span>FAILED</span>
                        </span>
                      )}
                    </td>

                    {/* Action */}
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setSelectedStudentRes({ stu, res })}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          title="Preview report card"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </button>
                        <button
                          onClick={() => handleExportReportCard(stu.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-primary-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-primary-700 shadow-sm"
                          title="Download Report Card PDF"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student Report Card Preview Modal */}
      {selectedStudentRes && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 p-8 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between pb-6 border-b border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-primary-600">
                  Official Student Report Card
                </span>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {selectedStudentRes.stu.lastName}, {selectedStudentRes.stu.firstName}{' '}
                  {selectedStudentRes.stu.middleInitial || ''}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  ID: {selectedStudentRes.stu.studentId} • {classData.subjectCode} - {classData.subjectTitle}
                </p>
              </div>

              <button
                onClick={() => setSelectedStudentRes(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 text-center">
              <div>
                <span className="text-xs text-slate-500">Class Rank</span>
                <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                  #{selectedStudentRes.res.rank} of {classData.students.length}
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-500">Final Average</span>
                <div className="text-lg font-extrabold text-primary-600 dark:text-primary-400 mt-1">
                  {selectedStudentRes.res.finalAverageGrade.toFixed(2)}
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-500">Status</span>
                <div className="mt-1 font-bold">
                  {selectedStudentRes.res.finalAverageGrade <= 3.0 ? (
                    <span className="text-emerald-600 dark:text-emerald-400">PASSED</span>
                  ) : (
                    <span className="text-rose-600 dark:text-rose-400">FAILED</span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6">
              <h4 className="text-xs font-extrabold uppercase text-slate-500 mb-3">
                Term-by-Term Component Breakdown
              </h4>

              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 font-bold uppercase text-slate-600 dark:text-slate-400">
                    <th className="p-2.5">Term</th>
                    <th className="p-2.5 text-center">Quiz %</th>
                    <th className="p-2.5 text-center">Lab %</th>
                    <th className="p-2.5 text-center">Att %</th>
                    <th className="p-2.5 text-center">Exam %</th>
                    <th className="p-2.5 text-center">Period Grade</th>
                    <th className="p-2.5 text-center">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {termNames.map((tName: string) => {
                    const tg = selectedStudentRes.res.termResults[tName];
                    if (!tg) return null;
                    const label =
                      tName === 'PRELIM'
                        ? 'Prelim'
                        : tName === 'MIDTERM'
                        ? 'Midterm'
                        : tName === 'SEMI_FINAL'
                        ? 'Semi-Final'
                        : 'Final';

                    return (
                      <tr key={tName}>
                        <td className="p-2.5 font-bold">{label}</td>
                        <td className="p-2.5 text-center">{tg.quizPercent.toFixed(1)}%</td>
                        <td className="p-2.5 text-center">{tg.labPercent.toFixed(1)}%</td>
                        <td className="p-2.5 text-center">{tg.attendancePercent.toFixed(1)}%</td>
                        <td className="p-2.5 text-center">{tg.examPercent.toFixed(1)}%</td>
                        <td className="p-2.5 text-center font-bold text-primary-600">
                          {tg.effectiveGrade.toFixed(2)}
                        </td>
                        <td className="p-2.5 text-center">
                          {tg.effectiveGrade <= 3.0 ? (
                            <span className="text-emerald-600 font-bold">Passed</span>
                          ) : (
                            <span className="text-rose-600 font-bold">Failed</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-8 flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setSelectedStudentRes(null)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400"
              >
                Close
              </button>
              <button
                onClick={() => {
                  handleExportReportCard(selectedStudentRes.stu.id);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-primary-700"
              >
                <Download className="h-4 w-4" />
                <span>Download Report Card PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
