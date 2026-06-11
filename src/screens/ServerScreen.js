import React, { useEffect, useState, useCallback, useMemo } from "react";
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
  Modal,
  ScrollView,
  Vibration,
} from "react-native";
import {
  Bell,
  CheckCircle2,
  Navigation,
  LogOut,
  MoreVertical,
  MessageCircle,
  X,
  Send,
} from "lucide-react-native";
import api from "../api/axios";
import { io } from "socket.io-client";
const SOCKET_URL = "https://be-pasta.onrender.com";
export default function ServerScreen({ navigation }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [isModalNotiVisible, setIsModalNotiVisible] = useState(false);

  const socket = useMemo(
    () => io(SOCKET_URL, { transports: ["websocket"] }),
    [],
  );

  const fetchAllStaffNotifications = async () => {
    let combinedNotis = [];

    // Luồng 1: Lấy thông báo từ API staff (Món từ bếp xong)
    try {
      const resStaff = await api.get(`/notifications/staff`);
      if (resStaff.data?.success && Array.isArray(resStaff.data.data)) {
        const staffNotis = resStaff.data.data.map((n) => ({
          id: String(n._id || n.id),
          title: n.Title || "Món ăn sẵn sàng",
          body: n.Message,
          type: "STAFF_FOOD",
          tableId: n.tableId
            ? String(n.tableId)
            : String(n.OrderId?.BanId || ""),
          time: new Date(n.createdAt).toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        }));
        combinedNotis = [...staffNotis];
      }
    } catch (error) {
      console.warn("⚠️ Không thể tải thông báo từ API Staff:", error.message);
    }

    // Luồng 2: Lấy danh sách khách gọi bàn từ API Calling
    try {
      const resCalling = await api.get(`/tables/calling`);
      if (resCalling.data?.success && Array.isArray(resCalling.data.data)) {
        const callingNotis = resCalling.data.data.map((t, index) => ({
          id: `call-ui-${t.tableId || index}`,
          // 🌟 GIẢI PHÁP CHÍNH: Lấy chuẩn xác t.tableId từ Backend gửi về, không dùng t._id
          tableId: String(t.tableId || ""),
          title: t.title || "Khách gọi bàn",
          body: t.body || "Yêu cầu hỗ trợ tại bàn",
          type: "CUSTOMER_CALL",
          time: "Đang đợi",
        }));
        combinedNotis = [...combinedNotis, ...callingNotis];
      }
    } catch (error) {
      console.warn(
        "⚠️ Không thể tải danh sách bàn gọi từ API Calling:",
        error.message,
      );
    }

    setNotifications(combinedNotis);
  };
  // 3. Quản lý logic Socket và Interval
  useEffect(() => {
    fetchOrders();
    fetchAllStaffNotifications();

    // Lắng nghe yêu cầu hỗ trợ mới
    socket.on("new-notification", () => {
      // Khi có yêu cầu mới, fetch lại toàn bộ từ DB để đồng bộ danh sách gộp
      fetchAllStaffNotifications();
    });

    // Lắng nghe món ăn hoàn thành từ Bếp
    socket.on("notify_server_food_ready", () => {
      fetchAllStaffNotifications();
      fetchOrders();
    });

    // Lắng nghe đồng bộ khi máy khác đã xử lý
    socket.on("call-handled", () => {
      fetchAllStaffNotifications();
    });

    // Refresh dữ liệu mỗi 30s
    const interval = setInterval(() => {
      fetchOrders();
      fetchAllStaffNotifications();
    }, 30000);

    return () => {
      clearInterval(interval);
      socket.off("new-notification");
      socket.off("notify_server_food_ready");
      socket.off("call-handled");
    };
  }, [socket]);
  const totalBadge = useMemo(() => notifications.length, [notifications]);
  const handleActionNoti = async (noti) => {
    const previousNotis = [...notifications];
    setNotifications((prev) => prev.filter((n) => n.id !== noti.id));
    if (notifications.length <= 1) setIsModalNotiVisible(false);

    try {
      if (noti.type === "CUSTOMER_CALL") {
        // Reset trạng thái gọi bàn
        await api.put(`/tables/${noti.tableId}/reset-call`);
        socket.emit("staff-respond", { tableId: noti.tableId });
      } else {
        // Xóa thông báo món xong (đã xem)
        await api.delete(`/notifications/${noti.id}`);
      }
      // Cập nhật lại danh sách sau khi xử lý
      fetchAllStaffNotifications();
      if (notifications.length <= 1) setIsModalNotiVisible(false);
    } catch (error) {
      console.error("Lỗi xử lý thông báo:", error);
      setNotifications(previousNotis);
      Alert.alert(
        "Lỗi",
        "Không thể gửi dữ liệu lên máy chủ. Vui lòng thử lại!",
      );
    }
  };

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

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchOrders();
  }, []);

  const handleConfirmServed = async (orderId, foodIdInOrder) => {
    const previousOrders = [...orders];
    const updatedOrders = orders
      .map((order) => {
        if (order._id === orderId) {
          // Tìm món ăn vừa được bưng và đổi trạng thái của nó sang "DaRaMon" ở local
          const updatedChiTietMon = order.ChiTietMon.map((item) => {
            if (item._id === foodIdInOrder) {
              return { ...item, TrangThaiMon: "DaRaMon" };
            }
            return item;
          });

          return { ...order, ChiTietMon: updatedChiTietMon };
        }
        return order;
      })
      .filter((order) =>
        // Nếu sau khi bưng, đơn hàng không còn món nào thuộc trạng thái cần phục vụ nữa thì ẩn luôn cả thẻ bàn đó
        order.ChiTietMon.some((item) =>
          ["DaXong", "DangLam", "ChoBep"].includes(item.TrangThaiMon),
        ),
      );

    // Cập nhật lên màn hình ngay và luôn
    setOrders(updatedOrders);

    try {
      console.log(
        `🔄 Cập nhật serve cho OrderID: ${orderId}, FoodID: ${foodIdInOrder}`,
      );
      const res = await api.put(`/orders/serve/${orderId}`, {
        itemId: foodIdInOrder,
        role: "PhucVu",
      });

      console.log("✅ Phản hồi serve:", res.data);

      if (res.data.message === 0 || res.data.success) {
        fetchOrders();
        console.log(`✅ Đã mang món ${foodIdInOrder} ra bàn`);
      }
    } catch (error) {
      setOrders(previousOrders);
      Alert.alert(
        "Lỗi kết nối",
        "Không thể cập nhật trạng thái phục vụ, vui lòng thử lại!",
      );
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
        onPress: () => navigation.replace("LoginNew"),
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

        {itemsToServe.map((food, foodIdx) => {
          const uniqueFoodKey = `${item._id}-${food._id || food.FoodId?._id || foodIdx}-${foodIdx}`;
          return (
            <TouchableOpacity
              key={uniqueFoodKey}
              style={styles.foodRowReady}
              onPress={() => handleConfirmServed(item._id, food._id)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.foodNameReady}>
                  {food.SoLuong}x {food.TenMon?.vi || food.TenMon}
                </Text>
                <Text style={styles.subNote}>Xác nhận ra món ✅</Text>
              </View>
              <CheckCircle2 color="#22C55E" size={24} />
            </TouchableOpacity>
          );
        })}

        {itemsPending.length > 0 && (
          <View style={styles.pendingSection}>
            <Text style={styles.pendingTitle}>Đang chế biến...</Text>
            {itemsPending.map((food, pendingIdx) => {
              const uniquePendingKey = `pending-${item._id}-${food._id || pendingIdx}-${pendingIdx}`;
              return (
                <Text key={uniquePendingKey} style={styles.foodNamePending}>
                  {food.TrangThaiMon === "DangLam" ? "🔥  " : "⏳  "}
                  {food.SoLuong}x {food.TenMon?.vi || food.TenMon}
                </Text>
              );
            })}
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
          {/* <TouchableOpacity style={styles.iconBtn} onPress={onRefresh}>
            <Bell color="#FFF" size={24} />
            {totalReadyToServe > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{totalReadyToServe}</Text>
              </View>
            )}
          </TouchableOpacity> */}

          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => setIsModalNotiVisible(true)}
          >
            <Bell color="#FFF" size={24} />
            {totalBadge > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{totalBadge}</Text>
              </View>
            )}
          </TouchableOpacity>
          {/* <button
            onClick={() => setIsModalNotiVisible(true)}
            className="relative p-2 active:scale-90 transition-transform bg-white/10 rounded-full"
          >
            <Bell className="text-white" size={24} />
            {totalBadge > 0 && (
              <div className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold min-w-[18px] h-[18px] rounded-full flex items-center justify-center border-2 border-blue-600 px-1 shadow-sm">
                {totalBadge}
              </div>
            )}
          </button> */}
          {/* Menu 3 chấm */}
          <TouchableOpacity style={styles.iconBtn} onPress={openOptionMenu}>
            <MoreVertical color="#FFF" size={24} />
          </TouchableOpacity>
        </View>
      </View>
      <Modal
        visible={isModalNotiVisible}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                THÔNG BÁO ({notifications.length})
              </Text>
              <TouchableOpacity onPress={() => setIsModalNotiVisible(false)}>
                <X color="#64748B" size={24} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 400 }}>
              {notifications.length === 0 ? (
                <View style={styles.emptyNoti}>
                  <MessageCircle color="#CBD5E1" size={48} />
                  <Text style={styles.emptyNotiText}>
                    Hiện không có yêu cầu nào
                  </Text>
                </View>
              ) : (
                notifications.map((n, notiIdx) => {
                  const uniqueNotiKey = `noti-${n.id || notiIdx}-${notiIdx}`;
                  return (
                    <View
                      key={uniqueNotiKey}
                      style={[
                        styles.notiCard,
                        {
                          borderLeftColor:
                            n.type === "CUSTOMER_CALL" ? "#EF4444" : "#3B82F6",
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.notiTable,
                            {
                              color:
                                n.type === "CUSTOMER_CALL"
                                  ? "#EF4444"
                                  : "#3B82F6",
                            },
                          ]}
                        >
                          {n.title}
                        </Text>
                        <Text style={styles.notiBody}>{n.body}</Text>
                      </View>
                      <TouchableOpacity
                        style={[
                          styles.respondBtn,
                          {
                            backgroundColor:
                              n.type === "CUSTOMER_CALL"
                                ? "#EF4444"
                                : "#3B82F6",
                          },
                        ]}
                        onPress={() => handleActionNoti(n)}
                      >
                        <Send color="#FFF" size={16} />
                        <Text style={styles.respondBtnText}>
                          {n.type === "CUSTOMER_CALL" ? "ĐẾN NGAY" : "ĐÃ XEM"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
      {loading ? (
        <ActivityIndicator
          style={{ marginTop: 50 }}
          color="#3B82F6"
          size="large"
        />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item, idx) => `order-card-${item._id || idx}-${idx}`}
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
  tableText: { fontSize: 18, fontWeight: "900", color: "#eb591b" },
  areaText: { color: "#1a5fc0", fontWeight: "bold" },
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
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 20,
    minHeight: 350,
    maxHeight: "80%",
    elevation: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 10,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#1E293B",
    letterSpacing: 0.5,
  },
  notiCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    padding: 15,
    borderRadius: 18,
    marginBottom: 12,
    borderLeftWidth: 5,
    borderLeftColor: "#EF4444",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  notiTable: {
    fontWeight: "900",
    color: "#1E293B",
    fontSize: 15,
  },
  notiBody: {
    color: "#64748B",
    fontSize: 13,
    marginTop: 4,
    fontWeight: "500",
  },
  respondBtn: {
    backgroundColor: "#3B82F6",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 12,
  },
  respondBtnText: {
    color: "#FFF",
    fontSize: 11,
    fontWeight: "900",
  },
  emptyNoti: {
    alignItems: "center",
    paddingVertical: 50,
  },
  emptyNotiText: {
    color: "#94A3B8",
    marginTop: 15,
    fontSize: 14,
    fontWeight: "bold",
  },
});
