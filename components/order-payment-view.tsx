"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { money } from "@/lib/basket";
import {
  getPublicOrder,
  isAcceptedProofFile,
  isLiveOrderToken,
  MAX_PAYMENT_PROOF_BYTES,
  publicOrderPaymentProofUrl,
  submitManualOrderPayment,
  type ManualPaymentWallet,
  type PublicOrder,
} from "@/lib/orders";
import { PublicApiError } from "@/lib/products";
import {
  defaultPublicSiteSettings,
  getPublicSiteSettings,
  normalizeManualPayments,
  qrDownloadUrl,
  qrImageSrc,
  type ManualPaymentSettings,
} from "@/lib/site-settings";
import { JourneySteps } from "./journey-shared";
import { Icon } from "./ui/icon";
import { Badge, ButtonLink } from "./ui/shared";

function walletDisplayName(wallet: ManualPaymentWallet): string {
  return wallet === "gcash" ? "GCash" : "Maya";
}

function centavosToExactInput(centavos: number): string {
  return (centavos / 100).toFixed(2);
}

export function OrderPaymentView({ token }: { token: string }) {
  if (!isLiveOrderToken(token)) {
    return (
      <div className="empty-state">
        <Icon name="search" size={36} />
        <h1>Order not found.</h1>
        <p>
          This payment link is invalid or incomplete. Open your private order
          link from your IslaSource Seafoods email.
        </p>
        <ButtonLink href="/request-quote" arrow>
          Request a new quote
        </ButtonLink>
      </div>
    );
  }
  return <LiveOrderPaymentView key={token} token={token} />;
}

