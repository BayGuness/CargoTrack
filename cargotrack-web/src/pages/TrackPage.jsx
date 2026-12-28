import { useEffect, useState } from "react";
import { HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import axiosClient, { API_BASE_URL } from "../api/axiosClient";
import { extractApiError, formatDateTime, getStatusMeta } from "../utils/helpers";

const SAMPLE_CODES = ["CT-2026-0001", "CT-2026-0002", "CT-2026-728010"];

export default function TrackPage() {
  const [inputCode, setInputCode] = useState("");
  const [shipment, setShipment] = useState(null);
  const [activeCode, setActiveCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [connectionState, setConnectionState] = useState("disconnected");
  const [liveNotice, setLiveNotice] = useState("");

  const fetchShipment = async (rawCode) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;

    setLoading(true);
    setError("");
    setLiveNotice("");

    try {
      const { data } = await axiosClient.get(`/Shipments/track/${encodeURIComponent(code)}`);
      setShipment(data);
      setActiveCode(data.trackingCode.toUpperCase());
    } catch (err) {
      setShipment(null);
      setActiveCode("");
      setError(extractApiError(err, "Kargo bulunamadı."));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchShipment(inputCode);
  };

  useEffect(() => {
    if (!activeCode) {
      setConnectionState("disconnected");
      return;
    }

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
        const alreadyExists = prev.trackingEvents.some((ev) => ev.id === latest?.id);
        return {
          ...prev,
          status: payload.status || prev.status,
          trackingEvents:
            latest && !alreadyExists
              ? [latest, ...prev.trackingEvents]
              : prev.trackingEvents,
        };
      });

      if (latest) {
        setLiveNotice(`Canlı güncelleme: ${latest.location} — ${latest.description}`);
      }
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

    const startConnection = async () => {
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

    startConnection();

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

  const statusMeta = shipment ? getStatusMeta(shipment.status) : null;
  const connLabel =
    connectionState === "connected"
      ? "Canlı takip aktif"
      : connectionState === "connecting"
        ? "Bağlanıyor..."
        : "Bağlantı yok";

  return (
    <div>
      <h1 className="page-title">Kargo Takip</h1>
      <p className="page-subtitle">
        Takip numaranızı girerek gönderi durumunu ve hareket geçmişini anlık izleyebilirsiniz.
      </p>

      <div className="card" style={{ marginBottom: "1.5rem" }}>
        <form onSubmit={handleSubmit} className="track-search-row">
          <input
            type="text"
            className="input"
            placeholder="Örn: CT-2026-0001"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? "Aranıyor..." : "Sorgula"}
          </button>
        </form>

        <div className="sample-codes">
          <span>Hızlı dene:</span>
          {SAMPLE_CODES.map((code) => (
            <button
              key={code}
              type="button"
              className="chip-btn"
              onClick={() => {
                setInputCode(code);
                fetchShipment(code);
              }}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {shipment && (
        <div className="card">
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

          {liveNotice && <div className="live-banner">{liveNotice}</div>}

          <div className="meta-grid">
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
      )}
    </div>
  );
}