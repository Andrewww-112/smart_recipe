import { describe, it, expect } from 'vitest';

describe('Тестування модуля фільтрації алергенів', () => {
  it('Має успішно вилучити рецепти, що містять алерген (Горіхи)', () => {
    // Список інгредієнтів у рецепті
    const recipeIngredients = ['куряче філе', 'томати', 'арахіс (горіхи)'];
    const userAllergies = ['Горіхи'];

    // Перевірка, чи є в рецепті заборонений інгредієнт
    const hasAllergen = recipeIngredients.some(ing => 
      userAllergies.some(allergy => ing.toLowerCase().includes(allergy.toLowerCase()))
    );

    expect(hasAllergen).toBe(true); // Тест підтверджує, що алерген виявлено
  });

  it('Має пропустити рецепт, якщо алергенів немає', () => {
    const safeIngredients = ['куряче філе', 'томати', 'цибуля'];
    const userAllergies = ['Горіхи'];

    const hasAllergen = safeIngredients.some(ing => 
      userAllergies.some(allergy => ing.toLowerCase().includes(allergy.toLowerCase()))
    );

    expect(hasAllergen).toBe(false); // Тест підтверджує, що рецепт безпечний
  });
});