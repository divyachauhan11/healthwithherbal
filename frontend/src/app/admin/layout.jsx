import './styles/base.css';
import './styles/layout.css';
import './styles/login.css';
import './styles/tables.css';
import './styles/forms.css';
import './styles/modals.css';
import './styles/dashboard.css';
import './styles/catalog.css';
import './styles/orders.css';
import './styles/payments.css';
import './styles/returns.css';
import './styles/low-stock.css';
import './styles/customers.css';
import './styles/blogs.css';
import './styles/profile.css';
import './styles/settings.css';

export default function AdminLayout({ children }) { return <div className="admin-shell">{children}</div>; }
