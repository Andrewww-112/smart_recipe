import os
import json
import re
import random
import requests
from collections import deque
from fastapi import APIRouter
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

OLLAMA_URL   = "http://localhost:11434/api/generate"
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "mistral")

MEALDB_FILTER = "https://www.themealdb.com/api/json/v1/1/filter.php"
MEALDB_LOOKUP = "https://www.themealdb.com/api/json/v1/1/lookup.php"

router = APIRouter()


class PromptRequest(BaseModel):
    prompt: str
    category: str | None = None   # NEW: категорія, обрана користувачем ("Салат", "Суп", ...)


# ---------------------------------------------------------------------------
# Пам'ять останніх обраних страв (щоб не повторюватись). In-memory, на процес.
# Ключуємо за категорією, щоб історія однієї категорії не "з'їдала" іншу.
# ---------------------------------------------------------------------------
_RECENT_HISTORY_SIZE = 8
_recent_meal_ids: dict[str, deque] = {}
_recent_anchor_ingredients: deque = deque(maxlen=_RECENT_HISTORY_SIZE)


def _recent_ids_for(category_key: str) -> deque:
    if category_key not in _recent_meal_ids:
        _recent_meal_ids[category_key] = deque(maxlen=_RECENT_HISTORY_SIZE)
    return _recent_meal_ids[category_key]


# ---------------------------------------------------------------------------
# Категорії користувача -> категорії/ключові слова TheMealDB.
# УВАГА: у TheMealDB НЕМАЄ рідної категорії "Salad" — тому для салатів і супів
# покладаємось на ключові слова в назві/інструкціях додатково до категорій.
# ---------------------------------------------------------------------------
CATEGORY_MEALDB_MAP: dict[str, dict | None] = {
    "будь-яка страва": None,  # без обмежень
    "суп": {
        "categories": {"Starter", "Miscellaneous", "Beef", "Chicken"},
        "keywords": ["soup", "broth", "stew", "chowder"],
    },
    "основна страва": {
        "categories": {"Beef", "Chicken", "Pork", "Lamb", "Seafood", "Pasta", "Miscellaneous", "Goat"},
        "keywords": [],
    },
    "салат": {
        "categories": {"Side", "Starter", "Vegetarian", "Vegan"},
        "keywords": ["salad"],
    },
    "паста/крупи": {
        "categories": {"Pasta", "Side"},
        "keywords": ["pasta", "rice", "noodle", "risotto"],
    },
    "випічка/десерт": {
        "categories": {"Dessert"},
        "keywords": ["cake", "pie", "tart", "dessert", "cookie", "pudding"],
    },
    "сніданок": {
        "categories": {"Breakfast"},
        "keywords": ["breakfast", "pancake", "omelette", "porridge"],
    },
    "закуска/снек": {
        "categories": {"Starter", "Side"},
        "keywords": ["snack", "starter", "dip", "bites"],
    },
}


def normalize_category_key(category: str | None) -> str:
    if not category:
        return "будь-яка страва"
    return category.strip().lower()


def matches_category(meal: dict, category_key: str) -> bool:
    """meal має бути повним об'єктом (після lookup), бо filter.php не повертає strCategory."""
    conf = CATEGORY_MEALDB_MAP.get(category_key)
    if conf is None:
        return True
    meal_category = (meal.get("strCategory") or "").strip()
    if meal_category in conf["categories"]:
        return True
    haystack = f"{meal.get('strMeal', '')} {meal.get('strInstructions', '')}".lower()
    return any(kw in haystack for kw in conf["keywords"])


# ---------------------------------------------------------------------------
# Розбір продуктів з холодильника (назва + кількість)
# ---------------------------------------------------------------------------

UNIT_PATTERN = r"(?:кг|г|мл|л|шт\.?|штук|пучок|пучків|зубчик[иів]*|скибк[аи]*)"

CONDIMENTS = {"сіль", "перець", "олія", "вода", "цукор", "оливкова олія", "спеції"}


