import { useEffect } from 'react'

export default function RecipeModal({ recipe, onClose }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handler)
      document.body.style.overflow = ''
    }
  }, [onClose])

  if (!recipe) return null

  const macros = [
    { label: 'Калорії',   val: recipe.calories, unit: 'ккал' },
    { label: 'Білки',     val: recipe.protein,  unit: 'г'    },
    { label: 'Жири',      val: recipe.fat,       unit: 'г'   },
    { label: 'Вуглеводи', val: recipe.carbs,     unit: 'г'   },
  ]

  return (
    <div
      className="modal-overlay open"
      onClick={(e) => e.target.classList.contains('modal-overlay') && onClose()}
    >
      <div className="modal">
        <div className="modal-img" style={{ background: recipe.bg }}>
          {recipe.emoji}
        </div>
        <div className="modal-body">
          <h2 className="modal-title">{recipe.name}</h2>
          <p className="modal-desc">{recipe.desc}</p>

          <div className="modal-macros">
            {macros.map((m) => (
              <div className="macro" key={m.label}>
                <div className="macro-val">{m.val}</div>
                <div className="macro-lbl">{m.label} {m.unit}</div>
              </div>
            ))}
          </div>

          <div className="modal-ings">
            <h4>Інгредієнти</h4>
            <ul className="ing-list">
              {recipe.ingredients.map((ing) => (
                <li className="ing-item" key={ing.name}>
                  <span>{ing.name}</span>
                  <span className="ing-amount">{ing.amount}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <button className="modal-close" onClick={onClose}>Закрити ✕</button>
      </div>
    </div>
  )
}