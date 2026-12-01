'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useClockItSync } from '@/hooks/useClockItSync';
import { calculateAttendance } from '@/lib/attendance';
import {
	Clock,
	Cloud,
	LogOut,
	Plus,
	Check,
	X,
	Trash2,
	GraduationCap,
	ChevronDown,
	ChevronUp,
} from 'lucide-react';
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
	const [showAddForm, setShowAddForm] = useState(false);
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
		setShowAddForm(false);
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
					(s) =>
						s.name.trim().replace(/\s+/g, ' ').toLowerCase() === cleanName.toLowerCase()
				);
		}

		if (!target?.id) return;

		for (let i = 0; i < count; i += 1) {
			await logLecture(target.id, isPresent);
		}
	}

	const overallSummary = useMemo(() => {
		let attSum = 0;
		let totSum = 0;
		let totalSafeSkips = 0;
		let atRiskCount = 0;

		for (const sub of subjects) {
			attSum += sub.attended;
			totSum += sub.total;
			const st = calculateAttendance(sub.attended, sub.total, targetPct);
			if (st.isSafe) {
				totalSafeSkips += st.safeToSkip;
			} else if (sub.total > 0) {
				atRiskCount += 1;
			}
		}

		const pct = totSum > 0 ? Number(((attSum / totSum) * 100).toFixed(1)) : 100;
		return { attSum, totSum, pct, totalSafeSkips, atRiskCount };
	}, [subjects, targetPct]);

	return (
		<main className="relative min-h-screen bg-[#080b12] text-slate-100 pb-24 selection:bg-indigo-500/30 selection:text-indigo-200">
			<div
				aria-hidden="true"
				className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.14),transparent_70%)]"
			/>

			<header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#080b12]/80 backdrop-blur-xl">
				<div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
					<div className="flex items-center gap-3 min-w-0">
						<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 font-bold text-white shadow-[0_8px_24px_rgba(99,102,241,0.35)]">
							<Clock className="h-4 w-4" />
						</div>
						<div className="min-w-0">
							<h1 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
								Clock It
							</h1>
							<p className="text-[11px] text-slate-400 truncate">
								Daily Attendance &amp; Safe-Skip
							</p>
						</div>
					</div>

					<div className="flex items-center gap-2 shrink-0">
						<Link
							href="/teacher"
							className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 hover:text-white"
							title="Open Teacher Portal"
						>
							<GraduationCap className="h-3.5 w-3.5 text-indigo-400" />
							<span>Teacher</span>
						</Link>

						{user ? (
							<button
								type="button"
								onClick={signOut}
								className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
							>
								<Cloud className="h-3.5 w-3.5 text-emerald-400" />
								<span>{syncing ? 'Syncing...' : 'Synced'}</span>
								<LogOut className="ml-0.5 h-3.5 w-3.5 text-emerald-300/80" />
							</button>
						) : (
							<button
								type="button"
								onClick={signInWithGoogle}
								className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_6px_20px_rgba(99,102,241,0.35)] transition hover:brightness-110 active:scale-[0.98]"
							>
								<Cloud className="h-3.5 w-3.5" />
								<span>Sync</span>
							</button>
						)}
					</div>
				</div>
			</header>

			<div className="relative z-10 mx-auto max-w-2xl space-y-5 px-4 pt-6 sm:px-6">
				{/* App Snapshot Strip */}
				<section className="rounded-3xl border border-white/[0.08] bg-gradient-to-b from-[#121829] to-[#0d121f] p-4 sm:p-5 shadow-xl space-y-4 tabular-nums">
					<div className="flex items-center justify-between gap-3">
						<div>
							<p className="text-[11px] font-medium text-slate-400">Overall Attendance</p>
							<div className="mt-1 flex items-baseline gap-2.5">
								<span
									className={`text-2xl sm:text-3xl font-bold tracking-tight ${
										overallSummary.pct >= targetPct
											? 'text-emerald-300'
											: 'text-rose-300'
									}`}
								>
									{overallSummary.pct}%
								</span>
								<span className="text-xs text-slate-400">
									({overallSummary.attSum}/{overallSummary.totSum} lectures)
								</span>
							</div>
						</div>

						<div className="text-right">
							<p className="text-[11px] font-medium text-slate-400">Cutoff Target</p>
							<div className="mt-1 inline-flex items-center rounded-2xl border border-white/[0.07] bg-[#090d16]/90 p-1">
								{[85, 80, 75].map((pct) => (
									<button
										key={pct}
										type="button"
										onClick={() => setTargetPct(pct)}
										className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
											targetPct === pct
												? 'bg-indigo-500 text-white'
												: 'text-slate-400 hover:text-white'
										}`}
									>
										{pct}%
									</button>
								))}
							</div>
						</div>
					</div>

					<div className="grid grid-cols-2 gap-2.5 border-t border-white/[0.06] pt-3.5 text-xs">
						<div className="rounded-2xl border border-white/[0.06] bg-[#090d16]/75 px-3.5 py-2.5">
							<span className="text-slate-400">Safe Skips Pool</span>
							<p className="mt-0.5 text-base font-bold text-indigo-300">
								{overallSummary.totalSafeSkips}
							</p>
						</div>
						<div className="rounded-2xl border border-white/[0.06] bg-[#090d16]/75 px-3.5 py-2.5">
							<span className="text-slate-400">Below {targetPct}%</span>
							<p
								className={`mt-0.5 text-base font-bold ${
									overallSummary.atRiskCount > 0
										? 'text-rose-300'
										: 'text-emerald-300'
								}`}
							>
								{overallSummary.atRiskCount}{' '}
								{overallSummary.atRiskCount === 1 ? 'subject' : 'subjects'}
							</p>
						</div>
					</div>
				</section>

				{/* Primary Daily Workflow: Today's Classes */}
				<TimetableScanner onMarkAttendance={handleTimetableMark} />

				{/* Subjects Section with Collapsible Add Form */}
				<section className="space-y-3">
					<div className="flex items-center justify-between gap-2 px-1">
						<h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
							Tracked Subjects ({subjects.length})
						</h2>
						<button
							type="button"
							onClick={() => setShowAddForm((v) => !v)}
							className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/20"
						>
							<Plus className="h-3.5 w-3.5" />
							<span>Add Subject</span>
							{showAddForm ? (
								<ChevronUp className="h-3.5 w-3.5" />
							) : (
								<ChevronDown className="h-3.5 w-3.5" />
							)}
						</button>
					</div>

					{showAddForm && (
						<form
							onSubmit={handleAdd}
							className="grid grid-cols-1 gap-2.5 rounded-3xl border border-indigo-400/25 bg-[#0e1320]/95 p-4 shadow-xl sm:grid-cols-12 tabular-nums"
						>
							<input
								type="text"
								placeholder="Subject name (e.g. Discrete Math)"
								value={name}
								onChange={(e) => setName(e.target.value)}
								autoFocus
								className="rounded-2xl border border-white/10 bg-[#090d16]/90 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 transition focus:border-indigo-400/60 focus:outline-none sm:col-span-6"
							/>
							<div className="grid grid-cols-12 gap-2 sm:col-span-6">
								<input
									type="number"
									min="0"
									placeholder="Attended"
									value={attended}
									onChange={(e) => setAttended(e.target.value)}
									className="col-span-5 rounded-2xl border border-white/10 bg-[#090d16]/90 px-3 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 transition focus:border-indigo-400/60 focus:outline-none"
								/>
								<input
									type="number"
									min="0"
									placeholder="Total"
									value={total}
									onChange={(e) => setTotal(e.target.value)}
									className="col-span-5 rounded-2xl border border-white/10 bg-[#090d16]/90 px-3 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 transition focus:border-indigo-400/60 focus:outline-none"
								/>
								<button
									type="submit"
									className="col-span-2 flex items-center justify-center rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-500 py-2.5 text-white shadow-[0_6px_20px_rgba(99,102,241,0.35)] transition hover:brightness-110 active:scale-[0.98]"
									title="Save Subject"
								>
									<Plus className="h-4 w-4" />
								</button>
							</div>
						</form>
					)}

					{loading ? (
						<div className="rounded-3xl border border-white/[0.08] bg-[#0e1320]/80 p-8 text-center text-xs sm:text-sm text-slate-400">
							<div className="mx-auto mb-2.5 h-5 w-5 animate-spin rounded-full border-2 border-indigo-400/30 border-t-indigo-400" />
							Loading Clock It...
						</div>
					) : subjects.length === 0 ? (
						<div className="rounded-3xl border border-dashed border-white/10 bg-[#0e1320]/50 p-6 text-center space-y-2.5">
							<p className="text-xs sm:text-sm text-slate-300">
								No subjects tracked yet
							</p>
							<p className="text-xs text-slate-500">
								Log a class above or add a subject manually to see safe skips.
							</p>
							<button
								type="button"
								onClick={() => setShowAddForm(true)}
								className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 text-xs font-semibold text-white shadow-[0_6px_20px_rgba(99,102,241,0.35)] transition hover:brightness-110"
							>
								<Plus className="h-3.5 w-3.5" />
								<span>Add Your First Subject</span>
							</button>
						</div>
					) : (
						<div className="space-y-3 tabular-nums">
							{subjects.map((sub) => {
								const stats = calculateAttendance(sub.attended, sub.total, targetPct);
								const badgeStyles = {
									emerald:
										'border-emerald-400/30 bg-emerald-500/15 text-emerald-300',
									amber: 'border-amber-400/30 bg-amber-500/15 text-amber-300',
									rose: 'border-rose-400/30 bg-rose-500/15 text-rose-300',
								}[stats.statusColor];

								const barStyles = {
									emerald: 'bg-gradient-to-r from-emerald-500 to-teal-300',
									amber: 'bg-gradient-to-r from-amber-500 to-yellow-300',
									rose: 'bg-gradient-to-r from-rose-500 to-amber-400',
								}[stats.statusColor];

								const statusLabel = stats.isSafe
									? stats.safeToSkip > 0
										? `Safe to skip ${stats.safeToSkip}`
										: 'On the border - do not skip'
									: `Attend next ${stats.neededToRecover}`;

								const barWidth = Math.max(0, Math.min(100, stats.percentage));

								return (
									<div
										key={sub.id}
										className="rounded-3xl border border-white/[0.08] bg-[#0e1320]/90 p-4 sm:p-5 shadow-lg transition hover:border-white/15"
									>
										<div className="flex items-start justify-between gap-3">
											<div className="min-w-0">
												<h3 className="text-sm sm:text-base font-semibold text-white truncate">
													{sub.name}
												</h3>
												<p className="mt-0.5 text-xs text-slate-400">
													{sub.attended} / {sub.total} lectures attended
												</p>
											</div>
											<div className="flex items-center gap-2 shrink-0">
												<span className="text-lg sm:text-xl font-bold tracking-tight text-white">
													{stats.percentage}%
												</span>
												<button
													type="button"
													onClick={() => deleteSubject(sub.id)}
													className="rounded-xl border border-transparent p-1.5 text-slate-500 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-300"
													title="Delete subject"
												>
													<Trash2 className="h-4 w-4" />
												</button>
											</div>
										</div>

										<div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
											<div
												className={`h-full rounded-full transition-all duration-300 ${barStyles}`}
												style={{ width: `${barWidth}%` }}
											/>
										</div>

										<div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
											<span
												className={`rounded-full border px-3 py-1 text-xs font-semibold ${badgeStyles}`}
											>
												{statusLabel}
											</span>

											<div className="flex items-center gap-2">
												<button
													type="button"
													onClick={() => logLecture(sub.id, true)}
													className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 active:scale-[0.97]"
												>
													<Check className="h-3.5 w-3.5" />
													Present
												</button>
												<button
													type="button"
													onClick={() => logLecture(sub.id, false)}
													className="inline-flex items-center gap-1 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 active:scale-[0.97]"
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
				</section>

				<footer className="pt-4 text-center text-xs text-slate-500">
					Clock It - Independent student-built attendance tracker. Always verify against
					official university records.
				</footer>
			</div>
		</main>
	);
}
