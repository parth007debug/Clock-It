'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, X, RotateCcw } from 'lucide-react';

export interface TimetableSlot {
	day: string;
	time: string;
	subject: string;
	batch?: string | null;
	elective?: string | null;
	hours: number;
	isCore: boolean;
}

export interface ParsedTimetable {
	batches: string[];
	electives: string[];
	slots: TimetableSlot[];
	savedAt?: string;
}

interface TimetableScannerProps {
	onMarkAttendance?: (subjectName: string, status: 'present' | 'absent', hours: number) => void;
}

const STORAGE_KEY = 'clock_it_master_timetable_v1';
const PREFS_KEY = 'clock_it_timetable_prefs_v1';
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_DAY_LABELS: Record<string, string> = {
	Mon: 'Monday',
	Tue: 'Tuesday',
	Wed: 'Wednesday',
	Thu: 'Thursday',
	Fri: 'Friday',
	Sat: 'Saturday',
};

const DEFAULT_BATCHES = ['AIDS 1', 'AIDS 2', 'AIDS 3'];
const DEFAULT_ELECTIVES = ['French', 'German'];

// FY B.Tech - Class 4 (AI&DS) Timetable (w.e.f. 26-11-2026)
const CLASS_4_TIMETABLE: ParsedTimetable = {
	batches: ['AIDS 1', 'AIDS 2', 'AIDS 3'],
	electives: ['French', 'German'],
	slots: [
		// Monday
		{ day: 'Mon', time: '09:30-10:30', subject: 'Engg. Math', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Mon', time: '10:30-11:30', subject: 'Discrete Math', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Mon', time: '11:30-12:30', subject: 'Discrete Math', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Mon', time: '12:30-1:15', subject: 'Lunch', batch: null, elective: null, hours: 0.75, isCore: false },
		{ day: 'Mon', time: '1:15-3:15', subject: 'C/C++ (RP) Lab', batch: 'AIDS 1', elective: null, hours: 2, isCore: true },
		{ day: 'Mon', time: '1:15-3:15', subject: 'DLD (PG) Lab', batch: 'AIDS 2', elective: null, hours: 2, isCore: true },
		{ day: 'Mon', time: '1:15-3:15', subject: 'C/C++ (RP) Lab', batch: 'AIDS 3', elective: null, hours: 2, isCore: true },
		{ day: 'Mon', time: '3:15-3:30', subject: 'Break', batch: null, elective: null, hours: 0.25, isCore: false },
		{ day: 'Mon', time: '3:30-5:30', subject: 'Mentoring', batch: null, elective: null, hours: 2, isCore: false },

		// Tuesday
		{ day: 'Tue', time: '09:30-10:30', subject: 'Engg. Math', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Tue', time: '10:30-11:30', subject: 'German', batch: null, elective: 'German', hours: 1, isCore: true },
		{ day: 'Tue', time: '10:30-11:30', subject: 'French', batch: null, elective: 'French', hours: 1, isCore: true },
		{ day: 'Tue', time: '11:30-12:30', subject: 'Engg. Physics', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Tue', time: '12:30-1:15', subject: 'Lunch', batch: null, elective: null, hours: 0.75, isCore: false },
		{ day: 'Tue', time: '1:15-2:15', subject: 'Design Thinking Lab', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Tue', time: '2:15-3:15', subject: 'DLD', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Tue', time: '3:15-3:30', subject: 'Break', batch: null, elective: null, hours: 0.25, isCore: false },
		{ day: 'Tue', time: '3:30-5:30', subject: 'C/C++ (RP) Lab', batch: 'AIDS 1', elective: null, hours: 2, isCore: true },
		{ day: 'Tue', time: '3:30-5:30', subject: 'C/C++ (RP) Lab', batch: 'AIDS 2', elective: null, hours: 2, isCore: true },
		{ day: 'Tue', time: '3:30-5:30', subject: 'Physics Lab', batch: 'AIDS 3', elective: null, hours: 2, isCore: true },

		// Wednesday
		{ day: 'Wed', time: '09:30-10:30', subject: 'Design Thinking Lab', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Wed', time: '10:30-11:30', subject: 'Engg. Math', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Wed', time: '11:30-12:30', subject: 'Discrete Math', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Wed', time: '12:30-1:15', subject: 'Lunch', batch: null, elective: null, hours: 0.75, isCore: false },
		{ day: 'Wed', time: '1:15-2:15', subject: 'Discrete Math', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Wed', time: '2:15-3:15', subject: 'Engg. Physics', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Wed', time: '3:15-3:30', subject: 'Break', batch: null, elective: null, hours: 0.25, isCore: false },
		{ day: 'Wed', time: '3:30-5:30', subject: 'Physics Lab', batch: 'AIDS 1', elective: null, hours: 2, isCore: true },
		{ day: 'Wed', time: '3:30-5:30', subject: 'C/C++ (RP) Lab', batch: 'AIDS 2', elective: null, hours: 2, isCore: true },
		{ day: 'Wed', time: '3:30-5:30', subject: 'DLD (PG) Lab', batch: 'AIDS 3', elective: null, hours: 2, isCore: true },

		// Thursday
		{ day: 'Thu', time: '09:30-10:30', subject: 'DLD', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Thu', time: '10:30-11:30', subject: 'TPC Lab', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Thu', time: '11:30-12:30', subject: 'Engg. Physics', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Thu', time: '12:30-1:15', subject: 'Lunch', batch: null, elective: null, hours: 0.75, isCore: false },
		{ day: 'Thu', time: '1:15-3:15', subject: 'DLD (PG) Lab', batch: 'AIDS 1', elective: null, hours: 2, isCore: true },
		{ day: 'Thu', time: '1:15-3:15', subject: 'Physics Lab', batch: 'AIDS 2', elective: null, hours: 2, isCore: true },
		{ day: 'Thu', time: '1:15-3:15', subject: 'C/C++ (RP) Lab', batch: 'AIDS 3', elective: null, hours: 2, isCore: true },
		{ day: 'Thu', time: '3:15-3:30', subject: 'Break', batch: null, elective: null, hours: 0.25, isCore: false },
		{ day: 'Thu', time: '3:30-4:30', subject: 'DLD', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Thu', time: '4:30-5:30', subject: 'TPC', batch: null, elective: null, hours: 1, isCore: true },

		// Friday
		{ day: 'Fri', time: '09:30-10:30', subject: 'TPC Lab', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Fri', time: '10:30-11:30', subject: 'Engg. Math', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Fri', time: '11:30-12:30', subject: 'DLD', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Fri', time: '12:30-1:15', subject: 'Lunch', batch: null, elective: null, hours: 0.75, isCore: false },
		{ day: 'Fri', time: '1:15-3:15', subject: 'Project Friday', batch: null, elective: null, hours: 2, isCore: false },
		{ day: 'Fri', time: '3:15-3:30', subject: 'Break', batch: null, elective: null, hours: 0.25, isCore: false },
		{ day: 'Fri', time: '3:30-5:30', subject: 'Project Friday', batch: null, elective: null, hours: 2, isCore: false },

		// Saturday
		{ day: 'Sat', time: '10:00-11:00', subject: 'Library', batch: null, elective: null, hours: 1, isCore: false },
		{ day: 'Sat', time: '11:00-12:00', subject: 'TPC Lab', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Sat', time: '12:00-1:00', subject: 'Lunch', batch: null, elective: null, hours: 1, isCore: false },
		{ day: 'Sat', time: '1:00-2:00', subject: 'Design Thinking Lab', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Sat', time: '2:00-3:00', subject: 'Expert Session', batch: null, elective: null, hours: 1, isCore: false },
	],
};

function normalizeDay(value: string | undefined | null): string {
	return (value || '').trim().slice(0, 3).toLowerCase();
}

function canonicalKey(value: string | undefined | null): string {
	return (value || '')
		.toLowerCase()
		.replace(/\b(batch|elective|lab|group)\b/g, ' ')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
		.replace(/\s+/g, ' ');
}

function isSharedToken(value: string | undefined | null): boolean {
	const norm = canonicalKey(value);
	return (
		!norm ||
		norm === 'all' ||
		norm === 'all batches' ||
		norm === 'both' ||
		norm === 'none' ||
		norm === 'null'
	);
}

function mergeUniqueOptions(defaults: string[], incoming: string[] = []): string[] {
	const seen = new Set<string>();
	const result: string[] = [];

	for (const item of [...defaults, ...incoming]) {
		const clean = (item || '').trim().replace(/\s+/g, ' ');
		const key = canonicalKey(clean);
		if (!clean || !key || isSharedToken(clean) || seen.has(key)) continue;
		seen.add(key);
		result.push(clean);
	}

	return result;
}

function parseStartMinutes(timeStr: string): number {
	const startPart = (timeStr || '').split('-')[0].trim();
	const match = startPart.match(/^(\d{1,2}):(\d{2})$/);
	if (!match) return 9999;
	let hour = parseInt(match[1], 10);
	const minute = parseInt(match[2], 10);
	if (hour >= 1 && hour <= 7) {
		hour += 12;
	}
	return hour * 60 + minute;
}

function sortSlotsByTime(slots: TimetableSlot[]): TimetableSlot[] {
	return [...slots].sort((a, b) => parseStartMinutes(a.time) - parseStartMinutes(b.time));
}

function buildDaySlots(
	source: ParsedTimetable,
	day: string,
	batch: string,
	elective: string,
	keepNonCore: boolean
): TimetableSlot[] {
	const targetDay = normalizeDay(day);
	const targetBatch = canonicalKey(batch);
	const targetElective = canonicalKey(elective);

	const matching = source.slots.filter((slot) => {
		if (normalizeDay(slot.day) !== targetDay) return false;
		if (!keepNonCore && slot.isCore === false) return false;

		if (batch !== 'ALL' && !isSharedToken(slot.batch)) {
			if (canonicalKey(slot.batch) !== targetBatch) return false;
		}

		if (elective !== 'ALL' && !isSharedToken(slot.elective)) {
			if (canonicalKey(slot.elective) !== targetElective) return false;
		}

		return true;
	});

	return sortSlotsByTime(matching);
}

export default function TimetableScanner({ onMarkAttendance }: TimetableScannerProps) {
	const [masterTimetable, setMasterTimetable] = useState<ParsedTimetable>(CLASS_4_TIMETABLE);
	const [selectedDay, setSelectedDay] = useState<string>('Mon');
	const [todayCode, setTodayCode] = useState<string>('Mon');
	const [selectedBatch, setSelectedBatch] = useState<string>('ALL');
	const [selectedElective, setSelectedElective] = useState<string>('ALL');
	const [includeNonCore, setIncludeNonCore] = useState<boolean>(false);
	const [loggedToday, setLoggedToday] = useState<Record<string, 'present' | 'absent'>>({});

	useEffect(() => {
		const today = DAY_NAMES[new Date().getDay()];
		const resolvedToday = today || 'Mon';
		const initialDay = resolvedToday !== 'Sun' ? resolvedToday : 'Mon';
		setTodayCode(resolvedToday);

		let loadedBatch = 'ALL';
		let loadedElective = 'ALL';
		let loadedNonCore = false;

		try {
			const savedPrefs = localStorage.getItem(PREFS_KEY);
			if (savedPrefs) {
				const prefs = JSON.parse(savedPrefs);
				if (typeof prefs.selectedBatch === 'string') loadedBatch = prefs.selectedBatch;
				if (typeof prefs.selectedElective === 'string') loadedElective = prefs.selectedElective;
				if (typeof prefs.includeNonCore === 'boolean') loadedNonCore = prefs.includeNonCore;
			}
		} catch {
			// Ignore storage errors
		}

		let activeSource = CLASS_4_TIMETABLE;
		try {
			const saved = localStorage.getItem(STORAGE_KEY);
			if (saved) {
				const parsedSaved = JSON.parse(saved) as ParsedTimetable;
				if (Array.isArray(parsedSaved?.slots) && parsedSaved.slots.length > 0) {
					activeSource = {
						batches: Array.isArray(parsedSaved.batches) ? parsedSaved.batches : DEFAULT_BATCHES,
						electives: Array.isArray(parsedSaved.electives)
							? parsedSaved.electives
							: DEFAULT_ELECTIVES,
						slots: parsedSaved.slots,
						savedAt: parsedSaved.savedAt,
					};
				}
			}
		} catch {
			// Ignore storage errors
		}

		setMasterTimetable(activeSource);
		setSelectedBatch(loadedBatch);
		setSelectedElective(loadedElective);
		setIncludeNonCore(loadedNonCore);
		setSelectedDay(initialDay);
	}, []);

	useEffect(() => {
		try {
			localStorage.setItem(
				PREFS_KEY,
				JSON.stringify({ selectedBatch, selectedElective, includeNonCore })
			);
		} catch {
			// Ignore storage errors
		}
	}, [selectedBatch, selectedElective, includeNonCore]);

	function handleResetClass4Timetable() {
		setMasterTimetable(CLASS_4_TIMETABLE);
		setSelectedBatch('ALL');
		setSelectedElective('ALL');
		setLoggedToday({});
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(CLASS_4_TIMETABLE));
		} catch {
			// Ignore storage errors
		}
	}

	const batchOptions = useMemo(
		() => mergeUniqueOptions(DEFAULT_BATCHES, masterTimetable?.batches),
		[masterTimetable?.batches]
	);

	const electiveOptions = useMemo(
		() => mergeUniqueOptions(DEFAULT_ELECTIVES, masterTimetable?.electives),
		[masterTimetable?.electives]
	);

	const activeSlots = useMemo(
		() =>
			buildDaySlots(
				masterTimetable,
				selectedDay,
				selectedBatch,
				selectedElective,
				includeNonCore
			),
		[masterTimetable, selectedDay, selectedBatch, selectedElective, includeNonCore]
	);

	function handleQuickMark(slotKey: string, slot: TimetableSlot, status: 'present' | 'absent') {
		setLoggedToday((prev) => ({ ...prev, [slotKey]: status }));
		onMarkAttendance?.(slot.subject, status, slot.hours || 1);
	}

	const activeDayName = FULL_DAY_LABELS[selectedDay] || selectedDay;

	return (
		<section className="rounded-xl border border-zinc-800/90 bg-[#0d1017] text-zinc-100">
			{/* Top bar: Day switcher + reset */}
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 px-4 py-3">
				<div className="flex items-center gap-1 overflow-x-auto">
					{SHORT_DAYS.map((day) => {
						const active = selectedDay === day;
						const isToday = todayCode === day;
						return (
							<button
								key={day}
								type="button"
								onClick={() => setSelectedDay(day)}
								className={`relative rounded-md px-2.5 py-1 text-xs font-medium transition ${
									active
										? 'bg-zinc-100 text-zinc-950'
										: 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-200'
								}`}
							>
								{day}
								{isToday && !active && (
									<span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-sky-400 align-middle" />
								)}
							</button>
						);
					})}
				</div>

				<button
					type="button"
					onClick={handleResetClass4Timetable}
					className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-zinc-400 transition hover:bg-zinc-800/70 hover:text-zinc-200"
					title="Reset to Class 4 AI&DS timetable"
				>
					<RotateCcw className="h-3 w-3" />
					<span>Class 4</span>
				</button>
			</div>

			{/* Filter bar */}
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/60 bg-zinc-900/35 px-4 py-2 text-[11px] text-zinc-400">
				<div className="flex flex-wrap items-center gap-1">
					<span className="mr-1 text-zinc-500">Batch</span>
					{['ALL', ...batchOptions].map((b) => (
						<button
							key={b}
							type="button"
							onClick={() => setSelectedBatch(b)}
							className={`rounded px-2 py-0.5 font-medium transition ${
								selectedBatch === b
									? 'bg-zinc-800 text-zinc-100 ring-1 ring-zinc-600'
									: 'text-zinc-400 hover:text-zinc-200'
							}`}
						>
							{b === 'ALL' ? 'All' : b}
						</button>
					))}
				</div>

				<div className="flex flex-wrap items-center gap-3">
					<div className="flex items-center gap-1">
						<span className="mr-0.5 text-zinc-500">Lang</span>
						{['ALL', ...electiveOptions].map((el) => (
							<button
								key={el}
								type="button"
								onClick={() => setSelectedElective(el)}
								className={`rounded px-2 py-0.5 font-medium transition ${
									selectedElective === el
										? 'bg-zinc-800 text-zinc-100 ring-1 ring-zinc-600'
										: 'text-zinc-400 hover:text-zinc-200'
								}`}
							>
								{el === 'ALL' ? 'All' : el}
							</button>
						))}
					</div>

					<label className="inline-flex cursor-pointer items-center gap-1.5 text-zinc-400 hover:text-zinc-200">
						<input
							type="checkbox"
							checked={includeNonCore}
							onChange={(e) => setIncludeNonCore(e.target.checked)}
							className="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-900 accent-sky-400"
						/>
						<span>Labs / Extras</span>
					</label>
				</div>
			</div>

			{/* Schedule list */}
			{activeSlots.length === 0 ? (
				<div className="px-4 py-8 text-center text-xs text-zinc-500">
					No classes on {activeDayName} for this filter.
				</div>
			) : (
				<div className="divide-y divide-zinc-800/60 tabular-nums">
					{activeSlots.map((slot, idx) => {
						const slotKey = `${slot.day}-${slot.time}-${slot.subject}-${idx}`;
						const status = loggedToday[slotKey];
						const meta = [
							slot.hours !== 1 ? `${slot.hours}h` : null,
							slot.batch && !isSharedToken(slot.batch) ? slot.batch : null,
							slot.elective && !isSharedToken(slot.elective) ? slot.elective : null,
						]
							.filter(Boolean)
							.join(' · ');

						return (
							<div
								key={slotKey}
								className="flex items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-zinc-900/40"
							>
								<div className="flex min-w-0 items-baseline gap-3">
									<span className="w-24 shrink-0 font-mono text-[11px] text-zinc-500">
										{slot.time}
									</span>
									<div className="min-w-0">
										<span className="text-sm font-medium text-zinc-100 truncate">
											{slot.subject}
										</span>
										{meta && (
											<span className="ml-2 text-[11px] text-zinc-500">
												{meta}
											</span>
										)}
									</div>
								</div>

								<div className="flex shrink-0 items-center gap-1">
									<button
										type="button"
										onClick={() => handleQuickMark(slotKey, slot, 'present')}
										title="Mark Present"
										className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition ${
											status === 'present'
												? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
												: 'text-zinc-400 hover:bg-zinc-800 hover:text-emerald-300'
										}`}
									>
										<Check className="h-3.5 w-3.5" />
										<span className="hidden sm:inline">P</span>
									</button>
									<button
										type="button"
										onClick={() => handleQuickMark(slotKey, slot, 'absent')}
										title="Mark Absent"
										className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition ${
											status === 'absent'
												? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
												: 'text-zinc-400 hover:bg-zinc-800 hover:text-rose-300'
										}`}
									>
										<X className="h-3.5 w-3.5" />
										<span className="hidden sm:inline">A</span>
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