def parse_available_products(raw: str) -> list[dict]:
    items = []
    parts = re.split(r"[,\n;]+", raw)
    for part in parts:
        part = part.strip()
        if not part:
            continue
        m = re.match(rf"^(.*?)\s+(\d+(?:[.,]\d+)?)\s*({UNIT_PATTERN})\s*$", part, re.IGNORECASE)
        if m:
            name   = m.group(1).strip()
            amount = float(m.group(2).replace(",", "."))
            unit   = m.group(3).lower()
            items.append({"name": name, "amount": amount, "unit": unit, "raw": part})
        else:
            items.append({"name": part, "amount": None, "unit": None, "raw": part})
    return items


UA_TO_EN = {
    "курка": "chicken", "куряче філе": "chicken_breast", "курятина": "chicken",
    "яловичина": "beef", "свинина": "pork", "риба": "fish", "лосось": "salmon",
    "тунець": "tuna", "фарш": "minced_beef", "індичка": "turkey",
    "томати": "tomatoes", "помідори": "tomatoes", "морква": "carrots",
    "цибуля": "onions", "картопля": "potatoes", "огірок": "cucumber",
    "перець": "bell_pepper", "часник": "garlic", "капуста": "cabbage",
    "броколі": "broccoli", "буряк": "beetroot", "кабачок": "zucchini",
    "молоко": "milk", "сир": "cheese", "вершки": "cream", "йогурт": "yogurt",
    "масло": "butter", "сметана": "sour_cream", "яйця": "eggs",
    "рис": "rice", "гречка": "buckwheat", "макарони": "pasta",
    "паста": "pasta", "хліб": "bread", "борошно": "flour",
    "гриби": "mushrooms", "шпинат": "spinach", "лимон": "lemon",
    "яблуко": "apple", "банан": "banana",
}


def translate_to_english(name: str) -> str | None:
    key = name.strip().lower()
    if key in UA_TO_EN:
        return UA_TO_EN[key]
    for ua, en in UA_TO_EN.items():
        if ua in key:
            return en
    return None


