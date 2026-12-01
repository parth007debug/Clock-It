 'use client';

import React, { useEffect, useMemo, useState } from 'react';

export interface SubjectStats {
	attended: number;
	total: number;
}

export interface StudentRecord {
	id: string;
	rollNo: string;
	name: string;
	batch: 'AIDS 1' | 'AIDS 2' | 'AIDS 3';
	elective: 'French' | 'German';
	subjects: Record<string, SubjectStats>;
}

const STORAGE_KEY = 'clock_it_teacher_roster_v2';
const DEFAULT_THRESHOLD = 85;

const SUBJECT_LIST = [
	'Engg. Math',
	'Discrete Math',
	'DLD',
	'Engg. Physics',
	'TPC',
	'C/C++ (RP) Lab',
	'DLD (PG) Lab',
	'Physics Lab',
	'Design Thinking Lab',
	'German',
	'French',
];

function createDefaultSubjects(attended = 0, total = 0): Record<string, SubjectStats> {
	const map: Record<string, SubjectStats> = {};
	for (const subj of SUBJECT_LIST) {
		map[subj] = { attended, total };
	}
	return map;
}

function calcPercentage(attended: number, total: number): number {
	if (total <= 0) return 100;
	return Number(((attended / total) * 100).toFixed(1));
}

function lecturesNeeded(attended: number, total: number, threshold: number): number {
	const pct = calcPercentage(attended, total);
	if (pct >= threshold || threshold >= 100) return 0;
	const ratio = threshold / 100;
	return Math.max(0, Math.ceil((ratio * total - attended) / (1 - ratio)));
}

