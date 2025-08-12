import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { trpc } from '@/utils/trpc';
import { Plus, Package, Edit, Building, DollarSign, BarChart3 } from 'lucide-react';
import type { Product, Category, Supplier, CreateProductInput, UpdateProductInput } from '../../../server/src/schema';

interface SupplierDashboardProps {
  userId: number;
  categories: Category[];
}

export function SupplierDashboard({ userId, categories }: SupplierDashboardProps) {
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showSupplierSetup, setShowSupplierSetup] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load supplier and products data
  const loadSupplierData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Try to get supplier info
      const suppliers = await trpc.getSuppliers.query();
      const userSupplier = suppliers.find(s => s.user_id === userId);
      
      if (userSupplier) {
        setSupplier(userSupplier);
        // Load products for this supplier
        const supplierProducts = await trpc.getProductsBySupplier.query(userSupplier.id);
        setProducts(supplierProducts);
      } else {
        setShowSupplierSetup(true);
      }
    } catch (error) {
      console.error('Failed to load supplier data:', error);
      setMessage({ type: 'error', text: 'Failed to load supplier information.' });
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadSupplierData();
  }, [loadSupplierData]);

  const handleSupplierSetup = async (supplierData: any) => {
    try {
      const newSupplier = await trpc.createSupplier.mutate({
        user_id: userId,
        ...supplierData
      });
      setSupplier(newSupplier);
      setShowSupplierSetup(false);
      setMessage({ type: 'success', text: 'Supplier profile created successfully!' });
    } catch (error) {
      console.error('Failed to create supplier:', error);
      setMessage({ type: 'error', text: 'Failed to create supplier profile.' });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your dashboard...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">🏭 Supplier Dashboard</h1>
          {supplier && (
            <div className="flex items-center space-x-4">
              <Badge variant={supplier.is_verified ? 'default' : 'secondary'}>
                {supplier.is_verified ? '✓ Verified' : 'Pending Verification'}
              </Badge>
              <span className="text-gray-600">{supplier.company_name}</span>
            </div>
          )}
        </div>

        {supplier && (
          <Button onClick={() => setShowAddProduct(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Product
          </Button>
        )}
      </div>

      {/* Messages */}
      {message && (
        <Alert className={message.type === 'success' ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}>
          <AlertDescription className={message.type === 'success' ? 'text-green-700' : 'text-red-700'}>
            {message.text}
          </AlertDescription>
        </Alert>
      )}

      {supplier ? (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center space-x-4">
                  <div className="bg-purple-100 p-3 rounded-lg">
                    <Package className="h-6 w-6 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Products</p>
                    <p className="text-2xl font-bold">{products.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center space-x-4">
                  <div className="bg-green-100 p-3 rounded-lg">
                    <DollarSign className="h-6 w-6 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Value</p>
                    <p className="text-2xl font-bold">
                      ${products.reduce((sum, p) => sum + (p.price * p.stock_quantity), 0).toFixed(2)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center space-x-4">
                  <div className="bg-blue-100 p-3 rounded-lg">
                    <BarChart3 className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-600">Active Products</p>
                    <p className="text-2xl font-bold">
                      {products.filter(p => p.is_active && p.stock_quantity > 0).length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Products List */}
          <Card>
            <CardHeader>
              <CardTitle>Your Products</CardTitle>
            </CardHeader>
            <CardContent>
              {products.length === 0 ? (
                <div className="text-center py-12">
                  <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-600 mb-2">No products yet</h3>
                  <p className="text-gray-500 mb-4">Start by adding your first product to the catalog.</p>
                  <Button onClick={() => setShowAddProduct(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Your First Product
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {products.map((product) => (
                    <Card key={product.id} className="hover:shadow-lg transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="font-semibold line-clamp-1">{product.name}</h3>
                          <Badge variant={product.is_active ? 'default' : 'secondary'}>
                            {product.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                        
                        <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                          {product.description}
                        </p>
                        
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span>Price:</span>
                            <span className="font-semibold">${product.price.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Stock:</span>
                            <span className={product.stock_quantity > 0 ? 'text-green-600' : 'text-red-600'}>
                              {product.stock_quantity}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>ABV:</span>
                            <span>{product.alcohol_content}%</span>
                          </div>
                        </div>
                      </CardContent>
                      
                      <CardFooter className="p-4 pt-0">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => setEditingProduct(product)}
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Edit Product
                        </Button>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}

      {/* Add Product Modal */}
      {showAddProduct && supplier && (
        <ProductModal
          isOpen={showAddProduct}
          onClose={() => setShowAddProduct(false)}
          categories={categories}
          supplierId={supplier.id}
          onSuccess={(product) => {
            setProducts(prev => [...prev, product]);
            setShowAddProduct(false);
            setMessage({ type: 'success', text: 'Product added successfully!' });
          }}
        />
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <ProductModal
          isOpen={true}
          onClose={() => setEditingProduct(null)}
          categories={categories}
          supplierId={supplier!.id}
          product={editingProduct}
          onSuccess={(product) => {
            setProducts(prev => prev.map(p => p.id === product.id ? product : p));
            setEditingProduct(null);
            setMessage({ type: 'success', text: 'Product updated successfully!' });
          }}
        />
      )}

      {/* Supplier Setup Modal */}
      {showSupplierSetup && (
        <SupplierSetupModal
          isOpen={showSupplierSetup}
          onClose={() => setShowSupplierSetup(false)}
          onSuccess={handleSupplierSetup}
        />
      )}
    </div>
  );
}

// Product Modal Component
function ProductModal({
  isOpen,
  onClose,
  categories,
  supplierId,
  product,
  onSuccess
}: {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  supplierId: number;
  product?: Product;
  onSuccess: (product: Product) => void;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<CreateProductInput>({
    supplier_id: supplierId,
    category_id: product?.category_id || categories[0]?.id || 1,
    name: product?.name || '',
    description: product?.description || null,
    price: product?.price || 0,
    alcohol_content: product?.alcohol_content || 0,
    volume_ml: product?.volume_ml || 750,
    stock_quantity: product?.stock_quantity || 0,
    image_url: product?.image_url || null
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      if (product) {
        // Update existing product
        const updatedProduct = await trpc.updateProduct.mutate({
          id: product.id,
          ...formData
        });
        onSuccess(updatedProduct);
      } else {
        // Create new product
        const newProduct = await trpc.createProduct.mutate(formData);
        onSuccess(newProduct);
      }
    } catch (error) {
      console.error('Failed to save product:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {product ? 'Edit Product' : 'Add New Product'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            placeholder="Product name"
            value={formData.name}
            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
            required
          />

          <Select
            value={formData.category_id.toString()}
            onValueChange={(value) => setFormData(prev => ({ ...prev, category_id: parseInt(value) }))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id.toString()}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            placeholder="Description (optional)"
            value={formData.description || ''}
            onChange={(e) => setFormData(prev => ({ 
              ...prev, 
              description: e.target.value || null 
            }))}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              type="number"
              placeholder="Price"
              value={formData.price}
              onChange={(e) => setFormData(prev => ({ 
                ...prev, 
                price: parseFloat(e.target.value) || 0 
              }))}
              step="0.01"
              min="0"
              required
            />

            <Input
              type="number"
              placeholder="Stock quantity"
              value={formData.stock_quantity}
              onChange={(e) => setFormData(prev => ({ 
                ...prev, 
                stock_quantity: parseInt(e.target.value) || 0 
              }))}
              min="0"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              type="number"
              placeholder="Alcohol %"
              value={formData.alcohol_content}
              onChange={(e) => setFormData(prev => ({ 
                ...prev, 
                alcohol_content: parseFloat(e.target.value) || 0 
              }))}
              step="0.1"
              min="0"
              max="100"
              required
            />

            <Input
              type="number"
              placeholder="Volume (ml)"
              value={formData.volume_ml}
              onChange={(e) => setFormData(prev => ({ 
                ...prev, 
                volume_ml: parseInt(e.target.value) || 750 
              }))}
              min="1"
              required
            />
          </div>

          <Input
            placeholder="Image URL (optional)"
            value={formData.image_url || ''}
            onChange={(e) => setFormData(prev => ({ 
              ...prev, 
              image_url: e.target.value || null 
            }))}
          />

          <div className="flex space-x-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading} className="flex-1">
              {isLoading ? 'Saving...' : product ? 'Update' : 'Add Product'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Supplier Setup Modal Component  
function SupplierSetupModal({
  isOpen,
  onClose,
  onSuccess
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (data: any) => void;
}) {
  const [formData, setFormData] = useState({
    company_name: '',
    license_number: '',
    address: '',
    city: '',
    state: '',
    zip_code: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSuccess(formData);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Building className="h-5 w-5" />
            <span>Setup Supplier Profile</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            placeholder="Company Name"
            value={formData.company_name}
            onChange={(e) => setFormData(prev => ({ ...prev, company_name: e.target.value }))}
            required
          />

          <Input
            placeholder="License Number"
            value={formData.license_number}
            onChange={(e) => setFormData(prev => ({ ...prev, license_number: e.target.value }))}
            required
          />

          <Input
            placeholder="Street Address"
            value={formData.address}
            onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              placeholder="City"
              value={formData.city}
              onChange={(e) => setFormData(prev => ({ ...prev, city: e.target.value }))}
              required
            />
            <Input
              placeholder="State"
              value={formData.state}
              onChange={(e) => setFormData(prev => ({ ...prev, state: e.target.value }))}
              required
            />
          </div>

          <Input
            placeholder="ZIP Code"
            value={formData.zip_code}
            onChange={(e) => setFormData(prev => ({ ...prev, zip_code: e.target.value }))}
            required
          />

          <Button type="submit" className="w-full">
            Create Supplier Profile
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}