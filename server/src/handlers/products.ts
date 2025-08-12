import { db } from '../db';
import { productsTable, suppliersTable, categoriesTable } from '../db/schema';
import { type CreateProductInput, type UpdateProductInput, type GetProductsInput, type Product } from '../schema';
import { eq, and, or, ilike, gte, lte, desc, SQL } from 'drizzle-orm';

export async function createProduct(input: CreateProductInput): Promise<Product> {
  try {
    // Verify supplier exists
    const supplier = await db.select()
      .from(suppliersTable)
      .where(eq(suppliersTable.id, input.supplier_id))
      .execute();

    if (supplier.length === 0) {
      throw new Error('Supplier not found');
    }

    // Verify category exists
    const category = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, input.category_id))
      .execute();

    if (category.length === 0) {
      throw new Error('Category not found');
    }

    // Insert product record with numeric conversions
    const result = await db.insert(productsTable)
      .values({
        supplier_id: input.supplier_id,
        category_id: input.category_id,
        name: input.name,
        description: input.description,
        price: input.price.toString(), // Convert number to string for numeric column
        alcohol_content: input.alcohol_content.toString(), // Convert number to string for numeric column
        volume_ml: input.volume_ml,
        stock_quantity: input.stock_quantity,
        image_url: input.image_url
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const product = result[0];
    return {
      ...product,
      price: parseFloat(product.price),
      alcohol_content: parseFloat(product.alcohol_content)
    };
  } catch (error) {
    console.error('Product creation failed:', error);
    throw error;
  }
}

export async function getProducts(input: GetProductsInput): Promise<{ products: Product[]; total: number }> {
  try {
    const offset = (input.page - 1) * input.limit;
    
    // Build conditions
    const conditions: SQL<unknown>[] = [];

    // Filter by active products only
    conditions.push(eq(productsTable.is_active, true));

    if (input.category_id !== undefined) {
      conditions.push(eq(productsTable.category_id, input.category_id));
    }

    if (input.supplier_id !== undefined) {
      conditions.push(eq(productsTable.supplier_id, input.supplier_id));
    }

    if (input.search) {
      conditions.push(
        or(
          ilike(productsTable.name, `%${input.search}%`),
          ilike(productsTable.description, `%${input.search}%`)
        )!
      );
    }

    // Build final where condition
    const whereCondition = conditions.length === 1 ? conditions[0] : and(...conditions);

    // Execute main query with all conditions applied at once
    const results = await db.select()
      .from(productsTable)
      .where(whereCondition)
      .orderBy(desc(productsTable.created_at))
      .limit(input.limit)
      .offset(offset)
      .execute();

    // Convert numeric fields
    const products = results.map(product => ({
      ...product,
      price: parseFloat(product.price),
      alcohol_content: parseFloat(product.alcohol_content)
    }));

    // Get total count for pagination using the same conditions
    const totalResults = await db.select()
      .from(productsTable)
      .where(whereCondition)
      .execute();
    const total = totalResults.length;

    return { products, total };
  } catch (error) {
    console.error('Get products failed:', error);
    throw error;
  }
}

export async function getProductById(id: number): Promise<Product | null> {
  try {
    const results = await db.select()
      .from(productsTable)
      .where(and(eq(productsTable.id, id), eq(productsTable.is_active, true)))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const product = results[0];
    return {
      ...product,
      price: parseFloat(product.price),
      alcohol_content: parseFloat(product.alcohol_content)
    };
  } catch (error) {
    console.error('Get product by ID failed:', error);
    throw error;
  }
}

export async function updateProduct(input: UpdateProductInput): Promise<Product> {
  try {
    // Check if product exists
    const existingProduct = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, input.id))
      .execute();

    if (existingProduct.length === 0) {
      throw new Error('Product not found');
    }

    // Build update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.name !== undefined) {
      updateData.name = input.name;
    }
    if (input.description !== undefined) {
      updateData.description = input.description;
    }
    if (input.price !== undefined) {
      updateData.price = input.price.toString(); // Convert number to string
    }
    if (input.alcohol_content !== undefined) {
      updateData.alcohol_content = input.alcohol_content.toString(); // Convert number to string
    }
    if (input.volume_ml !== undefined) {
      updateData.volume_ml = input.volume_ml;
    }
    if (input.stock_quantity !== undefined) {
      updateData.stock_quantity = input.stock_quantity;
    }
    if (input.image_url !== undefined) {
      updateData.image_url = input.image_url;
    }
    if (input.is_active !== undefined) {
      updateData.is_active = input.is_active;
    }

    const result = await db.update(productsTable)
      .set(updateData)
      .where(eq(productsTable.id, input.id))
      .returning()
      .execute();

    const product = result[0];
    return {
      ...product,
      price: parseFloat(product.price),
      alcohol_content: parseFloat(product.alcohol_content)
    };
  } catch (error) {
    console.error('Product update failed:', error);
    throw error;
  }
}

export async function getProductsBySupplier(supplierId: number): Promise<Product[]> {
  try {
    const results = await db.select()
      .from(productsTable)
      .where(and(eq(productsTable.supplier_id, supplierId), eq(productsTable.is_active, true)))
      .orderBy(desc(productsTable.created_at))
      .execute();

    return results.map(product => ({
      ...product,
      price: parseFloat(product.price),
      alcohol_content: parseFloat(product.alcohol_content)
    }));
  } catch (error) {
    console.error('Get products by supplier failed:', error);
    throw error;
  }
}

export async function updateProductStock(productId: number, quantity: number): Promise<Product> {
  try {
    // Check if product exists
    const existingProduct = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, productId))
      .execute();

    if (existingProduct.length === 0) {
      throw new Error('Product not found');
    }

    const result = await db.update(productsTable)
      .set({
        stock_quantity: quantity,
        updated_at: new Date()
      })
      .where(eq(productsTable.id, productId))
      .returning()
      .execute();

    const product = result[0];
    return {
      ...product,
      price: parseFloat(product.price),
      alcohol_content: parseFloat(product.alcohol_content)
    };
  } catch (error) {
    console.error('Product stock update failed:', error);
    throw error;
  }
}