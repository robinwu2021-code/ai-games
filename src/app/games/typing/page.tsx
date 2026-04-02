'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'

/* ─── Keyboard layout ─────────────────────────────────────────────── */
const KB_ROWS = [
  ['Q','W','E','R','T','Y','U','I','O','P'],
  ['A','S','D','F','G','H','J','K','L'],
  ['Z','X','C','V','B','N','M'],
]

const FINGER: Record<string, number> = {
  Q:0,A:0,Z:0, W:1,S:1,X:1, E:2,D:2,C:2,
  R:3,F:3,V:3, T:3,G:3,B:3,
  Y:4,H:4,N:4, U:4,J:4,M:4,
  I:5,K:5, O:6,L:6, P:7,
}
const FINGER_COLORS = [
  '#ef4444','#f97316','#eab308','#22c55e',
  '#14b8a6','#3b82f6','#8b5cf6','#ec4899',
]
const FINGER_LABEL = [
  '左小指','左无名','左中指','左食指',
  '右食指','右中指','右无名','右小指',
]

/* ─── Categories ──────────────────────────────────────────────────── */
type Category = { id: string; label: string; keys: string[] }
const CATEGORIES: Category[] = [
  { id: 'home', label: '主键行 A-L', keys: ['A','S','D','F','G','H','J','K','L'] },
  { id: 'top',  label: '上键行 Q-P', keys: ['Q','W','E','R','T','Y','U','I','O','P'] },
  { id: 'bot',  label: '下键行 Z-M', keys: ['Z','X','C','V','B','N','M'] },
  { id: 'all',  label: '全部字母',   keys: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('') },
]

/* ─── Word pool ───────────────────────────────────────────────────── */
const WORDS_BY_LEVEL: string[][] = [
  ['cat','dog','sun','run','fun','big','red','hat','top','bat','sit','cup','map','log','win'],
  ['ball','jump','frog','snow','play','fish','bird','cake','blue','tree','milk','book','rain','ship','star'],
  ['apple','tiger','dance','plant','happy','water','cloud','flame','stone','brave','light','quick','earth','night','brave'],
  ['rocket','planet','castle','forest','bridge','finger','garden','monkey','silver','purple','turtle','jungle','soccer','pirate','wizard'],
  ['elephant','keyboard','treasure','mountain','sunshine','champion','birthday','discover','together','wonderful','butterfly','adventure','beautiful','celebrate','fantastic'],
]

/* ─── Seeded random ───────────────────────────────────────────────── */
function seededRand(seed: number) {
  let x = seed
  return () => {
    x = (x * 1664525 + 1013904223) & 0xffffffff
    return (x >>> 0) / 0xffffffff
  }
}

/* ─── Web Audio sounds ────────────────────────────────────────────── */
let _audioCtx: AudioContext | null = null
function getAudioCtx(): AudioContext {
  if (!_audioCtx) _audioCtx = new AudioContext()
  if (_audioCtx.state === 'suspended') _audioCtx.resume()
  return _audioCtx
}

type SoundType = 'correct' | 'wrong' | 'complete' | 'miss'
function playSound(type: SoundType) {
  try {
    const ctx = getAudioCtx()
    const now = ctx.currentTime

    if (type === 'correct') {
      // Short bright beep – A5
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.type = 'sine'; osc.frequency.value = 880
      gain.gain.setValueAtTime(0.25, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12)
      osc.start(now); osc.stop(now + 0.12)

    } else if (type === 'wrong') {
      // Low buzzy thud
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.type = 'sawtooth'; osc.frequency.value = 160
      gain.gain.setValueAtTime(0.2, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18)
      osc.start(now); osc.stop(now + 0.18)

    } else if (type === 'complete') {
      // Two-tone success chime
      ;[523, 784].forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain); gain.connect(ctx.destination)
        osc.type = 'sine'; osc.frequency.value = freq
        const t = now + i * 0.1
        gain.gain.setValueAtTime(0.0, t)
        gain.gain.linearRampToValueAtTime(0.3, t + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
        osc.start(t); osc.stop(t + 0.2)
      })

    } else if (type === 'miss') {
      // Descending thud for life-loss
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(300, now)
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.3)
      gain.gain.setValueAtTime(0.3, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
      osc.start(now); osc.stop(now + 0.3)
    }
  } catch (_) { /* AudioContext not available */ }
}

/* ─── Types ───────────────────────────────────────────────────────── */
interface LetterState {
  target: string
  category: Category
  correct: number
  wrong: number
  streak: number
  maxStreak: number
  total: number
  startTime: number
  lastResult: 'correct' | 'wrong' | null
}

