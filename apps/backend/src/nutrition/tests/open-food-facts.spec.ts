import { fromOpenFoodFacts } from '../services/open-food-facts';

describe('fromOpenFoodFacts', () => {
  it('maps a product: Russian name with brand, macros per 100 g, portion', () => {
    expect(
      fromOpenFoodFacts({
        product_name: 'Coca-Cola Original',
        product_name_ru: 'Кока-Кола',
        brands: 'Coca-Cola, The Coca-Cola Company',
        serving_quantity: '330',
        nutriments: {
          'energy-kcal_100g': 44,
          proteins_100g: 0,
          fat_100g: 0,
          carbohydrates_100g: 10.94,
        },
      }),
    ).toEqual({
      found: true,
      product: {
        name: 'Кока-Кола, Coca-Cola',
        kcal: 44,
        protein: 0,
        fat: 0,
        carbs: 10.9,
        portion: 330,
      },
    });
  });

  it('does not repeat a brand that is already in the name', () => {
    const r = fromOpenFoodFacts({
      product_name: 'Coca Cola',
      brands: 'COCA-COLA SERVICES SA/NV',
      nutriments: { 'energy-kcal_100g': 44 },
    });
    expect(r).toMatchObject({ found: true, product: { name: 'Coca Cola' } });
  });

  it('kJ only → kcal; missing macros → 0', () => {
    const r = fromOpenFoodFacts({
      product_name: 'Творог 5%',
      nutriments: { energy_100g: 506, proteins_100g: 17.2 },
    });
    expect(r).toMatchObject({
      found: true,
      product: { kcal: 120.9, protein: 17.2, fat: 0, carbs: 0, portion: null },
    });
  });

  it('no energy → not usable, but the name helps to fill it by hand', () => {
    expect(
      fromOpenFoodFacts({ product_name: 'Батончик', nutriments: {} }),
    ).toEqual({ found: false, name: 'Батончик' });
    expect(fromOpenFoodFacts(null)).toEqual({ found: false, name: null });
  });
});
