import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, cartsTable, cartItemsTable, productsTable, categoriesTable, suppliersTable } from '../db/schema';
import { type AddToCartInput, type UpdateCartItemInput } from '../schema';
import {
  getOrCreateCart,
  addToCart,
  getCartItems,
  updateCartItem,
  removeFromCart,
  clearCart,
  getCartTotal
} from '../handlers/cart';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  email: 'testuser@example.com',
  password_hash: 'hashed_password',
  first_name: 'Test',
  last_name: 'User',
  phone: '123-456-7890',
  role: 'customer' as const
};

const testSupplierUser = {
  email: 'supplier@example.com',
  password_hash: 'hashed_password',
  first_name: 'Supplier',
  last_name: 'User',
  phone: '123-456-7891',
  role: 'supplier' as const
};

const testSupplier = {
  company_name: 'Test Distillery',
  license_number: 'LIC123456',
  address: '123 Distillery St',
  city: 'Bourbon City',
  state: 'KY',
  zip_code: '12345'
};

const testCategory = {
  name: 'Whiskey',
  description: 'Premium whiskey products'
};

const testProduct = {
  name: 'Premium Bourbon',
  description: 'Aged Kentucky bourbon whiskey',
  price: 49.99,
  alcohol_content: 40.0,
  volume_ml: 750,
  stock_quantity: 100,
  image_url: 'https://example.com/bourbon.jpg'
};

let userId: number;
let supplierId: number;
let categoryId: number;
let productId: number;

