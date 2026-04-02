'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'

// ─── Types ────────────────────────────────────────────────────────────────────

type GameStatus = 'idle' | 'playing' | 'over'
type BubbleStatus = 'falling' | 'selected' | 'popping' | 'shaking'

interface Bubble {
  id: number
  num: number
  x: number        // center px from left
  y: number        // center px from top
  speed: number    // px per frame
  color: string
  glow: string
  status: BubbleStatus
}

// ─── Config ───────────────────────────────────────────────────────────────────

const TARGET = 10
const BUBBLE_SIZE = 72
const MAX_BUBBLES = 12
const FRAME_MS = 1000 / 30   // 30 fps

const PALETTE: Array<{ color: string; glow: string } | null> = [
  null,
  { color: '#ff6b6b', glow: 'rgba(255,107,107,0.55)' },
  { color: '#ff9a3c', glow: 'rgba(255,154,60,0.55)'  },
  { color: '#fbbf24', glow: 'rgba(251,191,36,0.55)'  },
  { color: '#4ade80', glow: 'rgba(74,222,128,0.55)'  },
  { color: '#38bdf8', glow: 'rgba(56,189,248,0.55)'  },
  { color: '#a78bfa', glow: 'rgba(167,139,250,0.55)' },
  { color: '#f472b6', glow: 'rgba(244,114,182,0.55)' },
  { color: '#34d399', glow: 'rgba(52,211,153,0.55)'  },
  { color: '#fb923c', glow: 'rgba(251,146,60,0.55)'  },
]

let uid = 0

function makeBubble(level: number, areaW: number): Bubble {
  const num = Math.ceil(Math.random() * 9)
  const { color, glow } = PALETTE[num]!
  return {
    id: uid++,
    num,
    x: BUBBLE_SIZE / 2 + Math.random() * (areaW - BUBBLE_SIZE),
    y: -BUBBLE_SIZE,
    speed: 0.9 + level * 0.35 + Math.random() * 0.3,
    color,
    glow,
    status: 'falling',
  }
}

// ─── Game Over Screen ─────────────────────────────────────────────────────────

