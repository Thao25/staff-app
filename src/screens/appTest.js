import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Dimensions,
} from "react-native";

const { width } = Dimensions.get("window");

// --- Thành phần Icon tự tạo (Không phụ thuộc thư viện ngoài) ---
const Icon = ({ type, active }) => {
  const icons = {
    chef: "👨‍🍳",
    bar: "🍷",
    waiter: "🏃",
    bell: "🔔",
    clock: "⏳",
    logout: "🚪",
    table: "🍽️",
    refresh: "🔄",
  };
  return (
    <Text style={{ fontSize: 22, opacity: active ? 1 : 0.5 }}>
      {icons[type]}
    </Text>
  );
};

const App = () => {
  const [role, setRole] = useState("Bep"); // Vai trò: 'Bep', 'Bar', hoặc 'PhucVu'
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [orders, setOrders] = useState([]);
  const [tables, setTables] = useState([]);

  // 1. Dữ liệu giả lập (Mock Data)
  const fetchData = () => {
    setLoading(true);
    // Giả lập độ trễ mạng
    setTimeout(() => {
      const mockOrders = [
        {
          _id: "1",
          SoBan: "101",
          TenMon: { vi: "Mì Ý Sốt Bò Bằm", en: "Spaghetti Bolognese" },
          SoLuong: 2,
          TrangThaiMon: "ChoBep",
          BoPhan: "Bep",
          ThoiGian: "10p trước",
          YeuCau: "Không hành",
        },
        {
          _id: "2",
          SoBan: "105",
          TenMon: { vi: "Nước Cam Ép", en: "Orange Juice" },
          SoLuong: 1,
          TrangThaiMon: "DangLam",
          BoPhan: "Bar",
          ThoiGian: "5p trước",
          YeuCau: "Ít đường",
        },
        {
          _id: "3",
          SoBan: "101",
          TenMon: { vi: "Pizza Hải Sản", en: "Seafood Pizza" },
          SoLuong: 1,
          TrangThaiMon: "DaXong",
          BoPhan: "Bep",
          ThoiGian: "12p trước",
          YeuCau: "",
        },
        {
          _id: "4",
          SoBan: "202",
          TenMon: { vi: "Cocktail Mojito", en: "Mojito Cocktail" },
          SoLuong: 3,
          TrangThaiMon: "ChoBep",
          BoPhan: "Bar",
          ThoiGian: "2p trước",
          YeuCau: "Nhiều bạc hà",
        },
      ];

      const mockTables = [
        {
          _id: "t1",
          SoBan: "101",
          TrangThai: "CoKhach",
          KhuVuc: "Tầng 1",
          Khach: 4,
        },
        {
          _id: "t2",
          SoBan: "102",
          TrangThai: "Trong",
          KhuVuc: "Tầng 1",
          Khach: 0,
        },
        {
          _id: "t3",
          SoBan: "103",
          TrangThai: "ChoThanhToan",
          KhuVuc: "Tầng 1",
          Khach: 2,
        },
        {
          _id: "t4",
          SoBan: "201",
          TrangThai: "CoKhach",
          KhuVuc: "Tầng 2",
          Khach: 6,
        },
        {
          _id: "t5",
          SoBan: "202",
          TrangThai: "CoKhach",
          KhuVuc: "Tầng 2",
          Khach: 2,
        },
        {
          _id: "t6",
          SoBan: "S01",
          TrangThai: "Trong",
          KhuVuc: "Sân thượng",
          Khach: 0,
        },
      ];

      setOrders(mockOrders);
      setTables(mockTables);
      setLoading(false);
      setRefreshing(false);
    }, 1000);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const updateStatus = (orderId, nextStatus) => {
    setOrders((prev) =>
      prev.map((order) =>
        order._id === orderId ? { ...order, TrangThaiMon: nextStatus } : order,
      ),
    );
  };

  // --- Render từng item món ăn ---
  const renderOrderItem = ({ item }) => {
    if (item.BoPhan !== role) return null;

    return (
      <View style={styles.orderCard}>
        <View style={styles.cardHeader}>
          <View style={styles.tableBadge}>
            <Text style={styles.tableBadgeText}>BÀN {item.SoBan}</Text>
          </View>
          <View
            style={[
              styles.statusTag,
              item.TrangThaiMon === "ChoBep"
                ? styles.tagWaiting
                : item.TrangThaiMon === "DangLam"
                  ? styles.tagDoing
                  : styles.tagDone,
            ]}
          >
            <Text style={styles.statusTagText}>
              {item.TrangThaiMon === "ChoBep"
                ? "ĐANG ĐỢI"
                : item.TrangThaiMon === "DangLam"
                  ? "ĐANG LÀM"
                  : "ĐÃ XONG"}
            </Text>
          </View>
        </View>

        <Text style={styles.foodName}>{item.TenMon.vi}</Text>
        <View style={styles.foodMeta}>
          <Text style={styles.foodQty}>Số lượng: x{item.SoLuong}</Text>
          <Text style={styles.timeText}>{item.ThoiGian}</Text>
        </View>

        {item.YeuCau ? (
          <View style={styles.noteBox}>
            <Text style={styles.noteText}>📝 {item.YeuCau}</Text>
          </View>
        ) : null}

        <View style={styles.actionRow}>
          {item.TrangThaiMon === "ChoBep" && (
            <TouchableOpacity
              style={[styles.actionBtn, styles.btnBlue]}
              onPress={() => updateStatus(item._id, "DangLam")}
            >
              <Text style={styles.btnText}>Bắt đầu làm</Text>
            </TouchableOpacity>
          )}
          {item.TrangThaiMon === "DangLam" && (
            <TouchableOpacity
              style={[styles.actionBtn, styles.btnGreen]}
              onPress={() => updateStatus(item._id, "DaXong")}
            >
              <Text style={styles.btnText}>Hoàn thành</Text>
            </TouchableOpacity>
          )}
          {item.TrangThaiMon === "DaXong" && (
            <View style={[styles.actionBtn, styles.btnDisabled]}>
              <Text style={styles.btnTextDisabled}>Đã xong</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  // --- Render sơ đồ bàn ---
  const renderTableItem = ({ item }) => (
    <View
      style={[
        styles.tableCard,
        item.TrangThai === "Trong"
          ? styles.tableTrong
          : item.TrangThai === "CoKhach"
            ? styles.tableCoKhach
            : styles.tableChoThanhToan,
      ]}
    >
      <Text style={styles.tableIcon}>🍽️</Text>
      <Text style={styles.tableNumber}>{item.SoBan}</Text>
      <Text style={styles.tableStatusText}>
        {item.TrangThai === "Trong"
          ? "Trống"
          : item.TrangThai === "CoKhach"
            ? "Đang ăn"
            : "Chờ thanh toán"}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>Pasta Paradise</Text>
          <Text style={styles.subBrand}>HỆ THỐNG NHÂN VIÊN</Text>
        </View>
        <TouchableOpacity style={styles.iconBtn}>
          <Icon type="logout" active />
        </TouchableOpacity>
      </View>

      {/* Role Switcher */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, role === "Bep" && styles.tabActive]}
          onPress={() => setRole("Bep")}
        >
          <Icon type="chef" active={role === "Bep"} />
          <Text
            style={[styles.tabText, role === "Bep" && styles.tabTextActive]}
          >
            BẾP
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, role === "Bar" && styles.tabActive]}
          onPress={() => setRole("Bar")}
        >
          <Icon type="bar" active={role === "Bar"} />
          <Text
            style={[styles.tabText, role === "Bar" && styles.tabTextActive]}
          >
            BAR
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, role === "PhucVu" && styles.tabActive]}
          onPress={() => setRole("PhucVu")}
        >
          <Icon type="waiter" active={role === "PhucVu"} />
          <Text
            style={[styles.tabText, role === "PhucVu" && styles.tabTextActive]}
          >
            P.VỤ
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.sectionTitle}>
            {role === "PhucVu" ? "Sơ đồ bàn hiện tại" : "Món cần chế biến"}
          </Text>
          <TouchableOpacity onPress={onRefresh}>
            <Text style={styles.refreshText}>🔄 Làm mới</Text>
          </TouchableOpacity>
        </View>

        {loading && !refreshing ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#007bff" />
            <Text style={styles.loadingText}>Đang đồng bộ...</Text>
          </View>
        ) : role === "PhucVu" ? (
          <FlatList
            data={tables}
            keyExtractor={(item) => item._id}
            numColumns={2}
            renderItem={renderTableItem}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            contentContainerStyle={styles.listPadding}
          />
        ) : (
          <FlatList
            key={role === "PhucVu" ? "grid" : "list"}
            data={
              role === "PhucVu"
                ? tables
                : orders.filter(
                    (o) => o.BoPhan === role && o.TrangThaiMon !== "DaXong",
                  )
            }
            numColumns={role === "PhucVu" ? 2 : 1}
            renderItem={role === "PhucVu" ? renderTableItem : renderOrderItem}
            keyExtractor={(item) => item._id}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>

      {/* Bottom Nav */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem}>
          <Icon type="bell" active />
          <Text style={styles.navText}>Thông báo</Text>
        </TouchableOpacity>
        <View style={styles.fabContainer}>
          <TouchableOpacity style={styles.fab}>
            <Text style={{ fontSize: 24, color: "#fff" }}>🏠</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.navItem}>
          <Icon type="table" active />
          <Text style={styles.navText}>Cá nhân</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f7fa",
  },
  header: {
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingVertical: 15,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  brand: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1a1a1a",
  },
  subBrand: {
    fontSize: 10,
    color: "#999",
    fontWeight: "bold",
    letterSpacing: 1.5,
  },
  iconBtn: {
    padding: 8,
    backgroundColor: "#f0f0f0",
    borderRadius: 50,
  },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    padding: 10,
    gap: 10,
  },
  tab: {
    flex: 1,
    backgroundColor: "#f9f9f9",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#eee",
  },
  tabActive: {
    backgroundColor: "#e7f3ff",
    borderColor: "#007bff",
  },
  tabText: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#bbb",
    marginTop: 4,
  },
  tabTextActive: {
    color: "#007bff",
  },
  content: {
    flex: 1,
    paddingHorizontal: 15,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  refreshText: {
    fontSize: 12,
    color: "#007bff",
    fontWeight: "bold",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 100,
  },
  loadingText: {
    marginTop: 10,
    color: "#666",
  },
  listPadding: {
    paddingBottom: 100,
  },
  // Order Card Styles
  orderCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 15,
    marginBottom: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  tableBadge: {
    backgroundColor: "#e7f3ff",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tableBadgeText: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#007bff",
  },
  statusTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tagWaiting: { backgroundColor: "#fff4e5" },
  tagDoing: { backgroundColor: "#e7f3ff" },
  tagDone: { backgroundColor: "#e6fcf5" },
  statusTagText: {
    fontSize: 10,
    fontWeight: "900",
  },
  foodName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1a1a1a",
  },
  foodMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 5,
  },
  foodQty: {
    fontSize: 14,
    color: "#666",
  },
  timeText: {
    fontSize: 12,
    color: "#bbb",
  },
  noteBox: {
    marginTop: 12,
    backgroundColor: "#fff9db",
    padding: 10,
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: "#fab005",
  },
  noteText: {
    fontSize: 12,
    color: "#666",
    fontStyle: "italic",
  },
  actionRow: {
    flexDirection: "row",
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: "#f5f5f5",
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  btnBlue: { backgroundColor: "#007bff" },
  btnGreen: { backgroundColor: "#20c997" },
  btnDisabled: { backgroundColor: "#f1f3f5" },
  btnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
  },
  btnTextDisabled: {
    color: "#adb5bd",
    fontWeight: "bold",
  },
  // Table Card Styles
  tableCard: {
    flex: 1,
    margin: 8,
    height: 120,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 4,
  },
  tableTrong: { backgroundColor: "#fff", borderBottomColor: "#dee2e6" },
  tableCoKhach: { backgroundColor: "#fff5f5", borderBottomColor: "#ff6b6b" },
  tableChoThanhToan: {
    backgroundColor: "#fff9db",
    borderBottomColor: "#fab005",
  },
  tableIcon: { fontSize: 24, marginBottom: 4 },
  tableNumber: { fontSize: 22, fontWeight: "bold", color: "#333" },
  tableStatusText: {
    fontSize: 10,
    color: "#999",
    marginTop: 2,
    textAlign: "center",
  },
  // Nav Styles
  bottomNav: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    height: 70,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderTopColor: "#eee",
    paddingBottom: 15,
  },
  navItem: {
    alignItems: "center",
  },
  navText: {
    fontSize: 10,
    color: "#bbb",
    marginTop: 2,
  },
  fabContainer: {
    marginTop: -40,
  },
  fab: {
    width: 60,
    height: 60,
    backgroundColor: "#007bff",
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#007bff",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
});

export default App;
