'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';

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

function normalizeBatch(raw: unknown): 'AIDS 1' | 'AIDS 2' | 'AIDS 3' {
	const val = String(raw || '')
		.trim()
		.toUpperCase()
		.replace(/\s+/g, ' ');
	if (val === 'AIDS 2' || val === 'BATCH 2' || val === 'B2' || val === '2') return 'AIDS 2';
	if (val === 'AIDS 3' || val === 'BATCH 3' || val === 'B3' || val === '3') return 'AIDS 3';
	return 'AIDS 1';
}

function normalizeElective(raw: unknown): 'French' | 'German' {
	const val = String(raw || '').trim().toLowerCase();
	if (val.startsWith('fr')) return 'French';
	return 'German';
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
	const [statusBanner, setStatusBanner] = useState<{
		type: 'info' | 'success' | 'error';
		text: string;
	} | null>(null);

	const [showAddPanel, setShowAddPanel] = useState(false);
	const [newRoll, setNewRoll] = useState('');
	const [newName, setNewName] = useState('');
	const [newBatch, setNewBatch] = useState<'AIDS 1' | 'AIDS 2' | 'AIDS 3'>('AIDS 1');
	const [newElective, setNewElective] = useState<'French' | 'German'>('German');
	const [bulkCsv, setBulkCsv] = useState('');
	const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

	const fileInputRef = useRef<HTMLInputElement | null>(null);

	useEffect(() => {
		async function checkSession() {
			try {
				const res = await fetch('/api/teacher-auth');
				const data = await res.json();
				if (data?.authenticated) {
					setAuthenticated(true);
					setTeacherName(data.teacherName || '');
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
				setTeacherName(data.teacherName || teacherName);
				setTeacherEmail(data.teacherEmail || teacherEmail);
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

	const summaryStats = useMemo(() => {
		const totalStudents = enrichedStudents.length;
		const defaulters = enrichedStudents.filter((s) => s.isDefaulter).length;
		const avgSubjectPct =
			totalStudents > 0
				? Number(
						(
							enrichedStudents.reduce((acc, s) => acc + s.subjectPct, 0) /
							totalStudents
						).toFixed(1)
					)
				: 100;
		const markedInDraft = Object.keys(draftSession).length;
		return { totalStudents, defaulters, avgSubjectPct, markedInDraft };
	}, [enrichedStudents, draftSession]);

	function appendStudentsToRoster(incoming: Omit<StudentRecord, 'id' | 'subjects'>[]) {
		if (incoming.length === 0) return 0;
		const existingRolls = new Set(roster.map((s) => s.rollNo.toUpperCase()));
		const created: StudentRecord[] = [];

		for (const item of incoming) {
			const cleanRoll = item.rollNo.trim().toUpperCase();
			const cleanName = item.name.trim();
			if (!cleanRoll || !cleanName) continue;
			if (existingRolls.has(cleanRoll)) continue;
			existingRolls.add(cleanRoll);

			created.push({
				id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
				rollNo: cleanRoll,
				name: cleanName,
				batch: item.batch,
				elective: item.elective,
				subjects: createDefaultSubjects(0, 0),
			});
		}

		if (created.length > 0) {
			setRoster((prev) => [...prev, ...created]);
		}
		return created.length;
	}

	async function handleExcelUpload(e: React.ChangeEvent<HTMLInputElement>) {
		const file = e.target.files?.[0];
		if (!file) return;

		setUploadedFileName(file.name);
		try {
			const buffer = await file.arrayBuffer();
			const workbook = XLSX.read(buffer, { type: 'array' });
			const firstSheetName = workbook.SheetNames[0];
			const sheet = workbook.Sheets[firstSheetName];
			const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
				defval: '',
			});

			if (!rows.length) {
				setStatusBanner({
					type: 'error',
					text: `No student rows found in "${file.name}".`,
				});
				return;
			}

			const parsedStudents = rows.map((row, idx) => {
				const keys = Object.keys(row);
				const findVal = (candidates: string[], fallbackIndex: number) => {
					const matchedKey = keys.find((k) =>
						candidates.some((c) => k.toLowerCase().replace(/[^a-z0-9]/g, '').includes(c))
					);
					if (matchedKey) return row[matchedKey];
					return keys[fallbackIndex] ? row[keys[fallbackIndex]] : '';
				};

				const rawRoll = findVal(['roll', 'rollno', 'id', 'enrollment', 'sr'], 0);
				const rawName = findVal(['name', 'student', 'studentname', 'fullname'], 1);
				const rawBatch = findVal(['batch', 'div', 'division', 'group'], 2);
				const rawElective = findVal(['elective', 'lang', 'language', 'subject'], 3);

				const rollString =
					String(rawRoll || '').trim() || `AIDS-${String(idx + 1).padStart(2, '0')}`;
				return {
					rollNo: rollString,
					name: String(rawName || '').trim(),
					batch: normalizeBatch(rawBatch),
					elective: normalizeElective(rawElective),
				};
			});

			const addedCount = appendStudentsToRoster(parsedStudents);
			setStatusBanner({
				type: addedCount > 0 ? 'success' : 'info',
				text:
					addedCount > 0
						? `Imported ${addedCount} new student(s) from "${file.name}".`
						: `No new unique roll numbers were added from "${file.name}".`,
			});
		} catch {
			setStatusBanner({
				type: 'error',
				text: `Could not read "${file.name}". Please upload a valid .xlsx, .xls, or .csv sheet.`,
			});
		} finally {
			if (fileInputRef.current) {
				fileInputRef.current.value = '';
			}
		}
	}

	function handleDownloadTemplate() {
		const sampleRows = [
			{ RollNo: 'AIDS-01', Name: 'Dheer Bajani', Batch: 'AIDS 1', Elective: 'German' },
			{ RollNo: 'AIDS-02', Name: 'Dhwiti Baria', Batch: 'AIDS 1', Elective: 'German' },
			{ RollNo: 'AIDS-03', Name: 'Affan Batliwala', Batch: 'AIDS 2', Elective: 'French' },
		];
		const worksheet = XLSX.utils.json_to_sheet(sampleRows);
		const workbook = XLSX.utils.book_new();
		XLSX.utils.book_append_sheet(workbook, worksheet, 'Roster');
		XLSX.writeFile(workbook, 'ClockIt_Student_Roster_Template.xlsx');
	}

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
			setStatusBanner({
				type: 'info',
				text: 'Mark at least one student Present or Absent before saving the session.',
			});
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
		setStatusBanner({
			type: 'success',
			text: `Recorded ${selectedSubject} (${sessionHours}h) attendance for ${entries.length} student(s).`,
		});
	}

	function handleRemoveStudent(studentId: string, studentName: string) {
		setRoster((prev) => prev.filter((s) => s.id !== studentId));
		setDraftSession((prev) => {
			const next = { ...prev };
			delete next[studentId];
			return next;
		});
		setStatusBanner({
			type: 'info',
			text: `Removed ${studentName} from the roster.`,
		});
	}

	function handleClearRoster() {
		setRoster([]);
		setDraftSession({});
		try {
			localStorage.removeItem(STORAGE_KEY);
		} catch {
			// Ignore storage errors
		}
		setStatusBanner({
			type: 'info',
			text: 'Cleared all students from the roster.',
		});
	}

	function handleAddSingleStudent(e: React.FormEvent) {
		e.preventDefault();
		if (!newRoll.trim() || !newName.trim()) return;
		const addedCount = appendStudentsToRoster([
			{
				rollNo: newRoll,
				name: newName,
				batch: newBatch,
				elective: newElective,
			},
		]);
		if (addedCount > 0) {
			setNewRoll('');
			setNewName('');
			setStatusBanner({
				type: 'success',
				text: `Added ${newName.trim()} (${newRoll.trim().toUpperCase()}) to ${newBatch}.`,
			});
		} else {
			setStatusBanner({
				type: 'error',
				text: `Roll number ${newRoll.trim().toUpperCase()} already exists in the roster.`,
			});
		}
	}

	function handleBulkImport() {
		const lines = bulkCsv
			.split('\n')
			.map((l) => l.trim())
			.filter(Boolean);
		if (lines.length === 0) return;

		const parsed = lines.map((line) => {
			const [rawRoll, rawName, rawBatch, rawElective] = line.split(',').map((s) => s.trim());
			return {
				rollNo: rawRoll || '',
				name: rawName || '',
				batch: normalizeBatch(rawBatch),
				elective: normalizeElective(rawElective),
			};
		});

		const addedCount = appendStudentsToRoster(parsed);
		if (addedCount > 0) {
			setBulkCsv('');
			setStatusBanner({
				type: 'success',
				text: `Imported ${addedCount} new student(s) from pasted text.`,
			});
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
			<div className="rounded-3xl border border-white/[0.08] bg-[#0e1320]/90 p-10 text-center text-sm text-slate-400 shadow-2xl">
				<div className="mx-auto mb-3 h-5 w-5 animate-spin rounded-full border-2 border-indigo-400/30 border-t-indigo-400" />
				Verifying faculty credentials...
			</div>
		);
	}

	if (!authenticated) {
		return (
			<div className="mx-auto max-w-md rounded-3xl border border-white/[0.08] bg-gradient-to-b from-[#121829] to-[#0c101b] p-6 sm:p-8 text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.65)] space-y-6">
				<div className="space-y-2 border-b border-white/[0.07] pb-5">
					<span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-indigo-300">
						<span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
						B.Tech AI &amp; Data Science • Faculty Auth
					</span>
					<h1 className="text-2xl font-bold tracking-tight text-white">
						Faculty Sign In
					</h1>
					<p className="text-xs leading-relaxed text-slate-400">
						Sign in with your registered faculty profile and department passcode to take live attendance, import Excel rosters, and export defaulter lists.
					</p>
				</div>

				{authError && (
					<div className="rounded-2xl border border-rose-500/30 bg-rose-950/50 px-4 py-3 text-xs text-rose-200">
						{authError}
					</div>
				)}

				<form onSubmit={handleSignIn} className="space-y-4 text-xs">
					<div>
						<label className="block font-medium text-slate-300 mb-1.5">
							Registered Faculty Name
						</label>
						<input
							type="text"
							required
							value={teacherName}
							onChange={(e) => setTeacherName(e.target.value)}
							placeholder="e.g. Prof. Rashmi Pathak"
							className="w-full rounded-2xl border border-white/10 bg-[#080b12]/90 px-4 py-3 text-white placeholder:text-slate-500 transition focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
						/>
					</div>

					<div>
						<label className="block font-medium text-slate-300 mb-1.5">
							Institutional Email <span className="text-slate-500">(Optional)</span>
						</label>
						<input
							type="email"
							value={teacherEmail}
							onChange={(e) => setTeacherEmail(e.target.value)}
							placeholder="faculty@atharvauniversity.edu.in"
							className="w-full rounded-2xl border border-white/10 bg-[#080b12]/90 px-4 py-3 text-white placeholder:text-slate-500 transition focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
						/>
					</div>

					<div>
						<label className="block font-medium text-slate-300 mb-1.5">
							Faculty Access Password
						</label>
						<input
							type="password"
							required
							value={accessCode}
							onChange={(e) => setAccessCode(e.target.value)}
							placeholder="Enter department passcode"
							className="w-full rounded-2xl border border-white/10 bg-[#080b12]/90 px-4 py-3 text-white placeholder:text-slate-500 transition focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
						/>
					</div>

					<button
						type="submit"
						disabled={signingIn}
						className="mt-1 w-full rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-500 py-3 text-xs font-semibold text-white shadow-[0_10px_30px_rgba(99,102,241,0.35)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
					>
						{signingIn ? 'Authenticating...' : 'Continue to Faculty Workspace'}
					</button>
				</form>
			</div>
		);
	}

	return (
		<div className="space-y-5 text-slate-100">
			{/* Top Workspace Hero & KPI Strip */}
			<section className="rounded-3xl border border-white/[0.08] bg-gradient-to-b from-[#121829] to-[#0d121f] p-5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
				<div className="flex flex-wrap items-start justify-between gap-4">
					<div className="space-y-1.5">
						<div className="flex items-center gap-2.5 flex-wrap">
							<span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
								<span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
								FACULTY WORKSPACE
							</span>
							<span className="text-xs font-medium text-slate-300">
								{teacherName}
							</span>
							{teacherEmail && (
								<span className="text-xs text-slate-500">• {teacherEmail}</span>
							)}
						</div>
						<h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
							Attendance &amp; Defaulter Management
						</h1>
					</div>

					<div className="flex items-center gap-2 flex-wrap">
						<button
							type="button"
							onClick={() => setShowAddPanel((v) => !v)}
							className="rounded-full bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-[0_6px_20px_rgba(99,102,241,0.35)] transition hover:bg-indigo-400 active:scale-[0.98]"
						>
							{showAddPanel ? 'Hide Roster Manager' : '+ Manage Roster / Excel'}
						</button>
						<button
							type="button"
							onClick={handleExportDefaultersCsv}
							className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 active:scale-[0.98]"
						>
							Export CSV
						</button>
						{roster.length > 0 && (
							<button
								type="button"
								onClick={handleClearRoster}
								className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/[0.07]"
							>
								Clear Roster
							</button>
						)}
						<button
							type="button"
							onClick={handleSignOut}
							className="rounded-full border border-rose-400/25 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
						>
							Sign Out
						</button>
					</div>
				</div>

				{/* 4 App-Style Metric Tiles */}
				<div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3 pt-5 border-t border-white/[0.06] tabular-nums">
					<div className="rounded-2xl border border-white/[0.06] bg-[#090d16]/80 p-3.5">
						<p className="text-[11px] font-medium text-slate-400">Enrolled Students</p>
						<p className="mt-1.5 text-2xl font-bold tracking-tight text-white">
							{summaryStats.totalStudents}
						</p>
					</div>
					<div className="rounded-2xl border border-white/[0.06] bg-[#090d16]/80 p-3.5">
						<p className="text-[11px] font-medium text-slate-400 truncate">
							Avg • {selectedSubject}
						</p>
						<p className="mt-1.5 text-2xl font-bold tracking-tight text-emerald-300">
							{summaryStats.avgSubjectPct}%
						</p>
					</div>
					<div className="rounded-2xl border border-white/[0.06] bg-[#090d16]/80 p-3.5">
						<p className="text-[11px] font-medium text-slate-400">
							Defaulters (&lt;{threshold}%)
						</p>
						<p className="mt-1.5 text-2xl font-bold tracking-tight text-rose-300">
							{summaryStats.defaulters}
						</p>
					</div>
					<div className="rounded-2xl border border-white/[0.06] bg-[#090d16]/80 p-3.5">
						<p className="text-[11px] font-medium text-slate-400">Unsaved Marks</p>
						<p className="mt-1.5 text-2xl font-bold tracking-tight text-indigo-300">
							{summaryStats.markedInDraft}
						</p>
					</div>
				</div>
			</section>

			{statusBanner && (
				<div
					className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs backdrop-blur ${
						statusBanner.type === 'success'
							? 'border-emerald-400/30 bg-emerald-950/50 text-emerald-200'
							: statusBanner.type === 'error'
							? 'border-rose-400/30 bg-rose-950/50 text-rose-200'
							: 'border-indigo-400/30 bg-indigo-950/50 text-indigo-200'
					}`}
				>
					<span className="font-medium">{statusBanner.text}</span>
					<button
						type="button"
						onClick={() => setStatusBanner(null)}
						className="ml-4 rounded-full px-2 py-0.5 text-slate-300 hover:bg-white/10 hover:text-white"
					>
						✕
					</button>
				</div>
			)}

			{/* Expandable Roster & Excel Sheet Manager */}
			{showAddPanel && (
				<section className="rounded-3xl border border-white/[0.08] bg-[#0e1320]/95 p-5 sm:p-6 space-y-5 text-xs shadow-2xl">
					<div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
						<div>
							<h2 className="text-sm font-bold text-white">
								Class Roster &amp; Excel Sheet Import
							</h2>
							<p className="text-slate-400 mt-0.5">
								Upload an Excel sheet (.xlsx / .xls / .csv) with Roll No, Name, Batch, and Elective.
							</p>
						</div>
						<button
							type="button"
							onClick={handleDownloadTemplate}
							className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 font-medium text-slate-200 transition hover:border-indigo-400/40 hover:bg-white/[0.08]"
						>
							↓ Sample .xlsx Template
						</button>
					</div>

					<div className="rounded-2xl border border-dashed border-indigo-400/35 bg-[#090d16]/90 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
						<div className="space-y-1">
							<p className="text-sm font-semibold text-white">
								Import Spreadsheet (.xlsx, .xls, .csv)
							</p>
							<p className="text-slate-400">
								{uploadedFileName
									? `Selected file: ${uploadedFileName}`
									: 'Pick a spreadsheet file to import student rows automatically.'}
							</p>
						</div>
						<div>
							<input
								ref={fileInputRef}
								type="file"
								accept=".xlsx,.xls,.csv"
								onChange={handleExcelUpload}
								className="hidden"
								id="excel-roster-upload"
							/>
							<label
								htmlFor="excel-roster-upload"
								className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(99,102,241,0.35)] transition hover:brightness-110 active:scale-[0.98]"
							>
								Choose Excel File
							</label>
						</div>
					</div>

					<form
						onSubmit={handleAddSingleStudent}
						className="grid grid-cols-1 sm:grid-cols-5 gap-2.5"
					>
						<input
							type="text"
							placeholder="Roll No (e.g. AIDS-06)"
							value={newRoll}
							onChange={(e) => setNewRoll(e.target.value)}
							className="rounded-xl border border-white/10 bg-[#090d16] px-3.5 py-2.5 text-white placeholder:text-slate-500 focus:border-indigo-400/60 focus:outline-none"
						/>
						<input
							type="text"
							placeholder="Student Full Name"
							value={newName}
							onChange={(e) => setNewName(e.target.value)}
							className="rounded-xl border border-white/10 bg-[#090d16] px-3.5 py-2.5 text-white placeholder:text-slate-500 sm:col-span-2 focus:border-indigo-400/60 focus:outline-none"
						/>
						<select
							value={newBatch}
							onChange={(e) =>
								setNewBatch(e.target.value as 'AIDS 1' | 'AIDS 2' | 'AIDS 3')
							}
							className="rounded-xl border border-white/10 bg-[#090d16] px-3 py-2.5 text-white focus:border-indigo-400/60 focus:outline-none"
						>
							<option value="AIDS 1">AIDS 1</option>
							<option value="AIDS 2">AIDS 2</option>
							<option value="AIDS 3">AIDS 3</option>
						</select>
						<div className="flex gap-2">
							<select
								value={newElective}
								onChange={(e) =>
									setNewElective(e.target.value as 'French' | 'German')
								}
								className="rounded-xl border border-white/10 bg-[#090d16] px-3 py-2.5 text-white flex-1 focus:border-indigo-400/60 focus:outline-none"
							>
								<option value="German">German</option>
								<option value="French">French</option>
							</select>
							<button
								type="submit"
								className="rounded-xl bg-white/10 border border-white/10 px-4 py-2.5 font-semibold text-white transition hover:bg-white/15"
							>
								Add
							</button>
						</div>
					</form>

					<div className="space-y-2.5 pt-4 border-t border-white/[0.07]">
						<p className="text-slate-400">
							Quick Paste Rows (
							<code className="rounded bg-white/[0.06] px-1.5 py-0.5 text-slate-200">
								RollNo, Name, Batch, Elective
							</code>
							):
						</p>
						<textarea
							rows={2}
							value={bulkCsv}
							onChange={(e) => setBulkCsv(e.target.value)}
							placeholder={
								'AIDS-01, Dheer Bajani, AIDS 1, German\nAIDS-02, Dhwiti Baria, AIDS 1, German'
							}
							className="w-full rounded-2xl border border-white/10 bg-[#090d16] p-3 text-white font-mono placeholder:text-slate-600 focus:border-indigo-400/60 focus:outline-none"
						/>
						<button
							type="button"
							onClick={handleBulkImport}
							className="rounded-full border border-white/10 bg-white/[0.05] px-4 py-1.5 font-medium text-slate-200 transition hover:bg-white/[0.1]"
						>
							Import Pasted Rows
						</button>
					</div>
				</section>
			)}

			{/* Session Controls & Segmented Filters */}
			<section className="rounded-3xl border border-white/[0.08] bg-[#0e1320]/90 p-4 sm:p-5 space-y-4 text-xs shadow-xl">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex flex-wrap items-center gap-2.5">
						<label className="flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#090d16]/90 px-3 py-1.5">
							<span className="text-slate-400">Subject</span>
							<select
								value={selectedSubject}
								onChange={(e) => {
									setSelectedSubject(e.target.value);
									setDraftSession({});
								}}
								className="bg-transparent font-medium text-white focus:outline-none"
							>
								{SUBJECT_LIST.map((s) => (
									<option key={s} value={s} className="bg-[#0e1320]">
										{s}
									</option>
								))}
							</select>
						</label>

						<label className="flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#090d16]/90 px-3 py-1.5">
							<span className="text-slate-400">Weight</span>
							<select
								value={sessionHours}
								onChange={(e) => setSessionHours(Number(e.target.value))}
								className="bg-transparent font-medium text-white focus:outline-none"
							>
								<option value={1} className="bg-[#0e1320]">
									1 Hr (Lecture)
								</option>
								<option value={2} className="bg-[#0e1320]">
									2 Hrs (Lab)
								</option>
							</select>
						</label>

						<label className="flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#090d16]/90 px-3 py-1.5">
							<span className="text-slate-400">Cutoff</span>
							<input
								type="number"
								min={50}
								max={100}
								value={threshold}
								onChange={(e) =>
									setThreshold(Number(e.target.value) || DEFAULT_THRESHOLD)
								}
								className="w-11 bg-transparent font-semibold text-white tabular-nums focus:outline-none"
							/>
							<span className="text-slate-500">%</span>
						</label>
					</div>

					<div className="flex items-center gap-2">
						<button
							type="button"
							onClick={handleMarkAllVisiblePresent}
							className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 font-medium text-slate-200 transition hover:border-emerald-400/35 hover:bg-emerald-500/10 hover:text-emerald-200"
						>
							Mark Visible Present
						</button>
						<button
							type="button"
							onClick={handleCommitSession}
							className="rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 font-semibold text-white shadow-[0_8px_24px_rgba(99,102,241,0.35)] transition hover:brightness-110 active:scale-[0.98]"
						>
							Save Session{' '}
							{summaryStats.markedInDraft > 0 ? `(${summaryStats.markedInDraft})` : ''}
						</button>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-3 pt-3.5 border-t border-white/[0.06]">
					<input
						type="text"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						placeholder="Search roll number or student name..."
						className="rounded-2xl border border-white/10 bg-[#090d16]/90 px-4 py-2 text-white placeholder:text-slate-500 flex-1 min-w-[200px] focus:border-indigo-400/60 focus:outline-none"
					/>

					<div className="inline-flex items-center rounded-2xl border border-white/[0.07] bg-[#090d16]/90 p-1">
						{['ALL', 'AIDS 1', 'AIDS 2', 'AIDS 3'].map((b) => (
							<button
								key={b}
								type="button"
								onClick={() => setBatchFilter(b)}
								className={`rounded-xl px-3 py-1.5 font-medium transition ${
									batchFilter === b
										? 'bg-indigo-500 text-white shadow-sm'
										: 'text-slate-400 hover:text-white'
								}`}
							>
								{b === 'ALL' ? 'All Batches' : b}
							</button>
						))}
					</div>

					<label className="inline-flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#090d16]/90 px-3.5 py-2 text-slate-300 ml-auto">
						<input
							type="checkbox"
							checked={onlyDefaulters}
							onChange={(e) => setOnlyDefaulters(e.target.checked)}
							className="rounded accent-indigo-500"
						/>
						Defaulters Only
					</label>
				</div>
			</section>

			{/* Student List / Empty State */}
			{visibleStudents.length === 0 ? (
				<div className="rounded-3xl border border-dashed border-white/10 bg-[#0e1320]/50 py-12 px-6 text-center space-y-3">
					<p className="text-sm font-medium text-slate-300">
						{roster.length === 0
							? 'Your class roster is empty'
							: 'No matching students in this view'}
					</p>
					<p className="text-xs text-slate-500 max-w-sm mx-auto">
						{roster.length === 0
							? 'Upload an Excel class sheet (.xlsx / .csv) or add students manually to start marking attendance.'
							: 'Try clearing the search box or switching batch/defaulter filters.'}
					</p>
					{roster.length === 0 && (
						<button
							type="button"
							onClick={() => setShowAddPanel(true)}
							className="mt-1 inline-flex items-center rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(99,102,241,0.35)] transition hover:brightness-110"
						>
							Upload Excel Sheet or Add Students
						</button>
					)}
				</div>
			) : (
				<div className="space-y-2.5 tabular-nums">
					{visibleStudents.map((stu) => {
						const draft = draftSession[stu.id];
						const barWidth = Math.max(0, Math.min(100, stu.subjectPct));
						return (
							<div
								key={stu.id}
								className={`group rounded-2xl border px-4 py-3.5 transition ${
									draft === 'present'
										? 'border-emerald-400/35 bg-emerald-950/20'
										: draft === 'absent'
										? 'border-rose-400/35 bg-rose-950/20'
										: stu.isDefaulter
										? 'border-rose-500/25 bg-[#13121d]/90 hover:border-rose-400/40'
										: 'border-white/[0.07] bg-[#0e1320]/85 hover:border-white/15 hover:bg-[#121829]'
								}`}
							>
								<div className="flex flex-wrap items-center justify-between gap-3">
									<div className="space-y-1.5 min-w-0 flex-1">
										<div className="flex items-center gap-2 flex-wrap">
											<span className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-mono text-slate-300">
												{stu.rollNo}
											</span>
											<span className="text-sm font-semibold text-white">
												{stu.name}
											</span>
											<span className="rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-medium text-indigo-300">
												{stu.batch}
											</span>
											<span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[10px] font-medium text-slate-300">
												{stu.elective}
											</span>
											<span
												className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
													stu.isDefaulter
														? 'border border-rose-400/30 bg-rose-500/15 text-rose-300'
														: 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
												}`}
											>
												{stu.isDefaulter ? 'DEFAULTER' : 'ELIGIBLE'}
											</span>
										</div>

										<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
											<span>
												{selectedSubject}:{' '}
												<strong className="font-semibold text-slate-200">
													{stu.subjStats.attended}/{stu.subjStats.total}
												</strong>{' '}
												(
												<strong
													className={
														stu.subjectPct < threshold
															? 'text-rose-300'
															: 'text-emerald-300'
													}
												>
													{stu.subjectPct}%
												</strong>
												)
											</span>
											<span>•</span>
											<span>
												Overall:{' '}
												<strong
													className={
														stu.overallPct < threshold
															? 'text-rose-300'
															: 'text-slate-200'
													}
												>
													{stu.overallPct}%
												</strong>
											</span>
											{stu.isDefaulter && stu.needed > 0 && (
												<span className="text-rose-300/90">
													• +{stu.needed} lecture(s) needed for {threshold}%
												</span>
											)}
										</div>

										{/* Subtle attendance bar */}
										<div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/[0.06]">
											<div
												className={`h-full rounded-full transition-all duration-300 ${
													stu.subjectPct < threshold
														? 'bg-gradient-to-r from-rose-500 to-amber-400'
														: 'bg-gradient-to-r from-emerald-500 to-teal-300'
												}`}
												style={{ width: `${barWidth}%` }}
											/>
										</div>
									</div>

									<div className="flex items-center gap-1.5 shrink-0">
										<button
											type="button"
											onClick={() =>
												setDraftSession((prev) => ({
													...prev,
													[stu.id]: 'present',
												}))
											}
											className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-[0.97] ${
												draft === 'present'
													? 'bg-emerald-400 text-slate-950 shadow-[0_4px_16px_rgba(52,211,153,0.35)]'
													: 'border border-emerald-400/25 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
											}`}
										>
											Present
										</button>
										<button
											type="button"
											onClick={() =>
												setDraftSession((prev) => ({
													...prev,
													[stu.id]: 'absent',
												}))
											}
											className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-[0.97] ${
												draft === 'absent'
													? 'bg-rose-500 text-white shadow-[0_4px_16px_rgba(244,63,94,0.35)]'
													: 'border border-rose-400/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
											}`}
										>
											Absent
										</button>
										<button
											type="button"
											onClick={() => handleRemoveStudent(stu.id, stu.name)}
											title={`Remove ${stu.name}`}
											className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-2.5 py-2 text-xs text-slate-400 transition hover:border-rose-400/35 hover:bg-rose-500/10 hover:text-rose-300"
										>
											✕
										</button>
									</div>
								</div>
							</div>
						);
					})}
				</div>
			)}

			{/* Floating App-Style Action Dock when marks are pending */}
			{summaryStats.markedInDraft > 0 && (
				<div className="fixed inset-x-0 bottom-4 z-40 px-4">
					<div className="mx-auto flex max-w-3xl items-center justify-between gap-4 rounded-2xl border border-indigo-400/30 bg-[#111728]/95 px-4 py-3 shadow-[0_18px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl">
						<div className="text-xs tabular-nums">
							<span className="font-semibold text-white">
								{summaryStats.markedInDraft} student(s) marked
							</span>{' '}
							<span className="text-slate-400">
								for {selectedSubject} ({sessionHours}h)
							</span>
						</div>
						<div className="flex items-center gap-2">
							<button
								type="button"
								onClick={() => setDraftSession({})}
								className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/[0.08]"
							>
								Reset
							</button>
							<button
								type="button"
								onClick={handleCommitSession}
								className="rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-1.5 text-xs font-semibold text-white shadow-[0_6px_20px_rgba(99,102,241,0.4)] transition hover:brightness-110"
							>
								Save Session
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
