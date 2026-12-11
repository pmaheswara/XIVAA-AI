import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ChevronDown,
  Globe2,
  Link2,
  Menu,
  Paperclip,
  Play,
  Sparkles,
  X,
} from 'lucide-react'
import './App.css'

const starters = [
  { icon: '◫', label: 'Landing page', prompt: 'Design a modern landing page for a creative agency' },
  { icon: '◉', label: 'Dashboard', prompt: 'Build an analytics dashboard for a growing SaaS product' },
  { icon: '▣', label: 'Mobile app', prompt: 'Create a polished mobile app for tracking healthy habits' },
  { icon: '◇', label: 'Portfolio', prompt: 'Make a beautiful portfolio for an independent photographer' },
]

const templates = [
  { title: 'Taskflow', type: 'Productivity', className: 'coral' },
  { title: 'Solé Studio', type: 'Photography', className: 'purple' },
  { title: 'Fintech', type: 'Finance', className: 'green' },
]

function getPreviewTitle(value) {
  const title = value
    .trim()
    .replace(/^(please\s+)?(build|create|design|make|develop|generate)\s+(me\s+)?/i, '')
    .replace(/^(a|an|the)\s+/i, '')

  if (!title) return 'Your new app'

  const sentence = title.charAt(0).toUpperCase() + title.slice(1)
  return sentence.length > 64 ? `${sentence.slice(0, 61).trimEnd()}...` : sentence
}

function getPreviewName(value) {
  const words = getPreviewTitle(value).replace(/[^a-z0-9\s-]/gi, '').split(/\s+/)
  return words.slice(0, 2).join(' ') || 'New app'
}

