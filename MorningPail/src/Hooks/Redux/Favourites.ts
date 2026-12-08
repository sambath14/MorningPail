import { createSlice } from "@reduxjs/toolkit";

const FavouriteList = createSlice({
    name: 'FavouriteList',
    initialState: [],
    reducers: {
        saveFavouriteList: (state, action) => {
            return action.payload
        },
    }
})

export const { saveFavouriteList } = FavouriteList.actions

export default FavouriteList.reducer