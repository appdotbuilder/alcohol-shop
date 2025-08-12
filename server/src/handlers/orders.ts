import { db } from '../db';
import { ordersTable, orderItemsTable, cartsTable, cartItemsTable, productsTable, couriersTable } from '../db/schema';
import { type CreateOrderInput, type UpdateOrderStatusInput, type GetOrdersInput, type Order, type OrderItem, type OrderStatus } from '../schema';
import { eq, and, desc, count } from 'drizzle-orm';
import { SQL } from 'drizzle-orm';

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  try {
    // Get user's cart and cart items with product details
    const cartResult = await db.select()
      .from(cartsTable)
      .innerJoin(cartItemsTable, eq(cartsTable.id, cartItemsTable.cart_id))
      .innerJoin(productsTable, eq(cartItemsTable.product_id, productsTable.id))
      .where(eq(cartsTable.user_id, input.user_id))
      .execute();

    if (cartResult.length === 0) {
      throw new Error('Cart is empty');
    }

    // Check stock availability for all items
    for (const item of cartResult) {
      if (item.cart_items.quantity > item.products.stock_quantity) {
        throw new Error(`Insufficient stock for product: ${item.products.name}`);
      }
    }

    // Calculate total amount
    const totalAmount = cartResult.reduce((sum, item) => {
      return sum + (parseFloat(item.products.price) * item.cart_items.quantity);
    }, 0);

    // Create order
    const orderResult = await db.insert(ordersTable)
      .values({
        user_id: input.user_id,
        total_amount: totalAmount.toString(),
        status: 'pending',
        shipping_address: input.shipping_address,
        shipping_city: input.shipping_city,
        shipping_state: input.shipping_state,
        shipping_zip: input.shipping_zip,
        order_date: new Date()
      })
      .returning()
      .execute();

    const order = orderResult[0];

    // Create order items
    const orderItemsData = cartResult.map(item => ({
      order_id: order.id,
      product_id: item.cart_items.product_id,
      quantity: item.cart_items.quantity,
      price_at_time: item.products.price
    }));

    await db.insert(orderItemsTable)
      .values(orderItemsData)
      .execute();

    // Update product stock quantities
    for (const item of cartResult) {
      await db.update(productsTable)
        .set({
          stock_quantity: item.products.stock_quantity - item.cart_items.quantity,
          updated_at: new Date()
        })
        .where(eq(productsTable.id, item.cart_items.product_id))
        .execute();
    }

    // Clear cart items
    await db.delete(cartItemsTable)
      .where(eq(cartItemsTable.cart_id, cartResult[0].cart_items.cart_id))
      .execute();

    return {
      ...order,
      total_amount: parseFloat(order.total_amount)
    };
  } catch (error) {
    console.error('Order creation failed:', error);
    throw error;
  }
}

export async function getOrders(input: GetOrdersInput): Promise<{ orders: Order[]; total: number }> {
  try {
    const offset = (input.page - 1) * input.limit;

    const conditions: SQL<unknown>[] = [];

    if (input.user_id !== undefined) {
      conditions.push(eq(ordersTable.user_id, input.user_id));
    }

    if (input.status !== undefined) {
      conditions.push(eq(ordersTable.status, input.status));
    }

    // Build the base queries
    const baseOrdersQuery = db.select().from(ordersTable);
    const baseCountQuery = db.select({ count: count() }).from(ordersTable);

    // Apply where conditions if any exist
    const ordersQuery = conditions.length > 0 
      ? baseOrdersQuery.where(conditions.length === 1 ? conditions[0] : and(...conditions))
      : baseOrdersQuery;
    
    const countQuery = conditions.length > 0 
      ? baseCountQuery.where(conditions.length === 1 ? conditions[0] : and(...conditions))
      : baseCountQuery;

    // Apply ordering and pagination to orders query
    const finalOrdersQuery = ordersQuery
      .orderBy(desc(ordersTable.created_at))
      .limit(input.limit)
      .offset(offset);

    const [orders, totalResult] = await Promise.all([
      finalOrdersQuery.execute(),
      countQuery.execute()
    ]);

    return {
      orders: orders.map(order => ({
        ...order,
        total_amount: parseFloat(order.total_amount)
      })),
      total: totalResult[0].count
    };
  } catch (error) {
    console.error('Get orders failed:', error);
    throw error;
  }
}

export async function getOrderById(orderId: number): Promise<Order | null> {
  try {
    const orders = await db.select()
      .from(ordersTable)
      .where(eq(ordersTable.id, orderId))
      .execute();

    if (orders.length === 0) {
      return null;
    }

    const order = orders[0];
    return {
      ...order,
      total_amount: parseFloat(order.total_amount)
    };
  } catch (error) {
    console.error('Get order by ID failed:', error);
    throw error;
  }
}

export async function updateOrderStatus(input: UpdateOrderStatusInput): Promise<Order> {
  try {
    // Verify order exists
    const existingOrder = await getOrderById(input.order_id);
    if (!existingOrder) {
      throw new Error('Order not found');
    }

    // If courier_id is provided, verify courier exists
    if (input.courier_id !== undefined && input.courier_id !== null) {
      const courier = await db.select()
        .from(couriersTable)
        .where(eq(couriersTable.id, input.courier_id))
        .execute();

      if (courier.length === 0) {
        throw new Error('Courier not found');
      }
    }

    const updateData: any = {
      status: input.status,
      updated_at: new Date()
    };

    if (input.courier_id !== undefined) {
      updateData.courier_id = input.courier_id;
    }

    if (input.tracking_number !== undefined) {
      updateData.tracking_number = input.tracking_number;
    }

    // Set delivery date when status is delivered
    if (input.status === 'delivered') {
      updateData.delivery_date = new Date();
    }

    const result = await db.update(ordersTable)
      .set(updateData)
      .where(eq(ordersTable.id, input.order_id))
      .returning()
      .execute();

    const order = result[0];
    return {
      ...order,
      total_amount: parseFloat(order.total_amount)
    };
  } catch (error) {
    console.error('Update order status failed:', error);
    throw error;
  }
}

export async function getOrderItems(orderId: number): Promise<OrderItem[]> {
  try {
    const orderItems = await db.select()
      .from(orderItemsTable)
      .where(eq(orderItemsTable.order_id, orderId))
      .execute();

    return orderItems.map(item => ({
      ...item,
      price_at_time: parseFloat(item.price_at_time)
    }));
  } catch (error) {
    console.error('Get order items failed:', error);
    throw error;
  }
}

export async function getUserOrders(userId: number): Promise<Order[]> {
  try {
    const orders = await db.select()
      .from(ordersTable)
      .where(eq(ordersTable.user_id, userId))
      .orderBy(desc(ordersTable.created_at))
      .execute();

    return orders.map(order => ({
      ...order,
      total_amount: parseFloat(order.total_amount)
    }));
  } catch (error) {
    console.error('Get user orders failed:', error);
    throw error;
  }
}

export async function getOrdersByStatus(status: string): Promise<Order[]> {
  try {
    const orders = await db.select()
      .from(ordersTable)
      .where(eq(ordersTable.status, status as OrderStatus))
      .orderBy(desc(ordersTable.created_at))
      .execute();

    return orders.map(order => ({
      ...order,
      total_amount: parseFloat(order.total_amount)
    }));
  } catch (error) {
    console.error('Get orders by status failed:', error);
    throw error;
  }
}