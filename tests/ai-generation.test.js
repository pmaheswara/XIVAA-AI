import assert from 'node:assert/strict'
import { test } from 'node:test'
import generate from '../api/generate.js'
import providers from '../api/providers.js'

function createResponse() {
  const chunks = []
  return {
    chunks,
    setHeader() {},
    writeHead(status) {
      this.statusCode = status
    },
    write(chunk) {
      chunks.push(chunk)
    },
    end() {
      this.ended = true
    },
    status(status) {
      this.statusCode = status
      return this
    },
    json(body) {
      this.body = body
      this.ended = true
    },
  }
}

test('provider discovery only exposes providers with server-side keys', () => {
  const oldKey = process.env.OPENAI_API_KEY
  delete process.env.OPENAI_API_KEY
  const response = createResponse()

  providers({ method: 'GET' }, response)

  assert.deepEqual(response.body, { providers: [] })
  if (oldKey) process.env.OPENAI_API_KEY = oldKey
})

test('generation runs planner, builder, and reviewer and returns a sandboxed project', async () => {
  const oldKey = process.env.OPENAI_API_KEY
  const oldFetch = globalThis.fetch
  process.env.OPENAI_API_KEY = 'test-key'

  const project = {
    name: 'Runner Route',
    summary: 'A focused running app.',
    files: {
      'src/App.jsx': 'export default function App() { return <main>Run</main> }',
      'src/styles.css': 'body { font-family: sans-serif; }',
      'preview.html': '<!doctype html><html><head><title>Run</title></head><body><main>Run</main></body></html>',
    },
    reviewNotes: ['Added a responsive layout.'],
  }
  const responses = [
    { name: project.name, summary: project.summary, features: ['Track runs'], pages: ['Home'] },
    project,
    project,
  ]
  globalThis.fetch = async () => new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify(responses.shift()) } }],
  }), { status: 200, headers: { 'content-type': 'application/json' } })

  try {
    const response = createResponse()
    await generate({
      method: 'POST',
      headers: {
        host: 'preview.example',
        origin: 'https://preview.example',
        'x-forwarded-for': '198.51.100.27',
      },
      socket: { remoteAddress: '198.51.100.27' },
      body: { prompt: 'Create a running app', provider: 'openai' },
    }, response)

    assert.equal(response.statusCode, 200)
    assert.equal(response.ended, true)
    const events = response.chunks
      .join('')
      .split(/\r?\n\r?\n/)
      .filter(Boolean)
      .map((chunk) => JSON.parse(chunk.slice(6)))
    assert.deepEqual(
      events.filter((event) => event.type === 'phase').map((event) => event.phase),
      ['planner', 'builder', 'reviewer'],
    )
    const result = events.find((event) => event.type === 'complete').result
    assert.equal(result.name, 'Runner Route')
    assert.ok(result.files.some((file) => file.path === 'package.json'))
    assert.ok(result.previewHtml.includes("connect-src 'none'"))
  } finally {
    globalThis.fetch = oldFetch
    if (oldKey) process.env.OPENAI_API_KEY = oldKey
    else delete process.env.OPENAI_API_KEY
  }
})
