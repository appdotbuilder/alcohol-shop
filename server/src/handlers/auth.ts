import { db } from '../db';
import { usersTable } from '../db/schema';
import { type RegisterUserInput, type LoginInput, type User } from '../schema';
import { eq } from 'drizzle-orm';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';

// JWT secret - in production this should be from environment variables
const JWT_SECRET = process.env['JWT_SECRET'] || 'your-secret-key';

// Simple password hashing using Node.js crypto
function hashPassword(password: string, salt: string): string {
  return createHash('sha256').update(password + salt).digest('hex');
}

function generateSalt(): string {
  return randomBytes(16).toString('hex');
}

function verifyPassword(password: string, hash: string, salt: string): boolean {
  const hashedInput = hashPassword(password, salt);
  const hashBuffer = Buffer.from(hash, 'hex');
  const inputBuffer = Buffer.from(hashedInput, 'hex');
  
  if (hashBuffer.length !== inputBuffer.length) {
    return false;
  }
  
  return timingSafeEqual(hashBuffer, inputBuffer);
}

// Simple JWT implementation using Node.js crypto
function createJWT(payload: any, secret: string, expiresIn: string = '24h'): string {
  const header = {
    alg: 'HS256',
    typ: 'JWT'
  };
  
  const now = Math.floor(Date.now() / 1000);
  const exp = now + (24 * 60 * 60); // 24 hours in seconds
  
  const jwtPayload = {
    ...payload,
    iat: now,
    exp: exp
  };
  
  const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
  const encodedPayload = Buffer.from(JSON.stringify(jwtPayload)).toString('base64url');
  
  const signature = createHash('sha256')
    .update(`${encodedHeader}.${encodedPayload}.${secret}`)
    .digest('base64url');
  
  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

function verifyJWT(token: string, secret: string): any {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format');
  }
  
  const [encodedHeader, encodedPayload, signature] = parts;
  
  // Verify signature
  const expectedSignature = createHash('sha256')
    .update(`${encodedHeader}.${encodedPayload}.${secret}`)
    .digest('base64url');
  
  if (signature !== expectedSignature) {
    throw new Error('Invalid token signature');
  }
  
  // Decode payload
  const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString());
  
  // Check expiration
  if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
    throw new Error('Token expired');
  }
  
  return payload;
}

export async function registerUser(input: RegisterUserInput): Promise<User> {
  try {
    // Check if user with this email already exists
    const existingUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (existingUser.length > 0) {
      throw new Error('User with this email already exists');
    }

    // Generate salt and hash the password
    const salt = generateSalt();
    const password_hash = `${salt}:${hashPassword(input.password, salt)}`;

    // Insert the new user
    const result = await db.insert(usersTable)
      .values({
        email: input.email,
        password_hash,
        first_name: input.first_name,
        last_name: input.last_name,
        phone: input.phone,
        role: input.role
      })
      .returning()
      .execute();

    const user = result[0];
    
    // Return user without password hash
    const { password_hash: _, ...userWithoutPassword } = user;
    return userWithoutPassword as User;
  } catch (error) {
    console.error('User registration failed:', error);
    throw error;
  }
}

export async function loginUser(input: LoginInput): Promise<{ user: User; token: string }> {
  try {
    // Find user by email
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (users.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = users[0];

    // Check if user is active
    if (!user.is_active) {
      throw new Error('Account is deactivated');
    }

    // Verify password
    const [salt, hash] = user.password_hash.split(':');
    const isPasswordValid = verifyPassword(input.password, hash, salt);
    if (!isPasswordValid) {
      throw new Error('Invalid email or password');
    }

    // Generate JWT token
    const token = createJWT(
      { userId: user.id, email: user.email, role: user.role },
      JWT_SECRET
    );

    // Return user without password hash and token
    const { password_hash: _, ...userWithoutPassword } = user;
    return {
      user: userWithoutPassword as User,
      token
    };
  } catch (error) {
    console.error('User login failed:', error);
    throw error;
  }
}

export async function getCurrentUser(userId: number): Promise<User | null> {
  try {
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    if (users.length === 0) {
      return null;
    }

    const user = users[0];

    // Check if user is active
    if (!user.is_active) {
      return null;
    }

    // Return user without password hash
    const { password_hash: _, ...userWithoutPassword } = user;
    return userWithoutPassword as User;
  } catch (error) {
    console.error('Get current user failed:', error);
    throw error;
  }
}