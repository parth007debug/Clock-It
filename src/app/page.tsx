'use client';

import { useState } from 'react';
import { useClockItSync } from '@/hooks/useClockItSync';
import { calculateAttendance } from '@/lib/attendance';
import { Clock, Cloud, LogOut, Plus, Check, X, Trash2 } from 'lucide-react';
import TimetableScanner from '@/components/TimetableScanner';

export default function ClockItDashboard() {
  const {
    user,
    subjects,
    loading,
    syncing,
    addSubject,
    logLecture,
    deleteSubject,
    signInWithGoogle,
    signOut,
  } = useClockItSync();

  const [targetPct, setTargetPct] = useState(85);
  const [name, setName] = useState('');
  const [attended, setAttended] = useState('');
  const [total, setTotal] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const att = Math.max(0, Number(attended) || 0);
    const tot = Math.max(att, Number(total) || 0);
    if (!name.trim()) return;

    await addSubject({
      name: name.trim(),
      attended: att,
      total: tot,
      target_percentage: targetPct,
    });
    setName('');
    setAttended('');
    setTotal('');
  };

  async function handleTimetableMark(
    subjectName: string,
    status: 'present' | 'absent',
    hours: number
  ) {
    const cleanName = subjectName.trim().replace(/\s+/g, ' ');
    if (!cleanName) return;

    const count = Math.max(1, Number.isFinite(hours) && hours > 0 ? Math.round(hours) : 1);
    const isPresent = status === 'present';

    let target = subjects.find(
      (s) => s.name.trim().replace(/\s+/g, ' ').toLowerCase() === cleanName.toLowerCase()
    );

    if (!target) {
      const created = await addSubject({
        name: cleanName,
        attended: 0,
        total: 0,
        target_percentage: targetPct,
      });
      target =
        created ??
        subjects.find(
          (s) => s.name.trim().replace(/\s+/g, ' ').toLowerCase() === cleanName.toLowerCase()
        );
    }

    if (!target?.id) return;

    for (let i = 0; i < count; i += 1) {
      await logLecture(target.id, isPresent);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 font-bold text-white shadow-lg shadow-indigo-600/30">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Clock It</h1>
              <p className="text-xs text-slate-400">Attendance & Safe-Skip Tracker</p>
            </div>
          </div>

          {user ? (
            <button
              onClick={signOut}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <Cloud className="h-3.5 w-3.5 text-emerald-400" />
              <span>{syncing ? 'Syncing...' : 'Synced'}</span>
              <LogOut className="ml-1 h-3.5 w-3.5 text-slate-400" />
            </button>
          ) : (
            <button
              onClick={signInWithGoogle}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <Cloud className="h-3.5 w-3.5" />
              <span>Sync with Google</span>
            </button>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-xl space-y-6 px-4 pt-6">
        <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5">
          <span className="text-sm font-medium text-slate-300">Minimum Requirement</span>
          <div className="flex gap-1.5">
            {[85, 80, 75].map((pct) => (
              <button
                key={pct}
                onClick={() => setTargetPct(pct)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  targetPct === pct
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleAdd}
          className="grid grid-cols-12 gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5"
        >
          <input
            type="text"
            placeholder="Subject (e.g. Discrete Math)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="col-span-12 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none sm:col-span-6"
          />
          <input
            type="number"
            min="0"
            placeholder="Attended"
            value={attended}
            onChange={(e) => setAttended(e.target.value)}
            className="col-span-5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none sm:col-span-2"
          />
          <input
            type="number"
            min="0"
            placeholder="Total"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            className="col-span-5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none sm:col-span-2"
          />
          <button
            type="submit"
            className="col-span-2 flex items-center justify-center rounded-xl bg-indigo-600 py-2 text-white hover:bg-indigo-500"
            title="Add Subject"
          >
            <Plus className="h-5 w-5" />
          </button>
        </form>

        {loading ? (
          <p className="text-center text-sm text-slate-400">Loading Clock It...</p>
        ) : subjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center">
            <p className="text-sm text-slate-400">
              No subjects clocked yet. Add your first subject above to calculate safe skips.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {subjects.map((sub) => {
              const stats = calculateAttendance(sub.attended, sub.total, targetPct);
              const badgeStyles = {
                emerald: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
                amber: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
                rose: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
              }[stats.statusColor];

              const statusLabel = stats.isSafe
                ? stats.safeToSkip > 0
                  ? `Safe to skip ${stats.safeToSkip}`
                  : 'On the border - do not skip'
                : `Attend next ${stats.neededToRecover}`;

              return (
                <div
                  key={sub.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-white">{sub.name}</h3>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {sub.attended} / {sub.total} lectures attended
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-white">{stats.percentage}%</span>
                      <button
                        onClick={() => deleteSubject(sub.id)}
                        className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                        title="Delete subject"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${badgeStyles}`}
                    >
                      {statusLabel}
                    </span>

                    <div className="flex gap-2">
                      <button
                        onClick={() => logLecture(sub.id, true)}
                        className="flex items-center gap-1 rounded-xl bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-600/30"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Present
                      </button>
                      <button
                        onClick={() => logLecture(sub.id, false)}
                        className="flex items-center gap-1 rounded-xl bg-rose-600/20 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-600/30"
                      >
                        <X className="h-3.5 w-3.5" />
                        Absent
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <TimetableScanner onMarkAttendance={handleTimetableMark} />

        <footer className="pt-4 text-center text-xs text-slate-500">
          Clock It - Independent student-built attendance tracker. Always verify against official university records.
        </footer>
      </div>
    </main>
  );
}
