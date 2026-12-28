import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <span>Cargo<span className="brand-accent">Track</span></span>
        </Link>

        <nav className="nav-links">
          <Link to="/" className="nav-link">
            Kargo Takip
          </Link>

          {isAuthenticated ? (
            <>
              <Link to="/dashboard" className="nav-link">
                Panel
              </Link>
              <div className="nav-user">
                <span>{user?.fullName}</span>
                <span className="role-chip">{user?.role}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn btn-ghost btn-sm"
                >
                  Çıkış
                </button>
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Giriş Yap
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Kayıt Ol
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}