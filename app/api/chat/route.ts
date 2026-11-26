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
    const { text, userName, lang } = await req.json();

    const apiKey =
      process.env.GROQ_API_KEY ||
      process.env['groq.apikey'] ||
      process.env.NEXT_PUBLIC_GROQ_API_KEY;

    if (!apiKey) {
      const msg = 'GROQ_API_KEY belum terbaca di .env.local atau Environment Variables Vercel.';
      return NextResponse.json(
        { error: msg, insight: `🚨 ${msg}` },
        { status: 500, headers: corsHeaders }
      );
    }

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'system',
            content: `Kamu adalah Bri9 AI Coach untuk ${userName || 'Chief'}. Balas dengan gaya santai, hangat, suportif, dan singkat (maksimal 3-4 kalimat) dalam bahasa ${lang === 'en' ? 'Inggris' : 'Indonesia'} tanpa tanda bintang markdown.`,
          },
          {
            role: 'user',
            content: text,
          },
        ],
        temperature: 0.7,
        max_tokens: 300,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      const errMsg = data?.error?.message || `Groq API HTTP ${res.status}`;
      return NextResponse.json(
        { error: errMsg, insight: `🚨 Groq Error (${res.status}): ${errMsg}` },
        { status: res.status, headers: corsHeaders }
      );
    }

    const insight =
      data?.choices?.[0]?.message?.content?.trim() ||
      'Maaf, AI belum menghasilkan jawaban.';

    return NextResponse.json({ insight }, { headers: corsHeaders });
  } catch (error: any) {
    const errMsg = error?.message || 'Unknown error';
    return NextResponse.json(
      { error: errMsg, insight: `🚨 Internal Error: ${errMsg}` },
      { status: 500, headers: corsHeaders }
    );
  }
}