'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import Link from 'next/link'

// ─── Types ────────────────────────────────────────────────────────────────────

interface PieceDef {
  id: number
  shape: string      // SVG path, 100×100 viewBox
  color: string
  label: string
}

interface SlotDef {
  id: number
  x: number          // center x % of board width
  y: number          // center y % of board height
  shape: string
  pieceId: number
}

interface Puzzle {
  id: string
  name: string
  emoji: string
  bgFrom: string
  bgTo: string
  description: string
  pieces: PieceDef[]
  slots: SlotDef[]
}

// ─── SVG shapes (100×100 viewBox) ────────────────────────────────────────────

const S = {
  circle:   'M50,10 A40,40 0 1,1 49.99,10 Z',
  square:   'M10,10 L90,10 L90,90 L10,90 Z',
  triangle: 'M50,8 L92,88 L8,88 Z',
  star:     'M50,5 L61,35 L95,35 L68,57 L79,91 L50,70 L21,91 L32,57 L5,35 L39,35 Z',
  heart:    'M50,82 C50,82 12,56 12,30 C12,17 21,10 33,14 C40,17 46,23 50,31 C54,23 60,17 67,14 C79,10 88,17 88,30 C88,56 50,82 50,82 Z',
  diamond:  'M50,5 L95,50 L50,95 L5,50 Z',
  pentagon: 'M50,5 L96,36 L78,90 L22,90 L4,36 Z',
  hexagon:  'M50,5 L92,27 L92,73 L50,95 L8,73 L8,27 Z',
  // House
  houseBody: 'M5,50 L5,95 L95,95 L95,50 L50,8 Z',
  houseWin:  'M20,60 L45,60 L45,85 L20,85 Z',
  houseDoor: 'M55,95 L55,65 Q70,56 85,65 L85,95 Z',
  // Rocket
  rocketBody: 'M50,8 Q68,8 72,38 L72,78 L28,78 L28,38 Q32,8 50,8 Z',
  rocketFin1: 'M28,78 L8,96 L28,91 Z',
  rocketFin2: 'M72,78 L92,96 L72,91 Z',
  rocketWin:  'M38,28 A13,13 0 1,1 62,28 A13,13 0 1,1 38,28 Z',
}

// ─── Puzzles ──────────────────────────────────────────────────────────────────

const PUZZLES: Puzzle[] = [
  {
    id: 'shapes',
    name: '基础形状',
    emoji: '🔷',
    bgFrom: '#0c2a4a',
    bgTo: '#0a1e36',
    description: '把形状放入对应位置！',
    pieces: [
      { id: 0, shape: S.circle,   color: '#38bdf8', label: '圆形' },
      { id: 1, shape: S.square,   color: '#4ade80', label: '正方形' },
      { id: 2, shape: S.triangle, color: '#f472b6', label: '三角形' },
      { id: 3, shape: S.star,     color: '#fbbf24', label: '五角星' },
      { id: 4, shape: S.heart,    color: '#f87171', label: '爱心' },
      { id: 5, shape: S.diamond,  color: '#a78bfa', label: '菱形' },
    ],
    slots: [
      { id: 0, x: 18, y: 28, shape: S.circle,   pieceId: 0 },
      { id: 1, x: 50, y: 28, shape: S.square,   pieceId: 1 },
      { id: 2, x: 82, y: 28, shape: S.triangle, pieceId: 2 },
      { id: 3, x: 18, y: 72, shape: S.star,     pieceId: 3 },
      { id: 4, x: 50, y: 72, shape: S.heart,    pieceId: 4 },
      { id: 5, x: 82, y: 72, shape: S.diamond,  pieceId: 5 },
    ],
  },
  {
    id: 'house',
    name: '小房子',
    emoji: '🏠',
    bgFrom: '#1a2e1a',
    bgTo: '#0f1f0f',
    description: '拼出一座漂亮的小房子！',
    pieces: [
      { id: 0, shape: S.houseBody, color: '#fbbf24', label: '墙壁' },
      { id: 1, shape: S.houseWin,  color: '#7dd3fc', label: '窗户' },
      { id: 2, shape: S.houseDoor, color: '#a16207', label: '大门' },
      { id: 3, shape: S.triangle,  color: '#ef4444', label: '屋顶' },
    ],
    slots: [
      { id: 0, x: 50, y: 60, shape: S.houseBody, pieceId: 0 },
      { id: 1, x: 32, y: 55, shape: S.houseWin,  pieceId: 1 },
      { id: 2, x: 68, y: 65, shape: S.houseDoor, pieceId: 2 },
      { id: 3, x: 50, y: 22, shape: S.triangle,  pieceId: 3 },
    ],
  },
  {
    id: 'rocket',
    name: '小火箭',
    emoji: '🚀',
    bgFrom: '#0f172a',
    bgTo: '#080e1f',
    description: '组装一枚冲向宇宙的火箭！',
    pieces: [
      { id: 0, shape: S.rocketBody, color: '#c084fc', label: '箭身' },
      { id: 1, shape: S.rocketFin1, color: '#f87171', label: '左翼' },
      { id: 2, shape: S.rocketFin2, color: '#f87171', label: '右翼' },
      { id: 3, shape: S.rocketWin,  color: '#7dd3fc', label: '舷窗' },
    ],
    slots: [
      { id: 0, x: 50, y: 45, shape: S.rocketBody, pieceId: 0 },
      { id: 1, x: 28, y: 72, shape: S.rocketFin1, pieceId: 1 },
      { id: 2, x: 72, y: 72, shape: S.rocketFin2, pieceId: 2 },
      { id: 3, x: 50, y: 25, shape: S.rocketWin,  pieceId: 3 },
    ],
  },
]

