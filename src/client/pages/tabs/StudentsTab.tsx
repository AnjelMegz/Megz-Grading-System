import React, { useState } from 'react';
import { apiRequest } from '../../utils/api';
import {
  Upload,
  UserPlus,
  Trash2,
  Edit2,
  Check,
  X,
  FileSpreadsheet,
  FileText,
  Search,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { ConfirmModal } from '../../components/ConfirmModal';

interface StudentsTabProps {
  classId: string;
  students: any[];
  onRefresh: () => void;
}

export const StudentsTab: React.FC<StudentsTabProps> = ({ classId, students, onRefresh }) => {
  // File upload state
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewList, setPreviewList] = useState<any[] | null>(null);
  const [confirmingImport, setConfirmingImport] = useState(false);

  // Manual student modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStudentId, setNewStudentId] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newFirstName, setNewFirstName] = useState('');
  const [newMI, setNewMI] = useState('');
  const [newSection, setNewSection] = useState('');

  // Editing student state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLastName, setEditLastName] = useState('');
  const [editFirstName, setEditFirstName] = useState('');
  const [editMI, setEditMI] = useState('');
  const [editStudentId, setEditStudentId] = useState('');

  // Delete modal state
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Search filter
  const [search, setSearch] = useState('');

  // 1. Upload & parse file
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setUploading(true);

    const formData = new FormData();
    formData.append('file', f);

    try {
      const res = await apiRequest(`/classes/${classId}/students/upload/preview`, {
        method: 'POST',
        body: formData,
      });
      setPreviewList(res.preview || []);
    } catch (err: any) {
      alert(err.message || 'Failed to parse file');
      setFile(null);
    } finally {
      setUploading(false);
    }
  };

  // 2. Confirm import
  const handleConfirmImport = async () => {
    if (!previewList || previewList.length === 0) return;
    setConfirmingImport(true);
    try {
      await apiRequest(`/classes/${classId}/students/upload/confirm`, {
        method: 'POST',
        body: JSON.stringify({ students: previewList }),
      });
      setPreviewList(null);
      setFile(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to import students');
    } finally {
      setConfirmingImport(false);
    }
  };

  // 3. Add single student
  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/classes/${classId}/students`, {
        method: 'POST',
        body: JSON.stringify({
          studentId: newStudentId,
          lastName: newLastName,
          firstName: newFirstName,
          middleInitial: newMI,
          section: newSection,
        }),
      });
      setShowAddModal(false);
      setNewStudentId('');
      setNewLastName('');
      setNewFirstName('');
      setNewMI('');
      setNewSection('');
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to add student');
    }
  };

  // 4. Update student
  const handleStartEdit = (stu: any) => {
    setEditingId(stu.id);
    setEditLastName(stu.lastName);
    setEditFirstName(stu.firstName);
    setEditMI(stu.middleInitial || '');
    setEditStudentId(stu.studentId);
  };

  const handleSaveEdit = async (id: string) => {
    try {
      await apiRequest(`/classes/${classId}/students/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          lastName: editLastName,
          firstName: editFirstName,
          middleInitial: editMI,
          studentId: editStudentId,
        }),
      });
      setEditingId(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to update student');
    }
  };

  // 5. Delete student
  const handleDeleteStudent = async () => {
    if (!deleteId) return;
    try {
      await apiRequest(`/classes/${classId}/students/${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to delete student');
    }
  };

  const filteredStudents = students.filter((s) => {
    const name = `${s.lastName} ${s.firstName} ${s.studentId}`.toLowerCase();
    return name.includes(search.toLowerCase());
  });

  return (
    <div className="space-y-8">
      {/* Top action row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="h-5 w-5 text-primary-600" />
            <span>Student Roster &amp; Excel/PDF Import</span>
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Upload class list via Excel (.xlsx/.xls) or PDF, or manually manage individual students.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* File input */}
          <label className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer transition-colors shadow-sm">
            <Upload className="h-4 w-4 text-primary-600" />
            <span>{uploading ? 'Parsing...' : 'Upload Excel / PDF'}</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 rounded-2xl bg-primary-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-primary-700 transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            <span>Add Single Student</span>
          </button>
        </div>
      </div>

      {/* PREVIEW TABLE MODAL / SECTION WHEN FILE UPLOADED */}
      {previewList && (
        <div className="rounded-3xl bg-primary-50/60 dark:bg-primary-950/40 border-2 border-primary-500/50 p-6 shadow-lg animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-primary-200 dark:border-primary-800">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-primary-600" />
                <span>File Upload Preview ({previewList.length} Students Found)</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Please verify the extracted student list below before importing into your class roster.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setPreviewList(null);
                  setFile(null);
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmImport}
                disabled={confirmingImport}
                className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-primary-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{confirmingImport ? 'Importing...' : 'Confirm & Import Students'}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 max-h-80 overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 font-bold uppercase text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="p-3">Seq#</th>
                  <th className="p-3">ID No.</th>
                  <th className="p-3">Last Name</th>
                  <th className="p-3">First Name</th>
                  <th className="p-3">M.I.</th>
                  <th className="p-3">Section</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {previewList.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="p-3 font-semibold">{row.seqNumber}</td>
                    <td className="p-3 text-primary-600 dark:text-primary-400 font-bold">{row.studentId}</td>
                    <td className="p-3 font-bold">{row.lastName}</td>
                    <td className="p-3">{row.firstName}</td>
                    <td className="p-3">{row.middleInitial || '-'}</td>
                    <td className="p-3">{row.section || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Search & Roster Table */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            Enrolled Students ({students.length})
          </h3>

          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or ID..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white focus:bg-white"
            />
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">
            No students found in roster. Use the "Upload Excel / PDF" button above or add students manually.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-3">Seq#</th>
                  <th className="py-3 px-3">Student ID</th>
                  <th className="py-3 px-3">Last Name</th>
                  <th className="py-3 px-3">First Name</th>
                  <th className="py-3 px-3">M.I.</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredStudents.map((stu) => {
                  const isEditing = editingId === stu.id;
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-semibold text-slate-500">{stu.seqNumber}</td>
                      <td className="py-3 px-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editStudentId}
                            onChange={(e) => setEditStudentId(e.target.value)}
                            className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        ) : (
                          <span className="font-bold text-primary-600 dark:text-primary-400">
                            {stu.studentId}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editLastName}
                            onChange={(e) => setEditLastName(e.target.value)}
                            className="w-36 rounded-lg border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        ) : (
                          stu.lastName
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editFirstName}
                            onChange={(e) => setEditFirstName(e.target.value)}
                            className="w-36 rounded-lg border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        ) : (
                          stu.firstName
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editMI}
                            onChange={(e) => setEditMI(e.target.value)}
                            className="w-12 rounded-lg border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        ) : (
                          stu.middleInitial || '-'
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {isEditing ? (
                            <>
                              <button
                                onClick={() => handleSaveEdit(stu.id)}
                                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                title="Save changes"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                                title="Cancel edit"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => handleStartEdit(stu)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                                title="Edit student"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => setDeleteId(stu.id)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                                title="Delete student"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add single student modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Add Single Student</h3>
            <form onSubmit={handleAddStudent} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Student ID Number *
                </label>
                <input
                  type="text"
                  required
                  value={newStudentId}
                  onChange={(e) => setNewStudentId(e.target.value)}
                  placeholder="2023-01099"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newLastName}
                    onChange={(e) => setNewLastName(e.target.value)}
                    placeholder="Dela Cruz"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newFirstName}
                    onChange={(e) => setNewFirstName(e.target.value)}
                    placeholder="Juan"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Middle Initial
                  </label>
                  <input
                    type="text"
                    value={newMI}
                    onChange={(e) => setNewMI(e.target.value)}
                    placeholder="M"
                    maxLength={2}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Section
                  </label>
                  <input
                    type="text"
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    placeholder="BSIT 3-A"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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
                  Add Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      <ConfirmModal
        isOpen={!!deleteId}
        title="Remove Student"
        message="Are you sure you want to remove this student from the class roster? Their scores will also be deleted."
        confirmLabel="Remove Student"
        isDanger={true}
        onConfirm={handleDeleteStudent}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
