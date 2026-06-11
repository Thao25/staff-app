import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";

// Import các màn hình
import LoginScreen from "./src/screens/LoginScreen";
import LoginNewScreen from "./src/screens/login_new";
import KitchenScreen from "./src/screens/KitchenScreen";
import ServerScreen from "./src/screens/ServerScreen";
import HistoryScreen from "./src/screens/HistoryScreen";
import TableMapScreen from "./src/screens/TableMapScreen";
import Login from "./src/screens/login";
const Stack = createStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/*Màn hình login mới*/}
        <Stack.Screen name="LoginNew" component={LoginNewScreen} />
        {/* Màn hình đăng nhập */}
        {/* <Stack.Screen name="Login" component={LoginScreen} /> */}

        {/* Màn hình cho Bếp/Bar */}
        <Stack.Screen name="Kitchen" component={KitchenScreen} />

        {/* Màn hình cho Phục vụ */}
        <Stack.Screen name="Server" component={ServerScreen} />

        {/*Man hình lịch sử đơn hàng */}
        <Stack.Screen name="History" component={HistoryScreen} />

        {/*Màn hình sơ đồ bàn */}
        <Stack.Screen name="TableMap" component={TableMapScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
