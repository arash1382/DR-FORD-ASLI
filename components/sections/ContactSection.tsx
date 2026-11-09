"use client";

import * as React from "react";
import { Contact3DCard, Contact3DLayer } from "../ui/contact-3d-card";

export interface ContactSectionProps {
  lang?: "fa" | "en";
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ContactSection({ lang = "fa" }: ContactSectionProps) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [status, setStatus] = React.useState<"idle" | "sending" | "success" | "error">("idle");
  const [fieldErrors, setFieldErrors] = React.useState<{
    name?: "required";
    email?: "required" | "invalid";
    message?: "required";
  }>({});
  const [serverError, setServerError] = React.useState<{
    fa: string;
    en: string;
  } | null>(null);

  const isFa = lang === "fa";

  const validate = React.useCallback(() => {
    const nextErrors: {
      name?: "required";
      email?: "required" | "invalid";
      message?: "required";
    } = {};

    if (!name.trim()) {
      nextErrors.name = "required";
    }
    if (!email.trim()) {
      nextErrors.email = "required";
    } else if (!EMAIL_REGEX.test(email.trim())) {
      nextErrors.email = "invalid";
    }
    if (!message.trim()) {
      nextErrors.message = "required";
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }, [name, email, message]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status === "sending") return;

    setServerError(null);
    if (!validate()) return;

    setStatus("sending");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim()
        })
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data || data.ok !== true) {
        setServerError({
          fa:
            data?.errorFa ||
            "ارسال پیام در حال حاضر انجام نشد. لطفاً دوباره تلاش کنید.",
          en:
            data?.errorEn ||
            "Message delivery could not be completed. Please try again."
        });
        setStatus("error");
        return;
      }

      setStatus("success");
    } catch {
      setServerError({
        fa: "خطا در برقراری ارتباط با سرور. لطفاً اتصال خود را بررسی کرده و دوباره تلاش کنید.",
        en: "Network error while connecting to the server. Please check your connection and try again."
      });
      setStatus("error");
    }
  };

  const handleReset = () => {
    setName("");
    setEmail("");
    setMessage("");
    setFieldErrors({});
    setServerError(null);
    setStatus("idle");
  };

  return (
    <section
      id="contact"
      className="df-contact-section mb-240 mb-350@sm | js-anchor-section"
      dir={isFa ? "rtl" : "ltr"}
    >
      <div className="split-border split-border--top | js-split-border" />

      <div className="df-contact-grid">
        {/* Left/Start Column: Section Introduction */}
        <div className="df-contact-intro">
          <div>
            <span className="df-contact-index">06.</span>
            <h2
              className="t-72 t-100@sm t-120@md t-lh-0.9 t-light-gray df-contact-heading"
              animate-from="preset: 'fadeUp', stagger: 0.075, duration: 1.2"
            >
              {isFa ? "با ما در ارتباط باشید" : "Let's Connect"}
            </h2>
            <p className="df-contact-lead">
              {isFa
                ? "برای دریافت اطلاعات بیشتر درباره‌ی دوره‌ها، همکاری‌های آموزشی یا طرح پرسش‌های خود با ما در ارتباط باشید."
                : "Have a question about our courses, educational programs, or potential collaborations? Send us a message."}
            </p>
          </div>

          <div className="df-contact-meta">
            <span className="df-contact-meta__label">
              {isFa ? "پست الکترونیک رسمی مدرسه" : "OFFICIAL SCHOOL INBOX"}
            </span>
            <a
              href="mailto:drford.ai.school@gmail.com"
              className="df-contact-meta__email"
              dir="ltr"
            >
              <span className="df-contact-meta__dot" aria-hidden="true" />
              drford.ai.school@gmail.com
            </a>
          </div>
        </div>

        {/* Right/End Column: Interactive 3D Contact Card */}
        <div className="df-contact-card-col">
          <Contact3DCard>
            <Contact3DLayer translateZ={42} className="df-3d-card__header">
              <div className="df-3d-card__badge">
                <span className="df-3d-card__pulse" aria-hidden="true" />
                <span>
                  {isFa ? "درگاه ارتباط مستقیم" : "DIRECT INQUIRY CHANNEL"}
                </span>
              </div>
              <span className="df-3d-card__code" dir="ltr">
                DF // CONTACT-16
              </span>
            </Contact3DLayer>

            {status === "success" ? (
              <Contact3DLayer
                translateZ={48}
                className="df-contact-confirm"
                role="status"
                aria-live="polite"
              >
                <div className="df-contact-confirm__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="df-contact-confirm__title">
                  {isFa
                    ? "پیام شما با موفقیت دریافت شد."
                    : "Your message has been received."}
                </h3>
                <p className="df-contact-confirm__subtitle">
                  {isFa
                    ? "در اولین فرصت با شما تماس می‌گیریم."
                    : "We'll get back to you as soon as possible."}
                </p>
                <button
                  type="button"
                  onClick={handleReset}
                  className="df-contact-reset-btn"
                >
                  {isFa ? "ارسال پیام دیگر" : "Send another message"}
                </button>
              </Contact3DLayer>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="df-contact-form"
              >
                <Contact3DLayer translateZ={36} className="df-contact-field">
                  <label htmlFor="df-contact-name" className="df-contact-label">
                    {isFa ? "نام" : "Name"}
                  </label>
                  <input
                    id="df-contact-name"
                    name="name"
                    type="text"
                    required
                    autoComplete="name"
                    disabled={status === "sending"}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (fieldErrors.name) {
                        setFieldErrors((prev) => ({ ...prev, name: undefined }));
                      }
                    }}
                    placeholder={isFa ? "نام و نام خانوادگی" : "Your full name"}
                    aria-invalid={Boolean(fieldErrors.name)}
                    className={`df-contact-input ${fieldErrors.name ? "is-invalid" : ""}`}
                  />
                  {fieldErrors.name && (
                    <span className="df-contact-error-text" role="alert">
                      {isFa ? "لطفاً نام خود را وارد کنید." : "Please enter your full name."}
                    </span>
                  )}
                </Contact3DLayer>

                <Contact3DLayer translateZ={36} className="df-contact-field">
                  <label htmlFor="df-contact-email" className="df-contact-label">
                    {isFa ? "ایمیل" : "Email"}
                  </label>
                  <input
                    id="df-contact-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    disabled={status === "sending"}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: undefined }));
                      }
                    }}
                    placeholder={isFa ? "نشانی ایمیل" : "Your email address"}
                    aria-invalid={Boolean(fieldErrors.email)}
                    className={`df-contact-input df-contact-input--email ${
                      fieldErrors.email ? "is-invalid" : ""
                    }`}
                  />
                  {fieldErrors.email && (
                    <span className="df-contact-error-text" role="alert">
                      {fieldErrors.email === "required"
                        ? isFa
                          ? "لطفاً نشانی ایمیل خود را وارد کنید."
                          : "Please enter your email address."
                        : isFa
                          ? "ساختار نشانی ایمیل واردشده معتبر نیست."
                          : "Please enter a valid email address."}
                    </span>
                  )}
                </Contact3DLayer>

                <Contact3DLayer translateZ={36} className="df-contact-field">
                  <label htmlFor="df-contact-message" className="df-contact-label">
                    {isFa ? "پیام" : "Message"}
                  </label>
                  <textarea
                    id="df-contact-message"
                    name="message"
                    rows={4}
                    required
                    disabled={status === "sending"}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (fieldErrors.message) {
                        setFieldErrors((prev) => ({ ...prev, message: undefined }));
                      }
                    }}
                    placeholder={isFa ? "پیام خود را بنویسید..." : "Write your message..."}
                    aria-invalid={Boolean(fieldErrors.message)}
                    className={`df-contact-textarea ${fieldErrors.message ? "is-invalid" : ""}`}
                  />
                  {fieldErrors.message && (
                    <span className="df-contact-error-text" role="alert">
                      {isFa ? "لطفاً متن پیام خود را بنویسید." : "Please write your message."}
                    </span>
                  )}
                </Contact3DLayer>

                {status === "error" && serverError && (
                  <Contact3DLayer
                    translateZ={40}
                    className="df-contact-alert"
                    role="alert"
                  >
                    <p className="df-contact-alert__text">
                      {isFa ? serverError.fa : serverError.en}
                    </p>
                  </Contact3DLayer>
                )}

                <Contact3DLayer translateZ={48} className="df-contact-actions">
                  <button
                    type="submit"
                    disabled={status === "sending"}
                    className="df-contact-submit"
                  >
                    <span>
                      {status === "sending"
                        ? isFa
                          ? "در حال ارسال..."
                          : "Sending..."
                        : isFa
                          ? "ارسال پیام"
                          : "Send Message"}
                    </span>
                    <span className="df-contact-submit__arrow" aria-hidden="true">
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M3.5 8h9m0 0L8.5 4m4 4L8.5 12"
                        />
                      </svg>
                    </span>
                  </button>
                </Contact3DLayer>
              </form>
            )}
          </Contact3DCard>
        </div>
      </div>

      <div className="split-border split-border--bottom | js-split-border" />
    </section>
  );
}
