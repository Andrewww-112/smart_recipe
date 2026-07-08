import { useEffect, useState } from 'react'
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

export default function ProfilePage() {
  const navigate = useNavigate()
  const [user, setUser]       = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving]   = useState(false)
  const [saved, setSaved]     = useState(false)
  const [activeTab, setActiveTab] = useState('info') // 'info' | 'preferences' | 'security'

  const [form, setForm] = useState({
    first_name: '', last_name: '', tastes: [], allergies: []
  })
  const [pwForm, setPwForm] = useState({ password: '', confirm: '' })
  const [pwError, setPwError] = useState('')
  const [pwSaved, setPwSaved] = useState(false)

  useEffect(() => {
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { navigate('/login'); return }
      setUser(session.user)

      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single()

      if (data) {
        setProfile(data)
        setForm({
          first_name: data.first_name || '',
          last_name:  data.last_name  || '',
          tastes:     data.tastes     || [],
          allergies:  data.allergies  || [],
        })
      }
      setLoading(false)
    }
    load()
  }, [])

  const toggleArr = (field, key) => {
    setForm(p => ({
      ...p,
      [field]: p[field].includes(key)
        ? p[field].filter(k => k !== key)
        : [...p[field], key]
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    await supabase.from('profiles').upsert({
      id:         user.id,
      first_name: form.first_name,
      last_name:  form.last_name,
      tastes:     form.tastes,
      allergies:  form.allergies,
    })
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  const handlePasswordChange = async () => {
    setPwError('')
    if (pwForm.password.length < 6) { setPwError('Мінімум 6 символів'); return }
    if (pwForm.password !== pwForm.confirm) { setPwError('Паролі не збігаються'); return }
    const { error } = await supabase.auth.updateUser({ password: pwForm.password })
    if (error) { setPwError(error.message); return }
    setPwSaved(true)
    setPwForm({ password: '', confirm: '' })
    setTimeout(() => setPwSaved(false), 2500)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/')
  }

  if (loading) return (
    <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>⏳</div>
        <div>Завантаження профілю...</div>
      </div>
    </div>
  )

  const displayName = form.first_name || user?.email?.split('@')[0] || 'Користувач'
  const initials = (form.first_name?.[0] || '') + (form.last_name?.[0] || '') || user?.email?.[0]?.toUpperCase()

  return (
    <div style={{ minHeight: '100vh', background: 'var(--cream)' }}>

      {/* HERO */}
      <div style={{ background: 'var(--brown)', padding: '3rem 4rem', color: 'var(--cream)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          {/* Аватар */}
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: 'var(--terracotta)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 28, fontWeight: 700, color: '#fff',
            border: '3px solid rgba(255,255,255,0.2)',
            flexShrink: 0
          }}>
            {initials}
          </div>
          <div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.6rem', fontWeight: 900 }}>
              {form.first_name && form.last_name
                ? `${form.first_name} ${form.last_name}`
                : displayName}
            </div>
            <div style={{ color: 'var(--cream-dark)', fontSize: 14, marginTop: 4 }}>
              {user?.email}
            </div>
            <div style={{ marginTop: 8 }}>
              <span style={{
                background: 'rgba(212,160,23,.2)', color: 'var(--gold)',
                border: '1px solid rgba(212,160,23,.3)', borderRadius: 50,
                padding: '3px 12px', fontSize: 12, fontWeight: 600
              }}>
                ✨ SmartRecipe користувач
              </span>
            </div>
          </div>
          {/* Кнопка виходу */}
          <button
            onClick={handleLogout}
            style={{
              marginLeft: 'auto', background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.2)', color: 'var(--cream)',
              borderRadius: 50, padding: '8px 20px', cursor: 'pointer',
              fontFamily: "'DM Sans', sans-serif", fontSize: 14,
              transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: 6
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(196,92,56,0.4)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
          >
            🚪 Вийти
          </button>
        </div>
      </div>

      {/* TABS */}
      <div style={{
        background: 'var(--white)', borderBottom: '1px solid var(--cream-dark)',
        padding: '0 4rem', display: 'flex', gap: '2rem'
      }}>
        {[
          { key: 'info',        label: '👤 Особисті дані' },
          { key: 'preferences', label: '🍽️ Уподобання' },
          { key: 'security',    label: '🔒 Безпека' },
        ].map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{
            background: 'none', border: 'none', padding: '1rem 0',
            fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: 600,
            color: activeTab === tab.key ? 'var(--terracotta)' : 'var(--text-muted)',
            borderBottom: activeTab === tab.key ? '2px solid var(--terracotta)' : '2px solid transparent',
            cursor: 'pointer', transition: 'all 0.2s'
          }}>{tab.label}</button>
        ))}
      </div>

      <div style={{ padding: '2.5rem 4rem', maxWidth: 640 }}>

        {/* ── TAB: ОСОБИСТІ ДАНІ ── */}
        {activeTab === 'info' && (
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.3rem', color: 'var(--brown)', marginBottom: '1.5rem' }}>
              Особисті дані
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <label style={labelStyle}>Ім'я</label>
                <input style={inputStyle} placeholder="Марія"
                  value={form.first_name}
                  onChange={e => setForm(p => ({ ...p, first_name: e.target.value }))} />
              </div>
              <div>
                <label style={labelStyle}>Прізвище</label>
                <input style={inputStyle} placeholder="Коваленко"
                  value={form.last_name}
                  onChange={e => setForm(p => ({ ...p, last_name: e.target.value }))} />
              </div>
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label style={labelStyle}>Email</label>
              <input style={{ ...inputStyle, background: 'var(--cream-dark)', color: 'var(--text-muted)' }}
                value={user?.email} disabled />
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                Email змінити неможливо
              </div>
            </div>

            <button className="btn-gold" onClick={handleSave} disabled={saving}
              style={{ padding: '12px 28px', borderRadius: 50, border: 'none', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif", fontWeight: 700 }}>
              {saving ? '⏳ Збереження...' : saved ? '✅ Збережено!' : '💾 Зберегти зміни'}
            </button>
          </div>
        )}

        {/* ── TAB: УПОДОБАННЯ ── */}
        {activeTab === 'preferences' && (
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.3rem', color: 'var(--brown)', marginBottom: '1.5rem' }}>
              Смаки та алергії
            </h2>

            <div style={{ marginBottom: '1.5rem' }}>
              <label style={labelStyle}>Улюблені смаки</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {TASTE_OPTIONS.map(t => (
                  <button key={t.key} onClick={() => toggleArr('tastes', t.key)} style={{
                    padding: '8px 16px', borderRadius: 50, cursor: 'pointer',
                    fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                    border: form.tastes.includes(t.key) ? '1.5px solid var(--sage)' : '1.5px solid var(--cream-dark)',
                    background: form.tastes.includes(t.key) ? 'var(--sage-light)' : 'var(--white)',
                    color: form.tastes.includes(t.key) ? 'var(--sage)' : 'var(--text-muted)',
                    fontWeight: form.tastes.includes(t.key) ? 600 : 400,
                    transition: 'all 0.2s'
                  }}>
                    {t.emoji} {t.name}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label style={labelStyle}>Алергії та обмеження</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {ALLERGY_OPTIONS.map(a => (
                  <button key={a.key} onClick={() => toggleArr('allergies', a.key)} style={{
                    padding: '8px 16px', borderRadius: 50, cursor: 'pointer',
                    fontFamily: "'DM Sans', sans-serif", fontSize: 13,
                    border: form.allergies.includes(a.key) ? '1.5px solid var(--terracotta)' : '1.5px solid var(--cream-dark)',
                    background: form.allergies.includes(a.key) ? 'var(--terra-light)' : 'var(--white)',
                    color: form.allergies.includes(a.key) ? 'var(--terracotta)' : 'var(--text-muted)',
                    fontWeight: form.allergies.includes(a.key) ? 600 : 400,
                    transition: 'all 0.2s'
                  }}>
                    {a.emoji} {a.name}
                  </button>
                ))}
              </div>
            </div>

            <button className="btn-gold" onClick={handleSave} disabled={saving}
              style={{ padding: '12px 28px', borderRadius: 50, border: 'none', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif", fontWeight: 700 }}>
              {saving ? '⏳ Збереження...' : saved ? '✅ Збережено!' : '💾 Зберегти'}
            </button>
          </div>
        )}

        {/* ── TAB: БЕЗПЕКА ── */}
        {activeTab === 'security' && (
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.3rem', color: 'var(--brown)', marginBottom: '1.5rem' }}>
              Зміна паролю
            </h2>

            <div style={{ marginBottom: '1rem' }}>
              <label style={labelStyle}>Новий пароль</label>
              <input style={inputStyle} type="password" placeholder="Мінімум 6 символів"
                value={pwForm.password}
                onChange={e => setPwForm(p => ({ ...p, password: e.target.value }))} />
            </div>
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={labelStyle}>Підтвердити пароль</label>
              <input style={inputStyle} type="password" placeholder="Повторіть пароль"
                value={pwForm.confirm}
                onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))} />
            </div>

            {pwError && <div style={{ color: 'var(--terracotta)', fontSize: 14, marginBottom: '1rem' }}>{pwError}</div>}
            {pwSaved && <div style={{ color: 'var(--sage)', fontSize: 14, marginBottom: '1rem' }}>✅ Пароль змінено успішно!</div>}

            <button className="btn-gold" onClick={handlePasswordChange}
              style={{ padding: '12px 28px', borderRadius: 50, border: 'none', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif", fontWeight: 700 }}>
              🔒 Змінити пароль
            </button>

            {/* Небезпечна зона */}
            <div style={{
              marginTop: '3rem', padding: '1.5rem',
              border: '1px solid #fca5a5', borderRadius: 'var(--radius)',
              background: '#fff5f5'
            }}>
              <div style={{ fontWeight: 700, color: '#dc2626', marginBottom: 8 }}>⚠️ Вийти з акаунта</div>
              <div style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: '1rem' }}>
                Ви будете перенаправлені на головну сторінку.
              </div>
              <button onClick={handleLogout} style={{
                background: '#dc2626', color: '#fff', border: 'none',
                borderRadius: 50, padding: '10px 24px', cursor: 'pointer',
                fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: 600
              }}>
                🚪 Вийти з акаунта
              </button>
            </div>
          </div>
        )}
      </div>

      <footer>
        <div className="footer-logo">Smart<span>Recipe</span></div>
        <p>Дипломна робота · 2025 · Кулінарний AI-застосунок</p>
      </footer>
    </div>
  )
}

const labelStyle = {
  display: 'block', fontSize: 13, fontWeight: 600,
  color: 'var(--text-muted)', textTransform: 'uppercase',
  letterSpacing: '.06em', marginBottom: 6
}

const inputStyle = {
  width: '100%', padding: '12px 16px', borderRadius: 12,
  border: '1.5px solid var(--cream-dark)',
  background: 'var(--white)', color: 'var(--text)',
  fontFamily: "'DM Sans', sans-serif", fontSize: 14, outline: 'none'
}