function LiveOrderPaymentView({ token }: { token: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const methodParam = (searchParams.get("method") || "").toLowerCase();

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [wallets, setWallets] = useState<ManualPaymentSettings>(() =>
    normalizeManualPayments(defaultPublicSiteSettings.manual_payments),
  );
  const [selectedWallet, setSelectedWallet] = useState<ManualPaymentWallet>(
    methodParam === "maya" ? "maya" : "gcash",
  );
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string>("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      getPublicOrder(token, controller.signal),
      getPublicSiteSettings(controller.signal).catch(
        () => defaultPublicSiteSettings,
      ),
    ])
      .then(([loadedOrder, settings]) => {
        if (controller.signal.aborted) return;
        const normalized = normalizeManualPayments(settings.manual_payments);
        setOrder(loadedOrder);
        setWallets(normalized);

        const requested: ManualPaymentWallet | null =
          methodParam === "maya"
            ? "maya"
            : methodParam === "gcash"
              ? "gcash"
              : null;

        if (requested && normalized[requested].enabled) {
          setSelectedWallet(requested);
        } else if (normalized.gcash.enabled) {
          setSelectedWallet("gcash");
        } else if (normalized.maya.enabled) {
          setSelectedWallet("maya");
        }

        setError("");
        setNotFound(false);
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === "AbortError") return;
        if (err instanceof PublicApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setError(
            err instanceof PublicApiError
              ? err.message
              : "We couldn’t load your payment page right now. Please try again.",
          );
        }
        setLoading(false);
      });

    return () => controller.abort();
  }, [token, methodParam]);

  useEffect(() => {
    if (!proofFile) {
      return;
    }
    const mime = (proofFile.type || "").toLowerCase();
    const isRaster =
      ["image/jpeg", "image/png", "image/webp"].includes(mime) ||
      /\.(jpe?g|png|webp)$/i.test(proofFile.name);
    if (!isRaster) {
      return;
    }
    const url = URL.createObjectURL(proofFile);
    const frame = window.requestAnimationFrame(() => setPreviewUrl(url));
    return () => {
      window.cancelAnimationFrame(frame);
      URL.revokeObjectURL(url);
    };
  }, [proofFile]);

  async function copyValue(key: string, value: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? "" : current));
      }, 2000);
    } catch {
      // Ignore clipboard failure on unsupported browsers
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSubmitError("");
    setPreviewUrl("");
    if (!file) {
      setProofFile(null);
      return;
    }
    if (file.size > MAX_PAYMENT_PROOF_BYTES) {
      setProofFile(null);
      setSubmitError("Receipt file must be 8 MB or smaller.");
      return;
    }
    if (!isAcceptedProofFile(file)) {
      setProofFile(null);
      setSubmitError(
        "Unsupported file. Upload a GCash/Maya screenshot, downloaded receipt (JPG, PNG, WebP, HEIC), or PDF.",
      );
      return;
    }
    setProofFile(file);
  }

  async function handleSubmitProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order || !proofFile || submitting) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const updated = await submitManualOrderPayment(token, {
        payment_method: selectedWallet,
        reference_number: referenceNumber,
        proof: proofFile,
      });
      setOrder(updated);
      router.replace(`/order/${token}?submitted=${selectedWallet}`);
    } catch (err) {
      setSubmitError(
        err instanceof PublicApiError
          ? Object.values(err.errors).flat()[0] || err.message
          : "We couldn’t upload your receipt right now. Please try again.",
      );
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="loading-text">Opening payment instructions…</div>;
  }

  if (notFound) {
    return (
      <div className="empty-state">
        <Icon name="search" size={36} />
        <h1>Order not found.</h1>
        <p>This order payment link is no longer available.</p>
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
        <h1>We couldn’t open payment details.</h1>
        <p>{error || "Please try again shortly."}</p>
        <ButtonLink href={`/order/${token}`} variant="outline">
          Back to order
        </ButtonLink>
      </div>
    );
  }

  const enabledWallets = (["gcash", "maya"] as const).filter(
    (w) => wallets[w].enabled,
  );
  const currentAccount = wallets[selectedWallet];
  const qrSrc = qrImageSrc(currentAccount.qr_image);
  const qrDownloadHref = qrDownloadUrl(selectedWallet, currentAccount.qr_image);
  const latestManual = order.manual_payments?.[0] ?? null;
  const latestRejected =
    order.payment_status === "Rejected"
      ? (order.manual_payments?.find((p) => p.status === "Rejected") ?? null)
      : null;

  // Guard: strictly lock page if already Paid, Under Review, or closed
  if (
    order.status !== "Awaiting Payment" ||
    order.payment_status === "Paid" ||
    order.payment_status === "Under Review"
  ) {
    const isUnderReview = order.payment_status === "Under Review";
    return (
      <>
        <JourneySteps current={order.payment_status === "Paid" ? 3 : 2} />
        <div className="panel manual-pay-locked">
          <Badge
            className={
              order.payment_status === "Paid"
                ? "mint-badge"
                : "status-badge-warn"
            }
          >
            <Icon
              name={order.payment_status === "Paid" ? "check" : "clock"}
              size={14}
            />
            {isUnderReview
              ? "Receipt Under Admin Review"
              : order.payment_status === "Paid"
                ? "Payment Verified"
                : order.status}
          </Badge>
          <h1>
            {isUnderReview
              ? "Your payment receipt is already under review."
              : order.payment_status === "Paid"
                ? "This order has already been paid."
                : "Payment upload is closed for this order."}
          </h1>
          <p>
            {isUnderReview
              ? `We received your ${latestManual?.method_label || "GCash / Maya"} receipt for ${order.reference}. Uploading another receipt is locked while our admin checks your transfer — you’ll receive an email as soon as it’s verified (or if we need a clearer copy).`
              : `Order ${order.reference} is currently marked ${order.status}.`}
          </p>
          <div className="manual-pay-locked-actions">
            <ButtonLink href={`/order/${token}`} arrow>
              Return to order status
            </ButtonLink>
            {isUnderReview && latestManual?.has_proof && (
              <a
                href={publicOrderPaymentProofUrl(token, latestManual.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="button button-outline"
              >
                View submitted receipt
              </a>
            )}
          </div>
        </div>
      </>
    );
  }

  if (!enabledWallets.length) {
    return (
      <div className="panel manual-pay-locked">
        <h1>Manual payment channels are temporarily paused.</h1>
        <p>
          GCash and Maya uploads are currently disabled by IslaSource Admin.
          Please message us on your order page for payment assistance.
        </p>
        <ButtonLink href={`/order/${token}`} arrow>
          Return to order page
        </ButtonLink>
      </div>
    );
  }

  const walletName = walletDisplayName(selectedWallet);
  const exactNumber = centavosToExactInput(order.total_centavos);

  return (
    <>
      <JourneySteps current={2} />
      <div className="manual-pay-topbar">
        <Link href={`/order/${token}`} className="inline-back-link">
          ← Back to order {order.reference}
        </Link>
        {enabledWallets.length > 1 && (
          <div
            className="wallet-switch-pills"
            role="tablist"
            aria-label="Switch payment wallet"
          >
            {enabledWallets.map((w) => (
              <button
                key={w}
                type="button"
                role="tab"
                aria-selected={selectedWallet === w}
                className={`wallet-pill${selectedWallet === w ? " is-active" : ""}`}
                onClick={() => {
                  setSelectedWallet(w);
                  setSubmitError("");
                }}
              >
                {walletDisplayName(w)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="journey-heading">
        <div>
          <span className="eyebrow">
            MANUAL PAYMENT · {walletName.toUpperCase()}
          </span>
          <h1>Pay via {walletName} &amp; upload receipt.</h1>
          <p>
            {order.reference} <span className="inline-divider">/</span>{" "}
            {order.customer_name} <span className="inline-divider">/</span>{" "}
            Exact total: <strong>{money(order.total_centavos)}</strong>
          </p>
        </div>
        <Badge className="status-badge-warn">
          <Icon name="clock" size={14} />
          Awaiting {walletName} receipt
        </Badge>
      </div>

      {latestRejected && (
        <div className="manual-reject-alert" role="alert">
          <Icon name="close" size={18} />
          <div>
            <strong>Previous receipt was not approved — upload unlocked</strong>
            <p>{latestRejected.rejection_reason}</p>
          </div>
        </div>
      )}

      <div className="manual-pay-grid">
        {/* LEFT COLUMN: QR CODE + COPYABLE DETAILS + STEP GUIDE */}
        <section className="panel manual-pay-card">
          <div className="manual-pay-amount-box">
            <div>
              <span>Exact amount to send</span>
              <strong>{money(order.total_centavos)}</strong>
            </div>
            <button
              type="button"
              className="button button-outline manual-copy-btn"
              onClick={() => void copyValue("amount", exactNumber)}
            >
              {copiedKey === "amount" ? "✓ Copied" : "Copy amount"}
            </button>
          </div>

          <div className="manual-pay-wallet-box">
            <div className="manual-pay-wallet-head">
              <span className={`wallet-brand-tag is-${selectedWallet}`}>
                {walletName}
              </span>
              <small>Static Receive QR · No Expiration</small>
            </div>

            {qrSrc ? (
              <div className="manual-qr-stage">
                {/* eslint-disable-next-line @next/next/no-img-element -- Admin-uploaded static QR image */}
                <img
                  src={qrSrc}
                  alt={`${walletName} QR code for ${currentAccount.account_name || "IslaSource Seafoods"}`}
                />
                <a
                  href={qrDownloadHref || qrSrc}
                  className="button button-outline manual-copy-btn"
                >
                  <Icon name="download" size={16} />
                  Save {walletName} QR
                </a>
                <small className="manual-qr-hint">
                  Paying on this phone? Tap Save {walletName} QR, then open{" "}
                  {walletName} → QR → Upload QR.
                </small>
              </div>
            ) : (
              <div className="soft-note" style={{ marginBottom: 14 }}>
                QR image not uploaded yet — send directly to the {walletName}{" "}
                account number below.
              </div>
            )}

            <div className="manual-account-rows">
              <div className="manual-account-row">
                <div>
                  <span>Account Name</span>
                  <strong>
                    {currentAccount.account_name || "IslaSource Seafoods"}
                  </strong>
                </div>
              </div>
              {currentAccount.account_number && (
                <div className="manual-account-row">
                  <div>
                    <span>{walletName} Mobile / Account Number</span>
                    <strong className="mono-number">
                      {currentAccount.account_number}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="button button-outline manual-copy-btn"
                    onClick={() =>
                      void copyValue("number", currentAccount.account_number)
                    }
                  >
                    {copiedKey === "number" ? "✓ Copied" : "Copy number"}
                  </button>
                </div>
              )}
              <div className="manual-account-row">
                <div>
                  <span>Order Reference (paste in {walletName} notes)</span>
                  <strong className="mono-number">{order.reference}</strong>
                </div>
                <button
                  type="button"
                  className="button button-outline manual-copy-btn"
                  onClick={() => void copyValue("ref", order.reference)}
                >
                  {copiedKey === "ref" ? "✓ Copied" : "Copy ref"}
                </button>
              </div>
            </div>
          </div>

          <div className="manual-steps-box">
            <h2>How to pay via {walletName}</h2>
            <ol className="manual-steps-list">
              <li>
                <strong>Scan QR or copy the number:</strong> Open your{" "}
                {walletName} app, scan the QR code (or tap{" "}
                <em>Save / Download QR</em> on mobile and upload from gallery, or
                paste the mobile number above).
              </li>
              <li>
                <strong>Send the exact total:</strong> Enter{" "}
                <strong>{money(order.total_centavos)}</strong> and include{" "}
                <strong>{order.reference}</strong> in the transfer note.
              </li>
              <li>
                <strong>Save or screenshot your receipt:</strong> Tap{" "}
                <em>Download / Save Receipt</em> in {walletName} or take a clear
                screenshot showing the amount, date, and reference number.
              </li>
              <li>
                <strong>Upload proof below:</strong> Submit your receipt file so
                our team can verify your payment and begin sourcing.
              </li>
            </ol>
            {currentAccount.instructions && (
              <p className="small-note" style={{ marginTop: 10 }}>
                {currentAccount.instructions}
              </p>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: RECEIPT UPLOAD FORM */}
        <aside className="panel manual-upload-card">
          <span className="eyebrow">STEP 4 · UPLOAD RECEIPT</span>
          <h2>Submit your {walletName} proof</h2>
          <p className="manual-upload-sub">
            Accepts {walletName} downloaded receipts, phone screenshots (JPG,
            PNG, WebP, iPhone HEIC), and PDF receipts up to 8 MB.
          </p>

          <form
            className="manual-upload-form"
            onSubmit={(event) => void handleSubmitProof(event)}
          >
            <div className="field">
              <label htmlFor="manual-proof-file">
                Receipt screenshot or downloaded file *
              </label>
              <label className="manual-dropzone" htmlFor="manual-proof-file">
                <input
                  id="manual-proof-file"
                  type="file"
                  accept="image/*,.heic,.heif,.pdf,application/pdf"
                  disabled={submitting}
                  onChange={handleFileChange}
                />
                {proofFile ? (
                  <div className="manual-file-picked">
                    <strong>✓ {proofFile.name}</strong>
                    <small>
                      {(proofFile.size / 1024 / 1024).toFixed(2)} MB · Click to
                      replace file
                    </small>
                  </div>
                ) : (
                  <div className="manual-file-empty">
                    <strong>Tap to choose receipt file</strong>
                    <small>
                      Screenshot or {walletName} downloaded receipt (JPG, PNG,
                      WebP, HEIC, PDF · max 8 MB)
                    </small>
                  </div>
                )}
              </label>
            </div>

            {previewUrl && (
              <div className="manual-proof-preview">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt="Selected payment receipt preview" />
              </div>
            )}

            <div className="field">
              <label htmlFor="manual-ref-number">
                {walletName} Reference Number (optional)
              </label>
              <input
                id="manual-ref-number"
                type="text"
                maxLength={80}
                disabled={submitting}
                value={referenceNumber}
                onChange={(event) => {
                  setReferenceNumber(event.target.value);
                  if (submitError) setSubmitError("");
                }}
                placeholder={`e.g. ${selectedWallet === "gcash" ? "0019283746512" : "MAYA-88271625"} (optional)`}
              />
              <span className="field-hint">
                Optional — helps us match your transfer even faster.
              </span>
            </div>

            {submitError && (
              <p className="form-error" role="alert">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              className="button button-primary full-width"
              disabled={!proofFile || submitting}
            >
              {submitting
                ? "Uploading receipt securely…"
                : `Submit ${walletName} receipt for verification`}
              {!submitting && <Icon name="arrow" size={18} />}
            </button>

            <div className="soft-note" style={{ marginTop: 4 }}>
              <Icon name="shield" size={16} />
              <div>
                <strong>Private &amp; locked during review:</strong> Your
                receipt is saved in private storage for IslaSource Admin review
                only. Once submitted, re-uploading is locked until reviewed.
              </div>
            </div>
          </form>
        </aside>
      </div>
    </>
  );
}
