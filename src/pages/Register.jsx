import { useState } from 'react'
import '../styles/Auth.css'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../services/supabaseClient'

const TASTE_OPTIONS = [
  { key: 'sweet', emoji: '🍓', name: 'Солодке' },
  { key: 'sour',  emoji: '🍋', name: 'Кисле'   },
  { key: 'salty', emoji: '🧂', name: 'Солоне'  },
  { key: 'spicy', emoji: '🌶', name: 'Гостре'  },
  { key: 'umami', emoji: '🍄', name: 'Умамі'   },
]

const ALLERGY_OPTIONS = [
  { key: 'nuts',    emoji: '🥜', name: 'Горіхи'       },
  { key: 'gluten',  emoji: '🌾', name: 'Глютен'       },
  { key: 'dairy',   emoji: '🥛', name: 'Молоко'       },
  { key: 'eggs',    emoji: '🥚', name: 'Яйця'         },
  { key: 'seafood', emoji: '🦐', name: 'Морепродукти' },
  { key: 'soy',     emoji: '🫘', name: 'Соя'          },
  { key: 'fish',    emoji: '🐟', name: 'Риба'         },
  { key: 'pork',    emoji: '🥩', name: 'Свинина'      },
]

function pwStrength(pw) {
  if (!pw) return { width: '0%', color: '', label: '' }
  if (pw.length < 6)  return { width: '30%', color: '#E24B4A', label: 'Слабкий'  }
  if (pw.length < 10) return { width: '65%', color: '#D4A017', label: 'Середній' }
  return { width: '100%', color: '#7A9E7E', label: 'Надійний' }
}

