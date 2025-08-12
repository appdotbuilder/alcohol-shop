import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { categoriesTable } from '../db/schema';
import { type CreateCategoryInput } from '../schema';
import { createCategory, getCategories, getCategoryById } from '../handlers/categories';
import { eq } from 'drizzle-orm';

// Test input data
const testCategoryInput: CreateCategoryInput = {
  name: 'Wine',
  description: 'Premium wines from around the world'
};

const testCategoryInputMinimal: CreateCategoryInput = {
  name: 'Beer',
  description: null
};

describe('createCategory', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a category with all fields', async () => {
    const result = await createCategory(testCategoryInput);

    // Basic field validation
    expect(result.name).toEqual('Wine');
    expect(result.description).toEqual('Premium wines from around the world');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should create a category with null description', async () => {
    const result = await createCategory(testCategoryInputMinimal);

    expect(result.name).toEqual('Beer');
    expect(result.description).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save category to database', async () => {
    const result = await createCategory(testCategoryInput);

    // Verify it was saved to database
    const categories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, result.id))
      .execute();

    expect(categories).toHaveLength(1);
    expect(categories[0].name).toEqual('Wine');
    expect(categories[0].description).toEqual('Premium wines from around the world');
    expect(categories[0].created_at).toBeInstanceOf(Date);
  });

  it('should enforce unique name constraint', async () => {
    // Create first category
    await createCategory(testCategoryInput);

    // Try to create another with same name
    await expect(createCategory(testCategoryInput))
      .rejects.toThrow(/duplicate key value violates unique constraint/i);
  });
});

describe('getCategories', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no categories exist', async () => {
    const result = await getCategories();
    expect(result).toEqual([]);
  });

  it('should return all categories', async () => {
    // Create test categories
    const category1 = await createCategory({
      name: 'Wine',
      description: 'Premium wines'
    });
    const category2 = await createCategory({
      name: 'Beer',
      description: 'Craft beers'
    });
    const category3 = await createCategory({
      name: 'Spirits',
      description: null
    });

    const result = await getCategories();

    expect(result).toHaveLength(3);
    
    // Check that all created categories are returned
    const names = result.map(cat => cat.name).sort();
    expect(names).toEqual(['Beer', 'Spirits', 'Wine']);

    // Verify structure of returned data
    result.forEach(category => {
      expect(category.id).toBeDefined();
      expect(category.name).toBeDefined();
      expect(category.created_at).toBeInstanceOf(Date);
      // description can be null or string
      expect(category.description === null || typeof category.description === 'string').toBe(true);
    });
  });

  it('should maintain insertion order', async () => {
    // Create categories in specific order
    await createCategory({ name: 'Wine', description: null });
    await createCategory({ name: 'Beer', description: null });
    await createCategory({ name: 'Spirits', description: null });

    const result = await getCategories();

    // Should return in creation order (by ID)
    expect(result[0].name).toEqual('Wine');
    expect(result[1].name).toEqual('Beer');
    expect(result[2].name).toEqual('Spirits');
  });
});

describe('getCategoryById', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return null for non-existent category', async () => {
    const result = await getCategoryById(999);
    expect(result).toBeNull();
  });

  it('should return category by ID', async () => {
    // Create test category
    const created = await createCategory(testCategoryInput);

    const result = await getCategoryById(created.id);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(created.id);
    expect(result!.name).toEqual('Wine');
    expect(result!.description).toEqual('Premium wines from around the world');
    expect(result!.created_at).toBeInstanceOf(Date);
  });

  it('should return correct category when multiple exist', async () => {
    // Create multiple categories
    const wine = await createCategory({ name: 'Wine', description: 'Wine category' });
    const beer = await createCategory({ name: 'Beer', description: 'Beer category' });
    const spirits = await createCategory({ name: 'Spirits', description: null });

    // Fetch specific category
    const result = await getCategoryById(beer.id);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(beer.id);
    expect(result!.name).toEqual('Beer');
    expect(result!.description).toEqual('Beer category');
  });

  it('should handle edge case with ID 0', async () => {
    const result = await getCategoryById(0);
    expect(result).toBeNull();
  });

  it('should handle negative ID', async () => {
    const result = await getCategoryById(-1);
    expect(result).toBeNull();
  });
});