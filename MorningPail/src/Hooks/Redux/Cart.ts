import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { CartItem } from '../../Screens/Utils/Types';

interface CartState {
  items: CartItem[];
  appliedCoupon: string | null;
  discountAmount: number;
}

const initialState: CartState = {
  items: [],
  appliedCoupon: null,
  discountAmount: 0,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addToCart: (state, action: PayloadAction<CartItem>) => {
      const existing = state.items.find(
        i =>
          i.product.id === action.payload.product.id &&
          i.orderType === action.payload.orderType &&
          i.frequency === action.payload.frequency &&
          i.duration === action.payload.duration,
      );
      if (existing) {
        existing.quantity += action.payload.quantity;
      } else {
        state.items.push(action.payload);
      }
    },
    updateCartQuantity: (
      state,
      action: PayloadAction<{ id: string; quantity: number }>,
    ) => {
      const item = state.items.find(i => i.id === action.payload.id);
      if (!item) {
        return;
      }
      if (action.payload.quantity <= 0) {
        state.items = state.items.filter(i => i.id !== action.payload.id);
      } else {
        item.quantity = action.payload.quantity;
      }
    },
    removeFromCart: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter(i => i.id !== action.payload);
    },
    applyCoupon: (
      state,
      action: PayloadAction<{ code: string; discountAmount: number }>,
    ) => {
      state.appliedCoupon = action.payload.code;
      state.discountAmount = action.payload.discountAmount;
    },
    clearCoupon: state => {
      state.appliedCoupon = null;
      state.discountAmount = 0;
    },
    clearCart: state => {
      state.items = [];
      state.appliedCoupon = null;
      state.discountAmount = 0;
    },
  },
});

export const {
  addToCart,
  updateCartQuantity,
  removeFromCart,
  applyCoupon,
  clearCoupon,
  clearCart,
} = cartSlice.actions;
export default cartSlice.reducer;