// ─── Runtime state ────────────────────────────────────────────────────────────

interface GamePiece extends PieceDef {
  placed: boolean
  slotId: number | null
}

interface GameSlot extends SlotDef {
  filled: boolean
}

const SNAP_PX = 52
const PIECE_SIZE = 76

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function ShapePuzzle() {
  const [screen, setScreen]       = useState<'select' | 'play' | 'win'>('select')
  const [puzzleIdx, setPuzzleIdx] = useState(0)
  const [pieces, setPieces]       = useState<GamePiece[]>([])
  const [slots, setSlots]         = useState<GameSlot[]>([])
  const [moves, setMoves]         = useState(0)
  const [snapped, setSnapped]     = useState<number | null>(null)

  // Drag state (refs to avoid re-render on every mouse move)
  const dragging = useRef<{ pieceId: number; startX: number; startY: number } | null>(null)
  const [dragPos, setDragPos]   = useState<{ x: number; y: number } | null>(null)
  const [dragId, setDragId]     = useState<number | null>(null)

  const boardRef = useRef<HTMLDivElement>(null)

  // ── Start a puzzle ──────────────────────────────────────────────────────────
  const startPuzzle = useCallback((idx: number) => {
    const pz = PUZZLES[idx]
    // Shuffle piece order
    const order = [...pz.pieces].sort(() => Math.random() - 0.5)
    setPieces(order.map(p => ({ ...p, placed: false, slotId: null })))
    setSlots(pz.slots.map(s => ({ ...s, filled: false })))
    setPuzzleIdx(idx)
    setMoves(0)
    setDragId(null)
    setDragPos(null)
    dragging.current = null
    setScreen('play')
  }, [])

  // ── Drag start ──────────────────────────────────────────────────────────────
  const onDragStart = useCallback((pieceId: number, clientX: number, clientY: number) => {
    dragging.current = { pieceId, startX: clientX, startY: clientY }
    setDragId(pieceId)
    setDragPos({ x: clientX, y: clientY })

    // Un-fill slot if piece was placed
    setPieces(prev => {
      const p = prev.find(x => x.id === pieceId)
      if (p?.placed && p.slotId !== null) {
        setSlots(s => s.map(sl => sl.id === p.slotId ? { ...sl, filled: false } : sl))
        return prev.map(x => x.id === pieceId ? { ...x, placed: false, slotId: null } : x)
      }
      return prev
    })
  }, [])

  // ── Global mouse/touch move & up ────────────────────────────────────────────
  useEffect(() => {
    if (!dragId) return

    const onMove = (cx: number, cy: number) => {
      if (!dragging.current) return
      setDragPos({ x: cx, y: cy })
    }

    const onUp = (cx: number, cy: number) => {
      if (!dragging.current || !boardRef.current) {
        dragging.current = null
        setDragId(null); setDragPos(null)
        return
      }
      const { pieceId } = dragging.current
      dragging.current = null

      const rect = boardRef.current.getBoundingClientRect()
      // Convert cursor to % of board
      const relX = ((cx - rect.left) / rect.width)  * 100
      const relY = ((cy - rect.top)  / rect.height) * 100

      // Find matching slot
      let matched = false
      setSlots(prev => {
        const newSlots = prev.map(sl => {
          if (sl.filled || sl.pieceId !== pieceId) return sl
          const dx = relX - sl.x
          const dy = relY - sl.y
          const dist = Math.hypot(dx * rect.width / 100, dy * rect.height / 100)
          if (dist < SNAP_PX) {
            matched = true
            return { ...sl, filled: true }
          }
          return sl
        })

        if (matched) {
          const slotId = newSlots.find(sl => sl.pieceId === pieceId && sl.filled)!.id
          setPieces(p => p.map(x => x.id === pieceId ? { ...x, placed: true, slotId } : x))
          setSnapped(pieceId)
          setTimeout(() => setSnapped(null), 500)
          setMoves(m => m + 1)
          const allDone = newSlots.every(sl => sl.filled)
          if (allDone) setTimeout(() => setScreen('win'), 450)
        } else {
          setMoves(m => m + 1)
        }

        return newSlots
      })

      setDragId(null)
      setDragPos(null)
    }

    const mm = (e: MouseEvent) => onMove(e.clientX, e.clientY)
    const mu = (e: MouseEvent) => onUp(e.clientX, e.clientY)
    const tm = (e: TouchEvent) => { e.preventDefault(); onMove(e.touches[0].clientX, e.touches[0].clientY) }
    const tu = (e: TouchEvent) => { const t = e.changedTouches[0]; onUp(t.clientX, t.clientY) }

    window.addEventListener('mousemove', mm)
    window.addEventListener('mouseup', mu)
    window.addEventListener('touchmove', tm, { passive: false })
    window.addEventListener('touchend', tu)
    return () => {
      window.removeEventListener('mousemove', mm)
      window.removeEventListener('mouseup', mu)
      window.removeEventListener('touchmove', tm)
      window.removeEventListener('touchend', tu)
    }
  }, [dragId])

  const puzzle   = PUZZLES[puzzleIdx]
  const filled   = slots.filter(s => s.filled).length
  const trayPieces = pieces.filter(p => !p.placed && p.id !== dragId)

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <>
      <style>{`
        @keyframes sp-float  { 0%,100%{transform:translateY(0) rotate(-4deg)} 50%{transform:translateY(-14px) rotate(4deg)} }
        @keyframes sp-snap   { 0%{transform:scale(1.25) brightness(1.6)} 100%{transform:scale(1) brightness(1)} }
        @keyframes sp-confetti { 0%{transform:translateY(-10px) rotate(0)} 100%{transform:translateY(110vh) rotate(720deg);opacity:0} }
        @keyframes sp-trophy { 0%{transform:scale(0) rotate(-15deg)} 65%{transform:scale(1.18) rotate(8deg)} 82%{transform:scale(0.93)} 100%{transform:scale(1) rotate(0)} }
        @keyframes sp-star   { 0%{transform:scale(0) rotate(-30deg);opacity:0} 70%{transform:scale(1.3)} 100%{transform:scale(1);opacity:1} }
        @keyixin sp-pulse    { 0%,100%{opacity:.55} 50%{opacity:1} }
        .sp-snap { animation: sp-snap .45s ease-out; }
        .sp-piece {
          cursor: grab;
          transition: filter .15s, transform .15s;
          touch-action: none;
        }
        .sp-piece:hover { filter: brightness(1.2); transform: scale(1.07); }
        .sp-piece:active { cursor: grabbing; }
        .sp-slot-ghost { animation: sp-pulse 2s ease-in-out infinite; }
      `}</style>

      <div style={{
        minHeight: '100vh', display: 'flex', flexDirection: 'column',
        background: 'linear-gradient(160deg,#06040f 0%,#0d1220 55%,#06080f 100%)',
        fontFamily: '"Segoe UI","PingFang SC","Microsoft YaHei",system-ui,sans-serif',
        userSelect: 'none',
      }}>

        {/* ══ Header ══════════════════════════════════════════════════════════ */}
        <header style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '11px 16px', flexShrink: 0, zIndex: 30,
          background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(12px)',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
        }}>
          <Link href="/games" style={{
            color: '#9ca3af', textDecoration: 'none', fontSize: 13,
            padding: '6px 14px', borderRadius: 20,
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
          }}>← 游戏中心</Link>

          <h1 style={{ color: 'white', fontSize: 17, fontWeight: 700, margin: 0 }}>🧩 形状拼拼看</h1>

          {screen === 'play'
            ? <div style={{
                background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 12, padding: '5px 14px', textAlign: 'center', minWidth: 68,
              }}>
                <div style={{ color: '#6b7280', fontSize: 10 }}>进度</div>
                <div style={{ color: 'white', fontWeight: 700, fontSize: 15 }}>{filled}/{slots.length}</div>
              </div>
            : <div style={{ width: 68 }} />
          }
        </header>

        {/* ══ SELECT ══════════════════════════════════════════════════════════ */}
        {screen === 'select' && (
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            gap: 28, padding: '32px 20px',
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 72, animation: 'sp-float 3.5s ease-in-out infinite', display: 'inline-block' }}>🧩</div>
              <h2 style={{ color: 'white', fontSize: 28, fontWeight: 900, margin: '12px 0 6px' }}>形状拼拼看</h2>
              <p style={{ color: '#9ca3af', margin: 0 }}>拖动碎片，放入虚线框里！</p>
            </div>

            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 560 }}>
              {PUZZLES.map((pz, i) => (
                <button key={pz.id} onClick={() => startPuzzle(i)} style={{
                  background: `linear-gradient(145deg, ${pz.bgFrom}, ${pz.bgTo})`,
                  border: '1px solid rgba(255,255,255,0.12)', borderRadius: 20,
                  padding: '22px 28px', cursor: 'pointer', textAlign: 'center', minWidth: 140,
                  boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
                  transition: 'transform .2s, box-shadow .2s',
                }}
                  onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-7px) scale(1.03)'; e.currentTarget.style.boxShadow = '0 16px 32px rgba(0,0,0,0.45)' }}
                  onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.35)' }}
                >
                  <div style={{ fontSize: 52, marginBottom: 10 }}>{pz.emoji}</div>
                  <div style={{ color: 'white', fontSize: 17, fontWeight: 700 }}>{pz.name}</div>
                  <div style={{ color: '#9ca3af', fontSize: 12, marginTop: 5 }}>{pz.pieces.length} 块碎片</div>
                  <div style={{ color: '#6b7280', fontSize: 11, marginTop: 3 }}>{pz.description}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ══ PLAY ════════════════════════════════════════════════════════════ */}
        {screen === 'play' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 12, gap: 12, minHeight: 0 }}>

            {/* Puzzle board */}
            <div
              ref={boardRef}
              style={{
                flex: 1,
                position: 'relative',
                borderRadius: 18,
                background: `linear-gradient(145deg, ${puzzle.bgFrom}, ${puzzle.bgTo})`,
                border: '1px solid rgba(255,255,255,0.08)',
                minHeight: 280,
                overflow: 'hidden',
              }}
            >
              {/* Ghost slots */}
              {slots.map(sl => {
                const piece = pieces.find(p => p.id === sl.pieceId)!
                return (
                  <div key={sl.id} style={{
                    position: 'absolute',
                    left: `${sl.x}%`, top: `${sl.y}%`,
                    transform: 'translate(-50%,-50%)',
                    width: 80, height: 80,
                  }}>
                    {/* Dashed ghost */}
                    {!sl.filled && (
                      <svg viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.3 }}>
                        <path d={sl.shape} fill="none" stroke="white" strokeWidth="4" strokeDasharray="8 5" />
                      </svg>
                    )}
                    {/* Filled piece */}
                    {sl.filled && (
                      <div className={snapped === sl.pieceId ? 'sp-snap' : ''} style={{
                        position: 'absolute', inset: 0,
                        filter: `drop-shadow(0 0 14px ${piece.color}99)`,
                      }}>
                        <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%' }}>
                          <path d={sl.shape} fill={piece.color} stroke="rgba(255,255,255,0.3)" strokeWidth="2.5" />
                        </svg>
                        {/* Checkmark */}
                        <div style={{
                          position: 'absolute', top: -8, right: -8,
                          background: '#4ade80', borderRadius: '50%',
                          width: 20, height: 20,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 12, fontWeight: 700, color: 'white',
                          boxShadow: '0 2px 8px rgba(74,222,128,0.5)',
                        }}>✓</div>
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Board label */}
              <div style={{
                position: 'absolute', bottom: 8, right: 12,
                color: 'rgba(255,255,255,0.2)', fontSize: 11,
                pointerEvents: 'none',
              }}>把碎片拖到虚线框内</div>
            </div>

            {/* Piece tray */}
            <div style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 16, padding: '16px 12px 8px',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
            }}>
              <div style={{ color: '#6b7280', fontSize: 11, marginBottom: 4 }}>— 碎片区 —</div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center', minHeight: PIECE_SIZE + 24 }}>
                {trayPieces.length === 0 && pieces.every(p => p.placed) && (
                  <div style={{ color: '#4ade80', fontSize: 14, alignSelf: 'center' }}>🎉 全部拼好了！</div>
                )}
                {trayPieces.map(piece => (
                  <div key={piece.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <div
                      className="sp-piece"
                      style={{
                        width: PIECE_SIZE, height: PIECE_SIZE,
                        filter: `drop-shadow(0 4px 10px ${piece.color}55)`,
                        opacity: dragId === piece.id ? 0.25 : 1,
                      }}
                      onMouseDown={e => { e.preventDefault(); onDragStart(piece.id, e.clientX, e.clientY) }}
                      onTouchStart={e => { e.preventDefault(); onDragStart(piece.id, e.touches[0].clientX, e.touches[0].clientY) }}
                    >
                      <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%' }}>
                        <path d={piece.shape} fill={piece.color} stroke="rgba(255,255,255,0.25)" strokeWidth="2.5" />
                      </svg>
                    </div>
                    <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>{piece.label}</span>
                  </div>
                ))}
                {/* Placed pieces show as greyed slots */}
                {pieces.filter(p => p.placed).map(piece => (
                  <div key={`placed-${piece.id}`} style={{ width: PIECE_SIZE, height: PIECE_SIZE, opacity: 0.15 }}>
                    <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%' }}>
                      <path d={piece.shape} fill="white" />
                    </svg>
                  </div>
                ))}
              </div>
            </div>

            {/* Buttons */}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button onClick={() => startPuzzle(puzzleIdx)} style={{
                padding: '9px 22px', borderRadius: 20,
                border: '1.5px solid rgba(255,255,255,0.15)',
                background: 'rgba(255,255,255,0.05)',
                color: 'rgba(255,255,255,0.65)', fontSize: 13, cursor: 'pointer',
              }}>🔄 重置</button>
              <button onClick={() => setScreen('select')} style={{
                padding: '9px 22px', borderRadius: 20,
                border: '1.5px solid rgba(255,255,255,0.15)',
                background: 'rgba(255,255,255,0.05)',
                color: 'rgba(255,255,255,0.65)', fontSize: 13, cursor: 'pointer',
              }}>📋 选关</button>
            </div>
          </div>
        )}

        {/* ══ WIN ═════════════════════════════════════════════════════════════ */}
        {screen === 'win' && (
          <WinScreen
            puzzle={puzzle}
            moves={moves}
            onNext={() => startPuzzle((puzzleIdx + 1) % PUZZLES.length)}
            onReplay={() => startPuzzle(puzzleIdx)}
            onMenu={() => setScreen('select')}
          />
        )}
      </div>

      {/* ── Drag ghost (fixed, over everything) ─────────────────────────────── */}
      {dragId !== null && dragPos && (() => {
        const piece = pieces.find(p => p.id === dragId)
        if (!piece) return null
        const half = PIECE_SIZE / 2
        return (
          <div style={{
            position: 'fixed',
            left: dragPos.x - half, top: dragPos.y - half,
            width: PIECE_SIZE, height: PIECE_SIZE,
            zIndex: 999, pointerEvents: 'none',
            filter: `drop-shadow(0 12px 28px ${piece.color}bb)`,
            transform: 'scale(1.16)',
          }}>
            <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%' }}>
              <path d={piece.shape} fill={piece.color} stroke="rgba(255,255,255,0.5)" strokeWidth="3" />
            </svg>
          </div>
        )
      })()}
    </>
  )
}

