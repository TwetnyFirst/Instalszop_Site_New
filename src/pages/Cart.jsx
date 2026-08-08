import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import products from '../../db/products.json';
import producers from '../../db/producers.json';

/**
 * Shopping Cart Page Component
 * Upgraded to a modern 3-step checkout flow (Koszyk -> Zamówienie -> Sukces)
 * 
 * Props:
 * - cart: Array of { sku, qty } objects
 * - removeFromCart: Function to remove a variant SKU from the cart
 * - updateQty: Function to adjust quantity by delta (+1 or -1)
 * - clearCart: Function to empty the cart after a successful checkout
 */
export default function Cart({ cart = [], removeFromCart, updateQty, clearCart }) {
  // 3-Step Flow state: 1 = Koszyk, 2 = Zamówienie, 3 = Zamówienie złożone
  const [currentStep, setCurrentStep] = useState(1);

  // Shipping methods (matching refs and design)
  const shippingMethods = [
    { id: 'poczta', name: 'Poczta Polska', price: 18.00, desc: 'Dostawa Poczta Polska (paczka polecona)', icon: '✉️' },
    { id: 'dpd', name: 'Kurier DPD', price: 15.00, desc: 'Dostawa kurierska pod wskazany adres', icon: '🚚' },
    { id: 'inpost', name: 'InPost Paczkomaty', price: 12.00, desc: 'Odbiór w wybranym Paczkomacie 24/7', icon: '📦' },
    { id: 'odbior', name: 'Odbiór osobisty', price: 0.00, desc: 'Odbierz w naszym punkcie stacjonarnym', icon: '🏪' },
  ];

  // Payment methods
  const paymentMethods = [
    { id: 'blik', name: 'BLIK', desc: 'Szybka płatność kodem mobilnym', fee: 0.00, icon: '📱' },
    { id: 'przelewy24', name: 'Przelewy24', desc: 'Przelew natychmiastowy lub karta płatnicza', fee: 0.00, icon: '💳' },
    { id: 'przelew', name: 'Przelew tradycyjny', desc: 'Standardowy przelew bankowy', fee: 0.00, icon: '🏛️' },
    { id: 'odbiorze', name: 'Przy odbiorze', desc: 'Płatność gotówką u kuriera / pobranie', fee: 3.00, icon: '💵' },
  ];

  // Selected configurations
  const [selectedShipping, setSelectedShipping] = useState('dpd');
  const [selectedPayment, setSelectedPayment] = useState('blik');

  // Coupon state
  const [showCouponInput, setShowCouponInput] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponDiscountPercent, setCouponDiscountPercent] = useState(0);

  // Checkout form details
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    clientType: 'osoba', // 'osoba' | 'firma'
    companyName: '',
    companyNip: '',
    street: '',
    zip: '',
    city: '',
    country: 'Polska',
    autoRegister: false,
    shippingSameAsBilling: true,
    shippingStreet: '',
    shippingZip: '',
    shippingCity: '',
    shippingCountry: 'Polska',
    acceptTerms: false,
    captchaChecked: false,
    comments: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [orderSummary, setOrderSummary] = useState(null);
  const [showSummaryDetails, setShowSummaryDetails] = useState(false);

  // Scroll to top on step change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentStep]);

  /**
   * Helper: Find base product and specific variant based on variant SKU
   */
  const getProductBySku = (sku) => {
    if (!sku || typeof sku !== 'string') return null;
    for (const product of products) {
      const variant = product.variants.find((v) => v.sku === sku);
      if (variant) {
        return { product, variant };
      }
    }
    return null;
  };

  /**
   * Helper: Resolve manufacturer name from database using ID
   */
  const getProducerName = (producerId) => {
    if (!producerId || typeof producerId !== 'number') return 'Inny';
    const brand = producers.find((p) => p.id === producerId);
    return brand ? brand.name : 'Inny';
  };

  // Build list of resolved items currently in the cart
  const resolvedItems = cart
    .map((item) => {
      const resolved = getProductBySku(item.sku);
      if (!resolved) return null;
      return {
        ...resolved,
        qty: item.qty,
      };
    })
    .filter(Boolean);

  // Calculate costs
  const productsSubtotal = resolvedItems.reduce((sum, item) => sum + (item.variant.price * item.qty), 0);
  const selectedShippingPrice = shippingMethods.find((m) => m.id === selectedShipping)?.price || 0;
  
  // Free delivery over 500 zł (matching standard cart promotion in Polish e-shops)
  const isFreeShippingApplied = productsSubtotal >= 500 && selectedShipping !== 'odbior';
  const finalShippingPrice = isFreeShippingApplied ? 0 : selectedShippingPrice;
  const shippingDiscount = isFreeShippingApplied ? selectedShippingPrice : 0;
  
  const paymentFee = paymentMethods.find((m) => m.id === selectedPayment)?.fee || 0;
  
  // Coupon Discount
  const couponDiscount = couponApplied ? productsSubtotal * (couponDiscountPercent / 100) : 0;
  
  const grandTotal = productsSubtotal + finalShippingPrice + paymentFee - couponDiscount;

  // Handle form changes
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  // Apply Coupon
  const handleApplyCoupon = (e) => {
    e.preventDefault();
    const code = couponCode.trim().toUpperCase();
    if (code === 'RABAT10' || code === 'INSTALSZOP') {
      setCouponDiscountPercent(10);
      setCouponApplied(true);
      setFormErrors(prev => ({ ...prev, coupon: null }));
    } else {
      setCouponApplied(false);
      setCouponDiscountPercent(0);
      setFormErrors(prev => ({ ...prev, coupon: 'Niepoprawny kod rabatowy' }));
    }
  };

  // Go to step 2
  const handleGoToStep2 = () => {
    if (resolvedItems.length === 0) return;
    setCurrentStep(2);
  };

  // Submit order (from step 2 to step 3)
  const handlePlaceOrder = (e) => {
    e.preventDefault();

    if (resolvedItems.length === 0) return;

    // Validate fields
    const errors = {};
    if (!formData.firstName.trim()) errors.firstName = 'Wymagane imię';
    if (!formData.lastName.trim()) errors.lastName = 'Wymagane nazwisko';
    if (!formData.email.trim() || !formData.email.includes('@')) errors.email = 'Wprowadź prawidłowy e-mail';
    if (!formData.phone.trim()) errors.phone = 'Wymagany numer telefonu';
    
    if (formData.clientType === 'firma') {
      if (!formData.companyName.trim()) errors.companyName = 'Wymagana nazwa firmy';
      if (!formData.companyNip.trim()) errors.companyNip = 'Wymagany NIP';
    }

    if (selectedShipping !== 'odbior') {
      if (!formData.street.trim()) errors.street = 'Wymagana ulica i numer';
      if (!formData.zip.trim()) errors.zip = 'Wymagany kod pocztowy';
      if (!formData.city.trim()) errors.city = 'Wymagane miasto';
    }

    if (!formData.shippingSameAsBilling && selectedShipping !== 'odbior') {
      if (!formData.shippingStreet.trim()) errors.shippingStreet = 'Wymagana ulica i numer dostawy';
      if (!formData.shippingZip.trim()) errors.shippingZip = 'Wymagany kod pocztowy dostawy';
      if (!formData.shippingCity.trim()) errors.shippingCity = 'Wymagane miasto dostawy';
    }

    if (!formData.acceptTerms) errors.acceptTerms = 'Musisz zaakceptować regulamin';
    if (!formData.captchaChecked) errors.captchaChecked = 'Potwierdź, że nie jesteś robotem';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      // Scroll to the first error
      const firstErrorKey = Object.keys(errors)[0];
      const errorEl = document.getElementById(firstErrorKey);
      if (errorEl) {
        errorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    // Capture order data for the confirmation screen
    const shippingMethodName = shippingMethods.find((m) => m.id === selectedShipping)?.name;
    const paymentMethodName = paymentMethods.find((m) => m.id === selectedPayment)?.name;

    setOrderSummary({
      items: resolvedItems,
      totals: {
        subtotal: productsSubtotal,
        shipping: finalShippingPrice,
        payment: paymentFee,
        discount: couponDiscount,
        total: grandTotal,
      },
      shipping: shippingMethodName,
      payment: paymentMethodName,
      customer: { ...formData },
      orderNumber: `IS-${Math.floor(100000 + Math.random() * 900000)}`,
      date: new Date().toLocaleDateString('pl-PL'),
    });

    // Reset local state and clear global cart state
    setCurrentStep(3);
    clearCart();
  };

  // Step 3: Success view
  if (currentStep === 3 && orderSummary) {
    return (
      <div className="cart-page-wrapper">
        {/* 3-Step Progress Indicator */}
        <div className="checkout-steps">
          <div className="step-item completed">
            <span className="step-number">✓</span>
            <span className="step-label">Koszyk</span>
          </div>
          <div className="step-line"></div>
          <div className="step-item completed">
            <span className="step-number">✓</span>
            <span className="step-label">Zamówienie</span>
          </div>
          <div className="step-line"></div>
          <div className="step-item active">
            <span className="step-number">3</span>
            <span className="step-label">Zamówienie złożone</span>
          </div>
        </div>

        <div className="checkout-success animate-fade-in">
          <div className="checkout-success__card">
            <div className="checkout-success__icon">✓</div>
            <h2 className="checkout-success__title">Dziękujemy za zamówienie!</h2>
            <p className="checkout-success__subtitle">
              Twoje zamówienie <strong>{orderSummary.orderNumber}</strong> zostało pomyślnie złożone.
            </p>

            <div className="checkout-success__details">
              <h3 className="details-title">Szczegóły zamówienia ({orderSummary.date}):</h3>
              <ul className="details-list">
                <li><strong>Odbiorca:</strong> {orderSummary.customer.firstName} {orderSummary.customer.lastName} {orderSummary.customer.clientType === 'firma' ? `(${orderSummary.customer.companyName}, NIP: ${orderSummary.customer.companyNip})` : ''}</li>
                <li><strong>Kontakt:</strong> tel. {orderSummary.customer.phone}, e-mail: {orderSummary.customer.email}</li>
                <li><strong>Dostawa:</strong> {orderSummary.shipping} {orderSummary.totals.shipping === 0 ? '(Darmowa)' : `(${orderSummary.totals.shipping.toFixed(2)} zł)`}</li>
                <li><strong>Płatność:</strong> {orderSummary.payment} {orderSummary.totals.payment > 0 ? `(+${orderSummary.totals.payment.toFixed(2)} zł)` : ''}</li>
                {orderSummary.customer.street && selectedShipping !== 'odbior' && (
                  <li>
                    <strong>Adres rozliczeniowy:</strong> {orderSummary.customer.street}, {orderSummary.customer.zip} {orderSummary.customer.city}
                  </li>
                )}
                {!orderSummary.customer.shippingSameAsBilling && selectedShipping !== 'odbior' && (
                  <li>
                    <strong>Adres do dostawy:</strong> {orderSummary.customer.shippingStreet}, {orderSummary.customer.shippingZip} {orderSummary.customer.shippingCity}
                  </li>
                )}
              </ul>

              <h3 className="details-title mt-4">Kupione produkty:</h3>
              <table className="checkout-success__products-table">
                <thead>
                  <tr>
                    <th>Nazwa</th>
                    <th>Ilość</th>
                    <th>Cena</th>
                  </tr>
                </thead>
                <tbody>
                  {orderSummary.items.map((item) => (
                    <tr key={item.variant.sku}>
                      <td>{item.product.name} ({item.variant.sku})</td>
                      <td>{item.qty} szt.</td>
                      <td>{(item.variant.price * item.qty).toFixed(2)} zł</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="checkout-success__total-price">
                Razem zapłacono: <strong>{orderSummary.totals.total.toFixed(2)} zł brutto</strong>
              </div>
            </div>

            <div className="checkout-success__actions">
              <Link to="/" className="btn-primary">Wróć do sklepu</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Empty cart view
  if (resolvedItems.length === 0 && currentStep !== 3) {
    return (
      <div className="cart-empty animate-fade-in" style={{ padding: '60px 0', textAlign: 'center' }}>
        <span className="cart-empty__icon" style={{ fontSize: '4rem', display: 'block', marginBottom: '20px', color: '#cbd5e1' }}>🛒</span>
        <h2 className="cart-empty__title" style={{ fontSize: '1.6rem', fontWeight: '800', marginBottom: '10px' }}>Twój koszyk jest pusty</h2>
        <p className="cart-empty__text" style={{ color: 'var(--text-gray)', marginBottom: '25px' }}>Nie dodałeś jeszcze żadnego produktu do koszyka.</p>
        <Link to="/" className="btn-primary" style={{ padding: '10px 24px', borderRadius: '4px', display: 'inline-block' }}>Przejdź do sklepu</Link>
      </div>
    );
  }

  return (
    <div className="cart-page-wrapper">
      {/* 3-Step Progress Indicator */}
      <div className="checkout-steps">
        <div className={`step-item ${currentStep === 1 ? 'active' : ''} ${currentStep > 1 ? 'completed' : ''}`}>
          <span className="step-number">{currentStep > 1 ? '✓' : '1'}</span>
          <span className="step-label">Koszyk</span>
        </div>
        <div className="step-line"></div>
        <div className={`step-item ${currentStep === 2 ? 'active' : ''} ${currentStep > 2 ? 'completed' : ''}`}>
          <span className="step-number">{currentStep > 2 ? '✓' : '2'}</span>
          <span className="step-label">Zamówienie</span>
        </div>
        <div className="step-line"></div>
        <div className="step-item">
          <span className="step-number">3</span>
          <span className="step-label">Zamówienie złożone</span>
        </div>
      </div>

      {currentStep === 1 ? (
        /* ==================== STEP 1: KOSZYK ==================== */
        <div className="cart-grid animate-fade-in">
          {/* Left Column: Products table & Shipping/Payment details */}
          <div className="cart-main-column">
            
            {/* Products List Block */}
            <div className="cart-card">
              <h3 className="cart-card__title">Towary</h3>
              <div className="table-responsive">
                <table className="cart-products-table">
                  <thead>
                    <tr>
                      <th>Produkt</th>
                      <th>Cena netto</th>
                      <th>Ilość</th>
                      <th>Wartość netto</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {resolvedItems.map((item) => (
                      <tr key={item.variant.sku}>
                        <td className="product-info-cell" data-label="Produkt">
                          <img 
                            src={item.product.mainImage || '/images/products/placeholder.png'} 
                            alt={item.product.name} 
                            className="product-img" 
                          />
                          <div className="product-title-group">
                            <span className="product-meta">{getProducerName(item.product.producerId)}</span>
                            <Link to={`/product/${item.product.slug}`} className="product-title">
                              {item.product.name}
                            </Link>
                            <span className="product-meta">SKU: {item.variant.sku} | Ø {item.variant.srednica} mm</span>
                            <Link to={`/product/${item.product.slug}`} className="product-edit-btn">Edytuj</Link>
                          </div>
                        </td>
                        <td data-label="Cena netto">
                          {item.variant.price.toFixed(2)} PLN
                        </td>
                        <td data-label="Ilość">
                          <div className="qty-selector">
                            <button 
                              type="button"
                              onClick={() => updateQty(item.variant.sku, -1)}
                              className="qty-btn"
                              disabled={item.qty <= 1}
                            >
                              -
                            </button>
                            <input 
                              type="text" 
                              readOnly 
                              value={item.qty} 
                              className="qty-input" 
                            />
                            <button 
                              type="button"
                              onClick={() => updateQty(item.variant.sku, 1)}
                              className="qty-btn"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td data-label="Wartość netto" style={{ fontWeight: '700', color: 'var(--primary-color)' }}>
                          {(item.variant.price * item.qty).toFixed(2)} PLN
                        </td>
                        <td className="product-remove-cell">
                          <button 
                            type="button"
                            onClick={() => removeFromCart(item.variant.sku)}
                            className="product-remove-btn"
                            title="Usuń z koszyka"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Delivery selection block */}
            <div className="cart-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px' }}>
                <h3 className="cart-card__title" style={{ border: 'none', margin: '0', padding: '0' }}>Dostawa</h3>
                
                {/* Kraj dostawy selector */}
                <div className="country-selector">
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-gray)', marginRight: '6px', fontWeight: '600' }}>Kraj dostawy:</span>
                  <div className="country-dropdown">
                    <span style={{ fontSize: '0.85rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      🇵🇱 Polska ▼
                    </span>
                  </div>
                </div>
              </div>

              <div className="options-group">
                {shippingMethods.map((method) => {
                  const isSelected = selectedShipping === method.id;
                  const originalPrice = method.price;
                  const displayPrice = productsSubtotal >= 500 && method.id !== 'odbior' ? 0.00 : originalPrice;
                  
                  return (
                    <label key={method.id} className={`option-label ${isSelected ? 'active' : ''}`}>
                      <input 
                        type="radio" 
                        name="shippingMethod" 
                        value={method.id}
                        checked={isSelected}
                        onChange={() => setSelectedShipping(method.id)}
                      />
                      <span className="option-icon-symbol" style={{ fontSize: '1.3rem', marginLeft: '5px' }}>{method.icon}</span>
                      <div className="option-info">
                        <span className="option-name">{method.name}</span>
                        <span className="option-desc">{method.desc}</span>
                      </div>
                      <span className="option-price">
                        {productsSubtotal >= 500 && method.id !== 'odbior' ? (
                          <span className="text-green-success" style={{ fontWeight: '700' }}>0.00 PLN</span>
                        ) : (
                          `${displayPrice.toFixed(2)} PLN`
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Payment selection block */}
            <div className="cart-card">
              <h3 className="cart-card__title">Płatność</h3>
              <div className="options-group">
                {paymentMethods.map((method) => {
                  const isSelected = selectedPayment === method.id;
                  return (
                    <label key={method.id} className={`option-label ${isSelected ? 'active' : ''}`}>
                      <input 
                        type="radio" 
                        name="paymentMethod" 
                        value={method.id}
                        checked={isSelected}
                        onChange={() => setSelectedPayment(method.id)}
                      />
                      <span className="option-icon-symbol" style={{ fontSize: '1.3rem', marginLeft: '5px' }}>{method.icon}</span>
                      <div className="option-info">
                        <span className="option-name">
                          {method.name}
                        </span>
                        <span className="option-desc">{method.desc}</span>
                      </div>
                      {method.fee > 0 && (
                        <span className="option-price" style={{ color: 'var(--text-gray)', fontSize: '0.8rem' }}>
                          +{method.fee.toFixed(2)} PLN
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Back action */}
            <div style={{ marginTop: '20px' }}>
              <Link to="/" className="btn-secondary" style={{ display: 'inline-block', padding: '10px 20px', borderRadius: '4px', textDecoration: 'none', border: '1px solid #cbd5e1', color: 'var(--text-dark)', fontWeight: '600', backgroundColor: '#ffffff' }}>
                Wróć do sklepu
              </Link>
            </div>

          </div>

          {/* Right Column: Pricing Summary */}
          <div className="cart-sidebar-column">
            <div className="cart-card summary-block">
              <h3 className="cart-card__title">Podsumowanie</h3>

              {/* Coupon check trigger */}
              <div className="coupon-checkbox-area" style={{ marginBottom: '15px', borderBottom: '1px solid var(--border-light)', paddingBottom: '12px' }}>
                <label className="checkbox-custom-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-dark)' }}>
                  <input 
                    type="checkbox" 
                    checked={showCouponInput} 
                    onChange={(e) => setShowCouponInput(e.target.checked)} 
                  />
                  <span>Chcę użyć kuponu rabatowego</span>
                </label>
                {showCouponInput && (
                  <form onSubmit={handleApplyCoupon} style={{ display: 'flex', gap: '8px', marginTop: '10px' }} className="animate-fade-in">
                    <input 
                      type="text" 
                      placeholder="Kod (np. RABAT10)" 
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      style={{ flex: 1, padding: '6px 10px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.85rem' }}
                    />
                    <button type="submit" className="btn-primary" style={{ padding: '6px 12px', borderRadius: '4px', border: 'none', fontSize: '0.8rem', fontWeight: '700', cursor: 'pointer' }}>
                      Zastosuj
                    </button>
                  </form>
                )}
                {couponApplied && (
                  <div className="text-green-success" style={{ fontSize: '0.8rem', fontWeight: '700', marginTop: '6px' }}>
                    ✓ Kod rabatowy (-10%) został pomyślnie naliczony!
                  </div>
                )}
                {formErrors.coupon && (
                  <div style={{ color: '#ef4444', fontSize: '0.8rem', fontWeight: '700', marginTop: '6px' }}>
                    ✕ {formErrors.coupon}
                  </div>
                )}
              </div>



              {/* Cost breakdown */}
              <div className="summary-lines">
                <div className="summary-line">
                  <span>Wartość koszyka</span>
                  <span>{productsSubtotal.toFixed(2)} PLN</span>
                </div>
                
                <div className="summary-line">
                  <span>Dostawa</span>
                  <span>
                    {isFreeShippingApplied ? (
                      <>
                        <span className="line-through-text" style={{ marginRight: '6px' }}>{selectedShippingPrice.toFixed(2)} PLN</span>
                        <strong className="text-green-success">0.00 PLN</strong>
                      </>
                    ) : (
                      `${selectedShippingPrice.toFixed(2)} PLN`
                    )}
                  </span>
                </div>

                {paymentFee > 0 && (
                  <div className="summary-line">
                    <span>Opłata za płatność</span>
                    <span>{paymentFee.toFixed(2)} PLN</span>
                  </div>
                )}

                {/* Show coupon discount line if active */}
                {couponApplied && (
                  <div className="summary-line text-green-success" style={{ fontWeight: '600' }}>
                    <span>Rabat kuponowy (10%)</span>
                    <span>-{couponDiscount.toFixed(2)} PLN</span>
                  </div>
                )}

                {/* Combined Rabat Line to match Screenshot_1 */}
                {couponDiscount > 0 && (
                  <div className="summary-line" style={{ color: '#c2410c', fontWeight: '700', borderTop: '1px dashed var(--border-light)', paddingTop: '8px', marginTop: '4px' }}>
                    <span>Łączny rabat:</span>
                    <span>-{couponDiscount.toFixed(2)} PLN</span>
                  </div>
                )}

                <div className="summary-line summary-line--total">
                  <span>Razem:</span>
                  <span>{grandTotal.toFixed(2)} PLN</span>
                </div>
              </div>

              {/* Next step button */}
              <button 
                type="button"
                onClick={handleGoToStep2}
                className="checkout-btn btn-primary"
                style={{ marginTop: '15px' }}
              >
                Zamawiam
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== STEP 2: ZAMÓWIENIE ==================== */
        <form onSubmit={handlePlaceOrder} className="cart-grid animate-fade-in">
          {/* Left Column: Checkout Inputs Form */}
          <div className="cart-main-column">
            
            {/* Dane kupującego */}
            <div className="cart-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px' }}>
                <h3 className="cart-card__title" style={{ border: 'none', margin: '0', padding: '0' }}>Dane kupującego</h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-gray)' }}>
                  Masz już konto? <a href="#login" onClick={e => e.preventDefault()} style={{ color: 'var(--primary-color)', fontWeight: '700', textDecoration: 'none' }}>Zaloguj się</a>
                </span>
              </div>

              <div className="checkout-form">
                {/* Client Type Toggle */}
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <div className="form-row" style={{ display: 'flex', gap: '20px' }}>
                    <label className="radio-custom-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: '600' }}>
                      <input 
                        type="radio" 
                        name="clientType" 
                        value="osoba"
                        checked={formData.clientType === 'osoba'}
                        onChange={handleInputChange} 
                      />
                      <span>Osoba fizyczna</span>
                    </label>
                    <label className="radio-custom-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: '600' }}>
                      <input 
                        type="radio" 
                        name="clientType" 
                        value="firma"
                        checked={formData.clientType === 'firma'}
                        onChange={handleInputChange} 
                      />
                      <span>Firma</span>
                    </label>
                  </div>
                </div>

                {/* Company fields */}
                {formData.clientType === 'firma' && (
                  <div className="form-row animate-fade-in" style={{ display: 'flex', gap: '15px', marginBottom: '5px' }}>
                    <div className="form-group" style={{ flex: 1 }} id="companyName">
                      <label htmlFor="companyName">Nazwa firmy *</label>
                      <input 
                        type="text" 
                        id="companyNameInput"
                        name="companyName" 
                        value={formData.companyName}
                        onChange={handleInputChange}
                        placeholder="Nazwa firmy Sp. z o.o."
                        className={formErrors.companyName ? 'input-error' : ''}
                      />
                      {formErrors.companyName && <span className="error-text">{formErrors.companyName}</span>}
                    </div>
                    <div className="form-group" style={{ flex: 1 }} id="companyNip">
                      <label htmlFor="companyNip">NIP *</label>
                      <input 
                        type="text" 
                        id="companyNipInput"
                        name="companyNip" 
                        value={formData.companyNip}
                        onChange={handleInputChange}
                        placeholder="PL1234567890"
                        className={formErrors.companyNip ? 'input-error' : ''}
                      />
                      {formErrors.companyNip && <span className="error-text">{formErrors.companyNip}</span>}
                    </div>
                  </div>
                )}

                {/* Name & Surname Row */}
                <div className="form-row" style={{ display: 'flex', gap: '15px' }}>
                  <div className="form-group" style={{ flex: 1 }} id="firstName">
                    <label htmlFor="firstName">Imię *</label>
                    <input 
                      type="text" 
                      id="firstNameInput"
                      name="firstName" 
                      value={formData.firstName}
                      onChange={handleInputChange}
                      placeholder="Jan"
                      className={formErrors.firstName ? 'input-error' : ''}
                    />
                    {formErrors.firstName && <span className="error-text">{formErrors.firstName}</span>}
                  </div>
                  <div className="form-group" style={{ flex: 1 }} id="lastName">
                    <label htmlFor="lastName">Nazwisko *</label>
                    <input 
                      type="text" 
                      id="lastNameInput"
                      name="lastName" 
                      value={formData.lastName}
                      onChange={handleInputChange}
                      placeholder="Kowalski"
                      className={formErrors.lastName ? 'input-error' : ''}
                    />
                    {formErrors.lastName && <span className="error-text">{formErrors.lastName}</span>}
                  </div>
                </div>

                {/* Email & Phone Row */}
                <div className="form-row" style={{ display: 'flex', gap: '15px' }}>
                  <div className="form-group" style={{ flex: 1 }} id="email">
                    <label htmlFor="email">E-mail *</label>
                    <input 
                      type="email" 
                      id="emailInput"
                      name="email" 
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="jan.kowalski@gmail.com"
                      className={formErrors.email ? 'input-error' : ''}
                    />
                    {formErrors.email && <span className="error-text">{formErrors.email}</span>}
                  </div>
                  <div className="form-group" style={{ flex: 1 }} id="phone">
                    <label htmlFor="phone">Telefon *</label>
                    <input 
                      type="tel" 
                      id="phoneInput"
                      name="phone" 
                      value={formData.phone}
                      onChange={handleInputChange}
                      placeholder="+48 123 456 789"
                      className={formErrors.phone ? 'input-error' : ''}
                    />
                    {formErrors.phone && <span className="error-text">{formErrors.phone}</span>}
                  </div>
                </div>

                {/* Billing Address Details (Hidden if Odbiór osobisty) */}
                {selectedShipping !== 'odbior' && (
                  <>
                    {/* Street and Postal Code Row */}
                    <div className="form-row" style={{ display: 'flex', gap: '15px' }}>
                      <div className="form-group" style={{ flex: 1.5 }} id="street">
                        <label htmlFor="street">Ulica z numerem *</label>
                        <input 
                          type="text" 
                          id="streetInput"
                          name="street" 
                          value={formData.street}
                          onChange={handleInputChange}
                          placeholder="Marszałkowska 12 m. 3"
                          className={formErrors.street ? 'input-error' : ''}
                        />
                        {formErrors.street && <span className="error-text">{formErrors.street}</span>}
                      </div>
                      <div className="form-group" style={{ flex: 1 }} id="zip">
                        <label htmlFor="zip">Kod pocztowy *</label>
                        <input 
                          type="text" 
                          id="zipInput"
                          name="zip" 
                          value={formData.zip}
                          onChange={handleInputChange}
                          placeholder="00-001"
                          className={formErrors.zip ? 'input-error' : ''}
                        />
                        {formErrors.zip && <span className="error-text">{formErrors.zip}</span>}
                      </div>
                    </div>

                    {/* City and Country Row */}
                    <div className="form-row" style={{ display: 'flex', gap: '15px' }}>
                      <div className="form-group" style={{ flex: 1.5 }} id="city">
                        <label htmlFor="city">Miasto *</label>
                        <input 
                          type="text" 
                          id="cityInput"
                          name="city" 
                          value={formData.city}
                          onChange={handleInputChange}
                          placeholder="Warszawa"
                          className={formErrors.city ? 'input-error' : ''}
                        />
                        {formErrors.city && <span className="error-text">{formErrors.city}</span>}
                      </div>
                      <div className="form-group" style={{ flex: 1 }}>
                        <label htmlFor="country">Państwo</label>
                        <input 
                          type="text" 
                          id="country" 
                          name="country" 
                          value={formData.country} 
                          disabled 
                          style={{ backgroundColor: '#f1f5f9', cursor: 'not-allowed' }}
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Auto Register check */}
                <div className="form-group" style={{ marginTop: '5px' }}>
                  <label className="checkbox-custom-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                    <input 
                      type="checkbox" 
                      name="autoRegister"
                      checked={formData.autoRegister}
                      onChange={handleInputChange} 
                    />
                    <span>Automatycznie utwórz konto</span>
                  </label>
                </div>

              </div>
            </div>

            {/* Adres dostawy */}
            {selectedShipping !== 'odbior' && (
              <div className="cart-card">
                <h3 className="cart-card__title">Adres dostawy</h3>
                <div className="form-group">
                  <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '15px' }}>
                    <label className="radio-custom-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: '600' }}>
                      <input 
                        type="radio" 
                        name="shippingSameAsBilling" 
                        value="true"
                        checked={formData.shippingSameAsBilling === true}
                        onChange={() => setFormData(prev => ({ ...prev, shippingSameAsBilling: true }))} 
                      />
                      <span>Adres dostawy taki sam jak kupującego</span>
                    </label>
                    <label className="radio-custom-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: '600' }}>
                      <input 
                        type="radio" 
                        name="shippingSameAsBilling" 
                        value="false"
                        checked={formData.shippingSameAsBilling === false}
                        onChange={() => setFormData(prev => ({ ...prev, shippingSameAsBilling: false }))} 
                      />
                      <span>Inny adres</span>
                    </label>
                  </div>
                </div>

                {/* Different shipping address details */}
                {!formData.shippingSameAsBilling && (
                  <div className="checkout-form animate-fade-in" style={{ borderTop: '1px dashed var(--border-light)', paddingTop: '15px' }}>
                    <div className="form-row" style={{ display: 'flex', gap: '15px' }}>
                      <div className="form-group" style={{ flex: 1.5 }} id="shippingStreet">
                        <label htmlFor="shippingStreet">Ulica z numerem (dostawa) *</label>
                        <input 
                          type="text" 
                          id="shippingStreetInput"
                          name="shippingStreet" 
                          value={formData.shippingStreet}
                          onChange={handleInputChange}
                          placeholder="ul. Krucza 4 m. 8"
                          className={formErrors.shippingStreet ? 'input-error' : ''}
                        />
                        {formErrors.shippingStreet && <span className="error-text">{formErrors.shippingStreet}</span>}
                      </div>
                      <div className="form-group" style={{ flex: 1 }} id="shippingZip">
                        <label htmlFor="shippingZip">Kod pocztowy (dostawa) *</label>
                        <input 
                          type="text" 
                          id="shippingZipInput"
                          name="shippingZip" 
                          value={formData.shippingZip}
                          onChange={handleInputChange}
                          placeholder="00-002"
                          className={formErrors.shippingZip ? 'input-error' : ''}
                        />
                        {formErrors.shippingZip && <span className="error-text">{formErrors.shippingZip}</span>}
                      </div>
                    </div>

                    <div className="form-row" style={{ display: 'flex', gap: '15px' }}>
                      <div className="form-group" style={{ flex: 1.5 }} id="shippingCity">
                        <label htmlFor="shippingCity">Miasto (dostawa) *</label>
                        <input 
                          type="text" 
                          id="shippingCityInput"
                          name="shippingCity" 
                          value={formData.shippingCity}
                          onChange={handleInputChange}
                          placeholder="Gdańsk"
                          className={formErrors.shippingCity ? 'input-error' : ''}
                        />
                        {formErrors.shippingCity && <span className="error-text">{formErrors.shippingCity}</span>}
                      </div>
                      <div className="form-group" style={{ flex: 1 }}>
                        <label htmlFor="shippingCountry">Państwo</label>
                        <input 
                          type="text" 
                          id="shippingCountry" 
                          name="shippingCountry" 
                          value={formData.shippingCountry} 
                          disabled 
                          style={{ backgroundColor: '#f1f5f9', cursor: 'not-allowed' }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Zgody formalne */}
            <div className="cart-card">
              <h3 className="cart-card__title">Zgody formalne</h3>
              <div className="checkout-form">
                
                <div className="form-group" id="acceptTerms">
                  <label className="checkbox-custom-label" style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                    <input 
                      type="checkbox" 
                      name="acceptTerms"
                      checked={formData.acceptTerms}
                      onChange={handleInputChange} 
                      style={{ marginTop: '3px' }}
                    />
                    <span>Przeczytałem <a href="#regulamin" onClick={e => e.preventDefault()} style={{ color: 'var(--primary-color)', fontWeight: '700', textDecoration: 'none' }}>regulamin</a> i akceptuję jego zasady. *</span>
                  </label>
                  {formErrors.acceptTerms && <span className="error-text">{formErrors.acceptTerms}</span>}
                </div>

                {/* Google reCAPTCHA Mockup */}
                <div className="form-group" style={{ marginTop: '10px' }} id="captchaChecked">
                  <div className="recaptcha-mockup">
                    <div className="recaptcha-left">
                      <label className="recaptcha-checkbox-container">
                        <input 
                          type="checkbox" 
                          name="captchaChecked"
                          checked={formData.captchaChecked} 
                          onChange={handleInputChange}
                        />
                        <span className="recaptcha-checkmark"></span>
                      </label>
                      <span className="recaptcha-label">Nie jestem robotem</span>
                    </div>
                    <div className="recaptcha-right">
                      <div className="recaptcha-logo-wrapper">
                        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#2669B7" strokeWidth="2.5">
                          <path d="M12 2A10 10 0 0 0 2 12c0 3.3.8 6.2 2.2 8.8l-1.4 1.4C1.3 19.5.5 16 0.5 12a11.5 11.5 0 0 1 23 0c0 4-.8 7.5-2.3 10.2l-1.4-1.4a10 10 0 0 0 2.2-8.8A10 10 0 0 0 12 2z" />
                          <path d="M12 6a6 6 0 0 0-6 6c0 1.6.5 3 1.3 4.2l-1.4 1.4C4.6 15.8 4 14 4 12a8 8 0 0 1 16 0c0 2-.6 3.8-1.9 5.6l-1.4-1.4a6 6 0 0 0 1.3-4.2A6 6 0 0 0 12 6z" />
                        </svg>
                        <div className="recaptcha-logo-text">
                          <span className="recaptcha-title">reCAPTCHA</span>
                          <span className="recaptcha-links"><a href="#privacy" onClick={e => e.preventDefault()}>Prywatność</a> - <a href="#terms" onClick={e => e.preventDefault()}>Warunki</a></span>
                        </div>
                      </div>
                    </div>
                  </div>
                  {formErrors.captchaChecked && <span className="error-text" style={{ marginTop: '5px' }}>{formErrors.captchaChecked}</span>}
                </div>

              </div>
            </div>

            {/* Uwagi do zamówienia */}
            <div className="cart-card">
              <h3 className="cart-card__title">Uwagi do zamówienia</h3>
              <div className="form-group">
                <textarea 
                  name="comments" 
                  id="comments"
                  rows="4" 
                  value={formData.comments}
                  onChange={handleInputChange}
                  placeholder="Komentarz..."
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '4px', fontFamily: 'inherit', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            {/* Towary inside Step 2 */}
            <div className="cart-card">
              <h3 className="cart-card__title">Towary</h3>
              <div className="table-responsive">
                <table className="cart-products-table" style={{ margin: '0' }}>
                  <thead>
                    <tr>
                      <th>Produkt</th>
                      <th>Cena netto</th>
                      <th>Ilość</th>
                      <th>Wartość netto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resolvedItems.map((item) => (
                      <tr key={item.variant.sku}>
                        <td className="product-info-cell" data-label="Produkt">
                          <img 
                            src={item.product.mainImage || '/images/products/placeholder.png'} 
                            alt={item.product.name} 
                            className="product-img" 
                            style={{ width: '45px', height: '45px' }}
                          />
                          <div className="product-title-group">
                            <Link to={`/product/${item.product.slug}`} className="product-title" style={{ fontSize: '0.88rem' }}>
                              {item.product.name}
                            </Link>
                            <span className="product-meta" style={{ fontSize: '0.75rem' }}>SKU: {item.variant.sku}</span>
                          </div>
                        </td>
                        <td data-label="Cena netto">
                          {item.variant.price.toFixed(2)} PLN
                        </td>
                        <td data-label="Ilość">
                          {item.qty} szt.
                        </td>
                        <td data-label="Wartość netto" style={{ fontWeight: '700', color: 'var(--primary-color)' }}>
                          {(item.variant.price * item.qty).toFixed(2)} PLN
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Navigation action */}
            <div style={{ marginTop: '20px', display: 'flex', gap: '15px' }}>
              <button 
                type="button"
                onClick={() => setCurrentStep(1)}
                className="btn-secondary"
                style={{ padding: '10px 20px', borderRadius: '4px', border: '1px solid #cbd5e1', color: 'var(--text-dark)', fontWeight: '600', backgroundColor: '#ffffff', cursor: 'pointer' }}
              >
                Wróć do koszyka
              </button>
            </div>

          </div>

          {/* Right Column: Order summary details */}
          <div className="cart-sidebar-column">
            <div className="cart-card summary-block">
              <h3 className="cart-card__title">Podsumowanie</h3>

              {/* Collapsed items trigger */}
              <div style={{ marginBottom: '15px', borderBottom: '1px solid var(--border-light)', paddingBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: '700', color: 'var(--text-dark)' }}>
                    {resolvedItems.length} {resolvedItems.length === 1 ? 'produkt' : 'produkty'}
                  </span>
                  <button 
                    type="button"
                    onClick={() => setShowSummaryDetails(!showSummaryDetails)}
                    style={{ background: 'none', border: 'none', color: 'var(--primary-color)', fontSize: '0.85rem', fontWeight: '700', cursor: 'pointer' }}
                  >
                    {showSummaryDetails ? 'Ukryj szczegóły ▲' : 'Pokaż szczegóły ▼'}
                  </button>
                </div>

                {showSummaryDetails && (
                  <div className="summary-expanded-items animate-fade-in" style={{ marginTop: '10px', maxHeight: '180px', overflowY: 'auto', backgroundColor: '#f8fafc', padding: '10px', borderRadius: '4px', border: '1px solid var(--border-light)' }}>
                    {resolvedItems.map((item) => (
                      <div key={item.variant.sku} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '8px', borderBottom: '1px dashed #e2e8f0', paddingBottom: '6px' }}>
                        <div style={{ maxWidth: '70%', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                          <strong>{item.qty}x</strong> {item.product.name}
                        </div>
                        <div style={{ fontWeight: '700' }}>
                          {(item.variant.price * item.qty).toFixed(2)} PLN
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Selected Methods Info */}
              <div className="summary-methods-info" style={{ marginBottom: '15px', borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: 'var(--text-gray)' }}>
                  <span style={{ fontSize: '1.1rem' }}>
                    {shippingMethods.find(m => m.id === selectedShipping)?.icon}
                  </span>
                  <div>
                    <span style={{ display: 'block', fontWeight: '600', color: 'var(--text-dark)' }}>Sposób dostawy:</span>
                    <span>{shippingMethods.find(m => m.id === selectedShipping)?.name}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: 'var(--text-gray)' }}>
                  <span style={{ fontSize: '1.1rem' }}>
                    {paymentMethods.find(m => m.id === selectedPayment)?.icon}
                  </span>
                  <div>
                    <span style={{ display: 'block', fontWeight: '600', color: 'var(--text-dark)' }}>Sposób płatności:</span>
                    <span>{paymentMethods.find(m => m.id === selectedPayment)?.name}</span>
                  </div>
                </div>
              </div>

              {/* Cost breakdown */}
              <div className="summary-lines">
                <div className="summary-line">
                  <span>Wartość koszyka</span>
                  <span>{productsSubtotal.toFixed(2)} PLN</span>
                </div>
                
                <div className="summary-line">
                  <span>Dostawa</span>
                  <span>
                    {isFreeShippingApplied ? (
                      <>
                        <span className="line-through-text" style={{ marginRight: '6px' }}>{selectedShippingPrice.toFixed(2)} PLN</span>
                        <strong className="text-green-success">0.00 PLN</strong>
                      </>
                    ) : (
                      `${selectedShippingPrice.toFixed(2)} PLN`
                    )}
                  </span>
                </div>

                {paymentFee > 0 && (
                  <div className="summary-line">
                    <span>Płatność</span>
                    <span>{paymentFee.toFixed(2)} PLN</span>
                  </div>
                )}

                {/* Show coupon discount line if active */}
                {couponApplied && (
                  <div className="summary-line text-green-success" style={{ fontWeight: '600' }}>
                    <span>Rabat kuponowy (10%)</span>
                    <span>-{couponDiscount.toFixed(2)} PLN</span>
                  </div>
                )}

                {couponDiscount > 0 && (
                  <div className="summary-line" style={{ color: '#c2410c', fontWeight: '700', borderTop: '1px dashed var(--border-light)', paddingTop: '8px', marginTop: '4px' }}>
                    <span>Łączny rabat:</span>
                    <span>-{couponDiscount.toFixed(2)} PLN</span>
                  </div>
                )}

                <div className="summary-line summary-line--total">
                  <span>Razem:</span>
                  <span>{grandTotal.toFixed(2)} PLN</span>
                </div>
              </div>

              {/* Submit Checkout Button */}
              <button 
                type="submit"
                className="checkout-btn btn-primary"
                style={{ marginTop: '15px' }}
              >
                Kupuję i płacę
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
