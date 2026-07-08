import { useState, useEffect } from 'react'
import { generateRecipe } from '../services/aiService'
import { supabase } from '../services/supabaseClient'
import CookingMode from './CookingMode'
import '../styles/AIPage.css'

const DIETS = [
  { key: 'none',       label: '🍽️ Без обмежень'  },
  { key: 'vegetarian', label: '🥦 Вегетаріанське' },
  { key: 'vegan',      label: '🌱 Веганське'       },
  { key: 'gluten',     label: '🌾 Без глютену'     },
  { key: 'lactose',    label: '🥛 Без лактози'     },
]

const TIME_OPTIONS = [
  { key: 'any',    label: '⏱ Будь-який час' },
  { key: 'fast',   label: '⚡ До 20 хв'     },
  { key: 'medium', label: '🕐 20–45 хв'     },
  { key: 'long',   label: '🍲 Понад 45 хв'  },
]

const SUGGESTIONS = [
  'Гострий суп з морепродуктів',
  'Швидкий сніданок з яєць',
  'Десерт без цукру',
  'Паста з грибами та вершками',
  'Салат з авокадо та лососем',
  'Курка в медово-гірчичному соусі',
]

const MACROS_CONFIG = [
  { key: 'protein', label: 'Білки',    emoji: '🥩', color: '#7A9E7E' },
  { key: 'fat',     label: 'Жири',     emoji: '🧈', color: '#D4A017' },
  { key: 'carbs',   label: 'Вуглев.',  emoji: '🌾', color: '#C45C38' },
  { key: 'fiber',   label: 'Клітков.', emoji: '🥦', color: '#888'    },
]

const stepText = (step) => {
  if (!step) return ''
  if (typeof step === 'string') return step
  return step.description || step.text || step.title || ''
}
const stepTip = (step) => {
  if (!step || typeof step === 'string') return null
  return step.tip || null
}
const ingredientText = (ing) => {
  if (!ing) return ''
  if (typeof ing === 'string') return ing
  const qty  = ing.quantity || ing.amount || ing.weight || ''
  const unit = ing.unit || ''
  const name = ing.name || ing.ingredient || ''
  return [qty + unit, name].filter(Boolean).join(' ') || JSON.stringify(ing)
}

