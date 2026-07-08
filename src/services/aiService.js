export async function generateRecipe(prompt) {

  const response = await fetch(
    "http://localhost:5000/api/generate-recipe",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        prompt
      })
    }
  );

  if (!response.ok) {
    throw new Error("AI error");
  }

  return await response.json();
}