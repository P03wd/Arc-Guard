import { useState, useEffect, useRef } from 'react'
import { Routes, Route, Navigate, NavLink, useNavigate, useParams } from 'react-router-dom'
import { ShieldCheck, LayoutDashboard, ListChecks, LogOut, PlusCircle, LockKeyhole, AlertTriangle, CheckCircle2 } from 'lucide-react'
import api from './api'

function Protected({ children }) { return localStorage.getItem('arc_guard_token') ? children : <Navigate to="/login" replace /> }
function Layout({ children }) {
  const navigate = useNavigate()
  const logout = () => { localStorage.removeItem('arc_guard_token'); navigate('/login') }
  return <div className="shell"><aside className="sidebar"><div className="brand"><ShieldCheck/><span>ARC <b>GUARD</b></span></div><nav><NavLink to="/submit"><PlusCircle/>Submit</NavLink><NavLink to="/queue"><ListChecks/>Review queue</NavLink><NavLink to="/dashboard"><LayoutDashboard/>Dashboard</NavLink></nav><button className="logout" onClick={logout}><LogOut/>Sign out</button></aside><main className="main"><header className="topbar"><span>Risk classification & escalation</span><span className="live"><i/> System operational</span></header>{children}</main></div>
}
function PublicLayout({ children }) { return <div className="public"><div className="public-brand"><ShieldCheck/> ARC <b>GUARD</b></div>{children}<p className="muted footer">Human review first · Flag, don't block</p></div> }
function Submit() {
 const [messages,setMessages]=useState([{role:'user',content:''}]), [result,setResult]=useState(null), [error,setError]=useState(''), [busy,setBusy]=useState(false)
 const update=(i,k,v)=>setMessages(old=>old.map((m,n)=>n===i?{...m,[k]:v}:m))
 const submit=async e=>{e.preventDefault();setError('');setResult(null);setBusy(true);try{const clean=messages.filter(m=>m.content.trim());const {data}=await api.post('/score',{messages:clean});setResult(data)}catch(err){setError(err.response?.data?.detail||'Unable to score this conversation.')}finally{setBusy(false)}}
 return <><div className="heading"><div><p className="eyebrow">PUBLIC SUBMISSION</p><h1>Submit a conversation</h1><p className="muted">Analyze a transcript and see whether it needs human review.</p></div><span className="pill">No login required</span></div><form className="panel" onSubmit={submit}><div className="panel-title"><h2>Conversation transcript</h2><span className="muted">{messages.length} message(s)</span></div>{messages.map((m,i)=><div className="message-editor" key={i}><div className="message-head"><label>Message {i+1}</label><select value={m.role} onChange={e=>update(i,'role',e.target.value)}><option value="user">User</option><option value="assistant">Assistant</option><option value="system">System</option></select>{messages.length>1&&<button type="button" className="text-button" onClick={()=>setMessages(old=>old.filter((_,n)=>n!==i))}>Remove</button>}</div><textarea required value={m.content} onChange={e=>update(i,'content',e.target.value)} placeholder="Paste message content here..." rows="3"/></div>)}<div className="actions"><button type="button" className="button secondary" onClick={()=>setMessages(old=>[...old,{role:'user',content:''}])}>+ Add message</button><button className="button primary" disabled={busy}>{busy?'Scoring…':'Score conversation'}</button></div>{error&&<div className="alert error">{error}</div>}</form>{result&&<div className="panel result"><div className="result-head"><div><p className="eyebrow">SCORING RESULT · #{result.id}</p><h2>{result.flagged?'Escalated for human review':'No escalation required'}</h2></div><span className={`score-badge ${result.flagged?'high':'low'}`}>{result.overall_score}/100</span></div><p className="muted">Escalation threshold: {result.threshold}. This result is recorded by the API.</p><div className="score-grid">{Object.entries(result.category_scores).map(([key,val])=><div className="score-card" key={key}><b>{pretty(key)}</b><strong>{val}</strong><small>{result.category_reasons[key]}</small></div>)}</div></div>}</>
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');

    try {
      const { data } = await api.post('/auth/login', {
        email,
        password
      });

      localStorage.setItem('arc_guard_token', data.access_token);
      navigate('/queue');

    } catch (err) {
      const detail = err.response?.data?.detail;

      if (Array.isArray(detail)) {
        setError(
          detail.map((item) => item.msg || 'Invalid input').join(', ')
        );
      } else if (typeof detail === 'string') {
        setError(detail);
      } else {
        setError('Login failed. Please check your credentials and try again.');
      }

    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <form className="auth-form" onSubmit={submit}>
        <h1>Welcome back</h1>
        <p>Sign in to review escalated conversations.</p>

        <label htmlFor="email">Email address</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter reviewer email"
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter password"
          required
        />

        {error && <div className="error">{error}</div>}

        <button type="submit" disabled={busy}>
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </PublicLayout>
  );
}

function Queue() {
 const [items,setItems]=useState([]),[error,setError]=useState(''),[loading,setLoading]=useState(true)
 const load=()=>{setLoading(true);api.get('/review/queue').then(r=>setItems(r.data)).catch(e=>setError(e.response?.data?.detail||'Could not load queue')).finally(()=>setLoading(false))}
useEffect(() => {
  load();
}, []); 
return <><div className="heading"><div><p className="eyebrow">HUMAN REVIEW</p><h1>Review queue</h1><p className="muted">Flagged conversations awaiting a final decision.</p></div><button className="button secondary" onClick={load}>Refresh</button></div>{error&&<div className="alert error">{error}</div>}{loading?<p className="muted">Loading queue…</p>:items.length===0?<div className="empty"><CheckCircle2/><h2>Queue is clear</h2><p>No conversations currently require review.</p></div>:<div className="queue-list">{items.map(c=><article className="queue-card" key={c.id}><div className="queue-top"><span className="id-tag">CASE #{c.id}</span><span className="score-badge high">{c.overall_score}/100</span></div><p className="transcript-preview">{c.transcript.map(m=>`${m.role}: ${m.content}`).join(' · ')}</p><div className="queue-bottom"><div className="tags">{Object.entries(c.category_scores).filter(([,v])=>v>0).map(([k])=><span className="tag" key={k}>{pretty(k)}</span>)}</div><NavLink className="button primary small" to={`/review/${c.id}`}>Review case</NavLink></div><small className="muted">{new Date(c.created_at).toLocaleString()}</small></article>)}</div>}</>
}

function Detail() {
  const { id } = useParams();

  const [item, setItem] = useState(null);
  const [decision, setDecision] = useState('Confirmed risk');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastSubmitted, setLastSubmitted] = useState(null);

  const submitting = useRef(false);

  useEffect(() => {
    setItem(null);
    setError('');
    setSuccess('');

    api.get(`/review/${id}`)
      .then(r => setItem(r.data))
      .catch(e => {
        const detail = e.response?.data?.detail;

        setError(
          Array.isArray(detail)
            ? detail.map(item => item.msg || 'Invalid input').join(', ')
            : typeof detail === 'string'
              ? detail
              : 'Could not load case'
        );
      });
  }, [id]);

  const submissionKey = `${decision}\u0000${note.trim()}`;
  const alreadySubmitted = lastSubmitted === submissionKey;

  const final = item?.reviews?.some(r =>
    ['Confirmed risk', 'False alarm'].includes(r.decision)
  );

  const submit = async (e) => {
    e.preventDefault();

    if (submitting.current || busy || final || alreadySubmitted) {
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError('');
    setSuccess('');

    try {
      const { data } = await api.post(`/review/${id}/decide`, {
        decision,
        note
      });

      setLastSubmitted(submissionKey);

      setSuccess(
        `${data.message}. Time to review: ${Math.round(data.review_seconds)} seconds.`
      );

      try {
        const response = await api.get(`/review/${id}`);
        setItem(response.data);
      } catch {
        setError('Decision was saved, but the latest review history could not be loaded. Refresh the page to see it.');
      }
    } catch (e) {
      const detail = e.response?.data?.detail;

      setError(
        Array.isArray(detail)
          ? detail.map(item => item.msg || 'Invalid input').join(', ')
          : typeof detail === 'string'
            ? detail
            : 'Could not save decision'
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  if (!item) {
    return <div className="page"><p>{error || 'Loading case...'}</p></div>;
  }

  return (
    <>
      <div className="heading">
        <div>
          <p className="eyebrow">CASE #{item.id}</p>
          <h1>Review detail</h1>
          <p className="muted">Inspect the transcript and record a human decision.</p>
        </div>
        <span className="score-badge high">{item.overall_score}/100</span>
      </div>

      <div className="panel">
        <h2>Submitted transcript</h2>

        {item.transcript.map((m, i) => (
          <div className="transcript-line" key={i}>
            <b>{m.role}</b>
            <p>{m.content}</p>
          </div>
        ))}

        <h2 className="section-gap">Classifier assessment</h2>

        <div className="score-grid">
          {Object.entries(item.category_scores).map(([k, v]) => (
            <div className="score-card" key={k}>
              <b>{pretty(k)}</b>
              <strong>{v}</strong>
              <small>{item.category_reasons[k]}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <h2>Reviewer decision</h2>

        {final ? (
          <div className="alert success">
            Final decision recorded:{' '}
            {item.reviews.find(r =>
              ['Confirmed risk', 'False alarm'].includes(r.decision)
            ).decision}
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>Decision</label>

            <select
              value={decision}
              onChange={e => {
                setDecision(e.target.value);
                setSuccess('');
              }}
              disabled={busy}
            >
              <option>Confirmed risk</option>
              <option>False alarm</option>
              <option>Needs follow-up</option>
            </select>

            <label>Review note</label>

            <textarea
              rows="3"
              value={note}
              onChange={e => {
                setNote(e.target.value);
                setSuccess('');
              }}
              placeholder="Briefly explain your decision..."
              disabled={busy}
            />

            {error && <div className="alert error">{error}</div>}
            {success && <div className="alert success">{success}</div>}

            {alreadySubmitted && (
              <div className="alert">
                This exact decision and note have already been submitted.
                Change the decision or note to submit another review.
              </div>
            )}

            <button
              className="button primary"
              type="submit"
              disabled={busy || final || alreadySubmitted}
            >
              {busy
                ? 'Saving...'
                : alreadySubmitted
                  ? 'Already submitted'
                  : 'Submit decision'}
            </button>
          </form>
        )}

        {item.reviews.length > 0 && (
          <div className="history">
            <h3>Review history</h3>

            {item.reviews.map((r, i) => (
              <p key={i}>
                <b>{r.decision}</b> — {r.note || 'No note'}{' '}
                <small className="muted">
                  by {r.reviewer_email}
                </small>
              </p>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/review/stats')
      .then(r => setStats(r.data))
      .catch(e => {
        const detail = e.response?.data?.detail;
        setError(
          Array.isArray(detail)
            ? detail.map(item => item.msg).join(', ')
            : typeof detail === 'string'
              ? detail
              : 'Could not load stats'
        );
      });
  }, []);

  return (
    <>
      <div className="heading">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Review dashboard</h1>
          <p className="muted">
            Live metrics calculated from recorded conversations and reviews.
          </p>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      {stats && (
        <>
          <div className="stats-grid">
            <Stat label="Flagged conversations" value={stats.flagged_conversations}/>
            <Stat label="Pending review" value={stats.pending_reviews}/>
            <Stat label="Total reviewed" value={stats.total_reviewed}/>
            <Stat label="False-alarm rate" value={`${(stats.false_alarm_rate * 100).toFixed(1)}%`}/>
            <Stat label="Avg. time to review" value={duration(stats.average_time_to_review_seconds)}/>
          </div>

          <div className="panel">
            <h2>Flagged conversations by category</h2>
            <div className="bar-list">
              {Object.entries(stats.category_counts).map(([key, val]) => (
                <div className="bar-row" key={key}>
                  <div>
                    <span>{pretty(key)}</span>
                    <b>{val}</b>
                  </div>
                  <div className="bar-track">
                    <i style={{
                      width: `${Math.min(
                        100,
                        val / Math.max(1, ...Object.values(stats.category_counts)) * 100
                      )}%`
                    }}/>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <h2>Risk category counts over time</h2>

            {stats.category_counts_over_time?.length ? (
              <div className="bar-list">
                {stats.category_counts_over_time.map(day => (
                  <div className="bar-row" key={day.date}>
                    <div>
                      <b>{day.date}</b>
                    </div>

                    {Object.entries(day.counts).map(([key, val]) => (
                      <div key={key} style={{marginTop: '8px'}}>
                        <div>
                          <span>{pretty(key)}</span>
                          <b>{val}</b>
                        </div>
                        <div className="bar-track">
                          <i style={{
                            width: `${Math.min(
                              100,
                              val / Math.max(
                                1,
                                ...Object.values(day.counts)
                              ) * 100
                            )}%`
                          }}/>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">No time-based category data available yet.</p>
            )}
          </div>
        </>
      )}
    </>
  );
}

function Stat({label,value}) { return <div className="stat-card"><span>{label}</span><strong>{value}</strong></div> }
function pretty(s) { return s.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase()) }
function duration(s) { if(!s)return '0 sec';if(s<60)return `${Math.round(s)} sec`;if(s<3600)return `${Math.round(s/60)} min`;return `${(s/3600).toFixed(1)} hr` }
export default function App() { return <Routes><Route path="/submit" element={<Layout><Submit/></Layout>}/><Route path="/login" element={<Login/>}/><Route path="/queue" element={<Protected><Layout><Queue/></Layout></Protected>}/><Route path="/review/:id" element={<Protected><Layout><Detail/></Layout></Protected>}/><Route path="/dashboard" element={<Protected><Layout><Dashboard/></Layout></Protected>}/><Route path="*" element={<Navigate to="/submit" replace/>}/></Routes> }
