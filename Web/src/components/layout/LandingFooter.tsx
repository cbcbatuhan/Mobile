import Link from "next/link";
import { BrandName } from "@/components/ui/BrandName";
import { LogoIcon } from "@/components/ui/LogoIcon";

export function LandingFooter() {
  return (
    <footer className="border-t border-primary/10 bg-white py-12">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="flex items-center gap-2 text-lg font-semibold text-primary">
            <LogoIcon />
            <BrandName />
          </p>
          <p className="mt-2 max-w-sm font-sans text-sm text-slate-600">
            Evcil hayvan sahipleri, veterinerler ve bakıcılar için düzenli ve
            güvenilir iletişim.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 font-meta text-sm text-slate-600">
          <Link href="/giris" className="hover:text-primary">
            Giriş
          </Link>
          <Link href="/kayit" className="hover:text-primary">
            Kayıt
          </Link>
          <a href="#hakkimizda" className="hover:text-primary">
            Hakkımızda
          </a>
          <a href="#guven" className="hover:text-primary">
            Güven
          </a>
        </div>
      </div>
      <p className="mt-10 text-center font-meta text-xs text-slate-500">
        © {new Date().getFullYear()} AnimaBuddy. Tüm hakları saklıdır.
      </p>
    </footer>
  );
}
