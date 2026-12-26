import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FaTrash, FaArrowLeft, FaShoppingBag, FaTag } from 'react-icons/fa';
import { addToCart, removeFromCart } from '../store/slices/cartSlice';
import { BASE_URL } from '../store/slices/apiSlice';

const CartScreen = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const cart = useSelector((state) => state.cart);
  const { userInfo } = useSelector((state) => state.auth);
  const { cartItems } = cart;

  const addToCartHandler = async (product, qty) => {
    dispatch(addToCart({ ...product, qty }));
  };

  const removeFromCartHandler = (id) => {
    dispatch(removeFromCart(id));
  };

  const checkoutHandler = () => {
    if (userInfo) {
      navigate('/shipping');
    } else {
      navigate('/login?redirect=/shipping');
    }
  };

  // 💰 NEW: Calculate total savings across all discounted items in the cart
  const totalSavings = cartItems.reduce((acc, item) => {
    if (item.originalPrice && item.originalPrice > item.price) {
      return acc + ((item.originalPrice - item.price) * item.qty);
    }
    return acc;
  }, 0);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 py-10 px-4">
      <div className="container mx-auto max-w-6xl">
        <h1 className="text-3xl font-black text-gray-900 dark:text-white mb-8 flex items-center gap-3">
          <FaShoppingBag className="text-gray-900 dark:text-white" /> Shopping Cart
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          
          {/* 👈 LEFT: CART ITEMS */}
          <div className="lg:col-span-8">
            {cartItems.length === 0 ? (
              <div className="bg-white dark:bg-slate-800 p-12 rounded-[2rem] shadow-sm border border-gray-100 dark:border-slate-700 text-center flex flex-col items-center">
                <div className="w-24 h-24 bg-gray-50 dark:bg-slate-900 rounded-full flex items-center justify-center mb-6">
                   <FaShoppingBag className="text-gray-300 dark:text-slate-600 text-4xl" />
                </div>
                <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">Your cart is empty</h2>
                <p className="text-gray-500 dark:text-gray-400 mb-8">Looks like you haven't added anything to your cart yet.</p>
                <Link 
                  to="/" 
                  className="bg-red-500 hover:bg-red-600 text-white px-8 py-3.5 rounded-xl font-bold transition-all shadow-lg shadow-red-200"
                >
                  Start Shopping
                </Link>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden">
                <div className="p-6 md:p-8 space-y-6">
                  {cartItems.map((item) => (
                    <div key={item._id} className="flex flex-col md:flex-row items-center justify-between border-b border-gray-50 dark:border-slate-700 pb-6 last:border-0 last:pb-0 gap-6">
                      
                      {/* Product Info */}
                      <div className="flex items-center gap-6 w-full md:w-auto">
                        <img 
                          src={`${BASE_URL}${item.image}`} 
                          alt={item.name} 
                          className="w-24 h-24 object-contain mix-blend-multiply p-2 rounded-2xl bg-gray-50 border border-gray-100"
                        />
                        <div>
                          <Link to={`/product/${item._id}`} className="text-lg font-bold text-gray-800 dark:text-white hover:text-red-500 transition-colors block mb-1">
                            {item.name}
                          </Link>
                          {/* 💰 NEW: Show original price if discounted */}
                          <div className="text-sm font-medium">
                            <span className="text-gray-400">Unit Price: </span>
                            {item.originalPrice && item.originalPrice > item.price && (
                              <span className="text-gray-400 line-through mr-2">
                                {item.originalPrice.toLocaleString()} ETB
                              </span>
                            )}
                            <span className="text-red-600 font-bold">{item.price.toLocaleString()} ETB</span>
                          </div>
                        </div>
                      </div>

                      {/* Controls (Qty & Delete) */}
                      <div className="flex items-center justify-between w-full md:w-auto gap-8">
                        <select 
                          value={item.qty} 
                          onChange={(e) => addToCartHandler(item, Number(e.target.value))}
                          className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 font-bold text-gray-700 focus:outline-none focus:border-red-500"
                        >
                          {[...Array(Math.min(Math.max(Number(item.countInStock) || 1, 1), 20)).keys()].map((x) => (
                            <option key={x + 1} value={x + 1}>
                              {x + 1}
                            </option>
                          ))}
                        </select>
                        
                        <div className="text-lg font-black text-gray-900 dark:text-white w-24 text-right">
                          {(item.price * item.qty).toLocaleString(undefined, { minimumFractionDigits: 2 })} ETB
                        </div>

                        <button 
                          onClick={() => removeFromCartHandler(item._id)}
                          className="w-10 h-10 rounded-full bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors"
                        >
                          <FaTrash size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <Link to="/" className="inline-flex items-center gap-2 text-gray-500 hover:text-gray-900 font-bold transition-colors mt-6 ml-2">
              <FaArrowLeft size={12} /> Continue Shopping
            </Link>
          </div>

          {/* 👉 RIGHT: CART SUMMARY */}
          <div className="lg:col-span-4">
            <div className="bg-white dark:bg-slate-800 p-6 md:p-8 rounded-[2rem] shadow-xl shadow-gray-100 dark:shadow-none border border-gray-100 dark:border-slate-700 sticky top-24">
              <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-6 border-b border-gray-100 dark:border-slate-700 pb-4">Order Summary</h2>
              
              <div className="space-y-4 text-sm mb-6">
                 {/* Item Count & Subtotal */}
                 <div className="flex justify-between items-center text-gray-600 font-medium">
                    <span>Items ({cartItems.reduce((acc, item) => acc + item.qty, 0)}):</span>
                    <span>
                      {cartItems.reduce((acc, item) => acc + ((item.originalPrice || item.price) * item.qty), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} ETB
                    </span>
                 </div>

                 {/* 💰 NEW: Total Savings Banner */}
                 {totalSavings > 0 && (
                   <div className="flex justify-between items-center text-green-600 font-bold bg-green-50 p-3 rounded-xl">
                      <span className="flex items-center gap-2"><FaTag /> Total Savings:</span>
                      <span>- {totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2 })} ETB</span>
                   </div>
                 )}

                 {/* Final Total */}
                 <div className="flex justify-between items-center pt-4 border-t border-gray-100 dark:border-slate-700">
                    <span className="text-lg font-bold text-gray-900 dark:text-white">Total:</span>
                    <span className="text-3xl font-black text-red-600">
                      {cartItems.reduce((acc, item) => acc + item.qty * item.price, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} ETB
                    </span>
                 </div>
                 
                 <p className="text-xs text-gray-400 text-center mt-2">Taxes and shipping calculated at checkout.</p>
              </div>

              <button 
                type="button" 
                disabled={cartItems.length === 0}
                onClick={checkoutHandler}
                className="w-full bg-red-600 hover:bg-red-700 text-white py-4 rounded-xl font-black text-lg transition-all active:scale-95 disabled:bg-gray-300 disabled:cursor-not-allowed shadow-lg shadow-red-200"
              >
                Proceed to Checkout
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default CartScreen;