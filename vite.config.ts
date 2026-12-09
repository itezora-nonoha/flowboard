import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages のプロジェクトサイト (https://<ユーザー名>.github.io/flowboard/) 用。
  // リポジトリ名を変えた場合はここも合わせて変更する。
  base: '/flowboard/',
})
