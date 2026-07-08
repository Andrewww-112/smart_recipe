import { useState, useEffect, useRef } from 'react'
import '../styles/CookingMode.css'

export default function CookingMode({ recipe, onClose }) {
  const [step, setStep]         = useState(0)
  const [timerSec, setTimerSec] = useState(null)
  const [totalSec, setTotalSec] = useState(null) // початкова тривалість — для розрахунку кільця
  const [running, setRunning]   = useState(false)
  const [done, setDone]         = useState(false)
  const intervalRef             = useRef(null)
  const audioRef                = useRef(null)

  const steps = recipe.steps || []
  const total = steps.length

  /* ── автовизначення часу прямо з тексту кроку ──
     шукає патерни: "10 хвилин", "5 хв", "1 година", "2 год", "30 секунд", "45 сек" */
  const extractTimerFromText = (text) => {
    if (!text || typeof text !== 'string') return null

    // діапазони типу "5-7 хвилин" → беремо друге число (більше)
    // увага: \b НЕ працює з кирилицею, тому межі слова не використовуємо
    const hoursMatch = text.match(/(\d+)(?:\s*[-–—]\s*(\d+))?\s*(годин[уи]?|год\.)/i)
    const minMatch   = text.match(/(\d+)(?:\s*[-–—]\s*(\d+))?\s*(хвилин[уи]?|хв\.?)/i)
    const secMatch   = text.match(/(\d+)(?:\s*[-–—]\s*(\d+))?\s*(секунд[уи]?|сек\.?)/i)

    const pick = (m) => m ? parseInt(m[2] || m[1], 10) : 0

    let seconds = 0
    seconds += pick(hoursMatch) * 3600
    seconds += pick(minMatch) * 60
    seconds += pick(secMatch)

    return seconds > 0 ? seconds : null
  }

  /* ── таймер ── */
  useEffect(() => {
    if (running && timerSec > 0) {
      intervalRef.current = setInterval(() => {
        setTimerSec(s => {
          if (s <= 1) {
            clearInterval(intervalRef.current)
            setRunning(false)
            playDing()
            return 0
          }
          return s - 1
        })
      }, 1000)
    }
    return () => clearInterval(intervalRef.current)
  }, [running])

  const playDing = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.2, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)
      osc.start()
      osc.stop(ctx.currentTime + 0.6)
    } catch {}
  }

  const startTimer = (sec) => { setTotalSec(sec); setTimerSec(sec); setRunning(true) }
  const toggleTimer = () => setRunning(r => !r)
  const resetTimer  = (sec) => { clearInterval(intervalRef.current); setTotalSec(sec); setTimerSec(sec); setRunning(false) }

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`

  /* ── розрахунок кільця ── */
  const RADIUS = 70
  const CIRCUM = 2 * Math.PI * RADIUS
  const progress = totalSec ? timerSec / totalSec : 1
  const dashOffset = CIRCUM * (1 - progress)

  /* ── навігація ── */
  const goNext = () => {
    clearInterval(intervalRef.current); setRunning(false); setTimerSec(null); setTotalSec(null)
    if (step + 1 >= total) { setDone(true) } else { setStep(s => s + 1) }
  }
  const goPrev = () => {
    clearInterval(intervalRef.current); setRunning(false); setTimerSec(null); setTotalSec(null)
    setStep(s => s - 1)
  }

  const rawStep      = steps[step]
  const stepText      = typeof rawStep === 'string'
    ? rawStep
    : (rawStep?.description || rawStep?.text || rawStep?.title || JSON.stringify(rawStep || ''))
  const detectedTimer = (typeof rawStep === 'object' && rawStep?.timer) || extractTimerFromText(stepText)
  const current        = { text: stepText, timer: detectedTimer, tip: rawStep?.tip }
  const timerFinished  = timerSec === 0

  return (
    <div className="cm-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="cm-modal">

        {/* ── шапка ── */}
        <div className="cm-header">
          <div className="cm-recipe-name">{recipe.name || recipe.title}</div>
          <button className="cm-close" onClick={onClose}>✕</button>
        </div>

        {/* ── прогрес-бар кроків ── */}
        <div className="cm-progress-wrap">
          {steps.map((_, i) => (
            <div key={i} className={`cm-progress-seg ${i < step ? 'done' : i === step ? 'active' : ''}`} />
          ))}
        </div>
        <div className="cm-step-label">
          {done ? 'Готово!' : `Крок ${step + 1} з ${total}`}
        </div>

        {/* ── ФІНАЛЬНИЙ ЕКРАН ── */}
        {done ? (
          <div className="cm-done">
            <div className="cm-done-emoji">🎉</div>
            <h2 className="cm-done-title">Страва готова!</h2>
            <p className="cm-done-desc">
              Ви успішно приготували <strong>{recipe.name || recipe.title}</strong>.<br />
              Смачного! 🍽️
            </p>
            <div className="cm-done-meta">
              {recipe.calories && <span>🔥 {recipe.calories} ккал</span>}
              {recipe.time     && <span>⏱ {recipe.time} хв</span>}
            </div>
            <button className="cm-btn-finish" onClick={onClose}>Закрити</button>
          </div>
        ) : (
          <>
            {/* ── контент кроку ── */}
            <div className="cm-body">
              <div className="cm-step-num">#{step + 1}</div>
              <p className="cm-step-text">{current.text}</p>

              {/* таймер якщо є */}
              {current.timer && (
                <div className="cm-timer-block">
                  {timerSec === null ? (
                    <button className="cm-btn-timer" onClick={() => startTimer(current.timer)}>
                      ⏱ Запустити таймер ({fmt(current.timer)})
                    </button>
                  ) : (
                    <div className="cm-timer">

                      {/* КРУГОВИЙ ТАЙМЕР */}
                      <div className={`cm-ring-wrap ${timerFinished ? 'done' : ''}`}>
                        <svg className="cm-ring-svg" viewBox="0 0 160 160">
                          {/* фонове кільце */}
                          <circle
                            cx="80" cy="80" r={RADIUS}
                            className="cm-ring-bg"
                          />
                          {/* активне кільце прогресу */}
                          <circle
                            cx="80" cy="80" r={RADIUS}
                            className={`cm-ring-progress ${timerFinished ? 'done' : ''}`}
                            strokeDasharray={CIRCUM}
                            strokeDashoffset={dashOffset}
                            transform="rotate(-90 80 80)"
                          />
                        </svg>
                        <div className="cm-ring-center">
                          {timerFinished ? (
                            <span className="cm-ring-emoji">✅</span>
                          ) : (
                            <span className="cm-ring-time">{fmt(timerSec)}</span>
                          )}
                        </div>
                      </div>

                      {timerFinished ? (
                        <div className="cm-timer-done-label">Час вийшов!</div>
                      ) : (
                        <div className="cm-timer-actions">
                          <button className="cm-btn-timer-sm" onClick={toggleTimer}>
                            {running ? '⏸ Пауза' : '▶ Продовжити'}
                          </button>
                          <button className="cm-btn-timer-sm outline" onClick={() => resetTimer(current.timer)}>
                            🔄 Скинути
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* підказка якщо є */}
              {current.tip && (
                <div className="cm-tip">
                  💡 <span>{current.tip}</span>
                </div>
              )}
            </div>

            {/* ── кнопки навігації ── */}
            <div className="cm-footer">
              <button className="cm-btn-nav outline" onClick={goPrev} disabled={step === 0}>
                ← Назад
              </button>
              <button className="cm-btn-nav primary" onClick={goNext}>
                {step + 1 === total ? '🏁 Завершити' : 'Далі →'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}