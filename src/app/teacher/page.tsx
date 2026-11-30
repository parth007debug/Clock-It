import Link from 'next/link';
import TeacherPortal from '@/components/TeacherPortal';

export default function TeacherPage() {
	return (
		<main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-6">
			<div className="mx-auto max-w-4xl space-y-4">
				<div className="flex items-center justify-between">
					<Link
						href="/"
						className="text-xs text-slate-400 hover:text-white transition"
					>
						← Back to Student View
					</Link>
					<span className="text-[11px] text-slate-500">
						Clock It • Faculty Portal
					</span>
				</div>

				<TeacherPortal />
			</div>
		</main>
	);
}

