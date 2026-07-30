import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiRequest } from '../utils/api';
import { SettingsTab } from './tabs/SettingsTab';
import { StudentsTab } from './tabs/StudentsTab';
import { GradeSheetTab } from './tabs/GradeSheetTab';
import { SummaryTab } from './tabs/SummaryTab';
import {
  ArrowLeft,
  Settings,
  Users,
  Calculator,
  Award,
  BookOpen,
  Layers,
  Sparkles,
} from 'lucide-react';

export const ClassDetail: React.FC = () => {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useNavigate();

  const [classData, setClassData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('SUMMARY');

  const fetchClassDetails = async () => {
    if (!classId) return;
    try {
      setLoading(true);
      const [clsRes, scoresRes] = await Promise.all([
        apiRequest(`/classes/${classId}`),
        apiRequest(`/classes/${classId}/scores`),
      ]);

      setClassData({
        ...clsRes.class,
        scores: scoresRes.scores || [],
        removalGrades: scoresRes.removalGrades || [],
      });
    } catch (err: any) {
      console.error('Failed to load class:', err);
      alert(err.message || 'Error loading class');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClassDetails();
  }, [classId]);

  if (loading || !classData) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent align-[-0.125em]"></div>
          <p className="mt-3 text-sm text-slate-500 font-medium">Loading class grade sheets and settings...</p>
        </div>
      </div>
    );
  }

  const activeTermNames =
    classData.termMode === 'FOUR_TERMS'
      ? ['PRELIM', 'MIDTERM', 'SEMI_FINAL', 'FINAL']
      : ['MIDTERM', 'FINAL'];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white mb-2 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to All Classes</span>
          </button>

          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {classData.subjectTitle}
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                classData.termMode === 'FOUR_TERMS'
                  ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300 border border-sky-300 dark:border-sky-800'
                  : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>
                {classData.termMode === 'FOUR_TERMS' ? '4 Terms Mode' : '2 Terms Mode'}
              </span>
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="text-primary-600 dark:text-primary-400 font-bold">{classData.subjectCode}</span>
            <span>•</span>
            <span>EDP: {classData.edpCode}</span>
            <span>•</span>
            <span>Section: {classData.section}</span>
            <span>•</span>
            <span>{classData.semester} AY {classData.schoolYear}</span>
            <span>•</span>
            <span>Enrolled: {classData._count?.students || classData.students?.length || 0} Students</span>
          </div>
        </div>
      </div>

      {/* Navigation Tab Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {/* Summary Tab */}
        <button
          onClick={() => setActiveTab('SUMMARY')}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === 'SUMMARY'
              ? 'bg-primary-600 text-white shadow-md shadow-primary-500/25'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Award className="h-4 w-4" />
          <span>Class Summary &amp; Reports</span>
        </button>

        {/* Dynamic Term Tabs */}
        {activeTermNames.map((tName: string) => {
          const label =
            tName === 'PRELIM'
              ? 'Prelim CRP Sheet'
              : tName === 'MIDTERM'
              ? 'Midterm CRP Sheet'
              : tName === 'SEMI_FINAL'
              ? 'Semi-Final CRP Sheet'
              : 'Final CRP Sheet';

          return (
            <button
              key={tName}
              onClick={() => setActiveTab(tName)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition-all ${
                activeTab === tName
                  ? 'bg-primary-600 text-white shadow-md shadow-primary-500/25'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Calculator className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}

        {/* Student Roster & Upload */}
        <button
          onClick={() => setActiveTab('STUDENTS')}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === 'STUDENTS'
              ? 'bg-primary-600 text-white shadow-md shadow-primary-500/25'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Students &amp; Excel/PDF Upload</span>
        </button>

        {/* Settings Tab */}
        <button
          onClick={() => setActiveTab('SETTINGS')}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === 'SETTINGS'
              ? 'bg-primary-600 text-white shadow-md shadow-primary-500/25'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Settings className="h-4 w-4" />
          <span>Academic Freedom &amp; Transmutation</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'SUMMARY' && (
          <SummaryTab
            classId={classId!}
            classData={classData}
            onRefresh={fetchClassDetails}
          />
        )}

        {activeTermNames.includes(activeTab) && (
          <GradeSheetTab
            classId={classId!}
            termName={activeTab}
            classData={classData}
            onRefresh={fetchClassDetails}
          />
        )}

        {activeTab === 'STUDENTS' && (
          <StudentsTab
            classId={classId!}
            students={classData.students || []}
            onRefresh={fetchClassDetails}
          />
        )}

        {activeTab === 'SETTINGS' && (
          <SettingsTab
            classId={classId!}
            classData={classData}
            onRefresh={fetchClassDetails}
          />
        )}
      </div>
    </div>
  );
};
