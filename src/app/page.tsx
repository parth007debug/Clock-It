'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useClockItSync } from '@/hooks/useClockItSync';
import { calculateAttendance } from '@/lib/attendance';
import { Cloud, LogOut, Plus, Trash2 } from 'lucide-react';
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
		<main className="min-h-screen bg-[#080a0f] text-zinc-100 pb-20">
			<header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-[#080a0f]/90 backdrop-blur-md">
				<div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
					<div className="flex items-baseline gap-2.5 min-w-0">
						<span className="text-base font-semibold tracking-tight text-white">
							Clock It
						</span>
						<span className="hidden sm:inline text-xs text-zinc-500">
							FY B.Tech AI&amp;DS
						</span>
					</div>

					<div className="flex items-center gap-2 shrink-0">
						<Link
							href="/teacher"
							className="rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white"
						>
							Teacher
						</Link>

						{user ? (
							<button
								type="button"
								onClick={signOut}
								className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
							>
								<Cloud className="h-3.5 w-3.5 text-emerald-400" />
								<span>{syncing ? 'Syncing' : 'Synced'}</span>
								<LogOut className="h-3 w-3 text-zinc-500" />
							</button>
						) : (
							<button
								type="button"
								onClick={signInWithGoogle}
								className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-950 transition hover:bg-white"
							>
								<Cloud className="h-3.5 w-3.5" />
								<span>Sign in</span>
							</button>
						)}
					</div>
				</div>
			</header>

			<div className="mx-auto max-w-2xl space-y-6 px-4 pt-6">
				{/* Summary Strip */}
				<section className="grid grid-cols-3 divide-x divide-zinc-800/80 rounded-xl border border-zinc-800/90 bg-[#0d1017] tabular-nums">
					<div className="p-3.5 sm:p-4">
						<div className="text-[11px] text-zinc-500">Overall</div>
						<div
							className={`mt-1 text-xl sm:text-2xl font-semibold tracking-tight ${
								overallSummary.pct >= targetPct ? 'text-white' : 'text-rose-400'
							}`}
						>
							{overallSummary.pct}%
						</div>
						<div className="mt-0.5 font-mono text-[11px] text-zinc-500">
							{overallSummary.attSum}/{overallSummary.totSum}
						</div>
					</div>

					<div className="p-3.5 sm:p-4">
						<div className="text-[11px] text-zinc-500">Safe skips</div>
						<div className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight text-white">
							{overallSummary.totalSafeSkips}
						</div>
						<div className="mt-0.5 text-[11px] text-zinc-500">
							{overallSummary.atRiskCount > 0
								? `${overallSummary.atRiskCount} below target`
								: 'All on track'}
						</div>
					</div>

					<div className="p-3.5 sm:p-4 flex flex-col justify-between">
						<div className="text-[11px] text-zinc-500">Target</div>
						<div className="mt-1 inline-flex w-fit rounded-md border border-zinc-800 bg-zinc-950 p-0.5">
							{[85, 80, 75].map((pct) => (
								<button
									key={pct}
									type="button"
									onClick={() => setTargetPct(pct)}
									className={`rounded px-2 py-0.5 text-xs font-medium transition ${
										targetPct === pct
											? 'bg-zinc-800 text-white'
											: 'text-zinc-500 hover:text-zinc-300'
									}`}
								>
									{pct}%
								</button>
							))}
						</div>
					</div>
				</section>

				{/* Daily Schedule */}
				<TimetableScanner onMarkAttendance={handleTimetableMark} />

				{/* Subject Ledger */}
				<section className="space-y-2.5">
					<div className="flex items-center justify-between">
						<h2 className="text-xs font-medium text-zinc-400">Subjects</h2>
						<button
							type="button"
							onClick={() => setShowAddForm((v) => !v)}
							className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
						>
							<Plus className="h-3.5 w-3.5" />
							<span>{showAddForm ? 'Cancel' : 'New subject'}</span>
						</button>
					</div>

					{showAddForm && (
						<form
							onSubmit={handleAdd}
							className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-800 bg-[#0d1017] p-3 sm:grid-cols-12 tabular-nums"
						>
							<input
								type="text"
								placeholder="Subject name (e.g. Discrete Math)"
								value={name}
								onChange={(e) => setName(e.target.value)}
								autoFocus
								className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs sm:text-sm text-white placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none sm:col-span-6"
							/>
							<div className="grid grid-cols-12 gap-2 sm:col-span-6">
								<input
									type="number"
									min="0"
									placeholder="Attended"
									value={attended}
									onChange={(e) => setAttended(e.target.value)}
									className="col-span-5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs sm:text-sm text-white placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
								/>
								<input
									type="number"
									min="0"
									placeholder="Total"
									value={total}
									onChange={(e) => setTotal(e.target.value)}
									className="col-span-5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs sm:text-sm text-white placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none"
								/>
								<button
									type="submit"
									className="col-span-2 flex items-center justify-center rounded-lg bg-zinc-100 text-xs font-semibold text-zinc-950 transition hover:bg-white"
									title="Add"
								>
									Add
								</button>
							</div>
						</form>
					)}

					{loading ? (
						<div className="rounded-xl border border-zinc-800/80 bg-[#0d1017] py-8 text-center text-xs text-zinc-500">
							Loading subjects...
						</div>
					) : subjects.length === 0 ? (
						<div className="rounded-xl border border-dashed border-zinc-800/90 bg-[#0d1017]/50 py-7 px-4 text-center text-xs text-zinc-500">
							No subjects yet. Mark a class above or add one manually.
						</div>
					) : (
						<div className="divide-y divide-zinc-800/70 rounded-xl border border-zinc-800/90 bg-[#0d1017] tabular-nums">
							{subjects.map((sub) => {
								const stats = calculateAttendance(sub.attended, sub.total, targetPct);
								const tone =
									stats.statusColor === 'emerald'
										? 'text-emerald-400'
										: stats.statusColor === 'amber'
										? 'text-amber-400'
										: 'text-rose-400';

								const note = stats.isSafe
									? stats.safeToSkip > 0
										? `${stats.safeToSkip} skip${stats.safeToSkip === 1 ? '' : 's'} left`
										: 'At cutoff'
									: `Need ${stats.neededToRecover} more`;

								return (
									<div
										key={sub.id}
										className="flex flex-col justify-between gap-2.5 px-4 py-3 sm:flex-row sm:items-center"
									>
										<div className="min-w-0">
											<div className="flex items-baseline gap-2">
												<span className="text-sm font-medium text-white truncate">
													{sub.name}
												</span>
												<span className="font-mono text-xs text-zinc-500">
													{sub.attended}/{sub.total}
												</span>
											</div>
											<div className={`mt-0.5 text-xs ${tone}`}>
												{stats.percentage}% · {note}
											</div>
										</div>

										<div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
											<button
												type="button"
												onClick={() => logLecture(sub.id, true)}
												className="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
											>
												+ Present
											</button>
											<button
												type="button"
												onClick={() => logLecture(sub.id, false)}
												className="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-rose-500/40 hover:text-rose-300"
											>
												+ Absent
											</button>
											<button
												type="button"
												onClick={() => deleteSubject(sub.id)}
												className="rounded-md p-1.5 text-zinc-600 transition hover:bg-zinc-900 hover:text-rose-400"
												title="Remove subject"
											>
												<Trash2 className="h-3.5 w-3.5" />
											</button>
										</div>
									</div>
								);
							})}
						</div>
					)}
				</section>

				<footer className="pt-2 text-center text-[11px] text-zinc-600">
					Independent tracker — verify final numbers with official records.
				</footer>
			</div>
		</main>
	);
}
