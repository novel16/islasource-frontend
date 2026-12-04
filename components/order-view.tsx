"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { deliveryLabel, money } from "@/lib/basket";
import {
  confirmOrderReceived,
  getPublicOrder,
  isLiveOrderToken,
  orderAttachmentSrc,
  publicOrderPaymentProofUrl,
  sendPublicOrderMessage,
  submitPublicOrderReview,
  type ManualPaymentWallet,
  type PublicOrder,
  type PublicOrderMessage,
  type PublicOrderStatus,
} from "@/lib/orders";
import { PublicApiError } from "@/lib/products";
import {
  defaultPublicSiteSettings,
  getPublicSiteSettings,
  normalizeManualPayments,
  type ManualPaymentSettings,
} from "@/lib/site-settings";
import { JourneySteps } from "./journey-shared";
import { Icon } from "./ui/icon";
import { Badge, ButtonLink } from "./ui/shared";

function formatQuantity(value: string): string {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toString() : value;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function statusBadge(
  status: PublicOrderStatus,
  paymentStatus?: PublicOrder["payment_status"],
): {
  label: string;
  className: string;
  icon: "check" | "clock" | "truck" | "close";
} {
  switch (status) {
    case "Awaiting Payment":
      if (paymentStatus === "Under Review") {
        return {
          label: "Receipt under admin review",
          className: "status-badge-warn",
          icon: "clock",
        };
      }
      if (paymentStatus === "Rejected") {
        return {
          label: "Receipt needs re-upload",
          className: "status-badge-warn",
          icon: "clock",
        };
      }
      return {
        label: "Awaiting GCash / Maya payment",
        className: "status-badge-warn",
        icon: "clock",
      };
    case "Processing":
      return {
        label: "Paid · Sourcing seafood",
        className: "mint-badge",
        icon: "check",
      };
    case "Packed":
      return {
        label: "Packed on Bantayan Island",
        className: "mint-badge",
        icon: "check",
      };
    case "Dispatched":
      return {
        label: "Out for delivery",
        className: "mint-badge",
        icon: "truck",
      };
    case "Completed":
      return {
        label: "Delivered & completed",
        className: "mint-badge",
        icon: "check",
      };
    case "Cancelled":
      return {
        label: "Order cancelled",
        className: "status-badge-muted",
        icon: "close",
      };
    case "Refunded":
      return {
        label: "Order refunded",
        className: "status-badge-muted",
        icon: "close",
      };
  }
}

export function OrderView({ token }: { token: string }) {
  if (!isLiveOrderToken(token)) {
    return (
      <div className="empty-state">
        <Icon name="search" size={36} />
        <h1>Order not found.</h1>
        <p>
          This order link is invalid or incomplete. Open the private link from
          your IslaSource Seafoods email or submit a new quote request.
        </p>
        <ButtonLink href="/request-quote" arrow>
          Request a new quote
        </ButtonLink>
      </div>
    );
  }
  return <LiveOrderView key={token} token={token} />;
}

function LiveOrderView({ token }: { token: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const submittedParam = searchParams.get("submitted");

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [wallets, setWallets] = useState<ManualPaymentSettings>(() =>
    normalizeManualPayments(defaultPublicSiteSettings.manual_payments),
  );
  const [selectedWallet, setSelectedWallet] =
    useState<ManualPaymentWallet>("gcash");
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const [refreshing, setRefreshing] = useState(false);
  const [agreedToPayTerms, setAgreedToPayTerms] = useState(false);
  const [actionError, setActionError] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [messageFile, setMessageFile] = useState<File | null>(null);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [messageSentNotice, setMessageSentNotice] = useState(false);

  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [receiveGuardChecked, setReceiveGuardChecked] = useState(false);
  const [confirmingReceive, setConfirmingReceive] = useState(false);

  const [itemRatings, setItemRatings] = useState<Record<number, number>>({});
  const [serviceRating, setServiceRating] = useState(5);
  const [packingRating, setPackingRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewPhoto, setReviewPhoto] = useState<File | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      getPublicOrder(token, controller.signal),
      getPublicSiteSettings(controller.signal).catch(
        () => defaultPublicSiteSettings,
      ),
    ])
      .then(([loaded, settings]) => {
        if (controller.signal.aborted) return;
        const normalized = normalizeManualPayments(settings.manual_payments);
        setOrder(loaded);
        setWallets(normalized);
        if (!normalized.gcash.enabled && normalized.maya.enabled) {
          setSelectedWallet("maya");
        } else {
          setSelectedWallet("gcash");
        }
        setError("");
        setNotFound(false);
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === "AbortError") return;
        if (err instanceof PublicApiError && err.status === 404) {
          setNotFound(true);
          setError("");
        } else {
          setNotFound(false);
          setError(
            err instanceof PublicApiError
              ? err.message
              : "We couldn’t load your order right now. Please try again.",
          );
        }
        setLoading(false);
      });

    return () => controller.abort();
  }, [token, attempt]);

  function retry() {
    setLoading(true);
    setError("");
    setNotFound(false);
    setAttempt((n) => n + 1);
  }

  function handleProceedToManualPay() {
    if (!order || !agreedToPayTerms) return;
    if (!wallets[selectedWallet].enabled) {
      setActionError("Please select an available payment wallet.");
      return;
    }
    router.push(`/order/${token}/pay?method=${selectedWallet}`);
  }

  async function handleRefreshOrderStatus() {
    if (!order || refreshing) return;
    setRefreshing(true);
    setActionError("");
    try {
      const updated = await getPublicOrder(token);
      setOrder(updated);
    } catch (err) {
      setActionError(
        err instanceof PublicApiError
          ? err.message
          : "We couldn’t refresh your order status right now. Please try again.",
      );
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order || sendingMessage || (!messageBody.trim() && !messageFile)) return;
    setSendingMessage(true);
    setMessageError("");
    setMessageSentNotice(false);
    try {
      const created: PublicOrderMessage = await sendPublicOrderMessage(
        token,
        messageBody,
        messageFile,
      );
      setOrder({
        ...order,
        messages: [...(order.messages ?? []), created],
      });
      setMessageBody("");
      setMessageFile(null);
      setMessageSentNotice(true);
    } catch (err) {
      setMessageError(
        err instanceof PublicApiError
          ? Object.values(err.errors).flat()[0] || err.message
          : "We couldn’t send your message right now. Please try again.",
      );
    } finally {
      setSendingMessage(false);
    }
  }

  async function handleConfirmOrderReceived() {
    if (!order || !receiveGuardChecked || confirmingReceive) return;
    setConfirmingReceive(true);
    setActionError("");
    try {
      const updated = await confirmOrderReceived(token);
      setOrder(updated);
      setShowReceiveModal(false);
    } catch (err) {
      setActionError(
        err instanceof PublicApiError
          ? Object.values(err.errors).flat()[0] || err.message
          : "We couldn’t confirm order receipt right now. Please try again.",
      );
    } finally {
      setConfirmingReceive(false);
    }
  }

  async function handleSubmitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order || submittingReview || reviewComment.trim().length < 3) return;
    setSubmittingReview(true);
    setReviewError("");
    try {
      const created = await submitPublicOrderReview(token, {
        service_rating: serviceRating,
        packing_rating: packingRating,
        comment: reviewComment,
        items: order.items.map((line) => ({
          quotation_item_id: line.id,
          rating: itemRatings[line.id] ?? 5,
        })),
        photo: reviewPhoto,
      });
      setOrder({ ...order, review: created });
      setReviewPhoto(null);
    } catch (err) {
      setReviewError(
        err instanceof PublicApiError
          ? Object.values(err.errors).flat()[0] || err.message
          : "We couldn’t submit your review right now. Please try again.",
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  if (loading) {
    return <div className="loading-text">Loading your order…</div>;
  }

  if (notFound) {
    return (
      <div className="empty-state">
        <Icon name="search" size={36} />
        <h1>Order not found.</h1>
        <p>
          This order link is invalid or no longer available. Check your email
          from IslaSource Seafoods or start a new request.
        </p>
        <ButtonLink href="/request-quote" arrow>
          Request a new quote
        </ButtonLink>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="empty-state">
        <Icon name="clock" size={36} />
        <h1>We couldn’t open this order.</h1>
        <p>{error || "Please try again in a moment."}</p>
        <button type="button" className="button button-primary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }

  const badge = statusBadge(order.status, order.payment_status);
  const isPaid = order.payment_status === "Paid";
  const isUnderReview = order.payment_status === "Under Review";
  const isRejected = order.payment_status === "Rejected";
  const isRefunded =
    order.payment_status === "Refunded" || order.status === "Refunded";
  const enabledWallets = (["gcash", "maya"] as const).filter(
    (w) => wallets[w].enabled,
  );
  const latestManualPayment = order.manual_payments?.[0] ?? null;
  const latestRejectedPayment = isRejected
    ? (order.manual_payments?.find((p) => p.status === "Rejected") ?? null)
    : null;
  const paidMethodLabel = order.payment_method || "GCash / Maya";
  const messages = order.messages ?? [];
  const messagingOpen =
    order.status !== "Completed" &&
    order.status !== "Cancelled" &&
    order.status !== "Refunded";
  const displayDeliveryDate =
    order.confirmed_delivery_date || order.requested_delivery_date;
  const dispatchPhotoUrl = orderAttachmentSrc(order.dispatch_photo);
  const hasDispatchDetails = Boolean(
    order.dispatched_at &&
      (order.dispatch_mode ||
        order.dispatch_reference ||
        order.dispatch_contact ||
        order.dispatch_eta ||
        dispatchPhotoUrl),
  );

  return (
    <>
      <div className="print-only-receipt">
        <div className="print-receipt-top">
          <div>
            <strong>ISLASOURCE SEAFOODS</strong>
            <p>Bantayan Island, Cebu · Official Order Receipt</p>
          </div>
          <div className="print-receipt-meta">
            <strong>{order.reference}</strong>
            <p>Quote {order.quotation_reference}</p>
          </div>
        </div>
        <div className="print-receipt-grid">
          <div>
            <span>Customer</span>
            <strong>{order.customer_name}</strong>
          </div>
          <div>
            <span>Destination</span>
            <strong>{order.delivery_location}</strong>
          </div>
          <div>
            <span>Payment status</span>
            <strong>
              {isRefunded
                ? "Refunded"
                : isPaid
                  ? `Paid in full via ${paidMethodLabel}`
                  : order.payment_status}
            </strong>
          </div>
          <div>
            <span>Date</span>
            <strong>
              {formatDateTime(
                order.refunded_at || order.paid_at || order.created_at,
              )}
            </strong>
          </div>
        </div>
      </div>

      <div className="no-print">
        <JourneySteps current={isPaid ? 3 : 2} />
      </div>
      <div className="journey-heading no-print">
        <div>
          <span className="eyebrow">ISLASOURCE SEAFOODS · ORDER</span>
          <h1>
            {isRefunded
              ? "Your order was refunded."
              : isPaid
                ? "Your island order is underway."
                : isUnderReview
                  ? "We’re verifying your payment."
                  : isRejected
                    ? "Please re-upload your payment receipt."
                    : "Choose your payment wallet."}
          </h1>
          <p>
            {order.reference} <span className="inline-divider">/</span> Quote{" "}
            {order.quotation_reference} <span className="inline-divider">/</span>{" "}
            {order.customer_name}
          </p>
        </div>
        <Badge className={badge.className}>
          <Icon name={badge.icon} size={14} />
          {badge.label}
        </Badge>
      </div>

      <div className="quote-layout">
        <div>
          {isPaid && (
            <section className="panel timeline-panel no-print">
              <h2>Order progress</h2>
              <ol className="order-timeline">
                <li className="complete">
                  <span>
                    <Icon name="check" size={14} />
                  </span>
                  <div>
                    <h3>Full payment verified via {paidMethodLabel}</h3>
                    <p>
                      {order.paid_at
                        ? `Confirmed on ${formatDateTime(order.paid_at)}.`
                        : "Payment confirmed."}
                    </p>
                  </div>
                </li>
                <li
                  className={
                    order.packed_at ? "complete" : "current"
                  }
                >
                  <span>
                    {order.packed_at ? <Icon name="check" size={14} /> : "02"}
                  </span>
                  <div>
                    <h3>Sourcing &amp; preparing on Bantayan Island</h3>
                    <p>
                      {order.packed_at
                        ? `Packed on ${formatDateTime(order.packed_at)}.`
                        : "Our team is sourcing and preparing your fresh seafood order."}
                    </p>
                  </div>
                </li>
                <li
                  className={
                    order.dispatched_at
                      ? "complete"
                      : order.packed_at
                        ? "current"
                        : ""
                  }
                >
                  <span>
                    {order.dispatched_at ? (
                      <Icon name="check" size={14} />
                    ) : (
                      "03"
                    )}
                  </span>
                  <div>
                    <h3>Dispatched for delivery</h3>
                    <p>
                      {order.dispatched_at
                        ? `Dispatched on ${formatDateTime(order.dispatched_at)} to ${order.delivery_location}.`
                        : `Destination: ${order.delivery_location}.`}
                    </p>
                  </div>
                </li>
                <li
                  className={
                    order.completed_at
                      ? "complete"
                      : order.dispatched_at
                        ? "current"
                        : ""
                  }
                >
                  <span>
                    {order.completed_at ? (
                      <Icon name="check" size={14} />
                    ) : (
                      "04"
                    )}
                  </span>
                  <div>
                    <h3>Delivered</h3>
                    <p>
                      {order.completed_at
                        ? `Completed on ${formatDateTime(order.completed_at)}.`
                        : "We’ll notify you by email when your order arrives."}
                    </p>
                  </div>
                </li>
              </ol>
            </section>
          )}

          {hasDispatchDetails && (
            <section
              className="panel dispatch-pickup-card no-print"
              style={{ marginTop: 23 }}
            >
              <div className="panel-heading">
                <h2>Cargo &amp; pickup details</h2>
                <span>{order.dispatch_mode || "Dispatched"}</span>
              </div>
              <div className="dispatch-meta-grid">
                {order.dispatch_mode && (
                  <div>
                    <span>Delivery channel</span>
                    <strong>{order.dispatch_mode}</strong>
                  </div>
                )}
                {order.dispatch_reference && (
                  <div>
                    <span>Bus Body # / Waybill #</span>
                    <strong>{order.dispatch_reference}</strong>
                  </div>
                )}
                {order.dispatch_contact && (
                  <div>
                    <span>Contact #</span>
                    <strong>{order.dispatch_contact}</strong>
                  </div>
                )}
                {order.dispatch_eta && (
                  <div>
                    <span>ETA / Pickup Hub</span>
                    <strong>{order.dispatch_eta}</strong>
                  </div>
                )}
              </div>
              {dispatchPhotoUrl && (
                <div className="dispatch-photo-wrap">
                  <a
                    href={dispatchPhotoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dispatch-photo-link"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- Uploaded runtime storage photo */}
                    <img
                      src={dispatchPhotoUrl}
                      alt={`Packed cargo and ticket for ${order.reference}`}
                      loading="lazy"
                    />
                    <span>View full cargo / ticket photo</span>
                  </a>
                </div>
              )}
            </section>
          )}

          {order.status === "Completed" && !order.review && (
            <section
              id="review"
              className="panel order-review-form-card no-print"
              style={{ marginTop: 23 }}
            >
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">VERIFIED ISLAND ORDER REVIEW</span>
                  <h2 style={{ marginTop: 4 }}>
                    How was your seafood &amp; service?
                  </h2>
                </div>
                <span>1 review per order</span>
              </div>
              <form
                className="order-review-form"
                onSubmit={(event) => void handleSubmitReview(event)}
              >
                <p className="small-note" style={{ marginTop: 0 }}>
                  Public display name will appear as{" "}
                  <strong>
                    {order.masked_author_preview || order.customer_name}
                  </strong>{" "}
                  once approved by IslaSource Seafoods.
                </p>

                <div className="review-step-group">
                  <span className="review-step-label">
                    1. Rate each seafood item in your order
                  </span>
                  {order.items.map((line) => {
                    const currentVal = itemRatings[line.id] ?? 5;
                    return (
                      <div key={line.id} className="star-picker-row">
                        <strong>
                          {line.product_name} ({formatQuantity(line.quantity)}{" "}
                          {line.unit})
                        </strong>
                        <div
                          className="star-buttons"
                          role="group"
                          aria-label={`Rate ${line.product_name}`}
                        >
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              aria-label={`${star} stars`}
                              className={star <= currentVal ? "is-lit" : ""}
                              onClick={() =>
                                setItemRatings((cur) => ({
                                  ...cur,
                                  [line.id]: star,
                                }))
                              }
                            >
                              {star <= currentVal ? "★" : "☆"}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="review-service-grid">
                  <div className="star-picker-card">
                    <strong>Customer Service &amp; Quoting</strong>
                    <small>Speed &amp; clarity of quote updates</small>
                    <div
                      className="star-buttons"
                      role="group"
                      aria-label="Rate customer service"
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`${star} stars for service`}
                          className={star <= serviceRating ? "is-lit" : ""}
                          onClick={() => setServiceRating(star)}
                        >
                          {star <= serviceRating ? "★" : "☆"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="star-picker-card">
                    <strong>Ice Packing &amp; Cargo Handling</strong>
                    <small>Styrofoam seal &amp; bus/hub handoff</small>
                    <div
                      className="star-buttons"
                      role="group"
                      aria-label="Rate packing and delivery"
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`${star} stars for packing`}
                          className={star <= packingRating ? "is-lit" : ""}
                          onClick={() => setPackingRating(star)}
                        >
                          {star <= packingRating ? "★" : "☆"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="order-review-comment">
                    Your feedback / comment *
                  </label>
                  <textarea
                    id="order-review-comment"
                    rows={3}
                    required
                    minLength={3}
                    maxLength={2000}
                    disabled={submittingReview}
                    value={reviewComment}
                    onChange={(event) => {
                      setReviewComment(event.target.value);
                      if (reviewError) setReviewError("");
                    }}
                    placeholder="Kumusta ang lasa, bilad, o pagkaka-pack sa styro? Share your experience…"
                  />
                </div>

                <div className="msg-attach-row">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={submittingReview}
                    onChange={(event) => {
                      setReviewPhoto(event.target.files?.[0] ?? null);
                      if (reviewError) setReviewError("");
                    }}
                  />
                  {reviewPhoto && (
                    <button
                      type="button"
                      className="remove-button"
                      onClick={() => setReviewPhoto(null)}
                    >
                      Remove photo ({reviewPhoto.name})
                    </button>
                  )}
                </div>

                {reviewError && (
                  <p className="form-error" role="alert">
                    {reviewError}
                  </p>
                )}

                <button
                  type="submit"
                  className="button button-primary"
                  disabled={submittingReview || reviewComment.trim().length < 3}
                >
                  {submittingReview
                    ? "Submitting review…"
                    : "Submit verified review"}
                  {!submittingReview && <Icon name="arrow" size={16} />}
                </button>
              </form>
            </section>
          )}

          {order.review && (
            <section
              className="panel order-review-submitted no-print"
              style={{ marginTop: 23 }}
            >
              <div className="panel-heading">
                <h2>Your verified review</h2>
                <span>
                  {order.review.status === "Published"
                    ? "Published on catalog"
                    : "Submitted · Pending approval"}
                </span>
              </div>
              <div className="order-messages-body">
                <p style={{ fontSize: 12.5, lineHeight: 1.75 }}>
                  “{order.review.comment}”
                </p>
                <p className="small-note">
                  Service: {order.review.service_rating}★ · Packing:{" "}
                  {order.review.packing_rating}★ · Displayed as{" "}
                  <strong>{order.review.masked_author}</strong>
                </p>
                {order.review.admin_reply && (
                  <div
                    className="verified-review-reply"
                    style={{ marginTop: 12 }}
                  >
                    <strong>IslaSource Seafoods replied:</strong>
                    <p>{order.review.admin_reply}</p>
                  </div>
                )}
              </div>
            </section>
          )}

          <section
            className="panel quotation-lines"
            style={
              isPaid || hasDispatchDetails || order.status === "Completed"
                ? { marginTop: 23 }
                : undefined
            }
          >
            <div className="panel-heading">
              <h2>Your seafood order</h2>
              <span>Confirmed prices · PHP</span>
            </div>
            <div className="quote-table-wrap">
              <table className="quote-table">
                <thead>
                  <tr>
                    <th>Seafood &amp; specifications</th>
                    <th>Quantity</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((line) => (
                    <tr key={line.id}>
                      <td>
                        <strong>{line.product_name}</strong>
                        {line.specs && <small>{line.specs}</small>}
                      </td>
                      <td>
                        {formatQuantity(line.quantity)} {line.unit}
                      </td>
                      <td>{money(line.line_selling_centavos)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="quote-totals">
              <div>
                <span>Seafood subtotal</span>
                <span>{money(order.subtotal_centavos)}</span>
              </div>
              <div>
                <span>Delivery to {order.delivery_location}</span>
                <span>{deliveryLabel(order.delivery_centavos)}</span>
              </div>
              <div className="grand-total">
                <strong>
                  {isRefunded
                    ? "Total refunded"
                    : isPaid
                      ? `Total paid (${paidMethodLabel})`
                      : "Total amount due"}
                </strong>
                <strong>{money(order.total_centavos)}</strong>
              </div>
            </div>
          </section>

          <section
            id="messages"
            className="panel order-messages-panel no-print"
            style={{ marginTop: 23 }}
          >
            <div className="panel-heading">
              <h2>Messages &amp; follow-up</h2>
              <span>
                {messagingOpen
                  ? "Email notifications enabled"
                  : "Conversation closed"}
              </span>
            </div>
            <div className="order-messages-body">
              {messages.length > 0 ? (
                <div className="order-message-list">
                  {messages.map((msg) => {
                    const attachmentUrl = orderAttachmentSrc(
                      msg.attachment_path,
                    );
                    return (
                      <article
                        key={msg.id}
                        className={`order-message-card${msg.sender_type === "admin" ? " is-admin" : " is-customer"}`}
                      >
                        <header>
                          <strong>
                            {msg.sender_type === "admin"
                              ? "IslaSource Seafoods"
                              : `${msg.sender_name} (You)`}
                          </strong>
                          <time dateTime={msg.created_at}>
                            {formatDateTime(msg.created_at)}
                          </time>
                        </header>
                        {msg.body && <p>{msg.body}</p>}
                        {attachmentUrl && (
                          <a
                            href={attachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="order-msg-attachment"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- Uploaded runtime storage photo */}
                            <img
                              src={attachmentUrl}
                              alt="Message attachment"
                              loading="lazy"
                            />
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="order-messages-empty">
                  Have a delivery instruction, bus/port landmark, or follow-up
                  question? Send us a message here — our team gets notified by
                  email right away, and any reply will also be emailed to you.
                </p>
              )}

              {messagingOpen ? (
                <form
                  className="order-message-form"
                  onSubmit={(event) => void handleSendMessage(event)}
                >
                  <div className="field">
                    <label htmlFor="guest-order-message">
                      Send a message about {order.reference}
                    </label>
                    <textarea
                      id="guest-order-message"
                      rows={3}
                      maxLength={2000}
                      required={!messageFile}
                      disabled={sendingMessage}
                      value={messageBody}
                      onChange={(event) => {
                        setMessageBody(event.target.value);
                        if (messageError) setMessageError("");
                        if (messageSentNotice) setMessageSentNotice(false);
                      }}
                      placeholder="Write a follow-up question, packing note, or delivery landmark…"
                    />
                  </div>
                  <div className="msg-attach-row">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={sendingMessage}
                      onChange={(event) => {
                        setMessageFile(event.target.files?.[0] ?? null);
                        if (messageError) setMessageError("");
                        if (messageSentNotice) setMessageSentNotice(false);
                      }}
                    />
                    {messageFile && (
                      <button
                        type="button"
                        className="remove-button"
                        onClick={() => setMessageFile(null)}
                      >
                        Remove photo ({messageFile.name})
                      </button>
                    )}
                  </div>
                  {messageError && (
                    <p className="form-error" role="alert">
                      {messageError}
                    </p>
                  )}
                  {messageSentNotice && (
                    <p className="success-text" role="status">
                      <Icon name="check" size={15} />
                      Message sent. We’ll email you a link here as soon as we
                      reply.
                    </p>
                  )}
                  <button
                    type="submit"
                    className="button button-outline"
                    disabled={
                      sendingMessage || (!messageBody.trim() && !messageFile)
                    }
                  >
                    {sendingMessage ? "Sending…" : "Send message"}
                    {!sendingMessage && <Icon name="arrow" size={16} />}
                  </button>
                </form>
              ) : (
                <p className="small-note">
                  Messaging is closed because this order is{" "}
                  {order.status.toLowerCase()}.
                </p>
              )}
            </div>
          </section>

          <p className="private-note no-print">
            Keep this private link to check your payment receipt and live order
            progress anytime.
          </p>
        </div>

        <aside className="panel deposit-summary no-print">
          {order.status === "Awaiting Payment" && isUnderReview && (
            <>
              <span className="eyebrow">RECEIPT SUBMITTED · LOCKED</span>
              <h2>Payment under admin review.</h2>
              <p>
                {submittedParam
                  ? `Thank you! Your ${submittedParam === "maya" ? "Maya" : "GCash"} receipt has been received.`
                  : "Your payment receipt has been submitted and is currently being verified by our team."}
              </p>
              <div className="deposit-amount">
                <span>Submitted via {latestManualPayment?.method_label || paidMethodLabel}</span>
                <strong>{money(order.total_centavos)}</strong>
                <small>
                  {latestManualPayment?.submitted_at
                    ? `Uploaded on ${formatDateTime(latestManualPayment.submitted_at)}`
                    : "Awaiting admin verification"}
                </small>
              </div>
              <div className="quote-action-stack">
                {latestManualPayment?.reference_number && (
                  <p className="small-note">
                    <strong>Reference #:</strong>{" "}
                    {latestManualPayment.reference_number}
                  </p>
                )}
                <div className="soft-note" role="status">
                  <Icon name="shield" size={17} />
                  <div>
                    <strong>Upload locked during review</strong>
                    <p>
                      To keep verification secure, re-uploading is disabled
                      while our admin checks your transfer. We’ll email you as
                      soon as it’s approved (or unlock upload if a clearer copy
                      is needed).
                    </p>
                  </div>
                </div>
                {latestManualPayment?.has_proof && (
                  <a
                    href={publicOrderPaymentProofUrl(
                      token,
                      latestManualPayment.id,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="button button-outline full-width"
                  >
                    View submitted receipt
                  </a>
                )}
                <button
                  type="button"
                  className="button button-primary full-width"
                  disabled={refreshing}
                  onClick={() => void handleRefreshOrderStatus()}
                >
                  {refreshing ? "Checking status…" : "Refresh verification status"}
                </button>
                {actionError && (
                  <p className="form-error" role="alert">
                    {actionError}
                  </p>
                )}
              </div>
            </>
          )}

          {order.status === "Awaiting Payment" && !isPaid && !isUnderReview && (
            <>
              <span className="eyebrow">CHOOSE PAYMENT METHOD</span>
              <h2>Full payment starts sourcing.</h2>
              <p>
                Select <strong>GCash</strong> or <strong>Maya</strong> below,
                then proceed to view our QR code / account number and upload
                your receipt.
              </p>
              <div className="deposit-amount">
                <span>Full payment due</span>
                <strong>{money(order.total_centavos)}</strong>
                <small>100% upfront payment · Admin verified</small>
              </div>
              <div className="quote-action-stack">
                {latestRejectedPayment && (
                  <div className="manual-reject-alert compact" role="alert">
                    <Icon name="close" size={16} />
                    <div>
                      <strong>Previous receipt was not approved</strong>
                      <p>{latestRejectedPayment.rejection_reason}</p>
                    </div>
                  </div>
                )}
                {enabledWallets.length > 0 ? (
                  <>
                    <div
                      className="wallet-choice-list"
                      role="radiogroup"
                      aria-label="Choose payment method"
                    >
                      {enabledWallets.map((wallet) => {
                        const label = wallet === "gcash" ? "GCash" : "Maya";
                        const active = selectedWallet === wallet;
                        return (
                          <label
                            key={wallet}
                            className={`wallet-choice-card${active ? " is-selected" : ""}`}
                          >
                            <input
                              type="radio"
                              name="manual-payment-wallet"
                              value={wallet}
                              checked={active}
                              onChange={() => {
                                setSelectedWallet(wallet);
                                if (actionError) setActionError("");
                              }}
                            />
                            <div>
                              <strong>{label}</strong>
                              <small>
                                Scan QR or copy number · Upload receipt
                              </small>
                            </div>
                          </label>
                        );
                      })}
                      <div
                        className="wallet-choice-card is-disabled"
                        aria-disabled="true"
                      >
                        <input
                          type="radio"
                          name="manual-payment-wallet"
                          value="qrph"
                          disabled
                          aria-label="QR Ph online checkout (unavailable)"
                        />
                        <div className="wallet-choice-meta">
                          <div className="wallet-choice-title-row">
                            <strong>QR Ph (Online Checkout)</strong>
                            <span className="wallet-unavailable-pill">
                              Unavailable
                            </span>
                          </div>
                          <small>
                            Temporarily disabled — please use GCash or Maya
                          </small>
                        </div>
                      </div>
                    </div>
                    {actionError && (
                      <p className="form-error" role="alert">
                        {actionError}
                      </p>
                    )}
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={agreedToPayTerms}
                        onChange={(event) => {
                          setAgreedToPayTerms(event.target.checked);
                          if (actionError) setActionError("");
                        }}
                      />
                      <span>
                        I confirm timely pickup at Cebu North Bus Terminal /
                        trucking hub and agree to the{" "}
                        <Link
                          href="/terms#payments-refunds"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-policy-link"
                        >
                          100% Upfront Payment &amp; Perishable No-Refund Policy
                        </Link>{" "}
                        once sourced.
                      </span>
                    </label>
                    <button
                      type="button"
                      className="button button-primary full-width"
                      disabled={!agreedToPayTerms}
                      onClick={handleProceedToManualPay}
                    >
                      Proceed to{" "}
                      {selectedWallet === "maya" ? "Maya" : "GCash"} Payment
                      <Icon name="arrow" size={18} />
                    </button>
                  </>
                ) : (
                  <div className="soft-note">
                    GCash and Maya payment channels are temporarily paused.
                    Please send us a message on the left for payment assistance.
                  </div>
                )}
                <p className="small-note centered">
                  <Icon name="shield" size={15} />
                  Receipts are stored privately &amp; verified by IslaSource Admin
                </p>
              </div>
            </>
          )}

          {isPaid && (
            <>
              <span className="eyebrow">PAYMENT CONFIRMED</span>
              <h2>Thank you!</h2>
              <p>
                Your full {paidMethodLabel} payment has been verified and a
                receipt has been sent to your email. We’ll email you as your
                order moves from sourcing to delivery.
              </p>
              <div className="deposit-amount">
                <span>Paid in full via {paidMethodLabel}</span>
                <strong>{money(order.paid_centavos)}</strong>
                <small>
                  {order.paid_at
                    ? `Paid on ${formatDateTime(order.paid_at)}`
                    : "Verified by IslaSource Seafoods"}
                </small>
              </div>
              <div className="quote-action-stack">
                <div className="soft-note" role="status">
                  <Icon name="check" size={18} />
                  <div>
                    <strong>Current status: {order.status}</strong>
                    <p>
                      Delivering to {order.delivery_location}
                      {displayDeliveryDate
                        ? ` · Target date ${displayDeliveryDate}`
                        : ""}
                      .
                    </p>
                  </div>
                </div>
                {order.status === "Dispatched" && (
                  <>
                    <button
                      type="button"
                      className="button button-primary full-width"
                      onClick={() => {
                        setReceiveGuardChecked(false);
                        setActionError("");
                        setShowReceiveModal(true);
                      }}
                    >
                      ✓ Confirm Order Received
                    </button>
                    <p className="small-note">
                      Have an issue within 2 hours of pickup? Message us with a
                      photo before confirming receipt.
                    </p>
                  </>
                )}
                <button
                  type="button"
                  className="button button-outline full-width"
                  onClick={() => window.print()}
                >
                  Print / Save Official Receipt
                </button>
              </div>
            </>
          )}

          {isRefunded && (
            <>
              <span className="eyebrow">PAYMENT REFUNDED</span>
              <h2>This order was refunded.</h2>
              <p>
                {order.refund_reason
                  ? `Reason: ${order.refund_reason}`
                  : "Your payment was refunded before dispatch."}
              </p>
              <div className="deposit-amount">
                <span>Refunded amount</span>
                <strong>
                  {money(order.paid_centavos || order.total_centavos)}
                </strong>
                <small>
                  {order.refunded_at
                    ? `Marked refunded on ${formatDateTime(order.refunded_at)}`
                    : "Refund recorded"}
                </small>
              </div>
              <div className="quote-action-stack">
                <button
                  type="button"
                  className="button button-outline full-width"
                  onClick={() => window.print()}
                >
                  Print / Save Refund Receipt
                </button>
                <ButtonLink href="/request-quote" arrow className="full-width">
                  Start a new request
                </ButtonLink>
              </div>
            </>
          )}

          {order.status === "Cancelled" && (
            <>
              <span className="eyebrow">ORDER CANCELLED</span>
              <h2>This order was cancelled.</h2>
              <p>
                Payment is no longer open for this order. Start a new quote
                request whenever you’d like fresh seafood from Bantayan Island.
              </p>
              <div className="quote-action-stack">
                <ButtonLink href="/request-quote" arrow className="full-width">
                  Start a new request
                </ButtonLink>
              </div>
            </>
          )}
        </aside>
      </div>

      {showReceiveModal && (
        <div
          className="receive-modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receive-modal-title"
        >
          <div className="panel receive-modal-card">
            <h2 id="receive-modal-title">Confirm order received?</h2>
            <p>
              You are marking <strong>{order.reference}</strong> as{" "}
              <strong>Delivered &amp; Completed</strong>. IslaSource Seafoods
              will be notified by email immediately.
            </p>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={receiveGuardChecked}
                disabled={confirmingReceive}
                onChange={(event) =>
                  setReceiveGuardChecked(event.target.checked)
                }
              />
              <span>
                Kumpirmado na nakuha at na-check ko na nang maayos ang aking
                seafood order (magsasara na ang order chat pagkatapos nito).
              </span>
            </label>
            {actionError && (
              <p className="form-error" role="alert">
                {actionError}
              </p>
            )}
            <div className="receive-modal-actions">
              <button
                type="button"
                className="button button-outline"
                disabled={confirmingReceive}
                onClick={() => setShowReceiveModal(false)}
              >
                Not yet
              </button>
              <button
                type="button"
                className="button button-primary"
                disabled={!receiveGuardChecked || confirmingReceive}
                onClick={() => void handleConfirmOrderReceived()}
              >
                {confirmingReceive ? "Confirming…" : "Confirm received"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
