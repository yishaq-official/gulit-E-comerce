import { createSlice } from '@reduxjs/toolkit';
// 👇 Import the helper
import { updateCart } from '../../utils/cartUtils';
import { readJSON } from '../../utils/safeStorage';

const defaultCart = { cartItems: [], shippingAddress: {}, paymentMethod: 'Chapa' };
const storedCart = readJSON('cart', defaultCart);
const initialState = {
  ...defaultCart,
  ...storedCart,
  cartItems: Array.isArray(storedCart?.cartItems) ? storedCart.cartItems : [],
  shippingAddress: storedCart?.shippingAddress && typeof storedCart.shippingAddress === 'object' ? storedCart.shippingAddress : {},
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addToCart: (state, action) => {
      const item = action.payload;
      const existItem = state.cartItems.find((x) => x._id === item._id);

      if (existItem) {
        state.cartItems = state.cartItems.map((x) =>
          x._id === existItem._id ? item : x
        );
      } else {
        state.cartItems = [...state.cartItems, item];
      }
      
      // 👇 Use the helper (Calculates prices + Saves to LocalStorage)
      return updateCart(state);
    },
    removeFromCart: (state, action) => {
      state.cartItems = state.cartItems.filter((x) => x._id !== action.payload);
      // 👇 Use the helper here too
      return updateCart(state);
    },
    saveShippingAddress: (state, action) => {
      state.shippingAddress = action.payload;
      return updateCart(state);
    },
    savePaymentMethod: (state, action) => {
      state.paymentMethod = action.payload;
      return updateCart(state);
    },
    clearCartItems: (state, action) => {
      state.cartItems = [];
      return updateCart(state);
    }
  },
});

export const { 
  addToCart, 
  removeFromCart, 
  saveShippingAddress, 
  savePaymentMethod, 
  clearCartItems 
} = cartSlice.actions;

export default cartSlice.reducer;