export default function TeacherPortal() {
	const [checkingAuth, setCheckingAuth] = useState(true);
	const [authenticated, setAuthenticated] = useState(false);
	const [teacherName, setTeacherName] = useState('');
	const [teacherEmail, setTeacherEmail] = useState('');
	const [accessCode, setAccessCode] = useState('');
	const [authError, setAuthError] = useState<string | null>(null);
	const [signingIn, setSigningIn] = useState(false);

	const [roster, setRoster] = useState<StudentRecord[]>([]);
	const [selectedSubject, setSelectedSubject] = useState<string>('Discrete Math');
	const [sessionHours, setSessionHours] = useState<number>(1);
	const [batchFilter, setBatchFilter] = useState<string>('ALL');
	const [threshold, setThreshold] = useState<number>(DEFAULT_THRESHOLD);
	const [onlyDefaulters, setOnlyDefaulters] = useState<boolean>(false);
	const [searchQuery, setSearchQuery] = useState<string>('');
	const [draftSession, setDraftSession] = useState<Record<string, 'present' | 'absent'>>({});
	const [statusBanner, setStatusBanner] = useState<string | null>(null);

	const [showAddPanel, setShowAddPanel] = useState(false);
	const [newRoll, setNewRoll] = useState('');
	const [newName, setNewName] = useState('');
	const [newBatch, setNewBatch] = useState<'AIDS 1' | 'AIDS 2' | 'AIDS 3'>('AIDS 1');
	const [newElective, setNewElective] = useState<'French' | 'German'>('German');
	const [bulkCsv, setBulkCsv] = useState('');

	useEffect(() => {
		async function checkSession() {
			try {
				const res = await fetch('/api/teacher-auth');
				const data = await res.json();
				if (data?.authenticated) {
					setAuthenticated(true);
					setTeacherName(data.teacherName || 'Faculty');
					setTeacherEmail(data.teacherEmail || '');
				}
			} catch {
				// Ignore network errors on load
			} finally {
				setCheckingAuth(false);
			}
		}
		checkSession();
	}, []);

	useEffect(() => {
		try {
			const saved = localStorage.getItem(STORAGE_KEY);
			if (saved) {
				const parsed = JSON.parse(saved);
				if (Array.isArray(parsed?.roster)) {
					setRoster(parsed.roster);
				}
				if (typeof parsed?.threshold === 'number') {
					setThreshold(parsed.threshold);
				}
			}
		} catch {
			// Ignore storage errors
		}
	}, []);

	useEffect(() => {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify({ roster, threshold }));
		} catch {
			// Ignore storage errors
		}
	}, [roster, threshold]);

	async function handleSignIn(e: React.FormEvent) {
		e.preventDefault();
		setAuthError(null);
		setSigningIn(true);
		try {
			const res = await fetch('/api/teacher-auth', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ teacherName, teacherEmail, accessCode }),
			});
			const data = await res.json();
			if (!res.ok) {
				setAuthError(data?.error || 'Sign-in failed.');
			} else {
				setAuthenticated(true);
				setAccessCode('');
			}
		} catch {
			setAuthError('Network error while signing in.');
		} finally {
			setSigningIn(false);
		}
	}

	async function handleSignOut() {
		await fetch('/api/teacher-auth', { method: 'DELETE' });
		setAuthenticated(false);
		setDraftSession({});
	}

	const enrichedStudents = useMemo(() => {
		return roster.map((stu) => {
			const subjStats = stu.subjects[selectedSubject] || { attended: 0, total: 0 };
			const subjectPct = calcPercentage(subjStats.attended, subjStats.total);

			let overallAttended = 0;
			let overallTotal = 0;
			for (const [subjName, stats] of Object.entries(stu.subjects)) {
				if (
					(subjName === 'French' || subjName === 'German') &&
					subjName !== stu.elective
				) {
					continue;
				}
				overallAttended += stats.attended;
				overallTotal += stats.total;
			}
			const overallPct = calcPercentage(overallAttended, overallTotal);
			const isDefaulter = subjectPct < threshold || overallPct < threshold;
			const needed = lecturesNeeded(subjStats.attended, subjStats.total, threshold);

			return {
				...stu,
				subjStats,
				subjectPct,
				overallAttended,
				overallTotal,
				overallPct,
				isDefaulter,
				needed,
			};
		});
	}, [roster, selectedSubject, threshold]);

	const visibleStudents = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		return enrichedStudents.filter((stu) => {
			if (batchFilter !== 'ALL' && stu.batch !== batchFilter) return false;
			if (onlyDefaulters && !stu.isDefaulter) return false;
			if (
				q &&
				!stu.name.toLowerCase().includes(q) &&
				!stu.rollNo.toLowerCase().includes(q)
			) {
				return false;
			}
			return true;
		});
	}, [enrichedStudents, batchFilter, onlyDefaulters, searchQuery]);

	const defaulterCount = useMemo(
		() => enrichedStudents.filter((s) => s.isDefaulter).length,
		[enrichedStudents]
	);

	function handleMarkAllVisiblePresent() {
		setDraftSession((prev) => {
			const next = { ...prev };
			for (const stu of visibleStudents) {
				next[stu.id] = 'present';
			}
			return next;
		});
	}

	function handleCommitSession() {
		const entries = Object.entries(draftSession);
		if (entries.length === 0) {
			setStatusBanner('Mark at least one student Present or Absent before saving.');
			return;
		}

		setRoster((prev) =>
			prev.map((stu) => {
				const decision = draftSession[stu.id];
				if (!decision) return stu;
				const current = stu.subjects[selectedSubject] || { attended: 0, total: 0 };
				return {
					...stu,
					subjects: {
						...stu.subjects,
						[selectedSubject]: {
							attended:
								decision === 'present'
									? current.attended + sessionHours
									: current.attended,
							total: current.total + sessionHours,
						},
					},
				};
			})
		);

		setDraftSession({});
		setStatusBanner(
			`Saved ${selectedSubject} (${sessionHours}h) attendance for ${entries.length} student(s).`
		);
	}

	function handleRemoveStudent(studentId: string, studentName: string) {
		setRoster((prev) => prev.filter((s) => s.id !== studentId));
		setDraftSession((prev) => {
			const next = { ...prev };
			delete next[studentId];
			return next;
		});
		setStatusBanner(`Removed ${studentName} from roster.`);
	}

	function handleClearRoster() {
		setRoster([]);
		setDraftSession({});
		try {
			localStorage.removeItem(STORAGE_KEY);
		} catch {
			// Ignore storage errors
		}
		setStatusBanner('Cleared all students from the roster.');
	}

	function handleAddSingleStudent(e: React.FormEvent) {
		e.preventDefault();
		if (!newRoll.trim() || !newName.trim()) return;
		const created: StudentRecord = {
			id: `stu-${Date.now()}`,
			rollNo: newRoll.trim().toUpperCase(),
			name: newName.trim(),
			batch: newBatch,
			elective: newElective,
			subjects: createDefaultSubjects(0, 0),
		};
		setRoster((prev) => [...prev, created]);
		setNewRoll('');
		setNewName('');
		setStatusBanner(`Added ${created.name} (${created.rollNo}) to ${created.batch}.`);
	}

	function handleBulkImport() {
		const lines = bulkCsv
			.split('\n')
			.map((l) => l.trim())
			.filter(Boolean);
		if (lines.length === 0) return;

		const added: StudentRecord[] = [];
		for (const line of lines) {
			const [rawRoll, rawName, rawBatch, rawElective] = line.split(',').map((s) => s.trim());
			if (!rawRoll || !rawName) continue;
			const batch: 'AIDS 1' | 'AIDS 2' | 'AIDS 3' =
				rawBatch === 'AIDS 2' || rawBatch === 'AIDS 3' ? rawBatch : 'AIDS 1';
			const elective: 'French' | 'German' =
				rawElective?.toLowerCase() === 'french' ? 'French' : 'German';

			added.push({
				id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
				rollNo: rawRoll.toUpperCase(),
				name: rawName,
				batch,
				elective,
				subjects: createDefaultSubjects(0, 0),
			});
		}

		if (added.length > 0) {
			setRoster((prev) => [...prev, ...added]);
			setBulkCsv('');
			setStatusBanner(`Imported ${added.length} student(s).`);
		}
	}

	function handleExportDefaultersCsv() {
		const defaulters = enrichedStudents.filter((s) => s.isDefaulter);
		const header = [
			'Roll No',
			'Student Name',
			'Batch',
			'Elective',
			`${selectedSubject} %`,
			'Overall %',
			'Lectures Needed',
		];
		const rows = defaulters.map((d) => [
			d.rollNo,
			`"${d.name.replace(/"/g, '""')}"`,
			d.batch,
			d.elective,
			`${d.subjectPct}%`,
			`${d.overallPct}%`,
			d.needed,
		]);

		const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
		const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `defaulters_${selectedSubject.replace(/[^a-z0-9]/gi, '_')}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	}

	if (checkingAuth) {
		return (
			<div className="rounded-2xl border border-neutral-800 bg-neutral-900/80 p-6 text-center text-xs text-neutral-400">
				Verifying faculty session...
			</div>
		);
	}

	if (!authenticated) {
		return (
			<section className="mx-auto max-w-md rounded-2xl border border-neutral-800 bg-neutral-900/90 p-6 text-neutral-100 shadow-xl space-y-4">
				<div>
					<span className="rounded-full bg-indigo-950 border border-indigo-700/50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
						Faculty Restricted Access
					</span>
					<h1 className="mt-2 text-lg font-bold tracking-tight">Teacher Portal Sign In</h1>
					<p className="text-xs text-neutral-400">
						Sign in with your faculty details and access code to manage student attendance and view defaulters.
					</p>
				</div>

				{authError && (
					<div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
						{authError}
					</div>
				)}

				<form onSubmit={handleSignIn} className="space-y-3 text-xs">
					<div>
						<label className="block text-neutral-300 mb-1">Faculty Name</label>
						<input
							type="text"
							required
							value={teacherName}
							onChange={(e) => setTeacherName(e.target.value)}
							placeholder="Prof. R. Kulkarni"
							className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 text-white placeholder:text-neutral-500"
						/>
					</div>

					<div>
						<label className="block text-neutral-300 mb-1">Faculty Email (optional)</label>
						<input
							type="email"
							value={teacherEmail}
							onChange={(e) => setTeacherEmail(e.target.value)}
							placeholder="faculty@atharvauniversity.edu.in"
							className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 text-white placeholder:text-neutral-500"
						/>
					</div>

					<div>
						<label className="block text-neutral-300 mb-1">Faculty Access Code</label>
						<input
							type="password"
							required
							value={accessCode}
							onChange={(e) => setAccessCode(e.target.value)}
							placeholder="Enter faculty passcode"
							className="w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 text-white placeholder:text-neutral-500"
						/>
					</div>

					<button
						type="submit"
						disabled={signingIn}
						className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
					>
						{signingIn ? 'Signing in...' : 'Sign In to Teacher Portal'}
					</button>
				</form>
			</section>
		);
	}

	const draftedCount = Object.keys(draftSession).length;

	return (
		<section className="rounded-2xl border border-neutral-800 bg-neutral-900/80 p-4 text-neutral-100 shadow-lg space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
				<div>
					<div className="flex items-center gap-2 flex-wrap">
						<h1 className="text-base font-semibold tracking-tight">
							Clock It — Teacher Portal
						</h1>
						<span className="rounded-full bg-rose-950 border border-rose-700/50 px-2.5 py-0.5 text-[11px] font-medium text-rose-300">
							{defaulterCount} {defaulterCount === 1 ? 'Defaulter' : 'Defaulters'} (&lt;{threshold}%)
						</span>
					</div>
					<p className="text-xs text-neutral-400">
						Signed in as <strong className="text-neutral-200">{teacherName}</strong>
						{teacherEmail ? ` (${teacherEmail})` : ''} • {roster.length} student(s) in roster
					</p>
				</div>

				<div className="flex items-center gap-2 flex-wrap">
					<button
						type="button"
						onClick={() => setShowAddPanel((v) => !v)}
						className="rounded-lg border border-neutral-700 bg-neutral-800 px-2.5 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-700 transition"
					>
						{showAddPanel ? 'Close Roster Form' : '+ Add Students'}
					</button>
					{roster.length > 0 && (
						<button
							type="button"
							onClick={handleClearRoster}
							className="rounded-lg border border-amber-700/50 bg-amber-950/60 px-2.5 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-900 transition"
						>
							Clear Roster
						</button>
					)}
					<button
						type="button"
						onClick={handleExportDefaultersCsv}
						className="rounded-lg border border-emerald-700/50 bg-emerald-950/60 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900 transition"
					>
						Export Defaulters CSV
					</button>
					<button
						type="button"
						onClick={handleSignOut}
						className="rounded-lg border border-rose-700/50 bg-rose-950/60 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-900 transition"
					>
						Sign Out
					</button>
				</div>
			</div>

			{statusBanner && (
				<div className="flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-950/40 px-3 py-2 text-xs text-indigo-200">
					<span>{statusBanner}</span>
					<button
						type="button"
						onClick={() => setStatusBanner(null)}
						className="text-indigo-300 hover:text-white ml-2"
					>
						✕
					</button>
				</div>
			)}

			{showAddPanel && (
				<div className="rounded-xl border border-neutral-800 bg-neutral-950/80 p-3 space-y-3 text-xs">
					<h2 className="font-semibold text-white">Add Student or Bulk Import CSV</h2>
					<form onSubmit={handleAddSingleStudent} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
						<input
							type="text"
							placeholder="Roll No (e.g. AIDS-01)"
							value={newRoll}
							onChange={(e) => setNewRoll(e.target.value)}
							className="rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-white"
						/>
						<input
							type="text"
							placeholder="Student Full Name"
							value={newName}
							onChange={(e) => setNewName(e.target.value)}
							className="rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-white sm:col-span-2"
						/>
						<select
							value={newBatch}
							onChange={(e) => setNewBatch(e.target.value as 'AIDS 1' | 'AIDS 2' | 'AIDS 3')}
							className="rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-white"
						>
							<option value="AIDS 1">AIDS 1</option>
							<option value="AIDS 2">AIDS 2</option>
							<option value="AIDS 3">AIDS 3</option>
						</select>
						<div className="flex gap-1.5">
							<select
								value={newElective}
								onChange={(e) => setNewElective(e.target.value as 'French' | 'German')}
								className="rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-white flex-1"
							>
								<option value="German">German</option>
								<option value="French">French</option>
							</select>
							<button
								type="submit"
								className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-500"
							>
								Add
							</button>
						</div>
					</form>

					<div className="space-y-1.5 pt-2 border-t border-neutral-800">
						<p className="text-neutral-400">
							Or paste multiple rows (<code className="text-neutral-300">RollNo, Name, Batch, Elective</code>):
						</p>
						<textarea
							rows={3}
							value={bulkCsv}
							onChange={(e) => setBulkCsv(e.target.value)}
							placeholder={'AIDS-01, Student Name, AIDS 1, German\nAIDS-02, Another Student, AIDS 2, French'}
							className="w-full rounded-lg border border-neutral-700 bg-neutral-900 p-2 text-white font-mono"
						/>
						<button
							type="button"
							onClick={handleBulkImport}
							className="rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-1.5 font-medium text-neutral-200 hover:bg-neutral-700"
						>
							Import List
						</button>
					</div>
				</div>
			)}

			<div className="rounded-xl border border-neutral-800 bg-neutral-950/70 p-3 space-y-3 text-xs">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex flex-wrap items-center gap-2">
						<label className="flex items-center gap-1.5">
							<span className="text-neutral-400">Subject:</span>
							<select
								value={selectedSubject}
								onChange={(e) => {
									setSelectedSubject(e.target.value);
									setDraftSession({});
								}}
								className="rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-white"
							>
								{SUBJECT_LIST.map((s) => (
									<option key={s} value={s}>
										{s}
									</option>
								))}
							</select>
						</label>

						<label className="flex items-center gap-1.5">
							<span className="text-neutral-400">Session Weight:</span>
							<select
								value={sessionHours}
								onChange={(e) => setSessionHours(Number(e.target.value))}
								className="rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-white"
							>
								<option value={1}>1 Hour (Lecture)</option>
								<option value={2}>2 Hours (Practical Lab)</option>
							</select>
						</label>

						<label className="flex items-center gap-1.5">
							<span className="text-neutral-400">Defaulter Cutoff %:</span>
							<input
								type="number"
								min={50}
								max={100}
								value={threshold}
								onChange={(e) => setThreshold(Number(e.target.value) || DEFAULT_THRESHOLD)}
								className="w-16 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-white"
							/>
						</label>
					</div>

					<div className="flex items-center gap-2">
						<button
							type="button"
							onClick={handleMarkAllVisiblePresent}
							className="rounded-lg border border-neutral-700 bg-neutral-800 px-2.5 py-1.5 font-medium text-neutral-200 hover:bg-neutral-700 transition"
						>
							Mark All Visible Present
						</button>
						<button
							type="button"
							onClick={handleCommitSession}
							className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-500 transition"
						>
							Save Session {draftedCount > 0 ? `(${draftedCount})` : ''}
						</button>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-800">
					<input
						type="text"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						placeholder="Search roll no or student name..."
						className="rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-white placeholder:text-neutral-500 flex-1 min-w-[160px]"
					/>

					<div className="flex items-center gap-1 flex-wrap">
						{['ALL', 'AIDS 1', 'AIDS 2', 'AIDS 3'].map((b) => (
							<button
								key={b}
								type="button"
								onClick={() => setBatchFilter(b)}
								className={`rounded-lg px-2.5 py-1 font-medium transition ${
									batchFilter === b
										? 'bg-indigo-600 text-white'
										: 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
								}`}
							>
								{b === 'ALL' ? 'All Batches' : b}
							</button>
						))}
					</div>

					<label className="flex items-center gap-1.5 text-neutral-300 cursor-pointer ml-auto">
						<input
							type="checkbox"
							checked={onlyDefaulters}
							onChange={(e) => setOnlyDefaulters(e.target.checked)}
							className="rounded border-neutral-700"
						/>
						Defaulters Only
					</label>
				</div>
			</div>

			{visibleStudents.length === 0 ? (
				<div className="rounded-xl border border-dashed border-neutral-800 py-8 px-4 text-center space-y-2">
					<p className="text-xs text-neutral-400">
						{roster.length === 0
							? 'No students in the roster yet.'
							: 'No students match the current filters.'}
					</p>
					{roster.length === 0 && (
						<button
							type="button"
							onClick={() => setShowAddPanel(true)}
							className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition"
						>
							+ Add Your First Student
						</button>
					)}
				</div>
			) : (
				<div className="space-y-2">
					{visibleStudents.map((stu) => {
						const draft = draftSession[stu.id];
						return (
							<div
								key={stu.id}
								className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${
									stu.isDefaulter
										? 'border-rose-500/40 bg-rose-950/20'
										: 'border-neutral-800 bg-neutral-950/70'
								}`}
							>
								<div className="space-y-0.5 min-w-0">
									<div className="flex items-center gap-2 flex-wrap">
										<span className="text-xs font-mono text-neutral-400">{stu.rollNo}</span>
										<span className="text-sm font-semibold text-white">{stu.name}</span>
										<span className="rounded bg-indigo-950 px-1.5 py-0.5 text-[10px] text-indigo-300">
											{stu.batch}
										</span>
										<span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300">
											{stu.elective}
										</span>
										<span
											className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
												stu.isDefaulter
													? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
													: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
											}`}
										>
											{stu.isDefaulter ? 'DEFAULTER' : 'SAFE'}
										</span>
									</div>

									<p className="text-xs text-neutral-400">
										{selectedSubject}:{' '}
										<strong className="text-neutral-200">
											{stu.subjStats.attended}/{stu.subjStats.total}
										</strong>{' '}
										(
										<strong className={stu.subjectPct < threshold ? 'text-rose-300' : 'text-emerald-300'}>
											{stu.subjectPct}%
										</strong>
										) • Overall:{' '}
										<strong className={stu.overallPct < threshold ? 'text-rose-300' : 'text-neutral-200'}>
											{stu.overallPct}%
										</strong>
										{stu.isDefaulter && stu.needed > 0 && (
											<span className="text-rose-300/90">
												{' '}
												• Needs {stu.needed} lecture(s) in {selectedSubject} to hit {threshold}%
											</span>
										)}
									</p>
								</div>

								<div className="flex items-center gap-1.5 shrink-0">
									<button
										type="button"
										onClick={() =>
											setDraftSession((prev) => ({ ...prev, [stu.id]: 'present' }))
										}
										className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
											draft === 'present'
												? 'bg-emerald-500 text-neutral-950'
												: 'bg-emerald-950/70 border border-emerald-700/40 text-emerald-300 hover:bg-emerald-900'
										}`}
									>
										Present
									</button>
									<button
										type="button"
										onClick={() =>
											setDraftSession((prev) => ({ ...prev, [stu.id]: 'absent' }))
										}
										className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
											draft === 'absent'
												? 'bg-rose-500 text-white'
												: 'bg-rose-950/70 border border-rose-700/40 text-rose-300 hover:bg-rose-900'
										}`}
									>
										Absent
									</button>
									<button
										type="button"
										onClick={() => handleRemoveStudent(stu.id, stu.name)}
										title={`Remove ${stu.name}`}
										className="rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-neutral-400 hover:text-rose-300 hover:border-rose-700/50 transition"
									>
										✕
									</button>
								</div>
							</div>
						);
					})}
				</div>
			)}
		</section>
	);
}

