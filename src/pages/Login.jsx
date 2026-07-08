import { useState } from 'react'
import '../styles/Auth.css'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../services/supabaseClient'

export default function Login() {
  const navigate = useNavigate()
  const [form, setForm]     = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [authErr, setAuthErr] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPw, setShowPw]   = useState(false)

  const validate = () => {
    const e = {}
    if (!form.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) e.email = 'Введіть коректний email'
    if (form.password.length < 6) e.password = 'Пароль мінімум 6 символів'
    return e
  }

  const handleSubmit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return

    setLoading(true)
    setAuthErr('')

    const { error } = await supabase.auth.signInWithPassword({
      email:    form.email,
      password: form.password,
    })

    setLoading(false)

    if (error) {
      // Перекладаємо помилки Supabase українською
      if (error.message.includes('Invalid login credentials')) {
        setAuthErr('Невірний email або пароль')
      } else if (error.message.includes('Email not confirmed')) {
        setAuthErr('Підтвердіть email — перевірте пошту')
      } else {
        setAuthErr(error.message)
      }
      return
    }

    navigate('/')
  }

  const handleGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    })
  }

  return (
    <div className="auth-page">
      {/* Ліва панель */}
      <div className="auth-left">
        <span className="back-link" onClick={() => navigate('/')}>← На головну</span>
        <div className="auth-left__content">
          <div className="auth-logo">Smart<span>Recipe</span></div>
          <h2 className="auth-left__title">Ласкаво просимо назад!</h2>
          <p className="auth-left__desc">
            Увійдіть, щоб отримати персоналізовані рецепти, зберігати улюблені страви та використовувати AI-генерацію.
          </p>
          <div className="auth-features">
            <div className="auth-feature">🍽️ Персональні рецепти</div>
            <div className="auth-feature">🧊 Мій холодильник</div>
            <div className="auth-feature">✨ AI-генерація страв</div>
            <div className="auth-feature">❤️ Збереження улюблених</div>
          </div>
        </div>
        <div className="auth-left__deco">🥘</div>
      </div>

      {/* Права форма */}
      <div className="auth-right">
        <div className="auth-card">
          <h1 className="auth-title">Увійти</h1>
          <p className="auth-subtitle">
            Ще немає акаунта?{' '}
            <a onClick={() => navigate('/register')}>Зареєструватись</a>
          </p>

          {authErr && <div className="auth-error show">{authErr}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="email">Email</label>
              <input
                className={`form-input ${errors.email ? 'input-error' : ''}`}
                type="email"
                id="email"
                placeholder="your@email.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              {errors.email && <span className="form-error">{errors.email}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">
                Пароль
                <span
                  className="forgot-link"
                  style={{ cursor: 'pointer' }}
                  onClick={async () => {
                    if (!form.email) { setAuthErr('Введіть email для відновлення паролю'); return }
                    await supabase.auth.resetPasswordForEmail(form.email, {
                      redirectTo: `${window.location.origin}/reset-password`
                    })
                    setAuthErr('✅ Лист для відновлення паролю надіслано на пошту')
                  }}
                >
                  Забули пароль?
                </span>
              </label>
              <div className="input-wrap">
                <input
                  className={`form-input ${errors.password ? 'input-error' : ''}`}
                  type={showPw ? 'text' : 'password'}
                  id="password"
                  placeholder="Введіть пароль"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button type="button" className="toggle-pw" onClick={() => setShowPw(!showPw)}>
                  {showPw ? '🙈' : '👁'}
                </button>
              </div>
              {errors.password && <span className="form-error">{errors.password}</span>}
            </div>

            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? <span className="loader" /> : 'Увійти'}
            </button>
          </form>




        </div>
      </div>
    </div>
  )
}