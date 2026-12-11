import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ChevronDown,
  Link2,
  Menu,
  Play,
  Sparkles,
  X,
} from 'lucide-react'
import { strToU8, zipSync } from 'fflate'
import './App.css'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const PROVIDER_OPTIONS = [
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Claude' },
  { id: 'gemini', label: 'Gemini' },
]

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

function getErrorMessage(error) {
  if (error instanceof Error && error.message === 'Failed to fetch') {
    return 'AI generation is not connected on this site yet. Deploy the project to Vercel and add a provider API key.'
  }
  return error instanceof Error ? error.message : 'Generation failed. Please try again.'
}

function App() {
  const [prompt, setPrompt] = useState('')
  const [generatedPrompt, setGeneratedPrompt] = useState('')
  const [provider, setProvider] = useState('openai')
  const [configuredProviders, setConfiguredProviders] = useState([])
  const [apiAvailable, setApiAvailable] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [building, setBuilding] = useState(false)
  const [built, setBuilt] = useState(false)
  const [generationPhase, setGenerationPhase] = useState('')
  const [generationError, setGenerationError] = useState('')
  const [generatedApp, setGeneratedApp] = useState(null)
  const [outputTab, setOutputTab] = useState('preview')
  const [activeFile, setActiveFile] = useState('src/App.jsx')
  const composerRef = useRef(null)
  const resultRef = useRef(null)

  useEffect(() => {
    document.title = 'Lovable — Build apps with AI'
  }, [])

  useEffect(() => {
    let active = true
    fetch(`${API_BASE}/api/providers`)
      .then(async (response) => {
        if (!response.ok) throw new Error('AI API unavailable')
        return response.json()
      })
      .then((data) => {
        if (!active) return
        const providers = Array.isArray(data.providers) ? data.providers : []
        setConfiguredProviders(providers)
        setApiAvailable(true)
        if (providers.length) {
          setProvider((current) => providers.some((item) => item.id === current) ? current : providers[0].id)
        }
      })
      .catch(() => {
        if (active) setApiAvailable(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (built) {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [built])

  const openAuth = (mode = 'login') => {
    setAuthMode(mode)
    setAuthOpen(true)
  }

  const startBuilding = async () => {
    const submittedPrompt = prompt.trim()
    if (!submittedPrompt) {
      composerRef.current?.focus()
      return
    }

    if (!apiAvailable) {
      setGenerationError('AI generation needs the Vercel backend. This static preview does not have an AI API connected.')
      return
    }
    if (!configuredProviders.some((item) => item.id === provider)) {
      const selectedProvider = PROVIDER_OPTIONS.find((item) => item.id === provider)?.label || 'Selected provider'
      setGenerationError(`${selectedProvider} is not configured. Add its API key in Vercel project settings.`)
      return
    }

    setGeneratedPrompt(submittedPrompt)
    setGenerationError('')
    setGenerationPhase('Connecting to your selected provider…')
    setBuilding(true)
    setBuilt(false)
    try {
      const response = await fetch(`${API_BASE}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: submittedPrompt,
          provider,
          existingFiles: generatedApp?.editableFiles,
        }),
      })

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.error || `Generation request failed (${response.status}).`)
      }
      if (!response.body) throw new Error('The generation stream was unavailable. Please try again.')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let completed = false

      const consumeEvents = (chunk) => {
        for (const rawEvent of chunk.split(/\r?\n\r?\n/)) {
          const line = rawEvent.split(/\r?\n/).find((item) => item.startsWith('data:'))
          if (!line) continue
          const event = JSON.parse(line.slice(5).trim())
          if (event.type === 'phase') setGenerationPhase(event.message)
          if (event.type === 'error') throw new Error(event.error)
          if (event.type === 'complete') {
            setGeneratedApp(event.result)
            setActiveFile('src/App.jsx')
            setOutputTab('preview')
            setBuilt(true)
            completed = true
          }
        }
      }

      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const events = buffer.split(/\r?\n\r?\n/)
        buffer = events.pop() || ''
        consumeEvents(events.join('\n\n'))
      }
      buffer += decoder.decode()
      if (buffer.trim()) consumeEvents(buffer)
      if (!completed) throw new Error('The generation ended before a project was returned.')
    } catch (error) {
      setGenerationError(getErrorMessage(error))
      setBuilt(Boolean(generatedApp))
    } finally {
      setBuilding(false)
      setGenerationPhase('')
    }
  }

  const downloadProject = () => {
    if (!generatedApp) return
    const files = Object.fromEntries(
      generatedApp.files.map((file) => [file.path, strToU8(file.content)]),
    )
    const archive = zipSync(files, { level: 6 })
    const url = URL.createObjectURL(new Blob([archive], { type: 'application/zip' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${generatedApp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'generated-app'}.zip`
    link.click()
    URL.revokeObjectURL(url)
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
              placeholder="Describe the app you want to create..."
              aria-label="Describe what you want to build"
            />
            <div className="composer-toolbar">
              <div className="composer-tools">
                <label className="provider-picker">
                  <span>Model</span>
                  <select
                    aria-label="AI provider"
                    value={provider}
                    onChange={(event) => setProvider(event.target.value)}
                  >
                    {PROVIDER_OPTIONS.map((item) => {
                      const ready = configuredProviders.some((configured) => configured.id === item.id)
                      return (
                        <option value={item.id} key={item.id}>
                          {item.label}{apiAvailable && !ready ? ' · add key' : ''}
                        </option>
                      )
                    })}
                  </select>
                </label>
                <span className="agent-badge"><Sparkles size={13} /> Planner · Builder · Reviewer</span>
              </div>
              <button
                className={prompt.trim() ? 'send-button active' : 'send-button'}
                type="button"
                onClick={startBuilding}
                aria-label="Generate app"
                disabled={building}
              >
                {building ? <span className="spinner" /> : <ArrowRight size={18} />}
              </button>
            </div>
          </div>

          {!apiAvailable && (
            <p className="generation-notice" role="status">
              AI generation requires the Vercel backend. Deploy this project to Vercel to enable it.
            </p>
          )}
          {apiAvailable && configuredProviders.length === 0 && (
            <p className="generation-notice" role="status">
              Add OPENAI_API_KEY, ANTHROPIC_API_KEY, or GEMINI_API_KEY in Vercel to enable generation.
            </p>
          )}
          {generationPhase && <p className="generation-phase" role="status">{generationPhase}</p>}
          {generationError && <p className="generation-error" role="alert">{generationError}</p>}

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
            <div className="build-status">
              <span><Sparkles size={15} /> Built by your AI agent team</span>
              <button className="download-button" type="button" onClick={downloadProject}>
                Download project
              </button>
            </div>
            <div className="project-summary">
              <div>
                <h2>{generatedApp.name}</h2>
                <p>{generatedApp.summary}</p>
              </div>
              <button className="close-result" type="button" onClick={() => setBuilt(false)} aria-label="Close project">
                <X size={16} />
              </button>
            </div>
            <p className="build-prompt" title={generatedPrompt}>{generatedPrompt}</p>
            <div className="project-toolbar">
              <div className="workspace-tabs" role="tablist" aria-label="Generated project view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={outputTab === 'preview'}
                  className={outputTab === 'preview' ? 'selected' : ''}
                  onClick={() => setOutputTab('preview')}
                >
                  Preview
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={outputTab === 'code'}
                  className={outputTab === 'code' ? 'selected' : ''}
                  onClick={() => setOutputTab('code')}
                >
                  Code
                </button>
              </div>
              <span>Planner <b>→</b> Builder <b>→</b> Reviewer</span>
            </div>
            {outputTab === 'preview' ? (
              <iframe
                className="generated-preview"
                title={`${generatedApp.name} preview`}
                sandbox="allow-scripts"
                srcDoc={generatedApp.previewHtml}
              />
            ) : (
              <div className="code-workspace">
                <nav className="file-list" aria-label="Generated project files">
                  {generatedApp.files.map((file) => (
                    <button
                      type="button"
                      key={file.path}
                      className={activeFile === file.path ? 'active' : ''}
                      onClick={() => setActiveFile(file.path)}
                    >
                      {file.path}
                    </button>
                  ))}
                </nav>
                <pre className="code-view">
                  <code>{generatedApp.files.find((file) => file.path === activeFile)?.content || ''}</code>
                </pre>
              </div>
            )}
            {generatedApp.features.length > 0 && (
              <div className="generated-features">
                {generatedApp.features.map((feature) => <span key={feature}>{feature}</span>)}
              </div>
            )}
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
