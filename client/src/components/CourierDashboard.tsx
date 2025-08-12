import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { trpc } from '@/utils/trpc';
import { Truck, MapPin, Package, Calendar, CheckCircle, Clock, Building, User } from 'lucide-react';
import type { Courier, Order, OrderStatus } from '../../../server/src/schema';

interface CourierDashboardProps {
  userId: number;
}

export function CourierDashboard({ userId }: CourierDashboardProps) {
  const [courier, setCourier] = useState<Courier | null>(null);
  const [assignedOrders, setAssignedOrders] = useState<Order[]>([]);
  const [availableOrders, setAvailableOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCourierSetup, setShowCourierSetup] = useState(false);
  const [updatingOrder, setUpdatingOrder] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadCourierData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Try to get courier info
      const couriers = await trpc.getCouriers.query();
      const userCourier = couriers.find(c => c.user_id === userId);
      
      if (userCourier) {
        setCourier(userCourier);
        
        // Load assigned orders
        const courierOrders = await trpc.getCourierOrders.query(userCourier.id);
        setAssignedOrders(courierOrders);
        
        // Load available orders for pickup if courier is available
        if (userCourier.is_available) {
          const pendingOrders = await trpc.getOrdersByStatus.query('confirmed');
          const unassignedOrders = pendingOrders.filter(order => !order.courier_id);
          setAvailableOrders(unassignedOrders);
        }
      } else {
        setShowCourierSetup(true);
      }
    } catch (error) {
      console.error('Failed to load courier data:', error);
      setMessage({ type: 'error', text: 'Failed to load courier information.' });
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadCourierData();
  }, [loadCourierData]);

  const handleCourierSetup = async (courierData: any) => {
    try {
      const newCourier = await trpc.createCourier.mutate({
        user_id: userId,
        ...courierData
      });
      setCourier(newCourier);
      setShowCourierSetup(false);
      setMessage({ type: 'success', text: 'Courier profile created successfully!' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('Failed to create courier:', error);
      setMessage({ type: 'error', text: 'Failed to create courier profile.' });
    }
  };

  const toggleAvailability = async () => {
    if (!courier) return;
    
    try {
      const newAvailability = !courier.is_available;
      await trpc.updateCourierAvailability.mutate({
        courierId: courier.id,
        isAvailable: newAvailability
      });
      
      setCourier(prev => prev ? { ...prev, is_available: newAvailability } : null);
      setMessage({ 
        type: 'success', 
        text: newAvailability ? 'You are now available for deliveries!' : 'You are now offline.' 
      });
      
      // Reload data to update available orders
      if (newAvailability) {
        loadCourierData();
      } else {
        setAvailableOrders([]);
      }
      
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('Failed to update availability:', error);
      setMessage({ type: 'error', text: 'Failed to update availability.' });
    }
  };

  const assignOrderToMe = async (orderId: number) => {
    if (!courier) return;
    
    setUpdatingOrder(orderId);
    try {
      await trpc.assignOrderToCourier.mutate({
        orderId: orderId,
        courierId: courier.id
      });
      
      // Move order from available to assigned
      const orderToMove = availableOrders.find(o => o.id === orderId);
      if (orderToMove) {
        setAvailableOrders(prev => prev.filter(o => o.id !== orderId));
        setAssignedOrders(prev => [...prev, { ...orderToMove, courier_id: courier.id, status: 'processing' }]);
      }
      
      setMessage({ type: 'success', text: 'Order assigned successfully!' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('Failed to assign order:', error);
      setMessage({ type: 'error', text: 'Failed to assign order.' });
    } finally {
      setUpdatingOrder(null);
    }
  };

  const updateOrderStatus = async (orderId: number, status: OrderStatus) => {
    setUpdatingOrder(orderId);
    try {
      await trpc.updateOrderStatus.mutate({
        order_id: orderId,
        status: status
      });
      
      // Update local state
      setAssignedOrders(prev => 
        prev.map(order => 
          order.id === orderId ? { ...order, status } : order
        )
      );
      
      setMessage({ type: 'success', text: `Order marked as ${status}!` });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      console.error('Failed to update order status:', error);
      setMessage({ type: 'error', text: 'Failed to update order status.' });
    } finally {
      setUpdatingOrder(null);
    }
  };

  const getStatusColor = (status: OrderStatus): string => {
    switch (status) {
      case 'confirmed':
        return 'bg-blue-100 text-blue-800';
      case 'processing':
        return 'bg-purple-100 text-purple-800';
      case 'shipped':
        return 'bg-indigo-100 text-indigo-800';
      case 'delivered':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (date: Date): string => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(date));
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
          <h1 className="text-3xl font-bold text-gray-900 mb-2">🚛 Courier Dashboard</h1>
          {courier && (
            <div className="flex items-center space-x-4">
              <Badge variant={courier.is_available ? 'default' : 'secondary'}>
                {courier.is_available ? '🟢 Available' : '🔴 Offline'}
              </Badge>
              <span className="text-gray-600">{courier.vehicle_type} • {courier.license_plate}</span>
            </div>
          )}
        </div>

        {courier && (
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium">Available for deliveries:</span>
              <Switch
                checked={courier.is_available}
                onCheckedChange={toggleAvailability}
              />
            </div>
          </div>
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

      {courier ? (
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
                    <p className="text-sm font-medium text-gray-600">Active Deliveries</p>
                    <p className="text-2xl font-bold">
                      {assignedOrders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center space-x-4">
                  <div className="bg-green-100 p-3 rounded-lg">
                    <CheckCircle className="h-6 w-6 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-600">Completed</p>
                    <p className="text-2xl font-bold">
                      {assignedOrders.filter(o => o.status === 'delivered').length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center space-x-4">
                  <div className="bg-blue-100 p-3 rounded-lg">
                    <Clock className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-600">Available Orders</p>
                    <p className="text-2xl font-bold">{availableOrders.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Available Orders */}
          {courier.is_available && availableOrders.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>📋 Available Orders</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {availableOrders.map((order) => (
                    <Card key={order.id} className="border-l-4 border-l-blue-500">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center space-x-4">
                              <Badge className={getStatusColor(order.status)}>
                                Order #{order.id}
                              </Badge>
                              <span className="text-lg font-bold text-purple-600">
                                ${order.total_amount.toFixed(2)}
                              </span>
                            </div>
                            
                            <div className="flex items-center space-x-1 text-sm text-gray-600">
                              <MapPin className="h-4 w-4" />
                              <span>
                                {order.shipping_address}, {order.shipping_city}, {order.shipping_state}
                              </span>
                            </div>
                            
                            <div className="flex items-center space-x-1 text-sm text-gray-600">
                              <Calendar className="h-4 w-4" />
                              <span>Ordered: {formatDate(order.order_date)}</span>
                            </div>
                          </div>

                          <Button
                            onClick={() => assignOrderToMe(order.id)}
                            disabled={updatingOrder === order.id}
                          >
                            {updatingOrder === order.id ? 'Assigning...' : 'Take Order'}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Assigned Orders */}
          <Card>
            <CardHeader>
              <CardTitle>🚚 Your Deliveries</CardTitle>
            </CardHeader>
            <CardContent>
              {assignedOrders.length === 0 ? (
                <div className="text-center py-12">
                  <Truck className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-600 mb-2">No deliveries assigned</h3>
                  <p className="text-gray-500">
                    {courier.is_available 
                      ? 'Available orders will appear above when customers place orders.'
                      : 'Set yourself as available to see and accept delivery orders.'
                    }
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {assignedOrders.map((order) => (
                    <Card key={order.id} className="border-l-4 border-l-purple-500">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center space-x-4">
                              <Badge className={getStatusColor(order.status)}>
                                Order #{order.id}
                              </Badge>
                              <span className="text-lg font-bold text-purple-600">
                                ${order.total_amount.toFixed(2)}
                              </span>
                              {order.tracking_number && (
                                <Badge variant="outline">
                                  Track: {order.tracking_number}
                                </Badge>
                              )}
                            </div>
                            
                            <div className="flex items-center space-x-1 text-sm text-gray-600">
                              <MapPin className="h-4 w-4" />
                              <span>
                                {order.shipping_address}, {order.shipping_city}, {order.shipping_state} {order.shipping_zip}
                              </span>
                            </div>
                            
                            <div className="flex items-center space-x-4 text-sm text-gray-600">
                              <div className="flex items-center space-x-1">
                                <Calendar className="h-4 w-4" />
                                <span>Ordered: {formatDate(order.order_date)}</span>
                              </div>
                              {order.delivery_date && (
                                <span>Delivered: {formatDate(order.delivery_date)}</span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col space-y-2">
                            {order.status === 'processing' && (
                              <Button
                                size="sm"
                                onClick={() => updateOrderStatus(order.id, 'shipped')}
                                disabled={updatingOrder === order.id}
                              >
                                Mark Shipped
                              </Button>
                            )}
                            {order.status === 'shipped' && (
                              <Button
                                size="sm"
                                onClick={() => updateOrderStatus(order.id, 'delivered')}
                                disabled={updatingOrder === order.id}
                              >
                                Mark Delivered
                              </Button>
                            )}
                            {order.status === 'delivered' && (
                              <Badge className="bg-green-100 text-green-800">
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Completed
                              </Badge>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}

      {/* Courier Setup Modal */}
      {showCourierSetup && (
        <CourierSetupModal
          isOpen={showCourierSetup}
          onClose={() => setShowCourierSetup(false)}
          onSuccess={handleCourierSetup}
        />
      )}
    </div>
  );
}

// Courier Setup Modal Component
function CourierSetupModal({
  isOpen,
  onClose,
  onSuccess
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (data: any) => void;
}) {
  const [formData, setFormData] = useState({
    vehicle_type: '',
    license_plate: '',
    service_area: ''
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
            <Truck className="h-5 w-5" />
            <span>Setup Courier Profile</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            placeholder="Vehicle Type (e.g., Car, Van, Motorcycle)"
            value={formData.vehicle_type}
            onChange={(e) => setFormData(prev => ({ ...prev, vehicle_type: e.target.value }))}
            required
          />

          <Input
            placeholder="License Plate"
            value={formData.license_plate}
            onChange={(e) => setFormData(prev => ({ ...prev, license_plate: e.target.value.toUpperCase() }))}
            required
          />

          <Input
            placeholder="Service Area (e.g., Downtown, North Side)"
            value={formData.service_area}
            onChange={(e) => setFormData(prev => ({ ...prev, service_area: e.target.value }))}
            required
          />

          <Button type="submit" className="w-full">
            Create Courier Profile
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}