import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, couriersTable, ordersTable } from '../db/schema';
import { type CreateCourierInput } from '../schema';
import { 
  createCourier, 
  getCouriers, 
  getAvailableCouriers, 
  getCourierById, 
  updateCourierAvailability,
  getCourierOrders,
  assignOrderToCourier
} from '../handlers/couriers';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  email: 'courier@test.com',
  password_hash: 'hashed_password',
  first_name: 'John',
  last_name: 'Courier',
  phone: '123-456-7890',
  role: 'courier' as const
};

const testCustomerUser = {
  email: 'customer@test.com',
  password_hash: 'hashed_password',
  first_name: 'Jane',
  last_name: 'Customer',
  phone: '987-654-3210',
  role: 'customer' as const
};

const testCourierInput: CreateCourierInput = {
  user_id: 1,
  vehicle_type: 'Car',
  license_plate: 'ABC123',
  service_area: 'Downtown'
};

describe('Courier Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createCourier', () => {
    it('should create a courier successfully', async () => {
      // Create test user first
      const userResult = await db.insert(usersTable)
        .values(testUser)
        .returning()
        .execute();
      
      const userId = userResult[0].id;
      
      const result = await createCourier({
        ...testCourierInput,
        user_id: userId
      });

      expect(result.user_id).toEqual(userId);
      expect(result.vehicle_type).toEqual('Car');
      expect(result.license_plate).toEqual('ABC123');
      expect(result.service_area).toEqual('Downtown');
      expect(result.is_available).toBe(true);
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save courier to database', async () => {
      // Create test user first
      const userResult = await db.insert(usersTable)
        .values(testUser)
        .returning()
        .execute();
      
      const userId = userResult[0].id;
      
      const result = await createCourier({
        ...testCourierInput,
        user_id: userId
      });

      const couriers = await db.select()
        .from(couriersTable)
        .where(eq(couriersTable.id, result.id))
        .execute();

      expect(couriers).toHaveLength(1);
      expect(couriers[0].user_id).toEqual(userId);
      expect(couriers[0].vehicle_type).toEqual('Car');
      expect(couriers[0].license_plate).toEqual('ABC123');
      expect(couriers[0].service_area).toEqual('Downtown');
      expect(couriers[0].is_available).toBe(true);
    });

    it('should throw error for non-existent user', async () => {
      expect(createCourier(testCourierInput)).rejects.toThrow(/user not found/i);
    });

    it('should throw error for non-courier user role', async () => {
      // Create test user with customer role
      const userResult = await db.insert(usersTable)
        .values(testCustomerUser)
        .returning()
        .execute();
      
      const userId = userResult[0].id;

      expect(createCourier({
        ...testCourierInput,
        user_id: userId
      })).rejects.toThrow(/user must have courier role/i);
    });
  });

  describe('getCouriers', () => {
    it('should return empty array when no couriers exist', async () => {
      const result = await getCouriers();
      expect(result).toEqual([]);
    });

    it('should return all couriers', async () => {
      // Create test users and couriers
      const user1Result = await db.insert(usersTable)
        .values(testUser)
        .returning()
        .execute();

      const user2Result = await db.insert(usersTable)
        .values({
          ...testUser,
          email: 'courier2@test.com'
        })
        .returning()
        .execute();

      await createCourier({
        ...testCourierInput,
        user_id: user1Result[0].id
      });

      await createCourier({
        ...testCourierInput,
        user_id: user2Result[0].id,
        license_plate: 'XYZ789'
      });

      const result = await getCouriers();
      expect(result).toHaveLength(2);
      expect(result[0].license_plate).toEqual('ABC123');
      expect(result[1].license_plate).toEqual('XYZ789');
    });
  });

  describe('getAvailableCouriers', () => {
    beforeEach(async () => {
      // Set up test data
      const user1Result = await db.insert(usersTable)
        .values(testUser)
        .returning()
        .execute();

      const user2Result = await db.insert(usersTable)
        .values({
          ...testUser,
          email: 'courier2@test.com'
        })
        .returning()
        .execute();

      const user3Result = await db.insert(usersTable)
        .values({
          ...testUser,
          email: 'courier3@test.com'
        })
        .returning()
        .execute();

      // Create available courier in Downtown
      await createCourier({
        ...testCourierInput,
        user_id: user1Result[0].id
      });

      // Create unavailable courier in Downtown
      const courier2 = await createCourier({
        ...testCourierInput,
        user_id: user2Result[0].id,
        license_plate: 'XYZ789'
      });

      await updateCourierAvailability(courier2.id, false);

      // Create available courier in Uptown
      await createCourier({
        ...testCourierInput,
        user_id: user3Result[0].id,
        license_plate: 'DEF456',
        service_area: 'Uptown'
      });
    });

    it('should return all available couriers when no service area specified', async () => {
      const result = await getAvailableCouriers();
      expect(result).toHaveLength(2);
      expect(result.every(c => c.is_available)).toBe(true);
    });

    it('should return available couriers in specific service area', async () => {
      const result = await getAvailableCouriers('Downtown');
      expect(result).toHaveLength(1);
      expect(result[0].service_area).toEqual('Downtown');
      expect(result[0].is_available).toBe(true);
      expect(result[0].license_plate).toEqual('ABC123');
    });

    it('should return empty array for non-existent service area', async () => {
      const result = await getAvailableCouriers('NonExistent');
      expect(result).toEqual([]);
    });
  });

  describe('getCourierById', () => {
    it('should return null for non-existent courier', async () => {
      const result = await getCourierById(999);
      expect(result).toBeNull();
    });

    it('should return courier by id', async () => {
      // Create test user and courier
      const userResult = await db.insert(usersTable)
        .values(testUser)
        .returning()
        .execute();
      
      const courier = await createCourier({
        ...testCourierInput,
        user_id: userResult[0].id
      });

      const result = await getCourierById(courier.id);
      expect(result).not.toBeNull();
      expect(result!.id).toEqual(courier.id);
      expect(result!.user_id).toEqual(userResult[0].id);
      expect(result!.vehicle_type).toEqual('Car');
      expect(result!.license_plate).toEqual('ABC123');
    });
  });

  describe('updateCourierAvailability', () => {
    it('should throw error for non-existent courier', async () => {
      expect(updateCourierAvailability(999, false)).rejects.toThrow(/courier not found/i);
    });

    it('should update courier availability', async () => {
      // Create test user and courier
      const userResult = await db.insert(usersTable)
        .values(testUser)
        .returning()
        .execute();
      
      const courier = await createCourier({
        ...testCourierInput,
        user_id: userResult[0].id
      });

      expect(courier.is_available).toBe(true);

      const result = await updateCourierAvailability(courier.id, false);
      expect(result.is_available).toBe(false);
      expect(result.updated_at).toBeInstanceOf(Date);

      // Verify in database
      const updated = await getCourierById(courier.id);
      expect(updated!.is_available).toBe(false);
    });
  });

  describe('getCourierOrders', () => {
    it('should throw error for non-existent courier', async () => {
      expect(getCourierOrders(999)).rejects.toThrow(/courier not found/i);
    });

    it('should return empty array when courier has no orders', async () => {
      // Create test user and courier
      const userResult = await db.insert(usersTable)
        .values(testUser)
        .returning()
        .execute();
      
      const courier = await createCourier({
        ...testCourierInput,
        user_id: userResult[0].id
      });

      const result = await getCourierOrders(courier.id);
      expect(result).toEqual([]);
    });

    it('should return courier orders with numeric conversion', async () => {
      // Create test users and courier
      const courierUserResult = await db.insert(usersTable)
        .values(testUser)
        .returning()
        .execute();

      const customerUserResult = await db.insert(usersTable)
        .values(testCustomerUser)
        .returning()
        .execute();
      
      const courier = await createCourier({
        ...testCourierInput,
        user_id: courierUserResult[0].id
      });

      // Create test order assigned to courier
      const orderResult = await db.insert(ordersTable)
        .values({
          user_id: customerUserResult[0].id,
          courier_id: courier.id,
          total_amount: '99.99',
          status: 'processing',
          shipping_address: '123 Main St',
          shipping_city: 'Test City',
          shipping_state: 'TS',
          shipping_zip: '12345'
        })
        .returning()
        .execute();

      const result = await getCourierOrders(courier.id);
      expect(result).toHaveLength(1);
      expect(result[0].id).toEqual(orderResult[0].id);
      expect(result[0].courier_id).toEqual(courier.id);
      expect(typeof result[0].total_amount).toBe('number');
      expect(result[0].total_amount).toEqual(99.99);
    });
  });

  describe('assignOrderToCourier', () => {
    let courierUser: any;
    let customerUser: any;
    let courier: any;
    let testOrder: any;

    beforeEach(async () => {
      // Set up test data
      courierUser = (await db.insert(usersTable)
        .values(testUser)
        .returning()
        .execute())[0];

      customerUser = (await db.insert(usersTable)
        .values(testCustomerUser)
        .returning()
        .execute())[0];
      
      courier = await createCourier({
        ...testCourierInput,
        user_id: courierUser.id
      });

      // Create unassigned test order
      testOrder = (await db.insert(ordersTable)
        .values({
          user_id: customerUser.id,
          total_amount: '89.99',
          status: 'pending',
          shipping_address: '123 Main St',
          shipping_city: 'Test City',
          shipping_state: 'TS',
          shipping_zip: '12345'
        })
        .returning()
        .execute())[0];
    });

    it('should throw error for non-existent order', async () => {
      expect(assignOrderToCourier(999, courier.id)).rejects.toThrow(/order not found/i);
    });

    it('should throw error for non-existent courier', async () => {
      expect(assignOrderToCourier(testOrder.id, 999)).rejects.toThrow(/courier not found/i);
    });

    it('should throw error for already assigned order', async () => {
      // First assignment should succeed
      await assignOrderToCourier(testOrder.id, courier.id);

      // Second assignment should fail
      expect(assignOrderToCourier(testOrder.id, courier.id)).rejects.toThrow(/order already assigned/i);
    });

    it('should assign order to courier successfully', async () => {
      const result = await assignOrderToCourier(testOrder.id, courier.id);

      expect(result.id).toEqual(testOrder.id);
      expect(result.courier_id).toEqual(courier.id);
      expect(result.status).toEqual('processing');
      expect(result.tracking_number).toBeDefined();
      expect(result.tracking_number).toMatch(/^TRK\d+\d+$/);
      expect(typeof result.total_amount).toBe('number');
      expect(result.total_amount).toEqual(89.99);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should generate unique tracking numbers', async () => {
      // Create another order
      const secondOrder = (await db.insert(ordersTable)
        .values({
          user_id: customerUser.id,
          total_amount: '79.99',
          status: 'pending',
          shipping_address: '456 Oak St',
          shipping_city: 'Test City',
          shipping_state: 'TS',
          shipping_zip: '12345'
        })
        .returning()
        .execute())[0];

      const result1 = await assignOrderToCourier(testOrder.id, courier.id);
      const result2 = await assignOrderToCourier(secondOrder.id, courier.id);

      expect(result1.tracking_number).not.toEqual(result2.tracking_number);
      expect(result1.tracking_number).toMatch(/^TRK\d+\d+$/);
      expect(result2.tracking_number).toMatch(/^TRK\d+\d+$/);
    });
  });
});