import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { suppliersTable, usersTable } from '../db/schema';
import { type CreateSupplierInput } from '../schema';
import { createSupplier, getSuppliers, getSupplierById, verifySupplier } from '../handlers/suppliers';
import { eq } from 'drizzle-orm';

// Test user data
const testUser = {
  email: 'supplier@test.com',
  password_hash: 'hashedpassword',
  first_name: 'John',
  last_name: 'Doe',
  phone: '+1234567890',
  role: 'supplier' as const,
  is_active: true
};

const testCustomerUser = {
  email: 'customer@test.com',
  password_hash: 'hashedpassword',
  first_name: 'Jane',
  last_name: 'Smith',
  phone: '+1234567891',
  role: 'customer' as const,
  is_active: true
};

// Test supplier input
const testSupplierInput: CreateSupplierInput = {
  user_id: 1, // Will be set after user creation
  company_name: 'Test Liquor Company',
  license_number: 'LIC123456',
  address: '123 Main Street',
  city: 'Test City',
  state: 'Test State',
  zip_code: '12345'
};

describe('createSupplier', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a supplier profile', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const supplierInput = {
      ...testSupplierInput,
      user_id: userResult[0].id
    };

    const result = await createSupplier(supplierInput);

    // Verify returned data
    expect(result.user_id).toEqual(userResult[0].id);
    expect(result.company_name).toEqual('Test Liquor Company');
    expect(result.license_number).toEqual('LIC123456');
    expect(result.address).toEqual('123 Main Street');
    expect(result.city).toEqual('Test City');
    expect(result.state).toEqual('Test State');
    expect(result.zip_code).toEqual('12345');
    expect(result.is_verified).toEqual(false);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save supplier to database', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const supplierInput = {
      ...testSupplierInput,
      user_id: userResult[0].id
    };

    const result = await createSupplier(supplierInput);

    // Verify in database
    const suppliers = await db.select()
      .from(suppliersTable)
      .where(eq(suppliersTable.id, result.id))
      .execute();

    expect(suppliers).toHaveLength(1);
    expect(suppliers[0].company_name).toEqual('Test Liquor Company');
    expect(suppliers[0].license_number).toEqual('LIC123456');
    expect(suppliers[0].is_verified).toEqual(false);
  });

  it('should throw error if user not found', async () => {
    const supplierInput = {
      ...testSupplierInput,
      user_id: 999 // Non-existent user
    };

    expect(createSupplier(supplierInput)).rejects.toThrow(/user not found/i);
  });

  it('should throw error if user is not supplier role', async () => {
    // Create customer user
    const userResult = await db.insert(usersTable)
      .values(testCustomerUser)
      .returning()
      .execute();

    const supplierInput = {
      ...testSupplierInput,
      user_id: userResult[0].id
    };

    expect(createSupplier(supplierInput)).rejects.toThrow(/supplier role/i);
  });

  it('should throw error if user already has supplier profile', async () => {
    // Create user and supplier
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const supplierInput = {
      ...testSupplierInput,
      user_id: userResult[0].id
    };

    await createSupplier(supplierInput);

    // Try to create another supplier profile for same user
    const duplicateInput = {
      ...testSupplierInput,
      user_id: userResult[0].id,
      company_name: 'Another Company',
      license_number: 'LIC789'
    };

    expect(createSupplier(duplicateInput)).rejects.toThrow(/already has a supplier profile/i);
  });

  it('should throw error if license number already exists', async () => {
    // Create two users
    const user1Result = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const user2Result = await db.insert(usersTable)
      .values({
        ...testUser,
        email: 'supplier2@test.com'
      })
      .returning()
      .execute();

    // Create first supplier
    const supplier1Input = {
      ...testSupplierInput,
      user_id: user1Result[0].id
    };
    await createSupplier(supplier1Input);

    // Try to create second supplier with same license
    const supplier2Input = {
      ...testSupplierInput,
      user_id: user2Result[0].id,
      company_name: 'Different Company'
    };

    expect(createSupplier(supplier2Input)).rejects.toThrow(/license number already exists/i);
  });
});

describe('getSuppliers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return only verified suppliers', async () => {
    // Create users
    const user1Result = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const user2Result = await db.insert(usersTable)
      .values({
        ...testUser,
        email: 'supplier2@test.com'
      })
      .returning()
      .execute();

    // Create unverified supplier
    await db.insert(suppliersTable)
      .values({
        ...testSupplierInput,
        user_id: user1Result[0].id,
        is_verified: false
      })
      .execute();

    // Create verified supplier
    await db.insert(suppliersTable)
      .values({
        ...testSupplierInput,
        user_id: user2Result[0].id,
        company_name: 'Verified Company',
        license_number: 'LIC789',
        is_verified: true
      })
      .execute();

    const result = await getSuppliers();

    expect(result).toHaveLength(1);
    expect(result[0].company_name).toEqual('Verified Company');
    expect(result[0].is_verified).toEqual(true);
  });

  it('should return empty array when no verified suppliers', async () => {
    // Create user and unverified supplier
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    await db.insert(suppliersTable)
      .values({
        ...testSupplierInput,
        user_id: userResult[0].id,
        is_verified: false
      })
      .execute();

    const result = await getSuppliers();

    expect(result).toHaveLength(0);
  });
});

describe('getSupplierById', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return supplier by ID', async () => {
    // Create user and supplier
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const supplierResult = await db.insert(suppliersTable)
      .values({
        ...testSupplierInput,
        user_id: userResult[0].id
      })
      .returning()
      .execute();

    const result = await getSupplierById(supplierResult[0].id);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(supplierResult[0].id);
    expect(result!.company_name).toEqual('Test Liquor Company');
    expect(result!.license_number).toEqual('LIC123456');
  });

  it('should return null if supplier not found', async () => {
    const result = await getSupplierById(999);

    expect(result).toBeNull();
  });
});

describe('verifySupplier', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should verify supplier and update status', async () => {
    // Create user and unverified supplier
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const supplierResult = await db.insert(suppliersTable)
      .values({
        ...testSupplierInput,
        user_id: userResult[0].id,
        is_verified: false
      })
      .returning()
      .execute();

    const result = await verifySupplier(supplierResult[0].id);

    expect(result.is_verified).toEqual(true);
    expect(result.id).toEqual(supplierResult[0].id);
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify in database
    const dbSupplier = await db.select()
      .from(suppliersTable)
      .where(eq(suppliersTable.id, supplierResult[0].id))
      .execute();

    expect(dbSupplier[0].is_verified).toEqual(true);
  });

  it('should throw error if supplier not found', async () => {
    expect(verifySupplier(999)).rejects.toThrow(/supplier not found/i);
  });

  it('should handle already verified supplier', async () => {
    // Create user and verified supplier
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const supplierResult = await db.insert(suppliersTable)
      .values({
        ...testSupplierInput,
        user_id: userResult[0].id,
        is_verified: true
      })
      .returning()
      .execute();

    const result = await verifySupplier(supplierResult[0].id);

    expect(result.is_verified).toEqual(true);
    expect(result.id).toEqual(supplierResult[0].id);
  });
});