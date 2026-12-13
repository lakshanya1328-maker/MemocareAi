import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import process from 'node:process'

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const defaultApiUrl = command === 'build'
    ? 'https://memocare-ai-backend.onrender.com'
    : 'http://127.0.0.1:8000'
  const apiUrl = process.env.VITE_API_URL || defaultApiUrl

  function replaceApiUrl() {
    return {
      name: 'replace-api-url',
      transform(source, id) {
        if (!id.includes('/src/')) return null
        return source.replaceAll('http://127.0.0.1:8000', apiUrl)
      }
    }
  }

  return {
    plugins: [replaceApiUrl(), react()],
  }
})
