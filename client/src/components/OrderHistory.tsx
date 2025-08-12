import { useState, useEffect, useCallback } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { trpc } from '@/utils/trpc';
import { Package, Truck, Calendar, MapPin, Eye, ChevronDown, ChevronUp } from 'lucide-react';
import type { Order, OrderItem, Product, OrderStatus } from '../../../server/src/schema';

interface OrderWithItems extends Order {
  items: Array<OrderItem & { product: Product }>;
}

interface OrderHistoryProps {
  userId: number;
}

export function OrderHistory({ userId }: OrderHistoryProps) {
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedOrders, setExpandedOrders] = useState<Set<number>>(new Set());

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    try {
      const userOrders = await trpc.getUserOrders.query(userId);
      
      // Load order items and product details for each order
      const ordersWithItems = [];
      for (const order of userOrders) {
        const orderItems = await trpc.getOrderItems.query(order.id);
        const itemsWithProducts = [];
        for (const item of orderItems) {
          const product = await trpc.getProductById.query(item.product_id);
          if (product) {
            itemsWithProducts.push({ ...item, product });
          } else {
            // STUB: Create a fallback product for demo purposes
            const fallbackProduct: Product = {
              id: item.product_id,
              supplier_id: 1,
              category_id: 1,
              name: 'Ordered Product',
              description: 'Demo product from order history',
              price: item.price_at_time,
              alcohol_content: 12.0,
              volume_ml: 750,
              stock_quantity: 0,
              image_url: null,
              is_active: true,
              created_at: new Date(),
              updated_at: new Date()
            };
            itemsWithProducts.push({ ...item, product: fallbackProduct });
          }
        }
        ordersWithItems.push({ ...order, items: itemsWithProducts });
      }

      setOrders(ordersWithItems);
    } catch (error) {
      console.error('Failed to load orders:', error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const toggleOrderExpanded = (orderId: number) => {
    setExpandedOrders(prev => {
      const newSet = new Set(prev);
      if (newSet.has(orderId)) {
        newSet.delete(orderId);
      } else {
        newSet.add(orderId);
      }
      return newSet;
    });
  };

  const getStatusColor = (status: OrderStatus): string => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'confirmed':
        return 'bg-blue-100 text-blue-800';
      case 'processing':
        return 'bg-purple-100 text-purple-800';
      case 'shipped':
        return 'bg-indigo-100 text-indigo-800';
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: OrderStatus) => {
    switch (status) {
      case 'pending':
      case 'confirmed':
      case 'processing':
        return <Package className="h-4 w-4" />;
      case 'shipped':
        return <Truck className="h-4 w-4" />;
      case 'delivered':
        return <Package className="h-4 w-4" />;
      default:
        return <Package className="h-4 w-4" />;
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
          <p className="mt-4 text-gray-600">Loading your orders...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">📦 Order History</h1>
        <p className="text-gray-600">
          {orders.length === 0 
            ? 'No orders yet' 
            : `${orders.length} order${orders.length !== 1 ? 's' : ''} found`
          }
        </p>
      </div>

      {orders.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">No orders yet</h3>
            <p className="text-gray-500">Your order history will appear here once you make a purchase.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isExpanded = expandedOrders.has(order.id);
            
            return (
              <Card key={order.id} className="overflow-hidden">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div>
                        <CardTitle className="flex items-center space-x-2">
                          <span>Order #{order.id}</span>
                          <Badge className={getStatusColor(order.status)}>
                            {getStatusIcon(order.status)}
                            <span className="ml-1 capitalize">{order.status}</span>
                          </Badge>
                        </CardTitle>
                        <div className="flex items-center space-x-4 text-sm text-gray-600 mt-1">
                          <div className="flex items-center space-x-1">
                            <Calendar className="h-4 w-4" />
                            <span>{formatDate(order.order_date)}</span>
                          </div>
                          {order.tracking_number && (
                            <div className="flex items-center space-x-1">
                              <Truck className="h-4 w-4" />
                              <span>Tracking: {order.tracking_number}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <p className="text-2xl font-bold text-purple-600">
                          ${order.total_amount.toFixed(2)}
                        </p>
                        <p className="text-sm text-gray-600">
                          {order.items.reduce((sum, item) => sum + item.quantity, 0)} items
                        </p>
                      </div>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleOrderExpanded(order.id)}
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                {isExpanded && (
                  <CardContent className="border-t bg-gray-50">
                    <div className="space-y-6">
                      {/* Shipping Address */}
                      <div>
                        <h4 className="font-semibold flex items-center space-x-2 mb-2">
                          <MapPin className="h-4 w-4" />
                          <span>Shipping Address</span>
                        </h4>
                        <p className="text-gray-600 ml-6">
                          {order.shipping_address}<br />
                          {order.shipping_city}, {order.shipping_state} {order.shipping_zip}
                        </p>
                      </div>

                      {/* Order Items */}
                      <div>
                        <h4 className="font-semibold flex items-center space-x-2 mb-3">
                          <Eye className="h-4 w-4" />
                          <span>Items Ordered</span>
                        </h4>
                        <div className="space-y-3 ml-6">
                          {order.items.map((item) => (
                            <div key={item.id} className="flex items-center justify-between bg-white p-3 rounded-lg">
                              <div className="flex items-center space-x-3">
                                <div className="w-12 h-12 bg-gradient-to-br from-purple-100 to-amber-100 rounded-lg flex items-center justify-center">
                                  {item.product.image_url ? (
                                    <img
                                      src={item.product.image_url}
                                      alt={item.product.name}
                                      className="w-full h-full object-cover rounded-lg"
                                    />
                                  ) : (
                                    <Package className="h-6 w-6 text-purple-400" />
                                  )}
                                </div>
                                <div>
                                  <p className="font-medium">{item.product.name}</p>
                                  <p className="text-sm text-gray-600">
                                    {item.product.alcohol_content}% ABV • {item.product.volume_ml}ml
                                  </p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="font-semibold">
                                  ${item.price_at_time.toFixed(2)} × {item.quantity}
                                </p>
                                <p className="text-sm text-gray-600">
                                  Total: ${(item.price_at_time * item.quantity).toFixed(2)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Delivery Status */}
                      {order.delivery_date && (
                        <div>
                          <h4 className="font-semibold flex items-center space-x-2 mb-2">
                            <Truck className="h-4 w-4" />
                            <span>Delivery Information</span>
                          </h4>
                          <p className="text-gray-600 ml-6">
                            Delivered on {formatDate(order.delivery_date)}
                          </p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}