import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { createServer } from 'vite'

test('production routes render under the configured React and router versions', async () => {
  globalThis.window = {
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  }
  const server = await createServer({ mode: 'test', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
  try {
    const { default: App } = await server.ssrLoadModule('/src/App.jsx')
    const { AppProvider } = await server.ssrLoadModule('/src/context/AppContext.jsx')
    const { AuthProvider } = await server.ssrLoadModule('/src/context/AuthContext.jsx')
    for (const [route, heading] of [['/sports', 'Sports'], ['/roth-ira', 'Roth IRA'], ['/portfolio', 'Portfolio']]) {
      const html = renderToString(
        React.createElement(AuthProvider, null,
          React.createElement(AppProvider, null,
            React.createElement(MemoryRouter, { initialEntries: [route] }, React.createElement(App)))),
      )
      assert.match(html, new RegExp(`<h1[^>]*>${heading}</h1>`))
    }
  } finally {
    await server.close()
    delete globalThis.window
  }
})
