import React, { useState } from 'react';
import { apiRequest } from '../../utils/api';
import {
  CheckCircle2,
  AlertTriangle,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  Sliders,
  Percent,
  Layers,
  Sparkles,
} from 'lucide-react';
import { ConfirmModal } from '../../components/ConfirmModal';

interface SettingsTabProps {
  classId: string;
  classData: any;
  onRefresh: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ classId, classData, onRefresh }) => {
  // General details
  const [subjectCode, setSubjectCode] = useState(classData.subjectCode || '');
  const [subjectTitle, setSubjectTitle] = useState(classData.subjectTitle || '');
  const [edpCode, setEdpCode] = useState(classData.edpCode || '');
  const [section, setSection] = useState(classData.section || '');
  const [semester, setSemester] = useState(classData.semester || '');
  const [schoolYear, setSchoolYear] = useState(classData.schoolYear || '');

  // Term Mode Switching with warning
  const [termMode, setTermMode] = useState<'FOUR_TERMS' | 'TWO_TERMS'>(classData.termMode);
  const [pendingModeSwitch, setPendingModeSwitch] = useState<'FOUR_TERMS' | 'TWO_TERMS' | null>(null);
  const [switchWarningModal, setSwitchWarningModal] = useState<{
    open: boolean;
    message: string;
    affectedCount: number;
  }>({ open: false, message: '', affectedCount: 0 });

  // Academic freedom term weights
  const [termSettings, setTermSettings] = useState<any[]>(
    classData.termSettings || []
  );

  // CILO weights
  const [useCilo, setUseCilo] = useState(classData.useCilo ?? true);
  const [ciloWeight, setCiloWeight] = useState(classData.ciloWeight ?? 70.0);
  const [ciloAssessmentWeight, setCiloAssessmentWeight] = useState(classData.ciloAssessmentWeight ?? 30.0);

  // Transmutation table
  const [transmutationTable, setTransmutationTable] = useState<any[]>(
    classData.transmutationTable || []
  );

  // UI state
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [savingWeights, setSavingWeights] = useState(false);
  const [savingTransmutation, setSavingTransmutation] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // 1. Save general settings & term mode
  const handleSaveGeneral = async (e: React.FormEvent, forceSwitch = false) => {
    e.preventDefault();
    setSavingGeneral(true);
    try {
      const modeToSave = forceSwitch && pendingModeSwitch ? pendingModeSwitch : termMode;
      const res = await apiRequest(`/classes/${classId}`, {
        method: 'PUT',
        body: JSON.stringify({
          subjectCode,
          subjectTitle,
          edpCode,
          section,
          semester,
          schoolYear,
          termMode: modeToSave,
          useCilo,
          ciloWeight: Number(ciloWeight),
          ciloAssessmentWeight: Number(ciloAssessmentWeight),
          confirmModeSwitch: forceSwitch,
        }),
      });

      if (res.warning) {
        setSwitchWarningModal({
          open: true,
          message: res.message,
          affectedCount: res.affectedCount || 0,
        });
        return;
      }

      showToast('✅ General class settings updated successfully');
      setPendingModeSwitch(null);
      setSwitchWarningModal({ open: false, message: '', affectedCount: 0 });
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to update class settings');
    } finally {
      setSavingGeneral(false);
    }
  };

  const handleModeChange = (newMode: 'FOUR_TERMS' | 'TWO_TERMS') => {
    if (newMode === termMode) return;
    setPendingModeSwitch(newMode);
    setTermMode(newMode);
  };

  // 2. Save Academic Freedom term weights
  const handleSaveTermWeights = async () => {
    // Check if each term total = 100
    for (const setting of termSettings) {
      const total =
        Number(setting.quizWeight || 0) +
        Number(setting.labWeight || 0) +
        Number(setting.attendanceWeight || 0) +
        Number(setting.examWeight || 0);

      if (Math.abs(total - 100) > 0.01) {
        alert(
          `Cannot save: Component weights for ${setting.termName} total ${total.toFixed(
            1
          )}%. Each term must total exactly 100%.`
        );
        return;
      }
    }

    setSavingWeights(true);
    try {
      await apiRequest(`/classes/${classId}/term-settings`, {
        method: 'PUT',
        body: JSON.stringify({ termSettings }),
      });
      showToast('✅ Custom percentage distributions saved (Academic Freedom rules applied)');
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to save component weights');
    } finally {
      setSavingWeights(false);
    }
  };

  const handleWeightChange = (termName: string, field: string, value: number) => {
    setTermSettings((prev) =>
      prev.map((s) => (s.termName === termName ? { ...s, [field]: Number(value) } : s))
    );
  };

  // 3. Save Transmutation Table
  const handleSaveTransmutation = async () => {
    setSavingTransmutation(true);
    try {
      await apiRequest(`/classes/${classId}/transmutation`, {
        method: 'PUT',
        body: JSON.stringify({ ranges: transmutationTable }),
      });
      showToast('✅ Transmutation table saved successfully');
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to save transmutation table');
    } finally {
      setSavingTransmutation(false);
    }
  };

  const handleResetTransmutation = async () => {
    if (!window.confirm('Reset to standard Philippine 1.00–5.00 transmutation scale?')) return;
    setSavingTransmutation(true);
    try {
      await apiRequest(`/classes/${classId}/transmutation`, {
        method: 'PUT',
        body: JSON.stringify({ resetToDefault: true }),
      });
      showToast('✅ Reset to standard 1.00–5.00 Philippine transmutation scale');
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to reset table');
    } finally {
      setSavingTransmutation(false);
    }
  };

  const activeTermNames =
    termMode === 'FOUR_TERMS'
      ? ['PRELIM', 'MIDTERM', 'SEMI_FINAL', 'FINAL']
      : ['MIDTERM', 'FINAL'];

  return (
    <div className="space-y-10">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-xl animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="h-5 w-5" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Academic Freedom Percentage Distribution Editor (THE CENTERPIECE) */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-100 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
                <Sliders className="h-4 w-4" />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Instructor Academic Freedom: Deliverable Weights
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              You have complete academic freedom to set any percentage distribution for Quizzes, Labs, Attendance, and Exams.
              <strong className="text-primary-600 dark:text-primary-400 ml-1">
                Each term must total exactly 100%.
              </strong>
            </p>
          </div>
          <button
            onClick={handleSaveTermWeights}
            disabled={savingWeights}
            className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-primary-700 active:scale-[0.99] transition-all disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{savingWeights ? 'Saving Weights...' : 'Save Component Weights'}</span>
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {activeTermNames.map((termName) => {
            const s = termSettings.find((t) => t.termName === termName) || {
              termName,
              quizWeight: 25,
              labWeight: 35,
              attendanceWeight: 10,
              examWeight: 30,
              termWeight: termMode === 'FOUR_TERMS' ? 25 : 50,
            };

            const total =
              Number(s.quizWeight || 0) +
              Number(s.labWeight || 0) +
              Number(s.attendanceWeight || 0) +
              Number(s.examWeight || 0);

            const is100 = Math.abs(total - 100) < 0.01;

            const label =
              termName === 'PRELIM'
                ? 'Prelim Term'
                : termName === 'MIDTERM'
                ? 'Midterm Term'
                : termName === 'SEMI_FINAL'
                ? 'Semi-Final Term'
                : 'Final Term';

            return (
              <div
                key={termName}
                className={`rounded-2xl border-2 p-5 transition-all ${
                  is100
                    ? 'border-emerald-500/60 bg-emerald-50/20 dark:bg-emerald-950/10'
                    : 'border-amber-400 bg-amber-50/20 dark:bg-amber-950/20'
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{label}</h3>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Term contribution to course: <strong>{s.termWeight}%</strong>
                    </span>
                  </div>

                  {/* LIVE TOTAL CHECKER BADGE (CRITICAL REQUIREMENT) */}
                  <div
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      is100
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-700 animate-pulse'
                    }`}
                  >
                    {is100 ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Total: 100% (Valid)</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4" />
                        <span>Total: {total.toFixed(1)}% (Must be 100%)</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Quizzes %
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={s.quizWeight || 0}
                        onChange={(e) => handleWeightChange(termName, 'quizWeight', parseFloat(e.target.value) || 0)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <Percent className="absolute right-2.5 top-2.5 h-4 w-4 text-slate-400" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Labs / Projects %
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={s.labWeight || 0}
                        onChange={(e) => handleWeightChange(termName, 'labWeight', parseFloat(e.target.value) || 0)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <Percent className="absolute right-2.5 top-2.5 h-4 w-4 text-slate-400" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Attendance / Prac %
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={s.attendanceWeight || 0}
                        onChange={(e) => handleWeightChange(termName, 'attendanceWeight', parseFloat(e.target.value) || 0)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <Percent className="absolute right-2.5 top-2.5 h-4 w-4 text-slate-400" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Period Exam %
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={s.examWeight || 0}
                        onChange={(e) => handleWeightChange(termName, 'examWeight', parseFloat(e.target.value) || 0)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <Percent className="absolute right-2.5 top-2.5 h-4 w-4 text-slate-400" />
                    </div>
                  </div>
                </div>

                {/* Term Weight input for Course Final average */}
                <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">
                    Term Final Course Contribution %:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={s.termWeight || (termMode === 'FOUR_TERMS' ? 25 : 50)}
                      onChange={(e) => handleWeightChange(termName, 'termWeight', parseFloat(e.target.value) || 0)}
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-center text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <span className="font-bold text-slate-700 dark:text-slate-300">%</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Dynamic Term Mode Selection & CILO settings */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <form onSubmit={(e) => handleSaveGeneral(e, false)} className="space-y-6">
          <div className="flex items-center justify-between pb-6 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Term Mode &amp; Course Meta Settings
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Adapt the entire UI, CRP sheets, and calculation engine between 4 terms and 2 terms.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingGeneral}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-primary-700 transition-all disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{savingGeneral ? 'Saving...' : 'Save Class Settings'}</span>
            </button>
          </div>

          {/* Dynamic Term Mode Switcher */}
          <div>
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
              Term Mode Architecture
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                onClick={() => handleModeChange('FOUR_TERMS')}
                className={`flex items-start justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                  termMode === 'FOUR_TERMS'
                    ? 'border-primary-600 bg-primary-50/60 dark:bg-primary-950/40 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Layers className="h-4 w-4 text-primary-600" />
                    <span>4 Terms: Prelim | Midterm | Semi-Final | Final</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Standard Philippine 4-period architecture. Each term defaults to 25% of course grade.
                  </p>
                </div>
                {termMode === 'FOUR_TERMS' && <CheckCircle2 className="h-5 w-5 text-primary-600 flex-shrink-0" />}
              </div>

              <div
                onClick={() => handleModeChange('TWO_TERMS')}
                className={`flex items-start justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                  termMode === 'TWO_TERMS'
                    ? 'border-primary-600 bg-primary-50/60 dark:bg-primary-950/40 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Layers className="h-4 w-4 text-primary-600" />
                    <span>2 Terms: Midterm | Final</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Condensed 2-period architecture. Each term defaults to 50% of course grade.
                  </p>
                </div>
                {termMode === 'TWO_TERMS' && <CheckCircle2 className="h-5 w-5 text-primary-600 flex-shrink-0" />}
              </div>
            </div>
          </div>

          {/* CILO OBE Settings */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  OBE / CILO Grade % Adjustment (Default 70/30)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Combine traditional deliverable grade with Course Intended Learning Outcome (CILO) factor.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCilo}
                  onChange={(e) => setUseCilo(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              </label>
            </div>

            {useCilo && (
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Traditional Component %
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={ciloWeight}
                    onChange={(e) => setCiloWeight(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    CILO Assessment Factor %
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={ciloAssessmentWeight}
                    onChange={(e) => setCiloAssessmentWeight(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Subject details grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject Code
              </label>
              <input
                type="text"
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                EDP Code
              </label>
              <input
                type="text"
                value={edpCode}
                onChange={(e) => setEdpCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Section
              </label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
        </form>
      </div>

      {/* 3. Customizable Transmutation Table (Percentage -> 1.00 to 5.00) */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Transmutation Table (Percentage → Grade Equivalent 1.00 – 5.00)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Pre-loaded with standard Philippine transmutation scale. You can freely edit min/max ranges and grade equivalents.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleResetTransmutation}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset to Standard Scale</span>
            </button>
            <button
              onClick={handleSaveTransmutation}
              disabled={savingTransmutation}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-primary-700 transition-colors disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>Save Table</span>
            </button>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                <th className="py-3 px-3">Max Score %</th>
                <th className="py-3 px-3">Min Score %</th>
                <th className="py-3 px-3">Grade Equivalent (1.00 - 5.00)</th>
                <th className="py-3 px-3">Description / Label</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {transmutationTable.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      step="0.01"
                      value={row.maxScore}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setTransmutationTable((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, maxScore: val } : r))
                        );
                      }}
                      className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      step="0.01"
                      value={row.minScore}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setTransmutationTable((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, minScore: val } : r))
                        );
                      }}
                      className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      step="0.01"
                      value={row.gradeEquivalent}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setTransmutationTable((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, gradeEquivalent: val } : r))
                        );
                      }}
                      className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm font-bold text-primary-600 dark:border-slate-700 dark:bg-slate-800 dark:text-primary-400"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) => {
                        const text = e.target.value;
                        setTransmutationTable((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, label: text } : r))
                        );
                      }}
                      className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => {
                        setTransmutationTable((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <button
            type="button"
            onClick={() => {
              setTransmutationTable((prev) => [
                ...prev,
                { minScore: 70.0, maxScore: 75.99, gradeEquivalent: 3.0, label: 'Passing' },
              ]);
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            <span>Add Custom Transmutation Range</span>
          </button>
        </div>
      </div>

      {/* Warning modal when switching term mode */}
      <ConfirmModal
        isOpen={switchWarningModal.open}
        title="Confirm Term Mode Switch"
        message={switchWarningModal.message}
        confirmLabel="Yes, Switch Mode"
        cancelLabel="Cancel"
        isDanger={true}
        onConfirm={() => {
          setSwitchWarningModal({ open: false, message: '', affectedCount: 0 });
          // Force save mode switch
          const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
          handleSaveGeneral(fakeEvent, true);
        }}
        onCancel={() => {
          setSwitchWarningModal({ open: false, message: '', affectedCount: 0 });
          setPendingModeSwitch(null);
          setTermMode(classData.termMode);
        }}
      />
    </div>
  );
};
