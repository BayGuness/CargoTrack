import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { extractApiError } from "../utils/helpers";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("Sender");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await register(fullName, email, password, role);
      navigate("/dashboard");
    } catch (err) {
      setError(extractApiError(err, "Kayıt işlemi başarısız oldu."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card auth-card">
      <h1 className="page-title">Kayıt Ol</h1>
      <p className="page-subtitle">Yeni bir gönderici veya kurye hesabı oluşturun.</p>

      {error && <div className="alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="reg-name">Ad Soyad</label>
          <input
            id="reg-name"
            type="text"
            className="input"
            placeholder="Ahmet Yılmaz"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="reg-email">E-posta</label>
          <input
            id="reg-email"
            type="email"
            className="input"
            placeholder="ornek@cargotrack.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="reg-password">Şifre</label>
          <input
            id="reg-password"
            type="password"
            className="input"
            placeholder="En az 6 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="reg-role">Hesap Türü</label>
          <select
            id="reg-role"
            className="select"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="Sender">Sender (Gönderici)</option>
            <option value="Courier">Courier (Kurye)</option>
          </select>
        </div>

        <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
          {loading ? "Hesap oluşturuluyor..." : "Kayıt Ol"}
        </button>
      </form>

      <div className="form-footer">
        Zaten hesabın var mı? <Link to="/login">Giriş Yap</Link>
      </div>
    </div>
  );
}