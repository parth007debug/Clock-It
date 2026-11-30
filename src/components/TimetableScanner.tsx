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
}

interface TimetableScannerProps {
	onMarkAttendance?: (subjectName: string, status: 'present' | 'absent', hours: number) => void;
}

const STORAGE_KEY = 'clock_it_timetable_v1';
const PREFS_KEY = 'clock_it_timetable_prefs_v1';
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const SAMPLE_TIMETABLE: ParsedTimetable = {
	batches: ['AIDS 1', 'AIDS 2', 'AIDS 3'],
	electives: ['German', 'French'],
	slots: [
		{ day: 'Mon', time: '09:00 - 10:00', subject: 'Discrete Mathematics', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Mon', time: '10:00 - 12:00', subject: 'Digital Logic Design Lab', batch: 'AIDS 1', elective: null, hours: 2, isCore: true },
		{ day: 'Mon', time: '10:00 - 12:00', subject: 'Digital Logic Design Lab', batch: 'AIDS 2', elective: null, hours: 2, isCore: true },
		{ day: 'Mon', time: '10:00 - 12:00', subject: 'Digital Logic Design Lab', batch: 'AIDS 3', elective: null, hours: 2, isCore: true },
		{ day: 'Tue', time: '11:00 - 12:00', subject: 'German', batch: null, elective: 'German', hours: 1, isCore: true },
		{ day: 'Tue', time: '11:00 - 12:00', subject: 'French', batch: null, elective: 'French', hours: 1, isCore: true },
		{ day: 'Wed', time: '09:30 - 10:30', subject: 'Engineering Mathematics', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Thu', time: '10:00 - 11:00', subject: 'Engineering Physics', batch: null, elective: null, hours: 1, isCore: true },
		{ day: 'Fri', time: '02:00 - 04:00', subject: 'Mini Project / Mentoring', batch: null, elective: null, hours: 2, isCore: false },
		{ day: 'Sat', time: '09:00 - 10:00', subject: 'Technical & Professional Communication', batch: null, elective: null, hours: 1, isCore: true },
	],
};

function normalizeDay(value: string | undefined | null): string {
	return (value || '').trim().slice(0, 3).toLowerCase();
}

function normalizeToken(value: string | undefined | null): string {
	return (value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function isSharedToken(value: string | undefined | null): boolean {
	const norm = normalizeToken(value);
	return (
		!norm ||
		norm === 'all' ||
		norm === 'all batches' ||
		norm === 'both' ||
		norm === 'none' ||
		norm === 'null'
	);
}

export default function TimetableScanner({ onMarkAttendance }: TimetableScannerProps) {
	const [timetable, setTimetable] = useState<ParsedTimetable | null>(null);
	const [selectedBatch, setSelectedBatch] = useState<string>('ALL');
	const [selectedElective, setSelectedElective] = useState<string>('ALL');
	const [includeNonCore, setIncludeNonCore] = useState<boolean>(true);
	const [selectedDay, setSelectedDay] = useState<string>('Mon');
	const [loggedToday, setLoggedToday] = useState<Record<string, 'present' | 'absent'>>({});
	const [uploading, setUploading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		const today = DAY_NAMES[new Date().getDay()];
		if (today && today !== 'Sun') {
			setSelectedDay(today);
		}

		try {
			const saved = localStorage.getItem(STORAGE_KEY);
			if (saved) {
				const parsedSaved = JSON.parse(saved) as ParsedTimetable;
				if (Array.isArray(parsedSaved?.slots)) {
					setTimetable({
						batches: Array.isArray(parsedSaved.batches) ? parsedSaved.batches : [],
						electives: Array.isArray(parsedSaved.electives) ? parsedSaved.electives : [],
						slots: parsedSaved.slots,
					});
				}
			}

			const savedPrefs = localStorage.getItem(PREFS_KEY);
			if (savedPrefs) {
				const prefs = JSON.parse(savedPrefs);
				if (typeof prefs.selectedBatch === 'string') setSelectedBatch(prefs.selectedBatch);
				if (typeof prefs.selectedElective === 'string') setSelectedElective(prefs.selectedElective);
				if (typeof prefs.includeNonCore === 'boolean') setIncludeNonCore(prefs.includeNonCore);
			}
		} catch {
			// Ignore storage errors
		}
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

	function applyTimetableData(parsed: ParsedTimetable) {
		setTimetable(parsed);
		setError(null);
		setSelectedBatch('ALL');
		setSelectedElective('ALL');
		setLoggedToday({});

		const firstDayWithSlots = SHORT_DAYS.find((d) =>
			parsed.slots.some((s) => normalizeDay(s.day) === normalizeDay(d))
		);
		if (firstDayWithSlots) {
			setSelectedDay(firstDayWithSlots);
		}

		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
		} catch {
			// Ignore storage errors
		}
	}

	async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
		const file = e.target.files?.[0];
		if (!file) return;

		setError(null);
		setUploading(true);

		try {
			const formData = new FormData();
			formData.append('file', file);

			const res = await fetch('/api/parse-timetable', {
				method: 'POST',
				body: formData,
			});

			const rawText = await res.text();
			let data: { error?: string } & Partial<ParsedTimetable> = {};
			try {
				data = rawText ? JSON.parse(rawText) : {};
			} catch {
				throw new Error(
					rawText.slice(0, 140) || `Server returned non-JSON response (status ${res.status}).`
				);
			}

			if (!res.ok) {
				throw new Error(data.error || `Could not parse timetable (status ${res.status}).`);
			}

			const parsed: ParsedTimetable = {
				batches: Array.isArray(data.batches) ? data.batches.filter(Boolean) : [],
				electives: Array.isArray(data.electives) ? data.electives.filter(Boolean) : [],
				slots: Array.isArray(data.slots) ? data.slots : [],
			};

			applyTimetableData(parsed);
		} catch (err: unknown) {
			const raw = err instanceof Error ? err.message : 'Failed to scan timetable.';
			const friendly =
				raw.toLowerCase().includes('failed to fetch') || raw.toLowerCase().includes('network')
					? 'Connection interrupted while uploading. Check your network, try a smaller/cropped image, or tap Load Sample to test the schedule.'
					: raw;
			setError(friendly);
		} finally {
			setUploading(false);
			e.target.value = '';
		}
	}

	function handleLoadSample() {
		applyTimetableData(SAMPLE_TIMETABLE);
	}

	function handleClearTimetable() {
		setTimetable(null);
		setError(null);
		setSelectedBatch('ALL');
		setSelectedElective('ALL');
		setLoggedToday({});
		try {
			localStorage.removeItem(STORAGE_KEY);
		} catch {
			// Ignore storage errors
		}
	}

	const filteredDaySlots = useMemo(() => {
		if (!timetable?.slots) return [];
		const targetDay = normalizeDay(selectedDay);
		const targetBatch = normalizeToken(selectedBatch);
		const targetElective = normalizeToken(selectedElective);

		return timetable.slots.filter((slot) => {
			if (normalizeDay(slot.day) !== targetDay) return false;
			if (!includeNonCore && slot.isCore === false) return false;

			if (selectedBatch !== 'ALL' && !isSharedToken(slot.batch)) {
				if (normalizeToken(slot.batch) !== targetBatch) return false;
			}

			if (selectedElective !== 'ALL' && !isSharedToken(slot.elective)) {
				if (normalizeToken(slot.elective) !== targetElective) return false;
			}

			return true;
		});
	}, [timetable, selectedDay, includeNonCore, selectedBatch, selectedElective]);

	function handleQuickMark(slotKey: string, slot: TimetableSlot, status: 'present' | 'absent') {
		setLoggedToday((prev) => ({ ...prev, [slotKey]: status }));
		onMarkAttendance?.(slot.subject, status, slot.hours || 1);
	}

	return (
		<section className="rounded-2xl border border-neutral-800 bg-neutral-900/80 p-4 text-neutral-100 shadow-lg space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 className="text-base font-semibold tracking-tight">
						AI Timetable Scanner &amp; Daily Auto-Schedule
					</h2>
					<p className="text-xs text-neutral-400">
						Upload weekly PDF or image to generate daily classes with 1-tap Present / Absent.
					</p>
				</div>

				<div className="flex items-center gap-2 flex-wrap">
					<button
						type="button"
						onClick={handleLoadSample}
						className="rounded-xl border border-neutral-700 bg-neutral-800 px-3 py-2 text-xs font-medium text-neutral-200 hover:bg-neutral-700 transition"
					>
						Load Sample
					</button>

					{timetable && (
						<button
							type="button"
							onClick={handleClearTimetable}
							className="rounded-xl border border-neutral-700 bg-neutral-800 px-3 py-2 text-xs font-medium text-neutral-300 hover:bg-neutral-700 transition"
						>
							Clear
						</button>
					)}

					<label className="cursor-pointer rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 transition">
						{uploading ? 'Scanning...' : timetable ? 'Re-scan Timetable' : 'Scan Timetable (PDF / Img)'}
						<input
							type="file"
							accept="application/pdf,image/*"
							onChange={handleFileChange}
							disabled={uploading}
							className="hidden"
						/>
					</label>
				</div>
			</div>

			{error && (
				<div className="rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
					{error}
				</div>
			)}

			{timetable && (
				<div className="space-y-3 border-t border-neutral-800 pt-3">
					<div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
						<span>
							Total parsed slots: <strong className="text-neutral-200">{timetable.slots.length}</strong>
						</span>
						<button
							type="button"
							onClick={() => {
								setSelectedBatch('ALL');
								setSelectedElective('ALL');
								setIncludeNonCore(true);
							}}
							className="text-indigo-400 hover:text-indigo-300 underline"
						>
							Reset filters
						</button>
					</div>

					<div className="flex flex-wrap items-center gap-3 text-xs">
						{timetable.batches?.length > 0 && (
							<div className="flex items-center gap-1.5 flex-wrap">
								<span className="text-neutral-400">Batch:</span>
								{['ALL', ...timetable.batches].map((b) => (
									<button
										key={b}
										type="button"
										onClick={() => setSelectedBatch(b)}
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
						)}

						{timetable.electives?.length > 0 && (
							<div className="flex items-center gap-1.5 flex-wrap">
								<span className="text-neutral-400">Elective:</span>
								{['ALL', ...timetable.electives].map((el) => (
									<button
										key={el}
										type="button"
										onClick={() => setSelectedElective(el)}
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
						)}

						<label className="ml-auto flex items-center gap-1.5 text-neutral-300 cursor-pointer">
							<input
								type="checkbox"
								checked={includeNonCore}
								onChange={(e) => setIncludeNonCore(e.target.checked)}
								className="rounded border-neutral-700"
							/>
							Include Mentoring / Library / Friday Project
						</label>
					</div>

					<div className="flex gap-1.5 overflow-x-auto pb-1">
						{SHORT_DAYS.map((day) => (
							<button
								key={day}
								type="button"
								onClick={() => setSelectedDay(day)}
								className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
									selectedDay === day
										? 'bg-white text-neutral-950'
										: 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
								}`}
							>
								{day}
							</button>
						))}
					</div>

					{filteredDaySlots.length === 0 ? (
						<p className="text-xs text-neutral-400 py-2">
							No scheduled slots for {selectedDay} under current filters.
						</p>
					) : (
						<div className="space-y-2">
							{filteredDaySlots.map((slot, idx) => {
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
			)}
		</section>
	);
}

