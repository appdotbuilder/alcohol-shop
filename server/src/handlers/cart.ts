import { db } from '../db';
import { cartsTable, cartItemsTable, productsTable } from '../db/schema';
import { type AddToCartInput, type UpdateCartItemInput, type Cart, type CartItem } from '../schema';
import { eq, and, sql } from 'drizzle-orm';

export async function getOrCreateCart(userId: number): Promise<Cart> {
  try {
    // Check if cart already exists for user
    const existingCarts = await db.select()
      .from(cartsTable)
      .where(eq(cartsTable.user_id, userId))
      .execute();

    if (existingCarts.length > 0) {
      return existingCarts[0];
    }

    // Create new cart if none exists
    const result = await db.insert(cartsTable)
      .values({ user_id: userId })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Cart creation/retrieval failed:', error);
    throw error;
  }
}

export async function addToCart(input: AddToCartInput): Promise<CartItem> {
  try {
    // Verify product exists and has sufficient stock
    const products = await db.select()
      .from(productsTable)
      .where(and(
        eq(productsTable.id, input.product_id),
        eq(productsTable.is_active, true)
      ))
      .execute();

    if (products.length === 0) {
      throw new Error('Product not found or not active');
    }

    const product = products[0];
    if (product.stock_quantity < input.quantity) {
      throw new Error('Insufficient stock available');
    }

    // Get or create cart for user
    const cart = await getOrCreateCart(input.user_id);

    // Check if product already exists in cart
    const existingItems = await db.select()
      .from(cartItemsTable)
      .where(and(
        eq(cartItemsTable.cart_id, cart.id),
        eq(cartItemsTable.product_id, input.product_id)
      ))
      .execute();

    if (existingItems.length > 0) {
      // Update existing cart item quantity
      const newQuantity = existingItems[0].quantity + input.quantity;
      
      // Check total quantity doesn't exceed stock
      if (newQuantity > product.stock_quantity) {
        throw new Error('Insufficient stock available');
      }

      const result = await db.update(cartItemsTable)
        .set({ quantity: newQuantity })
        .where(eq(cartItemsTable.id, existingItems[0].id))
        .returning()
        .execute();

      return result[0];
    } else {
      // Create new cart item
      const result = await db.insert(cartItemsTable)
        .values({
          cart_id: cart.id,
          product_id: input.product_id,
          quantity: input.quantity
        })
        .returning()
        .execute();

      return result[0];
    }
  } catch (error) {
    console.error('Add to cart failed:', error);
    throw error;
  }
}

export async function getCartItems(userId: number): Promise<CartItem[]> {
  try {
    // Get user's cart
    const cart = await getOrCreateCart(userId);

    // Fetch all cart items
    const cartItems = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.cart_id, cart.id))
      .execute();

    return cartItems;
  } catch (error) {
    console.error('Get cart items failed:', error);
    throw error;
  }
}

export async function updateCartItem(input: UpdateCartItemInput): Promise<CartItem> {
  try {
    // Get current cart item to verify it exists and get product_id
    const existingItems = await db.select()
      .from(cartItemsTable)
      .where(eq(cartItemsTable.id, input.cart_item_id))
      .execute();

    if (existingItems.length === 0) {
      throw new Error('Cart item not found');
    }

    const cartItem = existingItems[0];

    // Verify product has sufficient stock
    const products = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, cartItem.product_id))
      .execute();

    if (products.length === 0) {
      throw new Error('Product not found');
    }

    const product = products[0];
    if (product.stock_quantity < input.quantity) {
      throw new Error('Insufficient stock available');
    }

    // Update cart item quantity
    const result = await db.update(cartItemsTable)
      .set({ quantity: input.quantity })
      .where(eq(cartItemsTable.id, input.cart_item_id))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Update cart item failed:', error);
    throw error;
  }
}

export async function removeFromCart(cartItemId: number): Promise<void> {
  try {
    // Delete operation succeeds even if no rows are affected
    await db.delete(cartItemsTable)
      .where(eq(cartItemsTable.id, cartItemId))
      .execute();
  } catch (error) {
    console.error('Remove from cart failed:', error);
    throw error;
  }
}

export async function clearCart(userId: number): Promise<void> {
  try {
    // Get user's cart
    const cart = await getOrCreateCart(userId);

    // Delete all items in the cart (succeeds even if no items exist)
    await db.delete(cartItemsTable)
      .where(eq(cartItemsTable.cart_id, cart.id))
      .execute();
  } catch (error) {
    console.error('Clear cart failed:', error);
    throw error;
  }
}

export async function getCartTotal(userId: number): Promise<number> {
  try {
    // Get user's cart
    const cart = await getOrCreateCart(userId);

    // Calculate total using SQL query with JOIN
    const result = await db.select({
      total: sql<string>`COALESCE(SUM(${cartItemsTable.quantity} * ${productsTable.price}), 0)`
    })
      .from(cartItemsTable)
      .innerJoin(productsTable, eq(cartItemsTable.product_id, productsTable.id))
      .where(eq(cartItemsTable.cart_id, cart.id))
      .execute();

    // Convert string result to number
    return parseFloat(result[0].total);
  } catch (error) {
    console.error('Get cart total failed:', error);
    throw error;
  }
}