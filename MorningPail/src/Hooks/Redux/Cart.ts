import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Storage } from '../Storage';
import { CartItem } from '../../Screens/Utils/Types';

interface CartState {
  items: CartItem[];
  offerCode: string | null;
}

const initialState: CartState = {
  items: Storage.getCart(),
  offerCode: null,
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
          i.planDays === action.payload.planDays &&
          JSON.stringify(i.weekdays ?? []) ===
            JSON.stringify(action.payload.weekdays ?? []),
      );
      if (existing) {
        existing.quantity += action.payload.quantity;
      } else {
        state.items.push(action.payload);
      }
      Storage.setCart(state.items);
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
      Storage.setCart(state.items);
    },
    removeFromCart: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter(i => i.id !== action.payload);
      Storage.setCart(state.items);
    },
    setOfferCode: (state, action: PayloadAction<string | null>) => {
      state.offerCode = action.payload;
    },
    clearCart: state => {
      state.items = [];
      state.offerCode = null;
      Storage.setCart([]);
    },
  },
});

export const {
  addToCart,
  updateCartQuantity,
  removeFromCart,
  setOfferCode,
  clearCart,
} = cartSlice.actions;
export default cartSlice.reducer;
