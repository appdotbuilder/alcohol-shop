import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { trpc } from '@/utils/trpc';
import { CreditCard, MapPin, Check, AlertCircle } from 'lucide-react';
import type { CartItem, Product, CreateOrderInput } from '../../../server/src/schema';

interface CartItemWithProduct extends CartItem {
  product: Product;
}

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: number;
  cartItems: CartItemWithProduct[];
  total: number;
  onComplete: () => void;
}

export function CheckoutModal({ isOpen, onClose, userId, cartItems, total, onComplete }: CheckoutModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState<'shipping' | 'payment' | 'confirmation'>('shipping');
  const [error, setError] = useState<string | null>(null);

  const [shippingData, setShippingData] = useState({
    address: '',
    city: '',
    state: '',
    zipCode: ''
  });

  const [paymentData, setPaymentData] = useState({
    cardNumber: '',
    expiryDate: '',
    cvv: '',
    cardName: ''
  });

  const validateShipping = (): boolean => {
    return !!(shippingData.address && shippingData.city && shippingData.state && shippingData.zipCode);
  };

  const validatePayment = (): boolean => {
    return !!(paymentData.cardNumber && paymentData.expiryDate && paymentData.cvv && paymentData.cardName);
  };

  const handleShippingNext = () => {
    setError(null);
    if (!validateShipping()) {
      setError('Please fill in all shipping information.');
      return;
    }
    setCurrentStep('payment');
  };

  const handlePaymentNext = async () => {
    setError(null);
    if (!validatePayment()) {
      setError('Please fill in all payment information.');
      return;
    }

    setIsLoading(true);
    try {
      // Create the order
      const orderData: CreateOrderInput = {
        user_id: userId,
        shipping_address: shippingData.address,
        shipping_city: shippingData.city,
        shipping_state: shippingData.state,
        shipping_zip: shippingData.zipCode
      };

      await trpc.createOrder.mutate(orderData);
      setCurrentStep('confirmation');
    } catch (error) {
      console.error('Failed to create order:', error);
      setError('Failed to process your order. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleComplete = () => {
    onComplete();
    onClose();
  };

  const formatCardNumber = (value: string): string => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = matches && matches[0] || '';
    const parts = [];
    
    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }
    
    if (parts.length) {
      return parts.join(' ');
    } else {
      return v;
    }
  };

  const formatExpiryDate = (value: string): string => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    if (v.length >= 2) {
      return v.substring(0, 2) + '/' + v.substring(2, 4);
    }
    return v;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <CreditCard className="h-5 w-5" />
            <span>Checkout</span>
          </DialogTitle>
        </DialogHeader>

        {error && (
          <Alert className="border-red-200 bg-red-50">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="text-red-700">
              {error}
            </AlertDescription>
          </Alert>
        )}

        {/* Progress Steps */}
        <div className="flex items-center justify-center space-x-4 mb-6">
          <div className={`flex items-center space-x-2 ${currentStep === 'shipping' ? 'text-purple-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
              currentStep === 'shipping' ? 'bg-purple-600 text-white' : 
              ['payment', 'confirmation'].includes(currentStep) ? 'bg-green-600 text-white' : 'bg-gray-200'
            }`}>
              {['payment', 'confirmation'].includes(currentStep) ? <Check className="h-4 w-4" /> : '1'}
            </div>
            <span>Shipping</span>
          </div>
          
          <div className="w-8 h-px bg-gray-300"></div>
          
          <div className={`flex items-center space-x-2 ${currentStep === 'payment' ? 'text-purple-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
              currentStep === 'payment' ? 'bg-purple-600 text-white' : 
              currentStep === 'confirmation' ? 'bg-green-600 text-white' : 'bg-gray-200'
            }`}>
              {currentStep === 'confirmation' ? <Check className="h-4 w-4" /> : '2'}
            </div>
            <span>Payment</span>
          </div>
          
          <div className="w-8 h-px bg-gray-300"></div>
          
          <div className={`flex items-center space-x-2 ${currentStep === 'confirmation' ? 'text-purple-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
              currentStep === 'confirmation' ? 'bg-purple-600 text-white' : 'bg-gray-200'
            }`}>
              3
            </div>
            <span>Complete</span>
          </div>
        </div>

        {/* Shipping Step */}
        {currentStep === 'shipping' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <MapPin className="h-5 w-5" />
                  <span>Shipping Information</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  placeholder="Street Address"
                  value={shippingData.address}
                  onChange={(e) => setShippingData(prev => ({ ...prev, address: e.target.value }))}
                  required
                />
                
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    placeholder="City"
                    value={shippingData.city}
                    onChange={(e) => setShippingData(prev => ({ ...prev, city: e.target.value }))}
                    required
                  />
                  <Input
                    placeholder="State"
                    value={shippingData.state}
                    onChange={(e) => setShippingData(prev => ({ ...prev, state: e.target.value }))}
                    required
                  />
                </div>
                
                <Input
                  placeholder="ZIP Code"
                  value={shippingData.zipCode}
                  onChange={(e) => setShippingData(prev => ({ ...prev, zipCode: e.target.value }))}
                  required
                />
              </CardContent>
            </Card>

            {/* Order Summary */}
            <Card>
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {cartItems.map((item) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span>{item.product.name} × {item.quantity}</span>
                      <span>${(item.product.price * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                  <div className="border-t pt-2 mt-2">
                    <div className="flex justify-between font-bold">
                      <span>Total:</span>
                      <span>${total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Button onClick={handleShippingNext} className="w-full" size="lg">
              Continue to Payment
            </Button>
          </div>
        )}

        {/* Payment Step */}
        {currentStep === 'payment' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <CreditCard className="h-5 w-5" />
                  <span>Payment Information</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  placeholder="Card Number"
                  value={paymentData.cardNumber}
                  onChange={(e) => setPaymentData(prev => ({ 
                    ...prev, 
                    cardNumber: formatCardNumber(e.target.value) 
                  }))}
                  maxLength={19}
                  required
                />
                
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    placeholder="MM/YY"
                    value={paymentData.expiryDate}
                    onChange={(e) => setPaymentData(prev => ({ 
                      ...prev, 
                      expiryDate: formatExpiryDate(e.target.value) 
                    }))}
                    maxLength={5}
                    required
                  />
                  <Input
                    placeholder="CVV"
                    value={paymentData.cvv}
                    onChange={(e) => setPaymentData(prev => ({ 
                      ...prev, 
                      cvv: e.target.value.replace(/[^0-9]/g, '').substring(0, 3) 
                    }))}
                    maxLength={3}
                    required
                  />
                </div>
                
                <Input
                  placeholder="Cardholder Name"
                  value={paymentData.cardName}
                  onChange={(e) => setPaymentData(prev => ({ ...prev, cardName: e.target.value }))}
                  required
                />
              </CardContent>
            </Card>

            <div className="flex space-x-4">
              <Button
                variant="outline"
                onClick={() => setCurrentStep('shipping')}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                onClick={handlePaymentNext}
                disabled={isLoading}
                className="flex-1"
                size="lg"
              >
                {isLoading ? 'Processing...' : 'Complete Order'}
              </Button>
            </div>
          </div>
        )}

        {/* Confirmation Step */}
        {currentStep === 'confirmation' && (
          <div className="space-y-6 text-center">
            <div className="bg-green-50 p-8 rounded-lg">
              <div className="w-16 h-16 bg-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-green-800 mb-2">Order Confirmed! 🎉</h3>
              <p className="text-green-600">
                Your order has been successfully placed and is being processed.
              </p>
            </div>

            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2 text-left">
                  <h4 className="font-semibold">Shipping Address:</h4>
                  <p className="text-gray-600">
                    {shippingData.address}<br />
                    {shippingData.city}, {shippingData.state} {shippingData.zipCode}
                  </p>
                  
                  <div className="pt-4">
                    <h4 className="font-semibold">Order Total:</h4>
                    <p className="text-2xl font-bold text-purple-600">${total.toFixed(2)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Button onClick={handleComplete} className="w-full" size="lg">
              View My Orders
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}