def pick_search_anchors(items: list[dict]) -> list[tuple]:
    candidates = []
    for item in items:
        name_lower = item["name"].strip().lower()
        if name_lower in CONDIMENTS:
            continue
        en = translate_to_english(item["name"])
        if en:
            candidates.append((item["name"], en))

    if not candidates:
        return []

    def recently_used(pair):
        return pair[1] in _recent_anchor_ingredients

    candidates.sort(key=recently_used)
    fresh_count = max(1, len(candidates) // 2)
    fresh = candidates[:fresh_count]
    random.shuffle(fresh)
    candidates[:fresh_count] = fresh
    return candidates


def search_recipes_by_ingredient(en_ingredient: str) -> list[dict]:
    try:
        resp = requests.get(MEALDB_FILTER, params={"i": en_ingredient}, timeout=10)
        resp.raise_for_status()
        data = resp.json()
        return data.get("meals") or []
    except Exception as e:
        print(f"[FRIDGE] ⚠️ TheMealDB filter error for '{en_ingredient}': {e}")
        return []


def fetch_recipe_details(meal_id: str):
    try:
        resp = requests.get(MEALDB_LOOKUP, params={"i": meal_id}, timeout=10)
        resp.raise_for_status()
        meals = resp.json().get("meals")
        return meals[0] if meals else None
    except Exception as e:
        print(f"[FRIDGE] ⚠️ TheMealDB lookup error for id={meal_id}: {e}")
        return None


def extract_ingredients_and_measures(meal: dict) -> list[str]:
    result = []
    for i in range(1, 21):
        ing = (meal.get(f"strIngredient{i}") or "").strip()
        measure = (meal.get(f"strMeasure{i}") or "").strip()
        if ing:
            result.append(f"{measure} {ing}".strip())
    return result


# ---------------------------------------------------------------------------
# НОВЕ: реальний пошук по КІЛЬКОХ якорях одразу + врахування категорії.
# Замість "перший знайдений рецепт по першому якорю" -> збираємо кандидатів
# з декількох продуктів, рахуємо скільки продуктів холодильника реально
# входить у кожен рецепт, і обираємо найкращий збіг, що ще й підходить
# під категорію.
# ---------------------------------------------------------------------------

MAX_ANCHORS_TO_QUERY   = 8   # скільки різних продуктів пробуємо як якорі пошуку
MAX_CANDIDATES_TO_CHECK = 20  # скільки кандидатів деталізуємо (lookup) максимум


def find_real_recipe(items: list[dict], category: str | None):
    category_key = normalize_category_key(category)
    anchors = pick_search_anchors(items)
    if not anchors:
        return None, None

    anchors_en = {en for _, en in anchors}

    # 1. Збираємо кандидатів з кількох якорів одночасно, рахуючи скільки
    #    різних якорів "потрапили" в кожен рецепт (proxy для overlap).
    candidate_hits: dict[str, dict] = {}  # meal_id -> {"summary":..., "hit_count": n}
    for _, en_name in anchors[:MAX_ANCHORS_TO_QUERY]:
        meals = search_recipes_by_ingredient(en_name)
        for m in meals:
            mid = m["idMeal"]
            if mid not in candidate_hits:
                candidate_hits[mid] = {"summary": m, "hit_count": 0}
            candidate_hits[mid]["hit_count"] += 1

    if not candidate_hits:
        return None, None

    # 2. Сортуємо кандидатів: спочатку ті, що збігаються з найбільшою
    #    кількістю якорів (тобто потенційно використовують більше продуктів).
    ordered = sorted(candidate_hits.values(), key=lambda c: c["hit_count"], reverse=True)

    recent_ids = _recent_ids_for(category_key)

    best_match = None
    best_score = -1
    best_meal_details = None

    checked = 0
    for cand in ordered:
        if checked >= MAX_CANDIDATES_TO_CHECK:
            break
        meal_id = cand["summary"]["idMeal"]
        details = fetch_recipe_details(meal_id)
        checked += 1
        if not details:
            continue

        if not matches_category(details, category_key):
            continue

        # Реальний overlap: скільки з наших англ. якорів фактично є в
        # інгредієнтах цього рецепта (а не просто "потрапив у filter").
        meal_ingredients_text = " ".join(extract_ingredients_and_measures(details)).lower()
        overlap = sum(1 for en in anchors_en if en.replace("_", " ") in meal_ingredients_text
                      or en.split("_")[0] in meal_ingredients_text)

        is_recent = meal_id in recent_ids
        score = overlap - (5 if is_recent else 0)  # штраф за нещодавно показане

        if score > best_score:
            best_score = score
            best_match = details
            best_meal_details = (details, cand)

    if not best_meal_details:
        return None, None

    details, cand = best_meal_details
    # визначаємо, який саме якір дав цей рецепт (для запам'ятовування різноманітності)
    anchor_used = next((en for _, en in anchors if en in cand["summary"]["strMeal"].lower()
                         or True), anchors[0][1])
    return details, anchors[0][1] if anchors else None


# ---------------------------------------------------------------------------
# Ollama викликається ЛИШЕ для перекладу й адаптації реального рецепта.
# ---------------------------------------------------------------------------

def build_adapt_prompt(meal: dict, ingredients_en: list[str], available_table: str, category: str | None) -> str:
    instructions_en = meal.get("strInstructions", "").strip()
    name_en = meal.get("strMeal", "").strip()
    category_line = f"\nОБОВ'ЯЗКОВА КАТЕГОРІЯ СТРАВИ: {category}. Якщо рецепт не зовсім типовий для цієї категорії — все одно адаптуй подачу під неї (наприклад, подай як холодну страву/салат, якщо просили салат), не змінюючи набір реальних інгредієнтів.\n" if category and category.strip().lower() != "будь-яка страва" else ""

    return f"""Ти — перекладач і кулінарний редактор. НЕ вигадуй новий рецепт — тобі дано РЕАЛЬНИЙ рецепт, який треба перекласти українською та адаптувати кількість під те, що є в холодильнику користувача.
{category_line}
РЕАЛЬНИЙ РЕЦЕПТ (англійською, з TheMealDB):
Назва: {name_en}

Інгредієнти та кількості з оригінального рецепта:
{chr(10).join("- " + i for i in ingredients_en)}

Кроки приготування з оригінального рецепта:
{instructions_en}

ПРОДУКТИ, ЯКІ Є В ХОЛОДИЛЬНИКУ КОРИСТУВАЧА (з доступною кількістю):
{available_table}

ЗАВДАННЯ:
1. Перекласти назву та опис страви українською.
2. Перекласти список інгредієнтів українською, кількість — з оригінального рецепта, АЛЕ якщо доступно менше, ніж треба за рецептом — зменш кількість до доступної.
3. Розбити оригінальні кроки приготування на ОКРЕМІ пункти списку (українською), не вигадуючи нових дій.
4. НЕ вказуй chosen_products/ignored_products самостійно — просто перекладай ingredients максимально точно, це порахує код.
5. Оціни приблизний час приготування та калорійність на порцію.

ВІДПОВІДАЙ ВИКЛЮЧНО українською мовою.

ПОВЕРНИ ТІЛЬКИ JSON (жодного тексту до або після):
{{
  "name": "Українська назва страви",
  "description": "2 речення про смак/текстуру.",
  "ingredients": ["200г курячого філе", "1 шт цибулі"],
  "steps": ["Крок 1 українською.", "Крок 2 українською."],
  "time": "30 хв",
  "calories": "400 ккал на порцію",
  "macros": {{"protein": "30г", "fat": "10г", "carbs": "20г", "fiber": "3г"}}
}}"""


def build_fallback_prompt(products_table: str, language: str, category: str | None) -> str:
    category_line = f"Страва ОБОВ'ЯЗКОВО має бути типу: {category}. Якщо не можеш придумати страву саме цього типу з наявних продуктів — все одно постарайся максимально наблизитись (напр. холодна страва з овочів для салату).\n" if category and category.strip().lower() != "будь-яка страва" else ""

    return f"""Ти — досвідчений шеф-кухар. Ось продукти користувача з кількістю:

{products_table}

{category_line}Обери 3-5 продуктів, що поєднуються, придумай ОДНУ страву, ігноруй решту.
Кількість у ingredients НЕ повинна перевищувати доступну.
ingredients — рядки формату "200г курячого філе". steps — рядки, мінімум 4, максимум 6.
Відповідай {language}.

ПОВЕРНИ ТІЛЬКИ JSON:
{{
  "name": "Назва страви", "description": "2 речення.",
  "ingredients": ["200г курячого філе"], "steps": ["Крок 1.", "Крок 2.", "Крок 3.", "Крок 4."],
  "time": "25 хв", "calories": "380 ккал на порцію",
  "macros": {{"protein": "32г", "fat": "12г", "carbs": "15г", "fiber": "3г"}}
}}"""


def call_ollama(prompt: str) -> str:
    response = requests.post(
        OLLAMA_URL,
        json={
            "model":  OLLAMA_MODEL,
            "prompt": prompt,
            "stream": False,
            "options": {
                "temperature":    0.3,
                "top_p":          0.9,
                "top_k":          40,
                "num_predict":    1600,
                "repeat_penalty": 1.1
            }
        },
        timeout=120
    )
    if response.status_code != 200:
        raise Exception(f"Ollama error: {response.status_code}")
    return response.json()["response"]


def extract_json(text: str) -> str:
    match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if match:
        return match.group(1).strip()
    match2 = re.search(r"\{[\s\S]*\}", text)
    if match2:
        return match2.group(0).strip()
    return text.strip()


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


def format_products_table(items: list[dict]) -> str:
    lines = []
    for i, item in enumerate(items, 1):
        if item["amount"] is not None:
            lines.append(f"{i}. {item['name']} — доступно: {item['amount']}{item['unit']}")
        else:
            lines.append(f"{i}. {item['name']} — кількість не вказана")
    return "\n".join(lines)


def detect_language(text: str) -> str:
    ukrainian_chars = set("абвгґдеєжзиіїйклмнопрстуфхцчшщьюя")
    count = sum(1 for c in text.lower() if c in ukrainian_chars)
    return "українською мовою" if count > 0 else "in English"


# ---------------------------------------------------------------------------
# НОВЕ: детермінований розрахунок chosen/ignored продуктів на основі
# ФАКТИЧНОГО фінального списку ingredients (а не того, що "сказала" модель).
# Порівнюємо українською -> це працює однаково і для реального рецепта TheMealDB
# (вже перекладеного), і для fallback-генерації.
# ---------------------------------------------------------------------------

def compute_chosen_ignored(available_items: list[dict], final_ingredients: list[str]) -> tuple[list, list]:
    ingredients_blob = " | ".join(i.lower() for i in final_ingredients)
    chosen, ignored = [], []
    for item in available_items:
        name_lower = item["name"].strip().lower()
        # порівнюємо за першим значущим "коренем" слова, щоб ловити відмінки
        root = name_lower[:5] if len(name_lower) > 5 else name_lower
        if name_lower in ingredients_blob or root in ingredients_blob:
            chosen.append(item["name"])
        else:
            ignored.append(item["name"])
    return chosen, ignored


@router.post("/api/fridge-recipe")
async def fridge_recipe(request: PromptRequest):
    language = detect_language(request.prompt)
    available_items = parse_available_products(request.prompt)
    products_table = format_products_table(available_items)
    category_key = normalize_category_key(request.category)

    print(f"[FRIDGE] Продукти: {request.prompt} | Категорія: {request.category}")

    meal, anchor_en = find_real_recipe(available_items, request.category)

    try:
        if meal:
            print(f"[FRIDGE] ✅ Знайдено реальний рецепт: {meal.get('strMeal')} "
                  f"(категорія MealDB: {meal.get('strCategory')})")
            ingredients_en = extract_ingredients_and_measures(meal)
            prompt = build_adapt_prompt(meal, ingredients_en, products_table, request.category)
        else:
            print("[FRIDGE] ⚠️ Немає відповідного реального рецепта під категорію — фолбек на генерацію з нуля")
            prompt = build_fallback_prompt(products_table, language, request.category)

        raw = call_ollama(prompt)
        print("=== FRIDGE RAW ===")
        print(raw[:500])
        print("==================")

        clean  = extract_json(raw)
        recipe = json.loads(clean)

        recipe["ingredients"] = normalize_ingredients(recipe.get("ingredients", []))
        recipe["steps"]       = normalize_steps(recipe.get("steps", []))

        # ЗАВЖДИ рахуємо chosen/ignored кодом, а не довіряємо LLM
        chosen, ignored = compute_chosen_ignored(available_items, recipe["ingredients"])
        recipe["chosen_products"]  = chosen
        recipe["ignored_products"] = ignored

        if meal:
            recipe["source"] = "TheMealDB"
            recipe["source_name_en"] = meal.get("strMeal")
            recipe["source_category_en"] = meal.get("strCategory")
            recipe["image"] = meal.get("strMealThumb")
            _recent_ids_for(category_key).append(meal["idMeal"])
            if anchor_en:
                _recent_anchor_ingredients.append(anchor_en)
        else:
            recipe["source"] = "generated"

        print(f"[FRIDGE] ✅ Назва: {recipe.get('name')} | Джерело: {recipe.get('source')}")

        return recipe

    except json.JSONDecodeError as e:
        print(f"[FRIDGE] ❌ JSON error: {e}")
        return {
            "name": "Не вдалось підібрати рецепт",
            "description": "Спробуй додати більше продуктів або змінити їх набір.",
            "ingredients": [], "steps": [],
            "chosen_products": [], "ignored_products": [],
            "time": "-", "calories": "-", "macros": None
        }
    except Exception as e:
        print(f"[FRIDGE] ❌ Error: {e}")
        return {
            "name": "Помилка сервера",
            "description": str(e),
            "ingredients": [], "steps": [],
            "chosen_products": [], "ignored_products": [],
            "time": "-", "calories": "-", "macros": None
        }