interface FallingWord {
  id: number
  word: string
  x: number
  y: number
  speed: number
  typed: number
  shaking: boolean
}

interface FallingState {
  words: FallingWord[]
  lives: number
  score: number
  level: number
  combo: number
  totalWords: number
  errors: number
  startTime: number
  gameOver: boolean
}

function pickRandom<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)]
}

/* ═══════════════════════════════════════════════════════════════════ */
/*  Main                                                                */
/* ═══════════════════════════════════════════════════════════════════ */
export default function TypingGame() {
  const [screen, setScreen] = useState<'select' | 'letter' | 'falling'>('select')

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(180deg, #050a18 0%, #0a1628 50%, #050a18 100%)',
      fontFamily: '"Segoe UI","PingFang SC","Microsoft YaHei",system-ui,sans-serif',
      color: 'white',
    }}>
      <style>{`
        @keyframes fadeIn { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
        @keyframes pop    { 0%{transform:scale(1)} 40%{transform:scale(1.4)} 100%{transform:scale(1)} }
        @keyframes shake  { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-8px)} 40%{transform:translateX(8px)} 60%{transform:translateX(-6px)} 80%{transform:translateX(6px)} }
        @keyframes flash-ok  { 0%{background:rgba(34,197,94,0.3)}  100%{background:transparent} }
        @keyframes flash-err { 0%{background:rgba(239,68,68,0.3)}  100%{background:transparent} }
        @keyframes key-press-ok  { 0%{transform:scale(0.88)} 60%{transform:scale(1.08)} 100%{transform:scale(1)} }
        @keyframes key-press-err { 0%{transform:scale(0.88)} 100%{transform:scale(1)} }
        @keyframes badge-pulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.12)} }
        .fade-in    { animation: fadeIn  .3s ease both; }
        .flash-ok   { animation: flash-ok  .5s ease both; }
        .flash-err  { animation: flash-err .5s ease both; }
        .kp-ok  { animation: key-press-ok  .22s ease both; }
        .kp-err { animation: key-press-err .22s ease both; }
      `}</style>

      {screen === 'select'  && <SelectScreen onStart={setScreen} />}
      {screen === 'letter'  && <LetterMode   onExit={() => setScreen('select')} />}
      {screen === 'falling' && <FallingMode  onExit={() => setScreen('select')} />}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════ */
