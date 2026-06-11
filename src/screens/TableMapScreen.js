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
  Alert,
  TextInput,
  TextInput as RNTextInput,
  Image,
} from "react-native";
import {
  LayoutGrid,
  X,
  Coffee,
  ChevronRight,
  Clock,
  Plus,
  Minus,
  Trash2,
  Save,
  UtensilsCrossed,
  ArrowLeft,
} from "lucide-react-native";
import api from "../api/axios";

export default function TableMapScreen({ navigation }) {
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [currentOrder, setCurrentOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [foods, setFoods] = useState([]);
  const [filteredFoods, setFilteredFoods] = useState([]);
  const [showAddFoodModal, setShowAddFoodModal] = useState(false);
  const [showToppingModal, setShowToppingModal] = useState(false);
  const [searchFoodTerm, setSearchFoodTerm] = useState("");
  const [selectedFood, setSelectedFood] = useState(null);
  const [currentOptions, setCurrentOptions] = useState([]);
  const [itemQuantity, setItemQuantity] = useState(1);
  const [itemNote, setItemNote] = useState("");
  const [modalView, setModalView] = useState("tableDetail");
  const [mainModalVisible, setMainModalVisible] = useState(false);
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
  const fetchFoods = async () => {
    try {
      const res = await api.get("/foods");
      setFoods(res.data.data || res.data);
      setFilteredFoods(res.data.data || res.data);
    } catch (error) {
      console.error("Lỗi tải menu:", error);
    }
  };
  useEffect(() => {
    if (searchFoodTerm.trim() === "") {
      setFilteredFoods(foods);
    } else {
      const filtered = foods.filter((food) =>
        (food.TenMon?.vi || food.TenMon || "")
          .toLowerCase()
          .includes(searchFoodTerm.toLowerCase()),
      );
      setFilteredFoods(filtered);
    }
  }, [searchFoodTerm, foods]);
  useEffect(() => {
    fetchTables();
    fetchFoods();
    const interval = setInterval(fetchTables, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleSelectTable = async (table) => {
    setSelectedTable(table);
    setMainModalVisible(true);
    setModalView("tableDetail");
    resetAddForm();
    setCurrentOrder(null);
    if (table.OrderHienTaiId) {
      setLoadingOrder(true);
      try {
        const res = await api.get(`/orders/${table.OrderHienTaiId}`);
        setCurrentOrder(res.data.data || res.data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoadingOrder(false);
      }
    }
  };

  const resetAddForm = () => {
    setSelectedFood(null);
    setCurrentOptions([]);
    setItemQuantity(1);
    setItemNote("");
    setSearchFoodTerm("");
  };

  const openAddFood = () => {
    setModalView("addFood");
  };

  const openTopping = (food) => {
    setSelectedFood(food);
    setCurrentOptions([]);
    setItemQuantity(1);
    setItemNote("");
    setModalView("topping");
  };
  const handleModalCloseOrBack = () => {
    setSearchFoodTerm("");
    if (modalView === "topping") {
      setModalView("addFood");
    } else if (modalView === "addFood") {
      setModalView("tableDetail");
    } else {
      setMainModalVisible(false);
    }
  };
  // ==================== TOPPING LOGIC ====================
  const toggleOption = (group, choice) => {
    const isRequired = group.BatBuoc;
    if (isRequired) {
      setCurrentOptions((prev) => [
        ...prev.filter((opt) => opt.groupName !== group.TenNhom.vi),
        {
          groupName: group.TenNhom.vi,
          Ten: choice.Ten,
          Gia: choice.GiaThem,
        },
      ]);
    } else {
      const exists = currentOptions.find((opt) => opt.Ten?.vi === choice.Ten);
      if (exists) {
        setCurrentOptions((prev) =>
          prev.filter((opt) => opt.Ten !== choice.Ten),
        );
      } else {
        setCurrentOptions((prev) => [
          ...prev,
          {
            groupName: group.TenNhom.vi,
            Ten: choice.Ten,
            Gia: choice.GiaThem,
          },
        ]);
      }
    }
  };

  const calculateItemPrice = () => {
    if (!selectedFood) return 0;
    const optionPrice = currentOptions.reduce(
      (sum, opt) => sum + (opt.Gia || 0),
      0,
    );
    return (selectedFood.Gia + optionPrice) * itemQuantity;
  };

  // ==================== THÊM MÓN VÀO BÀN ====================
  const handleAddToTable = async () => {
    if (!selectedTable || !selectedFood) return;
    if (selectedFood.TuyChon && selectedFood.TuyChon.length > 0) {
      const requiredGroups = selectedFood.TuyChon.filter(
        (group) => group.BatBuoc,
      );

      for (const group of requiredGroups) {
        const isSelected = currentOptions.some(
          (opt) => opt.groupName === group.TenNhom.vi,
        );

        if (!isSelected) {
          Alert.alert(
            "⚠️ Cảnh báo",
            `Vui lòng chọn tùy chọn bắt buộc cho nhóm: "${group.TenNhom.vi}"`,
          );
          return;
        }
      }
    }
    const payload = {
      BanId: selectedTable._id,
      KhachHangZaloId: null,
      ChiTietMon: [
        {
          FoodId: selectedFood._id,
          SoLuong: itemQuantity,
          TuyChonDaChon: currentOptions,
          GhiChu: itemNote.trim(),
        },
      ],
    };

    try {
      await api.post("/orders", payload);
      setSearchFoodTerm("");
      Alert.alert(
        "✅ Thành công",
        `Đã thêm món vào bàn ${selectedTable.SoBan}`,
      );

      // Refresh đơn
      if (selectedTable.OrderHienTaiId) {
        const res = await api.get(`/orders/${selectedTable.OrderHienTaiId}`);
        setCurrentOrder(res.data.data || res.data);
      }

      setModalView("tableDetail"); // Quay lại xem đơn
    } catch (error) {
      Alert.alert("❌ Lỗi", "Không thể thêm món");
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
      <Modal
        visible={mainModalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={handleModalCloseOrBack}
      >
        <View style={styles.modalContainer}>
          {/* MODAL HEADER */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={handleModalCloseOrBack}
              style={styles.closeBtn}
            >
              {modalView === "tableDetail" ? (
                <X color="#1E293B" size={28} />
              ) : (
                <ArrowLeft color="#1E293B" size={26} />
              )}
            </TouchableOpacity>
            <View style={styles.modalHeaderTitle}>
              <Text style={styles.modalTableText}>
                {modalView === "topping" && selectedFood
                  ? "Tùy chọn món"
                  : modalView === "addFood"
                    ? "Thêm món ăn"
                    : selectedTable?.SoBan}
              </Text>
              <Text style={styles.modalAreaText}>
                {modalView === "tableDetail"
                  ? selectedTable?.KhuVuc
                  : selectedTable?.SoBan}
              </Text>
            </View>
            <View style={{ width: 40 }} />
          </View>

          {modalView === "tableDetail" && (
            <View style={styles.modalBody}>
              <TouchableOpacity
                style={styles.addFoodButton}
                onPress={openAddFood}
              >
                <Plus size={24} color="#FFF" />
                <Text style={styles.addFoodButtonText}>THÊM MÓN CHO BÀN</Text>
              </TouchableOpacity>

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
                        <View style={styles.itemRowContainer}>
                          <View style={styles.foodRow}>
                            <View style={styles.foodQtyCircle}>
                              <Text style={styles.foodQtyText}>
                                {item.SoLuong}
                              </Text>
                            </View>
                            <View
                              style={{
                                flex: 1,
                                marginLeft: 12,
                                marginRight: 8,
                              }}
                            >
                              <Text style={styles.foodNameText}>
                                {item.TenMon?.vi || " Món ăn"}
                              </Text>
                              {item.TuyChonDaChon &&
                                item.TuyChonDaChon.length > 0 &&
                                item.TuyChonDaChon.map((opt, idx) => (
                                  <Text
                                    key={`opt-${idx}`}
                                    style={styles.toppingText}
                                  >
                                    + {opt.Ten} -{" "}
                                    {opt.Gia
                                      ? `${opt.Gia.toLocaleString()}`
                                      : "0"}
                                  </Text>
                                ))}
                              {item.GhiChu && (
                                <Text style={styles.foodNoteText}>
                                  📝 {item.GhiChu}
                                </Text>
                              )}
                            </View>
                            <View style={styles.rightActionColumn}>
                              <Text
                                style={[
                                  styles.itemStatusBadgeRightColumn,
                                  { color: statusColor },
                                ]}
                              >
                                ● {statusLabel}
                              </Text>

                              <Text style={styles.foodPriceText}>
                                {item.GiaDonVi.toLocaleString()}đ
                              </Text>
                            </View>
                          </View>
                          <View style={styles.divider} />
                        </View>
                      );
                    }} // Kết thúc renderItem tại đây
                    contentContainerStyle={{ paddingBottom: 100 }}
                  />

                  {/* BOTTOM TOTAL BAR */}
                  <View style={styles.footerAction}>
                    <View>
                      <Text style={styles.totalLabelText}>
                        TỔNG CỘNG (+ VAT 8%)
                      </Text>
                      <Text style={styles.totalValueText}>
                        {currentOrder.TongTien?.toLocaleString()} VNĐ
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadgeFinal,
                        {
                          backgroundColor: getStatusInfo(
                            selectedTable?.TrangThai,
                          ).bg,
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
                    onPress={() => setMainModalVisible(false)}
                    style={styles.backBtn}
                  >
                    <Text style={styles.backBtnText}>Quay lại sơ đồ</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {modalView === "addFood" && (
            <View style={styles.modalBody}>
              <View style={{ paddingBottom: 12 }}>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Tìm món ăn..."
                  value={searchFoodTerm}
                  onChangeText={setSearchFoodTerm}
                />
              </View>

              <FlatList
                data={filteredFoods}
                keyExtractor={(item) => item._id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.foodItemRow}
                    onPress={() => openTopping(item)}
                  >
                    {/* THÊM ẢNH MINH HỌA MÓN ĂN */}
                    <Image
                      source={
                        item.AnhMinhHoa
                          ? { uri: item.AnhMinhHoa }
                          : { uri: "https://via.placeholder.com/150" }
                      }
                      style={styles.foodRowImage}
                    />
                    <View style={styles.foodInfoRowContainer}>
                      <Text style={styles.foodItemNameText} numberOfLines={2}>
                        {item.TenMon?.vi || ""}
                      </Text>
                      <Text
                        style={{
                          color: "#EA580C",
                          fontWeight: "bold",
                          marginTop: 4,
                        }}
                      >
                        {item.Gia.toLocaleString()}đ
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            </View>
          )}

          {/* VIEW 3: CHỌN TOPPING (CÓ ẢNH LỚN) */}
          {modalView === "topping" && selectedFood && (
            <View style={{ flex: 1 }}>
              {/* KHU VỰC THÔNG TIN MÓN CÓ ẢNH NỀN LỚN */}
              <View style={styles.toppingFoodHeader}>
                <Image
                  source={
                    selectedFood.AnhMinhHoa
                      ? { uri: selectedFood.AnhMinhHoa }
                      : { uri: "https://via.placeholder.com/150" }
                  }
                  style={styles.toppingLargeImage}
                />
                <View style={styles.toppingHeaderOverlay}>
                  <Text style={styles.toppingFoodName}>
                    {selectedFood.TenMon?.vi || ""}
                  </Text>
                  <Text style={styles.toppingFoodPrice}>
                    {selectedFood.Gia.toLocaleString()}đ
                  </Text>
                </View>
              </View>

              <ScrollView style={{ flex: 1, padding: 16 }}>
                {selectedFood.TuyChon?.map((group) => (
                  <View key={group.TenNhom.vi} style={{ marginBottom: 20 }}>
                    <Text
                      style={{
                        fontWeight: "bold",
                        marginBottom: 8,
                        color: "#1E293B",
                      }}
                    >
                      {group.TenNhom.vi}{" "}
                      {group.BatBuoc && <Text style={{ color: "red" }}>*</Text>}
                    </Text>
                    {group.LuaChon.map((choice) => {
                      const isSelected = currentOptions.some(
                        (o) => o.Ten === choice.Ten,
                      );
                      return (
                        <TouchableOpacity
                          key={choice.Ten}
                          onPress={() => toggleOption(group, choice)}
                          style={{
                            padding: 14,
                            borderWidth: 1,
                            borderColor: isSelected ? "#EA580C" : "#E2E8F0",
                            backgroundColor: isSelected ? "#FEF3C7" : "#FFF",
                            borderRadius: 12,
                            marginBottom: 8,
                          }}
                        >
                          <View
                            style={{
                              flexDirection: "row",
                              justifyContent: "space-between",
                            }}
                          >
                            <Text style={{ color: "#334155" }}>
                              {choice.Ten}
                            </Text>
                            <Text
                              style={{ fontWeight: "600", color: "#1E293B" }}
                            >
                              +{choice.GiaThem.toLocaleString()}đ
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))}

                <Text
                  style={{
                    fontWeight: "bold",
                    marginVertical: 8,
                    color: "#1E293B",
                  }}
                >
                  Ghi chú
                </Text>
                <TextInput
                  style={styles.noteInput}
                  placeholder="Ít cay, không hành..."
                  value={itemNote}
                  onChangeText={setItemNote}
                  multiline
                />

                <View style={styles.quantityContainer}>
                  <Text style={{ color: "#1E293B", fontWeight: "600" }}>
                    Số lượng
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 16,
                    }}
                  >
                    <TouchableOpacity
                      onPress={() =>
                        setItemQuantity(Math.max(1, itemQuantity - 1))
                      }
                    >
                      <Minus size={24} color="#1E293B" />
                    </TouchableOpacity>
                    <Text
                      style={{
                        fontSize: 22,
                        fontWeight: "bold",
                        color: "#1E293B",
                      }}
                    >
                      {itemQuantity}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setItemQuantity(itemQuantity + 1)}
                    >
                      <Plus size={24} color="#1E293B" />
                    </TouchableOpacity>
                  </View>
                </View>
              </ScrollView>

              <TouchableOpacity
                style={styles.confirmAddButton}
                onPress={handleAddToTable}
              >
                <Text
                  style={{ color: "#FFF", fontWeight: "bold", fontSize: 16 }}
                >
                  THÊM VÀO BÀN • {calculateItemPrice().toLocaleString()}đ
                </Text>
              </TouchableOpacity>
            </View>
          )}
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
    marginBottom: 20,
    marginTop: 10,
  },
  zoneTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#94A3B8",
    marginBottom: 15,
    letterSpacing: 1,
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
    backgroundColor: "#FFF",
  },
  modalHeaderTitle: { alignItems: "center" },
  modalTableText: { fontSize: 22, fontWeight: "900", color: "#f07421" },
  modalAreaText: { fontSize: 14, color: "#136be4", fontWeight: "600" },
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
  foodRow: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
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
  rightActionColumn: {
    alignItems: "flex-end",
    justifyContent: "center",
    minWidth: 90,
  },
  foodQtyText: { color: "#3B82F6", fontWeight: "900", fontSize: 14 },
  foodNameText: { fontSize: 16, fontWeight: "700", color: "#1E293B" },
  foodNoteText: {
    fontSize: 12,
    color: "#EF4444",
    marginTop: 8,
  },
  foodPriceText: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#1E293B",
    textAlign: "right",
  },

  itemStatusBadgeRightColumn: {
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 4,
    textAlign: "right",
  },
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
  toppingText: {
    fontSize: 12,
    color: "#64748B",
    marginLeft: 10,
    marginTop: 2,
    marginBottom: 2,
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
  divider: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginTop: 14,
  },
  itemRowContainer: {
    marginBottom: 4,
    marginTop: 4,
  },
  addFoodButton: {
    backgroundColor: "#EA580C",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 14,
    borderRadius: 16,
    marginBottom: 16,
  },
  addFoodButtonText: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 16,
  },
  // Style ảnh hàng món ăn
  foodItemRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  foodRowImage: {
    width: 65,
    height: 65,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
  },
  // Style ảnh lớn trong Topping
  toppingFoodHeader: {
    width: "100%",
    height: 180,
    position: "relative",
  },
  toppingLargeImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  toppingHeaderOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  toppingFoodName: {
    color: "#FFF",
    fontSize: 20,
    fontWeight: "bold",
    flex: 1,
    marginRight: 8,
  },
  toppingFoodPrice: {
    color: "#FDBA74",
    fontSize: 18,
    fontWeight: "900",
  },
  noteInput: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    textAlignVertical: "top",
    color: "#1E293B",
  },
  quantityContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    marginVertical: 16,
  },
  confirmAddButton: {
    backgroundColor: "#EA580C",
    padding: 18,
    alignItems: "center",
    margin: 16,
    borderRadius: 16,
  },
  searchInput: {
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
  },
  foodInfoRowContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  foodItemNameText: {
    fontWeight: "600",
    fontSize: 15,
    color: "#1E293B",
    flex: 1,
    marginRight: 10,
  },
});
