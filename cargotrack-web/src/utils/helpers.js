export const STATUS_META = {
  Created: { label: "Oluşturuldu", className: "badge-created" },
  InTransit: { label: "Transferde", className: "badge-transit" },
  OutForDelivery: { label: "Dağıtımda", className: "badge-out" },
  Delivered: { label: "Teslim Edildi", className: "badge-delivered" },
  Cancelled: { label: "İptal Edildi", className: "badge-cancelled" },
};

export function getStatusMeta(status) {
  return STATUS_META[status] || { label: status || "Bilinmiyor", className: "badge-created" };
}

export function formatDateTime(isoString) {
  if (!isoString) return "-";
  return new Date(isoString).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function extractApiError(err, fallback = "İşlem sırasında bir hata oluştu.") {
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;

  if (data.errors && typeof data.errors === "object") {
    const messages = Object.values(data.errors).flat();
    if (messages.length > 0) return messages.join(" ");
  }

  return data.message || fallback;
}