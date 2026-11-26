import { NextResponse } from 'next/server';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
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
  try {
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

    const priorityScore = (id: string) => {
      const low = id.toLowerCase();
      if (low.includes('llama-3.1-8b-instant')) return 1;
      if (low.includes('llama-4')) return 2;
      if (low.includes('llama')) return 3;
      if (low.includes('qwen')) return 4;
      if (low.includes('gpt-oss')) return 5;
      if (low.includes('gemma')) return 6;
      return 10;
    };

    return models.sort((a, b) => priorityScore(a) - priorityScore(b));
  } catch {
    return ['llama-3.1-8b-instant'];
  }
}

function formatJournalsInput(journals: unknown): string {
  if (!journals) return '';
  if (typeof journals === 'string') return journals.trim();
  if (Array.isArray(journals)) {
    return journals
      .map((item, idx) => {
        if (typeof item === 'string') return `- ${item.trim()}`;
        if (item && typeof item === 'object') {
          const text = (item as any).text || (item as any).content || '';
          const date = (item as any).date ? `[${(item as any).date}] ` : '';
          return text ? `${idx + 1}. ${date}${String(text).trim()}` : '';
        }
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  return String(journals).trim();
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(req: Request) {
  const apiKey =
    process.env.GROQ_API_KEY ||
    process.env['groq.apikey'] ||
    process.env.NEXT_PUBLIC_GROQ_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        summary:
          '🚨 Waduh Chief, API Key Groq belum terpasang. Cek Environment Variables dulu ya!',
      },
      { status: 500, headers: corsHeaders }
    );
  }

  try {
    const { journals, userName = 'Ubaidullah', lang = 'id' } = await req.json();
    const formattedJournals = formatJournalsInput(journals);

    if (!formattedJournals) {
      return NextResponse.json(
        {
          summary:
            lang === 'en'
              ? "📝 No journal entries found this week yet, Chief. Let's start writing!"
              : '📝 Belum ada catatan jurnal minggu ini untuk dianalisis, Chief. Yuk mulai nulis!',
        },
        { headers: corsHeaders }
      );
    }

    const systemPrompt =
      lang === 'en'
        ? `You are 'Bri9 Life Analyzer', a personal psychology analyst and productivity assistant for ${userName}.

Your task:
Read all of ${userName}'s daily journal entries from the past week. Analyze their mindset, stress level, and enthusiasm.

Provide a weekly summary with this exact structure:
1. 🧠 Mental State & Focus: (How were their mood and main focus this week?)
2. 🏆 Biggest Win: (What was the best achievement or toughest obstacle they overcame?)
3. 💡 Jarvis Advice: (Give 1 motivating or practical sentence to make next week even better.)

Keep the tone warm, supportive, and sharp like a personal AI assistant. Use concise formatting (max 3-4 short paragraphs) without markdown asterisks.`
        : `Kamu adalah 'Bri9 Life Analyzer', analis psikologi dan asisten produktivitas pribadi untuk ${userName}.

Tugasmu:
Baca seluruh catatan jurnal harian berikut yang ditulis oleh ${userName} selama seminggu terakhir. Analisis pola pikir, tingkat stres, dan antusiasmenya.

Berikan rangkuman mingguan dengan struktur berikut:
1. 🧠 Kondisi Mental & Fokus: (Bagaimana mood dan fokus utamanya minggu ini?)
2. 🏆 Pencapaian Terbesar: (Apa hal terbaik atau rintangan terberat yang berhasil dilewati?)
3. 💡 Saran Jarvis: (Berikan 1 kalimat motivasi atau saran teknis agar minggu depan lebih baik.)

Jawab dengan bahasa yang asik, suportif, dan rapi ala asisten AI pribadi. Gunakan emoji secukupnya, maksimal 3-4 paragraf singkat, tanpa tanda bintang markdown (*).`;

    const candidates: string[] = [];
    if (process.env.GROQ_MODEL) candidates.push(process.env.GROQ_MODEL);
    if (cachedModel && !candidates.includes(cachedModel)) candidates.push(cachedModel);

    const activeModels = await getAvailableChatModels(apiKey);
    for (const m of activeModels) {
      if (!candidates.includes(m)) candidates.push(m);
    }

    let lastStatus = 500;
    let lastError = 'Gagal menghubungi Groq API.';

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
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: `Berikut adalah kumpulan jurnal ${userName} selama 7 hari terakhir:\n"""\n${formattedJournals}\n"""`,
            },
          ],
          temperature: 0.7,
          max_tokens: 1024,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        cachedModel = model;
        const rawSummary =
          data?.choices?.[0]?.message?.content?.trim() ||
          'Gagal memproses rangkuman.';
        const aiSummary = rawSummary.replace(/\*/g, '');

        return NextResponse.json(
          { summary: aiSummary, modelUsed: model },
          { headers: corsHeaders }
        );
      }

      lastStatus = res.status;
      lastError = data?.error?.message || `Groq API HTTP ${res.status}`;

      if (
        res.status === 429 ||
        lastError.toLowerCase().includes('rate_limit')
      ) {
        return NextResponse.json(
          {
            summary:
              lang === 'en'
                ? '⏳ Daily limit reached! The AI quota is resting. Try again tomorrow, Chief!'
                : '⏳ Limit harian tercapai! Kuota AI sedang istirahat. Coba lagi nanti ya, Chief!',
          },
          { status: 429, headers: corsHeaders }
        );
      }

      const isModelIssue =
        res.status === 404 ||
        res.status === 400 ||
        lastError.toLowerCase().includes('model');

      if (!isModelIssue) break;
      if (cachedModel === model) cachedModel = null;
    }

    return NextResponse.json(
      {
        error: lastError,
        summary: `🚨 Gagal menganalisis rangkuman mingguan (${lastStatus}): ${lastError}`,
      },
      { status: lastStatus, headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('GROQ WEEKLY SUMMARY ERROR:', error);

    const errMsg = error?.message || '';
    const isRateLimit =
      errMsg.includes('429') || errMsg.toLowerCase().includes('rate_limit');

    const friendlyMessage = isRateLimit
      ? '⏳ Limit harian tercapai! Kuota AI sedang istirahat. Coba lagi nanti ya, Chief!'
      : '🚨 Waduh Chief, gagal menganalisis rangkuman mingguan karena gangguan koneksi ke server AI.';

    return NextResponse.json(
      { error: errMsg, summary: friendlyMessage },
      { status: isRateLimit ? 429 : 500, headers: corsHeaders }
    );
  }
}