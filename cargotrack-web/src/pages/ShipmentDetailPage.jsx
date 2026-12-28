import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import axiosClient, { API_BASE_URL } from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";
import { extractApiError, formatDateTime, getStatusMeta } from "../utils/helpers";

export default function ShipmentDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isCourier = user?.role === "Courier";

  const [shipment, setShipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connectionState, setConnectionState] = useState("disconnected");

  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [eventStatus, setEventStatus] = useState("InTransit");
  const [submitting, setSubmitting] = useState(false);
  const [eventError, setEventError] = useState("");
  const [eventSuccess, setEventSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadDetail = async () => {
      setLoading(true);
      setError("");

      try {
        const { data } = await axiosClient.get(`/Shipments/${id}`);
        if (cancelled) return;
        setShipment(data);

        if (data.status === "InTransit") {
          setEventStatus("OutForDelivery");
        } else if (data.status === "OutForDelivery") {
          setEventStatus("Delivered");
        } else {
          setEventStatus("InTransit");
        }
      } catch (err) {
        if (!cancelled) {
          setError(extractApiError(err, "Kargo detayı alınamadı."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadDetail();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const activeCode = shipment?.trackingCode?.toUpperCase() || "";

  useEffect(() => {
    if (!activeCode) return;

    let cancelled = false;
    setConnectionState("connecting");

    const connection = new HubConnectionBuilder()
      .withUrl(`${API_BASE_URL}/hubs/tracking`)
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on("TrackingUpdated", (payload) => {
      if (cancelled || !payload) return;
      const latest = payload.latestEvent;

      setShipment((prev) => {
        if (!prev || prev.trackingCode.toUpperCase() !== payload.trackingCode?.toUpperCase()) {
          return prev;
        }
        const exists = prev.trackingEvents.some((ev) => ev.id === latest?.id);
        return {
          ...prev,
          status: payload.status || prev.status,
          trackingEvents:
            latest && !exists ? [latest, ...prev.trackingEvents] : prev.trackingEvents,
        };
      });
    });

    connection.onreconnecting(() => {
      if (!cancelled) setConnectionState("connecting");
    });

    connection.onreconnected(async () => {
      if (cancelled) return;
      try {
        await connection.invoke("JoinTrackingGroup", activeCode);
        setConnectionState("connected");
      } catch {
        setConnectionState("disconnected");
      }
    });

    connection.onclose(() => {
      if (!cancelled) setConnectionState("disconnected");
    });

    const start = async () => {
      try {
        await connection.start();
        if (cancelled) {
          await connection.stop();
          return;
        }
        await connection.invoke("JoinTrackingGroup", activeCode);
        setConnectionState("connected");
      } catch {
        if (!cancelled) setConnectionState("disconnected");
      }
    };

    start();

    return () => {
      cancelled = true;
      if (connection.state === HubConnectionState.Connected) {
        connection
          .invoke("LeaveTrackingGroup", activeCode)
          .catch(() => {})
          .finally(() => connection.stop().catch(() => {}));
      } else if (connection.state !== HubConnectionState.Connecting) {
        connection.stop().catch(() => {});
      }
    };
  }, [activeCode]);

  const handleAddEvent = async (e) => {
    e.preventDefault();
    if (!shipment) return;

    setSubmitting(true);
    setEventError("");
    setEventSuccess("");

    try {
      const { data: createdEvent } = await axiosClient.post(
        `/Shipments/${shipment.id}/events`,
        {
          location: location.trim(),
          description: description.trim(),
          eventStatus,
        }
      );

      setShipment((prev) => {
        if (!prev) return prev;
        const exists = prev.trackingEvents.some((ev) => ev.id === createdEvent.id);
        return {
          ...prev,
          status: createdEvent.eventStatus,
          trackingEvents: exists
            ? prev.trackingEvents
            : [createdEvent, ...prev.trackingEvents],
        };
      });

      setLocation("");
      setDescription("");
      setEventSuccess("Hareket kaydı eklendi ve canlı takipçilere bildirildi.");

      if (createdEvent.eventStatus === "InTransit") {
        setEventStatus("OutForDelivery");
      } else if (createdEvent.eventStatus === "OutForDelivery") {
        setEventStatus("Delivered");
      }
    } catch (err) {
      setEventError(extractApiError(err, "Hareket kaydı eklenemedi."));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div>
        <Link to="/dashboard" className="back-link">← Panele Dön</Link>
        <div className="card empty-state">Kargo detayı yükleniyor...</div>
      </div>
    );
  }

  if (error || !shipment) {
    return (
      <div>
        <Link to="/dashboard" className="back-link">← Panele Dön</Link>
        <div className="alert-error">{error || "Kargo bulunamadı."}</div>
      </div>
    );
  }

  const statusMeta = getStatusMeta(shipment.status);
  const isClosed = shipment.status === "Delivered" || shipment.status === "Cancelled";
  const connLabel =
    connectionState === "connected"
      ? "Canlı takip aktif"
      : connectionState === "connecting"
        ? "Bağlanıyor..."
        : "Bağlantı yok";

  return (
    <div>
      <Link to="/dashboard" className="back-link">← Panele Dön</Link>

      <div className="card" style={{ marginBottom: "1.25rem" }}>
        <div className="shipment-header">
          <div>
            <div className="tracking-code-text">{shipment.trackingCode}</div>
            <div style={{ marginTop: "0.45rem" }}>
              <span className={`badge ${statusMeta.className}`}>{statusMeta.label}</span>
            </div>
          </div>

          <div className="live-pill">
            <span className={`live-dot ${connectionState}`} />
            <span>{connLabel}</span>
          </div>
        </div>

        <div className="meta-grid" style={{ marginBottom: 0 }}>
          <div>
            <div className="meta-label">Çıkış</div>
            <div className="meta-value">{shipment.originCity}</div>
          </div>
          <div>
            <div className="meta-label">Varış</div>
            <div className="meta-value">{shipment.destinationCity}</div>
          </div>
          <div>
            <div className="meta-label">Alıcı</div>
            <div className="meta-value">{shipment.receiverName}</div>
          </div>
          <div>
            <div className="meta-label">Alıcı Telefon</div>
            <div className="meta-value">{shipment.receiverPhone}</div>
          </div>
          <div>
            <div className="meta-label">Gönderici</div>
            <div className="meta-value">{shipment.senderName}</div>
          </div>
          <div>
            <div className="meta-label">Ağırlık</div>
            <div className="meta-value">{shipment.weightKg} kg</div>
          </div>
          <div>
            <div className="meta-label">Oluşturulma</div>
            <div className="meta-value">{formatDateTime(shipment.createdAt)}</div>
          </div>
        </div>
      </div>

      {isCourier && (
        <div className="card" style={{ marginBottom: "1.25rem" }}>
          <h2 style={{ fontSize: "1.05rem", marginBottom: "0.9rem" }}>Yeni Hareket Ekle</h2>

          {eventError && <div className="alert-error">{eventError}</div>}
          {eventSuccess && <div className="alert-success">{eventSuccess}</div>}

          {isClosed ? (
            <div className="alert-info">
              Bu kargo <strong>{statusMeta.label}</strong> durumunda olduğu için yeni hareket eklenemez.
            </div>
          ) : (
            <form onSubmit={handleAddEvent}>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label" htmlFor="ev-location">Konum / Şube</label>
                  <input
                    id="ev-location"
                    type="text"
                    className="input"
                    placeholder="Örn: Pozantı Aktarma Merkezi"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="ev-status">Yeni Durum</label>
                  <select
                    id="ev-status"
                    className="select"
                    value={eventStatus}
                    onChange={(e) => setEventStatus(e.target.value)}
                  >
                    <option value="InTransit">Transferde (InTransit)</option>
                    <option value="OutForDelivery">Dağıtımda (OutForDelivery)</option>
                    <option value="Delivered">Teslim Edildi (Delivered)</option>
                    <option value="Cancelled">İptal Edildi (Cancelled)</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="ev-desc">Açıklama</label>
                <textarea
                  id="ev-desc"
                  className="textarea"
                  placeholder="Örn: Kargo transfer aracına yüklendi."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? "Kaydediliyor..." : "Hareketi Kaydet"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="card">
        <h2 style={{ fontSize: "1.05rem", marginBottom: "0.9rem" }}>Hareket Geçmişi</h2>

        {shipment.trackingEvents?.length > 0 ? (
          <div className="timeline">
            {shipment.trackingEvents.map((ev) => {
              const evMeta = getStatusMeta(ev.eventStatus);
              return (
                <div key={ev.id} className="timeline-item">
                  <div className="timeline-top">
                    <span className="timeline-location">{ev.location}</span>
                    <span className={`badge ${evMeta.className}`}>{evMeta.label}</span>
                  </div>
                  <div className="timeline-desc">{ev.description}</div>
                  <div className="timeline-meta">
                    {formatDateTime(ev.createdAt)} · İşleyen: {ev.recordedByUserName}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Henüz hareket kaydı bulunmuyor.
          </p>
        )}
      </div>
    </div>
  );
}