function GameOverScreen({ score, level, onRestart, onMenu }: {
  score: number; level: number; onRestart: () => void; onMenu: () => void
}) {
  const rank = score >= 200 ? '🏆 传奇！' : score >= 100 ? '🥇 优秀！' : score >= 50 ? '🥈 不错！' : '🎯 继续加油！'

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', height: '100%', gap: 22, padding: '0 24px',
    }}>
      <div style={{ fontSize: 78, animation: 'np-float 3s ease-in-out infinite' }}>💥</div>

      <div style={{ textAlign: 'center' }}>
        <h2 style={{
          color: '#f87171', fontSize: 34, fontWeight: 900, margin: '0 0 6px',
          textShadow: '0 0 24px rgba(248,113,113,0.5)',
        }}>游戏结束！</h2>
        <p style={{ color: '#fbbf24', fontSize: 16, margin: 0, fontWeight: 600 }}>{rank}</p>
      </div>

      <div style={{ display: 'flex', gap: 14 }}>
        {[
          { icon: '🌟', label: '总分', value: score },
          { icon: '🚀', label: '等级', value: `Lv.${level}` },
        ].map(s => (
          <div key={s.label} style={{
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 14, padding: '14px 26px', textAlign: 'center', minWidth: 90,
          }}>
            <div style={{ fontSize: 22 }}>{s.icon}</div>
            <div style={{ color: 'white', fontWeight: 700, fontSize: 26 }}>{s.value}</div>
            <div style={{ color: '#6b7280', fontSize: 12, marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
        <button onClick={onRestart} style={{
          padding: '14px 38px', borderRadius: 50, border: 'none',
          background: 'linear-gradient(135deg, #f59e0b, #ef4444)',
          color: 'white', fontSize: 17, fontWeight: 700, cursor: 'pointer',
          boxShadow: '0 6px 22px rgba(245,158,11,0.4)',
          transition: 'transform 0.15s',
        }}
          onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.06)')}
          onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
        >🎮 再来一局</button>
        <button onClick={onMenu} style={{
          padding: '14px 24px', borderRadius: 50,
          border: '2px solid rgba(255,255,255,0.18)',
          background: 'rgba(255,255,255,0.04)',
          color: 'rgba(255,255,255,0.75)', fontSize: 15, cursor: 'pointer',
        }}>🏠 菜单</button>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function NumberPopGame() {
  // ── Refs (game-loop source of truth) ─────────────────────────────────────
  const bubblesRef    = useRef<Bubble[]>([])
  const livesRef      = useRef(3)
  const comboRef      = useRef(0)
  const scoreRef      = useRef(0)
  const levelRef      = useRef(1)
  const selIdRef      = useRef<number | null>(null)
  const areaRef       = useRef<HTMLDivElement>(null)
  const loopRef       = useRef<ReturnType<typeof setInterval> | null>(null)
  const spawnCheckRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const lastSpawnRef  = useRef(0)
  const spawnCountRef = useRef(0)

  // ── Display state (UI) ────────────────────────────────────────────────────
  const [bubbles,  setBubbles]  = useState<Bubble[]>([])
  const [lives,    setLives]    = useState(3)
  const [score,    setScore]    = useState(0)
  const [combo,    setCombo]    = useState(0)
  const [level,    setLevel]    = useState(1)
  const [status,   setStatus]   = useState<GameStatus>('idle')
  const [comboBig, setComboBig] = useState(false)

  // ── Cleanup ───────────────────────────────────────────────────────────────
  const stopAll = useCallback(() => {
    if (loopRef.current)       clearInterval(loopRef.current)
    if (spawnCheckRef.current) clearInterval(spawnCheckRef.current)
    loopRef.current = null
    spawnCheckRef.current = null
  }, [])

  useEffect(() => () => stopAll(), [stopAll])

  // ── Bubble click ──────────────────────────────────────────────────────────
  const onBubbleClick = useCallback((id: number) => {
    const all = bubblesRef.current
    const b = all.find(x => x.id === id)
    if (!b || b.status === 'popping') return

    const sel = selIdRef.current

    // Deselect
    if (sel === id) {
      selIdRef.current = null
      bubblesRef.current = all.map(x => x.id === id ? { ...x, status: 'falling' } : x)
      setBubbles([...bubblesRef.current])
      return
    }

    // First pick
    if (sel === null) {
      selIdRef.current = id
      bubblesRef.current = all.map(x => x.id === id ? { ...x, status: 'selected' } : x)
      setBubbles([...bubblesRef.current])
      return
    }

    // Second pick
    const a = all.find(x => x.id === sel)
    if (!a) {
      selIdRef.current = id
      bubblesRef.current = all.map(x => x.id === id ? { ...x, status: 'selected' } : x)
      setBubbles([...bubblesRef.current])
      return
    }

    selIdRef.current = null

    if (a.num + b.num === TARGET) {
      // ✅ Match!
      const nc = comboRef.current + 1
      comboRef.current = nc
      scoreRef.current += 10 + (nc - 1) * 5
      setScore(scoreRef.current)
      setCombo(nc)
      if (nc > 1) { setComboBig(true); setTimeout(() => setComboBig(false), 600) }

      bubblesRef.current = all.map(x =>
        x.id === sel || x.id === id ? { ...x, status: 'popping' as BubbleStatus } : x
      )
      setBubbles([...bubblesRef.current])

      setTimeout(() => {
        bubblesRef.current = bubblesRef.current.filter(x => x.id !== sel && x.id !== id)
        setBubbles([...bubblesRef.current])
      }, 360)
    } else {
      // ❌ Mismatch
      comboRef.current = 0
      setCombo(0)

      bubblesRef.current = all.map(x =>
        x.id === sel || x.id === id ? { ...x, status: 'shaking' as BubbleStatus } : x
      )
      setBubbles([...bubblesRef.current])

      setTimeout(() => {
        bubblesRef.current = bubblesRef.current.map(x =>
          x.id === sel || x.id === id ? { ...x, status: 'falling' as BubbleStatus } : x
        )
        setBubbles([...bubblesRef.current])
      }, 520)
    }
  }, [])

  // ── Start game ────────────────────────────────────────────────────────────
  const startGame = useCallback(() => {
    stopAll()
    uid = 0
    bubblesRef.current = []
    livesRef.current = 3
    comboRef.current = 0
    scoreRef.current = 0
    levelRef.current = 1
    selIdRef.current = null
    spawnCountRef.current = 0
    lastSpawnRef.current = Date.now()

    setBubbles([])
    setLives(3)
    setScore(0)
    setCombo(0)
    setLevel(1)
    setStatus('playing')

    const areaH = areaRef.current?.clientHeight ?? window.innerHeight - 56

    // ── Game loop (30 fps) ──────────────────────────────────────────────────
    loopRef.current = setInterval(() => {
      const escaped: number[] = []

      bubblesRef.current = bubblesRef.current
        .map(b => {
          if (b.status === 'popping' || b.status === 'shaking') return b
          const ny = b.y + b.speed
          if (ny > areaH + BUBBLE_SIZE / 2) { escaped.push(b.id); return b }
          return { ...b, y: ny }
        })
        .filter(b => !escaped.includes(b.id))

      if (escaped.length > 0) {
        if (selIdRef.current !== null && escaped.includes(selIdRef.current)) {
          selIdRef.current = null
        }
        livesRef.current = Math.max(0, livesRef.current - escaped.length)
        comboRef.current = 0
        setLives(livesRef.current)
        setCombo(0)

        if (livesRef.current <= 0) {
          stopAll()
          setBubbles([...bubblesRef.current])
          setStatus('over')
          return
        }
      }

      setBubbles([...bubblesRef.current])
    }, FRAME_MS)

    // ── Spawn loop ──────────────────────────────────────────────────────────
    spawnCheckRef.current = setInterval(() => {
      const now = Date.now()
      const spawnMs = Math.max(750, 2300 - levelRef.current * 280)
      if (now - lastSpawnRef.current < spawnMs) return
      lastSpawnRef.current = now

      spawnCountRef.current++
      // Level up every 8 successful spawns
      if (spawnCountRef.current % 8 === 0 && levelRef.current < 6) {
        levelRef.current++
        setLevel(levelRef.current)
      }

      if (bubblesRef.current.length < MAX_BUBBLES) {
        const w = areaRef.current?.clientWidth ?? 360
        bubblesRef.current = [...bubblesRef.current, makeBubble(levelRef.current, w)]
      }
    }, 180)
  }, [stopAll])

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <>
      <style>{`
        @keyframes np-pop {
          0%   { transform: translate(-50%,-50%) scale(1);   opacity: 1; }
          55%  { transform: translate(-50%,-50%) scale(1.7); opacity: 0.6; }
          100% { transform: translate(-50%,-50%) scale(2.3); opacity: 0; }
        }
        @keyframes np-shake {
          0%,100% { transform: translate(-50%,-50%) translateX(0) rotate(0deg); }
          20%      { transform: translate(-50%,-50%) translateX(-8px) rotate(-5deg); }
          40%      { transform: translate(-50%,-50%) translateX(8px)  rotate(5deg); }
          60%      { transform: translate(-50%,-50%) translateX(-5px) rotate(-2deg); }
          80%      { transform: translate(-50%,-50%) translateX(5px)  rotate(2deg); }
        }
        @keyframes np-select-pulse {
          0%,100% { transform: translate(-50%,-50%) scale(1.07); }
          50%      { transform: translate(-50%,-50%) scale(1.14); }
        }
        @keyframes np-combo-pop {
          0%   { transform: scale(1); }
          45%  { transform: scale(1.45); }
          100% { transform: scale(1); }
        }
        @keyframes np-float {
          0%,100% { transform: translateY(0); }
          50%      { transform: translateY(-14px); }
        }
        @keyframes np-danger-flash {
          0%,100% { background: rgba(239,68,68,0); }
          50%      { background: rgba(239,68,68,0.12); }
        }
        .np-bubble {
          position: absolute;
          width: ${BUBBLE_SIZE}px;
          height: ${BUBBLE_SIZE}px;
          border-radius: 50%;
          transform: translate(-50%, -50%);
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; user-select: none;
        }
        .np-bubble.selected {
          animation: np-select-pulse 0.75s ease-in-out infinite;
        }
        .np-bubble.popping {
          animation: np-pop 0.36s ease-out forwards;
          pointer-events: none;
        }
        .np-bubble.shaking {
          animation: np-shake 0.52s ease-in-out;
        }
        .np-combo.big {
          animation: np-combo-pop 0.6s cubic-bezier(.34,1.56,.64,1);
        }
      `}</style>

      <div style={{
        height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        background: 'linear-gradient(180deg, #06040f 0%, #0c0b28 55%, #08061a 100%)',
        fontFamily: '"Segoe UI","PingFang SC","Microsoft YaHei",system-ui,sans-serif',
        userSelect: 'none',
      }}>

        {/* ═══ Header ══════════════════════════════════════════════════════════ */}
        <header style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '10px 16px', flexShrink: 0,
          background: 'rgba(0,0,0,0.35)', backdropFilter: 'blur(12px)',
          borderBottom: '1px solid rgba(255,255,255,0.06)', zIndex: 20,
        }}>
          <Link href="/games" style={{
            color: '#9ca3af', textDecoration: 'none', fontSize: 13,
            padding: '6px 14px', borderRadius: 20,
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
          }}>← 游戏中心</Link>

          <h1 style={{ color: 'white', fontSize: 17, fontWeight: 700, margin: 0 }}>
            🔢 数字消消乐
          </h1>

          {/* Lives */}
          <div style={{ display: 'flex', gap: 4, minWidth: 80, justifyContent: 'flex-end' }}>
            {[0, 1, 2].map(i => (
              <span key={i} style={{
                fontSize: 22,
                filter: i < lives ? 'drop-shadow(0 0 4px #ef4444)' : 'grayscale(1) opacity(0.25)',
                transition: 'filter 0.3s',
              }}>❤️</span>
            ))}
          </div>
        </header>

        {/* ═══ Game area ════════════════════════════════════════════════════════ */}
        <div ref={areaRef} style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>

          {/* ── Low life warning overlay ───────────────────────────────────── */}
          {status === 'playing' && lives === 1 && (
            <div style={{
              position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1,
              animation: 'np-danger-flash 1s ease-in-out infinite',
              border: '3px solid rgba(239,68,68,0.4)',
            }} />
          )}

          {/* ══════════════════════════════════════════════════════ IDLE ═══ */}
          {status === 'idle' && (
            <div style={{
              position: 'absolute', inset: 0,
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              gap: 22, padding: '0 24px', overflowY: 'auto',
            }}>
              <div style={{ fontSize: 76, animation: 'np-float 3s ease-in-out infinite' }}>🔢</div>

              <div style={{ textAlign: 'center' }}>
                <h2 style={{ color: 'white', fontSize: 28, fontWeight: 900, margin: '0 0 8px' }}>数字消消乐</h2>
                <p style={{ color: '#9ca3af', margin: 0, fontSize: 15 }}>
                  点击两个数字，相加等于&nbsp;
                  <span style={{ color: '#fbbf24', fontWeight: 800, fontSize: 20 }}>10</span>
                  &nbsp;就消除！
                </p>
              </div>

              {/* Rules */}
              <div style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 16, padding: '16px 22px',
                maxWidth: 320, width: '100%',
              }}>
                {[
                  { icon: '👆', text: '点击气泡选中它（再点取消选中）' },
                  { icon: '🎯', text: '选中另一个气泡，两数相加=10则消除' },
                  { icon: '⚡', text: '连续消除会触发连击加分！' },
                  { icon: '⚠️', text: '气泡落底失去❤️，共3条命' },
                ].map(r => (
                  <div key={r.icon} style={{ display: 'flex', gap: 10, marginBottom: 10, alignItems: 'flex-start' }}>
                    <span style={{ fontSize: 16, flexShrink: 0, marginTop: 1 }}>{r.icon}</span>
                    <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 1.55 }}>{r.text}</span>
                  </div>
                ))}
              </div>

              {/* Example pairs */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 340 }}>
                <span style={{ color: '#6b7280', fontSize: 13, alignSelf: 'center' }}>配对例子：</span>
                {[[1,9],[2,8],[3,7],[4,6],[5,5]].map(([a, b]) => (
                  <span key={a} style={{
                    background: `${PALETTE[a]!.color}1a`,
                    border: `1px solid ${PALETTE[a]!.color}55`,
                    color: PALETTE[a]!.color,
                    padding: '4px 11px', borderRadius: 20,
                    fontSize: 13, fontWeight: 700,
                  }}>{a}＋{b}</span>
                ))}
              </div>

              <button onClick={startGame} style={{
                padding: '17px 58px', borderRadius: 50, border: 'none',
                background: 'linear-gradient(135deg, #f59e0b, #ef4444)',
                color: 'white', fontSize: 20, fontWeight: 800, cursor: 'pointer',
                boxShadow: '0 6px 24px rgba(245,158,11,0.4)',
                letterSpacing: '0.5px', transition: 'transform 0.15s ease',
              }}
                onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.06)')}
                onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
              >🚀 开始！</button>
            </div>
          )}

          {/* ══════════════════════════════════════════════════ PLAYING ═══ */}
          {status === 'playing' && (
            <>
              {/* HUD (top overlay) */}
              <div style={{
                position: 'absolute', top: 10, left: 0, right: 0,
                display: 'flex', justifyContent: 'center', gap: 10,
                zIndex: 10, pointerEvents: 'none',
              }}>
                {/* Target */}
                <div style={{
                  background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(251,191,36,0.35)',
                  borderRadius: 12, padding: '6px 16px', textAlign: 'center', minWidth: 68,
                }}>
                  <div style={{ color: '#9ca3af', fontSize: 10, letterSpacing: '0.08em', marginBottom: 1 }}>目标</div>
                  <div style={{ color: '#fbbf24', fontWeight: 900, fontSize: 24 }}>{TARGET}</div>
                </div>

                {/* Score */}
                <div style={{
                  background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 12, padding: '6px 16px', textAlign: 'center', minWidth: 68,
                }}>
                  <div style={{ color: '#9ca3af', fontSize: 10, letterSpacing: '0.08em', marginBottom: 1 }}>分数</div>
                  <div style={{ color: 'white', fontWeight: 900, fontSize: 24 }}>{score}</div>
                </div>

                {/* Level */}
                <div style={{
                  background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(167,139,250,0.35)',
                  borderRadius: 12, padding: '6px 16px', textAlign: 'center', minWidth: 68,
                }}>
                  <div style={{ color: '#9ca3af', fontSize: 10, letterSpacing: '0.08em', marginBottom: 1 }}>等级</div>
                  <div style={{ color: '#a78bfa', fontWeight: 900, fontSize: 24 }}>Lv.{level}</div>
                </div>

                {/* Combo badge */}
                {combo > 1 && (
                  <div className={`np-combo ${comboBig ? 'big' : ''}`} style={{
                    background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)',
                    border: '1px solid rgba(245,158,11,0.5)',
                    borderRadius: 12, padding: '6px 14px', textAlign: 'center',
                    minWidth: 60,
                  }}>
                    <div style={{ color: '#fbbf24', fontSize: 10, letterSpacing: '0.08em', marginBottom: 1 }}>连击</div>
                    <div style={{
                      fontWeight: 900, fontSize: 22,
                      background: 'linear-gradient(135deg, #fbbf24, #ef4444)',
                      WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
                    }}>×{combo}</div>
                  </div>
                )}
              </div>

              {/* ── Bubbles ─────────────────────────────────────────────── */}
              {bubbles.map(b => (
                <div
                  key={b.id}
                  className={`np-bubble ${b.status}`}
                  onClick={() => onBubbleClick(b.id)}
                  style={{
                    left: b.x, top: b.y,
                    background: `radial-gradient(circle at 34% 28%, rgba(255,255,255,0.38), ${b.color}20 58%, ${b.color}0a)`,
                    border: `2.5px solid ${b.color}`,
                    boxShadow: b.status === 'selected'
                      ? `0 0 22px ${b.glow}, 0 0 44px ${b.glow}, 0 0 66px ${b.glow}55, inset 0 0 14px rgba(255,255,255,0.18)`
                      : `0 0 10px ${b.glow}, 0 2px 12px rgba(0,0,0,0.4), inset 0 0 8px rgba(255,255,255,0.07)`,
                  }}
                >
                  {/* Gloss highlight */}
                  <div style={{
                    position: 'absolute', top: 9, left: 14,
                    width: 22, height: 10, borderRadius: '50%',
                    background: 'rgba(255,255,255,0.42)',
                    filter: 'blur(2px)', pointerEvents: 'none',
                  }} />
                  {/* Number */}
                  <span style={{
                    color: b.color, fontSize: 26, fontWeight: 900,
                    textShadow: `0 0 10px ${b.glow}`,
                    position: 'relative', zIndex: 1,
                  }}>{b.num}</span>

                  {/* Selection ring */}
                  {b.status === 'selected' && (
                    <div style={{
                      position: 'absolute', inset: -5,
                      borderRadius: '50%',
                      border: `3px solid ${b.color}`,
                      opacity: 0.6,
                      pointerEvents: 'none',
                    }} />
                  )}
                </div>
              ))}

              {/* Hint */}
              <div style={{
                position: 'absolute', bottom: 10, left: 0, right: 0,
                textAlign: 'center', color: 'rgba(255,255,255,0.12)',
                fontSize: 12, pointerEvents: 'none',
              }}>
                点击两个相加等于 {TARGET} 的气泡
              </div>
            </>
          )}

          {/* ══════════════════════════════════════════════════ GAME OVER ═ */}
          {status === 'over' && (
            <GameOverScreen
              score={score}
              level={level}
              onRestart={startGame}
              onMenu={() => setStatus('idle')}
            />
          )}
        </div>
      </div>
    </>
  )
}
