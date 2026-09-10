import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import process from 'node:process'

const apiUrl = process.env.VITE_API_URL || 'http://127.0.0.1:8000'

function replaceApiUrl() {
  return {
    name: 'replace-api-url',
    transform(source, id) {
      if (!id.includes('/src/')) return null
      return source.replaceAll('http://127.0.0.1:8000', apiUrl)
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [replaceApiUrl(), react()],
})
