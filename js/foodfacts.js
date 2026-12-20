// Researched nutrition facts for saved foods (the same idea as js/muscles.js for exercises).
//
// How it works: a food saved from the quick form only has calories and protein, and is marked
// needsReview = TRUE in the sheet's `food` tab. When the owner pastes that list, research each
// food (USDA FoodData Central or the product label) and add an entry here, keyed by the food's
// name in lower case:
//
//   'chicken breast, grilled': { per: 100, n: { carbs: 0, fat: 3.6, fiber: 0, sodium: 74, vitaminB6: 0.6, niacin: 13.7, ... } },
//   'protein shake': { perServing: true, servingGrams: 330, n: { ... } },   // values for ONE serving
//
// `per` is the number of grams the values are for. For a food the owner saved "per serving" with no
// weight (gramsUnknown = TRUE in the sheet), either give values for one serving (perServing: true)
// or add `servingGrams` (the weight of one serving) next to per-gram values so they can be scaled.
// Keys and units are in NUTRIENTS (js/domain.js). Values typed in by the owner always win over
// values here. Nothing else needs changing: every day that food was logged picks the numbers up.
export const FOOD_FACTS = {
  // ---- researched 2026-12-20 (matched against the calories, protein and weight you entered) ----
  // Quaker Lightly Salted rice cake, 1 cake (9 g): 35 kcal, <1 g protein. Brand assumed (most common 9 g / 35 kcal cake).
  'rice cake': {
    per: 9, matchedAs: 'Quaker Rice Cakes, Lightly Salted (1 cake, 9 g)', source: 'Quaker label (HEB, Lowes Foods)',
    n: { carbs: 7, fat: 0, satFat: 0, transFat: 0, cholesterol: 0, fiber: 0, sugar: 0, addedSugar: 0, sodium: 15, potassium: 26 },
  },
  // Good Culture 2% Low Fat Classic cottage cheese, 1/2 cup (110 g): 90 kcal, 14 g protein — exact match.
  'good culture 2% cottage cheese': {
    per: 110, matchedAs: 'Good Culture Simply 2% Lowfat Classic Cottage Cheese (1/2 cup, 110 g)', source: 'goodculture.com label',
    n: { fat: 2, satFat: 1.5, transFat: 0, cholesterol: 10, sodium: 380, carbs: 4, fiber: 0, sugar: 4, addedSugar: 0, vitaminD: 0, calcium: 110, iron: 0, potassium: 130 },
  },
  // Hillshire Farm Ultra Thin Oven Roasted Turkey Breast, 2 oz (56 g): 60 kcal, 10 g protein — exact match.
  'hillshire farm turkey breast': {
    per: 56, matchedAs: 'Hillshire Farm Ultra Thin Oven Roasted Turkey Breast (2 oz, 56 g)', source: 'Hillshire Farm label (fatsecret, eatthismuch copies)',
    n: { fat: 1.5, satFat: 0, transFat: 0, cholesterol: 25, sodium: 490, carbs: 2, fiber: 0, sugar: 1, addedSugar: 1, calcium: 0, vitaminD: 0 },
  },
  // fairlife Core Power Elite 42g shake, 1 bottle (14 fl oz): 230 kcal, 42 g protein — exact match. Vanilla label used.
  'fairlife extreme': {
    perServing: true, matchedAs: 'fairlife Core Power Elite 42g protein shake, vanilla (1 bottle, 414 ml)', source: 'fairlife.com and retailer labels',
    n: { fat: 3.5, satFat: 2, transFat: 0, cholesterol: 15, sodium: 250, carbs: 8, fiber: 0, sugar: 8, addedSugar: 0, vitaminD: 10, calcium: 900, potassium: 520, vitaminA: 240 },
  },
  // Large egg (50 g), USDA "Egg, whole, raw, fresh": 72-74 kcal, 6.3 g protein (you entered 75 / 6). Values per 100 g.
  'whole egg': {
    per: 100, servingGrams: 50, matchedAs: 'Egg, whole, raw, 1 large (50 g)', source: 'USDA FoodData Central (SR Legacy)',
    n: { fat: 9.51, satFat: 3.13, monoFat: 3.66, polyFat: 1.91, cholesterol: 372, carbs: 0.72, sugar: 0.37, fiber: 0, sodium: 142, potassium: 138, calcium: 56, iron: 1.75, magnesium: 12, phosphorus: 198, zinc: 1.29, selenium: 31.7, vitaminA: 160, vitaminD: 0.9, vitaminE: 0.96, vitaminK: 0.3, thiamin: 0.04, riboflavin: 0.46, niacin: 0.08, vitaminB6: 0.17, folate: 47, vitaminB12: 0.89 },
  },
  // White of 1 large egg (33 g), USDA "Egg, white, raw, fresh": 17 kcal, 3.6 g protein — exact match. Values per 100 g.
  'egg white': {
    per: 100, servingGrams: 33, matchedAs: 'Egg white, raw, from 1 large egg (33 g)', source: 'USDA FoodData Central (SR Legacy)',
    n: { fat: 0.17, satFat: 0, cholesterol: 0, carbs: 0.73, sugar: 0.71, fiber: 0, sodium: 166, potassium: 163, calcium: 7, iron: 0.09, magnesium: 11, phosphorus: 15, zinc: 0.03, selenium: 20, vitaminA: 0, vitaminD: 0, riboflavin: 0.42, niacin: 0.09, folate: 4, vitaminB12: 0.09 },
  },
  // Light tuna canned in water, drained, per 100 g, USDA: 116 kcal, 25.5 g protein (you entered 116 / 25.8).
  // Sodium left out: it depends on the brand (about 50 mg without added salt, a few hundred mg with).
  'tuna (canned)': {
    per: 100, matchedAs: 'Tuna, light, canned in water, drained (100 g)', source: 'USDA FoodData Central (SR Legacy)',
    n: { fat: 0.82, satFat: 0.23, monoFat: 0.16, polyFat: 0.34, cholesterol: 30, carbs: 0, fiber: 0, sugar: 0, potassium: 237, calcium: 11, iron: 1.53, magnesium: 27, phosphorus: 163, zinc: 0.77, selenium: 80.4, vitaminA: 17, vitaminE: 0.33, thiamin: 0.03, riboflavin: 0.07, niacin: 13.28, vitaminB6: 0.33, folate: 4, vitaminB12: 2.99 },
  },
};

export function factsFor(name) {
  return FOOD_FACTS[String(name || '').trim().toLowerCase()] || null;
}
