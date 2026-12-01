import Link from 'next/link';
import TeacherPortal from '@/components/TeacherPortal';

export default function TeacherPage() {
	return (
		<main className="min-h-screen bg-slate-950 text-slate-100">
			<header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur">
				<div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
					<div className="flex items-center gap-3">
						<Link
							href="/"
							className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
						>
							← Student View
						</Link>
						<span className="text-sm font-semibold tracking-tight text-white">
							Clock It
						</span>
					</div>
					<span className="text-xs text-slate-400">
						B.Tech AI &amp; Data Science • Academic Portal
					</span>
				</div>
			</header>

			<div className="mx-auto max-w-5xl px-4 py-6">
				<TeacherPortal />
			</div>
		</main>
	);
}
