import { useNavigate, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from '../services/supabaseClient'
import '../styles/Navbar.css'

export default function Navbar() {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  const isAuth = location.pathname === '/login' || location.pathname === '/register'
  if (isAuth) return null

  const navLink = (path, label) => (
    <li key={path}>
      <a
        onClick={() => navigate(path)}
        className={location.pathname === path ? 'active' : ''}
      >
        {label}
      </a>
    </li>
  )

  return (
    <nav className="navbar">
      <div className="nav-logo" onClick={() => navigate('/')}>
        Smart<span>Recipe</span>
      </div>

      <ul className="nav-links">
        {navLink('/', 'Головна')}
        {navLink('/ai', '✨ AI Генерація')}
        {user && navLink('/fridge',  '🧊 Холодильник')}
        {user && navLink('/saved',   '🔖 Збережені')}
        {user && navLink('/profile', '👤 Профіль')}
      </ul>

      <div className="nav-actions">
        {user ? (
          <div className="nav-user" onClick={() => navigate('/profile')}>
            <div className="nav-user__avatar">
              {user.email?.[0].toUpperCase()}
            </div>
            <span className="nav-user__name">
              {user.email?.split('@')[0]}
            </span>
          </div>
        ) : (
          <>
            <button className="btn btn-outline" onClick={() => navigate('/login')}>Увійти</button>
            <button className="btn btn-primary" onClick={() => navigate('/register')}>Реєстрація</button>
          </>
        )}
      </div>
    </nav>
  )
}