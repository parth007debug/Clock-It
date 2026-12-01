'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Sparkles, Check, X } from 'lucide-react';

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
	const [selectedDay, setSelectedDay] = useState<string>('Tue');
	const [selectedBatch, setSelectedBatch] = useState<string>('ALL');
	const [selectedElective, setSelectedElective] = useState<string>('ALL');
	const [includeNonCore, setIncludeNonCore] = useState<boolean>(false);
	const [loggedToday, setLoggedToday] = useState<Record<string, 'present' | 'absent'>>({});
	const [todayCode, setTodayCode] = useState<string>('Mon');

	useEffect(() => {
		const today = DAY_NAMES[new Date().getDay()];
		setTodayCode(today || 'Mon');
		const initialDay = today && today !== 'Sun' ? today : 'Mon';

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

	const dayCounts = useMemo(() => {
		const counts: Record<string, number> = {};
		for (const d of SHORT_DAYS) {
			counts[d] = buildDaySlots(
				masterTimetable,
				d,
				selectedBatch,
				selectedElective,
				includeNonCore
			).length;
		}
		return counts;
	}, [masterTimetable, selectedBatch, selectedElective, includeNonCore]);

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
	const isViewingToday = selectedDay === todayCode;

	return (
		<section className="rounded-3xl border border-white/[0.08] bg-[#0e1320]/90 p-4 sm:p-5 text-slate-100 shadow-xl space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex items-center gap-2.5">
					<div className="flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-400/25 bg-indigo-500/10 text-indigo-300">
						<CalendarDays className="h-4 w-4" />
					</div>
					<div>
						<div className="flex items-center gap-2 flex-wrap">
							<h2 className="text-sm sm:text-base font-bold tracking-tight text-white">
								{isViewingToday ? "Today's Classes" : `${activeDayName} Schedule`}
							</h2>
							<span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
								FY B.Tech AI&amp;DS
							</span>
						</div>
						<p className="text-[11px] text-slate-400">
							Tap Present or Absent to log directly into your subject tracker.
						</p>
					</div>
				</div>

				<button
					type="button"
					onClick={handleResetClass4Timetable}
					className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-indigo-400/35 hover:bg-white/[0.07] hover:text-white"
				>
					<Sparkles className="h-3 w-3 text-indigo-400" />
					<span>Class 4 Default</span>
				</button>
			</div>

			{/* Day Strip */}
			<div className="flex gap-1.5 overflow-x-auto pb-1 tabular-nums">
				{SHORT_DAYS.map((day) => {
					const isSelected = selectedDay === day;
					const isToday = todayCode === day;
					return (
						<button
							key={day}
							type="button"
							onClick={() => setSelectedDay(day)}
							className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition shrink-0 ${
								isSelected
									? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-[0_6px_18px_rgba(99,102,241,0.35)]'
									: 'border border-white/[0.07] bg-[#090d16]/80 text-slate-400 hover:border-white/15 hover:text-white'
							}`}
						>
							<span>{FULL_DAY_LABELS[day] || day}</span>
							{isToday && (
								<span
									className={`h-1.5 w-1.5 rounded-full ${
										isSelected ? 'bg-white' : 'bg-emerald-400'
									}`}
								/>
							)}
							<span
								className={`rounded-full px-1.5 py-0.2 text-[10px] font-mono ${
									isSelected
										? 'bg-white/20 text-white'
										: 'bg-white/[0.05] text-slate-400'
								}`}
							>
								{dayCounts[day] ?? 0}
							</span>
						</button>
					);
				})}
			</div>

			{/* Compact Batch & Elective Pill Strip */}
			<div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.06] pt-3 text-[11px]">
				<div className="flex flex-wrap items-center gap-1.5">
					<span className="text-slate-500 mr-0.5">Batch:</span>
					{['ALL', ...batchOptions].map((b) => (
						<button
							key={b}
							type="button"
							onClick={() => setSelectedBatch(b)}
							className={`rounded-full px-2.5 py-1 font-medium transition ${
								selectedBatch === b
									? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/40'
									: 'bg-[#090d16]/80 text-slate-400 border border-white/[0.06] hover:text-white'
							}`}
						>
							{b === 'ALL' ? 'All' : b}
						</button>
					))}
				</div>

				<div className="flex flex-wrap items-center gap-1.5">
					<span className="text-slate-500 mr-0.5">Elective:</span>
					{['ALL', ...electiveOptions].map((el) => (
						<button
							key={el}
							type="button"
							onClick={() => setSelectedElective(el)}
							className={`rounded-full px-2.5 py-1 font-medium transition ${
								selectedElective === el
									? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
									: 'bg-[#090d16]/80 text-slate-400 border border-white/[0.06] hover:text-white'
							}`}
						>
							{el === 'ALL' ? 'Both' : el}
						</button>
					))}
				</div>

				<label className="inline-flex items-center gap-1.5 text-slate-400 hover:text-slate-200 cursor-pointer">
					<input
						type="checkbox"
						checked={includeNonCore}
						onChange={(e) => setIncludeNonCore(e.target.checked)}
						className="rounded accent-indigo-500"
					/>
					<span>Mentoring / Project / Library</span>
				</label>
			</div>

			{/* Slot List */}
			{activeSlots.length === 0 ? (
				<div className="rounded-2xl border border-dashed border-white/10 bg-[#090d16]/60 p-5 text-center text-xs text-slate-400">
					No classes match these filters on {activeDayName}.
				</div>
			) : (
				<div className="space-y-2 tabular-nums">
					{activeSlots.map((slot, idx) => {
						const slotKey = `${slot.day}-${slot.time}-${slot.subject}-${idx}`;
						const status = loggedToday[slotKey];
						return (
							<div
								key={slotKey}
								className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition ${
									status === 'present'
										? 'border-emerald-400/35 bg-emerald-950/20'
										: status === 'absent'
										? 'border-rose-400/35 bg-rose-950/20'
										: 'border-white/[0.06] bg-[#090d16]/85 hover:border-white/15'
								}`}
							>
								<div className="min-w-0">
									<div className="flex items-center gap-2 flex-wrap">
										<span className="text-xs font-mono text-indigo-300">
											{slot.time}
										</span>
										<span className="text-xs sm:text-sm font-semibold text-white truncate">
											{slot.subject}
										</span>
										{slot.hours > 1 && (
											<span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-mono text-slate-300">
												{slot.hours}h
											</span>
										)}
										{slot.batch && !isSharedToken(slot.batch) && (
											<span className="rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-300">
												{slot.batch}
											</span>
										)}
										{slot.elective && !isSharedToken(slot.elective) && (
											<span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
												{slot.elective}
											</span>
										)}
									</div>
								</div>

								<div className="flex items-center gap-1.5 shrink-0">
									<button
										type="button"
										onClick={() => handleQuickMark(slotKey, slot, 'present')}
										className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-[0.97] ${
											status === 'present'
												? 'bg-emerald-400 text-slate-950 shadow-[0_4px_14px_rgba(52,211,153,0.3)]'
												: 'border border-emerald-400/25 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
										}`}
									>
										<Check className="h-3.5 w-3.5" />
										<span>Present</span>
									</button>
									<button
										type="button"
										onClick={() => handleQuickMark(slotKey, slot, 'absent')}
										className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-[0.97] ${
											status === 'absent'
												? 'bg-rose-500 text-white shadow-[0_4px_14px_rgba(244,63,94,0.3)]'
												: 'border border-rose-400/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
										}`}
									>
										<X className="h-3.5 w-3.5" />
										<span>Absent</span>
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
