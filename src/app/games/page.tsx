'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

interface StarData {
  id: number
  width: number
  height: number
  left: number
  top: number
  duration: number
  delay: number
}

// Deterministic pseudo-random to avoid hydration mismatch
function seededRand(seed: number) {
  let x = seed
  return () => {
    x = (x * 1664525 + 1013904223) & 0xffffffff
    return (x >>> 0) / 0xffffffff
  }
}

const rand = seededRand(42)
const STARS: StarData[] = Array.from({ length: 60 }, (_, i) => ({
  id: i,
  width: 1.5 + rand() * 2.5,
  height: 1.5 + rand() * 2.5,
  left: rand() * 100,
  top: rand() * 100,
  duration: 2 + rand() * 3,
  delay: rand() * 4,
}))

const GAMES = [
  {
    id: 'memory-cards',
    name: '恐龙记忆翻牌',
    nameEn: 'Dino Memory Cards',
    description: '翻转卡片，找到配对的恐龙！训练专注力和记忆力，快来挑战吧！',
    emoji: '🦕',
    ageRange: '4–10岁',
    tags: ['记忆', '益智', '恐龙'],
    bg1: '#1b4332',
    bg2: '#2d6a4f',
    accent: '#52b788',
    href: '/games/memory-cards',
  },
  {
    id: 'number-pop',
    name: '数字消消乐',
    nameEn: 'Number Pop',
    description: '点击两个相加等于10的气泡消除它们！速度越来越快，挑战你的反应力和心算！',
    emoji: '🔢',
    ageRange: '5–10岁',
    tags: ['数学', '反应', '益智'],
    bg1: '#1a1040',
    bg2: '#2d1b6b',
    accent: '#a78bfa',
    href: '/games/number-pop',
  },
  {
    id: 'shape-puzzle',
    name: '形状拼拼看',
    nameEn: 'Shape Puzzle',
    description: '拖动形状碎片，拼入正确的轮廓框！火箭、房子、花朵等多种图案等你挑战！',
    emoji: '🧩',
    ageRange: '4–8岁',
    tags: ['形状', '拖拽', '空间'],
    bg1: '#0f1f3d',
    bg2: '#1a3560',
    accent: '#60a5fa',
    href: '/games/shape-puzzle',
  },
  {
    id: 'typing',
    name: '键盘打字练习',
    nameEn: 'Typing Practice',
    description: '字母练习模式逐键训练，单词下落模式考验速度！两种玩法练出打字高手！',
    emoji: '⌨️',
    ageRange: '6–12岁',
    tags: ['打字', '英语', '反应'],
    bg1: '#0d1b2a',
    bg2: '#1a2d44',
    accent: '#a78bfa',
    href: '/games/typing',
  },
]

const COMING_SOON = [
  { emoji: '🎨', name: '颜色涂涂乐', desc: '给恐龙上色，发挥创造力！' },
]

