import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, suppliersTable, categoriesTable, productsTable } from '../db/schema';
import { type CreateProductInput, type UpdateProductInput, type GetProductsInput } from '../schema';
import { 
  createProduct, 
  getProducts, 
  getProductById, 
  updateProduct, 
  getProductsBySupplier, 
  updateProductStock 
} from '../handlers/products';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  email: 'supplier@test.com',
  password_hash: 'hashedpassword',
  first_name: 'John',
  last_name: 'Supplier',
  phone: '555-0123',
  role: 'supplier' as const
};

const testSupplier = {
  company_name: 'Test Brewery',
  license_number: 'LIC123456',
  address: '123 Brewery St',
  city: 'Portland',
  state: 'OR',
  zip_code: '97201'
};

const testCategory = {
  name: 'Beer',
  description: 'Alcoholic beverages made from fermented grains'
};

const testProductInput: CreateProductInput = {
  supplier_id: 1, // Will be updated in tests
  category_id: 1, // Will be updated in tests
  name: 'Craft IPA',
  description: 'A hoppy craft beer',
  price: 15.99,
  alcohol_content: 6.5,
  volume_ml: 500,
  stock_quantity: 50,
  image_url: 'https://example.com/beer.jpg'
};

describe('Product Handlers', () => {
  let supplierId: number;
  let categoryId: number;

  beforeEach(async () => {
    await createDB();
    
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    // Create test supplier
    const supplierResult = await db.insert(suppliersTable)
      .values({
        ...testSupplier,
        user_id: userResult[0].id
      })
      .returning()
      .execute();
    
    supplierId = supplierResult[0].id;
    
    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values(testCategory)
      .returning()
      .execute();
    
    categoryId = categoryResult[0].id;
  });

  afterEach(resetDB);

  describe('createProduct', () => {
    it('should create a product successfully', async () => {
      const input = {
        ...testProductInput,
        supplier_id: supplierId,
        category_id: categoryId
      };

      const result = await createProduct(input);

      expect(result.id).toBeDefined();
      expect(result.supplier_id).toEqual(supplierId);
      expect(result.category_id).toEqual(categoryId);
      expect(result.name).toEqual('Craft IPA');
      expect(result.description).toEqual('A hoppy craft beer');
      expect(result.price).toEqual(15.99);
      expect(typeof result.price).toBe('number');
      expect(result.alcohol_content).toEqual(6.5);
      expect(typeof result.alcohol_content).toBe('number');
      expect(result.volume_ml).toEqual(500);
      expect(result.stock_quantity).toEqual(50);
      expect(result.image_url).toEqual('https://example.com/beer.jpg');
      expect(result.is_active).toBe(true);
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save product to database correctly', async () => {
      const input = {
        ...testProductInput,
        supplier_id: supplierId,
        category_id: categoryId
      };

      const result = await createProduct(input);

      const savedProduct = await db.select()
        .from(productsTable)
        .where(eq(productsTable.id, result.id))
        .execute();

      expect(savedProduct).toHaveLength(1);
      expect(savedProduct[0].name).toEqual('Craft IPA');
      expect(parseFloat(savedProduct[0].price)).toEqual(15.99);
      expect(parseFloat(savedProduct[0].alcohol_content)).toEqual(6.5);
      expect(savedProduct[0].volume_ml).toEqual(500);
      expect(savedProduct[0].stock_quantity).toEqual(50);
    });

    it('should throw error for invalid supplier', async () => {
      const input = {
        ...testProductInput,
        supplier_id: 999,
        category_id: categoryId
      };

      await expect(createProduct(input)).rejects.toThrow(/supplier not found/i);
    });

    it('should throw error for invalid category', async () => {
      const input = {
        ...testProductInput,
        supplier_id: supplierId,
        category_id: 999
      };

      await expect(createProduct(input)).rejects.toThrow(/category not found/i);
    });
  });

  describe('getProducts', () => {
    beforeEach(async () => {
      // Create multiple test products
      const products = [
        { ...testProductInput, name: 'IPA Beer', supplier_id: supplierId, category_id: categoryId },
        { ...testProductInput, name: 'Lager Beer', price: 12.99, supplier_id: supplierId, category_id: categoryId },
        { ...testProductInput, name: 'Stout Beer', price: 18.99, supplier_id: supplierId, category_id: categoryId }
      ];

      for (const product of products) {
        await createProduct(product);
      }
    });

    it('should get all products with pagination', async () => {
      const input: GetProductsInput = {
        page: 1,
        limit: 10
      };

      const result = await getProducts(input);

      expect(result.products).toHaveLength(3);
      expect(result.total).toEqual(3);
      expect(result.products[0].name).toBeDefined();
      expect(typeof result.products[0].price).toBe('number');
      expect(typeof result.products[0].alcohol_content).toBe('number');
    });

    it('should filter products by category', async () => {
      const input: GetProductsInput = {
        category_id: categoryId,
        page: 1,
        limit: 10
      };

      const result = await getProducts(input);

      expect(result.products).toHaveLength(3);
      expect(result.products.every(p => p.category_id === categoryId)).toBe(true);
    });

    it('should filter products by supplier', async () => {
      const input: GetProductsInput = {
        supplier_id: supplierId,
        page: 1,
        limit: 10
      };

      const result = await getProducts(input);

      expect(result.products).toHaveLength(3);
      expect(result.products.every(p => p.supplier_id === supplierId)).toBe(true);
    });

    it('should search products by name', async () => {
      const input: GetProductsInput = {
        search: 'IPA',
        page: 1,
        limit: 10
      };

      const result = await getProducts(input);

      expect(result.products).toHaveLength(1);
      expect(result.products[0].name).toEqual('IPA Beer');
    });

    it('should handle pagination correctly', async () => {
      const input: GetProductsInput = {
        page: 2,
        limit: 2
      };

      const result = await getProducts(input);

      expect(result.products).toHaveLength(1); // 3 total, page 2 with limit 2 = 1 item
      expect(result.total).toEqual(3);
    });

    it('should only return active products', async () => {
      // Create inactive product
      const product = await createProduct({
        ...testProductInput,
        name: 'Inactive Beer',
        supplier_id: supplierId,
        category_id: categoryId
      });

      // Make it inactive
      await db.update(productsTable)
        .set({ is_active: false })
        .where(eq(productsTable.id, product.id))
        .execute();

      const input: GetProductsInput = {
        page: 1,
        limit: 10
      };

      const result = await getProducts(input);

      expect(result.products).toHaveLength(3); // Should not include inactive product
      expect(result.products.every(p => p.is_active === true)).toBe(true);
    });
  });

  describe('getProductById', () => {
    it('should get product by ID', async () => {
      const createdProduct = await createProduct({
        ...testProductInput,
        supplier_id: supplierId,
        category_id: categoryId
      });

      const result = await getProductById(createdProduct.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(createdProduct.id);
      expect(result!.name).toEqual('Craft IPA');
      expect(typeof result!.price).toBe('number');
      expect(typeof result!.alcohol_content).toBe('number');
    });

    it('should return null for non-existent product', async () => {
      const result = await getProductById(999);
      expect(result).toBeNull();
    });

    it('should return null for inactive product', async () => {
      const product = await createProduct({
        ...testProductInput,
        supplier_id: supplierId,
        category_id: categoryId
      });

      // Make it inactive
      await db.update(productsTable)
        .set({ is_active: false })
        .where(eq(productsTable.id, product.id))
        .execute();

      const result = await getProductById(product.id);
      expect(result).toBeNull();
    });
  });

  describe('updateProduct', () => {
    it('should update product successfully', async () => {
      const createdProduct = await createProduct({
        ...testProductInput,
        supplier_id: supplierId,
        category_id: categoryId
      });

      const updateInput: UpdateProductInput = {
        id: createdProduct.id,
        name: 'Updated IPA',
        price: 17.99,
        stock_quantity: 75
      };

      const result = await updateProduct(updateInput);

      expect(result.id).toEqual(createdProduct.id);
      expect(result.name).toEqual('Updated IPA');
      expect(result.price).toEqual(17.99);
      expect(typeof result.price).toBe('number');
      expect(result.stock_quantity).toEqual(75);
      expect(result.description).toEqual(createdProduct.description); // Should remain unchanged
    });

    it('should update only provided fields', async () => {
      const createdProduct = await createProduct({
        ...testProductInput,
        supplier_id: supplierId,
        category_id: categoryId
      });

      const updateInput: UpdateProductInput = {
        id: createdProduct.id,
        price: 20.99
      };

      const result = await updateProduct(updateInput);

      expect(result.name).toEqual(createdProduct.name); // Should remain unchanged
      expect(result.price).toEqual(20.99);
      expect(result.stock_quantity).toEqual(createdProduct.stock_quantity); // Should remain unchanged
    });

    it('should throw error for non-existent product', async () => {
      const updateInput: UpdateProductInput = {
        id: 999,
        name: 'Updated Product'
      };

      await expect(updateProduct(updateInput)).rejects.toThrow(/product not found/i);
    });
  });

  describe('getProductsBySupplier', () => {
    beforeEach(async () => {
      // Create products for this supplier
      const products = [
        { ...testProductInput, name: 'Supplier Beer 1', supplier_id: supplierId, category_id: categoryId },
        { ...testProductInput, name: 'Supplier Beer 2', supplier_id: supplierId, category_id: categoryId }
      ];

      for (const product of products) {
        await createProduct(product);
      }
    });

    it('should get all products for supplier', async () => {
      const result = await getProductsBySupplier(supplierId);

      expect(result).toHaveLength(2);
      expect(result.every(p => p.supplier_id === supplierId)).toBe(true);
      expect(typeof result[0].price).toBe('number');
      expect(typeof result[0].alcohol_content).toBe('number');
    });

    it('should return empty array for supplier with no products', async () => {
      // Create another supplier
      const anotherUser = await db.insert(usersTable)
        .values({
          ...testUser,
          email: 'another@test.com'
        })
        .returning()
        .execute();

      const anotherSupplier = await db.insert(suppliersTable)
        .values({
          ...testSupplier,
          user_id: anotherUser[0].id,
          license_number: 'ANOTHER123'
        })
        .returning()
        .execute();

      const result = await getProductsBySupplier(anotherSupplier[0].id);
      expect(result).toHaveLength(0);
    });

    it('should only return active products', async () => {
      const product = await createProduct({
        ...testProductInput,
        name: 'Inactive Product',
        supplier_id: supplierId,
        category_id: categoryId
      });

      // Make it inactive
      await db.update(productsTable)
        .set({ is_active: false })
        .where(eq(productsTable.id, product.id))
        .execute();

      const result = await getProductsBySupplier(supplierId);

      expect(result).toHaveLength(2); // Should not include inactive product
      expect(result.every(p => p.is_active === true)).toBe(true);
    });
  });

  describe('updateProductStock', () => {
    it('should update product stock successfully', async () => {
      const createdProduct = await createProduct({
        ...testProductInput,
        supplier_id: supplierId,
        category_id: categoryId
      });

      const result = await updateProductStock(createdProduct.id, 25);

      expect(result.id).toEqual(createdProduct.id);
      expect(result.stock_quantity).toEqual(25);
      expect(result.name).toEqual(createdProduct.name); // Other fields should remain unchanged
      expect(typeof result.price).toBe('number');
      expect(typeof result.alcohol_content).toBe('number');
    });

    it('should update stock to zero', async () => {
      const createdProduct = await createProduct({
        ...testProductInput,
        supplier_id: supplierId,
        category_id: categoryId
      });

      const result = await updateProductStock(createdProduct.id, 0);

      expect(result.stock_quantity).toEqual(0);
    });

    it('should throw error for non-existent product', async () => {
      await expect(updateProductStock(999, 10)).rejects.toThrow(/product not found/i);
    });

    it('should save updated stock to database', async () => {
      const createdProduct = await createProduct({
        ...testProductInput,
        supplier_id: supplierId,
        category_id: categoryId
      });

      await updateProductStock(createdProduct.id, 30);

      const savedProduct = await db.select()
        .from(productsTable)
        .where(eq(productsTable.id, createdProduct.id))
        .execute();

      expect(savedProduct[0].stock_quantity).toEqual(30);
    });
  });
});