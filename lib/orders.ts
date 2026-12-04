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

export type PublicOrderReview = {
  id: number;
  masked_author: string;
  status: "Pending" | "Published" | "Hidden";
  service_rating: number;
  packing_rating: number;
  comment: string;
  photo_path?: string;
  admin_reply?: string;
  items?: {
    id: number;
    quotation_item_id: number | null;
    product_id: number | null;
    product_name: string;
    rating: number;
  }[];
  created_at: string | null;
};

export type ManualPaymentWallet = "gcash" | "maya";

export type PublicManualPayment = {
  id: number;
  payment_method: string;
  method_label: string;
  status: "Under Review" | "Paid" | "Rejected" | string;
  reference_number: string;
  has_proof: boolean;
  proof_mime: string;
  proof_original_name: string;
  rejection_reason: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  paid_at: string | null;
};

export type PublicOrder = {
  reference: string;
  quotation_reference: string;
  status: PublicOrderStatus;
  payment_status: "Unpaid" | "Under Review" | "Rejected" | "Paid" | "Refunded";
  payment_method: string;
  manual_payments?: PublicManualPayment[];
  customer_name: string;
  delivery_location: string;
  requested_delivery_date: string | null;
  confirmed_delivery_date?: string | null;
  items: PublicQuotationItem[];
  messages?: PublicOrderMessage[];
  masked_author_preview?: string;
  review?: PublicOrderReview | null;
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
  /^\/?storage\/(?:order-messages|order-reviews|products)\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)$/i;
const ALLOWED_MESSAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_MESSAGE_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PAYMENT_PROOF_BYTES = 8 * 1024 * 1024;

const ALLOWED_PROOF_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
  "application/octet-stream",
  "",
]);

export function isAcceptedProofFile(file: Pick<File, "name" | "type" | "size">): boolean {
  if (file.size <= 0 || file.size > MAX_PAYMENT_PROOF_BYTES) return false;
  const mime = (file.type || "").toLowerCase();
  if (ALLOWED_PROOF_MIMES.has(mime)) return true;
  if (mime.startsWith("image/")) return true;
  return /\.(jpe?g|png|webp|heic|heif|pdf)$/i.test(file.name);
}

export function publicOrderPaymentProofUrl(
  token: string,
  paymentId: number,
  apiBase = API_BASE_URL,
): string {
  const cleanOrigin = apiBase.replace(/\/+$/, "").replace(/\/api\/v1$/i, "");
  return `${cleanOrigin}/api/v1${apiEndpoints.orderPaymentProof(token, paymentId)}`;
}

export function isLiveOrderToken(value: string): boolean {
  return isLiveQuoteToken(value);
}

export function isSafePayMongoCheckoutUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === "https:" &&
      (host === "checkout.paymongo.com" || host.endsWith(".paymongo.com"))
    );
  } catch {
    return false;
  }
}

export function orderAttachmentSrc(
  path?: string | null,
  apiBase = API_BASE_URL,
): string {
  const clean = (path ?? "").trim();
  if (!clean) return "";
  if (/^\/images\/(?:squid|crab|scallops|dried-fish)\.jpg$/i.test(clean)) {
    return clean;
  }
  if (!STORAGE_IMAGE_RE.test(clean)) return "";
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

export async function submitManualOrderPayment(
  token: string,
  input: {
    payment_method: ManualPaymentWallet;
    reference_number?: string;
    proof: File;
  },
): Promise<PublicOrder> {
  if (input.proof.size > MAX_PAYMENT_PROOF_BYTES) {
    throw new PublicApiError(
      422,
      "Receipt file must be 8 MB or smaller.",
      { proof: ["Receipt file must be 8 MB or smaller."] },
    );
  }
  if (!isAcceptedProofFile(input.proof)) {
    throw new PublicApiError(
      422,
      "Upload a GCash/Maya receipt screenshot, downloaded image (JPG, PNG, WebP, HEIC), or PDF.",
      {
        proof: [
          "Upload a GCash/Maya receipt screenshot, downloaded image (JPG, PNG, WebP, HEIC), or PDF.",
        ],
      },
    );
  }

  const form = new FormData();
  form.append("payment_method", input.payment_method);
  const trimmedRef = (input.reference_number ?? "").trim();
  if (trimmedRef) {
    form.append("reference_number", trimmedRef);
  }
  form.append("proof", input.proof);

  const result = await publicApiRequest<{ data: PublicOrder }>(
    apiEndpoints.orderManualPayment(token),
    { method: "POST", body: form },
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

export async function confirmOrderReceived(token: string): Promise<PublicOrder> {
  const result = await publicApiRequest<{ data: PublicOrder }>(
    apiEndpoints.orderReceive(token),
    {
      method: "POST",
      body: JSON.stringify({ confirmed: true }),
    },
    orderNetworkError,
  );
  return result.data;
}

export async function submitPublicOrderReview(
  token: string,
  input: {
    service_rating: number;
    packing_rating: number;
    comment: string;
    items: { quotation_item_id: number; rating: number }[];
    photo?: File | null;
  },
): Promise<PublicOrderReview> {
  const trimmedComment = input.comment.trim();
  if (input.photo) {
    const validType =
      ALLOWED_MESSAGE_MIMES.has(input.photo.type) ||
      /\.(jpe?g|png|webp)$/i.test(input.photo.name);
    if (!validType) {
      throw new PublicApiError(
        422,
        "Choose a JPG, PNG, or WebP photo to attach.",
      );
    }
    if (input.photo.size > MAX_MESSAGE_IMAGE_BYTES) {
      throw new PublicApiError(422, "Photos must be 5 MB or smaller.");
    }
    const form = new FormData();
    form.append("service_rating", String(input.service_rating));
    form.append("packing_rating", String(input.packing_rating));
    form.append("comment", trimmedComment);
    form.append("items_json", JSON.stringify(input.items));
    form.append("photo", input.photo);

    const result = await publicApiRequest<{ data: PublicOrderReview }>(
      apiEndpoints.orderReview(token),
      { method: "POST", body: form },
      orderNetworkError,
    );
    return result.data;
  }

  const result = await publicApiRequest<{ data: PublicOrderReview }>(
    apiEndpoints.orderReview(token),
    {
      method: "POST",
      body: JSON.stringify({
        service_rating: input.service_rating,
        packing_rating: input.packing_rating,
        comment: trimmedComment,
        items: input.items,
      }),
    },
    orderNetworkError,
  );
  return result.data;
}
