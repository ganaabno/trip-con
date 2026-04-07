import { ArrowRightIcon } from "../icons";
import { useI18n } from "../../lib/i18";

export const PublicFooter = () => {
  const { t } = useI18n();

  return (
    <footer
      id="support"
      className="relative overflow-hidden"
      style={{
        background:
          "linear-gradient(135deg, #0a0f1e 0%, #0f1d35 50%, #0a1628 100%)",
        fontFamily: "'Georgia', 'Times New Roman', serif",
      }}
    >
      {/* Decorative background elements */}
      <div
        style={{
          position: "absolute",
          top: "-80px",
          right: "-80px",
          width: "320px",
          height: "320px",
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(212,168,85,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: "-60px",
          left: "10%",
          width: "240px",
          height: "240px",
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(99,179,237,0.06) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      {/* Top gold divider line */}
      <div
        style={{
          height: "1px",
          background:
            "linear-gradient(90deg, transparent 0%, rgba(212,168,85,0.6) 30%, rgba(212,168,85,0.9) 50%, rgba(212,168,85,0.6) 70%, transparent 100%)",
        }}
      />

      <div className="mx-auto max-w-6xl px-6 py-14">
        {/* Main grid */}
        <div className="grid gap-10 md:grid-cols-4">
          {/* Brand column */}
          <div style={{ gridColumn: "span 1" }}>
            <div className="flex items-center gap-2 mb-3">
              {/* Compass icon */}
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <circle
                  cx="12" 
                  cy="12"
                  r="10"
                  stroke="#D4A855"
                  strokeWidth="1.5"
                />
                <path
                  d="M16.24 7.76L14.12 14.12L7.76 16.24L9.88 9.88L16.24 7.76Z"
                  fill="#D4A855"
                  opacity="0.9"
                />
                <circle cx="12" cy="12" r="1.5" fill="#0a0f1e" />
              </svg>
              <p
                style={{
                  fontSize: "1.25rem",
                  fontWeight: "700",
                  letterSpacing: "0.12em",
                  color: "#D4A855",
                  fontFamily: "'Georgia', serif",
                }}
              >
                TRIPCON
              </p>
            </div>
            <p
              style={{
                fontSize: "0.8rem",
                color: "rgba(180,195,220,0.75)",
                lineHeight: "1.7",
                marginTop: "0.75rem",
                fontFamily: "'Georgia', serif",
                fontStyle: "italic",
              }}
            >
              {t("footerBrandDescription")}
            </p>

            {/* Social icons */}
            <div className="flex gap-3 mt-5">
              {["M", "T", "In"].map((s) => (
                <div
                  key={s}
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    border: "1px solid rgba(212,168,85,0.3)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "rgba(212,168,85,0.7)",
                    fontSize: "0.7rem",
                    fontWeight: "600",
                    cursor: "pointer",
                    transition: "all 0.2s",
                    fontFamily: "sans-serif",
                  }}
                >
                  {s}
                </div>
              ))}
            </div>
          </div>

          {/* Company column */}
          <div>
            <p
              style={{
                fontSize: "0.65rem",
                fontWeight: "700",
                letterSpacing: "0.2em",
                color: "#D4A855",
                textTransform: "uppercase",
                fontFamily: "sans-serif",
                marginBottom: "1rem",
              }}
            >
              {t("footerCompany")}
            </p>
            <ul className="space-y-3">
              {[
                t("footerCompanyAbout"),
                t("footerCompanyPartner"),
                t("footerCompanyPress"),
              ].map(
                (item) => (
                  <li key={item}>
                    <a
                      href="#"
                      style={{
                        fontSize: "0.85rem",
                        color: "rgba(180,200,230,0.8)",
                        textDecoration: "none",
                        fontFamily: "'Georgia', serif",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        transition: "color 0.2s",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.color = "#D4A855")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.color = "rgba(180,200,230,0.8)")
                      }
                    >
                      <span
                        style={{
                          color: "#D4A855",
                          opacity: 0.5,
                          fontSize: "0.6rem",
                        }}
                      >
                        ›
                      </span>
                      {item}
                    </a>
                  </li>
                ),
              )}
            </ul>
          </div>

          {/* Support column */}
          <div>
            <p
              style={{
                fontSize: "0.65rem",
                fontWeight: "700",
                letterSpacing: "0.2em",
                color: "#D4A855",
                textTransform: "uppercase",
                fontFamily: "sans-serif",
                marginBottom: "1rem",
              }}
            >
              {t("footerSupportTitle")}
            </p>
            <ul className="space-y-3">
              {[
                t("footerSupportHelp"),
                t("footerSupportCancel"),
                t("footerSupportSafety"),
              ].map(
                (item) => (
                  <li key={item}>
                    <a
                      href="#"
                      style={{
                        fontSize: "0.85rem",
                        color: "rgba(180,200,230,0.8)",
                        textDecoration: "none",
                        fontFamily: "'Georgia', serif",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        transition: "color 0.2s",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.color = "#D4A855")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.color = "rgba(180,200,230,0.8)")
                      }
                    >
                      <span
                        style={{
                          color: "#D4A855",
                          opacity: 0.5,
                          fontSize: "0.6rem",
                        }}
                      >
                        ›
                      </span>
                      {item}
                    </a>
                  </li>
                ),
              )}
            </ul>
          </div>

          {/* Contact column */}
          <div>
            <p
              style={{
                fontSize: "0.65rem",
                fontWeight: "700",
                letterSpacing: "0.2em",
                color: "#D4A855",
                textTransform: "uppercase",
                fontFamily: "sans-serif",
                marginBottom: "1rem",
              }}
            >
              {t("footerGetInTouch")}
            </p>
            <p
              style={{
                fontSize: "0.82rem",
                color: "rgba(180,200,230,0.75)",
                lineHeight: "1.65",
                fontFamily: "'Georgia', serif",
                fontStyle: "italic",
              }}
            >
              {t("footerContactDescription")}
            </p>
            <button
              style={{
                marginTop: "1.25rem",
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 20px",
                background: "linear-gradient(135deg, #D4A855 0%, #C49030 100%)",
                border: "none",
                borderRadius: "2px",
                color: "#0a0f1e",
                fontSize: "0.75rem",
                fontWeight: "700",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                cursor: "pointer",
                fontFamily: "sans-serif",
                boxShadow: "0 4px 20px rgba(212,168,85,0.25)",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.boxShadow =
                  "0 6px 28px rgba(212,168,85,0.4)";
                (e.currentTarget as HTMLButtonElement).style.transform =
                  "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.boxShadow =
                  "0 4px 20px rgba(212,168,85,0.25)";
                (e.currentTarget as HTMLButtonElement).style.transform =
                  "translateY(0)";
              }}
            >
              {t("footerContactSupport")}
              <ArrowRightIcon size={13} />
            </button>
          </div>
        </div>

        {/* Bottom bar */}
        <div
          style={{
            marginTop: "3rem",
            paddingTop: "1.5rem",
            borderTop: "1px solid rgba(212,168,85,0.12)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.75rem",
          }}
        >
          <p
            style={{
              fontSize: "0.72rem",
              color: "rgba(140,160,190,0.55)",
              letterSpacing: "0.05em",
              fontFamily: "sans-serif",
            }}
          >
            © {new Date().getFullYear()} TripCon. {t("footerRights")}
          </p>
          <div className="flex gap-5">
            {[t("footerPrivacy"), t("footerTerms"), t("footerCookies")].map((item) => (
              <a
                key={item}
                href="#"
                style={{
                  fontSize: "0.72rem",
                  color: "rgba(140,160,190,0.55)",
                  textDecoration: "none",
                  letterSpacing: "0.05em",
                  fontFamily: "sans-serif",
                  transition: "color 0.2s",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "#D4A855")}
                onMouseLeave={(e) =>
                  (e.currentTarget.style.color = "rgba(140,160,190,0.55)")
                }
              >
                {item}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};
