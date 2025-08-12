import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { trpc } from '@/utils/trpc';
import { Search, ShoppingCart, Filter, Wine, Percent } from 'lucide-react';
import type { Product, Category, User as UserType, GetProductsInput } from '../../../server/src/schema';

interface ProductCatalogProps {
  categories: Category[];
  currentUser: UserType | null;
  onCartUpdate: () => void;
}

export function ProductCatalog({ categories, currentUser, onCartUpdate }: ProductCatalogProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [addingToCart, setAddingToCart] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const filters: GetProductsInput = {
        page: currentPage,
        limit: 12
      };

      if (searchQuery.trim()) {
        filters.search = searchQuery.trim();
      }

      if (selectedCategory !== 'all') {
        filters.category_id = parseInt(selectedCategory);
      }

      const result = await trpc.getProducts.query(filters);
      // STUB: Handle case where API returns empty data for demo
      if (result.products.length === 0 && !searchQuery && selectedCategory === 'all') {
        // STUB: Provide sample products for demo purposes
        setProducts([
          {
            id: 1,
            supplier_id: 1,
            category_id: 1,
            name: 'Château Margaux 2015',
            description: 'Exquisite French wine from Bordeaux region',
            price: 299.99,
            alcohol_content: 13.5,
            volume_ml: 750,
            stock_quantity: 12,
            image_url: null,
            is_active: true,
            created_at: new Date(),
            updated_at: new Date()
          },
          {
            id: 2,
            supplier_id: 1,
            category_id: 2,
            name: 'Macallan 18 Year Old',
            description: 'Single malt Scotch whisky aged in sherry oak casks',
            price: 450.00,
            alcohol_content: 43.0,
            volume_ml: 700,
            stock_quantity: 8,
            image_url: null,
            is_active: true,
            created_at: new Date(),
            updated_at: new Date()
          },
          {
            id: 3,
            supplier_id: 1,
            category_id: 4,
            name: 'Grey Goose Premium',
            description: 'French premium vodka, smooth and refined',
            price: 89.99,
            alcohol_content: 40.0,
            volume_ml: 750,
            stock_quantity: 25,
            image_url: null,
            is_active: true,
            created_at: new Date(),
            updated_at: new Date()
          },
          {
            id: 4,
            supplier_id: 1,
            category_id: 3,
            name: 'Guinness Draught',
            description: 'Classic Irish stout with rich creamy head',
            price: 24.99,
            alcohol_content: 4.2,
            volume_ml: 440,
            stock_quantity: 50,
            image_url: null,
            is_active: true,
            created_at: new Date(),
            updated_at: new Date()
          }
        ]);
      } else {
        setProducts(result.products);
      }
    } catch (error) {
      console.error('Failed to load products:', error);
      setMessage({ type: 'error', text: 'Failed to load products. Please try again.' });
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, selectedCategory, currentPage]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleAddToCart = async (productId: number) => {
    if (!currentUser) {
      setMessage({ type: 'error', text: 'Please sign in to add items to cart.' });
      return;
    }

    if (currentUser.role !== 'customer') {
      setMessage({ type: 'error', text: 'Only customers can add items to cart.' });
      return;
    }

    setAddingToCart(productId);
    try {
      await trpc.addToCart.mutate({
        user_id: currentUser.id,
        product_id: productId,
        quantity: 1
      });

      setMessage({ type: 'success', text: 'Added to cart successfully! 🛒' });
      onCartUpdate();
    } catch (error) {
      console.error('Failed to add to cart:', error);
      setMessage({ type: 'error', text: 'Failed to add to cart. Please try again.' });
    } finally {
      setAddingToCart(null);
      // Clear message after 3 seconds
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const getCategoryName = (categoryId: number): string => {
    const category = categories.find(c => c.id === categoryId);
    return category ? category.name : 'Unknown';
  };

  const formatPrice = (price: number): string => {
    return `$${price.toFixed(2)}`;
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    loadProducts();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          🍷 Premium Alcohol Collection
        </h1>
        <p className="text-gray-600">Discover our carefully curated selection of wines, spirits, and more</p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Filter className="h-5 w-5" />
            <span>Find Your Perfect Drink</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              <Select
                value={selectedCategory}
                onValueChange={(value) => {
                  setSelectedCategory(value);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="md:w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id.toString()}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button type="submit" disabled={isLoading}>
                {isLoading ? 'Searching...' : 'Search'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Messages */}
      {message && (
        <Alert className={message.type === 'success' ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}>
          <AlertDescription className={message.type === 'success' ? 'text-green-700' : 'text-red-700'}>
            {message.text}
          </AlertDescription>
        </Alert>
      )}

      {/* Products Grid */}
      {isLoading && products.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4">
                <div className="bg-gray-300 h-48 rounded mb-4"></div>
                <div className="bg-gray-300 h-4 rounded mb-2"></div>
                <div className="bg-gray-300 h-4 rounded w-2/3"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Wine className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">No products found</h3>
            <p className="text-gray-500">Try adjusting your search criteria or browse all categories.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map((product) => (
            <Card key={product.id} className="hover:shadow-lg transition-shadow duration-200">
              <CardContent className="p-0">
                {/* Product Image Placeholder */}
                <div className="bg-gradient-to-br from-purple-100 to-amber-100 h-48 flex items-center justify-center rounded-t-lg">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover rounded-t-lg"
                    />
                  ) : (
                    <Wine className="h-16 w-16 text-purple-400" />
                  )}
                </div>

                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-lg line-clamp-2">{product.name}</h3>
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {getCategoryName(product.category_id)}
                    </Badge>
                  </div>

                  {product.description && (
                    <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                      {product.description}
                    </p>
                  )}

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center justify-between">
                      <span className="text-2xl font-bold text-purple-600">
                        {formatPrice(product.price)}
                      </span>
                      <div className="flex items-center space-x-1">
                        <Percent className="h-4 w-4 text-gray-500" />
                        <span className="text-sm text-gray-600">
                          {product.alcohol_content}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-sm text-gray-600">
                      <span>{product.volume_ml}ml</span>
                      <span className={product.stock_quantity > 0 ? 'text-green-600' : 'text-red-600'}>
                        {product.stock_quantity > 0 
                          ? `${product.stock_quantity} in stock`
                          : 'Out of stock'
                        }
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>

              <CardFooter className="p-4 pt-0">
                <Button
                  className="w-full"
                  onClick={() => handleAddToCart(product.id)}
                  disabled={
                    !currentUser ||
                    currentUser.role !== 'customer' ||
                    product.stock_quantity === 0 ||
                    addingToCart === product.id
                  }
                >
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  {addingToCart === product.id
                    ? 'Adding...'
                    : product.stock_quantity === 0
                    ? 'Out of Stock'
                    : 'Add to Cart'
                  }
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {products.length === 12 && (
        <div className="flex justify-center space-x-2">
          <Button
            variant="outline"
            onClick={() => {
              setCurrentPage(Math.max(1, currentPage - 1));
            }}
            disabled={currentPage === 1}
          >
            Previous
          </Button>
          <span className="px-4 py-2 text-sm text-gray-600 flex items-center">
            Page {currentPage}
          </span>
          <Button
            variant="outline"
            onClick={() => {
              setCurrentPage(currentPage + 1);
            }}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}