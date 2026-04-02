import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import {
  Bell,
  CheckCircle2,
  Navigation,
  Clock,
  LogOut,
} from "lucide-react-native";
import api from "../api/axios";

export default function ServerScreen({ navigation }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrders = async () => {
    try {
      // Gọi API với role PhucVu để lấy tất cả món của các bàn
      const res = await api.get("/orders/staff?role=PhucVu");
      if (res.data && res.data.success) {
        const allOrders = res.data.data;

        // LỌC: Chỉ hiện những bàn có món "Đã xong" (cần bưng) hoặc "Đang làm" (để theo dõi)
        // Những món "DaRaMon" (đã phục vụ rồi) sẽ ẩn đi
        const activeOrders = allOrders.filter((order) =>
          order.ChiTietMon.some((item) =>
            ["DaXong", "DangLam", "ChoBep"].includes(item.TrangThaiMon),
          ),
        );

        setOrders(activeOrders);
      }
    } catch (error) {
      console.error("Lỗi fetch orders phục vụ:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchOrders();
  }, []);

  // Hàm xác nhận đã bưng món ra bàn
  const handleConfirmServed = async (orderId, foodIdInOrder) => {
    try {
      // Gọi API cập nhật trạng thái món thành "DaRaMon"
      // Bạn có thể dùng chung API update-status hoặc tạo route /serve riêng
      const res = await api.put(`/orders/serve/${orderId}`, {
        itemId: foodIdInOrder, // ID của món cụ thể trong đơn
        role: "PhucVu",
      });

      if (res.data.message === 0) {
        fetchOrders();
        Alert.alert("Thành công", "Đã bưng món ra bàn");
        console.log(`✅ Đã bưng món ${foodIdInOrder} ra bàn`);
      }
    } catch (error) {
      Alert.alert("Lỗi", "Không thể cập nhật trạng thái phục vụ");
    }
  };

  const renderOrderItem = ({ item }) => {
    const itemsToServe = item.ChiTietMon.filter(
      (i) => i.TrangThaiMon === "DaXong",
    );
    const itemsPending = item.ChiTietMon.filter((i) =>
      ["DangLam", "ChoBep"].includes(i.TrangThaiMon),
    );

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.tableText}>
              {item.BanId?.SoBan || "Bàn ẩn"}
            </Text>
            <Text style={styles.areaText}>{item.BanId?.KhuVuc}</Text>
          </View>
          {itemsToServe.length > 0 && (
            <View style={styles.readyBadge}>
              <Bell size={16} color="#FFF" />
              <Text style={styles.readyText}>
                {itemsToServe.length} MÓN SẴN SÀNG
              </Text>
            </View>
          )}
        </View>

        <View style={styles.divider} />

        {/* Danh sách món ĐÃ XONG - Cần bưng ngay */}
        {itemsToServe.map((food, index) => (
          <TouchableOpacity
            // key={`ready-${index}`}
            key={food._id}
            style={styles.foodRowReady}
            onPress={() => handleConfirmServed(item._id, food._id)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.foodNameReady}>
                {food.SoLuong}x {food.TenMon?.vi || food.TenMon}
              </Text>
              <Text style={styles.subNote}>Bấm vào đây khi đã ra món ✅</Text>
            </View>
            <CheckCircle2 color="#22C55E" size={24} />
          </TouchableOpacity>
        ))}

        {/* Danh sách món ĐANG CHỜ - Chỉ để theo dõi */}
        {itemsPending.length > 0 && (
          <View style={styles.pendingSection}>
            <Text style={styles.pendingTitle}>Đang chế biến...</Text>
            {itemsPending.map((food, index) => (
              <Text key={`pending-${index}`} style={styles.foodNamePending}>
                • {food.SoLuong}x {food.TenMon?.vi || food.TenMon} (
                {food.TrangThaiMon === "DangLam" ? "🔥" : "⏳"})
              </Text>
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Navigation color="#3B82F6" size={28} />
          <Text style={styles.headerTitle}>PHỤC VỤ</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.replace("Login")}>
          <LogOut color="#94A3B8" size={24} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 50 }} color="#3B82F6" />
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
            <View style={styles.emptyContainer}>
              <CheckCircle2 color="#CBD5E1" size={80} />
              <Text style={styles.emptyText}>
                Tất cả các bàn đã được phục vụ xong!
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: {
    padding: 20,
    paddingTop: 50,
    backgroundColor: "#FFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 2,
  },
  headerLeft: { flexDirection: "row", alignItems: "center" },
  headerTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#1E293B",
    marginLeft: 10,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 5,
    borderLeftColor: "#3B82F6",
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  tableText: { fontSize: 22, fontWeight: "900", color: "#1E293B" },
  areaText: { color: "#64748B", fontWeight: "bold" },
  readyBadge: {
    backgroundColor: "#22C55E",
    flexDirection: "row",
    padding: 8,
    borderRadius: 12,
    alignItems: "center",
    gap: 5,
  },
  readyText: { color: "#FFF", fontSize: 11, fontWeight: "bold" },
  divider: { height: 1, backgroundColor: "#F1F5F9", marginVertical: 12 },
  foodRowReady: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0FDF4",
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#DCFCE7",
  },
  foodNameReady: { fontSize: 16, fontWeight: "bold", color: "#166534" },
  subNote: { fontSize: 11, color: "#15803d", marginTop: 2 },
  pendingSection: { marginTop: 10, paddingLeft: 5 },
  pendingTitle: {
    fontSize: 13,
    color: "#94A3B8",
    fontWeight: "bold",
    marginBottom: 5,
  },
  foodNamePending: { fontSize: 14, color: "#64748B", marginBottom: 3 },
  emptyContainer: { alignItems: "center", marginTop: 100 },
  emptyText: {
    textAlign: "center",
    color: "#94A3B8",
    fontWeight: "bold",
    marginTop: 20,
    fontSize: 16,
  },
});
