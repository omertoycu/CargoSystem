import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogOut, Home, Package, Map, Settings, BarChart3 } from 'lucide-react';

const Navbar = () => {
    const { user, logout, isAdmin } = useAuth();

    return (
        <nav className="navbar">
            <div className="container navbar-content">
                <Link to="/dashboard" className="navbar-brand">
                    📦 Kocaeli Kargo Sistemi
                </Link>

                <ul className="navbar-menu">
                    <li>
                        <Link to="/dashboard" className="navbar-link">
                            <Home size={18} />
                            Ana Sayfa
                        </Link>
                    </li>

                    {isAdmin() ? (
                        <>
                            <li>
                                <Link to="/admin" className="navbar-link">
                                    <BarChart3 size={18} />
                                    Yönetim Paneli
                                </Link>
                            </li>
                        </>
                    ) : (
                        <li>
                            <Link to="/dashboard" className="navbar-link">
                                <Package size={18} />
                                Kargolarım
                            </Link>
                        </li>
                    )}

                    <li>
                        <span className="navbar-link" style={{ cursor: 'default' }}>
                            👤 {user?.username}
                        </span>
                    </li>

                    <li>
                        <button onClick={logout} className="btn btn-outline" style={{ padding: '0.5rem 1rem' }}>
                            <LogOut size={18} />
                            Çıkış
                        </button>
                    </li>
                </ul>
            </div>
        </nav>
    );
};

export default Navbar;
