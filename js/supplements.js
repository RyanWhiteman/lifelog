// What the owner takes when he ticks a habit marked `supplements: true` (the "Vitamins" habit).
// Ticking that habit adds these nutrients to the day's nutrition totals and stats, exactly as if
// they were a food. Claude fills this in from the owner's list (label values per daily dose).
//
// Stacks change over time, so each stack has a `from` date (YYYY-MM-DD, inclusive). A day uses the
// latest stack whose `from` is on or before it; `from: null` covers every day before the first dated
// stack. Never edit an old stack when the owner changes what he takes: add a new one with today's date,
// so past days keep what he actually took.
//
// Item format: { name, dose: 'e.g. 1 tablet', n: { <nutrient key>: amount per dose }, extra?: {...} }
// `extra` keeps label amounts the app doesn't track as nutrients (EPA, biotin, chromium…), for analysis.
// Nutrient keys and units are the ones in NUTRIENTS (js/domain.js), e.g. vitaminD (mcg), vitaminC (mg),
// magnesium (mg), zinc (mg), vitaminB12 (mcg), folate (mcg DFE), calcium (mg), iron (mg).
export const SUPPLEMENT_STACKS = [
  {
    from: null, // read from the owner's label photos, 2026-12-20
    items: [
      { name: 'Nature Made Vitamin D3 5000 IU', dose: '1 softgel', n: { vitaminD: 125 } },
      { name: "Wiley's Finest Wild Alaskan Fish Oil", dose: '2 softgels (label serving)', n: { calories: 10, fat: 1, cholesterol: 0 }, extra: { fishOilMg: 900, epaMg: 360, dhaMg: 270 } },
      { name: 'Nature Bell Magnesium Glycinate', dose: '1 capsule', n: { magnesium: 90, vitaminC: 20 }, extra: { magnesiumGlycinateMg: 500 } },
      {
        name: "Ancient Nutrition Men's Once Daily", dose: '1 capsule',
        n: { vitaminA: 2925, vitaminC: 27.5, vitaminD: 100, vitaminE: 24, vitaminK: 45, thiamin: 2.1, riboflavin: 5.1, niacin: 6, vitaminB6: 15.7, folate: 900, vitaminB12: 10, calcium: 26, iron: 3, magnesium: 13, zinc: 10, selenium: 100 },
        extra: { biotinMcg: 150, pantothenicAcidMg: 7, manganeseMg: 1, chromiumMcg: 200, mensBlendMg: 127 },
      },
    ],
  },
  {
    from: '2026-12-20', // stopped Nature Made D3 5000 IU
    items: [
      { name: "Wiley's Finest Wild Alaskan Fish Oil", dose: '2 softgels (label serving)', n: { calories: 10, fat: 1, cholesterol: 0 }, extra: { fishOilMg: 900, epaMg: 360, dhaMg: 270 } },
      { name: 'Nature Bell Magnesium Glycinate', dose: '1 capsule', n: { magnesium: 90, vitaminC: 20 }, extra: { magnesiumGlycinateMg: 500 } },
      {
        name: "Ancient Nutrition Men's Once Daily", dose: '1 capsule',
        n: { vitaminA: 2925, vitaminC: 27.5, vitaminD: 100, vitaminE: 24, vitaminK: 45, thiamin: 2.1, riboflavin: 5.1, niacin: 6, vitaminB6: 15.7, folate: 900, vitaminB12: 10, calcium: 26, iron: 3, magnesium: 13, zinc: 10, selenium: 100 },
        extra: { biotinMcg: 150, pantothenicAcidMg: 7, manganeseMg: 1, chromiumMcg: 200, mensBlendMg: 127 },
      },
    ],
  },
];

export function supplementStack(date) {
  let pick = null;
  for (const s of SUPPLEMENT_STACKS) if (!s.from || s.from <= date) if (!pick || (s.from || '') >= (pick.from || '')) pick = s;
  return pick ? pick.items : [];
}
