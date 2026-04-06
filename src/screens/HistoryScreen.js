import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { Calendar, DollarSign, ClipboardList } from "lucide-react-native";
import api from "../api/axios";

export default function HistoryScreen({ navigation }) {
  const [orders, setOrders] = useState([]);
  const [summary, setSummary] = useState({ totalOrders: 0, totalRevenue: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = async () => {
    try {
      const res = await api.get("/orders/today");
      if (res.data.success) {
        setOrders(res.data.data);
        setSummary(res.data.summary);
        console.log("Lịch sử hôm nay:", res.data.data);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const renderItem = ({ item }) => (
    <View style={styles.orderCard}>
      <View style={styles.row}>
        <Text style={styles.tableName}>{item.BanId?.SoBan || "Mang về"}</Text>
        <Text
          style={[
            styles.status,
            item.ThanhToan.TrangThai === "DaThanhToan"
              ? styles.paid
              : styles.unpaid,
          ]}
        >
          {item.ThanhToan.TrangThai === "DaThanhToan"
            ? "Đã thanh toán"
            : "Chưa thanh toán"}
        </Text>
      </View>

      <View style={styles.divider} />

      <Text style={styles.time}>
        🕒 {new Date(item.createdAt).toLocaleTimeString("vi-VN")}
      </Text>
      <Text style={styles.total}>
        💰 {item.TongTien.toLocaleString("vi-VN")} VNĐ
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-end" }}>
          <TouchableOpacity onPress={() => navigation.replace("Server")}>
            <Calendar
              size={24}
              color="#FFF"
              onPress={() => navigation.replace("TableMap")}
            />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Lịch sử hôm nay</Text>
        </View>
      </View>

      {/* Bảng tổng hợp nhanh */}
      <View style={styles.summaryContainer}>
        <View style={styles.summaryBox}>
          <ClipboardList color="#3B82F6" size={20} />
          <Text style={styles.summaryLabel}>Số đơn</Text>
          <Text style={styles.summaryValue}>{summary.totalOrders}</Text>
        </View>
        <View style={styles.summaryBox}>
          <DollarSign color="#22C55E" size={20} />
          <Text style={styles.summaryLabel}>Doanh thu</Text>
          <Text style={styles.summaryValue}>
            {summary.totalRevenue.toLocaleString("vi-VN")}đ
          </Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color="#3B82F6" style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchHistory();
              }}
            />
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
    backgroundColor: "#3B82F6",
    alignItems: "center",
  },
  headerTitle: { color: "#FFF", fontSize: 18, fontWeight: "900" },
  summaryContainer: { flexDirection: "row", padding: 15, gap: 10 },
  summaryBox: {
    flex: 1,
    backgroundColor: "#FFF",
    padding: 15,
    borderRadius: 15,
    alignItems: "center",
    elevation: 2,
  },
  summaryLabel: { fontSize: 12, color: "#64748B", marginTop: 5 },
  summaryValue: { fontSize: 16, fontWeight: "bold", color: "#1E293B" },
  orderCard: {
    backgroundColor: "#FFF",
    padding: 15,
    borderRadius: 15,
    marginBottom: 10,
    elevation: 1,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tableName: { fontSize: 16, fontWeight: "bold" },
  status: {
    fontSize: 11,
    fontWeight: "bold",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
  },
  paid: { backgroundColor: "#DCFCE7", color: "#166534" },
  unpaid: { backgroundColor: "#FEE2E2", color: "#991B1B" },
  divider: { height: 1, backgroundColor: "#F1F5F9", marginVertical: 10 },
  time: { fontSize: 12, color: "#64748B" },
  total: { fontSize: 15, fontWeight: "bold", color: "#1E293B", marginTop: 5 },
});
