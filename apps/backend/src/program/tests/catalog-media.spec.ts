import { CATALOG_MEDIA } from '../catalog-media';
import { CATALOG_SEED } from '../catalog-seed';

describe('CATALOG_MEDIA', () => {
  const slugs = CATALOG_SEED.map((s) => s.slug);

  it('covers exactly the seed slugs', () => {
    expect(Object.keys(CATALOG_MEDIA).sort()).toEqual([...slugs].sort());
  });

  it.each(Object.entries(CATALOG_MEDIA))('%s follows the rules', (_, m) => {
    if (m.source !== null) expect(m.source).toMatch(/^[A-Za-z0-9_\-()']+$/);
    expect(m.howTo.length).toBeGreaterThanOrEqual(2);
    expect(m.howTo.length).toBeLessThanOrEqual(4);
    for (const step of m.howTo) {
      expect(step.length).toBeLessThanOrEqual(90);
      expect(step).toMatch(/^[А-ЯЁ]/);
      expect(step.trim()).toBe(step);
    }
  });

  it('has a photo for most of the catalog', () => {
    const withPhoto = Object.values(CATALOG_MEDIA).filter((m) => m.source);
    expect(withPhoto.length).toBeGreaterThanOrEqual(60);
  });
});
