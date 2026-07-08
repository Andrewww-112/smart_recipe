import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../services/supabaseClient'
import CookingMode from './CookingMode'
import '../styles/FridgePage.css'

const CATEGORIES = [
  { key: 'vegetables', label: 'Овочі',        emoji: '🥦' },
  { key: 'fruits',     label: 'Фрукти',        emoji: '🍎' },
  { key: 'meat',       label: "М'ясо і риба",  emoji: '🥩' },
  { key: 'dairy',      label: 'Молочне',       emoji: '🥛' },
  { key: 'grains',     label: 'Крупи і зерно', emoji: '🌾' },
  { key: 'other',      label: 'Інше',          emoji: '🫙' },
]

const SUGGESTIONS = {
  vegetables: ['Морква', 'Цибуля', 'Часник', 'Картопля', 'Томат', 'Перець', 'Броколі', 'Шпинат'],
  fruits:     ['Яблуко', 'Лимон', 'Банан', 'Апельсин', 'Полуниця', 'Виноград'],
  meat:       ['Куряче філе', 'Яловичина', 'Свинина', 'Лосось', 'Тунець', 'Яйця'],
  dairy:      ['Молоко', 'Вершки', 'Сир', 'Масло', 'Йогурт', 'Сметана'],
  grains:     ['Рис', 'Гречка', 'Макарони', 'Вівсянка', 'Борошно', 'Перловка'],
  other:      ['Оливкова олія', 'Соєвий соус', 'Мед', 'Томатна паста', 'Бульйон'],
}

const UNITS = {
  vegetables: ['г', 'кг', 'шт', 'пучок'],
  fruits:     ['шт', 'г', 'кг'],
  meat:       ['г', 'кг', 'шт', 'філе'],
  dairy:      ['мл', 'л', 'г', 'шт', 'ст.л.'],
  grains:     ['г', 'кг', 'склянка', 'ст.л.'],
  other:      ['мл', 'л', 'г', 'ст.л', 'ч.л', 'шт'],
}

const DISH_TYPES = [
  { key: 'any',       label: '🍽️ Будь-яка страва' },
  { key: 'soup',      label: '🍲 Суп'              },
  { key: 'main',      label: '🥘 Основна страва'   },
  { key: 'salad',     label: '🥗 Салат'            },
  { key: 'pasta',     label: '🍝 Паста/Крупи'      },
  { key: 'baking',    label: '🧁 Випічка/Десерт'   },
  { key: 'breakfast', label: '🍳 Сніданок'         },
  { key: 'snack',     label: '🥪 Закуска/Снек'     },
]

// ── Хелпери ───────────────────────────────────────────────────────────────────
function getStepText(step) {
  if (typeof step === 'string') return step
  if (typeof step === 'object' && step !== null) {
    return step.description || step.title || JSON.stringify(step)
  }
  return String(step)
}

function getIngText(ing) {
  if (typeof ing === 'string') return ing
  if (typeof ing === 'object' && ing !== null) {
    const qty  = ing.quantity || ing.amount || ''
    const unit = ing.unit || ''
    const name = ing.name || ing.ingredient || ''
    return [qty + unit, name].filter(Boolean).join(' ')
  }
  return String(ing)
}

