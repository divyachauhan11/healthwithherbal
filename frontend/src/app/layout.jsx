import "./styles/base.css";
import "./styles/layout.css";
import "./styles/home.css";
import "./styles/shop.css";
import "./styles/product.css";
import "./styles/blog.css";
import "./styles/content.css";
import "./styles/checkout.css";
import "./styles/cart.css";
import "./styles/auth.css";
import "./styles/account.css";
import "./styles/orders.css";
import "./styles/modals.css";
import "./styles/admin-compat.css";
import { DialogHost } from "@/components/shared/DialogHost";

export const metadata = {
  title: "Healthwithherbal | Natural Wellness, Rooted in Tradition",
  description: "Discover authentic Ayurvedic and herbal care for everyday wellbeing.",
  icons: {
    icon: "/favicon.ico?v=2",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        {children}
        <DialogHost />
      </body>
    </html>
  );
}
