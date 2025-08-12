import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type RegisterUserInput, type LoginInput } from '../schema';
import { registerUser, loginUser, getCurrentUser } from '../handlers/auth';
import { eq } from 'drizzle-orm';
import { createHash } from 'crypto';

// Test input data
const testRegisterInput: RegisterUserInput = {
  email: 'test@example.com',
  password: 'password123',
  first_name: 'John',
  last_name: 'Doe',
  phone: '+1234567890',
  role: 'customer'
};

const testLoginInput: LoginInput = {
  email: 'test@example.com',
  password: 'password123'
};

// Helper function to verify password hash (matching the implementation)
function verifyPasswordHash(password: string, storedHash: string): boolean {
  const [salt, hash] = storedHash.split(':');
  const expectedHash = createHash('sha256').update(password + salt).digest('hex');
  return hash === expectedHash;
}

// Helper function to decode JWT payload (simple implementation for testing)
function decodeJWTPayload(token: string): any {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format');
  }
  return JSON.parse(Buffer.from(parts[1], 'base64url').toString());
}

describe('auth handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('registerUser', () => {
    it('should register a new user successfully', async () => {
      const result = await registerUser(testRegisterInput);

      // Verify returned user data
      expect(result.email).toEqual('test@example.com');
      expect(result.first_name).toEqual('John');
      expect(result.last_name).toEqual('Doe');
      expect(result.phone).toEqual('+1234567890');
      expect(result.role).toEqual('customer');
      expect(result.is_active).toEqual(true);
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);

      // Verify password_hash is not returned
      expect((result as any).password_hash).toBeUndefined();
    });

    it('should hash the password correctly', async () => {
      await registerUser(testRegisterInput);

      // Query database directly to check password hash
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.email, 'test@example.com'))
        .execute();

      expect(users).toHaveLength(1);
      const user = users[0];
      
      // Verify password was hashed (not stored in plain text)
      expect(user.password_hash).not.toEqual('password123');
      expect(user.password_hash.length).toBeGreaterThan(10);
      expect(user.password_hash).toContain(':'); // Should contain salt separator

      // Verify hash can be validated
      const isValid = verifyPasswordHash('password123', user.password_hash);
      expect(isValid).toBe(true);
    });

    it('should save user to database', async () => {
      const result = await registerUser(testRegisterInput);

      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, result.id))
        .execute();

      expect(users).toHaveLength(1);
      expect(users[0].email).toEqual('test@example.com');
      expect(users[0].first_name).toEqual('John');
      expect(users[0].last_name).toEqual('Doe');
      expect(users[0].role).toEqual('customer');
      expect(users[0].is_active).toEqual(true);
    });

    it('should throw error for duplicate email', async () => {
      // Register first user
      await registerUser(testRegisterInput);

      // Try to register another user with same email
      await expect(registerUser(testRegisterInput)).rejects.toThrow(/already exists/i);
    });

    it('should handle all user roles correctly', async () => {
      const roles: Array<'customer' | 'supplier' | 'courier'> = ['customer', 'supplier', 'courier'];

      for (const role of roles) {
        const input = {
          ...testRegisterInput,
          email: `${role}@example.com`,
          role
        };

        const result = await registerUser(input);
        expect(result.role).toEqual(role);
      }
    });

    it('should handle nullable phone field', async () => {
      const inputWithoutPhone = {
        ...testRegisterInput,
        phone: null
      };

      const result = await registerUser(inputWithoutPhone);
      expect(result.phone).toBeNull();
    });
  });

  describe('loginUser', () => {
    beforeEach(async () => {
      // Create a user for login tests
      await registerUser(testRegisterInput);
    });

    it('should login user with correct credentials', async () => {
      const result = await loginUser(testLoginInput);

      // Verify user data
      expect(result.user.email).toEqual('test@example.com');
      expect(result.user.first_name).toEqual('John');
      expect(result.user.last_name).toEqual('Doe');
      expect(result.user.role).toEqual('customer');
      expect((result.user as any).password_hash).toBeUndefined();

      // Verify token
      expect(result.token).toBeDefined();
      expect(typeof result.token).toBe('string');
      expect(result.token.length).toBeGreaterThan(10);
    });

    it('should generate valid JWT token', async () => {
      const result = await loginUser(testLoginInput);

      // Decode token to verify contents
      const decoded = decodeJWTPayload(result.token);

      expect(decoded.userId).toBeDefined();
      expect(decoded.email).toEqual('test@example.com');
      expect(decoded.role).toEqual('customer');
      expect(decoded.exp).toBeDefined(); // Expiry time
      expect(decoded.iat).toBeDefined(); // Issued at time
    });

    it('should throw error for non-existent user', async () => {
      const invalidInput = {
        email: 'nonexistent@example.com',
        password: 'password123'
      };

      await expect(loginUser(invalidInput)).rejects.toThrow(/invalid email or password/i);
    });

    it('should throw error for incorrect password', async () => {
      const invalidInput = {
        email: 'test@example.com',
        password: 'wrongpassword'
      };

      await expect(loginUser(invalidInput)).rejects.toThrow(/invalid email or password/i);
    });

    it('should throw error for deactivated user', async () => {
      // Deactivate the user
      await db.update(usersTable)
        .set({ is_active: false })
        .where(eq(usersTable.email, 'test@example.com'))
        .execute();

      await expect(loginUser(testLoginInput)).rejects.toThrow(/deactivated/i);
    });
  });

  describe('getCurrentUser', () => {
    let userId: number;

    beforeEach(async () => {
      // Create a user and get their ID
      const user = await registerUser(testRegisterInput);
      userId = user.id;
    });

    it('should return user data for valid user ID', async () => {
      const result = await getCurrentUser(userId);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(userId);
      expect(result!.email).toEqual('test@example.com');
      expect(result!.first_name).toEqual('John');
      expect(result!.last_name).toEqual('Doe');
      expect(result!.role).toEqual('customer');
      expect((result as any).password_hash).toBeUndefined();
    });

    it('should return null for non-existent user ID', async () => {
      const result = await getCurrentUser(99999);
      expect(result).toBeNull();
    });

    it('should return null for deactivated user', async () => {
      // Deactivate the user
      await db.update(usersTable)
        .set({ is_active: false })
        .where(eq(usersTable.id, userId))
        .execute();

      const result = await getCurrentUser(userId);
      expect(result).toBeNull();
    });

    it('should handle invalid user IDs gracefully', async () => {
      // Test with invalid user ID - should return null, not throw
      const result = await getCurrentUser(-1);
      expect(result).toBeNull();
    });
  });

  describe('security considerations', () => {
    it('should never return password hash in user objects', async () => {
      const testInput = { ...testRegisterInput, email: 'security-test@example.com' };
      const registeredUser = await registerUser(testInput);
      const loginResult = await loginUser({ email: testInput.email, password: testInput.password });
      const currentUser = await getCurrentUser(registeredUser.id);

      // Check all user objects don't contain password_hash
      expect((registeredUser as any).password_hash).toBeUndefined();
      expect((loginResult.user as any).password_hash).toBeUndefined();
      expect((currentUser as any)?.password_hash).toBeUndefined();
    });

    it('should use different hashes for same password', async () => {
      const input1 = { ...testRegisterInput, email: 'user1@example.com' };
      const input2 = { ...testRegisterInput, email: 'user2@example.com' };

      await registerUser(input1);
      await registerUser(input2);

      // Get both users from database
      const users = await db.select()
        .from(usersTable)
        .execute();

      expect(users).toHaveLength(2);
      // Even with same password, hashes should be different due to salt
      expect(users[0].password_hash).not.toEqual(users[1].password_hash);
    });

    it('should generate unique salts for each user', async () => {
      const input1 = { ...testRegisterInput, email: 'user1@example.com' };
      const input2 = { ...testRegisterInput, email: 'user2@example.com' };

      await registerUser(input1);
      await registerUser(input2);

      // Get both users from database
      const users = await db.select()
        .from(usersTable)
        .execute();

      expect(users).toHaveLength(2);
      
      // Extract salts from password hashes
      const salt1 = users[0].password_hash.split(':')[0];
      const salt2 = users[1].password_hash.split(':')[0];
      
      // Salts should be different
      expect(salt1).not.toEqual(salt2);
      expect(salt1.length).toBeGreaterThan(10);
      expect(salt2.length).toBeGreaterThan(10);
    });

    it('should create valid JWT token structure', async () => {
      // Create a fresh user for this test
      const testInput = { ...testRegisterInput, email: 'jwt-test@example.com' };
      await registerUser(testInput);
      const loginResult = await loginUser({ email: testInput.email, password: testInput.password });
      const token = loginResult.token;

      // JWT should have 3 parts separated by dots
      const parts = token.split('.');
      expect(parts).toHaveLength(3);

      // Each part should be base64url encoded
      parts.forEach(part => {
        expect(part.length).toBeGreaterThan(0);
        // Should not contain regular base64 padding characters
        expect(part).not.toContain('=');
      });
    });
  });
});