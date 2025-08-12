import { db } from '../db';
import { couriersTable, usersTable, ordersTable } from '../db/schema';
import { type CreateCourierInput, type Courier, type Order } from '../schema';
import { eq, and, isNull } from 'drizzle-orm';

export async function createCourier(input: CreateCourierInput): Promise<Courier> {
  try {
    // Verify that user exists and has courier role
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (!user.length) {
      throw new Error('User not found');
    }

    if (user[0].role !== 'courier') {
      throw new Error('User must have courier role');
    }

    // Insert courier record
    const result = await db.insert(couriersTable)
      .values({
        user_id: input.user_id,
        vehicle_type: input.vehicle_type,
        license_plate: input.license_plate,
        service_area: input.service_area
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Courier creation failed:', error);
    throw error;
  }
}

export async function getCouriers(): Promise<Courier[]> {
  try {
    const couriers = await db.select()
      .from(couriersTable)
      .execute();

    return couriers;
  } catch (error) {
    console.error('Failed to fetch couriers:', error);
    throw error;
  }
}

export async function getAvailableCouriers(serviceArea?: string): Promise<Courier[]> {
  try {
    const conditions = [eq(couriersTable.is_available, true)];

    if (serviceArea) {
      conditions.push(eq(couriersTable.service_area, serviceArea));
    }

    const couriers = await db.select()
      .from(couriersTable)
      .where(conditions.length === 1 ? conditions[0] : and(...conditions))
      .execute();
    
    return couriers;
  } catch (error) {
    console.error('Failed to fetch available couriers:', error);
    throw error;
  }
}

export async function getCourierById(id: number): Promise<Courier | null> {
  try {
    const couriers = await db.select()
      .from(couriersTable)
      .where(eq(couriersTable.id, id))
      .execute();

    return couriers.length > 0 ? couriers[0] : null;
  } catch (error) {
    console.error('Failed to fetch courier:', error);
    throw error;
  }
}

export async function updateCourierAvailability(courierId: number, isAvailable: boolean): Promise<Courier> {
  try {
    // First verify courier exists
    const existingCourier = await getCourierById(courierId);
    if (!existingCourier) {
      throw new Error('Courier not found');
    }

    const result = await db.update(couriersTable)
      .set({
        is_available: isAvailable,
        updated_at: new Date()
      })
      .where(eq(couriersTable.id, courierId))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Failed to update courier availability:', error);
    throw error;
  }
}

export async function getCourierOrders(courierId: number): Promise<Order[]> {
  try {
    // First verify courier exists
    const existingCourier = await getCourierById(courierId);
    if (!existingCourier) {
      throw new Error('Courier not found');
    }

    const orders = await db.select()
      .from(ordersTable)
      .where(eq(ordersTable.courier_id, courierId))
      .execute();

    // Convert numeric fields back to numbers
    return orders.map(order => ({
      ...order,
      total_amount: parseFloat(order.total_amount)
    }));
  } catch (error) {
    console.error('Failed to fetch courier orders:', error);
    throw error;
  }
}

export async function assignOrderToCourier(orderId: number, courierId: number): Promise<Order> {
  try {
    // Verify order exists and is not already assigned
    const existingOrder = await db.select()
      .from(ordersTable)
      .where(eq(ordersTable.id, orderId))
      .execute();

    if (!existingOrder.length) {
      throw new Error('Order not found');
    }

    if (existingOrder[0].courier_id !== null) {
      throw new Error('Order already assigned to a courier');
    }

    // Verify courier exists
    const existingCourier = await getCourierById(courierId);
    if (!existingCourier) {
      throw new Error('Courier not found');
    }

    // Generate tracking number
    const trackingNumber = `TRK${orderId}${Date.now()}`;

    // Update order with courier assignment
    const result = await db.update(ordersTable)
      .set({
        courier_id: courierId,
        status: 'processing',
        tracking_number: trackingNumber,
        updated_at: new Date()
      })
      .where(eq(ordersTable.id, orderId))
      .returning()
      .execute();

    // Convert numeric fields back to numbers
    return {
      ...result[0],
      total_amount: parseFloat(result[0].total_amount)
    };
  } catch (error) {
    console.error('Failed to assign order to courier:', error);
    throw error;
  }
}