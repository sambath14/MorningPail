import { configureStore } from "@reduxjs/toolkit";
import FavouriteList from "./Favourites";

const store = configureStore({
    reducer: {
        favouriteList:FavouriteList
    }
})

export default store