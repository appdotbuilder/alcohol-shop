import { db } from '../db';
import { suppliersTable, usersTable } from '../db/schema';
import { type CreateSupplierInput, type Supplier } from '../schema';
import { eq } from 'drizzle-orm';

export async function createSupplier(input: CreateSupplierInput): Promise<Supplier> {
  try {
    // Verify the user exists and has supplier role
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error('User not found');
    }

    if (user[0].role !== 'supplier') {
      throw new Error('User must have supplier role');
    }

    // Check if user already has a supplier profile
    const existingSupplier = await db.select()
      .from(suppliersTable)
      .where(eq(suppliersTable.user_id, input.user_id))
      .execute();

    if (existingSupplier.length > 0) {
      throw new Error('User already has a supplier profile');
    }

    // Check for unique license number
    const existingLicense = await db.select()
      .from(suppliersTable)
      .where(eq(suppliersTable.license_number, input.license_number))
      .execute();

    if (existingLicense.length > 0) {
      throw new Error('License number already exists');
    }

    // Create supplier record
    const result = await db.insert(suppliersTable)
      .values({
        user_id: input.user_id,
        company_name: input.company_name,
        license_number: input.license_number,
        address: input.address,
        city: input.city,
        state: input.state,
        zip_code: input.zip_code,
        is_verified: false // New suppliers start unverified
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Supplier creation failed:', error);
    throw error;
  }
}

export async function getSuppliers(): Promise<Supplier[]> {
  try {
    // Fetch all verified suppliers for public browsing
    const result = await db.select()
      .from(suppliersTable)
      .where(eq(suppliersTable.is_verified, true))
      .execute();

    return result;
  } catch (error) {
    console.error('Failed to fetch suppliers:', error);
    throw error;
  }
}

export async function getSupplierById(id: number): Promise<Supplier | null> {
  try {
    const result = await db.select()
      .from(suppliersTable)
      .where(eq(suppliersTable.id, id))
      .execute();

    return result.length > 0 ? result[0] : null;
  } catch (error) {
    console.error('Failed to fetch supplier by ID:', error);
    throw error;
  }
}

export async function verifySupplier(supplierId: number): Promise<Supplier> {
  try {
    // Check if supplier exists
    const existingSupplier = await db.select()
      .from(suppliersTable)
      .where(eq(suppliersTable.id, supplierId))
      .execute();

    if (existingSupplier.length === 0) {
      throw new Error('Supplier not found');
    }

    // Update verification status
    const result = await db.update(suppliersTable)
      .set({
        is_verified: true,
        updated_at: new Date()
      })
      .where(eq(suppliersTable.id, supplierId))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Supplier verification failed:', error);
    throw error;
  }
}