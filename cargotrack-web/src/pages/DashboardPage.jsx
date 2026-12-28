import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import axiosClient, { API_BASE_URL } from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";
import { extractApiError, formatDateTime, getStatusMeta } from "../utils/helpers";

const PAGE_SIZE = 10;

const INITIAL_FORM = {
  receiverName: "",
  receiverPhone: "",
  originCity: "",
  destinationCity: "",
  weightKg: "",
};

export default function DashboardPage() {
  const { user } = useAuth();
  const isSender = user?.role === "Sender";

  const isCourier = user?.role === "Courier";
  const [liveNotice, setLiveNotice] = useState("");

  const [items, setItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createdShipment, setCreatedShipment] = useState(null);

  const fetchShipments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = {
        pageNumber,
        pageSize: PAGE_SIZE,
      };
      if (statusFilter) params.status = statusFilter;
      if (activeSearch) params.search = activeSearch;

      const { data } = await axiosClient.get("/Shipments", { params });
      setItems(data.items || []);
      setTotalCount(data.totalCount ?? 0);
    } catch (err) {
      setError(extractApiError(err, "Kargolar yüklenirken bir hata oluştu."));
    } finally {
      setLoading(false);
    }
  }, [pageNumber, statusFilter, activeSearch]);

  useEffect(() => {
    fetchShipments();
  }, [fetchShipments]);

  const fetchShipmentsRef = useRef(fetchShipments);
  useEffect(() => {
    fetchShipmentsRef.current = fetchShipments;
  }, [fetchShipments]);

  useEffect(() => {
    if (!isCourier) return;

    let cancelled = false;
    const connection = new HubConnectionBuilder()
      .withUrl(`${API_BASE_URL}/hubs/tracking`)
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on("ShipmentCreated", (payload) => {
      if (cancelled) return;
      setLiveNotice(
        payload?.trackingCode
          ? `Yeni kargo oluşturuldu: ${payload.trackingCode}`
          : "Yeni bir kargo oluşturuldu."
      );
      fetchShipmentsRef.current();
    });

    connection.onreconnected(() => {
      if (!cancelled) {
        connection.invoke("JoinCouriersGroup").catch(() => { });
      }
    });

    const start = async () => {
      try {
        await connection.start();
        if (cancelled) {
          await connection.stop();
          return;
        }
        await connection.invoke("JoinCouriersGroup");
      } catch {
        // Bağlantı kurulamazsa manuel yenileme çalışmaya devam eder.
      }
    };

    start();

    return () => {
      cancelled = true;
      if (connection.state === HubConnectionState.Connected) {
        connection
          .invoke("LeaveCouriersGroup")
          .catch(() => { })
          .finally(() => connection.stop().catch(() => { }));
      } else if (connection.state !== HubConnectionState.Connecting) {
        connection.stop().catch(() => { });
      }
    };
  }, [isCourier]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPageNumber(1);
    setActiveSearch(searchInput.trim());
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setActiveSearch("");
    setStatusFilter("");
    setPageNumber(1);
  };

  const handleFormChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");
    setCreatedShipment(null);

    try {
      const payload = {
        receiverName: form.receiverName.trim(),
        receiverPhone: form.receiverPhone.trim(),
        originCity: form.originCity.trim(),
        destinationCity: form.destinationCity.trim(),
        weightKg: Number(form.weightKg),
      };

      const { data } = await axiosClient.post("/Shipments", payload);
      setCreatedShipment(data);
      setForm(INITIAL_FORM);
      setShowCreateForm(false);

      if (pageNumber === 1) {
        fetchShipments();
      } else {
        setPageNumber(1);
      }
    } catch (err) {
      setCreateError(extractApiError(err, "Kargo oluşturulamadı."));
    } finally {
      setCreating(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div>
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">
            {isSender ? "Gönderilerim" : "Kargo Operasyon Paneli"}
          </h1>
          <p className="page-subtitle" style={{ marginBottom: 0 }}>
            {isSender
              ? "Oluşturduğunuz kargoları listeleyin ve yeni gönderi kaydı açın."
              : "Tüm gönderileri görüntüleyin ve detay ekranından hareket kaydı ekleyin."}
          </p>
        </div>

        {isSender && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setShowCreateForm((prev) => !prev);
              setCreateError("");
            }}
          >
            {showCreateForm ? "Formu Kapat" : "+ Yeni Kargo Oluştur"}
          </button>
        )}
      </div>

      {liveNotice && <div className="live-banner">{liveNotice}</div>}
      
      {createdShipment && (
        <div className="alert-success">
          <span>
            Yeni kargo oluşturuldu: <strong>{createdShipment.trackingCode}</strong>
          </span>
          <Link to={`/shipments/${createdShipment.id}`} className="btn btn-ghost btn-sm">
            Detayı Gör
          </Link>
        </div>
      )}

      {isSender && showCreateForm && (
        <div className="card" style={{ marginBottom: "1.25rem" }}>
          <h2 style={{ fontSize: "1.05rem", marginBottom: "1rem" }}>Yeni Kargo Kaydı</h2>

          {createError && <div className="alert-error">{createError}</div>}

          <form onSubmit={handleCreateSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label" htmlFor="rec-name">Alıcı Ad Soyad</label>
                <input
                  id="rec-name"
                  type="text"
                  className="input"
                  placeholder="Ali Veli"
                  value={form.receiverName}
                  onChange={handleFormChange("receiverName")}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="rec-phone">Alıcı Telefon</label>
                <input
                  id="rec-phone"
                  type="text"
                  className="input"
                  placeholder="05551234567"
                  value={form.receiverPhone}
                  onChange={handleFormChange("receiverPhone")}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="origin-city">Çıkış Şehri</label>
                <input
                  id="origin-city"
                  type="text"
                  className="input"
                  placeholder="Adana"
                  value={form.originCity}
                  onChange={handleFormChange("originCity")}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="dest-city">Varış Şehri</label>
                <input
                  id="dest-city"
                  type="text"
                  className="input"
                  placeholder="İstanbul"
                  value={form.destinationCity}
                  onChange={handleFormChange("destinationCity")}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="weight-kg">Ağırlık (kg)</label>
                <input
                  id="weight-kg"
                  type="number"
                  step="0.01"
                  min="0.1"
                  max="500"
                  className="input"
                  placeholder="2.5"
                  value={form.weightKg}
                  onChange={handleFormChange("weightKg")}
                  required
                />
              </div>
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowCreateForm(false)}
              >
                Vazgeç
              </button>
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? "Oluşturuluyor..." : "Kargoyu Oluştur"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <form onSubmit={handleSearchSubmit} className="filters-bar">
          <input
            type="text"
            className="input"
            placeholder="Takip kodu, alıcı veya varış şehri ara..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />

          <select
            className="select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPageNumber(1);
            }}
          >
            <option value="">Tüm Durumlar</option>
            <option value="Created">Oluşturuldu</option>
            <option value="InTransit">Transferde</option>
            <option value="OutForDelivery">Dağıtımda</option>
            <option value="Delivered">Teslim Edildi</option>
            <option value="Cancelled">İptal Edildi</option>
          </select>

          <button type="submit" className="btn btn-primary btn-sm">
            Ara
          </button>

          {(activeSearch || statusFilter) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleClearFilters}
            >
              Temizle
            </button>
          )}
        </form>

        {error && <div className="alert-error">{error}</div>}

        {loading ? (
          <div className="empty-state">Kargolar yükleniyor...</div>
        ) : items.length === 0 ? (
          <div className="empty-state">Gösterilecek kargo kaydı bulunamadı.</div>
        ) : (
          <div className="table-wrapper">
            <table className="shipments-table">
              <thead>
                <tr>
                  <th>Takip Kodu</th>
                  <th>Alıcı</th>
                  <th>Güzergah</th>
                  <th>Ağırlık</th>
                  <th>Durum</th>
                  {!isSender && <th>Gönderici</th>}
                  <th>Tarih</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const meta = getStatusMeta(item.status);
                  return (
                    <tr key={item.id}>
                      <td>
                        <span className="mono-code">{item.trackingCode}</span>
                      </td>
                      <td>{item.receiverName}</td>
                      <td>
                        {item.originCity} → {item.destinationCity}
                      </td>
                      <td>{item.weightKg} kg</td>
                      <td>
                        <span className={`badge ${meta.className}`}>{meta.label}</span>
                      </td>
                      {!isSender && <td>{item.senderName}</td>}
                      <td style={{ color: "var(--text-muted)" }}>
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <Link to={`/shipments/${item.id}`} className="btn btn-ghost btn-sm">
                          Detay
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination-bar">
          <span>
            Toplam {totalCount} gönderi · Sayfa {pageNumber} / {totalPages}
          </span>
          <div className="pagination-controls">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={pageNumber <= 1 || loading}
              onClick={() => setPageNumber((p) => p - 1)}
            >
              Önceki
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={pageNumber >= totalPages || loading}
              onClick={() => setPageNumber((p) => p + 1)}
            >
              Sonraki
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}