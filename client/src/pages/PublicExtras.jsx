import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { Reveal, EmptyState, Spinner } from '../components/ui';
import { usePublicList } from '../components/SectionRenderer';
import { useSite } from '../context/SiteContext';
import { api } from '../lib/api';
import { useMember } from '../store/member';

function Hero({ eyebrow, title, description, image }) {
  const { settings } = useSite();
  return (
    <section className="relative overflow-hidden py-24 sm:py-32">
      <img src={image || settings.heroImage || ''} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-slate-950/75" />
      <Reveal className="relative mx-auto max-w-4xl px-5 text-center text-white sm:px-8">
        <span className="eyebrow !text-amber-200">{eyebrow}</span>
        <h1 className="mt-5 font-display text-4xl sm:text-6xl">{title}</h1>
        {description && <p className="mx-auto mt-5 max-w-2xl text-white/75">{description}</p>}
      </Reveal>
    </section>
  );
}

/* ------------------------------ Services ------------------------------ */
export function Services() {
  const { data, loading } = usePublicList('services', 'limit=20&sort=order');
  const [live, setLive] = useState(null);

  useEffect(() => {
    api.get('/public/live').then(setLive).catch(() => setLive({ enabled: false }));
  }, []);

  const liveId = useMemo(() => {
    if (!live?.enabled) return '';
    if (live.videoId) return live.videoId;
    return '';
  }, [live]);

  return (
    <>
      <Hero eyebrow="Gather With Us" title="Services & Live Worship" description="Every week we gather to worship, pray and learn from God’s Word. There is a seat for you." />
      <section className="section">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mb-10 max-w-2xl">
            <span className="eyebrow">Weekly Rhythm</span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl">Our service times</h2>
            <p className="mt-3 text-muted">Come early for coffee. Children’s church runs during the Sunday services.</p>
          </div>
          {loading ? <div className="grid gap-6 md:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton h-56" />)}</div>
            : data.length ? <div className="grid gap-6 md:grid-cols-3">{data.map((s, i) => (
              <Reveal key={s._id} delay={i * 0.06}>
                <div className="card h-full p-7">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-[0.68rem] font-bold uppercase tracking-wider text-primary">{s.day}</span>
                    <Icon name="CalendarDays" className="text-primary" size={20} />
                  </div>
                  <h3 className="mt-5 font-display text-2xl">{s.name}</h3>
                  <p className="mt-2 flex items-center gap-2 text-sm text-muted"><Icon name="Clock" size={15} /> {s.time}</p>
                  {s.location && <p className="mt-1 flex items-center gap-2 text-sm text-muted"><Icon name="MapPin" size={15} /> {s.location}</p>}
                  {s.description && <p className="mt-4 text-sm leading-relaxed text-muted">{s.description}</p>}
                  {s.special && <p className="mt-4 rounded-lg bg-primary/8 px-3 py-2 text-xs text-primary">{s.special}</p>}
                </div>
              </Reveal>
            ))}</div> : <EmptyState title="No services listed" message="Service times will appear once added in the admin panel." icon="Calendar" />}
        </div>
      </section>

      <section className="section bg-[color-mix(in_srgb,var(--secondary)_35%,transparent)]">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <div className="mb-8 text-center">
            <span className="eyebrow">Live</span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl">Worship from home</h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted">{live?.note || 'Join our Sunday service live on YouTube.'}</p>
          </div>
          {liveId ? (
            <div className="aspect-video overflow-hidden rounded-[var(--radius)] bg-slate-900 shadow-2xl">
              <iframe className="h-full w-full" src={`https://www.youtube.com/embed/${liveId}`} title="Live service" allow="autoplay; encrypted-media" allowFullScreen />
            </div>
          ) : live?.enabled && live.channelId ? (
            <div className="aspect-video overflow-hidden rounded-[var(--radius)] bg-slate-900 shadow-2xl">
              <iframe className="h-full w-full" src={`https://www.youtube.com/embed/live_stream?channel=${live.channelId}`} title="Live service" allow="autoplay; encrypted-media" allowFullScreen />
            </div>
          ) : (
            <div className="card p-8 text-center">
              <Icon name="Video" size={30} className="mx-auto text-primary" />
              <h3 className="mt-3 font-display text-xl">Live stream is not connected yet</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm text-muted">An administrator can add the YouTube channel or video in the server environment to show the live service here.</p>
              <Link to="/contact" className="btn btn-outline mt-5">Ask for the link</Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

/* ------------------------------ Donations ----------------------------- */
const PRESETS = [25, 50, 100, 250];

export function Donations() {
  const [giving, setGiving] = useState(null);
  const [form, setForm] = useState({ amount: '50', purpose: 'General fund', donorName: '', email: '', phone: '', method: 'card', anonymous: false });
  const [status, setStatus] = useState({ busy: false, message: '', error: false, reference: '', bankDetails: '' });
  const [lookup, setLookup] = useState('');
  const [receipt, setReceipt] = useState(null);
  const params = useSearchParams()[0];

  useEffect(() => {
    api.get('/public/giving').then((data) => {
      setGiving(data);
      setForm((f) => ({ ...f, method: data.cardEnabled ? 'card' : 'bank' }));
    }).catch(() => setGiving({ enabled: false, cardEnabled: false }));
  }, []);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setStatus({ busy: true, message: '', error: false, reference: '', bankDetails: '' });
    try {
      const res = await api.post('/public/donations', { ...form, amount: Number(form.amount) });
      if (res.checkoutUrl) { window.location.href = res.checkoutUrl; return; }
      setStatus({ busy: false, message: res.message, error: false, reference: res.reference, bankDetails: res.bankDetails || giving?.bankDetails || '' });
    } catch (err) {
      setStatus({ busy: false, message: err.message, error: true, reference: err.data?.reference || '', bankDetails: '' });
    }
  };

  const findReceipt = async (e) => {
    e.preventDefault();
    try {
      const res = await api.get(`/public/donations/${encodeURIComponent(lookup.trim())}`);
      setReceipt(res);
    } catch (err) {
      setReceipt({ error: err.message });
    }
  };

  return (
    <>
      <Hero eyebrow="Generosity" title="Give With Joy" description="Your giving supports worship, care for families and outreach in our city and beyond." />
      <section className="section">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 sm:px-8 lg:grid-cols-[1.15fr_1fr]">
          <div className="card p-7 sm:p-9">
            {!giving ? <div className="flex h-72 items-center justify-center"><Spinner size={26} /></div>
              : giving.enabled === false ? <EmptyState title="Online giving is closed" message="Please contact the church office for giving options." icon="Gift" />
                : (
                  <form onSubmit={submit} className="space-y-5">
                    <div>
                      <span className="admin-label">Amount ({String(giving.currency || 'usd').toUpperCase()})</span>
                      <div className="mb-3 flex flex-wrap gap-2">
                        {PRESETS.map((value) => <button type="button" key={value} onClick={() => set('amount', String(value))} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${Number(form.amount) === value ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_12%,transparent)] text-muted'}`}>${value}</button>)}
                      </div>
                      <input required type="number" min={giving.minimum || 1} step="0.01" value={form.amount} onChange={(e) => set('amount', e.target.value)} className="admin-input" />
                    </div>
                    <label className="block"><span className="admin-label">Gift purpose</span>
                      <select value={form.purpose} onChange={(e) => set('purpose', e.target.value)} className="admin-input">{(giving.purposes || ['General fund']).map((p) => <option key={p}>{p}</option>)}</select>
                    </label>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label><span className="admin-label">Your name</span><input value={form.donorName} onChange={(e) => set('donorName', e.target.value)} className="admin-input" placeholder="Optional" /></label>
                      <label><span className="admin-label">Email</span><input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className="admin-input" placeholder="For your receipt" /></label>
                      <label className="sm:col-span-2"><span className="admin-label">Phone</span><input value={form.phone} onChange={(e) => set('phone', e.target.value)} className="admin-input" placeholder="Optional" /></label>
                    </div>
                    <div>
                      <span className="admin-label">Payment method</span>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <button type="button" disabled={!giving.cardEnabled} onClick={() => set('method', 'card')} className={`rounded-xl border px-4 py-3 text-left text-sm transition ${form.method === 'card' ? 'border-primary bg-primary/5' : 'border-[color-mix(in_srgb,var(--muted)_22%,transparent)]'} ${!giving.cardEnabled ? 'opacity-50' : ''}`}>
                          <span className="font-semibold">Card (secure)</span>
                          <span className="mt-0.5 block text-xs text-muted">{giving.cardEnabled ? 'Pay on the provider page' : 'Not configured yet'}</span>
                        </button>
                        <button type="button" onClick={() => set('method', 'bank')} className={`rounded-xl border px-4 py-3 text-left text-sm transition ${form.method === 'bank' ? 'border-primary bg-primary/5' : 'border-[color-mix(in_srgb,var(--muted)_22%,transparent)]'}`}>
                          <span className="font-semibold">Bank transfer</span>
                          <span className="mt-0.5 block text-xs text-muted">Use the church reference</span>
                        </button>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={form.anonymous} onChange={(e) => set('anonymous', e.target.checked)} /> Give anonymously</label>
                    {giving.note && <p className="rounded-xl bg-[color-mix(in_srgb,var(--secondary)_50%,transparent)] p-3 text-xs text-muted">{giving.note}</p>}
                    <button disabled={status.busy} className="btn btn-primary w-full">{status.busy ? <Spinner size={16} /> : <><Icon name="Gift" size={16} /> Continue to give</>}</button>
                    {status.message && (
                      <div className={`rounded-xl p-4 text-sm ${status.error ? 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'}`}>
                        <p>{status.message}</p>
                        {status.reference && <p className="mt-2 font-mono text-xs">Reference: <strong>{status.reference}</strong></p>}
                        {status.bankDetails && <pre className="mt-2 whitespace-pre-wrap font-sans text-xs">{status.bankDetails}</pre>}
                      </div>
                    )}
                  </form>
                )}
          </div>

          <div className="space-y-6">
            <div className="card p-7">
              <h2 className="font-display text-2xl">Ways to give</h2>
              <div className="mt-5 space-y-4 text-sm text-muted">
                <p className="flex gap-3"><Icon name="Gift" size={18} className="mt-0.5 shrink-0 text-primary" /> Give in person during any Sunday service.</p>
                <p className="flex gap-3"><Icon name="Lock" size={18} className="mt-0.5 shrink-0 text-primary" /> Card gifts are verified on the server before a receipt is issued.</p>
                {giving?.bankDetails && <p className="flex gap-3"><Icon name="FileText" size={18} className="mt-0.5 shrink-0 text-primary" /> Bank details are shown with your reference after you submit a gift.</p>}
              </div>
              {params.get('cancelled') && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-400/10 dark:text-amber-100">The payment was cancelled. No money was taken.</p>}
            </div>

            <form onSubmit={findReceipt} className="card p-7">
              <h2 className="font-display text-2xl">Find your receipt</h2>
              <p className="mt-1 text-xs text-muted">Enter the reference shown after you gave.</p>
              <div className="mt-4 flex gap-2">
                <input value={lookup} onChange={(e) => setLookup(e.target.value)} className="admin-input" placeholder="GCC-..." />
                <button className="btn btn-outline !px-4" aria-label="Find"><Icon name="Search" size={16} /></button>
              </div>
              {receipt?.error && <p className="mt-3 text-sm text-red-500">{receipt.error}</p>}
              {receipt && !receipt.error && (
                <div className="mt-4 rounded-xl border border-[color-mix(in_srgb,var(--muted)_18%,transparent)] p-4 text-sm">
                  <p className="font-semibold">{receipt.status === 'verified' ? 'Verified gift' : receipt.status === 'rejected' ? 'Not confirmed' : 'Waiting for confirmation'}</p>
                  <p className="mt-1 text-xs text-muted">{receipt.amount} {String(receipt.currency).toUpperCase()} · {receipt.purpose}</p>
                  {receipt.status === 'verified' && <button onClick={() => api.download(`/public/donations/${encodeURIComponent(receipt.reference)}/receipt`, `receipt-${receipt.reference}.pdf`).catch((err) => setReceipt({ error: err.message }))} className="btn btn-outline mt-3 w-full"><Icon name="Download" size={15} /> Download receipt</button>}
                </div>
              )}
            </form>
          </div>
        </div>
      </section>
    </>
  );
}

export function DonationSuccess() {
  const params = useSearchParams()[0];
  const reference = params.get('ref') || '';
  const [state, setState] = useState({ loading: true, donation: null, message: '' });

  useEffect(() => {
    if (!reference) { setState({ loading: false, donation: null, message: 'No donation reference was provided.' }); return; }
    api.post(`/public/donations/${encodeURIComponent(reference)}/verify`)
      .then((donation) => setState({ loading: false, donation, message: '' }))
      .catch((err) => setState({ loading: false, donation: { reference }, message: err.message }));
  }, [reference]);

  return (
    <section className="section">
      <div className="mx-auto max-w-xl px-5 text-center">
        {state.loading ? <Spinner size={28} /> : (
          <div className="card p-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Icon name={state.donation?.status === 'verified' ? 'CheckCircle2' : 'Clock'} size={28} />
            </div>
            <h1 className="mt-5 font-display text-3xl">{state.donation?.status === 'verified' ? 'Thank you for your gift' : 'Your gift is being confirmed'}</h1>
            <p className="mt-3 text-sm text-muted">{state.message || (state.donation?.status === 'verified' ? 'The payment is verified. Your receipt is ready to download.' : 'The payment provider has not confirmed the gift yet. Refresh this page in a moment.')}</p>
            {reference && <p className="mt-4 font-mono text-xs">Reference: {reference}</p>}
            {state.donation?.status === 'verified' && <button onClick={() => api.download(`/public/donations/${encodeURIComponent(reference)}/receipt`, `receipt-${reference}.pdf`).catch((err) => setState((s) => ({ ...s, message: err.message })))} className="btn btn-primary mt-6"><Icon name="Download" size={16} /> Download receipt</button>}
            <div className="mt-4 flex justify-center gap-3"><Link to="/donations" className="btn btn-ghost">Give again</Link><Link to="/" className="btn btn-outline">Back home</Link></div>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------------------- Reading plan ---------------------------- */
export function ReadingPlanPage() {
  const { token } = useMember();
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(0);

  const load = () => {
    const path = token ? '/member/reading-plan' : '/public/reading-plan';
    api.get(path).then((res) => setPlan({ data: res.data, completed: res.completed || 0, total: res.total })).catch((err) => setError(err.message));
  };
  useEffect(load, [token]);

  const toggle = async (day) => {
    setBusy(day);
    try { await api.post(`/member/reading-plan/${day}/toggle`, {}); load(); }
    catch (err) { setError(err.message); } finally { setBusy(0); }
  };

  const percent = plan?.total ? Math.round((plan.completed / plan.total) * 100) : 0;

  return (
    <>
      <Hero eyebrow="Read With Us" title="Bible Reading Plan" description="A simple day-by-day path through scripture. Read at your own pace and mark each day complete." />
      <section className="section">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          {!token && <div className="card mb-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-muted">Sign in as a member to track your progress.</p><Link to="/member" className="btn btn-primary !px-4 !py-2 text-xs">Member sign in</Link></div>}
          {token && plan && <div className="card mb-6 p-5"><div className="flex items-center justify-between text-sm"><span className="font-semibold">Your progress</span><span className="text-muted">{plan.completed} of {plan.total} days · {percent}%</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--muted)_15%,transparent)]"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} /></div></div>}
          {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
          {!plan ? <div className="space-y-3">{Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton h-20" />)}</div>
            : plan.data.length ? <ol className="space-y-3">{plan.data.map((day) => (
              <li key={day._id} className={`card flex flex-col gap-3 p-5 sm:flex-row sm:items-center ${day.completed ? 'border-primary/40 bg-primary/5' : ''}`}>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${day.completed ? 'bg-primary text-white' : 'bg-primary/10 text-primary'}`}>{day.day}</span>
                <div className="min-w-0 flex-1"><p className="font-semibold">{day.title}</p><p className="text-sm text-primary">{day.passages}</p>{day.description && <p className="mt-1 text-xs text-muted">{day.description}</p>}</div>
                {token ? <button disabled={busy === day.day} onClick={() => toggle(day.day)} className={`btn !px-4 !py-2 text-xs ${day.completed ? 'btn-outline' : 'btn-primary'}`}>{busy === day.day ? <Spinner size={14} /> : day.completed ? <><Icon name="Check" size={14} /> Done</> : 'Mark read'}</button> : <Link to={`/bible`} className="btn btn-ghost !px-4 !py-2 text-xs"><Icon name="BookOpen" size={14} /> Study</Link>}
              </li>
            ))}</ol> : <EmptyState title="No reading plan yet" message="The church office can add reading days in the admin panel." icon="BookOpen" />}
        </div>
      </section>
    </>
  );
}

/* --------------------------- Bible assistant -------------------------- */
export function BibleAssistant() {
  const [question, setQuestion] = useState('');
  const [enabled, setEnabled] = useState(null);
  const [state, setState] = useState({ busy: false, answer: '', error: '' });

  useEffect(() => { api.get('/public/ai/status').then((d) => setEnabled(d.enabled)).catch(() => setEnabled(false)); }, []);

  const ask = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    setState({ busy: true, answer: '', error: '' });
    try {
      const res = await api.post('/public/ai/bible', { question });
      setState({ busy: false, answer: res.answer, error: '' });
    } catch (err) { setState({ busy: false, answer: '', error: err.message }); }
  };

  return (
    <>
      <Hero eyebrow="Bible Assistant" title="Ask About the Word" description="A simple study helper for questions about scripture, faith and Christian living." />
      <section className="section">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <form onSubmit={ask} className="card p-6 sm:p-8">
            <label className="admin-label">Your Bible question</label>
            <textarea rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} className="admin-input" placeholder="For example: What does the Bible say about forgiveness?" />
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-xs text-muted">Answers can be wrong. Always check the verses.</p>
              <button disabled={state.busy || enabled === false} className="btn btn-primary">{state.busy ? <Spinner size={16} /> : <><Icon name="Sparkles" size={16} /> Ask</>}</button>
            </div>
            {enabled === false && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-400/10 dark:text-amber-100">The Bible assistant is not configured on this server yet.</p>}
            {state.error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{state.error}</p>}
            {state.answer && <div className="mt-5 whitespace-pre-line rounded-xl bg-[color-mix(in_srgb,var(--secondary)_45%,transparent)] p-5 text-sm leading-relaxed">{state.answer}</div>}
          </form>
          <p className="mt-5 text-center text-xs text-muted">AI answers are a study aid, not pastoral counsel. For personal care, <Link to="/contact" className="text-primary underline">contact the church office</Link>.</p>
        </div>
      </section>
    </>
  );
}