export default function GamesHub() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <>
      <style>{`
        @keyframes twinkle {
          0%, 100% { opacity: 0.2; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.4); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(-5deg); }
          50% { transform: translateY(-18px) rotate(5deg); }
        }
        @keyframes shimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        @keyframes badge-pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.08); }
        }
        .star-bg { animation: twinkle ease-in-out infinite; }
        .hero-emoji { animation: float 4s ease-in-out infinite; }
        .title-shimmer {
          background: linear-gradient(90deg, #f6c90e, #ff6b35, #e94560, #9c6cff, #f6c90e);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          animation: shimmer 4s linear infinite;
        }
        .game-card {
          transition: transform 0.25s cubic-bezier(.34,1.56,.64,1), box-shadow 0.25s ease;
          text-decoration: none;
          display: block;
        }
        .game-card:hover {
          transform: translateY(-10px) scale(1.03);
          box-shadow: 0 24px 48px rgba(0,0,0,0.5) !important;
        }
        .start-btn {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .start-btn:hover {
          transform: scale(1.06);
          box-shadow: 0 6px 20px rgba(246,201,14,0.5) !important;
        }
        .coming-card {
          transition: transform 0.2s ease, opacity 0.2s ease;
        }
        .coming-card:hover {
          transform: translateY(-4px);
          opacity: 0.8;
        }
      `}</style>

      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(180deg, #080820 0%, #110d2b 40%, #1a0533 75%, #080820 100%)',
        fontFamily: '"Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
        position: 'relative',
        overflowX: 'hidden',
        padding: '0 0 60px',
      }}>

        {/* Stars background */}
        {mounted && STARS.map(s => (
          <div key={s.id} className="star-bg" style={{
            position: 'absolute',
            width: s.width,
            height: s.height,
            borderRadius: '50%',
            background: 'white',
            left: `${s.left}%`,
            top: `${s.top}%`,
            animationDuration: `${s.duration}s`,
            animationDelay: `${s.delay}s`,
            pointerEvents: 'none',
          }} />
        ))}

        {/* Glowing orbs */}
        <div style={{
          position: 'absolute', top: '15%', left: '10%',
          width: 300, height: 300, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(99,51,255,0.15) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', top: '50%', right: '5%',
          width: 250, height: 250, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,107,53,0.12) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />

        {/* Header */}
        <div style={{
          textAlign: 'center',
          padding: '52px 24px 36px',
          position: 'relative',
        }}>
          <div className="hero-emoji" style={{ fontSize: 72, marginBottom: 12, display: 'inline-block' }}>🎮</div>
          <h1 className="title-shimmer" style={{ fontSize: 42, fontWeight: 900, margin: '0 0 10px', letterSpacing: '-0.5px' }}>
            游戏中心
          </h1>
          <p style={{ color: '#9ca3af', fontSize: 16, margin: 0 }}>
            益智游戏 · 快乐学习 · 边玩边长大 ✨
          </p>
        </div>

        {/* Games list */}
        <div style={{ maxWidth: 860, margin: '0 auto', padding: '0 20px' }}>

          {/* Section: Available */}
          <h2 style={{ color: '#6b7280', fontSize: 13, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 16 }}>
            🎯 可以玩的游戏
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20, marginBottom: 40 }}>
            {GAMES.map(game => (
              <Link key={game.id} href={game.href} className="game-card">
                <div style={{
                  background: `linear-gradient(145deg, ${game.bg2} 0%, ${game.bg1} 100%)`,
                  borderRadius: 20,
                  padding: 24,
                  border: `1px solid ${game.accent}33`,
                  boxShadow: `0 8px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.08)`,
                  height: '100%',
                  boxSizing: 'border-box',
                }}>
                  {/* Card header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                    <span style={{ fontSize: 52 }}>{game.emoji}</span>
                    <span style={{
                      background: `${game.accent}33`,
                      color: game.accent,
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: 20,
                      border: `1px solid ${game.accent}55`,
                      animation: 'badge-pulse 2s ease-in-out infinite',
                      display: 'inline-block',
                    }}>👶 {game.ageRange}</span>
                  </div>

                  <h3 style={{ color: 'white', fontSize: 20, fontWeight: 700, margin: '0 0 6px' }}>
                    {game.name}
                  </h3>
                  <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: 13, margin: '0 0 16px', lineHeight: 1.6 }}>
                    {game.description}
                  </p>

                  {/* Tags */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18 }}>
                    {game.tags.map(tag => (
                      <span key={tag} style={{
                        background: 'rgba(255,255,255,0.08)',
                        color: 'rgba(255,255,255,0.7)',
                        fontSize: 11,
                        padding: '3px 9px',
                        borderRadius: 20,
                      }}>#{tag}</span>
                    ))}
                  </div>

                  {/* CTA */}
                  <button className="start-btn" style={{
                    width: '100%',
                    padding: '11px',
                    borderRadius: 12,
                    border: 'none',
                    background: 'linear-gradient(135deg, #f6c90e, #ff6b35)',
                    color: 'white',
                    fontSize: 15,
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 14px rgba(246,201,14,0.3)',
                    letterSpacing: '0.5px',
                  }}>
                    ▶ 开始游戏！
                  </button>
                </div>
              </Link>
            ))}
          </div>

          {/* Section: Coming Soon */}
          <h2 style={{ color: '#4b5563', fontSize: 13, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 16 }}>
            🚀 即将推出
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 14 }}>
            {COMING_SOON.map(game => (
              <div key={game.name} className="coming-card" style={{
                background: 'rgba(255,255,255,0.03)',
                borderRadius: 16,
                padding: '20px 18px',
                border: '1.5px dashed rgba(255,255,255,0.08)',
              }}>
                <div style={{ fontSize: 36, marginBottom: 8, filter: 'grayscale(0.3)' }}>{game.emoji}</div>
                <h3 style={{ color: '#6b7280', fontSize: 15, fontWeight: 600, margin: '0 0 4px' }}>{game.name}</h3>
                <p style={{ color: '#4b5563', fontSize: 12, margin: 0, lineHeight: 1.5 }}>{game.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div style={{ textAlign: 'center', marginTop: 48, position: 'relative' }}>
          <Link href="/" style={{
            color: '#4b5563',
            textDecoration: 'none',
            fontSize: 13,
            padding: '8px 20px',
            borderRadius: 20,
            border: '1px solid rgba(255,255,255,0.08)',
            transition: 'color 0.2s',
          }}>
            ← 返回主界面
          </Link>
        </div>
      </div>
    </>
  )
}
