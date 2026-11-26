import { NextResponse } from 'next/server';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

let cachedModel: string | null = null;

const NON_CHAT_KEYWORDS = [
  'whisper',
  'tts',
  'playai',
  'orpheus',
  'guard',
  'safeguard',
  'shield',
  'moderation',
  'embed',
  'rerank',
  'transcribe',
  'speech',
  'audio',
];

async function getAvailableChatModels(apiKey: string): Promise<string[]> {
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  if (!res.ok) return ['llama-3.1-8b-instant'];

  const json = await res.json();
  const models: string[] = (json?.data || [])
    .filter((m: any) => {
      if (!m?.id || m.active === false) return false;
      const id = String(m.id).toLowerCase();
      return !NON_CHAT_KEYWORDS.some((kw) => id.includes(kw));
    })
    .map((m: any) => String(m.id));

  // Prioritaskan model chat umum yang cepat & bagus untuk Bahasa Indonesia
  const priorityScore = (id: string) => {
    const low = id.toLowerCase();
    if (low.includes('llama-3.1-8b-instant')) return 1;
    if (low.includes('llama-4')) return 2;
    if (low.includes('llama')) return 3;
    if (low.includes('qwen')) return 4;
    if (low.includes('gpt-oss')) return 5;
    if (low.includes('gemma')) return 6;
    if (low.includes('deepseek')) return 7;
    return 10;
  };

  return models.sort((a, b) => priorityScore(a) - priorityScore(b));
}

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

    // Susun daftar kandidat model (prioritaskan env GROQ_MODEL / cache, lalu daftar aktif dari Groq)
    const candidates: string[] = [];
    if (process.env.GROQ_MODEL) candidates.push(process.env.GROQ_MODEL);
    if (cachedModel && !candidates.includes(cachedModel)) candidates.push(cachedModel);

    const activeModels = await getAvailableChatModels(apiKey);
    for (const m of activeModels) {
      if (!candidates.includes(m)) candidates.push(m);
    }

    if (candidates.length === 0) {
      const msg = 'Tidak ada model chat Groq yang aktif di akun ini.';
      return NextResponse.json(
        { error: msg, insight: `🚨 ${msg}` },
        { status: 500, headers: corsHeaders }
      );
    }

    let lastError = 'Gagal menghubungi Groq API.';
    let lastStatus = 500;

    // Coba maksimal 3 model teratas jika model pertama tidak didukung/dibatasi
    for (const model of candidates.slice(0, 3)) {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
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

      if (res.ok) {
        cachedModel = model;
        const insight =
          data?.choices?.[0]?.message?.content?.trim() ||
          'Maaf, AI belum menghasilkan jawaban.';
        return NextResponse.json({ insight, modelUsed: model }, { headers: corsHeaders });
      }

      lastStatus = res.status;
      lastError = data?.error?.message || `Groq API HTTP ${res.status}`;

      // Jika error terkait model (tidak ada / deprecated / tanpa akses), lanjut ke kandidat berikutnya
      const isModelIssue =
        res.status === 404 ||
        res.status === 400 ||
        lastError.toLowerCase().includes('model');

      if (!isModelIssue) break;
      if (cachedModel === model) cachedModel = null;
    }

    return NextResponse.json(
      { error: lastError, insight: `🚨 Groq Error (${lastStatus}): ${lastError}` },
      { status: lastStatus, headers: corsHeaders }
    );
  } catch (error: any) {
    const errMsg = error?.message || 'Unknown error';
    return NextResponse.json(
      { error: errMsg, insight: `🚨 Internal Error: ${errMsg}` },
      { status: 500, headers: corsHeaders }
    );
  }
}