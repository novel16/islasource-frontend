import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderPaymentView } from "@/components/order-payment-view";
import { privateMetadata } from "@/lib/seo";

const runtimeToken = "__runtime__";

export const metadata: Metadata = {
  ...privateMetadata,
  title: "Pay via GCash or Maya",
  referrer: "no-referrer",
};

export function generateStaticParams() {
  return [{ token: runtimeToken }];
}

export default function OrderPayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <div className="shell page-content journey-content">
      <Suspense
        fallback={<div className="loading-text">Opening payment details…</div>}
      >
        <OrderPayDetails params={params} />
      </Suspense>
    </div>
  );
}

async function OrderPayDetails({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return <OrderPaymentView token={(await params).token} />;
}