// ─── Win Screen ───────────────────────────────────────────────────────────────

function WinScreen({ puzzle, moves, onNext, onReplay, onMenu }: {
  puzzle: Puzzle; moves: number
  onNext: () => void; onReplay: () => void; onMenu: () => void
}) {
  const [confetti, setConfetti] = useState<{ id: number; left: number; color: string; delay: number; dur: number; size: number; round: boolean }[]>([])

  useEffect(() => {
    const COLORS = ['#fbbf24','#f472b6','#38bdf8','#4ade80','#a78bfa','#f87171','#34d399']
    setConfetti(Array.from({ length: 44 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      color: COLORS[i % COLORS.length],
      delay: Math.random() * 1.4,
      dur: 2.2 + Math.random() * 2,
      size: 8 + Math.random() * 10,
      round: Math.random() > 0.5,
    })))
  }, [])

  const stars = moves <= puzzle.pieces.length ? 3 : moves <= puzzle.pieces.length * 2 ? 2 : 1
  const msgs = ['', '再努力一点！', '做得好！', '完美！🎉']

  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      gap: 20, padding: '0 24px', position: 'relative', overflow: 'hidden',
    }}>
      {confetti.map(c => (
        <div key={c.id} style={{
          position: 'fixed', top: -20, left: `${c.left}%`,
          width: c.size, height: c.size,
          backgroundColor: c.color, borderRadius: c.round ? '50%' : 3,
          animation: `sp-confetti ${c.dur}s ${c.delay}s ease-in forwards`,
          pointerEvents: 'none', zIndex: 50,
        }} />
      ))}

      <div style={{ fontSize: 88, animation: 'sp-trophy .7s cubic-bezier(.34,1.56,.64,1)' }}>
        {puzzle.emoji}
      </div>

      <div style={{ textAlign: 'center' }}>
        <h2 style={{
          fontSize: 36, fontWeight: 900, margin: '0 0 6px',
          background: 'linear-gradient(135deg,#fbbf24,#f472b6)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
        }}>拼好啦！</h2>
        <p style={{ color: '#9ca3af', margin: 0, fontSize: 15 }}>{puzzle.name} · {msgs[stars]}</p>
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        {[1, 2, 3].map(n => (
          <span key={n} style={{
            fontSize: 40,
            filter: n <= stars ? 'drop-shadow(0 0 10px #fbbf24)' : 'grayscale(1) opacity(0.22)',
            animation: n <= stars ? `sp-star ${0.35 + n * 0.15}s cubic-bezier(.34,1.56,.64,1) both` : 'none',
          }}>⭐</span>
        ))}
      </div>

      <div style={{
        background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 14, padding: '12px 30px', textAlign: 'center',
      }}>
        <div style={{ fontSize: 22 }}>👆</div>
        <div style={{ color: 'white', fontWeight: 700, fontSize: 24 }}>{moves} 步</div>
        <div style={{ color: '#6b7280', fontSize: 12 }}>完成步数</div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button onClick={onNext} style={{
          padding: '13px 32px', borderRadius: 50, border: 'none',
          background: 'linear-gradient(135deg,#fbbf24,#f472b6)',
          color: 'white', fontSize: 16, fontWeight: 700, cursor: 'pointer',
          boxShadow: '0 6px 20px rgba(251,191,36,0.4)',
          transition: 'transform .15s',
        }}
          onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.06)')}
          onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
        >➡ 下一关</button>
        <button onClick={onReplay} style={{
          padding: '13px 22px', borderRadius: 50,
          border: '2px solid rgba(255,255,255,0.2)',
          background: 'rgba(255,255,255,0.05)',
          color: 'rgba(255,255,255,0.8)', fontSize: 14, cursor: 'pointer',
        }}>🔄 再拼</button>
        <button onClick={onMenu} style={{
          padding: '13px 22px', borderRadius: 50,
          border: '2px solid rgba(255,255,255,0.12)',
          background: 'rgba(255,255,255,0.03)',
          color: 'rgba(255,255,255,0.55)', fontSize: 14, cursor: 'pointer',
        }}>🏠 选关</button>
      </div>
    </div>
  )
}
