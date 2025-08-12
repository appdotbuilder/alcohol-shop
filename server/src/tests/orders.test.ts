import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  usersTable, 
  suppliersTable, 
  categoriesTable, 
  productsTable, 
  cartsTable, 
  cartItemsTable, 
  ordersTable, 
  orderItemsTable,
  couriersTable 
} from '../db/schema';
import { 
  type CreateOrderInput, 
  type UpdateOrderStatusInput, 
  type GetOrdersInput 
} from '../schema';
import {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  getOrderItems,
  getUserOrders,
  getOrdersByStatus
} from '../handlers/orders';
import { eq } from 'drizzle-orm';

// Test data setup
let testUserId: number;
let testSupplierId: number;
let testCategoryId: number;
let testProductId: number;
let testCartId: number;
let testCourierId: number;

const createTestData = async () => {
  // Create test user
  const user = await db.insert(usersTable)
    .values({
      email: 'test@example.com',
      password_hash: 'hash123',
      first_name: 'Test',
      last_name: 'User',
      phone: '1234567890',
      role: 'customer'
    })
    .returning()
    .execute();
  testUserId = user[0].id;

  // Create supplier user
  const supplierUser = await db.insert(usersTable)
    .values({
      email: 'supplier@example.com',
      password_hash: 'hash123',
      first_name: 'Supplier',
      last_name: 'User',
      phone: '1234567891',
      role: 'supplier'
    })
    .returning()
    .execute();

  // Create supplier
  const supplier = await db.insert(suppliersTable)
    .values({
      user_id: supplierUser[0].id,
      company_name: 'Test Supplier',
      license_number: 'LIC123',
      address: '123 Main St',
      city: 'Test City',
      state: 'TS',
      zip_code: '12345'
    })
    .returning()
    .execute();
  testSupplierId = supplier[0].id;

  // Create category
  const category = await db.insert(categoriesTable)
    .values({
      name: 'Test Category',
      description: 'A category for testing'
    })
    .returning()
    .execute();
  testCategoryId = category[0].id;

  // Create product
  const product = await db.insert(productsTable)
    .values({
      supplier_id: testSupplierId,
      category_id: testCategoryId,
      name: 'Test Wine',
      description: 'A wine for testing',
      price: '29.99',
      alcohol_content: '12.5',
      volume_ml: 750,
      stock_quantity: 10
    })
    .returning()
    .execute();
  testProductId = product[0].id;

  // Create cart
  const cart = await db.insert(cartsTable)
    .values({
      user_id: testUserId
    })
    .returning()
    .execute();
  testCartId = cart[0].id;

  // Create courier user
  const courierUser = await db.insert(usersTable)
    .values({
      email: 'courier@example.com',
      password_hash: 'hash123',
      first_name: 'Courier',
      last_name: 'User',
      phone: '1234567892',
      role: 'courier'
    })
    .returning()
    .execute();

  // Create courier
  const courier = await db.insert(couriersTable)
    .values({
      user_id: courierUser[0].id,
      vehicle_type: 'Van',
      license_plate: 'ABC123',
      service_area: 'Test Area'
    })
    .returning()
    .execute();
  testCourierId = courier[0].id;
};

const testOrderInput: CreateOrderInput = {
  user_id: 0, // Will be set in beforeEach
  shipping_address: '456 Oak St',
  shipping_city: 'Test City',
  shipping_state: 'TS',
  shipping_zip: '54321'
};

