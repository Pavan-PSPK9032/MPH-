/**
 * AI helper for the Bible assistant, sermon summaries and transcription.
 * Works with any OpenAI-compatible API. Configure on the server:
 *   AI_API_KEY / OPENAI_API_KEY, AI_BASE_URL, AI_MODEL, AI_TRANSCRIBE_MODEL
 * When no key is set the routes respond 503 — the app never fakes AI output.
 */

const baseUrl = () => (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
const apiKey = () => process.env.AI_API_KEY || process.env.OPENAI_API_KEY || '';

export const aiConfigured = () => Boolean(apiKey());
export const aiModel = () => process.env.AI_MODEL || 'gpt-4o-mini';

export class AiConfigError extends Error {
  constructor(message = 'The AI assistant is not configured on this server.') {
    super(message);
    this.status = 503;
  }
}

async function parseError(res) {
  let detail = '';
  try {
    const data = await res.json();
    detail = data?.error?.message || data?.message || '';
  } catch { /* ignore */ }
  const error = new Error(detail || `AI request failed (${res.status})`);
  error.status = res.status === 429 ? 429 : 502;
  return error;
}

export async function chat(messages, { temperature = 0.4, maxTokens = 700 } = {}) {
  if (!aiConfigured()) throw new AiConfigError();
  const res = await fetch(`${baseUrl()}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey()}` },
    body: JSON.stringify({ model: aiModel(), messages, temperature, max_tokens: maxTokens })
  });
  if (!res.ok) throw await parseError(res);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) {
    const error = new Error('The AI service returned an empty answer.');
    error.status = 502;
    throw error;
  }
  return text;
}

const BIBLE_SYSTEM = [
  'You are a careful Bible study assistant for Maranatha Prayer House.',
  'Answer the question from the Bible. Quote scripture and always give the book, chapter and verse.',
  'Never invent a verse or a quotation. If you are not sure, say so plainly and recommend asking a pastor.',
  'Keep the answer warm, clear and under 200 words. Use short paragraphs. Do not give medical, legal or financial advice.',
  'End with one short sentence of encouragement.'
].join(' ');

export async function bibleAnswer(question) {
  return chat([
    { role: 'system', content: BIBLE_SYSTEM },
    { role: 'user', content: String(question).slice(0, 1500) }
  ], { temperature: 0.3, maxTokens: 500 });
}

const SUMMARY_SYSTEM = [
  'You summarise church sermons for a website.',
  'Return only JSON with this exact shape:',
  '{"summary":"2-3 short paragraphs","keyPoints":["3 to 6 short points"],"references":["Bible references mentioned"],"prayerFocus":"one sentence"}',
  'Use only the text you receive. Do not add facts. If the text is too short, keep the summary short and say so.'
].join(' ');

export async function summarizeSermon({ title, speaker, verse, description, transcript }) {
  const source = [title && `Title: ${title}`, speaker && `Speaker: ${speaker}`, verse && `Passage: ${verse}`,
    description && `Description: ${description}`, transcript && `Transcript:\n${transcript}`]
    .filter(Boolean).join('\n\n').slice(0, 24000);
  const raw = await chat([
    { role: 'system', content: SUMMARY_SYSTEM },
    { role: 'user', content: source }
  ], { temperature: 0.2, maxTokens: 700 });

  const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    return {
      summary: String(parsed.summary || '').trim(),
      keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.map(String).slice(0, 8) : [],
      references: Array.isArray(parsed.references) ? parsed.references.map(String).slice(0, 12) : [],
      prayerFocus: String(parsed.prayerFocus || '').trim()
    };
  } catch {
    return { summary: raw, keyPoints: [], references: [], prayerFocus: '' };
  }
}

export async function transcribeAudio(audioUrl) {
  if (!aiConfigured()) throw new AiConfigError();
  let url;
  try { url = new URL(audioUrl); } catch { throw Object.assign(new Error('A valid audio URL is required'), { status: 400 }); }
  if (!/^https?:$/.test(url.protocol)) throw Object.assign(new Error('Only http(s) audio URLs are accepted'), { status: 400 });

  const audio = await fetch(url.href);
  if (!audio.ok) throw Object.assign(new Error('Could not download the audio file'), { status: 400 });
  const type = audio.headers.get('content-type') || 'audio/mpeg';
  if (!/^audio\/|^video\/|octet-stream/.test(type)) {
    throw Object.assign(new Error('The link does not point to an audio file'), { status: 400 });
  }
  const buffer = Buffer.from(await audio.arrayBuffer());
  if (buffer.length > 24 * 1024 * 1024) {
    throw Object.assign(new Error('Audio files must be smaller than 24 MB'), { status: 400 });
  }
  const form = new FormData();
  form.append('file', new Blob([buffer], { type }), 'sermon-audio');
  form.append('model', process.env.AI_TRANSCRIBE_MODEL || 'whisper-1');
  form.append('response_format', 'json');

  const res = await fetch(`${baseUrl()}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey()}` },
    body: form
  });
  if (!res.ok) throw await parseError(res);
  const data = await res.json();
  const text = String(data?.text || '').trim();
  if (!text) throw Object.assign(new Error('No speech was detected in the audio.'), { status: 422 });
  return text;
}
