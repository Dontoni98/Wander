import Link from "next/link";
import { Tag, Shield, MapPin, Bell } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <nav className="border-b border-slate-100 px-6 py-4 flex items-center justify-between max-w-6xl mx-auto">
        <div className="flex items-center gap-2 font-semibold text-slate-900 text-lg">
          <Tag className="text-teal-600" size={22} />
          WanderTag
        </div>
        <div className="flex items-center gap-3">
          <Link href="/auth/login" className="text-sm text-slate-600 hover:text-slate-900 transition-colors">
            Sign in
          </Link>
          <Link
            href="/auth/signup"
            className="text-sm bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            Get started
          </Link>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-6 py-24 text-center">
        <div className="inline-flex items-center gap-2 bg-teal-50 text-teal-700 text-sm font-medium px-4 py-1.5 rounded-full mb-6">
          <span className="w-2 h-2 bg-teal-500 rounded-full"></span>
          NFC-powered pet identification
        </div>
        <h1 className="text-5xl font-bold text-slate-900 mb-6 leading-tight">
          If they wander,<br />they always come home.
        </h1>
        <p className="text-xl text-slate-500 max-w-xl mx-auto mb-10">
          Tap a WanderTag to instantly see your pet&apos;s profile and contact you — no app needed for the finder.
        </p>
        <div className="flex gap-4 justify-center flex-wrap">
          <Link
            href="/auth/signup"
            className="bg-teal-600 hover:bg-teal-700 text-white px-8 py-3.5 rounded-xl font-medium transition-colors text-base"
          >
            Claim your tag
          </Link>
          <Link
            href="/auth/login"
            className="border border-slate-200 hover:border-slate-300 text-slate-700 px-8 py-3.5 rounded-xl font-medium transition-colors text-base"
          >
            Sign in
          </Link>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-24 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { icon: Tag, title: "Tap to identify", desc: "Any smartphone can scan the NFC tag — no app needed." },
          { icon: Shield, title: "Privacy first", desc: "Your address and personal details are never shown publicly." },
          { icon: MapPin, title: "Scan history", desc: "See where and when your pet's tag was last scanned." },
          { icon: Bell, title: "Instant alerts", desc: "Get notified the moment someone finds your pet." },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="bg-slate-50 rounded-2xl p-6">
            <div className="w-10 h-10 bg-teal-100 rounded-xl flex items-center justify-center mb-4">
              <Icon size={20} className="text-teal-600" />
            </div>
            <h3 className="font-semibold text-slate-900 mb-1">{title}</h3>
            <p className="text-sm text-slate-500 leading-relaxed">{desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
