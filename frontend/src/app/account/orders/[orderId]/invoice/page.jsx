"use client";

import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/shared/Skeleton";

const Storefront = dynamic(() => import("../../../../storefront"), {
  ssr: false,
  loading: () => <PageSkeleton />,
});

export default function OrderInvoiceRoute() {
  return <Storefront />;
}
