import { createNativeStackNavigator, NativeStackNavigationProp } from "@react-navigation/native-stack"
import SplashScreen from "../../Screens/SplashScreen/SplashScreen";
import Login from "../../Screens/Auth/Login";
import Home from "../../Screens/Home/Home";
import Favourites from "../../Screens/Favourites/Favourites";
import BookDetails from "../../Screens/Home/BookDetails";

export type StackRoutes = {
  splash: undefined;
  login: undefined;
  home: undefined;
  favorites: undefined;
  bookDetails: {
    bookId: number;
  };
};

export type StackNavigationProps = NativeStackNavigationProp<StackRoutes>;

const StackNavigator = () => {
    const Stack = createNativeStackNavigator<StackRoutes>();
    
    return (
        <Stack.Navigator initialRouteName="splash" screenOptions={{headerShown:false}}>
            <Stack.Screen name="splash" component={SplashScreen} />
            <Stack.Screen name="login" component={Login} />
        </Stack.Navigator>
    )
}

export default StackNavigator