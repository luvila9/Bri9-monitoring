import { NextResponse } from 'next/server';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    const { text, userName } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { insight: '🚨 GEMINI_API_KEY belum terpasang di Vercel Environment Variables.' },
        { status: 500, headers: corsHeaders }
      );
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Kamu adalah Bri9 AI Coach untuk ${userName || 'Chief'}. Balas dengan gaya santai, suportif, dan singkat dalam bahasa yang sama dengan pesan ini: "${text}"`,
                },
              ],
            },
          ],
        }),
      }
    );

    const data = await res.json();

    if (!res.ok) {
      console.error('Gemini API Error:', data);
      const errMsg = data?.error?.message || `HTTP ${res.status}`;
      return NextResponse.json(
        { insight: `🚨 Gemini API Error (${res.status}): ${errMsg}` },
        { status: res.status, headers: corsHeaders }
      );
    }

    const insight =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'Maaf, AI belum menghasilkan jawaban.';

    return NextResponse.json({ insight }, { headers: corsHeaders });
  } catch (error: any) {
    console.error('Internal Route Error:', error);
    return NextResponse.json(
      { insight: `🚨 Gangguan internal: ${error?.message || 'Unknown error'}` },
      { status: 500, headers: corsHeaders }
    );
  }
}