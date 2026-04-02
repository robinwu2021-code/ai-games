'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'

// ─── Types ────────────────────────────────────────────────────────────────────

type Difficulty = 'easy' | 'normal' | 'hard'
type GameStatus = 'idle' | 'playing' | 'won'

interface Card {
  id: number
  pairId: number
  emoji: string
  name: string
  color: string
  isFlipped: boolean
  isMatched: boolean
  isShaking: boolean
  isBouncing: boolean
}

interface ConfettiPiece {
  id: number
  left: number
  color: string
  delay: number
  duration: number
  size: number
  shape: 'circle' | 'rect'
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DIFFICULTY: Record<Difficulty, { pairs: number; cols: number; label: string; stars: string; maxWidth: number }> = {
  easy:   { pairs: 6,  cols: 3, label: '简单', stars: '⭐',     maxWidth: 340 },
  normal: { pairs: 8,  cols: 4, label: '普通', stars: '⭐⭐',   maxWidth: 440 },
  hard:   { pairs: 10, cols: 5, label: '困难', stars: '⭐⭐⭐', maxWidth: 540 },
}

const ALL_DINOS = [
  { emoji: '🦕', name: '腕龙',   color: '#2d6a4f' },
  { emoji: '🦖', name: '霸王龙', color: '#9b2226' },
  { emoji: '🐲', name: '飞龙',   color: '#6a0572' },
  { emoji: '🦎', name: '蜥蜴龙', color: '#ca6702' },
  { emoji: '🐊', name: '鳄龙',   color: '#005f73' },
  { emoji: '🐢', name: '甲龙',   color: '#606c38' },
  { emoji: '🦋', name: '蝶翼龙', color: '#8b2252' },
  { emoji: '🦅', name: '翼手龙', color: '#1d3461' },
  { emoji: '🐬', name: '海中龙', color: '#0077b6' },
  { emoji: '🦁', name: '猛兽龙', color: '#ae2012' },
]

const CARD_BACK_PATTERNS = [
  'radial-gradient(circle at 30% 30%, #6c63ff33 0%, transparent 50%), radial-gradient(circle at 70% 70%, #ff637833 0%, transparent 50%), linear-gradient(135deg, #1e1b4b, #312e81)',
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function createCards(difficulty: Difficulty): Card[] {
  const { pairs } = DIFFICULTY[difficulty]
  const dinos = ALL_DINOS.slice(0, pairs)
  const cards: Card[] = []
  dinos.forEach((dino, pairId) => {
    cards.push(
      { id: pairId * 2,     pairId, ...dino, isFlipped: false, isMatched: false, isShaking: false, isBouncing: false },
      { id: pairId * 2 + 1, pairId, ...dino, isFlipped: false, isMatched: false, isShaking: false, isBouncing: false },
    )
  })
  return shuffle(cards)
}

function formatTime(s: number): string {
  return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`
}

// ─── Win Screen ───────────────────────────────────────────────────────────────

function WinScreen({
  moves, time, stars, onReplay, onMenu,
}: { moves: number; time: number; stars: number; onReplay: () => void; onMenu: () => void }) {
  const [confetti, setConfetti] = useState<ConfettiPiece[]>([])
  const COLORS = ['#f6c90e', '#ff6b35', '#e94560', '#4fc3f7', '#81c784', '#ce93d8', '#fff176']

  useEffect(() => {
    setConfetti(Array.from({ length: 50 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      color: COLORS[i % COLORS.length],
      delay: Math.random() * 1.5,
      duration: 2.5 + Math.random() * 2,
      size: 8 + Math.random() * 10,
      shape: Math.random() > 0.5 ? 'circle' : 'rect',
    })))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const MESSAGES = ['', '努力一下就更好了！', '非常棒！', '完美！🎉']

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', minHeight: '75vh', gap: 20, position: 'relative',
      padding: '0 16px',
    }}>
      {/* Confetti */}
      {confetti.map(c => (
        <div key={c.id} style={{
          position: 'fixed',
          top: -20,
          left: `${c.left}%`,
          width: c.size,
          height: c.size,
          backgroundColor: c.color,
          borderRadius: c.shape === 'circle' ? '50%' : 3,
          animation: `confetti-fall ${c.duration}s ${c.delay}s ease-in forwards`,
          pointerEvents: 'none',
          zIndex: 50,
        }} />
      ))}

      {/* Trophy */}
      <div style={{ fontSize: 88, animation: 'win-bounce 0.6s ease-out' }}>🏆</div>

      <div style={{ textAlign: 'center' }}>
        <h2 style={{
          fontSize: 40, fontWeight: 900, margin: '0 0 6px',
          background: 'linear-gradient(135deg, #f6c90e, #ff6b35)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
        }}>
          太棒了！
        </h2>
        <p style={{ color: '#a0aec0', fontSize: 15, margin: 0 }}>{MESSAGES[stars]}</p>
      </div>

      {/* Star rating */}
      <div style={{ display: 'flex', gap: 6 }}>
        {[1, 2, 3].map(n => (
          <span key={n} style={{
            fontSize: 40,
            filter: n <= stars ? 'drop-shadow(0 0 8px #f6c90e)' : 'grayscale(1) opacity(0.3)',
            animation: n <= stars ? `star-pop ${0.3 + n * 0.15}s cubic-bezier(.34,1.56,.64,1) both` : 'none',
          }}>⭐</span>
        ))}
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 16 }}>
        {[
          { icon: '👆', label: '步数', value: moves },
          { icon: '⏱️', label: '用时', value: formatTime(time) },
        ].map(s => (
          <div key={s.label} style={{
            background: 'rgba(255,255,255,0.07)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 14,
            padding: '14px 24px',
            textAlign: 'center',
            minWidth: 90,
          }}>
            <div style={{ fontSize: 22, marginBottom: 4 }}>{s.icon}</div>
            <div style={{ color: 'white', fontWeight: 700, fontSize: 24 }}>{s.value}</div>
            <div style={{ color: '#6b7280', fontSize: 12, marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Buttons */}
      <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
        <button onClick={onReplay} style={{
          padding: '14px 36px', borderRadius: 50, border: 'none',
          background: 'linear-gradient(135deg, #f6c90e, #ff6b35)',
          color: 'white', fontSize: 17, fontWeight: 700, cursor: 'pointer',
          boxShadow: '0 6px 20px rgba(246,201,14,0.4)',
          transition: 'transform 0.15s ease',
        }}
          onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.06)')}
          onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
        >
          🎮 再玩一次
        </button>
        <button onClick={onMenu} style={{
          padding: '14px 24px', borderRadius: 50,
          border: '2px solid rgba(255,255,255,0.2)',
          background: 'rgba(255,255,255,0.05)',
          color: 'rgba(255,255,255,0.8)', fontSize: 15, cursor: 'pointer',
          transition: 'background 0.15s ease',
        }}
          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.12)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.05)')}
        >
          🏠 换难度
        </button>
      </div>
    </div>
  )
}

// ─── Main Game Component ───────────────────────────────────────────────────────

export default function MemoryCardsGame() {
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const [cards, setCards] = useState<Card[]>([])
  const [gameStatus, setGameStatus] = useState<GameStatus>('idle')
  const [moves, setMoves] = useState(0)
  const [matches, setMatches] = useState(0)
  const [time, setTime] = useState(0)
  const [flippedIds, setFlippedIds] = useState<number[]>([])
  const [isLocked, setIsLocked] = useState(false)

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const { pairs, cols, maxWidth } = DIFFICULTY[difficulty]

  // ── Timer ──────────────────────────────────────────────────────────────────

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => () => stopTimer(), [stopTimer])

  // ── Start / Reset ──────────────────────────────────────────────────────────

  const startGame = useCallback((diff: Difficulty = difficulty) => {
    stopTimer()
    setDifficulty(diff)
    setCards(createCards(diff))
    setGameStatus('playing')
    setMoves(0)
    setMatches(0)
    setTime(0)
    setFlippedIds([])
    setIsLocked(false)
    timerRef.current = setInterval(() => setTime(t => t + 1), 1000)
  }, [difficulty, stopTimer])

  // ── Win detection ──────────────────────────────────────────────────────────

  useEffect(() => {
    if (gameStatus === 'playing' && matches > 0 && matches === pairs) {
      stopTimer()
      setTimeout(() => setGameStatus('won'), 400)
    }
  }, [matches, pairs, gameStatus, stopTimer])

  // ── Star rating ────────────────────────────────────────────────────────────

  const getStars = useCallback(() => {
    const perfect = pairs
    const good = Math.ceil(pairs * 1.5)
    if (moves <= perfect) return 3
    if (moves <= good)    return 2
    return 1
  }, [moves, pairs])

  // ── Card click ─────────────────────────────────────────────────────────────

  const handleCardClick = useCallback((cardId: number) => {
    if (isLocked || gameStatus !== 'playing') return

    // Guard: card must exist and be unflipped / unmatched
    const card = cards.find(c => c.id === cardId)
    if (!card || card.isFlipped || card.isMatched) return

    // Flip the clicked card
    setCards(prev => prev.map(c => c.id === cardId ? { ...c, isFlipped: true } : c))

    if (flippedIds.length === 0) {
      // First card of the pair
      setFlippedIds([cardId])
    } else {
      // Second card — evaluate match
      const [id1] = flippedIds
      const c1 = cards.find(c => c.id === id1)!

      setFlippedIds([])
      setMoves(m => m + 1)
      setIsLocked(true)

      if (c1.pairId === card.pairId) {
        // ✅ Match
        setTimeout(() => {
          setCards(p => p.map(c =>
            c.id === id1 || c.id === cardId
              ? { ...c, isMatched: true, isBouncing: true }
              : c
          ))
          setMatches(m => m + 1)
          setTimeout(() => {
            setCards(p => p.map(c => ({ ...c, isBouncing: false })))
          }, 700)
          setIsLocked(false)
        }, 350)
      } else {
        // ❌ No match — shake then flip back
        setTimeout(() => {
          setCards(p => p.map(c =>
            c.id === id1 || c.id === cardId ? { ...c, isShaking: true } : c
          ))
          setTimeout(() => {
            setCards(p => p.map(c =>
              c.id === id1 || c.id === cardId
                ? { ...c, isFlipped: false, isShaking: false }
                : c
            ))
            setIsLocked(false)
          }, 550)
        }, 250)
      }
    }
  }, [cards, flippedIds, isLocked, gameStatus])

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <style>{`
        @keyframes card-flip-in {
          from { transform: rotateY(0deg); }
          to   { transform: rotateY(180deg); }
        }
        @keyframes card-shake {
          0%, 100% { transform: rotateY(180deg) translateX(0); }
          20%       { transform: rotateY(180deg) translateX(-5px) rotate(-1deg); }
          40%       { transform: rotateY(180deg) translateX(5px) rotate(1deg); }
          60%       { transform: rotateY(180deg) translateX(-4px); }
          80%       { transform: rotateY(180deg) translateX(4px); }
        }
        @keyframes card-bounce {
          0%   { transform: rotateY(180deg) scale(1); }
          30%  { transform: rotateY(180deg) scale(1.18); }
          60%  { transform: rotateY(180deg) scale(0.95); }
          80%  { transform: rotateY(180deg) scale(1.08); }
          100% { transform: rotateY(180deg) scale(1); }
        }
        @keyframes confetti-fall {
          0%   { transform: translateY(0) rotate(0deg);   opacity: 1; }
          100% { transform: translateY(110vh) rotate(720deg); opacity: 0; }
        }
        @keyframes win-bounce {
          0%   { transform: scale(0) rotate(-20deg); }
          60%  { transform: scale(1.2) rotate(10deg); }
          80%  { transform: scale(0.9) rotate(-5deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        @keyframes star-pop {
          0%   { transform: scale(0) rotate(-30deg); opacity: 0; }
          70%  { transform: scale(1.3) rotate(10deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes idle-float {
          0%, 100% { transform: translateY(0px) rotate(-3deg); }
          50%       { transform: translateY(-20px) rotate(3deg); }
        }
        @keyframes progress-fill {
          from { width: 0%; }
        }
        .card-wrap { perspective: 900px; cursor: pointer; }
        .card-inner {
          position: relative;
          width: 100%;
          height: 100%;
          transform-style: preserve-3d;
          transition: transform 0.45s cubic-bezier(0.4, 0, 0.2, 1);
          border-radius: 14px;
        }
        .card-inner.is-flipped   { transform: rotateY(180deg); }
        .card-inner.is-shaking   { animation: card-shake 0.55s ease-in-out; transform: rotateY(180deg); }
        .card-inner.is-bouncing  { animation: card-bounce 0.65s ease-out; transform: rotateY(180deg); }
        .card-face {
          position: absolute;
          inset: 0;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
          border-radius: 14px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .card-back-face  { /* default orientation */ }
        .card-front-face { transform: rotateY(180deg); }
        .card-wrap:hover .card-inner:not(.is-flipped) {
          transform: rotateY(8deg) scale(1.04);
        }
        .diff-btn { transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1); }
        .diff-btn:hover { transform: scale(1.07); }
      `}</style>

      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(160deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
        fontFamily: '"Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
        padding: '0 12px 40px',
      }}>

        {/* ── Topbar ── */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 0 12px', maxWidth: 600, margin: '0 auto',
        }}>
          <Link href="/games" style={{
            color: '#9ca3af', textDecoration: 'none', fontSize: 13,
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '7px 14px', borderRadius: 20,
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
            transition: 'background 0.15s',
          }}
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.12)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}
          >
            ← 游戏中心
          </Link>

          <h1 style={{ color: 'white', fontSize: 18, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
            🦕 恐龙记忆翻牌
          </h1>

          {/* Spacer */}
          <div style={{ width: 86 }} />
        </div>

        {/* ══════════════════════════════════════════════════════ IDLE ══ */}
        {gameStatus === 'idle' && (
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', minHeight: '75vh', gap: 28,
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 90, animation: 'idle-float 3s ease-in-out infinite', display: 'inline-block' }}>🦕</div>
              <h2 style={{ color: 'white', fontSize: 30, fontWeight: 900, margin: '12px 0 6px' }}>恐龙记忆翻牌</h2>
              <p style={{ color: '#9ca3af', fontSize: 15, margin: 0 }}>翻开卡片，找到成对的恐龙！</p>
            </div>

            {/* Rules */}
            <div style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 16, padding: '16px 24px',
              maxWidth: 300, width: '100%',
            }}>
              {[
                { icon: '👆', text: '点击翻开两张卡片' },
                { icon: '🔍', text: '找到相同的恐龙配对' },
                { icon: '🏆', text: '全部配对完成就赢了！' },
              ].map(r => (
                <div key={r.icon} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span style={{ fontSize: 18 }}>{r.icon}</span>
                  <span style={{ color: 'rgba(255,255,255,0.75)', fontSize: 14 }}>{r.text}</span>
                </div>
              ))}
            </div>

            {/* Difficulty picker */}
            <div>
              <p style={{ color: '#6b7280', fontSize: 12, textAlign: 'center', marginBottom: 10, letterSpacing: '0.08em' }}>
                选择难度
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                {(Object.keys(DIFFICULTY) as Difficulty[]).map(d => {
                  const cfg = DIFFICULTY[d]
                  const active = difficulty === d
                  return (
                    <button key={d} className="diff-btn" onClick={() => setDifficulty(d)} style={{
                      padding: '11px 22px', borderRadius: 12,
                      border: `2px solid ${active ? '#f6c90e' : 'rgba(255,255,255,0.12)'}`,
                      background: active ? 'rgba(246,201,14,0.15)' : 'rgba(255,255,255,0.04)',
                      color: active ? '#f6c90e' : 'rgba(255,255,255,0.6)',
                      fontSize: 14, fontWeight: active ? 700 : 400,
                      cursor: 'pointer',
                    }}>
                      {cfg.stars}<br />
                      <span style={{ fontSize: 12 }}>{cfg.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              onClick={() => startGame()}
              style={{
                padding: '17px 56px', borderRadius: 50, border: 'none',
                background: 'linear-gradient(135deg, #f6c90e, #ff6b35)',
                color: 'white', fontSize: 20, fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 6px 24px rgba(246,201,14,0.45)',
                letterSpacing: '0.5px',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'scale(1.06)'
                e.currentTarget.style.boxShadow = '0 10px 32px rgba(246,201,14,0.55)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = 'scale(1)'
                e.currentTarget.style.boxShadow = '0 6px 24px rgba(246,201,14,0.45)'
              }}
            >
              🎮 开始游戏！
            </button>
          </div>
        )}

        {/* ══════════════════════════════════════════════════ PLAYING ══ */}
        {gameStatus === 'playing' && (
          <>
            {/* Score bar */}
            <div style={{
              display: 'flex', justifyContent: 'center', gap: 12,
              marginBottom: 20, flexWrap: 'wrap',
            }}>
              {[
                { icon: '🎯', label: '配对', value: `${matches} / ${pairs}` },
                { icon: '👆', label: '步数', value: moves },
                { icon: '⏱️', label: '用时', value: formatTime(time) },
              ].map(s => (
                <div key={s.label} style={{
                  background: 'rgba(255,255,255,0.07)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 14, padding: '10px 20px',
                  textAlign: 'center', minWidth: 80,
                }}>
                  <div style={{ fontSize: 20 }}>{s.icon}</div>
                  <div style={{ color: 'white', fontWeight: 700, fontSize: 20, lineHeight: 1.2 }}>{s.value}</div>
                  <div style={{ color: '#6b7280', fontSize: 11, marginTop: 2 }}>{s.label}</div>
                </div>
              ))}
            </div>

            {/* Progress bar */}
            <div style={{ maxWidth: maxWidth, margin: '0 auto 16px', height: 6, background: 'rgba(255,255,255,0.08)', borderRadius: 3 }}>
              <div style={{
                height: '100%', borderRadius: 3,
                background: 'linear-gradient(90deg, #f6c90e, #ff6b35)',
                width: `${(matches / pairs) * 100}%`,
                transition: 'width 0.4s ease',
              }} />
            </div>

            {/* Card grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${cols}, 1fr)`,
              gap: 10,
              maxWidth: maxWidth,
              margin: '0 auto',
            }}>
              {cards.map(card => (
                <div
                  key={card.id}
                  className="card-wrap"
                  onClick={() => handleCardClick(card.id)}
                  style={{ height: 90, userSelect: 'none' }}
                >
                  <div className={[
                    'card-inner',
                    (card.isFlipped || card.isMatched) ? 'is-flipped' : '',
                    card.isShaking  ? 'is-shaking'  : '',
                    card.isBouncing ? 'is-bouncing'  : '',
                  ].filter(Boolean).join(' ')}>

                    {/* ── Back face (question mark) ── */}
                    <div className="card-face card-back-face" style={{ background: CARD_BACK_PATTERNS[0] }}>
                      {/* Decorative dots */}
                      {[...Array(6)].map((_, i) => (
                        <div key={i} style={{
                          position: 'absolute',
                          width: 6, height: 6, borderRadius: '50%',
                          background: 'rgba(255,255,255,0.12)',
                          left: `${15 + (i % 3) * 35}%`,
                          top: `${20 + Math.floor(i / 3) * 55}%`,
                        }} />
                      ))}
                      <span style={{ fontSize: 30, position: 'relative', zIndex: 1, filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.4))' }}>❓</span>
                    </div>

                    {/* ── Front face (dinosaur) ── */}
                    <div className="card-face card-front-face" style={{
                      background: card.isMatched
                        ? `linear-gradient(145deg, ${card.color}ee, ${card.color}bb)`
                        : `linear-gradient(145deg, ${card.color}dd, ${card.color}99)`,
                      border: card.isMatched
                        ? '2px solid rgba(255,215,0,0.7)'
                        : '1.5px solid rgba(255,255,255,0.2)',
                      boxShadow: card.isMatched ? '0 0 18px rgba(255,215,0,0.4), inset 0 1px 0 rgba(255,255,255,0.2)' : 'none',
                    }}>
                      {card.isMatched && (
                        <div style={{
                          position: 'absolute', inset: 0,
                          background: 'radial-gradient(circle at 50% 40%, rgba(255,255,255,0.15) 0%, transparent 65%)',
                        }} />
                      )}
                      <span style={{ fontSize: 34, position: 'relative', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' }}>
                        {card.emoji}
                      </span>
                      <span style={{
                        color: 'rgba(255,255,255,0.9)',
                        fontSize: 11,
                        fontWeight: 700,
                        marginTop: 4,
                        textShadow: '0 1px 3px rgba(0,0,0,0.5)',
                      }}>
                        {card.name}
                      </span>
                      {card.isMatched && (
                        <div style={{
                          position: 'absolute', top: 4, right: 5,
                          fontSize: 13,
                          filter: 'drop-shadow(0 0 4px gold)',
                        }}>✓</div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Reset */}
            <div style={{ textAlign: 'center', marginTop: 24 }}>
              <button onClick={() => startGame()} style={{
                padding: '9px 22px', borderRadius: 20,
                border: '1.5px solid rgba(255,255,255,0.15)',
                background: 'rgba(255,255,255,0.05)',
                color: 'rgba(255,255,255,0.6)',
                fontSize: 13, cursor: 'pointer',
                transition: 'all 0.15s',
              }}
                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.05)')}
              >
                🔄 重新开始
              </button>
            </div>
          </>
        )}

        {/* ══════════════════════════════════════════════════════ WON ══ */}
        {gameStatus === 'won' && (
          <WinScreen
            moves={moves}
            time={time}
            stars={getStars()}
            onReplay={() => startGame()}
            onMenu={() => { setGameStatus('idle'); setDifficulty(difficulty) }}
          />
        )}
      </div>
    </>
  )
}
