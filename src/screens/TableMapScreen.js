import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Modal,
} from "react-native";
import {
  LayoutGrid,
  X,
  Coffee,
  ChevronRight,
  Clock,
} from "lucide-react-native";
import api from "../api/axios";

export default function TableMapScreen({ navigation }) {
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [currentOrder, setCurrentOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchTables = async () => {
    try {
      const res = await api.get("/tables");
      setTables(res.data.data || res.data);
    } catch (error) {
      console.error("Lỗi tải bàn:", error);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchTables();
    const interval = setInterval(fetchTables, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleSelectTable = async (table) => {
    setSelectedTable(table);
    setIsModalOpen(true); // Mở trang chi tiết chồng lên
    setCurrentOrder(null);

    if (table.OrderHienTaiId) {
      setLoadingOrder(true);
      try {
        const res = await api.get(`/orders/${table.OrderHienTaiId}`);
        setCurrentOrder(res.data.data || res.data);
      } catch (error) {
        console.error("Lỗi tải đơn:", error);
      } finally {
        setLoadingOrder(false);
      }
    }
  };

  const getStatusInfo = (status) => {
    switch (status) {
      case "Trống":
        return { color: "#22C55E", bg: "#F0FDF4", icon: "🪑", label: "Trống" };
      case "Có Khách":
        return {
          color: "#EF4444",
          bg: "#FEF2F2",
          icon: "🍽️",
          label: "Có Khách",
        };
      case "Chờ thanh toán":
        return {
          color: "#F59E0B",
          bg: "#FFFBEB",
          icon: "🧾",
          label: "Chờ thanh toán",
        };
      default:
        return { color: "#64748B", bg: "#F8FAFC", icon: "⚪", label: status };
    }
  };

  const groupedTables = tables.reduce((groups, table) => {
    const khuVuc = table.KhuVuc || "Khác";
    if (!groups[khuVuc]) groups[khuVuc] = [];
    groups[khuVuc].push(table);
    return groups;
  }, {});

  return (
    <View style={styles.container}>
      {/* HEADER CHÍNH */}
      <View style={styles.header}>
        <X
          color="#1E293B"
          size={24}
          onPress={() => navigation.replace("Server")}
        />
        <Text style={styles.headerTitle}>SƠ ĐỒ BÀN</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 15 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchTables();
            }}
          />
        }
      >
        {Object.entries(groupedTables).map(([khuVuc, tablesInZone]) => (
          <View key={khuVuc} style={styles.zoneBox}>
            <Text style={styles.zoneTitle}>{khuVuc.toUpperCase()}</Text>
            <View style={styles.grid}>
              {tablesInZone.map((table) => {
                const info = getStatusInfo(table.TrangThai);
                return (
                  <TouchableOpacity
                    key={table._id}
                    onPress={() => handleSelectTable(table)}
                    style={[
                      styles.tableCard,
                      {
                        backgroundColor: info.bg,
                        borderColor: info.color + "30",
                      },
                    ]}
                  >
                    <Text style={styles.tableIcon}>{info.icon}</Text>
                    <Text style={[styles.tableName, { color: "#1E293B" }]}>
                      {table.SoBan}
                    </Text>
                    <Text style={[styles.statusText, { color: info.color }]}>
                      {info.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>

      {/* MODAL CHI TIẾT BÀN  */}
      <Modal visible={isModalOpen} animationType="slide" transparent={false}>
        <View style={styles.modalContainer}>
          {/* MODAL HEADER */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => setIsModalOpen(false)}
              style={styles.closeBtn}
            >
              <X color="#1E293B" size={28} />
            </TouchableOpacity>
            <View style={styles.modalHeaderTitle}>
              <Text style={styles.modalTableText}>{selectedTable?.SoBan}</Text>
              <Text style={styles.modalAreaText}>{selectedTable?.KhuVuc}</Text>
            </View>
            <View style={{ width: 40 }} />
          </View>

          <View style={styles.modalBody}>
            {loadingOrder ? (
              <ActivityIndicator
                color="#3B82F6"
                size="large"
                style={{ marginTop: 50 }}
              />
            ) : currentOrder ? (
              <>
                <View style={styles.orderInfoHead}>
                  <Text style={styles.orderIdText}>
                    Mã đơn: #{currentOrder._id?.slice(-6).toUpperCase()}
                  </Text>
                  <Text style={styles.orderTimeText}>
                    🕒{" "}
                    {new Date(currentOrder.createdAt).toLocaleTimeString(
                      "vi-VN",
                    )}
                  </Text>
                </View>

                <FlatList
                  data={currentOrder.ChiTietMon}
                  keyExtractor={(item, index) => index.toString()}
                  renderItem={({ item }) => {
                    let statusLabel = "Đang chờ...";
                    let statusColor = "#64748B";

                    if (item.TrangThaiMon === "DangLam") {
                      statusLabel = "Đang chế biến 🔥";
                      statusColor = "#3B82F6";
                    } else if (item.TrangThaiMon === "DaXong") {
                      statusLabel = "Đã làm xong ✅";
                      statusColor = "#22C55E";
                    } else if (item.TrangThaiMon === "DaRaMon") {
                      statusLabel = "Đã phục vụ 🍴";
                      statusColor = "#A855F7";
                    }

                    return (
                      <View style={styles.foodRow}>
                        <View style={styles.foodQtyCircle}>
                          <Text style={styles.foodQtyText}>{item.SoLuong}</Text>
                        </View>
                        <View style={{ flex: 1, marginLeft: 12 }}>
                          <Text style={styles.foodNameText}>
                            {item.TenMon?.vi || item.TenMon}
                          </Text>
                          {item.GhiChu && (
                            <Text style={styles.foodNoteText}>
                              📝 {item.GhiChu}
                            </Text>
                          )}
                          <Text
                            style={[
                              styles.itemStatusBadge,
                              { color: statusColor },
                            ]}
                          >
                            ● {statusLabel}
                          </Text>
                        </View>
                        <Text style={styles.foodPriceText}>
                          {item.GiaDonVi.toLocaleString()}đ
                        </Text>
                      </View>
                    );
                  }} // Kết thúc renderItem tại đây
                  contentContainerStyle={{ paddingBottom: 100 }}
                />

                {/* BOTTOM TOTAL BAR */}
                <View style={styles.footerAction}>
                  <View>
                    <Text style={styles.totalLabelText}>TỔNG CỘNG</Text>
                    <Text style={styles.totalValueText}>
                      {currentOrder.TongTien?.toLocaleString()} VNĐ
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadgeFinal,
                      {
                        backgroundColor: getStatusInfo(selectedTable?.TrangThai)
                          .bg,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: getStatusInfo(selectedTable?.TrangThai).color,
                        fontWeight: "bold",
                      }}
                    >
                      {selectedTable?.TrangThai}
                    </Text>
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.emptyOrderView}>
                <Coffee color="#CBD5E1" size={80} />
                <Text style={styles.emptyOrderText}>
                  Bàn này hiện chưa có món
                </Text>
                <TouchableOpacity
                  onPress={() => setIsModalOpen(false)}
                  style={styles.backBtn}
                >
                  <Text style={styles.backBtnText}>Quay lại sơ đồ</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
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
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    marginLeft: 12,
    color: "#1E293B",
  },
  zoneBox: {
    marginBottom: 0,
    marginTop: 0,
  },
  zoneTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#94A3B8",
    marginBottom: 15,
    trackingWide: 1,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tableCard: {
    width: "30.5%",
    aspectRatio: 0.9,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    elevation: 2,
  },
  tableIcon: { fontSize: 28, marginTop: 0 },
  tableName: { fontSize: 16, fontWeight: "bold" },
  statusText: { fontSize: 10, fontWeight: "bold", marginBottom: 6 },

  // MODAL STYLES
  modalContainer: { flex: 1, backgroundColor: "#FFF" },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    paddingTop: 50,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  modalHeaderTitle: { alignItems: "center" },
  modalTableText: { fontSize: 22, fontWeight: "900", color: "#1E293B" },
  modalAreaText: { fontSize: 12, color: "#64748B", fontWeight: "600" },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBody: { flex: 1, padding: 20 },
  orderInfoHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
    backgroundColor: "#F8FAFC",
    padding: 10,
    borderRadius: 10,
  },
  orderIdText: { fontSize: 12, fontWeight: "bold", color: "#64748B" },
  orderTimeText: { fontSize: 12, color: "#64748B" },
  foodRow: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  foodQtyCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },
  foodQtyText: { color: "#3B82F6", fontWeight: "900", fontSize: 14 },
  foodNameText: { fontSize: 16, fontWeight: "700", color: "#1E293B" },
  foodNoteText: { fontSize: 12, color: "#EF4444", marginTop: 2 },
  itemStatusBadge: { fontSize: 11, fontWeight: "bold", marginTop: 4 },
  foodPriceText: { fontSize: 15, fontWeight: "bold", color: "#1E293B" },
  footerAction: {
    position: "absolute",
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: "#1E293B",
    padding: 20,
    borderRadius: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    elevation: 10,
  },
  totalLabelText: { color: "#94A3B8", fontSize: 10, fontWeight: "bold" },
  totalValueText: { color: "#FFF", fontSize: 20, fontWeight: "900" },
  statusBadgeFinal: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  emptyOrderView: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyOrderText: {
    marginTop: 15,
    fontSize: 16,
    color: "#94A3B8",
    fontWeight: "600",
  },
  backBtn: {
    marginTop: 20,
    paddingHorizontal: 25,
    paddingVertical: 12,
    backgroundColor: "#3B82F6",
    borderRadius: 12,
  },
  backBtnText: { color: "#FFF", fontWeight: "bold" },
});
