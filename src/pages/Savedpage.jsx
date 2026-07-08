import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../services/supabaseClient'
import CookingMode from './CookingMode'
import '../styles/SavedPage.css'

const MACROS_CONFIG = [
  { key: 'protein', label: 'Білки',   emoji: '🥩', color: '#7A9E7E' },
  { key: 'fat',     label: 'Жири',    emoji: '🧈', color: '#D4A017' },
  { key: 'carbs',   label: 'Вуглев.', emoji: '🌾', color: '#C45C38' },
  { key: 'fiber',   label: 'Кліт.',   emoji: '🥦', color: '#888'    },
]

const stepText = (step) => {
  if (!step) return ''
  if (typeof step === 'string') return step
  return step.description || step.text || step.title || ''
}

const ingText = (ing) => {
  if (!ing) return ''
  if (typeof ing === 'string') return ing
  const qty  = ing.quantity || ing.amount || ''
  const unit = ing.unit || ''
  const name = ing.name || ing.ingredient || ''
  return [qty + unit, name].filter(Boolean).join(' ') || JSON.stringify(ing)
}

export default function SavedPage() {
  const navigate = useNavigate()
  const [saved, setSaved]         = useState([])
  const [loading, setLoading]     = useState(true)
  const [expanded, setExpanded]   = useState(null)   // id відкритої картки
  const [cooking, setCooking]     = useState(null)   // рецепт для CookingMode
  const [filter, setFilter]       = useState('all')  // all | ai | fridge
  const [user, setUser]           = useState(null)

  useEffect(() => {
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { navigate('/login'); return }
      setUser(session.user)
      await fetchSaved(session.user.id)
    }
    load()
  }, [])

  const fetchSaved = async (userId) => {
    setLoading(true)
    const { data, error } = await supabase
      .from('saved_recipes')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (!error) setSaved(data || [])
    setLoading(false)
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Видалити рецепт?')) return
    await supabase.from('saved_recipes').delete().eq('id', id)
    setSaved(prev => prev.filter(r => r.id !== id))
    if (expanded === id) setExpanded(null)
  }

  const filtered = saved.filter(r =>
    filter === 'all'    ? true :
    filter === 'ai'     ? r.source === 'ai' :
    filter === 'fridge' ? r.source === 'fridge' : true
  )

  return (
    <div className="saved-page">

      {/* HERO */}
      <div className="saved-hero">
        <div className="saved-hero__tag">🔖 Збережені рецепти</div>
        <h1 className="saved-hero__title">Мої рецепти</h1>
        <p className="saved-hero__desc">
          Всі збережені рецепти з AI генерації та холодильника в одному місці.
        </p>
      </div>

      {/* ФІЛЬТРИ */}
      <div className="saved-filters">
        {[
          { key: 'all',    label: `🍽️ Всі (${saved.length})`                                     },
          { key: 'ai',     label: `✨ AI генерація (${saved.filter(r=>r.source==='ai').length})`   },
          { key: 'fridge', label: `🧊 Холодильник (${saved.filter(r=>r.source==='fridge').length})`},
        ].map(f => (
          <button
            key={f.key}
            className={`saved-filter-btn ${filter === f.key ? 'active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* КОНТЕНТ */}
      <div className="saved-content">
        {loading ? (
          <div className="saved-loading">
            <div className="saved-loading__icon">⏳</div>
            <div>Завантаження...</div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="saved-empty">
            <div className="saved-empty__icon">📭</div>
            <div className="saved-empty__title">Немає збережених рецептів</div>
            <p className="saved-empty__desc">
              Генеруйте рецепти на сторінках AI або Холодильник і зберігайте їх сюди.
            </p>
            <div className="saved-empty__actions">
              <button className="btn btn-primary" onClick={() => navigate('/ai')}>
                ✨ AI Генерація
              </button>
              <button className="btn btn-outline" onClick={() => navigate('/fridge')}>
                🧊 Холодильник
              </button>
            </div>
          </div>
        ) : (
          <div className="saved-grid">
            {filtered.map(item => {
              const recipe = item.recipe_data
              const isOpen = expanded === item.id
              return (
                <div key={item.id} className={`saved-card ${isOpen ? 'open' : ''}`}>

                  {/* Шапка картки */}
                  <div className="saved-card__header" onClick={() => setExpanded(isOpen ? null : item.id)}>
                    <div className="saved-card__left">
                      <div className="saved-card__source">
                        {item.source === 'ai' ? '✨ AI генерація' : '🧊 Холодильник'}
                      </div>
                      <div className="saved-card__name">{recipe.name}</div>
                      <div className="saved-card__meta">
                        {recipe.time     && <span>⏱ {recipe.time}</span>}
                        {recipe.calories && <span>🔥 {recipe.calories}</span>}
                      </div>
                    </div>
                    <div className="saved-card__right">
                      <span className={`saved-card__arrow ${isOpen ? 'open' : ''}`}>▼</span>
                    </div>
                  </div>

                  {/* Розгорнутий контент */}
                  {isOpen && (
                    <div className="saved-card__body">
                      <p className="saved-card__desc">{recipe.description}</p>

                      {/* БЖУ */}
                      {recipe.macros && (
                        <div className="saved-macros">
                          {MACROS_CONFIG.map(m => (
                            <div
                              key={m.key}
                              className="saved-macro"
                              style={{ background: `${m.color}15`, border: `1px solid ${m.color}33` }}
                            >
                              <span>{m.emoji}</span>
                              <span style={{ color: m.color, fontWeight: 700 }}>
                                {recipe.macros[m.key] || '—'}
                              </span>
                              <span className="saved-macro__label">{m.label}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Інгредієнти */}
                      {recipe.ingredients?.length > 0 && (
                        <div className="saved-section">
                          <div className="saved-section__title">📋 Інгредієнти</div>
                          <ul className="saved-ingredients">
                            {recipe.ingredients.map((ing, i) => (
                              <li key={i}>{ingText(ing)}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Кроки */}
                      {recipe.steps?.length > 0 && (
                        <div className="saved-section">
                          <div className="saved-section__title">👨‍🍳 Приготування</div>
                          <ol className="saved-steps">
                            {recipe.steps.map((step, i) => (
                              <li key={i}>{stepText(step)}</li>
                            ))}
                          </ol>
                        </div>
                      )}

                      {/* Кнопки */}
                      <div className="saved-card__actions">
                        {recipe.steps?.length > 0 && (
                          <button
                            className="btn btn-primary"
                            onClick={() => setCooking(recipe)}
                          >
                            👨‍🍳 Покрокове приготування
                          </button>
                        )}
                        <button
                          className="btn btn-outline"
                          style={{ color: '#C45C38', borderColor: '#C45C38' }}
                          onClick={() => handleDelete(item.id)}
                        >
                          🗑️ Видалити
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Покроковий режим */}
      {cooking && (
        <CookingMode
          recipe={cooking}
          onClose={() => setCooking(null)}
        />
      )}

      <footer>
        <div className="footer-logo">Smart<span>Recipe</span></div>
        <p>Дипломна робота · 2025 · Кулінарний AI-застосунок</p>
      </footer>
    </div>
  )
}