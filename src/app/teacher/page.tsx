import Link from 'next/link';
import TeacherPortal from '@/components/TeacherPortal';

export default function TeacherPage() {
	return (
		<main className="relative min-h-screen bg-[#080b12] text-slate-100 selection:bg-indigo-500/30 selection:text-indigo-200">
			<div
				aria-hidden="true"
				className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.14),transparent_70%)]"
			/>

			<header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#080b12]/80 backdrop-blur-xl">
				<div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
					<div className="flex items-center gap-3">
						<Link
							href="/"
							className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-300 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 hover:text-white"
						>
							<span aria-hidden="true">←</span>
							<span>Student View</span>
						</Link>

						<div className="flex items-center gap-2">
							<span className="h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.8)]" />
							<span className="text-sm font-semibold tracking-tight text-white">
								Clock It
							</span>
						</div>
					</div>

					<span className="hidden sm:inline-flex items-center rounded-full border border-white/[0.07] bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-slate-400">
						B.Tech AI &amp; Data Science • Academic Portal
					</span>
				</div>
			</header>

			<div className="relative z-10 mx-auto max-w-5xl px-4 py-6 pb-28 sm:px-6">
				<TeacherPortal />
			</div>
		</main>
	);
}
