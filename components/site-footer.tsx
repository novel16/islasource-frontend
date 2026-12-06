"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  defaultPublicSiteSettings,
  getPublicSiteSettings,
} from "@/lib/site-settings";
import { Brand } from "./brand";
import { Icon } from "./ui/icon";

export function SiteFooter() {
  const [info, setInfo] = useState({
    business_name: defaultPublicSiteSettings.business_name,
    business_address: defaultPublicSiteSettings.business_address,
    contact_email: defaultPublicSiteSettings.contact_email,
    contact_phone: defaultPublicSiteSettings.contact_phone,
  });

  useEffect(() => {
    const controller = new AbortController();
    void getPublicSiteSettings(controller.signal).then((cfg) => {
      setInfo({
        business_name:
          cfg.business_name?.trim() || defaultPublicSiteSettings.business_name,
        business_address:
          cfg.business_address?.trim() ||
          defaultPublicSiteSettings.business_address,
        contact_email:
          cfg.contact_email?.trim() || defaultPublicSiteSettings.contact_email,
        contact_phone:
          cfg.contact_phone?.trim() || defaultPublicSiteSettings.contact_phone,
      });
    });
    return () => controller.abort();
  }, []);

  const phoneHref = info.contact_phone.replace(/[^+\d]/g, "");

  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-top">
          <div className="footer-brand">
            <Brand light />
            <p>
              Sourced on request.
              <br />
              Quoted with care.
            </p>
            <div className="footer-contact-list" aria-label="Contact information">
              <span className="footer-location">
                <Icon name="pin" size={14} />
                {info.business_address}
              </span>
              {info.contact_phone && (
                <a className="footer-contact-link" href={`tel:${phoneHref}`}>
                  <Icon name="phone" size={14} />
                  {info.contact_phone}
                </a>
              )}
              {info.contact_email && (
                <a
                  className="footer-contact-link"
                  href={`mailto:${info.contact_email}`}
                >
                  <Icon name="mail" size={14} />
                  {info.contact_email}
                </a>
              )}
            </div>
          </div>
          <div>
            <h3>Explore</h3>
            <Link href="/">Home</Link>
            <Link href="/seafood">All seafood</Link>
            <Link href="/seafood/fresh">Fresh Bantayan catch</Link>
            <Link href="/seafood/dried">Danggit &amp; buwad</Link>
            <Link href="/seafood/frozen">Frozen scallops</Link>
            <Link href="/blog">Island blog</Link>
            <Link href="/about">About us</Link>
            <Link href="/how-it-works">How it works</Link>
          </div>
          <div>
            <h3>Let’s get started</h3>
            <Link href="/request-quote">Request a quote</Link>
            <Link href="/how-it-works#questions">Common questions</Link>
            <Link href="/terms">Terms &amp; privacy policy</Link>
          </div>
          <div className="footer-note">
            <p>
              A little closer
              <br />
              to the island.
            </p>
            <svg
              width="116"
              height="24"
              viewBox="0 0 116 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M1 12c10-14 18 14 28 0s18 14 28 0 18 14 28 0 18 14 28 0"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © 2026 {info.business_name}. Your connection to the source.
          </span>
          <span>Bantayan Island &amp; Cebu · Sourced on request</span>
          <Link href="/terms">Terms, Pickup &amp; Privacy</Link>
        </div>
      </div>
    </footer>
  );
}
