import { NextRequest, NextResponse } from 'next/server';

const COOKIE_NAME = 'clock_it_teacher_session';

export async function GET(req: NextRequest) {
	const session = req.cookies.get(COOKIE_NAME)?.value;
	if (!session) {
		return NextResponse.json({ authenticated: false });
	}

	try {
		const parsed = JSON.parse(Buffer.from(session, 'base64').toString('utf8'));
		if (parsed?.authenticated && parsed?.teacherName) {
			return NextResponse.json({
				authenticated: true,
				teacherName: parsed.teacherName,
				teacherEmail: parsed.teacherEmail || '',
			});
		}
	} catch {
		// Invalid cookie payload
	}

	return NextResponse.json({ authenticated: false });
}

export async function POST(req: NextRequest) {
	try {
		const body = await req.json();
		const teacherName = String(body?.teacherName || '').trim();
		const teacherEmail = String(body?.teacherEmail || '').trim();
		const accessCode = String(body?.accessCode || '').trim();

		const expectedCode = process.env.TEACHER_PORTAL_PIN || 'AIDSTEACH26';

		if (!teacherName) {
			return NextResponse.json(
				{ error: 'Please enter your faculty name.' },
				{ status: 400 }
			);
		}

		if (accessCode !== expectedCode) {
			return NextResponse.json(
				{ error: 'Invalid faculty access code.' },
				{ status: 401 }
			);
		}

		const payload = Buffer.from(
			JSON.stringify({
				authenticated: true,
				teacherName,
				teacherEmail,
				signedInAt: new Date().toISOString(),
			})
		).toString('base64');

		const response = NextResponse.json({
			authenticated: true,
			teacherName,
			teacherEmail,
		});

		response.cookies.set(COOKIE_NAME, payload, {
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
			path: '/',
			maxAge: 60 * 60 * 12,
		});

		return response;
	} catch {
		return NextResponse.json(
			{ error: 'Could not verify teacher sign-in.' },
			{ status: 500 }
		);
	}
}

export async function DELETE() {
	const response = NextResponse.json({ authenticated: false });
	response.cookies.set(COOKIE_NAME, '', {
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		path: '/',
		maxAge: 0,
	});
	return response;
}