// ─────────────────────────────────────────────────────────────────────────────
export default function FridgePage() {
  const navigate = useNavigate()

  const [user, setUser]               = useState(null)
  const [input, setInput]             = useState('')
  const [amount, setAmount]           = useState('')
  const [unit, setUnit]               = useState('г')
  const [category, setCategory]       = useState('vegetables')
  const [items, setItems]             = useState({})
  const [collapsed, setCollapsed]     = useState({})
  const [aiLoading, setAiLoading]     = useState(false)
  const [aiRecipe, setAiRecipe]       = useState(null)
  const [saving, setSaving]           = useState(false)
  const [dishType, setDishType]       = useState('any')
  const [cooking, setCooking]         = useState(false)
  const [savingRecipe, setSavingRecipe] = useState(false)
  const [recipeSaved, setRecipeSaved]   = useState(false)

  useEffect(() => {
    setUnit(UNITS[category]?.[0] || 'г')
  }, [category])

  useEffect(() => {
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { navigate('/login'); return }
      setUser(session.user)

      const { data } = await supabase
        .from('fridge')
        .select('*')
        .eq('user_id', session.user.id)

      if (data?.length > 0) {
        const grouped = {}
        data.forEach(row => {
          if (!grouped[row.category]) grouped[row.category] = []
          grouped[row.category].push({ name: row.name, amount: row.amount || '' })
        })
        setItems(grouped)
      }
    }
    load()
  }, [])

  const totalItems       = Object.values(items).flatMap(v => v).length
  const filledCategories = Object.keys(items).filter(k => items[k]?.length > 0).length
  const allItems         = Object.values(items).flatMap(v => v)

  // ── Додати продукт ──────────────────────────────────────────────────────────
  const handleAdd = async () => {
    const name = input.trim()
    if (!name) return
    const current = items[category] || []
    if (current.find(i => i.name === name)) { setInput(''); return }
    const amountStr = amount ? `${amount} ${unit}` : ''
    const updated   = { ...items, [category]: [...current, { name, amount: amountStr }] }
    setItems(updated)
    setInput('')
    setAmount('')
    if (user) {
      setSaving(true)
      await supabase.from('fridge').insert({ user_id: user.id, name, category, amount: amountStr })
      setSaving(false)
    }
  }

  // ── Видалити продукт ────────────────────────────────────────────────────────
  const handleRemove = async (cat, name) => {
    setItems(prev => ({ ...prev, [cat]: prev[cat].filter(i => i.name !== name) }))
    if (user) {
      await supabase.from('fridge').delete()
        .eq('user_id', user.id).eq('name', name).eq('category', cat)
    }
  }

  // ── Очистити все ────────────────────────────────────────────────────────────
  const handleClearAll = async () => {
    if (!window.confirm('Очистити весь холодильник?')) return
    setItems({})
    setAiRecipe(null)
    if (user) await supabase.from('fridge').delete().eq('user_id', user.id)
  }

  // ── Генерація рецепту ───────────────────────────────────────────────────────
  const handleGenerateRecipe = async () => {
    if (allItems.length === 0) return
    setAiLoading(true)
    setAiRecipe(null)
    setCooking(false)
    setRecipeSaved(false)

    const ingredientsList = allItems
      .map(i => i.amount ? `${i.name} (${i.amount})` : i.name)
      .join(', ')

    const dishLabel = DISH_TYPES.find(d => d.key === dishType)?.label || ''
    const dishPart  = dishType !== 'any' ? `. Потрібно приготувати: ${dishLabel}` : ''
    const prompt    = `Продукти в холодильнику: ${ingredientsList}${dishPart}.`

    try {
      const response = await fetch('http://localhost:5000/api/fridge-recipe', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ prompt }),
      })
      const recipe = await response.json()
      setAiRecipe(recipe)
    } catch {
      setAiRecipe({
        name:        'Помилка',
        description: 'Перевір чи запущений AI сервер.',
        ingredients: [],
        steps:       [],
      })
    } finally {
      setAiLoading(false)
    }
  }

  // ── Зберегти рецепт ─────────────────────────────────────────────────────────
  // ✅ ВИПРАВЛЕНО: функція тепер на рівні компонента, а не всередині handleGenerateRecipe
  const handleSaveRecipe = async () => {
    if (!aiRecipe || recipeSaved) return
    if (!user) { alert('Увійдіть в акаунт щоб зберігати рецепти'); return }
    setSavingRecipe(true)
    try {
      const { error } = await supabase.from('saved_recipes').insert({
        user_id:     user.id,
        source:      'fridge',
        recipe_data: aiRecipe,
        name:        aiRecipe.name,
      })
      if (!error) setRecipeSaved(true)
      else alert('Помилка збереження: ' + error.message)
    } finally {
      setSavingRecipe(false)
    }
  }

  const toggleCollapse = (key) =>
    setCollapsed(p => ({ ...p, [key]: !p[key] }))

  // ── Рендер ──────────────────────────────────────────────────────────────────
  return (
    <div className="fridge-page">

      {/* HERO */}
      <div className="fridge-hero">
        <div className="fridge-hero__tag">🧊 Мій холодильник</div>
        <h1 className="fridge-hero__title">Що є вдома?</h1>
        <p className="fridge-hero__desc">
          Додай продукти з кількістю — AI знайде рецепт саме з них.
        </p>
      </div>

      {/* ADD BAR */}
      <div className="fridge-add-bar">
        <input
          className="fridge-add-bar__input"
          placeholder="Назва продукту..."
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
        />
        <input
          className="fridge-amount-input"
          placeholder="Кількість"
          type="number"
          min="0"
          value={amount}
          onChange={e => setAmount(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
        />
        <select
          className="fridge-category-select"
          value={unit}
          onChange={e => setUnit(e.target.value)}
        >
          {UNITS[category]?.map(u => <option key={u} value={u}>{u}</option>)}
        </select>
        <select
          className="fridge-category-select"
          value={category}
          onChange={e => setCategory(e.target.value)}
        >
          {CATEGORIES.map(c => (
            <option key={c.key} value={c.key}>{c.emoji} {c.label}</option>
          ))}
        </select>
        <button className="btn btn-sage" onClick={handleAdd} disabled={saving}>
          {saving ? '⏳' : '+ Додати'}
        </button>
      </div>

      {/* SUGGESTIONS */}
      <div className="fridge-suggestions">
        <span style={{ fontSize: 12, color: 'var(--text-muted)', alignSelf: 'center', marginRight: 4 }}>
          Швидко:
        </span>
        {SUGGESTIONS[category]?.map(s => (
          <button key={s} className="fridge-suggestion-chip" onClick={() => setInput(s)}>
            {s}
          </button>
        ))}
      </div>

      {/* LAYOUT */}
      <div className="fridge-layout">

        {/* Ліва — категорії */}
        <div className="fridge-categories">
          {totalItems === 0 ? (
            <div className="fridge-empty">
              <div className="fridge-empty__icon">🧊</div>
              <div className="fridge-empty__title">Холодильник порожній</div>
              <p>Додай перший продукт вище ↑</p>
            </div>
          ) : (
            CATEGORIES.map(cat => {
              const catItems = items[cat.key] || []
              if (catItems.length === 0) return null
              const isOpen = !collapsed[cat.key]
              return (
                <div key={cat.key} className="fridge-category">
                  <div className="fridge-category__header" onClick={() => toggleCollapse(cat.key)}>
                    <div className="fridge-category__title">
                      <span>{cat.emoji}</span>
                      {cat.label}
                      <span className="fridge-category__count">{catItems.length}</span>
                    </div>
                    <span className={`fridge-category__toggle ${isOpen ? 'open' : ''}`}>▼</span>
                  </div>
                  {isOpen && (
                    <div className="fridge-items">
                      {catItems.map(item => (
                        <div key={item.name} className="fridge-item">
                          <span className="fridge-item__name">{item.name}</span>
                          {item.amount && (
                            <span className="fridge-item__amount">{item.amount}</span>
                          )}
                          <button
                            className="fridge-item__remove"
                            onClick={() => handleRemove(cat.key, item.name)}
                            title="Видалити"
                          >✕</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* Права — sidebar */}
        <div className="fridge-sidebar">

          {/* Статистика */}
          <div className="fridge-stats">
            <div className="fridge-stats__title">📊 Статистика</div>
            <div className="fridge-stats__grid">
              <div className="fridge-stat-card">
                <div className="fridge-stat-card__num">{totalItems}</div>
                <div className="fridge-stat-card__label">продуктів</div>
              </div>
              <div className="fridge-stat-card">
                <div className="fridge-stat-card__num">{filledCategories}</div>
                <div className="fridge-stat-card__label">категорій</div>
              </div>
            </div>
          </div>

          {/* AI блок */}
          <div className="fridge-ai-box">
            <div className="fridge-ai-box__title">✨ Що приготувати?</div>
            <div className="fridge-ai-box__desc">
              Оберіть тип страви і AI підбере рецепт з ваших продуктів.
            </div>

            {/* Тип страви */}
            <div className="fridge-dish-types">
              {DISH_TYPES.map(d => (
                <button
                  key={d.key}
                  className={`fridge-dish-chip ${dishType === d.key ? 'selected' : ''}`}
                  onClick={() => setDishType(d.key)}
                >
                  {d.label}
                </button>
              ))}
            </div>

            {/* Чіпи продуктів */}
            <div className="fridge-ai-box__ingredients">
              {allItems.length === 0 ? (
                <span style={{ fontSize: 12, color: 'var(--cream-dark)', fontStyle: 'italic' }}>
                  Додай продукти...
                </span>
              ) : (
                allItems.slice(0, 5).map(i => (
                  <span key={i.name} className="fridge-ai-chip">
                    {i.name}{i.amount ? ` · ${i.amount}` : ''}
                  </span>
                ))
              )}
              {allItems.length > 5 && (
                <span className="fridge-ai-chip">+{allItems.length - 5}</span>
              )}
            </div>

            <button
              className="btn btn-gold"
              onClick={handleGenerateRecipe}
              disabled={allItems.length === 0 || aiLoading}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              {aiLoading ? '⏳ Генерую...' : '✨ Знайти рецепт'}
            </button>

            {/* Результат */}
            {aiRecipe && !aiLoading && (
              <div className="fridge-ai-result">

                <div className="fridge-ai-result__name">{aiRecipe.name}</div>

                {aiRecipe.dish_type && (
                  <div style={{ fontSize: 11, color: 'var(--cream-dark)', marginBottom: 4 }}>
                    Тип: {aiRecipe.dish_type}
                  </div>
                )}

                <div className="fridge-ai-result__desc">{aiRecipe.description}</div>

                {(aiRecipe.time || aiRecipe.calories) && (
                  <div className="fridge-ai-result__meta">
                    {aiRecipe.time     && <span>⏱ {aiRecipe.time}</span>}
                    {aiRecipe.calories && <span>🔥 {aiRecipe.calories}</span>}
                  </div>
                )}

                {/* Обрані / ігноровані продукти */}
                {aiRecipe.chosen_products?.length > 0 && (
                  <div style={{ fontSize: 12, marginBottom: 4 }}>
                    <span style={{ color: '#4caf50' }}>✓ Використано: </span>
                    {aiRecipe.chosen_products.join(', ')}
                  </div>
                )}
                {aiRecipe.ignored_products?.length > 0 && (
                  <div style={{ fontSize: 12, marginBottom: 8 }}>
                    <span style={{ color: 'var(--cream-dark)' }}>— Не потрібно: </span>
                    {aiRecipe.ignored_products.join(', ')}
                  </div>
                )}

                {/* Інгредієнти */}
                {aiRecipe.ingredients?.length > 0 && (
                  <div className="fridge-ai-result__ingredients">
                    <strong style={{
                      fontSize: 11, textTransform: 'uppercase',
                      letterSpacing: '.06em', color: 'var(--gold)'
                    }}>
                      Інгредієнти:
                    </strong>
                    {aiRecipe.ingredients.map((ing, i) => (
                      <div key={i}>• {getIngText(ing)}</div>
                    ))}
                  </div>
                )}

                {/* Кроки */}
                {aiRecipe.steps?.length > 0 && (
                  <div>
                    <strong style={{
                      fontSize: 11, textTransform: 'uppercase',
                      letterSpacing: '.06em', color: 'var(--gold)',
                      display: 'block', marginTop: 8
                    }}>
                      Приготування:
                    </strong>
                    <ol className="fridge-ai-result__steps">
                      {aiRecipe.steps.map((step, i) => (
                        <li key={i}>{getStepText(step)}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Кнопки дій */}
                {aiRecipe.steps?.length > 0 && (
                  <>
                    <button
                      className="btn btn-gold"
                      onClick={() => setCooking(true)}
                      style={{ width: '100%', justifyContent: 'center', marginTop: '0.75rem' }}
                    >
                      👨‍🍳 Покрокове приготування
                    </button>

                    <button
                      className="btn btn-sage"
                      onClick={handleSaveRecipe}
                      disabled={savingRecipe || recipeSaved}
                      style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem' }}
                    >
                      {savingRecipe ? '⏳ Зберігаю...' : recipeSaved ? '✅ Збережено!' : '🔖 Зберегти рецепт'}
                    </button>
                  </>
                )}

                <button
                  onClick={() => navigate('/ai')}
                  style={{
                    marginTop: '0.5rem', background: 'none',
                    border: '1px solid rgba(255,255,255,0.3)',
                    color: 'var(--cream)', borderRadius: 50,
                    padding: '6px 14px', fontSize: 12,
                    cursor: 'pointer', fontFamily: "'DM Sans', sans-serif",
                    width: '100%'
                  }}
                >
                  Відкрити в AI генерації →
                </button>
              </div>
            )}
          </div>

          {totalItems > 0 && (
            <button className="fridge-clear-btn" onClick={handleClearAll}>
              🗑️ Очистити холодильник
            </button>
          )}
        </div>
      </div>

      {/* Покроковий режим */}
      {cooking && aiRecipe && (
        <CookingMode
          recipe={{ ...aiRecipe, name: aiRecipe.name }}
          onClose={() => setCooking(false)}
        />
      )}

      <footer>
        <div className="footer-logo">Smart<span>Recipe</span></div>
        <p>Дипломна робота · 2025 · Кулінарний AI-застосунок</p>
      </footer>
    </div>
  )
}