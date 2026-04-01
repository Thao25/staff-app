import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

const instance = axios.create({
  baseURL: "https://be-pasta.onrender.com/api",
  timeout: 15000,
});

// Tự động đính kèm Token hoặc thông tin User vào Header nếu cần
instance.interceptors.request.use(async (config) => {
  const staffInfo = await AsyncStorage.getItem("STAFF_INFO");
  if (staffInfo) {
    const user = JSON.parse(staffInfo);
    config.headers["x-staff-role"] = user.Role;
  }
  return config;
});

export default instance;
