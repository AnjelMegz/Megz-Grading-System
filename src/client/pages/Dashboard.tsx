import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../utils/api';
import { Plus, BookOpen, Users, Calendar, Layers, Trash2, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';

export interface ClassItem {
  id: string;
  subjectCode: string;
  subjectTitle: string;
  edpCode: string;
  section: string;
  semester: string;
  schoolYear: string;
  termMode: 'FOUR_TERMS' | 'TWO_TERMS';
  useCilo: boolean;
  _count?: {
    students: number;
    deliverables: number;
  };
}

export const Dashboard: React.FC = () => {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create form state
  const [subjectCode, setSubjectCode] = useState('IT-302');
  const [subjectTitle, setSubjectTitle] = useState('Database Management Systems');
  const [edpCode, setEdpCode] = useState('EDP-20511');
  const [section, setSection] = useState('BSIT 3-B');
  const [semester, setSemester] = useState('1st Semester');
  const [schoolYear, setSchoolYear] = useState('2025-2026');
  const [termMode, setTermMode] = useState<'FOUR_TERMS' | 'TWO_TERMS'>('FOUR_TERMS');
  const [useCilo, setUseCilo] = useState(true);
  const [creating, setCreating] = useState(false);

  // Delete modal state
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const navigate = useNavigate();

  const fetchClasses = async () => {
    try {
      setLoading(true);
      const data = await apiRequest('/classes');
      setClasses(data.classes || []);
    } catch (err) {
      console.error('Failed to fetch classes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClasses();
  }, []);

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const data = await apiRequest('/classes', {
        method: 'POST',
        body: JSON.stringify({
          subjectCode,
          subjectTitle,
          edpCode,
          section,
          semester,
          schoolYear,
          termMode,
          useCilo,
        }),
      });
      setShowCreateModal(false);
      navigate(`/class/${data.class.id}`);
    } catch (err: any) {
      alert(err.message || 'Failed to create class');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteClass = async () => {
    if (!deleteId) return;
    try {
      await apiRequest(`/classes/${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      fetchClasses();
    } catch (err: any) {
      alert(err.message || 'Failed to delete class');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            My Classes &amp; Grade Sheets
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Select a class to manage students, customizable grading weights, and real-time CRP sheets.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-primary-500/25 hover:bg-primary-700 active:scale-[0.99] transition-all"
        >
          <Plus className="h-5 w-5" />
          <span>Create New Class</span>
        </button>
      </div>

      {/* Class Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : classes.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-800 p-12 text-center">
          <BookOpen className="mx-auto h-12 w-12 text-slate-400" />
          <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">No Classes Yet</h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create your first class or use the Demo Teacher account to see pre-seeded examples.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700"
          >
            <Plus className="h-4 w-4" />
            <span>Create First Class</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {classes.map((cls) => (
            <div
              key={cls.id}
              onClick={() => navigate(`/class/${cls.id}`)}
              className="group relative flex flex-col justify-between rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm hover:shadow-xl hover:border-primary-500/50 dark:hover:border-primary-500/50 transition-all cursor-pointer"
            >
              <div>
                {/* Top Badge row */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                      cls.termMode === 'FOUR_TERMS'
                        ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300 border border-sky-300 dark:border-sky-800'
                        : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800'
                    }`}
                  >
                    <Layers className="h-3 w-3" />
                    <span>
                      {cls.termMode === 'FOUR_TERMS' ? '4 Terms (Prelim-Final)' : '2 Terms (Midterm & Final)'}
                    </span>
                  </span>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteId(cls.id);
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors"
                    title="Delete class"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Subject & EDP */}
                <div className="flex items-center gap-2 text-xs font-semibold text-primary-600 dark:text-primary-400">
                  <span>{cls.subjectCode}</span>
                  <span>•</span>
                  <span>{cls.edpCode}</span>
                </div>
                <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors line-clamp-1">
                  {cls.subjectTitle}
                </h3>

                {/* Meta list */}
                <div className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-slate-400" />
                    <span>
                      <strong className="text-slate-900 dark:text-slate-200">{cls._count?.students || 0}</strong>{' '}
                      Enrolled Students
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    <span>
                      {cls.section} • {cls.semester} {cls.schoolYear}
                    </span>
                  </div>
                </div>
              </div>

              {/* Footer row */}
              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-primary-600 dark:text-primary-400">
                <span>Open Grade Sheet</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Create New Class</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Configure subject details and choose dynamic term mode (4 terms or 2 terms).
            </p>

            <form onSubmit={handleCreateClass} className="mt-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Subject Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={subjectCode}
                    onChange={(e) => setSubjectCode(e.target.value)}
                    placeholder="IT-301"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    EDP / Class Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={edpCode}
                    onChange={(e) => setEdpCode(e.target.value)}
                    placeholder="EDP-20419"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subject Title *
                </label>
                <input
                  type="text"
                  required
                  value={subjectTitle}
                  onChange={(e) => setSubjectTitle(e.target.value)}
                  placeholder="Web Systems and Technologies"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Section *
                  </label>
                  <input
                    type="text"
                    required
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    placeholder="BSIT 3-A"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Semester
                  </label>
                  <input
                    type="text"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="1st Semester"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    School Year
                  </label>
                  <input
                    type="text"
                    value={schoolYear}
                    onChange={(e) => setSchoolYear(e.target.value)}
                    placeholder="2025-2026"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {/* Term Mode Selection (Dynamic) */}
              <div className="pt-2">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                  1. Term Mode Selection (Dynamic Architecture) *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTermMode('FOUR_TERMS')}
                    className={`flex flex-col items-start p-3.5 rounded-2xl border-2 text-left transition-all ${
                      termMode === 'FOUR_TERMS'
                        ? 'border-primary-600 bg-primary-50/50 dark:bg-primary-950/40 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full font-bold text-sm">
                      <span>4 Terms (Standard)</span>
                      {termMode === 'FOUR_TERMS' && <CheckCircle2 className="h-4 w-4 text-primary-600" />}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Prelim | Midterm | Semi-Final | Final
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTermMode('TWO_TERMS')}
                    className={`flex flex-col items-start p-3.5 rounded-2xl border-2 text-left transition-all ${
                      termMode === 'TWO_TERMS'
                        ? 'border-primary-600 bg-primary-50/50 dark:bg-primary-950/40 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full font-bold text-sm">
                      <span>2 Terms (Condensed)</span>
                      {termMode === 'TWO_TERMS' && <CheckCircle2 className="h-4 w-4 text-primary-600" />}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Midterm | Final
                    </span>
                  </button>
                </div>
              </div>

              {/* CILO Toggle */}
              <div className="flex items-center justify-between pt-2">
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Enable CILO / OBE Assessment Grade % (70/30)
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Shows both Traditional grade and CILO-adjusted grade
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={useCilo}
                  onChange={(e) => setUseCilo(e.target.checked)}
                  className="h-5 w-5 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-primary-700 disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirm modal */}
      <ConfirmModal
        isOpen={!!deleteId}
        title="Delete Class"
        message="Are you sure you want to delete this class? This will permanently delete all students, deliverables, scores, and custom settings."
        confirmLabel="Delete Class"
        isDanger={true}
        onConfirm={handleDeleteClass}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