describe('Cart Handlers', () => {
  beforeEach(async () => {
    await createDB();

    // Create test user
    const users = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    userId = users[0].id;

    // Create supplier user
    const supplierUsers = await db.insert(usersTable)
      .values(testSupplierUser)
      .returning()
      .execute();
    const supplierUserId = supplierUsers[0].id;

    // Create supplier
    const suppliers = await db.insert(suppliersTable)
      .values({ ...testSupplier, user_id: supplierUserId })
      .returning()
      .execute();
    supplierId = suppliers[0].id;

    // Create category
    const categories = await db.insert(categoriesTable)
      .values(testCategory)
      .returning()
      .execute();
    categoryId = categories[0].id;

    // Create product
    const products = await db.insert(productsTable)
      .values({
        ...testProduct,
        supplier_id: supplierId,
        category_id: categoryId,
        price: testProduct.price.toString(),
        alcohol_content: testProduct.alcohol_content.toString()
      })
      .returning()
      .execute();
    productId = products[0].id;
  });

  afterEach(resetDB);

  describe('getOrCreateCart', () => {
    it('should create a new cart for user without existing cart', async () => {
      const cart = await getOrCreateCart(userId);

      expect(cart.user_id).toEqual(userId);
      expect(cart.id).toBeDefined();
      expect(cart.created_at).toBeInstanceOf(Date);
      expect(cart.updated_at).toBeInstanceOf(Date);
    });

    it('should return existing cart for user with cart', async () => {
      // Create initial cart
      const firstCart = await getOrCreateCart(userId);

      // Try to get cart again
      const secondCart = await getOrCreateCart(userId);

      expect(secondCart.id).toEqual(firstCart.id);
      expect(secondCart.user_id).toEqual(userId);
    });

    it('should save cart to database', async () => {
      const cart = await getOrCreateCart(userId);

      const dbCarts = await db.select()
        .from(cartsTable)
        .where(eq(cartsTable.id, cart.id))
        .execute();

      expect(dbCarts).toHaveLength(1);
      expect(dbCarts[0].user_id).toEqual(userId);
    });
  });

  describe('addToCart', () => {
    const addToCartInput: AddToCartInput = {
      user_id: 0, // Will be set in test
      product_id: 0, // Will be set in test
      quantity: 2
    };

    beforeEach(() => {
      addToCartInput.user_id = userId;
      addToCartInput.product_id = productId;
    });

    it('should add new product to cart', async () => {
      const cartItem = await addToCart(addToCartInput);

      expect(cartItem.product_id).toEqual(productId);
      expect(cartItem.quantity).toEqual(2);
      expect(cartItem.id).toBeDefined();
      expect(cartItem.cart_id).toBeDefined();
      expect(cartItem.created_at).toBeInstanceOf(Date);
    });

    it('should update quantity for existing product in cart', async () => {
      // Add product first time
      await addToCart(addToCartInput);

      // Add same product again
      const cartItem = await addToCart(addToCartInput);

      expect(cartItem.quantity).toEqual(4); // 2 + 2
      expect(cartItem.product_id).toEqual(productId);
    });

    it('should throw error for insufficient stock', async () => {
      const insufficientStockInput = {
        ...addToCartInput,
        quantity: 150 // More than stock_quantity of 100
      };

      await expect(addToCart(insufficientStockInput)).rejects.toThrow(/insufficient stock/i);
    });

    it('should throw error for non-existent product', async () => {
      const invalidProductInput = {
        ...addToCartInput,
        product_id: 99999
      };

      await expect(addToCart(invalidProductInput)).rejects.toThrow(/product not found/i);
    });

    it('should throw error when total quantity exceeds stock', async () => {
      // Add initial quantity
      await addToCart({ ...addToCartInput, quantity: 90 });

      // Try to add more that would exceed stock
      await expect(addToCart({ ...addToCartInput, quantity: 20 }))
        .rejects.toThrow(/insufficient stock/i);
    });

    it('should create cart automatically if user has none', async () => {
      const cartItem = await addToCart(addToCartInput);

      // Verify cart was created
      const cart = await db.select()
        .from(cartsTable)
        .where(eq(cartsTable.id, cartItem.cart_id))
        .execute();

      expect(cart).toHaveLength(1);
      expect(cart[0].user_id).toEqual(userId);
    });
  });

  describe('getCartItems', () => {
    it('should return empty array for empty cart', async () => {
      const cartItems = await getCartItems(userId);

      expect(cartItems).toEqual([]);
    });

    it('should return cart items for user', async () => {
      // Add item to cart
      await addToCart({
        user_id: userId,
        product_id: productId,
        quantity: 3
      });

      const cartItems = await getCartItems(userId);

      expect(cartItems).toHaveLength(1);
      expect(cartItems[0].product_id).toEqual(productId);
      expect(cartItems[0].quantity).toEqual(3);
    });

    it('should create cart if user has none', async () => {
      const cartItems = await getCartItems(userId);

      expect(cartItems).toEqual([]);

      // Verify cart was created
      const carts = await db.select()
        .from(cartsTable)
        .where(eq(cartsTable.user_id, userId))
        .execute();

      expect(carts).toHaveLength(1);
    });
  });

  describe('updateCartItem', () => {
    let cartItemId: number;

    beforeEach(async () => {
      const cartItem = await addToCart({
        user_id: userId,
        product_id: productId,
        quantity: 2
      });
      cartItemId = cartItem.id;
    });

    it('should update cart item quantity', async () => {
      const updateInput: UpdateCartItemInput = {
        cart_item_id: cartItemId,
        quantity: 5
      };

      const updatedCartItem = await updateCartItem(updateInput);

      expect(updatedCartItem.quantity).toEqual(5);
      expect(updatedCartItem.id).toEqual(cartItemId);
    });

    it('should throw error for insufficient stock', async () => {
      const updateInput: UpdateCartItemInput = {
        cart_item_id: cartItemId,
        quantity: 150 // More than stock_quantity of 100
      };

      await expect(updateCartItem(updateInput)).rejects.toThrow(/insufficient stock/i);
    });

    it('should throw error for non-existent cart item', async () => {
      const updateInput: UpdateCartItemInput = {
        cart_item_id: 99999,
        quantity: 3
      };

      await expect(updateCartItem(updateInput)).rejects.toThrow(/cart item not found/i);
    });

    it('should save updated quantity to database', async () => {
      const updateInput: UpdateCartItemInput = {
        cart_item_id: cartItemId,
        quantity: 7
      };

      await updateCartItem(updateInput);

      const dbCartItems = await db.select()
        .from(cartItemsTable)
        .where(eq(cartItemsTable.id, cartItemId))
        .execute();

      expect(dbCartItems).toHaveLength(1);
      expect(dbCartItems[0].quantity).toEqual(7);
    });
  });

  describe('removeFromCart', () => {
    let cartItemId: number;

    beforeEach(async () => {
      const cartItem = await addToCart({
        user_id: userId,
        product_id: productId,
        quantity: 2
      });
      cartItemId = cartItem.id;
    });

    it('should remove cart item', async () => {
      await removeFromCart(cartItemId);

      const dbCartItems = await db.select()
        .from(cartItemsTable)
        .where(eq(cartItemsTable.id, cartItemId))
        .execute();

      expect(dbCartItems).toHaveLength(0);
    });

    it('should handle removal of non-existent cart item gracefully', async () => {
      // Should complete without throwing an error
      await removeFromCart(99999);
      // If we reach here, the function didn't throw
      expect(true).toBe(true);
    });
  });

  describe('clearCart', () => {
    beforeEach(async () => {
      // Add multiple items to cart
      await addToCart({
        user_id: userId,
        product_id: productId,
        quantity: 2
      });
    });

    it('should remove all items from cart', async () => {
      await clearCart(userId);

      const cartItems = await getCartItems(userId);
      expect(cartItems).toHaveLength(0);
    });

    it('should handle clearing empty cart gracefully', async () => {
      await clearCart(userId);
      // Should complete without throwing an error when clearing already empty cart
      await clearCart(userId);
      // If we reach here, the function didn't throw
      expect(true).toBe(true);
    });
  });

  describe('getCartTotal', () => {
    it('should return zero for empty cart', async () => {
      const total = await getCartTotal(userId);

      expect(total).toEqual(0);
      expect(typeof total).toBe('number');
    });

    it('should calculate total for single item', async () => {
      await addToCart({
        user_id: userId,
        product_id: productId,
        quantity: 2
      });

      const total = await getCartTotal(userId);

      expect(total).toEqual(99.98); // 2 * 49.99
      expect(typeof total).toBe('number');
    });

    it('should calculate total for multiple different items', async () => {
      // Create second product
      const secondProduct = await db.insert(productsTable)
        .values({
          name: 'Premium Vodka',
          description: 'Premium vodka',
          price: '29.99',
          alcohol_content: '40.0',
          volume_ml: 750,
          stock_quantity: 50,
          supplier_id: supplierId,
          category_id: categoryId
        })
        .returning()
        .execute();

      // Add first product
      await addToCart({
        user_id: userId,
        product_id: productId,
        quantity: 1
      });

      // Add second product
      await addToCart({
        user_id: userId,
        product_id: secondProduct[0].id,
        quantity: 2
      });

      const total = await getCartTotal(userId);

      expect(total).toEqual(109.97); // 49.99 + (2 * 29.99)
      expect(typeof total).toBe('number');
    });

    it('should create cart if user has none', async () => {
      const total = await getCartTotal(userId);

      expect(total).toEqual(0);

      // Verify cart was created
      const carts = await db.select()
        .from(cartsTable)
        .where(eq(cartsTable.user_id, userId))
        .execute();

      expect(carts).toHaveLength(1);
    });
  });
});