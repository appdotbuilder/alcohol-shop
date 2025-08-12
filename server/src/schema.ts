import { z } from 'zod';

// User role enum
export const userRoleSchema = z.enum(['customer', 'supplier', 'courier']);
export type UserRole = z.infer<typeof userRoleSchema>;

// User schema
export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  password_hash: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  phone: z.string().nullable(),
  role: userRoleSchema,
  is_active: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Category schema
export const categorySchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  created_at: z.coerce.date()
});

export type Category = z.infer<typeof categorySchema>;

// Supplier schema
export const supplierSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  company_name: z.string(),
  license_number: z.string(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  zip_code: z.string(),
  is_verified: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Supplier = z.infer<typeof supplierSchema>;

// Product schema
export const productSchema = z.object({
  id: z.number(),
  supplier_id: z.number(),
  category_id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  price: z.number(),
  alcohol_content: z.number(),
  volume_ml: z.number().int(),
  stock_quantity: z.number().int(),
  image_url: z.string().nullable(),
  is_active: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Product = z.infer<typeof productSchema>;

// Cart schema
export const cartSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Cart = z.infer<typeof cartSchema>;

// Cart item schema
export const cartItemSchema = z.object({
  id: z.number(),
  cart_id: z.number(),
  product_id: z.number(),
  quantity: z.number().int(),
  created_at: z.coerce.date()
});

export type CartItem = z.infer<typeof cartItemSchema>;

// Order status enum
export const orderStatusSchema = z.enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

// Order schema
export const orderSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  courier_id: z.number().nullable(),
  total_amount: z.number(),
  status: orderStatusSchema,
  shipping_address: z.string(),
  shipping_city: z.string(),
  shipping_state: z.string(),
  shipping_zip: z.string(),
  order_date: z.coerce.date(),
  delivery_date: z.coerce.date().nullable(),
  tracking_number: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Order = z.infer<typeof orderSchema>;

// Order item schema
export const orderItemSchema = z.object({
  id: z.number(),
  order_id: z.number(),
  product_id: z.number(),
  quantity: z.number().int(),
  price_at_time: z.number(),
  created_at: z.coerce.date()
});

export type OrderItem = z.infer<typeof orderItemSchema>;

// Courier schema
export const courierSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  vehicle_type: z.string(),
  license_plate: z.string(),
  service_area: z.string(),
  is_available: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Courier = z.infer<typeof courierSchema>;

// Input schemas for authentication
export const registerUserInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  first_name: z.string(),
  last_name: z.string(),
  phone: z.string().nullable(),
  role: userRoleSchema
});

export type RegisterUserInput = z.infer<typeof registerUserInputSchema>;

export const loginInputSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

export type LoginInput = z.infer<typeof loginInputSchema>;

// Input schemas for suppliers
export const createSupplierInputSchema = z.object({
  user_id: z.number(),
  company_name: z.string(),
  license_number: z.string(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  zip_code: z.string()
});

export type CreateSupplierInput = z.infer<typeof createSupplierInputSchema>;

// Input schemas for categories
export const createCategoryInputSchema = z.object({
  name: z.string(),
  description: z.string().nullable()
});

export type CreateCategoryInput = z.infer<typeof createCategoryInputSchema>;

// Input schemas for products
export const createProductInputSchema = z.object({
  supplier_id: z.number(),
  category_id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  price: z.number().positive(),
  alcohol_content: z.number().min(0).max(100),
  volume_ml: z.number().int().positive(),
  stock_quantity: z.number().int().nonnegative(),
  image_url: z.string().nullable()
});

export type CreateProductInput = z.infer<typeof createProductInputSchema>;

export const updateProductInputSchema = z.object({
  id: z.number(),
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  price: z.number().positive().optional(),
  alcohol_content: z.number().min(0).max(100).optional(),
  volume_ml: z.number().int().positive().optional(),
  stock_quantity: z.number().int().nonnegative().optional(),
  image_url: z.string().nullable().optional(),
  is_active: z.boolean().optional()
});

export type UpdateProductInput = z.infer<typeof updateProductInputSchema>;

// Input schemas for cart operations
export const addToCartInputSchema = z.object({
  user_id: z.number(),
  product_id: z.number(),
  quantity: z.number().int().positive()
});

export type AddToCartInput = z.infer<typeof addToCartInputSchema>;

export const updateCartItemInputSchema = z.object({
  cart_item_id: z.number(),
  quantity: z.number().int().positive()
});

export type UpdateCartItemInput = z.infer<typeof updateCartItemInputSchema>;

// Input schemas for orders
export const createOrderInputSchema = z.object({
  user_id: z.number(),
  shipping_address: z.string(),
  shipping_city: z.string(),
  shipping_state: z.string(),
  shipping_zip: z.string()
});

export type CreateOrderInput = z.infer<typeof createOrderInputSchema>;

export const updateOrderStatusInputSchema = z.object({
  order_id: z.number(),
  status: orderStatusSchema,
  courier_id: z.number().nullable().optional(),
  tracking_number: z.string().nullable().optional()
});

export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusInputSchema>;

// Input schemas for couriers
export const createCourierInputSchema = z.object({
  user_id: z.number(),
  vehicle_type: z.string(),
  license_plate: z.string(),
  service_area: z.string()
});

export type CreateCourierInput = z.infer<typeof createCourierInputSchema>;

// Query schemas
export const getProductsInputSchema = z.object({
  category_id: z.number().optional(),
  supplier_id: z.number().optional(),
  search: z.string().optional(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(20)
});

export type GetProductsInput = z.infer<typeof getProductsInputSchema>;

export const getOrdersInputSchema = z.object({
  user_id: z.number().optional(),
  status: orderStatusSchema.optional(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(20)
});

export type GetOrdersInput = z.infer<typeof getOrdersInputSchema>;