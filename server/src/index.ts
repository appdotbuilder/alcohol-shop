import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schema types
import {
  registerUserInputSchema,
  loginInputSchema,
  createSupplierInputSchema,
  createCategoryInputSchema,
  createProductInputSchema,
  updateProductInputSchema,
  getProductsInputSchema,
  addToCartInputSchema,
  updateCartItemInputSchema,
  createOrderInputSchema,
  updateOrderStatusInputSchema,
  getOrdersInputSchema,
  createCourierInputSchema,
} from './schema';

// Import handlers
import { registerUser, loginUser, getCurrentUser } from './handlers/auth';
import { createCategory, getCategories, getCategoryById } from './handlers/categories';
import { createSupplier, getSuppliers, getSupplierById, verifySupplier } from './handlers/suppliers';
import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  getProductsBySupplier,
  updateProductStock,
} from './handlers/products';
import {
  getOrCreateCart,
  addToCart,
  getCartItems,
  updateCartItem,
  removeFromCart,
  clearCart,
  getCartTotal,
} from './handlers/cart';
import {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  getOrderItems,
  getUserOrders,
  getOrdersByStatus,
} from './handlers/orders';
import {
  createCourier,
  getCouriers,
  getAvailableCouriers,
  getCourierById,
  updateCourierAvailability,
  getCourierOrders,
  assignOrderToCourier,
} from './handlers/couriers';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Authentication routes
  registerUser: publicProcedure
    .input(registerUserInputSchema)
    .mutation(({ input }) => registerUser(input)),
  
  loginUser: publicProcedure
    .input(loginInputSchema)
    .mutation(({ input }) => loginUser(input)),
  
  getCurrentUser: publicProcedure
    .input(z.number())
    .query(({ input }) => getCurrentUser(input)),

  // Category routes
  createCategory: publicProcedure
    .input(createCategoryInputSchema)
    .mutation(({ input }) => createCategory(input)),
  
  getCategories: publicProcedure
    .query(() => getCategories()),
  
  getCategoryById: publicProcedure
    .input(z.number())
    .query(({ input }) => getCategoryById(input)),

  // Supplier routes
  createSupplier: publicProcedure
    .input(createSupplierInputSchema)
    .mutation(({ input }) => createSupplier(input)),
  
  getSuppliers: publicProcedure
    .query(() => getSuppliers()),
  
  getSupplierById: publicProcedure
    .input(z.number())
    .query(({ input }) => getSupplierById(input)),
  
  verifySupplier: publicProcedure
    .input(z.number())
    .mutation(({ input }) => verifySupplier(input)),

  // Product routes
  createProduct: publicProcedure
    .input(createProductInputSchema)
    .mutation(({ input }) => createProduct(input)),
  
  getProducts: publicProcedure
    .input(getProductsInputSchema)
    .query(({ input }) => getProducts(input)),
  
  getProductById: publicProcedure
    .input(z.number())
    .query(({ input }) => getProductById(input)),
  
  updateProduct: publicProcedure
    .input(updateProductInputSchema)
    .mutation(({ input }) => updateProduct(input)),
  
  getProductsBySupplier: publicProcedure
    .input(z.number())
    .query(({ input }) => getProductsBySupplier(input)),
  
  updateProductStock: publicProcedure
    .input(z.object({ productId: z.number(), quantity: z.number() }))
    .mutation(({ input }) => updateProductStock(input.productId, input.quantity)),

  // Cart routes
  getOrCreateCart: publicProcedure
    .input(z.number())
    .query(({ input }) => getOrCreateCart(input)),
  
  addToCart: publicProcedure
    .input(addToCartInputSchema)
    .mutation(({ input }) => addToCart(input)),
  
  getCartItems: publicProcedure
    .input(z.number())
    .query(({ input }) => getCartItems(input)),
  
  updateCartItem: publicProcedure
    .input(updateCartItemInputSchema)
    .mutation(({ input }) => updateCartItem(input)),
  
  removeFromCart: publicProcedure
    .input(z.number())
    .mutation(({ input }) => removeFromCart(input)),
  
  clearCart: publicProcedure
    .input(z.number())
    .mutation(({ input }) => clearCart(input)),
  
  getCartTotal: publicProcedure
    .input(z.number())
    .query(({ input }) => getCartTotal(input)),

  // Order routes
  createOrder: publicProcedure
    .input(createOrderInputSchema)
    .mutation(({ input }) => createOrder(input)),
  
  getOrders: publicProcedure
    .input(getOrdersInputSchema)
    .query(({ input }) => getOrders(input)),
  
  getOrderById: publicProcedure
    .input(z.number())
    .query(({ input }) => getOrderById(input)),
  
  updateOrderStatus: publicProcedure
    .input(updateOrderStatusInputSchema)
    .mutation(({ input }) => updateOrderStatus(input)),
  
  getOrderItems: publicProcedure
    .input(z.number())
    .query(({ input }) => getOrderItems(input)),
  
  getUserOrders: publicProcedure
    .input(z.number())
    .query(({ input }) => getUserOrders(input)),
  
  getOrdersByStatus: publicProcedure
    .input(z.string())
    .query(({ input }) => getOrdersByStatus(input)),

  // Courier routes
  createCourier: publicProcedure
    .input(createCourierInputSchema)
    .mutation(({ input }) => createCourier(input)),
  
  getCouriers: publicProcedure
    .query(() => getCouriers()),
  
  getAvailableCouriers: publicProcedure
    .input(z.string().optional())
    .query(({ input }) => getAvailableCouriers(input)),
  
  getCourierById: publicProcedure
    .input(z.number())
    .query(({ input }) => getCourierById(input)),
  
  updateCourierAvailability: publicProcedure
    .input(z.object({ courierId: z.number(), isAvailable: z.boolean() }))
    .mutation(({ input }) => updateCourierAvailability(input.courierId, input.isAvailable)),
  
  getCourierOrders: publicProcedure
    .input(z.number())
    .query(({ input }) => getCourierOrders(input)),
  
  assignOrderToCourier: publicProcedure
    .input(z.object({ orderId: z.number(), courierId: z.number() }))
    .mutation(({ input }) => assignOrderToCourier(input.orderId, input.courierId)),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();