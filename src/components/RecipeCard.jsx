import { useState } from 'react'
import CookingMode from '../page/CookingMode'

export default function RecipeCard({ recipe }) {
  const [cooking, setCooking] = useState(false)

  // підтримка обох форматів: data.js (name/desc) та AI (title/description)
  const name  = recipe.name  || recipe.title       || 'Рецепт'
  const desc  = recipe.desc  || recipe.description || ''
  const emoji = recipe.emoji || '🍽️'
  const bg    = recipe.bg    || '#F2EAD8'

  return (
    <>
      <div className="recipe-card" style={{ background: bg }}>
        {/* тег смаку */}
        {recipe.tagLabel && (
          <span
            className="recipe-tag"
            style={{ background: recipe.tagColor, color: recipe.tagTextColor }}
          >
            {recipe.tagLabel}
          </span>
        )}

        {/* емодзі */}
        <div className="recipe-emoji">{emoji}</div>

        {/* назва */}
        <h3 className="recipe-name">{name}</h3>

        {/* опис */}
        <p className="recipe-desc">{desc}</p>

        {/* мета */}
        <div className="recipe-meta">
          {(recipe.time) && (
            <span className="recipe-meta-item">⏱ {recipe.time} хв</span>
          )}
          {(recipe.calories) && (
            <span className="recipe-meta-item">🔥 {recipe.calories} ккал</span>
          )}
        </div>

        {/* БЖУ */}
        {(recipe.protein || recipe.fat || recipe.carbs) && (
          <div className="recipe-macros">
            <span className="macro macro--p">Б {recipe.protein}г</span>
            <span className="macro macro--f">Ж {recipe.fat}г</span>
            <span className="macro macro--c">В {recipe.carbs}г</span>
          </div>
        )}

        {/* інгредієнти */}
        {recipe.ingredients?.length > 0 && (
          <div className="recipe-ingredients">
            <div className="recipe-ing-title">Інгредієнти:</div>
            <ul className="recipe-ing-list">
              {recipe.ingredients.slice(0, 4).map((ing, i) => (
                <li key={i}>
                  {typeof ing === 'object'
                    ? `${ing.name} — ${ing.amount}`
                    : ing}
                </li>
              ))}
              {recipe.ingredients.length > 4 && (
                <li className="recipe-ing-more">+{recipe.ingredients.length - 4} ще...</li>
              )}
            </ul>
          </div>
        )}

        {/* кнопка покрокового приготування */}
        {recipe.steps?.length > 0 && (
          <button
            className="btn-start-cooking"
            onClick={() => setCooking(true)}
          >
            👨‍🍳 Покрокове приготування
          </button>
        )}
      </div>

      {/* покроковий режим */}
      {cooking && (
        <CookingMode
          recipe={{ ...recipe, name }}
          onClose={() => setCooking(false)}
        />
      )}
    </>
  )
}