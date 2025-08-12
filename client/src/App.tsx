import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { trpc } from '@/utils/trpc';
import { ProductCatalog } from '@/components/ProductCatalog';
import { Cart } from '@/components/Cart';
import { OrderHistory } from '@/components/OrderHistory';
import { SupplierDashboard } from '@/components/SupplierDashboard';
import { CourierDashboard } from '@/components/CourierDashboard';
import { AuthModal } from '@/components/AuthModal';
import { ShoppingCart, Package, Truck, User, LogOut, Wine } from 'lucide-react';
import type { User as UserType, Category } from '../../server/src/schema';

type UserRole = 'customer' | 'supplier' | 'courier';
type ActiveView = 'catalog' | 'cart' | 'orders' | 'supplier' | 'courier';

function App() {
  const [currentUser, setCurrentUser] = useState<UserType | null>(null);
  const [activeView, setActiveView] = useState<ActiveView>('catalog');
  const [categories, setCategories] = useState<Category[]>([]);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [cartItemCount, setCartItemCount] = useState(0);

  // Load categories and user data
  const loadCategories = useCallback(async () => {
    try {
      const result = await trpc.getCategories.query();
      // STUB: Provide fallback categories if server returns empty array (for demo purposes)
      if (result.length === 0) {
        setCategories([
          { id: 1, name: 'Wine', description: 'Premium wines', created_at: new Date() },
          { id: 2, name: 'Whiskey', description: 'Fine whiskeys', created_at: new Date() },
          { id: 3, name: 'Beer', description: 'Craft beers', created_at: new Date() },
          { id: 4, name: 'Vodka', description: 'Premium vodka', created_at: new Date() }
        ]);
      } else {
        setCategories(result);
      }
    } catch (error) {
      console.error('Failed to load categories:', error);
      // STUB: Set fallback categories on error (for demo purposes)
      setCategories([
        { id: 1, name: 'Wine', description: 'Premium wines', created_at: new Date() },
        { id: 2, name: 'Whiskey', description: 'Fine whiskeys', created_at: new Date() }
      ]);
    }
  }, []);

  const loadCartItemCount = useCallback(async () => {
    if (currentUser) {
      try {
        const cartItems = await trpc.getCartItems.query(currentUser.id);
        const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
        setCartItemCount(totalItems);
      } catch (error) {
        console.error('Failed to load cart:', error);
      }
    }
  }, [currentUser]);

  useEffect(() => {
    loadCategories();
    // Check for stored user session (in a real app, you'd validate the token)
    const storedUser = localStorage.getItem('currentUser');
    if (storedUser) {
      try {
        setCurrentUser(JSON.parse(storedUser));
      } catch (error) {
        localStorage.removeItem('currentUser');
      }
    }
  }, [loadCategories]);

  useEffect(() => {
    if (currentUser) {
      loadCartItemCount();
    } else {
      setCartItemCount(0);
    }
  }, [currentUser, loadCartItemCount]);

  const handleLogin = (user: UserType) => {
    setCurrentUser(user);
    localStorage.setItem('currentUser', JSON.stringify(user));
    setShowAuthModal(false);
    // Set appropriate default view based on role
    if (user.role === 'supplier') {
      setActiveView('supplier');
    } else if (user.role === 'courier') {
      setActiveView('courier');
    } else {
      setActiveView('catalog');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('currentUser');
    setActiveView('catalog');
    setCartItemCount(0);
  };

  const handleCartUpdate = () => {
    loadCartItemCount();
  };

  const getNavButtons = () => {
    if (!currentUser) return ['catalog'];
    
    const buttons = ['catalog'];
    
    if (currentUser.role === 'customer') {
      buttons.push('cart', 'orders');
    } else if (currentUser.role === 'supplier') {
      buttons.push('supplier');
    } else if (currentUser.role === 'courier') {
      buttons.push('courier');
    }
    
    return buttons;
  };

  const renderActiveView = () => {
    switch (activeView) {
      case 'catalog':
        return (
          <ProductCatalog
            categories={categories}
            currentUser={currentUser}
            onCartUpdate={handleCartUpdate}
          />
        );
      case 'cart':
        return currentUser ? (
          <Cart
            userId={currentUser.id}
            onCartUpdate={handleCartUpdate}
          />
        ) : null;
      case 'orders':
        return currentUser ? (
          <OrderHistory userId={currentUser.id} />
        ) : null;
      case 'supplier':
        return currentUser && currentUser.role === 'supplier' ? (
          <SupplierDashboard
            userId={currentUser.id}
            categories={categories}
          />
        ) : null;
      case 'courier':
        return currentUser && currentUser.role === 'courier' ? (
          <CourierDashboard userId={currentUser.id} />
        ) : null;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-amber-50">
      {/* Header */}
      <header className="bg-white shadow-lg border-b-2 border-purple-100">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-gradient-to-br from-purple-600 to-amber-600 p-2 rounded-lg">
                <Wine className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-amber-600 bg-clip-text text-transparent">
                  LiquorLink 🍷
                </h1>
                <p className="text-sm text-gray-600">Premium Alcohol Delivery</p>
              </div>
            </div>

            <nav className="flex items-center space-x-2">
              {getNavButtons().map((view) => (
                <Button
                  key={view}
                  variant={activeView === view ? 'default' : 'ghost'}
                  onClick={() => setActiveView(view as ActiveView)}
                  className="relative"
                >
                  {view === 'catalog' && <Wine className="h-4 w-4 mr-2" />}
                  {view === 'cart' && (
                    <>
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      {cartItemCount > 0 && (
                        <Badge className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center bg-red-500 text-white">
                          {cartItemCount}
                        </Badge>
                      )}
                    </>
                  )}
                  {view === 'orders' && <Package className="h-4 w-4 mr-2" />}
                  {view === 'supplier' && <Package className="h-4 w-4 mr-2" />}
                  {view === 'courier' && <Truck className="h-4 w-4 mr-2" />}
                  {view.charAt(0).toUpperCase() + view.slice(1)}
                  {view === 'cart' && ' Cart'}
                  {view === 'orders' && ' Orders'}
                  {view === 'supplier' && ' Dashboard'}
                  {view === 'courier' && ' Dashboard'}
                </Button>
              ))}

              {currentUser ? (
                <div className="flex items-center space-x-2 ml-4">
                  <div className="flex items-center space-x-2">
                    <User className="h-4 w-4" />
                    <span className="text-sm font-medium">
                      {currentUser.first_name} {currentUser.last_name}
                    </span>
                    <Badge variant={currentUser.role === 'customer' ? 'secondary' : 'default'}>
                      {currentUser.role}
                    </Badge>
                  </div>
                  <Button variant="ghost" size="sm" onClick={handleLogout}>
                    <LogOut className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <Button onClick={() => setShowAuthModal(true)}>
                  <User className="h-4 w-4 mr-2" />
                  Sign In
                </Button>
              )}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {!currentUser && activeView !== 'catalog' ? (
          <Card className="max-w-md mx-auto">
            <CardHeader>
              <CardTitle>Sign In Required</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600">Please sign in to access this feature.</p>
              <Button onClick={() => setShowAuthModal(true)} className="w-full">
                Sign In / Register
              </Button>
            </CardContent>
          </Card>
        ) : (
          renderActiveView()
        )}
      </main>

      {/* Auth Modal */}
      {showAuthModal && (
        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          onLogin={handleLogin}
        />
      )}
    </div>
  );
}

export default App;