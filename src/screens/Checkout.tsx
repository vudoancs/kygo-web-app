'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCard, Wallet, Building2, MapPin, User as UserIcon } from 'lucide-react';
import { useAppContext } from '@/modules/app-state';
import { checkoutWeb } from '@/services/orders.service';
import { fetchMyProfile } from '@/services/users.service';
import { normalizePhone, PROFILE_RULES, updateMyAccount } from '@/modules/auth/my-profile.service';
import { getErrorMessage, HttpError } from '@/services/http/errors';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { webCheckoutPricing } from '@/libs/web-checkout-pricing';
import { useCartPriceRefresh } from '@/hooks/use-cart-price-refresh';
import { productKeys } from '@/hooks/use-products-query';
import { isPublicApiConfigured } from '@/libs/env';
import { ProductImage } from '@/components/ProductImage';
import {
  OrderSuccessDialog,
  type OrderSuccessSummary,
} from '@/components/OrderSuccessDialog';
import { DEFAULT_PICKUP_TIME, DEFAULT_RETURN_TIME } from '@/libs/vn-date';

const Checkout = () => {
  const { cart, user, clearCart, login } = useAppContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  const priceRefresh = useCartPriceRefresh();

  const [deliveryMethod, setDeliveryMethod] = useState<'delivery' | 'pickup'>('pickup');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'transfer' | 'online'>('cod');
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phoneNumber || '',
    address: '',
    city: '',
    district: '',
    notes: '',
  });
  const phoneEditedRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [successSummary, setSuccessSummary] = useState<OrderSuccessSummary | null>(null);
  const leaveAfterSuccessRef = useRef(false);

  // Redirect if cart is empty (không redirect khi đang hiện popup / đang chuyển sang my-orders)
  useEffect(() => {
    if (cart.length === 0 && !successOpen && !leaveAfterSuccessRef.current) {
      router.push('/cart');
    }
  }, [cart.length, router, successOpen]);

  useEffect(() => {
    if (!user) return;
    phoneEditedRef.current = false;
    let cancelled = false;
    const currentUser = user;
    fetchMyProfile()
      .then((profile) => {
        if (cancelled) return;
        const email = String(profile.email || currentUser.email || '').trim();
        const phone = String(profile.phoneNumber || '').trim();
        const name = String(profile.name || currentUser.name || '').trim();
        setFormData((prev) => ({
          ...prev,
          email: email || prev.email,
          phone: phoneEditedRef.current ? prev.phone : phone || prev.phone,
          name: name || prev.name,
        }));
        if (phone && phone !== currentUser.phoneNumber) {
          login({
            ...currentUser,
            phoneNumber: phone,
            email: email || currentUser.email,
            name: name || currentUser.name,
          });
        }
      })
      .catch(() => {
        if (cancelled) return;
        setFormData((prev) => ({
          ...prev,
          email: currentUser.email || prev.email,
          phone: phoneEditedRef.current ? prev.phone : currentUser.phoneNumber || prev.phone,
        }));
      });
    return () => {
      cancelled = true;
    };
    // Chỉ fetch khi đổi tài khoản — tránh vòng lặp khi login() cập nhật phoneNumber.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(price);
  };

  const { subtotal, discount, total } = webCheckoutPricing(cart);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'email') return;
    if (name === 'phone') phoneEditedRef.current = true;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const lockedInputClass =
    'w-full px-4 py-2 border border-gray-200 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed';
  const inputClass =
    'w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b8465f]/20 focus:border-[#b8465f]';

  const goToMyOrders = () => {
    leaveAfterSuccessRef.current = true;
    setSuccessOpen(false);
    setSuccessSummary(null);
    router.push('/my-orders');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      router.push('/login?redirect=/checkout');
      return;
    }

    const missingRentalInfo = cart.some(
      (item) => item.type === 'rent' && (!item.rentStartDate || !item.rentDuration),
    );
    if (missingRentalInfo) {
      alert('Vui lòng chọn ngày bắt đầu thuê và số ngày thuê cho sản phẩm thuê.');
      return;
    }

    if (!isPublicApiConfigured()) {
      alert('Chưa cấu hình API (NEXT_PUBLIC_API_URL). Không thể gửi đơn lên máy chủ.');
      return;
    }

    const phone = formData.phone.trim();
    const normalizedPhone = normalizePhone(phone);
    if (!PROFILE_RULES.phoneInputPattern.test(phone) || !PROFILE_RULES.phoneNormalizedPattern.test(normalizedPhone)) {
      alert('Số điện thoại không hợp lệ. Vui lòng kiểm tra lại.');
      return;
    }

    setSubmitting(true);
    try {
      const snapshot: Omit<OrderSuccessSummary, 'total'> = {
        items: cart.map((item) => ({ ...item })),
        deliveryMethod,
        address: formData.address,
        district: formData.district,
        city: formData.city,
      };

      const order = await checkoutWeb({
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: 1,
          type: item.type,
          unitPrice: Math.max(0, Number(item.price) || 0),
          ...(item.type === 'rent' && item.rentStartDate && item.rentDuration
            ? {
                rentStartDate: item.rentStartDate,
                rentEndDate: item.rentEndDate,
                rentDuration: item.rentDuration,
                pickupTime: DEFAULT_PICKUP_TIME,
                returnTime: DEFAULT_RETURN_TIME,
              }
            : {}),
        })),
        notes: formData.notes || undefined,
        deliveryMethod,
        phone: formData.phone || undefined,
        name: formData.name || undefined,
        address: formData.address || undefined,
        city: formData.city || undefined,
        district: formData.district || undefined,
      });

      try {
        const profile = await updateMyAccount({ phoneNumber: normalizedPhone });
        login({ ...user, phoneNumber: profile.phoneNumber });
      } catch {
        toast.error('Đơn hàng đã được đặt, nhưng chưa lưu được số điện thoại cho lần sau. Vui lòng cập nhật trong Thông tin tài khoản.');
      }

      setSuccessSummary({ ...snapshot, total: order.total });
      setSuccessOpen(true);
      clearCart();
    } catch (err) {
      if (
        err instanceof HttpError &&
        (err.body?.code === 'ORDER_PRICE_STALE' || err.message === 'order.price_stale')
      ) {
        // Tải lại giá hiện hành để khách kiểm tra giỏ trước khi đặt lại.
        await queryClient.invalidateQueries({ queryKey: productKeys.all });
        alert('Giá đã thay đổi, vui lòng kiểm tra lại giỏ hàng trước khi đặt hàng.');
      } else {
        alert(getErrorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-rose-100 rounded-full mb-4">
            <UserIcon className="w-8 h-8 text-[#b8465f]" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-gray-900 mb-2">Vui lòng đăng nhập</h2>
          <p className="text-gray-600 mb-6">Bạn cần đăng nhập để tiếp tục đặt hàng</p>
          <button
            onClick={() => router.push('/login?redirect=/checkout')}
            className="bg-[#b8465f] text-white px-8 py-3 rounded-lg hover:bg-[#9d3a50] transition-colors font-medium"
          >
            Đăng nhập ngay
          </button>
        </div>
      </div>
    );
  }

  if (successOpen) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <OrderSuccessDialog
          open={successOpen}
          summary={successSummary}
          onViewOrders={goToMyOrders}
          onThanks={goToMyOrders}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-serif text-3xl font-bold text-gray-900 mb-8">Thanh toán</h1>
      {priceRefresh.changedCount > 0 ? (
        <div role="status" className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Giá của một số sản phẩm đã được cập nhật.
        </div>
      ) : null}

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Checkout Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Customer Information */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="font-semibold text-lg text-gray-900 mb-4">Thông tin khách hàng</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Họ tên <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b8465f]/20 focus:border-[#b8465f]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Số điện thoại <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    required
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    readOnly
                    disabled
                    required
                    className={lockedInputClass}
                  />
                </div>
              </div>
            </div>

            {/* Delivery Method */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="font-semibold text-lg text-gray-900 mb-4">Hình thức nhận hàng</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('delivery')}
                  className={`p-4 border-2 rounded-lg text-left transition-colors ${
                    deliveryMethod === 'delivery'
                      ? 'border-[#b8465f] bg-rose-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <MapPin className={`w-5 h-5 ${deliveryMethod === 'delivery' ? 'text-[#b8465f]' : 'text-gray-400'}`} />
                    <span className="font-semibold">Giao hàng tận nơi</span>
                  </div>
                  <p className="text-sm text-gray-600">Phí vận chuyển: liên hệ sau</p>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryMethod('pickup')}
                  className={`p-4 border-2 rounded-lg transition-all cursor-pointer ${
                    deliveryMethod === 'pickup'
                      ? 'border-[#b8465f] bg-rose-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <Building2 className={`w-5 h-5 ${deliveryMethod === 'pickup' ? 'text-[#b8465f]' : 'text-gray-400'}`} />
                    <span className="font-semibold">Nhận tại showroom</span>
                  </div>
                  <p className="text-sm text-gray-600">33 Mỹ An 23, Phường Ngũ Hành Sơn, Tp Đà Nẵng</p>
                </button>
              </div>

              {deliveryMethod === 'delivery' && (
                <div className="space-y-4 pt-4 border-t border-gray-200">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Địa chỉ <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      name="address"
                      value={formData.address}
                      onChange={handleInputChange}
                      required={deliveryMethod === 'delivery'}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b8465f]/20 focus:border-[#b8465f]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Thành phố <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        name="city"
                        value={formData.city}
                        onChange={handleInputChange}
                        required={deliveryMethod === 'delivery'}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b8465f]/20 focus:border-[#b8465f]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Quận/Huyện <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        name="district"
                        value={formData.district}
                        onChange={handleInputChange}
                        required={deliveryMethod === 'delivery'}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b8465f]/20 focus:border-[#b8465f]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Payment Method */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="font-semibold text-lg text-gray-900 mb-4">Phương thức thanh toán</h2>
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`w-full p-4 border-2 rounded-lg text-left transition-colors ${
                    paymentMethod === 'cod'
                      ? 'border-[#b8465f] bg-rose-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Wallet className={`w-5 h-5 ${paymentMethod === 'cod' ? 'text-[#b8465f]' : 'text-gray-400'}`} />
                    <div>
                      <div className="font-semibold">Thanh toán khi nhận hàng (COD)</div>
                      <p className="text-sm text-gray-600">Thanh toán bằng tiền mặt khi nhận hàng</p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('transfer')}
                  className={`w-full p-4 border-2 rounded-lg text-left transition-colors ${
                    paymentMethod === 'transfer'
                      ? 'border-[#b8465f] bg-rose-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Building2 className={`w-5 h-5 ${paymentMethod === 'transfer' ? 'text-[#b8465f]' : 'text-gray-400'}`} />
                    <div>
                      <div className="font-semibold">Chuyển khoản ngân hàng</div>
                      <p className="text-sm text-gray-600">Chuyển khoản qua tài khoản ngân hàng</p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('online')}
                  className={`w-full p-4 border-2 rounded-lg text-left transition-colors ${
                    paymentMethod === 'online'
                      ? 'border-[#b8465f] bg-rose-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <CreditCard className={`w-5 h-5 ${paymentMethod === 'online' ? 'text-[#b8465f]' : 'text-gray-400'}`} />
                    <div>
                      <div className="font-semibold">Thanh toán online</div>
                      <p className="text-sm text-gray-600">VNPay, MoMo, thẻ quốc tế</p>
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Notes */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="font-semibold text-lg text-gray-900 mb-4">Ghi chú</h2>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleInputChange}
                rows={4}
                placeholder="Ghi chú về đơn hàng (tùy chọn)"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#b8465f]/20 focus:border-[#b8465f]"
              />
            </div>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 sticky top-24">
              <h2 className="font-serif text-xl font-bold text-gray-900 mb-4">Đơn hàng</h2>

              {/* Cart Items */}
              <div className="space-y-3 mb-4 pb-4 border-b border-gray-200">
                {cart.map((item) => (
                  <div key={item.id} className="flex gap-3">
                    <div className="w-16 h-20 bg-white rounded overflow-hidden flex-shrink-0">
                      <ProductImage src={item.image} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 line-clamp-2">{item.name}</p>
                      <p className="text-xs text-gray-600">Size: {item.size}</p>
                      <p className="text-sm font-semibold text-gray-900 mt-1">
                        {item.originalPrice && item.originalPrice > item.price ? (
                          <span className="mr-2 text-xs font-normal text-gray-400 line-through">
                            {formatPrice(item.originalPrice)}
                          </span>
                        ) : null}
                        {formatPrice(item.price)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-3 mb-4 pb-4 border-b border-gray-200">
                <div className="flex justify-between text-gray-600">
                  <span>Tạm tính</span>
                  <span className="font-medium text-gray-900">{formatPrice(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>Ưu đãi đặt web 12%</span>
                    <span>−{formatPrice(discount)}</span>
                  </div>
                )}
                {cart.some((item) => item.type === 'rent' && item.rentDuration === 1) && (
                  <p className="text-sm text-gray-600">Giá thuê 1 ngày đã có ưu đãi riêng.</p>
                )}
                <div className="flex justify-between text-gray-600">
                  <span>Phí vận chuyển</span>
                  <span className={`font-medium ${deliveryMethod === 'delivery' ? 'text-gray-900' : 'text-green-600'}`}>
                    {deliveryMethod === 'delivery' ? 'Liên hệ sau' : 'Miễn phí'}
                  </span>
                </div>
              </div>

              <div className="flex justify-between text-lg font-bold text-gray-900 mb-6">
                <span>Tổng cộng</span>
                <span className="text-[#b8465f]">{formatPrice(total)}</span>
              </div>

              <button
                type="submit"
                disabled={submitting || priceRefresh.isRefreshing}
                className="w-full bg-[#b8465f] hover:bg-[#9d3a50] disabled:opacity-60 text-white py-3 px-6 rounded-lg font-semibold transition-colors"
              >
                {submitting ? 'Đang gửi…' : 'Đặt hàng'}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Checkout;
