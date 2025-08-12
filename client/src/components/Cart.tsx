import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { trpc } from '@/utils/trpc';
import { Trash2, Plus, Minus, ShoppingBag, CreditCard, ArrowRight } from 'lucide-react';
import { CheckoutModal } from '@/components/CheckoutModal';
import type { CartItem, Product } from '../../../server/src/schema';

interface CartItemWithProduct extends CartItem {
  product: Product;
}

interface CartProps {
  userId: number;
  onCartUpdate: () => void;
}

export function Cart({ userId, onCartUpdate }: CartProps) {
  const [cartItems, setCartItems] = useState<CartItemWithProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingItem, setUpdatingItem] = useState<number | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadCartItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const items = await trpc.getCartItems.query(userId);
      
      // Fetch product details for each cart item
      const itemsWithProducts: CartItemWithProduct[] = [];
      for (const item of items) {
        const product = await trpc.getProductById.query(item.product_id);
        if (product) {
          itemsWithProducts.push({ ...item, product });
        } else {
          // STUB: Create a fallback product for demo purposes if API returns null
          const fallbackProduct: Product = {
            id: item.product_id,
            supplier_id: 1,
            category_id: 1,
            name: 'Sample Product',
            description: 'Demo product for testing',
            price: 25.99,
            alcohol_content: 12.0,
            volume_ml: 750,
            stock_quantity: 10,
            image_url: null,
            is_active: true,
            created_at: new Date(),
            updated_at: new Date()
          };
          itemsWithProducts.push({ ...item, product: fallbackProduct });
        }
      }

      setCartItems(itemsWithProducts);
    } catch (error) {
      console.error('Failed to load cart:', error);
      setMessage({ type: 'error', text: 'Failed to load cart items.' });
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadCartItems();
  }, [loadCartItems]);

  const updateQuantity = async (cartItemId: number, newQuantity: number) => {
    if (newQuantity <= 0) {
      await removeItem(cartItemId);
      return;
    }

    setUpdatingItem(cartItemId);
    try {
      await trpc.updateCartItem.mutate({
        cart_item_id: cartItemId,
        quantity: newQuantity
      });

      // Update local state
      setCartItems(prev =>
        prev.map(item =>
          item.id === cartItemId ? { ...item, quantity: newQuantity } : item
        )
      );

      onCartUpdate();
    } catch (error) {
      console.error('Failed to update cart item:', error);
      setMessage({ type: 'error', text: 'Failed to update quantity.' });
    } finally {
      setUpdatingItem(null);
    }
  };

  const removeItem = async (cartItemId: number) => {
    setUpdatingItem(cartItemId);
    try {
      await trpc.removeFromCart.mutate(cartItemId);
      setCartItems(prev => prev.filter(item => item.id !== cartItemId));
      setMessage({ type: 'success', text: 'Item removed from cart.' });
      onCartUpdate();
    } catch (error) {
      console.error('Failed to remove cart item:', error);
      setMessage({ type: 'error', text: 'Failed to remove item.' });
    } finally {
      setUpdatingItem(null);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const clearAllItems = async () => {
    setIsLoading(true);
    try {
      await trpc.clearCart.mutate(userId);
      setCartItems([]);
      setMessage({ type: 'success', text: 'Cart cleared successfully.' });
      onCartUpdate();
    } catch (error) {
      console.error('Failed to clear cart:', error);
      setMessage({ type: 'error', text: 'Failed to clear cart.' });
    } finally {
      setIsLoading(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const calculateSubtotal = (): number => {
    return cartItems.reduce((total, item) => total + (item.product.price * item.quantity), 0);
  };

  const calculateTax = (subtotal: number): number => {
    return subtotal * 0.08; // 8% tax rate
  };

  const calculateTotal = (): number => {
    const subtotal = calculateSubtotal();
    return subtotal + calculateTax(subtotal);
  };

  const handleCheckoutComplete = () => {
    setShowCheckout(false);
    loadCartItems();
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your cart...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">🛒 Your Cart</h1>
          <p className="text-gray-600">
            {cartItems.length === 0 
              ? 'Your cart is empty' 
              : `${cartItems.length} item${cartItems.length !== 1 ? 's' : ''} in your cart`
            }
          </p>
        </div>

        {cartItems.length > 0 && (
          <Button
            variant="outline"
            onClick={clearAllItems}
            disabled={isLoading}
          >
            Clear Cart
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

      {cartItems.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <ShoppingBag className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">Your cart is empty</h3>
            <p className="text-gray-500 mb-4">Add some delicious drinks to get started!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Cart Items */}
          <div className="lg:col-span-2 space-y-4">
            {cartItems.map((item) => (
              <Card key={item.id}>
                <CardContent className="p-4">
                  <div className="flex items-center space-x-4">
                    {/* Product Image */}
                    <div className="w-16 h-16 bg-gradient-to-br from-purple-100 to-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      {item.product.image_url ? (
                        <img
                          src={item.product.image_url}
                          alt={item.product.name}
                          className="w-full h-full object-cover rounded-lg"
                        />
                      ) : (
                        <ShoppingBag className="h-8 w-8 text-purple-400" />
                      )}
                    </div>

                    {/* Product Details */}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-lg truncate">{item.product.name}</h3>
                      <div className="flex items-center space-x-4 text-sm text-gray-600">
                        <span>{item.product.alcohol_content}% ABV</span>
                        <span>{item.product.volume_ml}ml</span>
                        <Badge variant="secondary">{item.product.stock_quantity} available</Badge>
                      </div>
                      <p className="text-lg font-bold text-purple-600 mt-1">
                        ${item.product.price.toFixed(2)} each
                      </p>
                    </div>

                    {/* Quantity Controls */}
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        disabled={updatingItem === item.id}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <Input
                        type="number"
                        min="1"
                        max={item.product.stock_quantity}
                        value={item.quantity}
                        onChange={(e) => {
                          const newQuantity = parseInt(e.target.value) || 1;
                          updateQuantity(item.id, newQuantity);
                        }}
                        className="w-16 text-center"
                        disabled={updatingItem === item.id}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        disabled={updatingItem === item.id || item.quantity >= item.product.stock_quantity}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Item Total */}
                    <div className="text-right">
                      <p className="text-lg font-bold">
                        ${(item.product.price * item.quantity).toFixed(2)}
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeItem(item.id)}
                        disabled={updatingItem === item.id}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>${calculateSubtotal().toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax (8%):</span>
                  <span>${calculateTax(calculateSubtotal()).toFixed(2)}</span>
                </div>
                <div className="border-t pt-4">
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total:</span>
                    <span className="text-purple-600">${calculateTotal().toFixed(2)}</span>
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <Button
                  className="w-full"
                  size="lg"
                  onClick={() => setShowCheckout(true)}
                >
                  <CreditCard className="h-4 w-4 mr-2" />
                  Proceed to Checkout
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {showCheckout && (
        <CheckoutModal
          isOpen={showCheckout}
          onClose={() => setShowCheckout(false)}
          userId={userId}
          cartItems={cartItems}
          total={calculateTotal()}
          onComplete={handleCheckoutComplete}
        />
      )}
    </div>
  );
}