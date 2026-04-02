import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { ChefHat, Play, CheckCircle, Clock } from "lucide-react-native";
import api from "../api/axios";

export default function KitchenScreen({ route, navigation }) {
  const { role } = route.params;
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Hàm lấy danh sách đơn hàng
  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/orders/staff?role=${role}`);

      if (res.data) {
        const allOrders = res.data.data;

        // LỌC NGAY TẠI ĐÂY: Chỉ giữ lại những đơn hàng có món CHƯA HOÀN THÀNH
        const activeOrders = allOrders.filter((order) => {
          // Kiểm tra xem trong đơn này có món nào thuộc khu vực (role)
          // và có trạng thái là Chờ hoặc Đang làm không
          const itemsNeedToWork = order.ChiTietMon.filter(
            (i) => i.TrangThaiMon === "ChoBep" || i.TrangThaiMon === "DangLam",
          );

          // Nếu đơn này có ít nhất 1 món cần làm thì mới giữ lại đơn này
          return itemsNeedToWork.length > 0;
        });

        setOrders(activeOrders);
      }
    } catch (error) {
      console.error("Lỗi fetch orders:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    // Sau này tích hợp Socket.io tại đây để tự load khi có đơn mới
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchOrders();
  }, []);

  // Hàm cập nhật trạng thái (Bắt đầu làm / Hoàn thành)
  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      console.log(`🚀 Đang cập nhật đơn ${orderId} sang ${newStatus}`);
      const res = await api.put(`/orders/staff/${orderId}`, {
        role: role,
        newStatus: newStatus,
      });
      if (res.data.message === 0) {
        console.log("✅ Đã cập nhật trạng thái:", res.data);
        Alert.alert("Thành công", "Đã cập nhật trạng thái món!");
        fetchOrders(); // Tải lại danh sách
      }
    } catch (error) {
      console.error(
        "❌ Lỗi cập nhật trạng thái:",
        error.response?.data || error.message,
      );
      Alert.alert("Lỗi", "Không thể kết nối với máy chủ để cập nhật");
    }
  };

  const renderOrderItem = ({ item }) => {
    // console.log("Món ăn đầu tiên:", item.ChiTietMon[0]);
    // Lọc lại lần nữa ở Mobile để chắc chắn chỉ hiện món của khu vực mình
    // const myItems = item.ChiTietMon.filter(
    //   (i) => i.FoodId?.KhuVucCheBien === role,
    // );
    // console.log(`So sánh: ${khuVucMon} với ${role}`);
    // const myItems = item.ChiTietMon.filter((i) => {
    //   // Nếu FoodId là object đã populate
    //   if (typeof i.FoodId === "object" && i.FoodId !== null) {
    //     return i.FoodId.KhuVucCheBien === role;
    //   }
    //   // Nếu Backend chưa kịp populate, ta tạm thời hiện tất cả để test UI
    //   return true;
    // });
    const myItems = item.ChiTietMon.filter(
      (i) => i.TrangThaiMon === "ChoBep" || i.TrangThaiMon === "DangLam",
    );
    if (myItems.length === 0) return null;
    // const myItems = item.ChiTietMon;
    // if (myItems.length === 0) return null;

    const hasWaiting = myItems.some((i) => i.TrangThaiMon === "ChoBep");
    const hasProcessing = myItems.some((i) => i.TrangThaiMon === "DangLam");

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.tableText}>
            {item.BanId?.SoBan} - {item.BanId?.KhuVuc}
          </Text>
          <Text style={styles.timeText}>
            {new Date(item.createdAt).toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
        </View>

        <View style={styles.divider} />

        {myItems.map((food, index) => (
          <View key={index} style={styles.foodRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.foodName}>
                <Text style={styles.quantity}>{food.SoLuong}x</Text>{" "}
                {food.TenMon?.vi || food.TenMon}
              </Text>
              {food.GhiChu && <Text style={styles.note}>📝 {food.GhiChu}</Text>}
              {food.TuyChonDaChon?.map((opt, i) => (
                <Text key={i} style={styles.optionText}>
                  + {opt.Ten}
                </Text>
              ))}
            </View>
            <View
              style={[
                styles.statusBadge,
                food.TrangThaiMon === "DangLam"
                  ? styles.bgBlue
                  : styles.bgOrange,
              ]}
            >
              <Text style={styles.statusText}>
                {food.TrangThaiMon === "DangLam" ? "Đang làm" : "Chờ"}
              </Text>
            </View>
          </View>
        ))}

        <View style={styles.actionRow}>
          {hasWaiting && (
            <TouchableOpacity
              style={[styles.btn, styles.btnStart]}
              onPress={() => handleUpdateStatus(item._id, "DangLam")}
            >
              <Play size={18} color="#FFF" fill="#FFF" />
              <Text style={styles.btnText}>BẮT ĐẦU</Text>
            </TouchableOpacity>
          )}
          {hasProcessing && (
            <TouchableOpacity
              style={[styles.btn, styles.btnDone]}
              onPress={() => handleUpdateStatus(item._id, "DaXong")}
            >
              <CheckCircle size={18} color="#FFF" />
              <Text style={styles.btnText}>HOÀN THÀNH</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ChefHat color="#EA580C" size={30} />
        <Text style={styles.headerTitle}>
          {role === "Bep" ? "NHÀ BẾP" : "QUẦY BAR"}
        </Text>
        <TouchableOpacity onPress={() => navigation.replace("Login")}>
          <Text style={{ color: "#94A3B8", fontWeight: "bold" }}>Thoát</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 50 }} color="#EA580C" />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item._id}
          renderItem={renderOrderItem}
          contentContainerStyle={{ padding: 16 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>Hết đơn rồi, nghỉ ngơi thôi! ☕</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F1F5F9" },
  header: {
    padding: 20,
    paddingTop: 50,
    backgroundColor: "#FFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 2,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1E293B",
    marginLeft: 10,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tableText: { fontSize: 18, fontWeight: "900", color: "#EA580C" },
  timeText: { color: "#64748B", fontSize: 13, fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#F1F5F9", marginVertical: 12 },
  foodRow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  foodName: { fontSize: 15, color: "#334155", fontWeight: "700" },
  quantity: { color: "#EA580C", fontWeight: "900" },
  note: { color: "#EF4444", fontSize: 11, marginTop: 2, fontStyle: "italic" },
  optionText: { color: "#94A3B8", fontSize: 11 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  bgOrange: { backgroundColor: "#FFF7ED" },
  bgBlue: { backgroundColor: "#EFF6FF" },
  statusText: { fontSize: 10, fontWeight: "bold" },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  btn: {
    flex: 1,
    flexDirection: "row",
    height: 45,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  btnStart: { backgroundColor: "#3B82F6" },
  btnDone: { backgroundColor: "#22C55E" },
  btnText: { color: "#FFF", fontWeight: "900", fontSize: 13 },
  empty: {
    textAlign: "center",
    marginTop: 100,
    color: "#94A3B8",
    fontWeight: "bold",
  },
});
