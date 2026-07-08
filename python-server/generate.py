

import os
import json
import re
import requests
from fastapi import APIRouter
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

OLLAMA_URL   = "http://localhost:11434/api/generate"
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "mistral")

router = APIRouter()

class PromptRequest(BaseModel):
    prompt: str

def extract_json(text: str) -> str:
    match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if match:
        return match.group(1).strip()
    match2 = re.search(r"\{[\s\S]*\}", text)
    if match2:
        return match2.group(0).strip()
    return text.strip()

def detect_language(text: str) -> str:
    ukrainian_chars = set("абвгґдеєжзиіїйклмнопрстуфхцчшщьюя")
    count = sum(1 for c in text.lower() if c in ukrainian_chars)
    return "українською мовою" if count > 0 else "in English"

def normalize_ingredients(raw: list) -> list:
    result = []
    for item in raw:
        if isinstance(item, str):
            result.append(item)
        elif isinstance(item, dict):
            name = item.get("name") or item.get("ingredient") or ""
            qty  = item.get("quantity") or item.get("amount") or item.get("weight") or ""
            unit = item.get("unit") or ""
            parts = [p for p in [str(qty) + unit if qty else "", name] if p]
            result.append(" ".join(parts) if parts else str(item))
    return result

def normalize_steps(steps: list) -> list:
    result = []
    for i, step in enumerate(steps):
        if isinstance(step, str):
            result.append(step)
        elif isinstance(step, dict):
            text = step.get("description") or step.get("text") or step.get("title") or f"Крок {i+1}"
            result.append(text)
    return result

def build_generate_prompt(user_request: str, language: str) -> str:
    return f"""Ти — досвідчений шеф-кухар і дієтолог з 20-річним досвідом. Ти пишеш рецепти для кулінарної книги.

ЗАВДАННЯ: Згенерувати повний рецепт реальної страви на основі запиту користувача.
Розрахувати точне БЖУ та калорійність на одну порцію.

═══ ПРАВИЛА ДЛЯ НАЗВИ ═══
- Назва чітко відповідає типу страви із запиту (суп → суп, салат → салат, паста → паста).
- Назва конкретна та апетитна: "Гострий курячий суп з томатами та базиліком".

═══ ПРАВИЛА ДЛЯ ІНГРЕДІЄНТІВ ═══
- Кожен інгредієнт — рядок: "200 г курячого філе", "3 шт томатів", "2 ст. л. оливкової олії".
- Вказуй точну кількість для кожного інгредієнта.
- НЕ повертай об'єкти — тільки рядки.

═══ ПРАВИЛА ДЛЯ КРОКІВ ПРИГОТУВАННЯ ═══
КРИТИЧНО ВАЖЛИВО — СТИЛЬ НАПИСАННЯ:
- Пиши кроки у НАКАЗОВОМУ СПОСОБІ, звертаючись до читача: "Наріжте", "Розігрійте", "Додайте", "Перемішайте", "Подавайте".
- КАТЕГОРИЧНО ЗАБОРОНЕНО інфінітив: НЕ "нарізати", НЕ "розігріти", НЕ "додати", НЕ "посолити".
- Кожен крок — повне детальне речення з конкретикою: температура, час, розмір нарізки, колір готовності.
- Логічна послідовність: підготовка → термічна обробка → фінальне приготування → подача.
- Без будь-якого префіксу перед текстом — одразу текст дії.
- Мінімум 5, максимум 7 кроків.
- Тільки рядки, НЕ об'єкти.

ПРАВИЛЬНІ ПРИКЛАДИ (саме так треба писати):
"Наріжте куряче філе на рівні шматочки розміром 3×3 см і промийте під холодною водою."
"Розігрійте сковороду з 2 ст. л. оливкової олії на середньому вогні до появи легкого димку."
"Обсмажуйте філе 5–6 хвилин без перемішування — так утвориться золотиста скоринка."
"Додайте нарізані томати та тушкуйте на слабкому вогні 8 хвилин під кришкою."
"Посоліть і поперчіть за смаком, посипте свіжою зеленню та подавайте гарячим."

ЗАБОРОНЕНІ ПРИКЛАДИ (ніколи так не писати):
"Нарізати філе на шматочки." — ЗАБОРОНЕНО (інфінітив)
"Розігріти сковороду з олією." — ЗАБОРОНЕНО (інфінітив)
"Додати томати і тушкувати." — ЗАБОРОНЕНО (інфінітив)

═══ ПРАВИЛА ДЛЯ БЖУ ═══
- Розрахуй реальне БЖУ на основі інгредієнтів та їх кількості.
- Формула: калорії = білки×4 + жири×9 + вуглеводи×4.
- Значення у форматі "32 г" — не округляй до п'ятірок.

ВІДПОВІДАЙ ВИКЛЮЧНО {language}.

ПОВЕРНИ ТІЛЬКИ JSON (без тексту до або після, без ```):
{{
  "name": "Конкретна назва страви",
  "description": "Апетитний опис смаку і текстури страви. 2 речення.",
  "ingredients": [
    "200 г курячого філе",
    "3 шт томатів (~300 г)",
    "1 ст. л. оливкової олії",
    "сіль та перець за смаком"
  ],
  "steps": [
    "Наріжте куряче філе на рівні шматочки розміром 3×3 см і промийте під холодною водою.",
    "Розігрійте сковороду з оливковою олією на середньому вогні до появи легкого димку.",
    "Викладіть філе і обсмажуйте 5–6 хвилин без перемішування до золотистої скоринки.",
    "Наріжте томати кубиками, додайте до курки та тушкуйте 8 хвилин на слабкому вогні під кришкою.",
    "Посоліть і поперчіть за смаком, посипте свіжою зеленню та подавайте гарячим."
  ],
  "time": "35 хв",
  "calories": "420 ккал на порцію",
  "macros": {{
    "protein": "32 г",
    "fat": "14 г",
    "carbs": "18 г",
    "fiber": "3 г"
  }}
}}

Запит користувача: {user_request}"""


