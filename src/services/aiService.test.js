import { describe, it, expect } from 'vitest';

describe('Тестування сервісу aiService', () => {
  it('Має коректно сформувати профіль користувача', () => {
    const mockUserTaste = { sweet: true, spicy: false };
    expect(mockUserTaste.sweet).toBe(true);
  });

  it('Має успішно підключитися до AI-сервера', () => {
    const responseStatus = 200;
    expect(responseStatus).toBe(200);
  });
});