export default function AIPage() {
  const [input, setInput]         = useState('')
  const [diet, setDiet]           = useState('none')
  const [time, setTime]           = useState('any')
  const [loading, setLoading]     = useState(false)
  const [result, setResult]       = useState(null)
  const [cooking, setCooking]     = useState(false)
  const [saving, setSaving]       = useState(false)
  const [saved, setSaved]         = useState(false)
  const [user, setUser]           = useState(null)
  const [history, setHistory]     = useState(() => {
    try { return JSON.parse(localStorage.getItem('ai_history') || '[]') }
    catch { return [] }
  })
  const [copied, setCopied]       = useState(false)
  const [activeTab, setActiveTab] = useState('generate')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
    })
  }, [])

  useEffect(() => {
    localStorage.setItem('ai_history', JSON.stringify(history.slice(0, 10)))
  }, [history])

  useEffect(() => { setSaved(false) }, [result])

  const buildPrompt = () => {
    let prompt = input.trim()
    if (diet !== 'none') prompt += `. Дієта: ${DIETS.find(d => d.key === diet)?.label}`
    if (time !== 'any')  prompt += `. Час: ${TIME_OPTIONS.find(t => t.key === time)?.label}`
    return prompt
  }

  const handleGenerate = async () => {
    if (!input.trim()) return
    setLoading(true)
    setResult(null)
    setCooking(false)
    try {
      const recipe = await generateRecipe(buildPrompt())
      setResult(recipe)
      setHistory(prev => [
        { ...recipe, query: input.trim(), date: new Date().toLocaleDateString('uk-UA') },
        ...prev.slice(0, 9)
      ])
    } catch {
      setResult({ name: 'Помилка', description: 'Перевір чи запущений сервер.', ingredients: [], steps: [] })
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!result || saved) return
    if (!user) { alert('Увійдіть в акаунт щоб зберігати рецепти'); return }
    setSaving(true)
    try {
      const { error } = await supabase.from('saved_recipes').insert({
        user_id:     user.id,
        source:      'ai',
        recipe_data: result,
        name:        result.name,
      })
      if (!error) setSaved(true)
      else alert('Помилка збереження: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const handleCopy = () => {
    if (!result) return
    const text = [
      `🍽️ ${result.name}`, '',
      result.description, '',
      `⏱ Час: ${result.time}`,
      `🔥 Калорії: ${result.calories}`, '',
      '📋 Інгредієнти:',
      ...(result.ingredients?.map(i => `• ${ingredientText(i)}`) || []), '',
      '👨‍🍳 Приготування:',
      ...(result.steps?.map((s, i) => `${i + 1}. ${stepText(s)}`) || []),
    ].join('\n')
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleHistoryClick = (item) => {
    setResult(item)
    setActiveTab('generate')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const TABS = [
    { key: 'generate', label: '✨ Генерувати' },
    { key: 'history',  label: `🕓 Історія (${history.length})` },
  ]

  return (
    <div className="ai-page">
      <section className="ai-page__hero">
        <div className="ai-page__hero-inner">
          <div className="ai-tag" style={{ marginBottom: '1rem' }}>✨ Штучний інтелект</div>
          <h1 className="ai-page__title">AI Генерація рецептів</h1>
          <p className="ai-page__desc">
            Опишіть страву, вкажіть дієту та час — отримайте унікальний рецепт від AI.
          </p>
        </div>
      </section>

      <div className="ai-page__tabs">
        {TABS.map(tab => (
          <button
            key={tab.key}
            className={`ai-page__tab-btn ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >{tab.label}</button>
        ))}
      </div>

      <div className="ai-page__content">
        {activeTab === 'generate' && (
          <div className="ai-page__generate-grid">
            <div>
              <label className="ai-page__label">Опис страви</label>
              <div className="ai-page__input-row">
                <input
                  className="ai-page__input"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleGenerate()}
                  placeholder="Наприклад: гострий суп з курки..."
                />
                <button className="btn-gold" onClick={handleGenerate} disabled={loading} style={{ whiteSpace: 'nowrap' }}>
                  {loading ? '⏳ ...' : '✨ Генерувати'}
                </button>
              </div>

              <div className="ai-page__suggestions">
                {SUGGESTIONS.map(s => (
                  <button key={s} className="ai-page__suggestion-chip" onClick={() => setInput(s)}>{s}</button>
                ))}
              </div>

              <div className="ai-page__filter-section">
                <label className="ai-page__label">Дієта</label>
                <div className="ai-page__chips">
                  {DIETS.map(d => (
                    <button key={d.key} className={`ai-page__chip diet ${diet === d.key ? 'active' : ''}`} onClick={() => setDiet(d.key)}>
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ai-page__filter-section">
                <label className="ai-page__label">Час приготування</label>
                <div className="ai-page__chips">
                  {TIME_OPTIONS.map(t => (
                    <button key={t.key} className={`ai-page__chip time ${time === t.key ? 'active' : ''}`} onClick={() => setTime(t.key)}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              {loading && (
                <div className="ai-page__loading">
                  <div className="ai-page__loading-icon">🤖</div>
                  <div className="ai-page__loading-title">Генерую рецепт...</div>
                  <div className="ai-page__loading-hint">Це може зайняти 10–30 секунд</div>
                </div>
              )}

              {result && !loading && (
                <div className="ai-page__result">
                  <div className="ai-page__result-header">
                    <div className="ai-page__result-tag">✨ Згенерований рецепт</div>
                    <div className="ai-page__result-name">{result.name}</div>
                    <div className="ai-page__result-desc">{result.description}</div>
                    <div className="ai-page__result-meta">
                      <span>⏱ {result.time}</span>
                      <span>🔥 {result.calories}</span>
                    </div>
                  </div>

                  <div className="ai-page__result-body">
                    {result.macros && (
                      <div className="ai-page__macros">
                        <div className="ai-page__macros-title">🔬 Харчова цінність на порцію</div>
                        <div className="ai-page__macros-grid">
                          {MACROS_CONFIG.map(m => (
                            <div key={m.key} className="ai-page__macro-card"
                              style={{ background: `${m.color}15`, border: `1px solid ${m.color}33` }}>
                              <div className="ai-page__macro-emoji">{m.emoji}</div>
                              <div className="ai-page__macro-value" style={{ color: m.color }}>{result.macros?.[m.key] || '—'}</div>
                              <div className="ai-page__macro-label">{m.label}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="ai-page__section-title">📋 Інгредієнти</div>
                    <ul className="ai-page__ingredients">
                      {result.ingredients?.map((item, i) => <li key={i}>{ingredientText(item)}</li>)}
                    </ul>

                    <div className="ai-page__section-title">👨‍🍳 Приготування</div>
                    <ol className="ai-page__steps">
                      {result.steps?.map((step, i) => (
                        <li key={i}>
                          {stepText(step)}
                          {stepTip(step) && <div className="ai-page__step-tip">💡 {stepTip(step)}</div>}
                        </li>
                      ))}
                    </ol>

                    <div className="ai-page__actions">
                      {result.steps?.length > 0 && (
                        <button className="btn btn-primary" onClick={() => setCooking(true)}>
                          👨‍🍳 Покрокове приготування
                        </button>
                      )}
                      <button className="btn btn-sage" onClick={handleSave} disabled={saving || saved}>
                        {saving ? '⏳ Зберігаю...' : saved ? '✅ Збережено!' : '🔖 Зберегти'}
                      </button>
                      <button className="btn-gold" onClick={handleCopy} style={{ fontSize: 13, padding: '9px 18px' }}>
                        {copied ? '✅ Скопійовано!' : '📋 Копіювати'}
                      </button>
                      <button className="btn btn-outline" onClick={() => { setResult(null); setInput('') }} style={{ fontSize: 13 }}>
                        🔄 Новий рецепт
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {!result && !loading && (
                <div className="ai-page__empty">
                  <div className="ai-page__empty-icon">🍽️</div>
                  <div className="ai-page__empty-title">Введіть опис страви і натисніть «Генерувати»</div>
                  <div className="ai-page__empty-hint">або оберіть одну з підказок вище</div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div>
            <div className="ai-page__history-header">
              <h2 className="ai-page__history-title">Останні рецепти</h2>
              {history.length > 0 && (
                <button className="btn btn-outline" onClick={() => { setHistory([]); localStorage.removeItem('ai_history') }} style={{ fontSize: 13 }}>
                  🗑️ Очистити
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <div className="ai-page__history-empty">
                <div className="ai-page__history-empty-icon">📭</div>
                <div>Історія порожня — згенеруйте перший рецепт!</div>
              </div>
            ) : (
              <div className="ai-page__history-grid">
                {history.map((item, i) => (
                  <div key={i} className="ai-page__history-card" onClick={() => handleHistoryClick(item)}>
                    <div className="ai-page__history-date">{item.date}</div>
                    <div className="ai-page__history-name">{item.name}</div>
                    <div className="ai-page__history-desc">{item.description?.slice(0, 80)}...</div>
                    <div className="ai-page__history-meta">
                      <span style={{ fontSize: 12, color: 'var(--gold)' }}>⏱ {item.time}</span>
                      <span style={{ fontSize: 12, color: 'var(--terracotta)' }}>🔥 {item.calories}</span>
                    </div>
                    <div className="ai-page__history-query">Запит: "{item.query}"</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {cooking && result && (
        <CookingMode recipe={result} onClose={() => setCooking(false)} />
      )}

      <footer>
        <div className="footer-logo">Smart<span>Recipe</span></div>
        <p>Дипломна робота · 2025 · Кулінарний AI-застосунок</p>
      </footer>
    </div>
  )
}