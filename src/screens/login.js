import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  StatusBar,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ReactNativeBiometrics, { BiometryTypes } from "react-native-biometrics";

import api from "../api/axios";
// const api = {
//   post: async (url, data) => {
//     console.log(`Calling API: ${url}`, data);
//     // Giả lập phản hồi từ server
//     return new Promise((resolve) =>
//       setTimeout(
//         () =>
//           resolve({
//             data: {
//               success: true,
//               data: {
//                 HoTen: "Nhân viên Demo",
//                 Role: "PhucVu",
//                 Username: "staff01",
//               },
//             },
//           }),
//         1000,
//       ),
//     );
//   },
// };

export default function LoginScreen({ navigation }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [biometryType, setBiometryType] = useState(null);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);

  const rnBiometrics = new ReactNativeBiometrics();

  useEffect(() => {
    checkBiometricAvailability();
  }, []);

  // 1. Kiểm tra phần cứng thiết bị (Vân tay/FaceID)
  const checkBiometricAvailability = async () => {
    try {
      const { available, biometryType } =
        await rnBiometrics.isSensorAvailable();
      if (available) {
        setIsBiometricAvailable(true);
        setBiometryType(biometryType);
      }
    } catch (error) {
      console.log("Biometric check failed:", error);
    }
  };

  // 2. Hàm điều hướng phân quyền
  const navigateByRole = (user) => {
    if (!navigation) {
      Alert.alert(
        "Thành công",
        `Đăng nhập thành công với vai trò: ${user.Role}`,
      );
      return;
    }

    if (["Bep", "Bar"].includes(user.Role)) {
      navigation.replace("Kitchen", { role: user.Role });
    } else if (user.Role === "PhucVu") {
      navigation.replace("Server");
    } else {
      Alert.alert("Thông báo", "Chỉ nhân viên nhà hàng mới có quyền đăng nhập");
    }
  };

  // 3. Logic Đăng ký sinh trắc học qua Public Key (Lần đầu login thành công)
  const registerBiometrics = async (userEmail) => {
    try {
      const { publicKey } = await rnBiometrics.createKeys();
      // Gửi publicKey lên Backend để lưu vào hồ sơ nhân viên trong MongoDB
      await api.post("/users/register-biometric", {
        username: userEmail,
        publicKey: publicKey,
      });

      await AsyncStorage.setItem("BIOMETRIC_ENABLED", "true");
      await AsyncStorage.setItem("SAVED_USERNAME", userEmail);
      Alert.alert(
        "Thành công",
        "Đã kích hoạt xác thực sinh trắc học cho thiết bị này.",
      );
    } catch (error) {
      console.log("Register biometrics error:", error);
      Alert.alert("Lỗi", "Không thể thiết lập sinh trắc học.");
    }
  };

  // 4. Logic Đăng nhập bằng Chữ ký số (Signature) cho những lần sau
  const handleBiometricLogin = async () => {
    try {
      const isEnabled = await AsyncStorage.getItem("BIOMETRIC_ENABLED");
      const savedUsername = await AsyncStorage.getItem("SAVED_USERNAME");

      if (isEnabled !== "true" || !savedUsername) {
        return Alert.alert(
          "Thông báo",
          "Vui lòng đăng nhập bằng mật khẩu để kích hoạt sinh trắc học trước.",
        );
      }

      const timestamp = Math.floor(Date.now() / 1000).toString();
      const payload = `${savedUsername}_${timestamp}`;

      const { success, signature } = await rnBiometrics.createSignature({
        promptMessage: "Xác thực danh tính nhân viên",
        payload: payload,
      });

      if (success) {
        setLoading(true);
        // Gửi signature và payload lên Backend để verify bằng Public Key
        const res = await api.post("/users/login-biometric", {
          username: savedUsername,
          signature: signature,
          payload: payload,
        });

        const user = res.data.data;
        await AsyncStorage.setItem("STAFF_INFO", JSON.stringify(user));
        navigateByRole(user);
      }
    } catch (error) {
      Alert.alert(
        "Thất bại",
        "Xác thực sinh trắc học không thành công hoặc đã bị hủy.",
      );
    } finally {
      setLoading(false);
    }
  };

  // 5. Logic Đăng nhập truyền thống
  const handleLogin = async () => {
    if (!username || !password)
      return Alert.alert("Lỗi", "Vui lòng nhập đủ thông tin");

    setLoading(true);
    try {
      const res = await api.post("/users/login", {
        username: username,
        password: password,
      });

      const user = res.data.data;
      await AsyncStorage.setItem("STAFF_INFO", JSON.stringify(user));

      // Gợi ý kích hoạt sinh trắc học nếu máy hỗ trợ và chưa từng kích hoạt
      const isEnabled = await AsyncStorage.getItem("BIOMETRIC_ENABLED");
      if (isBiometricAvailable && isEnabled !== "true") {
        Alert.alert(
          "Xác thực nhanh",
          `Bạn có muốn dùng ${biometryType === BiometryTypes.FaceID ? "FaceID" : "Vân tay"} cho những lần đăng nhập sau không?`,
          [
            { text: "Để sau", onPress: () => navigateByRole(user) },
            {
              text: "Đồng ý",
              onPress: async () => {
                await registerBiometrics(username);
                navigateByRole(user);
              },
            },
          ],
        );
      } else {
        navigateByRole(user);
      }
    } catch (error) {
      Alert.alert("Thất bại", "Tài khoản hoặc mật khẩu không chính xác");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.logo}>PASTA STAFF</Text>
          <Text style={styles.subtitle}>HỆ THỐNG QUẢN LÝ NỘI BỘ</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>TÀI KHOẢN</Text>
            <TextInput
              style={styles.input}
              placeholder="Username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
            />
            <Text style={styles.label}>MẬT KHẨU</Text>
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

          {isBiometricAvailable && (
            <View style={styles.biometricArea}>
              <View style={styles.divider}>
                <View style={styles.line} />
                <Text style={styles.orText}>HOẶC</Text>
                <View style={styles.line} />
              </View>

              <TouchableOpacity
                style={styles.bioButton}
                onPress={handleBiometricLogin}
                disabled={loading}
              >
                <Text style={styles.bioIcon}>
                  {biometryType === BiometryTypes.FaceID ? "👤" : "☝️"}
                </Text>
                <Text style={styles.bioText}>
                  Sử dụng{" "}
                  {biometryType === BiometryTypes.FaceID ? "FaceID" : "Vân tay"}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 30,
  },
  logo: {
    fontSize: 40,
    fontWeight: "900",
    color: "#EA580C",
    textAlign: "center",
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#94A3B8",
    textAlign: "center",
    marginBottom: 50,
    letterSpacing: 2,
  },
  inputGroup: {
    marginBottom: 10,
  },
  label: {
    fontSize: 10,
    fontWeight: "900",
    color: "#64748B",
    marginBottom: 8,
    marginLeft: 5,
  },
  input: {
    backgroundColor: "#F8FAFC",
    padding: 18,
    borderRadius: 16,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    fontSize: 16,
    color: "#1E293B",
  },
  button: {
    backgroundColor: "#EA580C",
    padding: 20,
    borderRadius: 16,
    alignItems: "center",
    elevation: 4,
    shadowColor: "#EA580C",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    marginTop: 10,
  },
  buttonText: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 16,
    letterSpacing: 1,
  },
  biometricArea: {
    marginTop: 35,
    alignItems: "center",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginBottom: 25,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: "#F1F5F9",
  },
  orText: {
    fontSize: 10,
    color: "#CBD5E1",
    marginHorizontal: 15,
    fontWeight: "bold",
  },
  bioButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 25,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFF",
  },
  bioIcon: {
    fontSize: 26,
    marginRight: 12,
  },
  bioText: {
    fontSize: 14,
    color: "#475569",
    fontWeight: "700",
  },
});