function App() {
  const [prompt, setPrompt] = useState('')
  const [generatedPrompt, setGeneratedPrompt] = useState('')
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [building, setBuilding] = useState(false)
  const [built, setBuilt] = useState(false)
  const composerRef = useRef(null)
  const resultRef = useRef(null)
  const buildTimerRef = useRef(null)

  useEffect(() => {
    document.title = 'Lovable — Build apps with AI'
  }, [])

  useEffect(() => {
    if (built) {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [built])

  useEffect(() => () => window.clearTimeout(buildTimerRef.current), [])

  const openAuth = (mode = 'login') => {
    setAuthMode(mode)
    setAuthOpen(true)
  }

  const startBuilding = () => {
    const submittedPrompt = prompt.trim()
    if (!submittedPrompt) {
      composerRef.current?.focus()
      return
    }

    window.clearTimeout(buildTimerRef.current)
    setGeneratedPrompt(submittedPrompt)
    setBuilding(true)
    setBuilt(false)
    buildTimerRef.current = window.setTimeout(() => {
      setBuilding(false)
      setBuilt(true)
    }, 900)
  }

  return (
    <div className="app">
      <header className="nav">
        <a className="brand" href="#" aria-label="Lovable home">
          <span className="brand-mark">◆</span>
          <span>Lovable</span>
        </a>

        <nav className={mobileOpen ? 'nav-links open' : 'nav-links'} aria-label="Main navigation">
          <a href="#enterprise">Enterprise</a>
          <a href="#customers">Customers</a>
          <a href="#pricing">Pricing</a>
          <button className="nav-dropdown" type="button">Resources <ChevronDown size={13} /></button>
        </nav>

        <div className="nav-actions">
          <button className="login-button" type="button" onClick={() => openAuth('login')}>Log in</button>
          <button className="start-button" type="button" onClick={() => openAuth('signup')}>Start creating</button>
          <button
            className="menu-button"
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileOpen((value) => !value)}
          >
            {mobileOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="announcement">
            <span className="announcement-label">NEW</span>
            <span>Introducing Lovable 2.0</span>
            <ArrowRight size={13} />
          </div>

          <h1>Bring your ideas to life</h1>
          <p className="hero-subtitle">Lovable turns your ideas into real apps.</p>

          <div className="composer">
            <textarea
              ref={composerRef}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  startBuilding()
                }
              }}
              placeholder="Ask Lovable to build..."
              aria-label="Describe what you want to build"
            />
            <div className="composer-toolbar">
              <div className="composer-tools">
                <button type="button" aria-label="Attach file"><Paperclip size={17} /></button>
                <button type="button" aria-label="Add text">Text</button>
                <button type="button" aria-label="Public link"><Globe2 size={16} /> Public</button>
              </div>
              <button
                className={prompt.trim() ? 'send-button active' : 'send-button'}
                type="button"
                onClick={startBuilding}
                aria-label="Generate app"
              >
                {building ? <span className="spinner" /> : <ArrowRight size={18} />}
              </button>
            </div>
          </div>

          <div className="starter-row" aria-label="Prompt suggestions">
            {starters.map((starter) => (
              <button
                type="button"
                key={starter.label}
                onClick={() => {
                  setPrompt(starter.prompt)
                  composerRef.current?.focus()
                }}
              >
                <span>{starter.icon}</span>
                {starter.label}
              </button>
            ))}
          </div>
        </section>

        {built && (
          <section className="build-result" aria-live="polite" ref={resultRef}>
            <button className="close-result" type="button" onClick={() => setBuilt(false)} aria-label="Close preview">
              <X size={16} />
            </button>
            <div className="build-status">
              <span><Sparkles size={15} /> Prompt preview ready</span>
            </div>
            <p className="build-prompt" title={generatedPrompt}>{generatedPrompt}</p>
            <div className="preview-window">
              <div className="preview-sidebar">
                <span className="preview-logo">{getPreviewName(generatedPrompt).charAt(0)}</span>
                <i /><i /><i /><i />
              </div>
              <div className="preview-content">
                <div className="preview-nav"><b>{getPreviewName(generatedPrompt)}</b><span /></div>
                <div className="preview-hero">
                  <small>BUILT FROM YOUR IDEA</small>
                  <h3>{getPreviewTitle(generatedPrompt)}</h3>
                  <p>{generatedPrompt}</p>
                  <button type="button">Explore preview <ArrowRight size={12} /></button>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="showcase" id="customers">
          <div className="showcase-heading">
            <span>MADE WITH LOVABLE</span>
            <h2>From the Lovable community</h2>
          </div>
          <div className="template-grid">
            {templates.map((template, index) => (
              <article className={`template-card ${template.className}`} key={template.title}>
                <div className="template-bar">
                  <span>{template.title}</span>
                  <button type="button" aria-label={`Open ${template.title}`}><Link2 size={14} /></button>
                </div>
                <div className="template-art">
                  {index === 0 && (
                    <>
                      <div className="mini-sidebar"><i /><i /><i /><i /></div>
                      <div className="mini-dashboard">
                        <div className="mini-heading" />
                        <div className="mini-stats"><i /><i /><i /></div>
                        <div className="mini-chart"><b /><b /><b /><b /><b /><b /></div>
                      </div>
                    </>
                  )}
                  {index === 1 && (
                    <div className="photo-art">
                      <span>Editorial<br />No. 04</span>
                      <div className="photo-orb" />
                    </div>
                  )}
                  {index === 2 && (
                    <div className="finance-art">
                      <small>TOTAL BALANCE</small>
                      <strong>$24,860</strong>
                      <div className="finance-line"><i /><i /><i /><i /><i /></div>
                    </div>
                  )}
                </div>
                <div className="template-footer">
                  <div><strong>{template.title}</strong><span>{template.type}</span></div>
                  <button type="button" onClick={() => setPrompt(`Remix ${template.title} — ${template.type.toLowerCase()} app`)}>
                    <Play size={12} fill="currentColor" /> Remix
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {authOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAuthOpen(false)
        }}>
          <div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button className="auth-close" type="button" onClick={() => setAuthOpen(false)} aria-label="Close">
              <X size={18} />
            </button>
            <div className="auth-brand">◆ Lovable</div>
            <h2 id="auth-title">{authMode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
            <p>{authMode === 'login' ? 'Continue building something amazing.' : 'Start creating with Lovable in seconds.'}</p>
            <button className="google-button" type="button">
              <span className="google-g">G</span>
              Continue with Google
            </button>
            <div className="auth-divider"><span>or</span></div>
            <label>
              Email address
              <input type="email" placeholder="you@example.com" />
            </label>
            <button className="email-button" type="button" onClick={() => setAuthOpen(false)}>
              Continue <ArrowRight size={16} />
            </button>
            <button className="auth-switch" type="button" onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}>
              {authMode === 'login' ? 'New to Lovable? Create an account' : 'Already have an account? Log in'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