/*  Select Screen                                                       */
/* ═══════════════════════════════════════════════════════════════════ */
function SelectScreen({ onStart }: { onStart: (m: 'letter' | 'falling') => void }) {
  return (
    <div className="fade-in" style={{ maxWidth: 640, margin: '0 auto', padding: '48px 24px' }}>
      <div style={{ textAlign: 'center', marginBottom: 40 }}>
        <div style={{ fontSize: 72, marginBottom: 12 }}>⌨️</div>
        <h1 style={{
          fontSize: 38, fontWeight: 900, margin: '0 0 10px',
          background: 'linear-gradient(90deg,#60a5fa,#a78bfa,#f472b6)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        }}>键盘打字练习</h1>
        <p style={{ color: '#6b7280', fontSize: 15, margin: 0 }}>选择练习模式，开始训练！</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {([
          { mode: 'letter'  as const, emoji: '🔤', title: '字母练习',  titleEn: 'Letter Mode',    desc: '一次练一个字母，虚拟键盘提示手指位置，统计正确率和连击！', color: '#3b82f6', bg: 'rgba(59,130,246,0.08)',   border: 'rgba(59,130,246,0.3)' },
          { mode: 'falling' as const, emoji: '🌧️', title: '单词下落',  titleEn: 'Falling Words',  desc: '单词从天而降，快速键入来消除！速度越来越快，挑战你的极限！', color: '#a78bfa', bg: 'rgba(167,139,250,0.08)', border: 'rgba(167,139,250,0.3)' },
        ]).map(c => (
          <button key={c.mode} onClick={() => onStart(c.mode)} style={{
            background: c.bg, border: `1.5px solid ${c.border}`, borderRadius: 20,
            padding: '28px 20px', cursor: 'pointer', textAlign: 'left', color: 'white',
            transition: 'transform .2s, box-shadow .2s',
          }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-6px)'; (e.currentTarget as HTMLElement).style.boxShadow = '0 16px 40px rgba(0,0,0,0.4)' }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = ''; (e.currentTarget as HTMLElement).style.boxShadow = '' }}
          >
            <div style={{ fontSize: 48, marginBottom: 12 }}>{c.emoji}</div>
            <h2 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 4px', color: c.color }}>{c.title}</h2>
            <p style={{ fontSize: 11, color: '#6b7280', margin: '0 0 12px' }}>{c.titleEn}</p>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', margin: 0, lineHeight: 1.6 }}>{c.desc}</p>
            <div style={{ marginTop: 20, padding: '9px', borderRadius: 10, background: c.color, color: 'white', fontSize: 14, fontWeight: 700, textAlign: 'center' }}>▶ 开始</div>
          </button>
        ))}
      </div>
      <div style={{ textAlign: 'center', marginTop: 32 }}>
        <Link href="/games" style={{ color: '#4b5563', fontSize: 13, textDecoration: 'none' }}>← 返回游戏中心</Link>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════ */
/*  Shared Big Keyboard                                                 */
/* ═══════════════════════════════════════════════════════════════════ */
interface KeyboardProps {
  target?: string          // highlight this key (letter mode)
  pressedKey?: string | null
  pressedResult?: 'correct' | 'wrong' | null
  showFingerLegend?: boolean
  keySize?: number         // px
}

function BigKeyboard({ target, pressedKey, pressedResult, showFingerLegend = true, keySize = 56 }: KeyboardProps) {
  const gap = 6
  const offsets = [0, keySize * 0.35, keySize * 0.7]

  return (
    <div style={{ userSelect: 'none', padding: '8px 0' }}>
      {KB_ROWS.map((row, ri) => (
        <div key={ri} style={{
          display: 'flex', justifyContent: 'center',
          gap, marginBottom: gap,
          paddingLeft: offsets[ri],
        }}>
          {row.map(k => {
            const isTarget  = target ? k === target : false
            const isPressed = k === pressedKey
            const fi = FINGER[k] ?? 0
            const fc = FINGER_COLORS[fi]

            let bg          = 'rgba(255,255,255,0.07)'
            let borderColor = 'rgba(255,255,255,0.12)'
            let textColor   = 'rgba(255,255,255,0.55)'
            let boxShadow   = 'none'
            let animClass   = ''
            let extraStyle  = {}

            if (isTarget && !isPressed) {
              bg = `${fc}28`
              borderColor = fc
              textColor = fc
              boxShadow = `0 0 14px ${fc}55`
            }
            if (isPressed) {
              if (pressedResult === 'correct' || isTarget) {
                bg = fc
                borderColor = fc
                textColor = 'white'
                boxShadow = `0 0 20px ${fc}88`
                animClass = 'kp-ok'
              } else if (pressedResult === 'wrong') {
                bg = 'rgba(239,68,68,0.55)'
                borderColor = '#ef4444'
                textColor = 'white'
                boxShadow = '0 0 14px rgba(239,68,68,0.5)'
                animClass = 'kp-err'
              } else {
                // falling mode – just show key lit
                bg = `${fc}88`
                borderColor = fc
                textColor = 'white'
                animClass = 'kp-ok'
              }
            }

            return (
              <div key={k} className={animClass} style={{
                width: keySize, height: keySize,
                borderRadius: Math.round(keySize * 0.17),
                border: `2px solid ${borderColor}`,
                background: bg,
                color: textColor,
                fontSize: Math.round(keySize * 0.3),
                fontWeight: 700,
                fontFamily: 'monospace',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow,
                transition: 'background .08s, border-color .08s, color .08s, box-shadow .08s',
                position: 'relative',
                flexShrink: 0,
              }}>
                {k}
                {/* finger color dot */}
                <div style={{
                  position: 'absolute', bottom: 3, right: 4,
                  width: 5, height: 5, borderRadius: '50%',
                  background: fc, opacity: 0.7,
                }} />
              </div>
            )
          })}
        </div>
      ))}

      {showFingerLegend && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {FINGER_COLORS.map((c, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#6b7280' }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: c }} />
              {FINGER_LABEL[i]}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════ */
/*  Letter Mode                                                         */
/* ═══════════════════════════════════════════════════════════════════ */
function LetterMode({ onExit }: { onExit: () => void }) {
  const rngRef = useRef(seededRand(Date.now() & 0xffff))
  const [catIdx, setCatIdx] = useState(0)
  const [state, setState] = useState<LetterState>(() => ({
    target: 'A', category: CATEGORIES[0],
    correct: 0, wrong: 0, streak: 0, maxStreak: 0, total: 0,
    startTime: Date.now(), lastResult: null,
  }))
  const [flashClass, setFlashClass] = useState('')
  const [pressedKey, setPressedKey] = useState<string | null>(null)
  const [pressedResult, setPressedResult] = useState<'correct' | 'wrong' | null>(null)

  const nextTarget = useCallback((cat: Category) => pickRandom(cat.keys, rngRef.current), [])

  useEffect(() => {
    const cat = CATEGORIES[catIdx]
    setState({ target: nextTarget(cat), category: cat, correct: 0, wrong: 0, streak: 0, maxStreak: 0, total: 0, startTime: Date.now(), lastResult: null })
  }, [catIdx, nextTarget])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toUpperCase()
      if (k.length !== 1 || !/[A-Z]/.test(k)) return
      e.preventDefault()

      const isCorrect = k === state.target
      playSound(isCorrect ? 'correct' : 'wrong')

      setPressedKey(k)
      setPressedResult(isCorrect ? 'correct' : 'wrong')
      setTimeout(() => { setPressedKey(null); setPressedResult(null) }, 220)

      setState(prev => {
        const newStreak = isCorrect ? prev.streak + 1 : 0
        return {
          ...prev,
          target: isCorrect ? nextTarget(prev.category) : prev.target,
          correct: prev.correct + (isCorrect ? 1 : 0),
          wrong:   prev.wrong  + (isCorrect ? 0 : 1),
          streak:  newStreak,
          maxStreak: Math.max(prev.maxStreak, newStreak),
          total:   prev.total + 1,
          lastResult: isCorrect ? 'correct' : 'wrong',
        }
      })

      setFlashClass(isCorrect ? 'flash-ok' : 'flash-err')
      setTimeout(() => setFlashClass(''), 500)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state.target, nextTarget])

  const elapsed = Math.max(1, (Date.now() - state.startTime) / 60000)
  const cpm = Math.round(state.correct / elapsed)
  const acc = state.total > 0 ? Math.round((state.correct / state.total) * 100) : 100
  const fingerIdx = FINGER[state.target] ?? 0
  const fingerColor = FINGER_COLORS[fingerIdx]
  const fingerName = FINGER_LABEL[fingerIdx]

  return (
    <div className="fade-in" style={{ maxWidth: 780, margin: '0 auto', padding: '24px 20px 40px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <button onClick={onExit} style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', fontSize: 14 }}>← 返回</button>
        <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>🔤 字母练习</h2>
        <div style={{ width: 60 }} />
      </div>

      {/* Category selector */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 20, flexWrap: 'wrap' }}>
        {CATEGORIES.map((cat, i) => (
          <button key={cat.id} onClick={() => setCatIdx(i)} style={{
            padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: 'pointer',
            background: catIdx === i ? '#3b82f6' : 'rgba(255,255,255,0.06)',
            border: catIdx === i ? 'none' : '1px solid rgba(255,255,255,0.1)',
            color: catIdx === i ? 'white' : '#9ca3af', transition: 'all .2s',
          }}>{cat.label}</button>
        ))}
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 24, flexWrap: 'wrap' }}>
        {[
          { label: '正确', value: state.correct, color: '#22c55e' },
          { label: '错误', value: state.wrong,   color: '#ef4444' },
          { label: '连击', value: state.streak,  color: '#f59e0b' },
          { label: '准确率', value: `${acc}%`,   color: '#60a5fa' },
          { label: '速度',  value: `${cpm}/分`,  color: '#a78bfa' },
        ].map(s => (
          <div key={s.label} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 12, padding: '8px 16px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 11, color: '#6b7280' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Target letter */}
      <div className={flashClass} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '24px 0', borderRadius: 20, marginBottom: 16 }}>
        <div style={{ fontSize: 130, fontWeight: 900, lineHeight: 1, color: fingerColor, textShadow: `0 0 50px ${fingerColor}66`, fontFamily: 'monospace' }}>
          {state.target}
        </div>
        <div style={{ fontSize: 14, color: fingerColor, fontWeight: 600, opacity: 0.85 }}>用 {fingerName} 按下</div>
        {state.streak >= 3 && <div style={{ fontSize: 14, color: '#f59e0b', fontWeight: 700 }}>🔥 连击 {state.streak}！</div>}
      </div>

      {/* Big keyboard */}
      <BigKeyboard
        target={state.target}
        pressedKey={pressedKey}
        pressedResult={pressedResult}
        showFingerLegend={true}
        keySize={56}
      />
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════ */
/*  Falling Mode                                                        */
/* ═══════════════════════════════════════════════════════════════════ */
const LIVES_MAX = 3
const WORDS_PER_LEVEL = 8
const MAX_WORDS_ON_SCREEN = 10

function FallingMode({ onExit }: { onExit: () => void }) {
  const rngRef   = useRef(seededRand(Date.now() & 0xffff))
  const stateRef = useRef<FallingState>({
    words: [], lives: LIVES_MAX, score: 0, level: 1, combo: 0,
    totalWords: 0, errors: 0, startTime: Date.now(), gameOver: false,
  })
  const nextIdRef     = useRef(1)
  const lastFrameRef  = useRef(0)
  const rafRef        = useRef<number | null>(null)
  const spawnTimerRef = useRef(0)
  const inputElRef    = useRef<HTMLInputElement>(null)

  const [displayWords, setDisplayWords]   = useState<FallingWord[]>([])
  const [displayLives, setDisplayLives]   = useState(LIVES_MAX)
  const [displayScore, setDisplayScore]   = useState(0)
  const [displayCombo, setDisplayCombo]   = useState(0)
  const [displayLevel, setDisplayLevel]   = useState(1)
  const [displayErrors, setDisplayErrors] = useState(0)
  const [displayCorrect, setDisplayCorrect] = useState(0)
  const [displayWpm, setDisplayWpm]       = useState(0)
  const [gameOver, setGameOver]           = useState(false)
  const [typedInput, setTypedInput]       = useState('')
  const [popIds, setPopIds]               = useState<number[]>([])
  const [pressedKey, setPressedKey]       = useState<string | null>(null)
  const [pressedResult, setPressedResult] = useState<'correct' | 'wrong' | null>(null)

  const spawnInterval = (lvl: number) => Math.max(900, 2800 - (lvl - 1) * 280)
  const wordSpeed     = (lvl: number) => 5 + (lvl - 1) * 1.5

  const spawnWord = useCallback(() => {
    const s = stateRef.current
    const pool = WORDS_BY_LEVEL[Math.min(s.level - 1, WORDS_BY_LEVEL.length - 1)]
    const word = pickRandom(pool, rngRef.current)
    // Spread words across full width but avoid edge clipping
    const x = 8 + rngRef.current() * 80
    s.words.push({ id: nextIdRef.current++, word, x, y: -6, speed: wordSpeed(s.level), typed: 0, shaking: false })
  }, [])

  const endGame = useCallback(() => {
    stateRef.current.gameOver = true
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    setGameOver(true)
  }, [])

  const tick = useCallback((ts: number) => {
    const s = stateRef.current
    if (s.gameOver) return
    const dt = Math.min((ts - (lastFrameRef.current || ts)) / 1000, 0.1)
    lastFrameRef.current = ts

    spawnTimerRef.current += dt * 1000
    if (spawnTimerRef.current >= spawnInterval(s.level)) {
      spawnTimerRef.current = 0
      if (s.words.length < MAX_WORDS_ON_SCREEN) spawnWord()
    }

    // Update WPM every tick
    const elapsed = Math.max(1, (Date.now() - s.startTime) / 60000)
    const wpm = Math.round(s.totalWords / elapsed)
    setDisplayWpm(wpm)

    let lostLife = false
    s.words = s.words.reduce<FallingWord[]>((acc, w) => {
      const ny = w.y + w.speed * dt
      if (ny > 100) { s.lives -= 1; s.combo = 0; lostLife = true; return acc }
      acc.push({ ...w, y: ny })
      return acc
    }, [])

    if (lostLife) {
      playSound('miss')
      setDisplayLives(s.lives)
      setDisplayCombo(0)
      if (s.lives <= 0) { endGame(); return }
    }

    setDisplayWords([...s.words])
    rafRef.current = requestAnimationFrame(tick)
  }, [spawnWord, endGame])

  useEffect(() => {
    const now = Date.now()
    stateRef.current = {
      words: [], lives: LIVES_MAX, score: 0, level: 1, combo: 0,
      totalWords: 0, errors: 0, startTime: now, gameOver: false,
    }
    // Burst spawn 3 words immediately
    spawnWord(); spawnWord(); spawnWord()
    spawnTimerRef.current = 0
    lastFrameRef.current = 0
    rafRef.current = requestAnimationFrame(tick)
    inputElRef.current?.focus()
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [tick, spawnWord])

  // Track raw key presses for keyboard visual feedback + error counting
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toUpperCase()
      if (k.length !== 1 || !/[A-Z]/.test(k)) return
      const s = stateRef.current
      const isHelpful = s.words.some(w => w.word[w.typed]?.toUpperCase() === k)
      if (!isHelpful) {
        s.errors += 1
        setDisplayErrors(s.errors)
      }
      setPressedKey(k)
      setPressedResult(isHelpful ? 'correct' : 'wrong')
      playSound(isHelpful ? 'correct' : 'wrong')
      setTimeout(() => { setPressedKey(null); setPressedResult(null) }, 220)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const handleInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toUpperCase().replace(/[^A-Z]/g, '')
    setTypedInput(val)
    const s = stateRef.current
    if (s.gameOver) return

    const match = s.words.find(w =>
      val.toUpperCase().startsWith(w.word.toUpperCase().slice(0, val.length))
    )
    if (!match) return
    match.typed = val.length

    if (val.length === match.word.length && val === match.word.toUpperCase()) {
      playSound('complete')
      s.combo += 1
      s.score += 10 * match.word.length + s.combo * 5
      s.totalWords += 1
      s.words = s.words.filter(w => w.id !== match.id)

      if (s.totalWords % WORDS_PER_LEVEL === 0) {
        s.level = Math.min(s.level + 1, 5)
        setDisplayLevel(s.level)
      }
      setDisplayScore(s.score)
      setDisplayCombo(s.combo)
      setDisplayCorrect(s.totalWords)
      setPopIds(prev => [...prev, match.id])
      setTimeout(() => setPopIds(prev => prev.filter(id => id !== match.id)), 400)
      setTypedInput('')
      if (inputElRef.current) inputElRef.current.value = ''
    }
  }, [])

  if (gameOver) {
    const s = stateRef.current
    const elapsed = Math.max(1, (Date.now() - s.startTime) / 60000)
    const finalWpm = Math.round(s.totalWords / elapsed)
    const acc = s.totalWords + s.errors > 0
      ? Math.round((s.totalWords / (s.totalWords + s.errors)) * 100) : 100
    const rank = s.score >= 600 ? '🏆 大师' : s.score >= 250 ? '🥇 优秀' : s.score >= 100 ? '🥈 不错' : '🥉 继续努力'
    return (
      <div className="fade-in" style={{ maxWidth: 520, margin: '0 auto', padding: '48px 24px', textAlign: 'center' }}>
        <div style={{ fontSize: 72, marginBottom: 12 }}>🎮</div>
        <h2 style={{ fontSize: 34, fontWeight: 900, margin: '0 0 6px',
          background: 'linear-gradient(90deg,#a78bfa,#60a5fa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          游戏结束！
        </h2>
        <div style={{ fontSize: 22, color: '#f59e0b', marginBottom: 28 }}>{rank}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 12 }}>
          {[
            { label: '得分', value: s.score, color: '#f59e0b', icon: '⭐' },
            { label: '正确单词', value: s.totalWords, color: '#22c55e', icon: '✅' },
            { label: '出错次数', value: s.errors, color: '#ef4444', icon: '❌' },
          ].map(r => (
            <div key={r.label} style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 14, padding: '14px 8px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ fontSize: 20, marginBottom: 4 }}>{r.icon}</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: r.color }}>{r.value}</div>
              <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>{r.label}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 28 }}>
          {[
            { label: '速度', value: `${finalWpm} wpm`, color: '#60a5fa', icon: '⚡' },
            { label: '准确率', value: `${acc}%`, color: '#a78bfa', icon: '🎯' },
            { label: '最高关卡', value: `第 ${s.level} 关`, color: '#38bdf8', icon: '🏅' },
            { label: '最高连击', value: s.combo, color: '#fb923c', icon: '🔥' },
          ].map(r => (
            <div key={r.label} style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 14, padding: '14px 8px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ fontSize: 18, marginBottom: 4 }}>{r.icon}</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: r.color }}>{r.value}</div>
              <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>{r.label}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button onClick={() => window.location.reload()} style={{
            padding: '12px 28px', borderRadius: 12, border: 'none',
            background: 'linear-gradient(135deg,#a78bfa,#7c3aed)', color: 'white', fontSize: 15, fontWeight: 700, cursor: 'pointer',
            boxShadow: '0 4px 16px rgba(124,58,237,0.4)',
          }}>🔄 再来一次</button>
          <button onClick={onExit} style={{
            padding: '12px 28px', borderRadius: 12,
            border: '1px solid rgba(255,255,255,0.15)', background: 'transparent', color: '#9ca3af', fontSize: 15, fontWeight: 700, cursor: 'pointer',
          }}>← 返回</button>
        </div>
      </div>
    )
  }

  // Next letter's finger color for the word currently being typed
  const activeWord = typedInput.length > 0
    ? displayWords.find(w => w.word.toUpperCase().startsWith(typedInput.toUpperCase())) ?? null
    : null
  const nextChar = activeWord ? activeWord.word[activeWord.typed]?.toUpperCase() : null
  const nextFingerIdx  = nextChar ? (FINGER[nextChar] ?? 0) : null
  const nextFingerColor = nextFingerIdx !== null ? FINGER_COLORS[nextFingerIdx] : null
  const nextFingerName  = nextFingerIdx !== null ? FINGER_LABEL[nextFingerIdx] : null

  return (
    <div className="fade-in" style={{ maxWidth: 960, margin: '0 auto', padding: '14px 14px 32px' }}>
      {/* HUD row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
        <button onClick={() => { if (rafRef.current) cancelAnimationFrame(rafRef.current); onExit() }}
          style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', fontSize: 14, padding: '4px 0' }}>← 退出</button>

        {/* Live stats strip */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          {[
            { icon: '⚡', value: `${displayWpm}`, label: 'wpm', color: '#60a5fa' },
            { icon: '✅', value: `${displayCorrect}`, label: '正确', color: '#22c55e' },
            { icon: '❌', value: `${displayErrors}`, label: '出错', color: '#ef4444' },
          ].map(s => (
            <div key={s.label} style={{
              display: 'flex', alignItems: 'center', gap: 4,
              background: 'rgba(255,255,255,0.05)', border: `1px solid ${s.color}22`,
              borderRadius: 20, padding: '4px 10px',
            }}>
              <span style={{ fontSize: 13 }}>{s.icon}</span>
              <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
              <span style={{ fontSize: 10, color: '#6b7280' }}>{s.label}</span>
            </div>
          ))}
          <div style={{ width: 1, height: 20, background: 'rgba(255,255,255,0.08)', margin: '0 2px' }} />
          <span style={{ fontSize: 12, color: '#6b7280', background: 'rgba(255,255,255,0.04)', borderRadius: 20, padding: '4px 10px' }}>Lv.{displayLevel}</span>
          <span style={{ fontSize: 18, fontWeight: 800, color: '#f59e0b' }}>⭐{displayScore}</span>
          {displayCombo >= 2 && <span style={{ fontSize: 13, color: '#f97316', fontWeight: 700, animation: 'badge-pulse 1s ease-in-out infinite' }}>🔥×{displayCombo}</span>}
          <span style={{ fontSize: 18 }}>{'❤️'.repeat(displayLives)}{'🖤'.repeat(LIVES_MAX - displayLives)}</span>
        </div>
      </div>

      {/* Hidden input */}
      <input
        ref={inputElRef}
        value={typedInput}
        onChange={handleInput}
        autoComplete="off" autoCorrect="off" spellCheck={false}
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
        tabIndex={-1}
      />

      {/* Unified card: falling area + input strip + keyboard */}
      <div style={{
        borderRadius: 22,
        border: '1.5px solid rgba(255,255,255,0.09)',
        overflow: 'hidden',
        boxShadow: '0 12px 48px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.06)',
      }}>
        {/* ── Falling area ── */}
        <div style={{
          position: 'relative', width: '100%', paddingBottom: '44%',
          background: 'linear-gradient(180deg, #04091a 0%, #080f22 60%, #0d1830 100%)',
        }}>
          {/* Grid lines */}
          <div style={{
            position: 'absolute', inset: 0,
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.018) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.018) 1px,transparent 1px)',
            backgroundSize: '48px 48px',
          }} />
          {/* Ambient glow orbs */}
          <div style={{ position: 'absolute', top: '10%', left: '15%', width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle,rgba(96,165,250,0.06) 0%,transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', top: '20%', right: '10%', width: 160, height: 160, borderRadius: '50%', background: 'radial-gradient(circle,rgba(167,139,250,0.06) 0%,transparent 70%)', pointerEvents: 'none' }} />
          {/* Danger zone */}
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '16%', background: 'linear-gradient(180deg,transparent,rgba(239,68,68,0.14))', borderTop: '1px dashed rgba(239,68,68,0.35)', pointerEvents: 'none' }} />

          {displayWords.map(w => {
            const isPopping = popIds.includes(w.id)
            const pct = w.typed / w.word.length
            // Next character's finger color
            const nc = w.word[w.typed]?.toUpperCase()
            const fi = nc ? (FINGER[nc] ?? 0) : 0
            const fc = FINGER_COLORS[fi]
            const isActive = typedInput.length > 0 && w.word.toUpperCase().startsWith(typedInput.toUpperCase())
            const borderCol = isActive ? '#22c55e' : pct > 0 ? '#4ade80' : fc
            const glowCol   = isActive ? 'rgba(34,197,94,0.6)' : pct > 0 ? 'rgba(74,222,128,0.35)' : `${fc}40`

            return (
              <div key={w.id} style={{
                position: 'absolute', left: `${w.x}%`, top: `${w.y}%`,
                transform: `translate(-50%,-50%) scale(${isPopping ? 1.5 : 1})`,
                opacity: isPopping ? 0 : 1,
                transition: isPopping ? 'transform .18s ease, opacity .18s ease' : undefined,
                zIndex: 2,
              }}>
                {/* Finger indicator badge */}
                <div style={{
                  position: 'absolute', top: -10, right: -6,
                  background: fc, borderRadius: 6, padding: '1px 5px',
                  fontSize: 9, fontWeight: 700, color: 'white', whiteSpace: 'nowrap',
                  boxShadow: `0 0 6px ${fc}88`,
                  opacity: 0.92,
                }}>
                  {FINGER_LABEL[fi]}
                </div>

                <div style={{
                  background: `linear-gradient(135deg, rgba(8,18,36,0.96) 0%, rgba(12,24,48,0.96) 100%)`,
                  border: `2px solid ${borderCol}`,
                  borderRadius: 12, padding: '7px 15px',
                  fontSize: 17, fontWeight: 700, fontFamily: 'monospace', whiteSpace: 'nowrap',
                  boxShadow: `0 0 18px ${glowCol}, 0 4px 12px rgba(0,0,0,0.4)`,
                  letterSpacing: 2.5,
                  // Left accent bar colored by next finger
                  borderLeft: `4px solid ${fc}`,
                }}>
                  <span style={{ color: '#4ade80' }}>{w.word.slice(0, w.typed)}</span>
                  {/* Next char highlighted with finger color */}
                  {w.typed < w.word.length && (
                    <span style={{ color: fc, fontWeight: 900, textShadow: `0 0 8px ${fc}` }}>{w.word[w.typed]}</span>
                  )}
                  <span style={{ color: 'rgba(255,255,255,0.75)' }}>{w.word.slice(w.typed + 1)}</span>
                </div>
                {/* Progress bar */}
                <div style={{ height: 3, background: 'rgba(255,255,255,0.07)', borderRadius: 2, marginTop: 3 }}>
                  <div style={{ height: '100%', width: `${pct * 100}%`, background: `linear-gradient(90deg,${fc},#4ade80)`, borderRadius: 2, transition: 'width .1s' }} />
                </div>
              </div>
            )
          })}
        </div>

        {/* ── Input strip ── */}
        <div style={{
          background: 'linear-gradient(90deg, rgba(8,15,34,0.98) 0%, rgba(12,20,44,0.98) 100%)',
          borderTop: '1px solid rgba(255,255,255,0.07)',
          borderBottom: '1px solid rgba(255,255,255,0.04)',
          padding: '8px 20px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
        }}>
          {/* Current input display */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
            <span style={{ fontSize: 10, color: '#374151', letterSpacing: '0.1em', textTransform: 'uppercase', flexShrink: 0 }}>输入</span>
            <div style={{
              fontFamily: 'monospace', fontSize: 18, fontWeight: 800,
              color: nextFingerColor ?? '#60a5fa',
              letterSpacing: 4, minWidth: 100,
              textShadow: nextFingerColor ? `0 0 12px ${nextFingerColor}88` : '0 0 12px rgba(96,165,250,0.5)',
            }}>
              {typedInput || <span style={{ color: '#1e3355', fontWeight: 400, fontSize: 14 }}>直接敲键盘…</span>}
            </div>
          </div>

          {/* Next finger hint */}
          {nextFingerColor && nextFingerName && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: nextFingerColor, boxShadow: `0 0 6px ${nextFingerColor}` }} />
              <span style={{ fontSize: 11, color: nextFingerColor, fontWeight: 600 }}>{nextFingerName}</span>
            </div>
          )}
        </div>

        {/* ── Keyboard ── */}
        <div style={{
          background: 'linear-gradient(180deg, #0d1830 0%, #070e20 100%)',
          padding: '14px 8px 16px',
        }}>
          <BigKeyboard
            pressedKey={pressedKey}
            pressedResult={pressedResult}
            showFingerLegend={true}
            keySize={46}
          />
        </div>
      </div>
    </div>
  )
}
