import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '儿童益智游戏中心',
  description: '恐龙翻牌 · 数字消消乐 · 形状拼图 · 键盘打字',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