export default function Register() {
  const navigate = useNavigate()
  const [step, setStep]       = useState(1)
  const [loading, setLoading] = useState(false)
  const [showPw, setShowPw]   = useState(false)
  const [showPw2, setShowPw2] = useState(false)
  const [errors, setErrors]   = useState({})
  const [authErr, setAuthErr] = useState('')
  const [success, setSuccess] = useState(false)

  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '',
    password: '', confirmPassword: '',
    tastes: [], allergies: [], agree: false,
  })

  const set = (field, val) => setForm((p) => ({ ...p, [field]: val }))

  const toggleArr = (field, key) => {
    set(field, form[field].includes(key)
      ? form[field].filter((k) => k !== key)
      : [...form[field], key]
    )
  }

  const validateStep1 = () => {
    const e = {}
    if (!form.firstName.trim()) e.firstName = "Введіть ім'я"
    if (!form.lastName.trim())  e.lastName  = 'Введіть прізвище'
    if (!form.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) e.email = 'Коректний email'
    if (form.password.length < 6)               e.password = 'Мінімум 6 символів'
    if (form.password !== form.confirmPassword) e.confirm  = 'Паролі не збігаються'
    return e
  }

  const nextStep = (n) => {
    if (n === 2) {
      const e = validateStep1()
      setErrors(e)
      if (Object.keys(e).length) return
    }
    setStep(n)
    setErrors({})
  }

  const handleSubmit = async (ev) => {
    ev.preventDefault()
    if (!form.agree) { setErrors({ agree: 'Прийміть умови використання' }); return }

    setLoading(true)
    setAuthErr('')

    // 1. Реєстрація в Supabase Auth
    const { data, error } = await supabase.auth.signUp({
      email:    form.email,
      password: form.password,
    })

    if (error) {
      setLoading(false)
      if (error.message.includes('already registered')) {
        setAuthErr('Цей email вже зареєстрований')
      } else {
        setAuthErr(error.message)
      }
      return
    }

    // 2. Зберігаємо профіль користувача
    if (data.user) {
      await supabase.from('profiles').insert({
        id:         data.user.id,
        first_name: form.firstName,
        last_name:  form.lastName,
        tastes:     form.tastes,
        allergies:  form.allergies,
      })
    }

    setLoading(false)
    setSuccess(true)
  }

  const strength = pwStrength(form.password)

  const StepDots = () => (
    <div className="step-indicator">
      {[1, 2, 3].map((n, i) => (
        <div key={n} style={{ display: 'flex', alignItems: 'center' }}>
          <div className={`step-dot ${step > n ? 'done' : step === n ? 'active' : ''}`}>
            {step > n ? '✓' : n}
          </div>
          {i < 2 && <div className={`step-line ${step > n ? 'active' : ''}`} />}
        </div>
      ))}
    </div>
  )

  // Успішна реєстрація
  if (success) {
    return (
      <div className="auth-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="auth-card" style={{ textAlign: 'center', maxWidth: 420 }}>
          <div style={{ fontSize: 64, marginBottom: '1rem' }}>🎉</div>
          <h2 className="auth-title">Акаунт створено!</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: 1.6 }}>
            На пошту <strong>{form.email}</strong> надіслано лист для підтвердження.
            Перевірте вхідні (і папку Спам).
          </p>
          <button className="btn-submit" onClick={() => navigate('/login')}>
            Перейти до входу
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      {/* Ліва панель */}
      <div className="auth-left">
        <span className="back-link" onClick={() => navigate('/')}>← На головну</span>
        <div className="auth-left__content">
          <div className="auth-logo">Smart<span>Recipe</span></div>
          <h2 className="auth-left__title">Почніть готувати розумніше!</h2>
          <p className="auth-left__desc">
            Створіть акаунт і отримайте доступ до персональних рецептів, AI-генерації та системи холодильника.
          </p>
          <div className="auth-features">
            <div className="auth-feature">🥗 Рецепти за вашими смаками</div>
            <div className="auth-feature">⚠️ Фільтр алергій та обмежень</div>
            <div className="auth-feature">🤖 AI-генерація нових страв</div>
            <div className="auth-feature">📊 Калорії та КБЖУ</div>
          </div>
        </div>
        <div className="auth-left__deco">🍜</div>
      </div>

      {/* Права форма */}
      <div className="auth-right">
        <div className="auth-card">
          <h1 className="auth-title">Реєстрація</h1>
          <p className="auth-subtitle">
            Вже є акаунт? <a onClick={() => navigate('/login')}>Увійти</a>
          </p>

          {authErr && <div className="auth-error show">{authErr}</div>}

          <form onSubmit={handleSubmit} noValidate>

            {/* ── КРОК 1 ── */}
            {step === 1 && (
              <div className="form-step active">
                <StepDots />
                <p className="step-label">Крок 1 з 3 — Основні дані</p>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Ім'я</label>
                    <input className="form-input" placeholder="Марія"
                      value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
                    {errors.firstName && <span className="form-error">{errors.firstName}</span>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Прізвище</label>
                    <input className="form-input" placeholder="Коваленко"
                      value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
                    {errors.lastName && <span className="form-error">{errors.lastName}</span>}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input className="form-input" type="email" placeholder="your@email.com"
                    value={form.email} onChange={(e) => set('email', e.target.value)} />
                  {errors.email && <span className="form-error">{errors.email}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label">Пароль</label>
                  <div className="input-wrap">
                    <input className="form-input" type={showPw ? 'text' : 'password'}
                      placeholder="Мінімум 6 символів"
                      value={form.password} onChange={(e) => set('password', e.target.value)} />
                    <button type="button" className="toggle-pw" onClick={() => setShowPw(!showPw)}>
                      {showPw ? '🙈' : '👁'}
                    </button>
                  </div>
                  {form.password && (
                    <div className="pw-strength">
                      <div className="pw-bar">
                        <div className="pw-fill" style={{ width: strength.width, background: strength.color }} />
                      </div>
                      <span className="pw-label" style={{ color: strength.color }}>{strength.label}</span>
                    </div>
                  )}
                  {errors.password && <span className="form-error">{errors.password}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label">Підтвердити пароль</label>
                  <div className="input-wrap">
                    <input className="form-input" type={showPw2 ? 'text' : 'password'}
                      placeholder="Повторіть пароль"
                      value={form.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} />
                    <button type="button" className="toggle-pw" onClick={() => setShowPw2(!showPw2)}>
                      {showPw2 ? '🙈' : '👁'}
                    </button>
                  </div>
                  {errors.confirm && <span className="form-error">{errors.confirm}</span>}
                </div>

                <button type="button" className="btn-submit" onClick={() => nextStep(2)}>Далі →</button>
              </div>
            )}

            {/* ── КРОК 2 ── */}
            {step === 2 && (
              <div className="form-step active">
                <StepDots />
                <p className="step-label">Крок 2 з 3 — Смакові уподобання</p>
                <p className="step-hint">Оберіть смаки, які вам найбільше подобаються</p>
                <div className="taste-grid">
                  {TASTE_OPTIONS.map((t) => (
                    <div key={t.key}
                      className={`taste-option ${form.tastes.includes(t.key) ? 'selected' : ''}`}
                      onClick={() => toggleArr('tastes', t.key)}
                    >
                      <div className="taste-emoji">{t.emoji}</div>
                      <div className="taste-name">{t.name}</div>
                    </div>
                  ))}
                </div>
                <div className="step-nav">
                  <button type="button" className="btn-back" onClick={() => nextStep(1)}>← Назад</button>
                  <button type="button" className="btn-submit" onClick={() => nextStep(3)}>Далі →</button>
                </div>
              </div>
            )}

            {/* ── КРОК 3 ── */}
            {step === 3 && (
              <div className="form-step active">
                <StepDots />
                <p className="step-label">Крок 3 з 3 — Алергії та обмеження</p>
                <p className="step-hint">Оберіть продукти, яких слід уникати</p>
                <div className="allergy-grid">
                  {ALLERGY_OPTIONS.map((a) => (
                    <div key={a.key}
                      className={`allergy-option ${form.allergies.includes(a.key) ? 'selected' : ''}`}
                      onClick={() => toggleArr('allergies', a.key)}
                    >
                      <span>{a.emoji}</span> {a.name}
                    </div>
                  ))}
                </div>

                <div className="form-check">
                  <input type="checkbox" id="agree" checked={form.agree}
                    onChange={(e) => set('agree', e.target.checked)} />
                  <label htmlFor="agree">Погоджуюсь з <a href="#">умовами використання</a></label>
                </div>
                {errors.agree && <span className="form-error">{errors.agree}</span>}

                <div className="step-nav">
                  <button type="button" className="btn-back" onClick={() => nextStep(2)}>← Назад</button>
                  <button type="submit" className="btn-submit" disabled={loading}>
                    {loading ? <span className="loader" /> : 'Створити акаунт 🎉'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}