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
  StatusBar,
} from "react-native";
import {
  Bell,
  CheckCircle2,
  Navigation,
  LogOut,
  MoreVertical,
} from "lucide-react-native";
import api from "../api/axios";

export default function ServerScreen({ navigation }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const totalReadyToServe = orders.reduce((sum, order) => {
    const readyItems = order.ChiTietMon.filter(
      (i) => i.TrangThaiMon === "DaXong",
    );
    return sum + readyItems.length;
  }, 0);

  const fetchOrders = async () => {
    try {
      const res = await api.get("/orders/staff?role=PhucVu");
      if (res.data && res.data.success) {
        const allOrders = res.data.data;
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
    const interval = setInterval(fetchOrders, 15000);
    return () => clearInterval(interval);
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchOrders();
  }, []);

  const handleConfirmServed = async (orderId, foodIdInOrder) => {
    try {
      const res = await api.put(`/orders/serve/${orderId}`, {
        itemId: foodIdInOrder,
        role: "PhucVu",
      });

      if (res.data.message === 0 || res.data.success) {
        fetchOrders();
        console.log(`✅ Đã bưng món ${foodIdInOrder} ra bàn`);
      }
    } catch (error) {
      Alert.alert("Lỗi", "Không thể cập nhật trạng thái phục vụ");
    }
  };
  const openOptionMenu = () => {
    Alert.alert("Tùy chọn", "Chọn chức năng thực hiện", [
      {
        text: "📊 Lịch sử đơn hàng",
        onPress: () => navigation.navigate("TableMap"),
      },
      {
        text: "🚪 Đăng xuất",
        onPress: () => navigation.replace("Login"),
        style: "destructive",
      },
      { text: "Hủy", style: "cancel" },
    ]);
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
            <Text style={styles.tableText}>{item.BanId?.SoBan}</Text>
            <Text style={styles.areaText}>{item.BanId?.KhuVuc}</Text>
          </View>
          {itemsToServe.length > 0 && (
            <View style={styles.readyBadge}>
              <Bell size={14} color="#FFF" />
              <Text style={styles.readyText}>
                {itemsToServe.length} MÓN SẴN SÀNG
              </Text>
            </View>
          )}
        </View>

        <View style={styles.divider} />

        {itemsToServe.map((food) => (
          <TouchableOpacity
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

        {itemsPending.length > 0 && (
          <View style={styles.pendingSection}>
            <Text style={styles.pendingTitle}>Đang chế biến...</Text>
            {itemsPending.map((food, index) => (
              <Text key={index} style={styles.foodNamePending}>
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
      <StatusBar barStyle="light-content" />

      {/* HEADER  */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Navigation color="#FFF" size={24} />
          <Text style={styles.headerTitle}>PHỤC VỤ</Text>
        </View>

        <View style={styles.headerRight}>
          {/* Chuông thông báo với Badge đỏ */}
          <TouchableOpacity style={styles.iconBtn} onPress={onRefresh}>
            <Bell color="#FFF" size={24} />
            {totalReadyToServe > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{totalReadyToServe}</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Menu 3 chấm */}
          <TouchableOpacity style={styles.iconBtn} onPress={openOptionMenu}>
            <MoreVertical color="#FFF" size={24} />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator
          style={{ marginTop: 50 }}
          color="#3B82F6"
          size="large"
        />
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
              <Text style={styles.emptyText}>Tất cả đã phục vụ xong!</Text>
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
    paddingTop: 40,
    paddingBottom: 10,
    paddingHorizontal: 20,
    backgroundColor: "#3B82F6",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    // borderBottomLeftRadius: 20,
    // borderBottomRightRadius: 20,
    elevation: 5,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontSize: 20, fontWeight: "900", color: "#FFF" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 2,
    right: 2,
    backgroundColor: "#EF4444",
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: "#3B82F6",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#FFF", fontSize: 9, fontWeight: "bold" },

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
  tableText: { fontSize: 18, fontWeight: "900", color: "#1E293B" },
  areaText: { color: "#64748B", fontWeight: "bold" },
  readyBadge: {
    backgroundColor: "#22C55E",
    flexDirection: "row",
    padding: 6,
    borderRadius: 10,
    alignItems: "center",
    gap: 4,
  },
  readyText: { color: "#FFF", fontSize: 10, fontWeight: "bold" },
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
