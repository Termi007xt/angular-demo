import { provideRouter } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Product } from '../model/product';
import { ProductCard } from './product-card';

/**
 * ============================================================================
 * Testing a presentational component — deliberately LIGHT
 * ============================================================================
 *
 * The repo's testing policy, from the migration guide §10:
 *
 *     Test store services hard. Test presentational components lightly.
 *
 * `ProductCard` injects nothing and holds no logic worth defending. These
 * tests exist to pin down its CONTRACT — what it renders, and what it emits —
 * not to enumerate its markup.
 *
 * WHY TESTING LIBRARY RATHER THAN RAW TestBed:
 *
 *   raw TestBed:  fixture.debugElement.query(By.css('.card__price')).nativeElement.textContent
 *                 ← couples the test to your class names. Rename a CSS class,
 *                   break twenty tests, learn to distrust the suite.
 *
 *   Testing Lib:  screen.getByText('$39.99')
 *                 ← couples the test to what the USER sees. Restructure the
 *                   markup freely; the test only fails if the output changed.
 *
 * If you used React Testing Library, this is the same library family and the
 * same philosophy — `render`, `screen`, `getByRole`, `userEvent`. The API is
 * near-identical; only the `render` call differs.
 */

const product: Product = {
  id: 'p-001',
  name: 'Aeropress Go',
  slug: 'aeropress-go',
  description: 'A travel-sized immersion brewer.',
  price: { amountCents: 3999, currency: 'USD' },
  imageUrl: '/images/p-001.svg',
  category: 'brewers',
  rating: { average: 4.7, count: 218 },
  inStock: true,
  relatedIds: [],
  createdAt: new Date('2026-01-15T10:30:00.000Z'),
};

async function renderCard(overrides: Partial<Product> = {}, inCart = 0) {
  return render(ProductCard, {
    inputs: { product: { ...product, ...overrides }, inCart },
    // RouterLink needs a router. `provideRouter([])` is the minimum that works.
    providers: [provideRouter([])],
  });
}

describe('ProductCard', () => {
  it('shows the name, category and formatted price', async () => {
    await renderCard();

    expect(screen.getByText('Aeropress Go')).toBeTruthy();
    expect(screen.getByText('brewers')).toBeTruthy();
    // Formatted by the MoneyPipe — cents never reach the screen.
    expect(screen.getByText('$39.99')).toBeTruthy();
  });

  it('shows the rating when there is one', async () => {
    await renderCard();

    expect(screen.getByText(/4\.7 · 218 reviews/)).toBeTruthy();
  });

  it('says so when a product has no reviews', async () => {
    await renderCard({ rating: null });

    expect(screen.getByText('No reviews yet')).toBeTruthy();
  });

  it('emits the product when Add is clicked', async () => {
    const added = vi.fn();

    await render(ProductCard, {
      inputs: { product, inCart: 0 },
      on: { added },
      providers: [provideRouter([])],
    });

    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    // The output emits the whole Product, not an id — so the parent needs no
    // lookup. Worth asserting because it is the component's contract.
    expect(added).toHaveBeenCalledTimes(1);
    expect(added).toHaveBeenCalledWith(product);
  });

  it('reflects how many are already in the cart', async () => {
    await renderCard({}, 2);

    expect(screen.getByRole('button', { name: /In cart · 2/ })).toBeTruthy();
  });

  it('offers no Add button when the product is sold out', async () => {
    await renderCard({ inStock: false });

    expect(screen.getByText('Sold out')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
  });
});