describe('Orders Handlers', () => {
  beforeEach(async () => {
    await createDB();
    await createTestData();
    testOrderInput.user_id = testUserId;
  });

  afterEach(resetDB);

  describe('createOrder', () => {
    it('should create an order from cart items', async () => {
      // Add items to cart
      await db.insert(cartItemsTable)
        .values([
          {
            cart_id: testCartId,
            product_id: testProductId,
            quantity: 2
          }
        ])
        .execute();

      const result = await createOrder(testOrderInput);

      expect(result.user_id).toEqual(testUserId);
      expect(result.total_amount).toEqual(59.98); // 29.99 * 2
      expect(result.status).toEqual('pending');
      expect(result.shipping_address).toEqual('456 Oak St');
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
    });

    it('should create order items and clear cart', async () => {
      // Add items to cart
      await db.insert(cartItemsTable)
        .values([
          {
            cart_id: testCartId,
            product_id: testProductId,
            quantity: 2
          }
        ])
        .execute();

      const result = await createOrder(testOrderInput);

      // Check order items were created
      const orderItems = await db.select()
        .from(orderItemsTable)
        .where(eq(orderItemsTable.order_id, result.id))
        .execute();

      expect(orderItems).toHaveLength(1);
      expect(orderItems[0].product_id).toEqual(testProductId);
      expect(orderItems[0].quantity).toEqual(2);
      expect(parseFloat(orderItems[0].price_at_time)).toEqual(29.99);

      // Check cart was cleared
      const cartItems = await db.select()
        .from(cartItemsTable)
        .where(eq(cartItemsTable.cart_id, testCartId))
        .execute();

      expect(cartItems).toHaveLength(0);
    });

    it('should update product stock quantities', async () => {
      // Add items to cart
      await db.insert(cartItemsTable)
        .values([
          {
            cart_id: testCartId,
            product_id: testProductId,
            quantity: 3
          }
        ])
        .execute();

      await createOrder(testOrderInput);

      // Check product stock was updated
      const product = await db.select()
        .from(productsTable)
        .where(eq(productsTable.id, testProductId))
        .execute();

      expect(product[0].stock_quantity).toEqual(7); // 10 - 3
    });

    it('should throw error for empty cart', async () => {
      await expect(createOrder(testOrderInput)).rejects.toThrow(/cart is empty/i);
    });

    it('should throw error for insufficient stock', async () => {
      // Add more items than in stock
      await db.insert(cartItemsTable)
        .values([
          {
            cart_id: testCartId,
            product_id: testProductId,
            quantity: 15 // More than stock of 10
          }
        ])
        .execute();

      await expect(createOrder(testOrderInput)).rejects.toThrow(/insufficient stock/i);
    });
  });

  describe('getOrders', () => {
    let testOrderId: number;

    beforeEach(async () => {
      // Create a test order
      await db.insert(cartItemsTable)
        .values([
          {
            cart_id: testCartId,
            product_id: testProductId,
            quantity: 1
          }
        ])
        .execute();

      const order = await createOrder(testOrderInput);
      testOrderId = order.id;
    });

    it('should get all orders with pagination', async () => {
      const input: GetOrdersInput = {
        page: 1,
        limit: 10
      };

      const result = await getOrders(input);

      expect(result.orders).toHaveLength(1);
      expect(result.total).toEqual(1);
      expect(result.orders[0].id).toEqual(testOrderId);
      expect(typeof result.orders[0].total_amount).toEqual('number');
    });

    it('should filter orders by user_id', async () => {
      const input: GetOrdersInput = {
        user_id: testUserId,
        page: 1,
        limit: 10
      };

      const result = await getOrders(input);

      expect(result.orders).toHaveLength(1);
      expect(result.orders[0].user_id).toEqual(testUserId);
    });

    it('should filter orders by status', async () => {
      const input: GetOrdersInput = {
        status: 'pending',
        page: 1,
        limit: 10
      };

      const result = await getOrders(input);

      expect(result.orders).toHaveLength(1);
      expect(result.orders[0].status).toEqual('pending');
    });

    it('should return empty result for non-matching filters', async () => {
      const input: GetOrdersInput = {
        status: 'delivered',
        page: 1,
        limit: 10
      };

      const result = await getOrders(input);

      expect(result.orders).toHaveLength(0);
      expect(result.total).toEqual(0);
    });
  });

  describe('getOrderById', () => {
    it('should get order by ID', async () => {
      // Create a test order
      await db.insert(cartItemsTable)
        .values([
          {
            cart_id: testCartId,
            product_id: testProductId,
            quantity: 1
          }
        ])
        .execute();

      const order = await createOrder(testOrderInput);
      const result = await getOrderById(order.id);

      expect(result).toBeDefined();
      expect(result!.id).toEqual(order.id);
      expect(result!.user_id).toEqual(testUserId);
      expect(typeof result!.total_amount).toEqual('number');
    });

    it('should return null for non-existent order', async () => {
      const result = await getOrderById(999);
      expect(result).toBeNull();
    });
  });

  describe('updateOrderStatus', () => {
    let testOrderId: number;

    beforeEach(async () => {
      // Create a test order
      await db.insert(cartItemsTable)
        .values([
          {
            cart_id: testCartId,
            product_id: testProductId,
            quantity: 1
          }
        ])
        .execute();

      const order = await createOrder(testOrderInput);
      testOrderId = order.id;
    });

    it('should update order status', async () => {
      const input: UpdateOrderStatusInput = {
        order_id: testOrderId,
        status: 'confirmed'
      };

      const result = await updateOrderStatus(input);

      expect(result.status).toEqual('confirmed');
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should assign courier to order', async () => {
      const input: UpdateOrderStatusInput = {
        order_id: testOrderId,
        status: 'shipped',
        courier_id: testCourierId,
        tracking_number: 'TRACK123'
      };

      const result = await updateOrderStatus(input);

      expect(result.status).toEqual('shipped');
      expect(result.courier_id).toEqual(testCourierId);
      expect(result.tracking_number).toEqual('TRACK123');
    });

    it('should set delivery date when delivered', async () => {
      const input: UpdateOrderStatusInput = {
        order_id: testOrderId,
        status: 'delivered'
      };

      const result = await updateOrderStatus(input);

      expect(result.status).toEqual('delivered');
      expect(result.delivery_date).toBeInstanceOf(Date);
    });

    it('should throw error for non-existent order', async () => {
      const input: UpdateOrderStatusInput = {
        order_id: 999,
        status: 'confirmed'
      };

      await expect(updateOrderStatus(input)).rejects.toThrow(/order not found/i);
    });

    it('should throw error for non-existent courier', async () => {
      const input: UpdateOrderStatusInput = {
        order_id: testOrderId,
        status: 'shipped',
        courier_id: 999
      };

      await expect(updateOrderStatus(input)).rejects.toThrow(/courier not found/i);
    });
  });

  describe('getOrderItems', () => {
    it('should get order items', async () => {
      // Create a test order
      await db.insert(cartItemsTable)
        .values([
          {
            cart_id: testCartId,
            product_id: testProductId,
            quantity: 2
          }
        ])
        .execute();

      const order = await createOrder(testOrderInput);
      const result = await getOrderItems(order.id);

      expect(result).toHaveLength(1);
      expect(result[0].order_id).toEqual(order.id);
      expect(result[0].product_id).toEqual(testProductId);
      expect(result[0].quantity).toEqual(2);
      expect(typeof result[0].price_at_time).toEqual('number');
    });

    it('should return empty array for order with no items', async () => {
      const result = await getOrderItems(999);
      expect(result).toHaveLength(0);
    });
  });

  describe('getUserOrders', () => {
    it('should get orders for specific user', async () => {
      // Create a test order
      await db.insert(cartItemsTable)
        .values([
          {
            cart_id: testCartId,
            product_id: testProductId,
            quantity: 1
          }
        ])
        .execute();

      await createOrder(testOrderInput);
      const result = await getUserOrders(testUserId);

      expect(result).toHaveLength(1);
      expect(result[0].user_id).toEqual(testUserId);
      expect(typeof result[0].total_amount).toEqual('number');
    });

    it('should return empty array for user with no orders', async () => {
      const result = await getUserOrders(999);
      expect(result).toHaveLength(0);
    });
  });

  describe('getOrdersByStatus', () => {
    it('should get orders by status', async () => {
      // Create a test order
      await db.insert(cartItemsTable)
        .values([
          {
            cart_id: testCartId,
            product_id: testProductId,
            quantity: 1
          }
        ])
        .execute();

      await createOrder(testOrderInput);
      const result = await getOrdersByStatus('pending');

      expect(result).toHaveLength(1);
      expect(result[0].status).toEqual('pending');
      expect(typeof result[0].total_amount).toEqual('number');
    });

    it('should return empty array for status with no orders', async () => {
      const result = await getOrdersByStatus('delivered');
      expect(result).toHaveLength(0);
    });
  });
});