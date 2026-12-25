"use client";

import dynamic from "next/dynamic";

const AdminPortal = dynamic(() => import("../../../components/admin/AdminPortal"), { ssr: false });

/**
 * Address of the admin sign-in screen. It renders the same portal as
 * `/admin`: signed-out visitors see the login form here, and after signing
 * in the address changes to `/admin?page=…`.
 */
export default function AdminLoginPage() {
  return <AdminPortal />;
}
