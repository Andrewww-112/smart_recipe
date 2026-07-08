import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { generateRecipe } from '../services/aiService'
import '../styles/Home.css'

export default function Home() {
  const navigate    = useNavigate()
  const [aiInput, setAiInput]     = useState('')
  const [aiResult, setAiResult]   = useState(null)
  const [aiLoading, setAiLoading] = useState(false)

  const handleAI = async () => {
    if (!aiInput.trim()) return
    setAiLoading(true)
    setAiResult(null)
    try {
      const recipe = await generateRecipe(aiInput)
      setAiResult(recipe)
    } catch (e) {
      console.error(e)
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <>
      {/* HERO */}
      <section className="hero">
        <div className="hero-left">
          <div className="hero-tag animate">✨ Штучний інтелект у кулінарії</div>
          <h1 className="hero-title animate delay-1">
            Знайди ідеальний<br /><em>рецепт</em> для себе
          </h1>
          <p className="hero-desc animate delay-2">
            Підбираємо страви за смаком, наявними продуктами та дієтичними обмеженнями.
            AI генерує унікальні рецепти спеціально для вас.
          </p>
          <div className="hero-cta animate delay-3">
            <button className="btn btn-primary" onClick={() => navigate('/ai')}>✨ Генерувати з AI</button>
            <button className="btn btn-outline" onClick={() => navigate('/fridge')}>🧊 Мій холодильник</button>
          </div>
          <div className="hero-stats animate delay-4">
            <div className="stat-item">
              <div className="stat-num">AI</div>
              <div className="stat-label">Генерація рецептів</div>
            </div>
            <div className="stat-item">
              <div className="stat-num">БЖУ</div>
              <div className="stat-label">Розрахунок калорій</div>
            </div>
            <div className="stat-item">
              <div className="stat-num">🧊</div>
              <div className="stat-label">Мій холодильник</div>
            </div>
          </div>
        </div>

        <div className="hero-right">
          <div className="hero-big-emoji">🥘</div>
          <div className="float-card">
            <div className="float-emoji">🍯</div>
            <div className="float-info">
              <div className="float-name">Медова курка</div>
              <div className="float-meta">⏱ 35 хв · 🔥 420 ккал</div>
            </div>
          </div>
          <div className="float-card">
            <div className="float-emoji">🥗</div>
            <div className="float-info">
              <div className="float-name">Грецький салат</div>
              <div className="float-meta">⏱ 10 хв · 🔥 220 ккал</div>
            </div>
          </div>
          <div className="float-card">
            <div className="float-emoji">🌮</div>
            <div className="float-info">
              <div className="float-name">Гострі такос</div>
              <div className="float-meta">⏱ 20 хв · 🔥 380 ккал</div>
            </div>
          </div>
        </div>
      </section>

      {/* AI БАНЕР */}
      <section className="ai-section" id="ai">
        <div className="ai-tag">✨ Штучний інтелект</div>
        <h2 className="ai-title">Опиши страву —<br />AI створить рецепт</h2>
        <p className="ai-desc">
          Введіть будь-який опис: «солодка страва з курки», «щось швидке з рибою»,
          «десерт без глютену» — і отримайте унікальний рецепт з точним БЖУ.
        </p>
        <div className="ai-input-row">
          <input
            className="ai-input"
            value={aiInput}
            onChange={e => setAiInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAI()}
            placeholder="Наприклад: гострий суп з морепродуктів..."
          />
          <button className="btn-gold" onClick={handleAI} disabled={aiLoading}>
            {aiLoading ? <span className="loader" /> : '✨ Генерувати'}
          </button>
        </div>

        {(aiLoading || aiResult) && (
          <div className="ai-result show">
            <div className="ai-result-title">✨ Згенерований рецепт</div>
            {aiLoading ? (
              <div className="ai-result-name">⏳ Генерую рецепт...</div>
            ) : (
              <>
                <div className="ai-result-name">{aiResult.name}</div>
                <div className="ai-result-text">{aiResult.description}</div>

                <div className="home-ai-meta">
                  <span><strong>⏱ Час:</strong> {aiResult.time}</span>
                  <span><strong>🔥 Калорії:</strong> {aiResult.calories}</span>
                </div>

                {aiResult.macros && (
                  <div className="home-macros">
                    <span className="home-macro-badge home-macro-badge--protein">🥩 Білки: {aiResult.macros.protein}</span>
                    <span className="home-macro-badge home-macro-badge--fat">🧈 Жири: {aiResult.macros.fat}</span>
                    <span className="home-macro-badge home-macro-badge--carbs">🌾 Вуглев.: {aiResult.macros.carbs}</span>
                    <span className="home-macro-badge home-macro-badge--fiber">🔬 Клітков.: {aiResult.macros.fiber}</span>
                  </div>
                )}

                <div style={{ marginTop: 12 }}>
                  <strong>Інгредієнти:</strong>
                  <ul>{aiResult.ingredients?.map((item, i) => <li key={i}>{item}</li>)}</ul>
                </div>

                <div style={{ marginTop: 12 }}>
                  <strong>Приготування:</strong>
                  <ol>{aiResult.steps?.map((step, i) => <li key={i}>{step}</li>)}</ol>
                </div>

                <button className="btn-gold" style={{ marginTop: 16, fontSize: 13 }} onClick={() => navigate('/ai')}>
                  Відкрити в AI генерації →
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {/* ХОЛОДИЛЬНИК ПРОМО */}
      <section className="fridge-promo" id="fridge">
        <div className="fridge-icon">🧊</div>
        <div className="fridge-content">
          <h3>Функція «Мій холодильник»</h3>
          <p>Вкажи продукти які є вдома — AI підбере рецепт і порахує БЖУ з урахуванням твоїх інгредієнтів.</p>
          <div className="fridge-chips">
            {['🥚 Яйця', '🧀 Сир', '🥦 Броколі', '🍅 Томати'].map(c => (
              <span className="fridge-chip" key={c}>{c}</span>
            ))}
          </div>
          <button className="btn-sage" onClick={() => navigate('/fridge')}>🧊 Відкрити холодильник</button>
        </div>
      </section>

      <footer>
        <div className="footer-logo">Smart<span>Recipe</span></div>
        <p>Дипломна робота · 2025 · Кулінарний AI-застосунок</p>
      </footer>
    </>
  )
}