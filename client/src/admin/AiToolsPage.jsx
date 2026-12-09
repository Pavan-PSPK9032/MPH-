import { useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { EmptyState, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useToast } from '../store/toast';

export default function AiToolsPage() {
  const [status, setStatus] = useState(null);
  const [sermons, setSermons] = useState([]);
  const [sermonId, setSermonId] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [transcript, setTranscript] = useState('');
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const push = useToast((s) => s.push);

  useEffect(() => {
    api.get('/admin/ai/status').then(setStatus).catch(() => setStatus({ configured: false }));
    api.get('/admin/sermons?limit=100&sort=-date').then((r) => setSermons(r.data)).catch(() => {});
  }, []);

  const sermon = sermons.find((s) => s._id === sermonId) || null;

  useEffect(() => { setTranscript(sermon?.transcript || ''); setAudioUrl(sermon?.audioUrl || ''); setResult(null); }, [sermonId]);

  const summarize = async () => {
    if (!sermonId) return push('Choose a sermon first', 'error');
    setBusy('summary');
    try {
      const res = await api.post('/admin/ai/summarize', { sermonId, text: transcript || undefined });
      setResult(res);
      push('Sermon summary saved');
      const r = await api.get('/admin/sermons?limit=100&sort=-date'); setSermons(r.data);
    } catch (err) { push(err.message, 'error'); } finally { setBusy(''); }
  };

  const transcribe = async () => {
    if (!audioUrl) return push('Add an audio URL first', 'error');
    setBusy('audio');
    try {
      const res = await api.post('/admin/ai/transcribe', { audioUrl, sermonId: sermonId || undefined, save: Boolean(sermonId) });
      setTranscript(res.transcript);
      push(`Transcript ready (${res.characters.toLocaleString()} characters)${res.savedToSermon ? ' and saved' : ''}`);
    } catch (err) { push(err.message, 'error'); } finally { setBusy(''); }
  };

  const saveTranscript = async () => {
    if (!sermonId) return;
    setBusy('save');
    try {
      await api.patch(`/admin/sermons/${sermonId}`, { transcript });
      push('Transcript saved');
    } catch (err) { push(err.message, 'error'); } finally { setBusy(''); }
  };

  const askBible = async (e) => {
    e.preventDefault();
    setBusy('bible'); setAnswer('');
    try {
      const res = await api.post('/admin/ai/bible', { question });
      setAnswer(res.answer);
    } catch (err) { push(err.message, 'error'); } finally { setBusy(''); }
  };

  if (!status) return <div className="flex h-64 items-center justify-center"><Spinner size={28} /></div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-600"><Icon name="Sparkles" size={20} /></span>
        <div><h1 className="font-display text-3xl">AI Tools</h1><p className="text-xs text-slate-500 dark:text-slate-400">Sermon summaries, audio transcripts and a Bible study assistant.</p></div>
      </div>

      {!status.configured && (
        <div className="rounded-xl border border-amber-300/40 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100">
          <p className="font-semibold">AI is not configured</p>
          <p className="mt-1 text-xs">Add an API key on the server: <code className="font-mono">AI_API_KEY</code> (and optionally <code className="font-mono">AI_BASE_URL</code> and <code className="font-mono">AI_MODEL</code>). The tools stay disabled until then. No content is generated when the key is missing.</p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]">
          <h2 className="text-sm font-semibold">Summarise a sermon</h2>
          <div className="mt-3 space-y-3">
            <select value={sermonId} onChange={(e) => setSermonId(e.target.value)} className="admin-input">
              <option value="">Choose a sermon</option>
              {sermons.map((s) => <option key={s._id} value={s._id}>{s.title}{s.date ? ` — ${new Date(s.date).toLocaleDateString()}` : ''}</option>)}
            </select>
            {!sermons.length && <p className="text-xs text-slate-500">No sermons yet. Add one in Sermons first.</p>}
            {sermon && <p className="text-xs text-slate-500">{sermon.speaker} · {sermon.verse || 'No passage set'}</p>}
            <label className="block"><span className="admin-label">Transcript or notes (optional)</span><textarea rows={7} value={transcript} onChange={(e) => setTranscript(e.target.value)} className="admin-input" placeholder="Paste the sermon transcript here, or transcribe the audio below." /></label>
            <div className="flex flex-wrap gap-2">
              <button onClick={summarize} disabled={!status.configured || busy === 'summary' || !sermonId} className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-900 disabled:opacity-50">{busy === 'summary' ? <Spinner size={15} /> : <Icon name="Sparkles" size={16} />} Summarise & save</button>
              <button onClick={saveTranscript} disabled={!sermonId || busy === 'save'} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm disabled:opacity-50 dark:border-white/10">{busy === 'save' ? <Spinner size={15} /> : <Icon name="Check" size={16} />} Save transcript</button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]">
          <h2 className="text-sm font-semibold">Audio transcription</h2>
          <p className="mt-1 text-xs text-slate-500">Use a Cloudinary or other public audio URL. Files must be under 24 MB.</p>
          <div className="mt-3 space-y-3">
            <input value={audioUrl} onChange={(e) => setAudioUrl(e.target.value)} placeholder="https://res.cloudinary.com/.../sermon.mp3" className="admin-input" />
            <button onClick={transcribe} disabled={!status.configured || busy === 'audio' || !audioUrl} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm disabled:opacity-50 dark:border-white/10">{busy === 'audio' ? <Spinner size={15} /> : <Icon name="Volume2" size={16} />} Transcribe audio</button>
            {!sermonId && <p className="text-xs text-slate-500">Choose a sermon above to save the transcript to it.</p>}
          </div>
          {result && (
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm dark:bg-white/5">
              <p className="font-semibold">Summary</p>
              <p className="mt-2 whitespace-pre-line text-xs text-slate-600 dark:text-slate-300">{result.summary}</p>
              {result.keyPoints?.length ? <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">{result.keyPoints.map((p, i) => <li key={i}>{p}</li>)}</ul> : null}
              {result.references?.length ? <p className="mt-3 text-xs text-slate-500">References: {result.references.join(', ')}</p> : null}
            </div>
          )}
        </div>
      </div>

      <form onSubmit={askBible} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]">
        <h2 className="text-sm font-semibold">Bible assistant</h2>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask a Bible question..." className="admin-input flex-1" />
          <button disabled={!status.configured || busy === 'bible'} className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-slate-900">{busy === 'bible' ? <Spinner size={15} /> : <Icon name="Send" size={15} />} Ask</button>
        </div>
        {answer && <p className="mt-4 whitespace-pre-line rounded-xl bg-slate-50 p-4 text-sm dark:bg-white/5">{answer}</p>}
      </form>

      {!status.configured && <EmptyState title="Waiting for an AI key" message="Add AI_API_KEY in the server environment. The app will not invent answers without it." icon="Sparkles" />}
    </div>
  );
}
