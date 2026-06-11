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
import * as LocalAuthentication from "expo-local-authentication";
import * as Device from "expo-device";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api from "../api/axios";

export default function LoginScreen({ navigation }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);
  const [savedUser, setSavedUser] = useState(null);

  useEffect(() => {
    checkBiometricSupport();
    loadSavedStaff();
  }, []);

  const checkBiometricSupport = async () => {
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setIsBiometricSupported(compatible && enrolled);
      console.log("✅ Biometric Support:", { compatible, enrolled });
    } catch (e) {
      console.log("Biometric check error", e);
    }
  };

  const loadSavedStaff = async () => {
    const data = await AsyncStorage.getItem("STAFF_INFO");
    if (data) setSavedUser(JSON.parse(data));
  };

  const getDeviceId = () => Device.deviceName || "device_" + Date.now();

  const navigateByRole = (role) => {
    if (["Bep", "Bar"].includes(role)) {
      navigation.replace("Kitchen", { role });
    } else if (role === "PhucVu") {
      navigation.replace("Server");
    } else if (["QuanLy", "ThuNgan"].includes(role)) {
      Alert.alert(
        "Thông báo",
        "Chỉ nhân viên Bếp/Bar và Phục vụ mới có thể đăng nhập vào ứng dụng này.",
      );
    } else {
      Alert.alert("Thông báo", "Tài khoản không có quyền truy cập");
    }
  };

  // ====================== ĐĂNG NHẬP BẰNG MẬT KHẨU ======================
  const handleLogin = async () => {
    if (!username || !password) {
      return Alert.alert("Lỗi", "Vui lòng nhập đầy đủ thông tin");
    }

    setLoading(true);
    try {
      console.log("🔄 Đang gọi API login với:", username); // Debug

      const res = await api.post("/users/login", { username, password });

      console.log("✅ API Response:", res.data); // Debug

      if (res.data.message === 0) {
        const user = res.data.data;
        await AsyncStorage.setItem("STAFF_INFO", JSON.stringify(user));
        await AsyncStorage.setItem("SAVED_USERNAME", username);

        navigateByRole(user.Role);
        if (
          isBiometricSupported &&
          !user.BaoMat?.SuDungVanTay &&
          user.Role !== "QuanLy" &&
          user.Role !== "ThuNgan"
        ) {
          Alert.alert(
            "Bật xác thực nhanh?",
            `Bạn có muốn sử dụng Face ID / Vân tay để đăng nhập nhanh hơn ở lần sau không?`,
            [
              { text: "Để sau", onPress: () => navigateByRole(user.Role) },
              {
                text: "Bật ngay",
                onPress: () => enableBiometric(user._id),
              },
            ],
          );
        }
      } else {
        Alert.alert(
          "Thất bại",
          res.data.error || "Sai tài khoản hoặc mật khẩu",
        );
      }
    } catch (error) {
      Alert.alert(
        "Đăng nhập thất bại",
        error.response?.data?.error || "Tài khoản hoặc mật khẩu không đúng",
      );
    } finally {
      setLoading(false);
    }
  };

  // ====================== BIOMETRIC LOGIN ======================
  const handleBiometricLogin = async () => {
    if (!savedUser) {
      return Alert.alert(
        "Thông báo",
        "Vui lòng đăng nhập bằng mật khẩu lần đầu tiên",
      );
    }

    setLoading(true);
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Xác thực để đăng nhập",
        fallbackLabel: "Dùng mật khẩu",
        disableDeviceFallback: false,
      });

      if (result.success) {
        const deviceId = getDeviceId();

        const res = await api.post("/users/biometric-login", {
          userId: savedUser._id,
          deviceId,
        });

        if (res.data.message === 0) {
          await AsyncStorage.setItem(
            "STAFF_INFO",
            JSON.stringify(res.data.data),
          );
          navigateByRole(res.data.data.Role);
        } else {
          Alert.alert("Lỗi", res.data.error || "Xác thực thất bại");
        }
      }
    } catch (error) {
      console.error(error);
      Alert.alert(
        "Xác thực thất bại",
        "Vui lòng thử lại hoặc đăng nhập bằng mật khẩu",
      );
    } finally {
      setLoading(false);
    }
  };
  const enableBiometric = async (userId) => {
    try {
      const deviceId = getDeviceId();
      await api.post("/users/enable-biometric", { userId, deviceId });
      Alert.alert("Thành công", "Đã bật Face ID / Vân tay ✓");
    } catch (e) {
      Alert.alert("Thông báo", "Không thể bật sinh trắc học lúc này");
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
          <View style={styles.brandContainer}>
            <Text style={styles.logo}>PASTA STAFF</Text>
            <Text style={styles.subtitle}>HỆ THỐNG QUẢN LÝ NHÀ HÀNG</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.title}>Đăng nhập</Text>

            <Text style={styles.label}>TÊN ĐĂNG NHẬP</Text>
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

            <TouchableOpacity
              style={styles.loginButton}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.loginButtonText}>ĐĂNG NHẬP</Text>
              )}
            </TouchableOpacity>

            {isBiometricSupported && (
              <>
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
                  <Text style={styles.bioIcon}>🔐</Text>
                  <Text style={styles.bioText}>Đăng nhập Face ID/ Vân tay</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  scrollContent: { flexGrow: 1, justifyContent: "center", padding: 25 },
  brandContainer: { alignItems: "center", marginBottom: 40 },
  logo: { fontSize: 42, fontWeight: "900", color: "#EA580C", letterSpacing: 2 },
  subtitle: { fontSize: 13, color: "#64748B", marginTop: 8, fontWeight: "600" },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 28,
    padding: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#1E293B",
    textAlign: "center",
    marginBottom: 30,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
    marginLeft: 4,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 16,
    padding: 18,
    fontSize: 16,
    marginBottom: 20,
  },
  loginButton: {
    backgroundColor: "#EA580C",
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 10,
  },
  loginButtonText: { color: "#FFF", fontSize: 17, fontWeight: "700" },
  bioButton: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#10B981",
    backgroundColor: "#F0FDF4",
  },
  bioIcon: { fontSize: 26, marginRight: 10 },
  bioText: { fontSize: 16, fontWeight: "700", color: "#166534" },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
  },
  line: { flex: 1, height: 1, backgroundColor: "#E2E8F0" },
  orText: { color: "#64748B", marginHorizontal: 8 },
});
