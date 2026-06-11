import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Vibration,
} from "react-native";
import {
  ChefHat,
  Play,
  CheckCircle,
  Clock,
  XCircle,
  LogOut,
  AlertTriangle,
  Bell,
  X,
  MessageCircle,
  CheckCircle2,
} from "lucide-react-native";
import api from "../api/axios";

let socketIo = null;
try {
  socketIo = require("socket.io-client").io;
} catch (e) {
  console.log(e);
}

const SOCKET_URL = "https://be-pasta.onrender.com";
export default function KitchenScreen({ route, navigation }) {
  const { role } = route.params;
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isModalNotiVisible, setIsModalNotiVisible] = useState(false);

  const [cancelModal, setCancelModal] = useState({
    visible: false,
    orderId: null,
    itemId: null,
    itemName: "",
    reason: "",
  });
  const socket = useMemo(() => {
    if (socketIo) {
      return socketIo(SOCKET_URL, { transports: ["websocket"] });
    }
    return { on: () => {}, off: () => {}, emit: () => {} };
  }, []);
  // Hàm lấy danh sách đơn hàng
  const fetchOrders = async (isFirstLoad = false) => {
    try {
      if (isFirstLoad) {
        setLoading(true);
      }
      const res = await api.get(`/orders/staff?role=${role}`);

      if (res.data) {
        const allOrders = res.data.data;
        const activeOrders = allOrders.filter((order) => {
          const itemsNeedToWork = order.ChiTietMon.filter(
            (i) => i.TrangThaiMon === "ChoBep" || i.TrangThaiMon === "DangLam",
          );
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
  const openNotifications = () => {
    // setUnreadCount(0);
    setIsModalNotiVisible(true);
  };

  useEffect(() => {
    fetchOrders(true);
    // --- LẮNG NGHE SOCKET REAL-TIME ---
    if (socket) {
      // 1. Lắng nghe đơn hàng mới từ khách
      socket.on("update_order", (newOrder) => {
        const newNoti = {
          id: "order-" + Date.now(),
          type: "NEW_ORDER",
          title: "CÓ ĐƠN HÀNG MỚI!",
          body: newOrder.message,
          time: new Date().toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        setNotifications((prev) => [newNoti, ...prev]);
        setUnreadCount((c) => c + 1);
        Vibration.vibrate([0, 300, 100, 300]);
        fetchOrders(false);
      });

      // 2. Lắng nghe khách hủy món
      socket.on("item-cancelled-by-customer", (data) => {
        const cancelNoti = {
          id: "cancel-" + Date.now(),
          type: "CANCEL_REQUEST",
          title: "KHÁCH HỦY MÓN!",
          body: data.message,
          time: new Date().toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        setNotifications((prev) => [cancelNoti, ...prev]);
        setUnreadCount((c) => c + 1);
        Vibration.vibrate([0, 500, 200, 500]);
        fetchOrders(false);
      });

      return () => {
        if (socket) {
          socket.off("update_order");
          socket.off("item-cancelled-by-customer");
        }
      };
    }
  }, [socket, role]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchOrders(false);
  }, [fetchOrders]);

  // Hàm cập nhật trạng thái (Bắt đầu làm / Hoàn thành)
  const handleUpdateStatus = async (orderId, newStatus) => {
    // 1. Sao lưu trạng thái cũ đề phòng sự cố mạng để rollback
    const previousOrders = [...orders];

    // 2. Thay đổi State giao diện ngay lập tức
    const updatedOrders = orders
      .map((order) => {
        if (order._id === orderId) {
          const updatedChiTietMon = order.ChiTietMon.map((item) => {
            // Nếu bấm BẮT ĐẦU -> Chuyển tất cả các món đang Chờ thành "DangLam"
            if (newStatus === "DangLam" && item.TrangThaiMon === "ChoBep") {
              return { ...item, TrangThaiMon: "DangLam" };
            }
            // Nếu bấm HOÀN THÀNH -> Chuyển tất cả các món đang làm thành "DaXong"
            if (newStatus === "DaXong" && item.TrangThaiMon === "DangLam") {
              return { ...item, TrangThaiMon: "DaXong" };
            }
            return item;
          });
          return { ...order, ChiTietMon: updatedChiTietMon };
        }
        return order;
      })
      .filter((order) => {
        // Lọc bỏ ngay thẻ đơn hàng khỏi màn hình nếu không còn món nào cần làm nữa (đã hoàn thành xong hết)
        const itemsNeedToWork = order.ChiTietMon.filter(
          (i) => i.TrangThaiMon === "ChoBep" || i.TrangThaiMon === "DangLam",
        );
        return itemsNeedToWork.length > 0;
      });

    setOrders(updatedOrders);
    try {
      console.log(`🚀 Đang cập nhật đơn ${orderId} sang ${newStatus}`);
      const res = await api.put(`/orders/staff/${orderId}`, {
        role: role,
        newStatus: newStatus,
      });
      console.log("📦 Phản hồi từ server:", res.data);
      if (res.data.message === 0) {
        console.log("✅ Đã cập nhật trạng thái:", res.data);

        fetchOrders(false);
      }
    } catch (error) {
      console.error(
        "❌ Lỗi cập nhật trạng thái:",
        error.response?.data || error.message,
      );
      setOrders(previousOrders);
      Alert.alert(
        "Lỗi kết nối",
        "Không thể cập nhật trạng thái lên hệ thống, vui lòng thử lại.",
      );
    }
  };

  const handleCancelItem = async () => {
    if (!cancelModal.reason.trim()) {
      Alert.alert(
        "Thông báo",
        "Vui lòng nhập lý do hủy món để thông báo tới khách hàng.",
      );
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await api.patch(`/orders/cancel-item`, {
        orderId: cancelModal.orderId,
        itemId: cancelModal.itemId,
        reason: cancelModal.reason,
        role: role,
      });

      if (res.data.success) {
        Alert.alert(
          "Thành công",
          "Món ăn đã được hủy. Hệ thống sẽ thông báo tới khách hàng.",
        );
        setCancelModal({ ...cancelModal, visible: false, reason: "" });
        fetchOrders(false);
      }
    } catch (error) {
      const errorMsg = error.response?.data?.error || "Lỗi khi hủy món";
      Alert.alert("Thất bại", errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };
  const renderOrderItem = ({ item }) => {
    const myItems = item.ChiTietMon.filter(
      (i) => i.TrangThaiMon === "ChoBep" || i.TrangThaiMon === "DangLam",
    );
    if (myItems.length === 0) return null;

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
        {myItems.map((food, index) => {
          const uniqueItemKey = `kitchen-item-${item._id}-${food._id || food.FoodId || index}-${index}`;
          return (
            <View key={uniqueItemKey} style={styles.foodRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.foodName}>
                  <Text style={styles.quantity}>{food.SoLuong}x</Text>{" "}
                  {food.TenMon?.vi || food.TenMon}
                </Text>
                {food.GhiChu && (
                  <Text style={styles.note}>📝 {food.GhiChu}</Text>
                )}
                {food.TuyChonDaChon?.map((opt, i) => (
                  <Text key={`opt-${i}`} style={styles.optionText}>
                    + {opt.Ten}
                  </Text>
                ))}
              </View>
              {food.TrangThaiMon === "ChoBep" && (
                <TouchableOpacity
                  onPress={() =>
                    setCancelModal({
                      visible: true,
                      orderId: item._id,
                      itemId: food._id,
                      itemName: food.TenMon?.vi || food.TenMon,
                      reason: "",
                    })
                  }
                  style={styles.cancelBtn}
                >
                  <XCircle size={20} color="#EF4444" />
                </TouchableOpacity>
              )}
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
          );
        })}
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
        <TouchableOpacity style={styles.iconBtn} onPress={openNotifications}>
          <Bell color="#EA580C" size={26} />
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
        {/* <ChefHat color="#EA580C" size={30} /> */}

        <Text style={styles.headerTitle}>
          {role === "Bep" ? "NHÀ BẾP" : "QUẦY BAR"}
        </Text>

        <TouchableOpacity
          onPress={() => navigation?.replace("LoginNew")}
          style={styles.iconBtn}
        >
          <LogOut size={22} color="#EF4444" />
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
      <Modal
        visible={isModalNotiVisible}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader1}>
              <Text style={styles.modalTitle}>
                THÔNG BÁO MỚI ({notifications.length})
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
                    Hiện không có thông báo nào
                  </Text>
                </View>
              ) : (
                notifications.map((n) => (
                  <View
                    key={n.id}
                    style={[
                      styles.notiCard,
                      n.type === "CANCEL_REQUEST" || n.type === "CUSTOMER_CALL"
                        ? styles.notiCardRed
                        : styles.notiCardBlue,
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          marginBottom: 4,
                        }}
                      >
                        {n.type === "NEW_ORDER" ? (
                          <Bell size={14} color="#3B82F6" />
                        ) : (
                          <AlertTriangle size={14} color="#EF4444" />
                        )}
                        <Text
                          style={[
                            styles.notiTitle,
                            n.type === "NEW_ORDER"
                              ? { color: "#3B82F6" }
                              : { color: "#EF4444" },
                          ]}
                        >
                          {n.title}
                        </Text>
                        <Text style={styles.notiTime}>{n.time}</Text>
                      </View>
                      <Text style={styles.notiBody}>{n.body}</Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.respondBtn,
                        n.type === "NEW_ORDER"
                          ? { backgroundColor: "#3B82F6" }
                          : { backgroundColor: "#EF4444" },
                      ]}
                      onPress={() => {
                        setNotifications(
                          (prev) => prev.filter((item) => item.id !== n.id),
                          setUnreadCount((c) => c - 1),
                        );
                        if (notifications.length <= 1)
                          setIsModalNotiVisible(false);
                      }}
                    >
                      <Text style={styles.respondBtnText}>XÓA</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>

            {notifications.length > 0 && (
              <TouchableOpacity
                style={{ marginTop: 15, alignSelf: "center" }}
                onPress={() => {
                  setNotifications([]);
                  setIsModalNotiVisible(false);
                  setUnreadCount(0);
                }}
              >
                <Text
                  style={{ color: "#94A3B8", fontWeight: "bold", fontSize: 12 }}
                >
                  XÓA TẤT CẢ
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
      <Modal visible={cancelModal.visible} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <AlertTriangle color="#EA580C" size={24} />
              <Text style={styles.modalTitle}>Lý do hủy món</Text>
            </View>

            <Text style={styles.modalTargetText}>
              Món ăn:{" "}
              <Text style={{ fontWeight: "bold", color: "#1E293B" }}>
                {cancelModal.itemName}
              </Text>
            </Text>

            <TextInput
              style={styles.reasonInput}
              placeholder="Nhập lý do"
              placeholderTextColor="#94A3B8"
              multiline
              value={cancelModal.reason}
              onChangeText={(text) =>
                setCancelModal({ ...cancelModal, reason: text })
              }
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.btnSecondary]}
                onPress={() =>
                  setCancelModal({ ...cancelModal, visible: false })
                }
                disabled={isSubmitting}
              >
                <Text style={styles.btnTextSecondary}>QUAY LẠI</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtn, styles.btnDanger]}
                onPress={handleCancelItem}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.btnText}>XÁC NHẬN</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  divider: {
    height: 1,

    backgroundColor: "#F1F5F9",
    marginVertical: 12,
  },
  foodRow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  foodName: { fontSize: 15, color: "#334155", fontWeight: "700" },
  quantity: { color: "#EA580C", fontWeight: "900" },
  note: { color: "#EF4444", fontSize: 11, marginTop: 2, fontStyle: "italic" },
  optionText: { color: "#94A3B8", fontSize: 11 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  bgOrange: { backgroundColor: "#FFF7ED" },
  bgBlue: { backgroundColor: "#EFF6FF" },
  statusText: { fontSize: 10, fontWeight: "800", color: "#607aa3" },
  cancelBtn: { padding: 6 },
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
  modalHeader1: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 10,
  },
  // modalTitle: {
  //   fontSize: 16,
  //   fontWeight: "900",
  //   color: "#1E293B",
  //   letterSpacing: 0.5,
  // },
  // modalOverlay: {
  //   flex: 1,
  //   backgroundColor: "rgba(0,0,0,0.6)",
  //   justifyContent: "center",
  //   padding: 25,
  // },
  // modalContent: { backgroundColor: "#FFF", borderRadius: 30, padding: 25 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 15,
  },
  modalTitle: { fontSize: 18, fontWeight: "900", color: "#1E293B" },
  modalTargetText: { fontSize: 14, color: "#64748B", marginBottom: 20 },
  reasonInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 15,
    padding: 15,
    height: 100,
    textAlignVertical: "top",
    color: "#1E293B",
    fontSize: 14,
    marginBottom: 20,
  },
  modalActions: { flexDirection: "row", gap: 12 },
  modalBtn: {
    flex: 1,
    height: 50,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  btnSecondary: { backgroundColor: "#F1F5F9" },
  btnDanger: { backgroundColor: "#EF4444" },
  btnTextSecondary: { color: "#64748B", fontWeight: "900", fontSize: 13 },
  notiCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    padding: 15,
    borderRadius: 18,
    marginBottom: 12,
    borderLeftWidth: 5,
  },
  notiCardRed: { borderLeftColor: "#EF4444" },
  notiCardBlue: { borderLeftColor: "#3B82F6" },
  notiTitle: { fontWeight: "900", fontSize: 13 },
  notiTime: { fontSize: 10, color: "#94A3B8", marginLeft: 5 },
  notiBody: { color: "#64748B", fontSize: 12, marginTop: 2 },
  respondBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  respondBtnText: { color: "#FFF", fontSize: 10, fontWeight: "900" },
  emptyNoti: { alignItems: "center", paddingVertical: 50 },
  emptyNotiText: {
    color: "#94A3B8",
    marginTop: 15,
    fontSize: 14,
    fontWeight: "bold",
  },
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
});
