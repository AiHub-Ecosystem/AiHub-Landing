import Link from "next/link";
import { EduaiLogo } from "@/components/brand/eduai-logo";

const NAV = [
  { label: "Sản phẩm", href: "/product" },
  { label: "Tài liệu", href: "/docs" },
  { label: "Bảng giá", href: "#bang-gia" },
  { label: "Demo", href: "/demo" },
];

export function LandingLogo() {
  return (
    <Link href="/" className="al-logo" aria-label="EduAI trang chủ">
      <EduaiLogo tone="dark" />
    </Link>
  );
}

export function LandingNav({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="al-nav-bar">
      <nav aria-label="Chính" className="al-nav">
        <LandingLogo />
        <div className="al-nav-links">
          {NAV.map((item) => (
            <Link key={item.label} href={item.href}>
              {item.label}
            </Link>
          ))}
        </div>
        <div className="al-nav-actions">
          <span className="al-status al-mono al-muted">
            <span className="al-pulse" />
            API hoạt động
          </span>
          {signedIn ? (
            <a href="/app/console" className="al-btn al-btn-primary al-btn-sm">
              Console
            </a>
          ) : (
            <>
              <a href="/app/login" className="al-btn al-btn-line al-btn-sm">
                Đăng nhập
              </a>
              <a
                href="/app/register"
                className="al-btn al-btn-primary al-btn-sm"
              >
                Lấy API key
              </a>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
