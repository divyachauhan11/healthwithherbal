import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildShopQuery, getInitialShopFilters, getCategoryViewNames } from '../src/components/pages/shop/shop-utils.js';
import productQueryModule from '../../backend/src/utils/productQuery.js';
const { productQuery } = productQueryModule;
const queryObject = (params) => {
  const values = {};
  for (const key of new Set(params.keys())) {
    const entries = params.getAll(key);
    values[key] = entries.length > 1 ? entries : entries[0];
  }
  return values;
};
const request = (view, initialTerm, overrides = {}) => new URLSearchParams(buildShopQuery({ view, ...getInitialShopFilters(view, initialTerm), ...overrides }));
const matches = (product, filter) => Object.entries(filter).every(([key, value]) => {
  if (key === '$and') return value.every((clause) => matches(product, clause));
  if (key === '$or') return value.some((clause) => matches(product, clause));
  if (value instanceof RegExp) return value.test(product[key] || '');
  if (value?.$in) return value.$in.some((pattern) => pattern.test(product[key] || ''));
  return product[key] === value;
});
const products = [
  { active: true, category: 'Hair And Scalp Care', brand: 'Dabur', title: 'Amla Oil', description: 'Scalp care' },
  { active: true, category: 'Ayurvedic Care', brand: 'Other', title: 'Care tablets', description: 'Includes a reference to Dabur' },
  { active: true, category: 'Hair And Scalp Care', brand: 'Other', title: 'Hair oil', description: '' },
  { active: false, category: 'Hair And Scalp Care', brand: 'Dabur', title: 'Hidden oil', description: '' },
];

test('category menu requests the category rather than general text search', () => {
  const params = request('Hair And Scalp Care');
  assert.equal(params.get('q'), '');
  const filter = productQuery(queryObject(params));
  assert.deepEqual(products.filter((p) => matches(p, filter)), [products[0], products[2]]);
});

test('brand links select the brand and exclude products that only mention it', () => {
  const params = request('Brands', 'Dabur');
  assert.equal(params.get('facet'), 'Dabur');
  assert.equal(params.get('q'), '');
  const filter = productQuery(queryObject(params));
  assert.deepEqual(products.filter((p) => matches(p, filter)), [products[0]]);
});

test('concern links preserve the selected phrase instead of searching individual words', () => {
  const params = request('Shop by Concern', 'Scalp care');
  assert.equal(params.get('facet'), 'Scalp care');
  assert.equal(params.get('q'), '');
  const filter = productQuery(queryObject(params));
  assert.deepEqual(products.filter((p) => matches(p, filter)), [products[0], products[2]]);
});

test('ordinary search still sends q, and clearing a facet removes its filter', () => {
  assert.equal(request('All Products', 'amla').get('q'), 'amla');
  const cleared = request('Brands', 'Dabur', { selectedFacet: '' });
  assert(!productQuery(queryObject(cleared)).$and.some((clause) => clause.brand));
});

test('multiple brands are ORed while categories are combined with AND', () => {
  const params = request('All Products', '', { selectedBrands: ['Dabur', 'Other'], selectedCategories: ['Hair And Scalp Care'] });
  assert.deepEqual(params.getAll('brand'), ['Dabur', 'Other']);
  const filter = productQuery(queryObject(params));
  assert.deepEqual(products.filter((p) => matches(p, filter)), [products[0], products[2]]);
});

test('parent category selections include the parent and its children only', () => {
  const categoryViewNames = getCategoryViewNames('Wellness', [
    { _id: 'parent', name: 'Wellness', isParent: true },
    { _id: 'child', name: 'Hair And Scalp Care', parentId: 'parent' },
    { _id: 'other', name: 'Ayurvedic Care' },
  ]);
  const filter = productQuery(queryObject(request('Wellness', '', { categoryViewNames })));
  assert.deepEqual(products.filter((p) => matches(p, filter)), [products[0], products[2]]);
});