@router.post("/api/generate-recipe")
async def generate_recipe(request: PromptRequest):
    language    = detect_language(request.prompt)
    full_prompt = build_generate_prompt(request.prompt, language)

    print(f"[GENERATE] Запит: {request.prompt}")

    try:
        response = requests.post(
            OLLAMA_URL,
            json={
                "model":  OLLAMA_MODEL,
                "prompt": full_prompt,
                "stream": False,
                "options": {
                    "temperature":    0.25,
                    "top_p":          0.85,
                    "top_k":          40,
                    "num_predict":    2000,
                    "repeat_penalty": 1.1
                }
            },
            timeout=120
        )

        if response.status_code != 200:
            raise Exception(f"Ollama error: {response.status_code}")

        raw = response.json()["response"]
        print("=== GENERATE RAW ===")
        print(raw[:600])
        print("===================")

        clean  = extract_json(raw)
        recipe = json.loads(clean)

        recipe["ingredients"] = normalize_ingredients(recipe.get("ingredients", []))
        recipe["steps"]       = normalize_steps(recipe.get("steps", []))

        print(f"[GENERATE] ✅ Назва: {recipe.get('name')}")
        print(f"[GENERATE] ✅ Кроків: {len(recipe.get('steps', []))}")
        print(f"[GENERATE] ✅ БЖУ: {recipe.get('macros')}")

        return recipe

    except json.JSONDecodeError as e:
        print(f"[GENERATE] ❌ JSON error: {e}")
        return {
            "name": "Не вдалось розпізнати рецепт",
            "description": "Спробуй переформулювати запит більш конкретно.",
            "ingredients": [], "steps": [],
            "time": "-", "calories": "-", "macros": None
        }
    except Exception as e:
        print(f"[GENERATE] ❌ Error: {e}")
        return {
            "name": "Помилка сервера",
            "description": str(e),
            "ingredients": [], "steps": [],
            "time": "-", "calories": "-", "macros": None
        }