import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api from "../api/axios";

export default function LoginScreen({ navigation }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!username || !password)
      return Alert.alert("Lỗi", "Vui lòng nhập đủ thông tin");
    setLoading(true);
    try {
      // Giả sử API login của bạn trả về: { success: true, user: { HoTen, Role, Username } }
      const res = await api.post("/users/login", {
        username: username,
        password: password,
      });
      console.log("Login response:", res.data.data);
      const user = res.data.data;
      await AsyncStorage.setItem("STAFF_INFO", JSON.stringify(user));

      // Phân luồng dựa trên Role
      if (["Bep", "Bar"].includes(user.Role)) {
        navigation.replace("Kitchen", { role: user.Role });
      } else if (user.Role === "PhucVu") {
        navigation.replace("Server");
      } else {
        Alert.alert(
          "Thông báo",
          "Chỉ nhân viên nhà hàng mới có quyền đăng nhập",
        );
      }
    } catch (error) {
      Alert.alert("Thất bại", "Sai tài khoản hoặc mật khẩu");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>PASTA STAFF</Text>
      <View style={styles.inputGroup}>
        <TextInput
          style={styles.input}
          placeholder="Username"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />
      </View>
      <TouchableOpacity
        style={styles.button}
        onPress={handleLogin}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFF" />
        ) : (
          <Text style={styles.buttonText}>ĐĂNG NHẬP</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
    justifyContent: "center",
    padding: 30,
  },
  logo: {
    fontSize: 36,
    fontWeight: "900",
    color: "#EA580C",
    textAlign: "center",
    marginBottom: 50,
    letterSpacing: 2,
  },
  input: {
    backgroundColor: "#F8FAFC",
    padding: 18,
    borderRadius: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  button: {
    backgroundColor: "#EA580C",
    padding: 18,
    borderRadius: 15,
    alignItems: "center",
    elevation: 5,
    shadowColor: "#EA580C",
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  buttonText: { color: "#FFF", fontWeight: "bold", fontSize: 16 },
});
