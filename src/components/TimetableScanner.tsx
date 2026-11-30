'use client';

import React, { useEffect, useMemo, useState } from 'react';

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

export default function TimetableScanner({ onMarkAttendance }: TimetableScannerProps) {
	const [masterTimetable, setMasterTimetable] = useState<ParsedTimetable>(CLASS_4_TIMETABLE);
	const [selectedDay, setSelectedDay] = useState<string>('Mon');
	const [daySchedule, setDaySchedule] = useState<TimetableSlot[]>([]);
	const [dayGeneratedAt, setDayGeneratedAt] = useState<string | null>('Not generated yet');
	const [selectedBatch, setSelectedBatch] = useState<string>('ALL');
	const [selectedElective, setSelectedElective] = useState<string>('ALL');
	const [includeNonCore, setIncludeNonCore] = useState<boolean>(false);
	const [loggedToday, setLoggedToday] = useState<Record<string, 'present' | 'absent'>>({});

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

	function generateScheduleForDay(
		day: string,
		source: ParsedTimetable = masterTimetable,
		batch: string = selectedBatch,
		elective: string = selectedElective,
		keepNonCore: boolean = includeNonCore
	) {
		setSelectedDay(day);
		const slotsForDay = buildDaySlots(source, day, batch, elective, keepNonCore);
		setDaySchedule(slotsForDay);
		setDayGeneratedAt(
			new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
		);
	}

	useEffect(() => {
		const today = DAY_NAMES[new Date().getDay()];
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
						electives: Array.isArray(parsedSaved.electives) ? parsedSaved.electives : DEFAULT_ELECTIVES,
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
		setDaySchedule([]);
		setDayGeneratedAt('Not generated yet');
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

	function handleLoadClass4Timetable() {
		setMasterTimetable(CLASS_4_TIMETABLE);
		setSelectedBatch('ALL');
		setSelectedElective('ALL');
		setLoggedToday({});
		setDaySchedule([]);
		setDayGeneratedAt('Not generated yet');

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

	function handleQuickMark(slotKey: string, slot: TimetableSlot, status: 'present' | 'absent') {
		setLoggedToday((prev) => ({ ...prev, [slotKey]: status }));
		onMarkAttendance?.(slot.subject, status, slot.hours || 1);
	}

	const activeDayName = FULL_DAY_LABELS[selectedDay] || selectedDay;

	return (
		<section className="rounded-2xl border border-neutral-800 bg-neutral-900/80 p-4 text-neutral-100 shadow-lg space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<div className="flex items-center gap-2 flex-wrap">
						<h2 className="text-base font-semibold tracking-tight">
							Daily Timetable &amp; Day Generator
						</h2>
						<span className="rounded-full bg-emerald-950 border border-emerald-700/50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
							FY B.Tech Class 4 (AI&amp;DS)
						</span>
					</div>
					<p className="text-xs text-neutral-400">
						Pick a day and click Generate to build that day&apos;s schedule and log attendance in 1 tap.
					</p>
				</div>

				<button
					type="button"
					onClick={handleLoadClass4Timetable}
					className="rounded-xl border border-neutral-700 bg-neutral-800 px-3 py-2 text-xs font-medium text-neutral-200 hover:bg-neutral-700 transition"
				>
					Load Sample
				</button>
			</div>

			<div className="space-y-3 border-t border-neutral-800 pt-3">
				<div className="space-y-1.5">
					<div className="flex items-center justify-between text-[11px] text-neutral-400">
						<span>Choose a day and tap Generate:</span>
						{dayGeneratedAt && <span>Status: {dayGeneratedAt}</span>}
					</div>
					<div className="flex gap-1.5 overflow-x-auto pb-1">
						{SHORT_DAYS.map((day) => {
							const isSelected = selectedDay === day;
							return (
								<button
									key={day}
									type="button"
									onClick={() => {
										setSelectedDay(day);
										setDaySchedule([]);
										setDayGeneratedAt('Not generated yet');
									}}
									className={`rounded-lg px-3 py-1.5 text-xs font-medium transition flex items-center gap-1.5 shrink-0 ${
										isSelected
											? 'bg-white text-neutral-950'
											: 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
									}`}
								>
									<span>{FULL_DAY_LABELS[day] || day}</span>
									<span
										className={`rounded-full px-1.5 py-0.2 text-[10px] ${
											isSelected
												? 'bg-neutral-200 text-neutral-900'
												: 'bg-neutral-900 text-neutral-400'
										}`}
									>
										{dayCounts[day] ?? 0}
									</span>
								</button>
							);
						})}
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-3 text-xs">
					<div className="flex items-center gap-1.5 flex-wrap">
						<span className="text-neutral-400">Batch:</span>
						{['ALL', ...batchOptions].map((b) => (
							<button
								key={b}
								type="button"
								onClick={() => {
									setSelectedBatch(b);
									if (dayGeneratedAt && dayGeneratedAt !== 'Not generated yet') {
										setDaySchedule(
											buildDaySlots(
												masterTimetable,
												selectedDay,
												b,
												selectedElective,
												includeNonCore
											)
										);
									}
								}}
								className={`rounded-lg px-2.5 py-1 font-medium transition ${
									selectedBatch === b
										? 'bg-indigo-600 text-white'
										: 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
								}`}
							>
								{b === 'ALL' ? 'All Batches' : b}
							</button>
						))}
					</div>

					<div className="flex items-center gap-1.5 flex-wrap">
						<span className="text-neutral-400">Elective:</span>
						{['ALL', ...electiveOptions].map((el) => (
							<button
								key={el}
								type="button"
								onClick={() => {
									setSelectedElective(el);
									if (dayGeneratedAt && dayGeneratedAt !== 'Not generated yet') {
										setDaySchedule(
											buildDaySlots(
												masterTimetable,
												selectedDay,
												selectedBatch,
												el,
												includeNonCore
											)
										);
									}
								}}
								className={`rounded-lg px-2.5 py-1 font-medium transition ${
									selectedElective === el
										? 'bg-emerald-600 text-white'
										: 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
								}`}
							>
								{el === 'ALL' ? 'Both' : el}
							</button>
						))}
					</div>

					<label className="ml-auto flex items-center gap-1.5 text-neutral-300 cursor-pointer">
						<input
							type="checkbox"
							checked={includeNonCore}
							onChange={(e) => {
								const nextVal = e.target.checked;
								setIncludeNonCore(nextVal);
								if (dayGeneratedAt && dayGeneratedAt !== 'Not generated yet') {
									setDaySchedule(
										buildDaySlots(
											masterTimetable,
											selectedDay,
											selectedBatch,
											selectedElective,
											nextVal
										)
									);
								}
							}}
							className="rounded border-neutral-700"
						/>
						Include Mentoring / Project / Library
					</label>
				</div>

				<div className="flex items-center justify-between gap-2 pt-1">
					<h3 className="text-sm font-semibold text-white">
						{activeDayName}&apos;s Schedule ({daySchedule.length}{' '}
						{daySchedule.length === 1 ? 'slot' : 'slots'})
					</h3>
					<button
						type="button"
						onClick={() => generateScheduleForDay(selectedDay)}
						className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition"
					>
						Generate {activeDayName}
					</button>
				</div>

				{daySchedule.length === 0 ? (
					<div className="rounded-xl border border-dashed border-neutral-700 bg-neutral-950/60 p-4 text-center space-y-2">
						<p className="text-xs text-neutral-300">
							{dayGeneratedAt === 'Not generated yet'
								? `Tap "Generate ${activeDayName}" to build ${activeDayName}'s schedule.`
								: `No scheduled classes for ${activeDayName} under current filters.`}
						</p>
						{dayGeneratedAt === 'Not generated yet' && (
							<button
								type="button"
								onClick={() => generateScheduleForDay(selectedDay)}
								className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition"
							>
								Generate {activeDayName}
							</button>
						)}
					</div>
				) : (
					<div className="space-y-2">
						{daySchedule.map((slot, idx) => {
							const slotKey = `${slot.day}-${slot.time}-${slot.subject}-${idx}`;
							const status = loggedToday[slotKey];
							return (
								<div
									key={slotKey}
									className="flex items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-950/70 px-3 py-2.5"
								>
									<div className="min-w-0">
										<div className="flex items-center gap-2 flex-wrap">
											<span className="text-xs font-mono text-indigo-400">{slot.time}</span>
											<span className="text-sm font-medium text-white truncate">
												{slot.subject}
											</span>
											{slot.hours > 1 && (
												<span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300">
													{slot.hours}h
												</span>
											)}
											{slot.batch && !isSharedToken(slot.batch) && (
												<span className="rounded bg-indigo-950 px-1.5 py-0.5 text-[10px] text-indigo-300">
													{slot.batch}
												</span>
											)}
											{slot.elective && !isSharedToken(slot.elective) && (
												<span className="rounded bg-emerald-950 px-1.5 py-0.5 text-[10px] text-emerald-300">
													{slot.elective}
												</span>
											)}
										</div>
									</div>

									<div className="flex items-center gap-1.5 shrink-0">
										<button
											type="button"
											onClick={() => handleQuickMark(slotKey, slot, 'present')}
											className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
												status === 'present'
													? 'bg-emerald-500 text-neutral-950'
													: 'bg-emerald-950/70 text-emerald-300 hover:bg-emerald-900'
											}`}
										>
											Present
										</button>
										<button
											type="button"
											onClick={() => handleQuickMark(slotKey, slot, 'absent')}
											className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
												status === 'absent'
													? 'bg-rose-500 text-white'
													: 'bg-rose-950/70 text-rose-300 hover:bg-rose-900'
											}`}
										>
											Absent
										</button>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</div>
		</section>
	);
}
