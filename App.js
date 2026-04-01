import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";

// Import các màn hình
import LoginScreen from "./src/screens/LoginScreen";
import KitchenScreen from "./src/screens/KitchenScreen"; // Bếp & Bar dùng chung logic này
// import ServerScreen from "./src/screens/ServerScreen"; // Màn hình Phục vụ

const Stack = createStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/* Màn hình đăng nhập */}
        <Stack.Screen name="Login" component={LoginScreen} />

        {/* Màn hình cho Bếp/Bar */}
        <Stack.Screen name="Kitchen" component={KitchenScreen} />

        {/* Màn hình cho Phục vụ */}
        {/* <Stack.Screen name="Server" component={ServerScreen} /> */}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
