import {
  API_BASE_URL,
  PublicApiError,
  apiEndpoints,
  publicApiRequest,
} from "./api";
import { isLiveQuoteToken, type PublicQuotationItem } from "./quotations";

export type PublicOrderStatus =
  | "Awaiting Payment"
  | "Processing"
  | "Packed"
  | "Dispatched"
  | "Completed"
  | "Cancelled"
  | "Refunded";

export type PublicOrderMessage = {
  id: number;
  sender_type: "admin" | "customer";
  sender_name: string;
  body: string;
  attachment_path?: string;
  created_at: string;
};

export type PublicOrder = {
  reference: string;
  quotation_reference: string;
  status: PublicOrderStatus;
  payment_status: "Unpaid" | "Paid" | "Refunded";
  payment_method: string;
  customer_name: string;
  delivery_location: string;
  requested_delivery_date: string | null;
  confirmed_delivery_date?: string | null;
  items: PublicQuotationItem[];
  messages?: PublicOrderMessage[];
  subtotal_centavos: number;
  delivery_centavos: number;
  total_centavos: number;
  paid_centavos: number;
  paid_at: string | null;
  packed_at: string | null;
  dispatched_at: string | null;
  dispatch_mode?: string;
  dispatch_reference?: string;
  dispatch_contact?: string;
  dispatch_eta?: string;
  dispatch_photo?: string;
  completed_at: string | null;
  cancelled_at: string | null;
  refunded_at?: string | null;
  refund_reason?: string;
  created_at: string | null;
};

const orderNetworkError =
  "We couldn’t reach IslaSource Seafoods right now. Please try again shortly.";

const STORAGE_IMAGE_RE =
  /^\/?storage\/(?:order-messages|products)\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)$/i;
const ALLOWED_MESSAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_MESSAGE_IMAGE_BYTES = 5 * 1024 * 1024;

export function isLiveOrderToken(value: string): boolean {
  return isLiveQuoteToken(value);
}

export function orderAttachmentSrc(
  path?: string | null,
  apiBase = API_BASE_URL,
): string {
  const clean = (path ?? "").trim();
  if (!clean || !STORAGE_IMAGE_RE.test(clean)) return "";
  try {
    const origin = new URL(apiBase).origin;
    return `${origin}${clean.startsWith("/") ? clean : `/${clean}`}`;
  } catch {
    return "";
  }
}

export async function getPublicOrder(
  token: string,
  signal?: AbortSignal,
): Promise<PublicOrder> {
  const result = await publicApiRequest<{ data: PublicOrder }>(
    apiEndpoints.order(token),
    { signal },
    orderNetworkError,
  );
  return result.data;
}

export async function startOrderQrPhCheckout(
  token: string,
): Promise<{ checkout_url: string }> {
  const result = await publicApiRequest<{ data: { checkout_url: string } }>(
    apiEndpoints.orderCheckout(token),
    { method: "POST" },
    orderNetworkError,
  );
  return result.data;
}

export async function verifyOrderPayment(token: string): Promise<PublicOrder> {
  const result = await publicApiRequest<{ data: PublicOrder }>(
    apiEndpoints.orderVerifyPayment(token),
    { method: "POST" },
    orderNetworkError,
  );
  return result.data;
}

export async function sendPublicOrderMessage(
  token: string,
  body: string,
  attachment?: File | null,
): Promise<PublicOrderMessage> {
  const trimmed = body.trim();
  if (attachment) {
    const validType =
      ALLOWED_MESSAGE_MIMES.has(attachment.type) ||
      /\.(jpe?g|png|webp)$/i.test(attachment.name);
    if (!validType) {
      throw new PublicApiError(
        422,
        "Choose a JPG, PNG, or WebP photo to attach.",
      );
    }
    if (attachment.size > MAX_MESSAGE_IMAGE_BYTES) {
      throw new PublicApiError(422, "Photos must be 5 MB or smaller.");
    }
    const form = new FormData();
    if (trimmed) form.append("body", trimmed);
    form.append("attachment", attachment);
    const result = await publicApiRequest<{ data: PublicOrderMessage }>(
      apiEndpoints.orderMessages(token),
      { method: "POST", body: form },
      orderNetworkError,
    );
    return result.data;
  }

  const result = await publicApiRequest<{ data: PublicOrderMessage }>(
    apiEndpoints.orderMessages(token),
    {
      method: "POST",
      body: JSON.stringify({ body: trimmed }),
    },
    orderNetworkError,
  );
  return result.data;
}
