import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

function isCapacitySpike(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  );
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is missing on the server.' },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'Please upload a PDF or image file.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const mimeType = file.type || 'application/pdf';

    const ai = new GoogleGenAI({ apiKey });

    const schemaConfig = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          batches: { type: Type.ARRAY, items: { type: Type.STRING } },
          electives: { type: Type.ARRAY, items: { type: Type.STRING } },
          slots: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                day: { type: Type.STRING },
                time: { type: Type.STRING },
                subject: { type: Type.STRING },
                batch: { type: Type.STRING, nullable: true },
                elective: { type: Type.STRING, nullable: true },
                hours: { type: Type.NUMBER },
                isCore: { type: Type.BOOLEAN },
              },
              required: ['day', 'time', 'subject', 'hours', 'isCore'],
            },
          },
        },
        required: ['batches', 'electives', 'slots'],
      },
    };

    const contents = [
      {
        role: 'user',
        parts: [
          { inlineData: { data: base64Data, mimeType } },
          {
            text:
              'Extract weekly timetable slots (Mon-Sat). Use short days Mon-Sat. ' +
              'Include batches (AIDS 1, AIDS 2, AIDS 3), electives (German, French), ' +
              'multi-hour blocks (hours >= 2), Saturday slots, and isCore: false for Lunch, Break, Mentoring, Library, Project.',
          },
        ],
      },
    ];

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents,
        config: schemaConfig,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!isCapacitySpike(msg)) throw err;
      response = await ai.models.generateContent({
        model: 'gemini-3.7-flash',
        contents,
        config: schemaConfig,
      });
    }

    const text = response.text || '{"batches":[],"electives":[],"slots":[]}';
    return NextResponse.json(JSON.parse(text));
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : 'Failed to parse timetable.';
    if (isCapacitySpike(rawMessage)) {
      return NextResponse.json(
        {
          error:
            'Gemini is temporarily busy right now (503). Wait a moment and tap Scan Timetable again, or try a single-page/cropped image.',
        },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: rawMessage }, { status: 500 });
  }
}

