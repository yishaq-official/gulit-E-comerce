import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaArrowRight,
  FaChevronLeft,
  FaChevronRight,
  FaFire,
  FaLaptop,
  FaTshirt,
  FaCouch,
  FaBook,
  FaSpa,
  FaThLarge,
  FaTruck,
  FaShieldAlt,
  FaCheckCircle,
  FaStore,
  FaCreditCard,
} from 'react-icons/fa';
import { getImageUrl } from '../utils/mediaUrl';
import { PRODUCT_CATEGORIES } from '../constants/categories';

const CATEGORY_META = {
  Electronics: { icon: FaLaptop, accent: 'from-blue-500/15 to-cyan-500/15 text-blue-600 dark:text-cyan-300 border-blue-200/70 dark:border-cyan-500/25' },
  Clothing: { icon: FaTshirt, accent: 'from-rose-500/15 to-pink-500/15 text-rose-600 dark:text-rose-300 border-rose-200/70 dark:border-rose-500/25' },
  'Home & Kitchen': { icon: FaCouch, accent: 'from-amber-500/15 to-orange-500/15 text-amber-600 dark:text-amber-300 border-amber-200/70 dark:border-amber-500/25' },
  Books: { icon: FaBook, accent: 'from-indigo-500/15 to-violet-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-500/25' },
  Beauty: { icon: FaSpa, accent: 'from-fuchsia-500/15 to-purple-500/15 text-fuchsia-600 dark:text-fuchsia-300 border-fuchsia-200/70 dark:border-fuchsia-500/25' },
  Other: { icon: FaThLarge, accent: 'from-emerald-500/15 to-teal-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-500/25' },
};

const SLIDE_INTERVAL_MS = 5500;

const getDiscountPct = (product) => {
  if (!product?.originalPrice || product.originalPrice <= product.price) return 0;
  return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
};

const formatETB = (value) =>
  Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });

const HeroShowcase = ({ products = [] }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const { dealProduct, electronicsProduct, lifestyleProduct } = useMemo(() => {
    const withImages = products.filter((p) => p?.image && p.countInStock > 0);
    const discounted = [...withImages]
      .filter((p) => getDiscountPct(p) > 0)
      .sort((a, b) => getDiscountPct(b) - getDiscountPct(a));

    const electronics = withImages.find((p) => String(p.category).toLowerCase() === 'electronics');
    const lifestyle = withImages.find((p) =>
      ['clothing', 'beauty', 'home & kitchen'].includes(String(p.category).toLowerCase()) &&
      p._id !== discounted[0]?._id
    );

    return {
      dealProduct: discounted[0] || withImages[0] || null,
      electronicsProduct: electronics || withImages[1] || withImages[0] || null,
      lifestyleProduct: lifestyle || withImages[2] || withImages[0] || null,
    };
  }, [products]);

  const slides = useMemo(
    () => [
      {
        id: 'flash-deals',
        badge: 'Limited Time Offers',
        badgeIcon: FaFire,
        title: 'Big Savings on Everyday Favorites.',
        subtitle: 'Shop trending picks with up to 40% off and free delivery on orders over 1,000 ETB.',
        ctaLabel: 'Shop Flash Deals',
        ctaTo: dealProduct ? `/product/${dealProduct._id}` : '#latest-arrivals',
        ctaIsAnchor: !dealProduct,
        secondaryLabel: 'Browse All',
        secondaryTo: '#latest-arrivals',
        gradient: 'from-[#1a0b2e] via-[#6d1033] to-[#b91c1c]',
        glow: 'bg-rose-400/30',
        product: dealProduct,
        tag: dealProduct && getDiscountPct(dealProduct) > 0 ? `-${getDiscountPct(dealProduct)}% OFF` : 'HOT PICK',
      },
      {
        id: 'electronics',
        badge: 'Tech & Gadgets',
        badgeIcon: FaLaptop,
        title: 'Upgrade Your Everyday Tech.',
        subtitle: 'Genuine smartphones, laptops, tablets, and accessories from verified local electronics shops.',
        ctaLabel: 'Explore Electronics',
        ctaTo: '/category/electronics',
        secondaryLabel: 'View Storefront',
        secondaryTo: '#latest-arrivals',
        gradient: 'from-[#090d1f] via-[#172554] to-[#0e7490]',
        glow: 'bg-cyan-400/30',
        product: electronicsProduct,
        tag: 'NEW DROP',
      },
      {
        id: 'lifestyle',
        badge: 'Style & Home',
        badgeIcon: FaTshirt,
        title: 'Fresh Looks, Cozy Spaces.',
        subtitle: 'Discover curated fashion, skincare, books, and kitchen essentials delivered straight to your door.',
        ctaLabel: 'Explore Clothing',
        ctaTo: '/category/clothing',
        secondaryLabel: 'Home & Kitchen',
        secondaryTo: '/category/home%20%26%20kitchen',
        gradient: 'from-[#052e16] via-[#065f46] to-[#0f766e]',
        glow: 'bg-emerald-300/30',
        product: lifestyleProduct,
        tag: 'CURATED',
      },
    ],
    [dealProduct, electronicsProduct, lifestyleProduct]
  );

  useEffect(() => {
    if (isPaused) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isPaused, slides.length]);

  const activeSlide = slides[activeIndex];
  const BadgeIcon = activeSlide.badgeIcon;
  const dealDiscount = getDiscountPct(dealProduct);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  return (
    <section className="container mx-auto px-4 pt-5 space-y-5">
      {/* Main 12-Col Bento Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Auto-rotating Editorial Carousel (8 cols) */}
        <div
          className={`lg:col-span-8 relative overflow-hidden rounded-3xl bg-gradient-to-br ${activeSlide.gradient} text-white min-h-[340px] md:min-h-[400px] shadow-xl flex flex-col justify-between transition-colors duration-500`}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {/* Ambient radial glows & subtle grid */}
          <div className={`absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl ${activeSlide.glow} pointer-events-none`} />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full blur-3xl bg-white/10 pointer-events-none" />
          <div
            className="absolute inset-0 opacity-[0.07] pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />

          {/* Active Slide Content */}
          <div
            key={activeSlide.id}
            className="hero-slide-enter relative z-10 flex-1 grid grid-cols-1 md:grid-cols-12 items-center gap-6 p-7 md:p-11"
          >
            <div className="md:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-3.5 py-1 text-[11px] font-black uppercase tracking-[0.2em]">
                <BadgeIcon size={12} /> {activeSlide.badge}
              </span>

              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-[1.08]">
                {activeSlide.title}
              </h1>

              <p className="text-white/85 text-sm md:text-base leading-relaxed max-w-lg">
                {activeSlide.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {activeSlide.ctaIsAnchor ? (
                  <a
                    href={activeSlide.ctaTo}
                    className="inline-flex items-center gap-2 rounded-xl bg-white text-slate-900 px-6 py-3 font-black text-sm shadow-lg hover:bg-gray-100 active:scale-95 transition-all"
                  >
                    {activeSlide.ctaLabel} <FaArrowRight size={12} />
                  </a>
                ) : (
                  <Link
                    to={activeSlide.ctaTo}
                    className="inline-flex items-center gap-2 rounded-xl bg-white text-slate-900 px-6 py-3 font-black text-sm shadow-lg hover:bg-gray-100 active:scale-95 transition-all"
                  >
                    {activeSlide.ctaLabel} <FaArrowRight size={12} />
                  </Link>
                )}

                {activeSlide.secondaryTo.startsWith('#') ? (
                  <a
                    href={activeSlide.secondaryTo}
                    className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 backdrop-blur-sm text-white px-5 py-3 font-bold text-sm transition-all"
                  >
                    {activeSlide.secondaryLabel}
                  </a>
                ) : (
                  <Link
                    to={activeSlide.secondaryTo}
                    className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 backdrop-blur-sm text-white px-5 py-3 font-bold text-sm transition-all"
                  >
                    {activeSlide.secondaryLabel}
                  </Link>
                )}
              </div>
            </div>

            {/* Right: Floating Live Product Visual */}
            <div className="hidden md:flex md:col-span-5 items-center justify-center">
              {activeSlide.product ? (
                <Link
                  to={`/product/${activeSlide.product._id}`}
                  className="hero-float group relative w-60 h-60 rounded-3xl bg-white/95 backdrop-blur-md p-4 shadow-2xl border border-white/60 flex flex-col items-center justify-center hover:scale-105 transition-transform"
                >
                  <span className="absolute -top-3 -right-3 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black px-3 py-1 shadow-md">
                    {activeSlide.tag}
                  </span>
                  <img
                    src={getImageUrl(activeSlide.product.image)}
                    alt={activeSlide.product.name}
                    className="w-40 h-40 object-contain drop-shadow-md group-hover:scale-105 transition-transform"
                  />
                  <div className="mt-2 w-full text-center">
                    <p className="text-[11px] font-bold text-slate-700 truncate">
                      {activeSlide.product.name}
                    </p>
                    <p className="text-sm font-black text-slate-950">
                      ETB {formatETB(activeSlide.product.price)}
                    </p>
                  </div>
                </Link>
              ) : (
                <div className="hero-float w-52 h-52 rounded-3xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center">
                  <BadgeIcon className="text-7xl text-white/80" />
                </div>
              )}
            </div>
          </div>

          {/* Bottom Controls: Progress Dots & Arrows */}
          <div className="relative z-10 flex items-center justify-between px-7 pb-5">
            <div className="flex items-center gap-2">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Show slide ${idx + 1}: ${s.badge}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`relative h-1.5 rounded-full overflow-hidden transition-all ${
                    idx === activeIndex ? 'w-12 bg-white/30' : 'w-5 bg-white/25 hover:bg-white/45'
                  }`}
                >
                  {idx === activeIndex && !isPaused && (
                    <span key={`${s.id}-${activeIndex}`} className="hero-progress absolute inset-y-0 left-0 bg-white rounded-full" />
                  )}
                  {idx === activeIndex && isPaused && (
                    <span className="absolute inset-0 bg-white rounded-full" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous slide"
                onClick={goPrev}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/30 backdrop-blur-sm flex items-center justify-center transition-colors"
              >
                <FaChevronLeft size={11} />
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={goNext}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/30 backdrop-blur-sm flex items-center justify-center transition-colors"
              >
                <FaChevronRight size={11} />
              </button>
            </div>
          </div>
        </div>

        {/* Right: 2 Stacked Promo Spotlight Cards (4 cols) */}
        <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          {/* Top: Deal of the Day */}
          {dealProduct ? (
            <Link
              to={`/product/${dealProduct._id}`}
              className="group relative overflow-hidden rounded-3xl bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 p-5 shadow-md hover:shadow-xl transition-all flex items-center gap-4 min-h-[188px]"
            >
              <div className="flex-1 min-w-0 space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-300 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
                  <FaFire size={10} /> Deal of the Day
                </span>
                <h3 className="text-base font-black text-gray-900 dark:text-white line-clamp-2 leading-snug group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                  {dealProduct.name}
                </h3>
                <div>
                  <p className="text-xl font-black text-red-600 dark:text-red-400">
                    ETB {formatETB(dealProduct.price)}
                  </p>
                  {dealDiscount > 0 && (
                    <p className="text-xs text-gray-400">
                      <span className="line-through mr-1.5">ETB {formatETB(dealProduct.originalPrice)}</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">-{dealDiscount}%</span>
                    </p>
                  )}
                </div>
              </div>
              <div className="w-28 h-28 flex-shrink-0 rounded-2xl bg-gray-50 dark:bg-slate-900 p-2 flex items-center justify-center overflow-hidden">
                <img
                  src={getImageUrl(dealProduct.image)}
                  alt={dealProduct.name}
                  className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-300"
                />
              </div>
            </Link>
          ) : (
            <div className="rounded-3xl bg-gradient-to-br from-rose-500 to-orange-500 text-white p-6 shadow-md min-h-[188px] flex flex-col justify-between">
              <span className="text-xs font-black uppercase tracking-widest opacity-85">Flash Deals</span>
              <div>
                <h3 className="text-2xl font-black">Up to 40% Off</h3>
                <p className="text-sm opacity-90 mt-1">Daily picks across top Ethiopian shops.</p>
              </div>
            </div>
          )}

          {/* Bottom: Sell on Gulit Card */}
          <Link
            to="/sell"
            className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white p-6 shadow-md hover:shadow-xl transition-all min-h-[188px] flex flex-col justify-between"
          >
            <div className="absolute -right-8 -bottom-8 w-36 h-36 rounded-full bg-emerald-500/20 blur-2xl group-hover:bg-emerald-400/30 transition-colors pointer-events-none" />
            <div className="relative z-10 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 px-3 py-1 text-[10px] font-black uppercase tracking-wider">
                <FaStore size={10} /> Seller Center
              </span>
              <FaArrowRight className="text-emerald-300 group-hover:translate-x-1 transition-transform" />
            </div>
            <div className="relative z-10 space-y-1">
              <h3 className="text-xl font-black tracking-tight">Open Your Shop on Gulit</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Reach buyers nationwide with built-in orders, analytics, and wallet tracking.
              </p>
            </div>
          </Link>
        </div>
      </div>

      {/* Category Quick-Explore Strip (works on both mobile & desktop) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {PRODUCT_CATEGORIES.map((cat) => {
          const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
          const Icon = meta.icon;
          return (
            <Link
              key={cat}
              to={`/category/${encodeURIComponent(cat.toLowerCase())}`}
              className={`group flex items-center gap-3 rounded-2xl bg-gradient-to-r ${meta.accent} border px-4 py-3 hover:-translate-y-0.5 hover:shadow-md transition-all`}
            >
              <span className="w-9 h-9 rounded-xl bg-white/80 dark:bg-slate-900/70 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                <Icon size={15} />
              </span>
              <span className="text-xs font-black text-gray-800 dark:text-gray-100 leading-tight">
                {cat}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Trust / Value Props Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl bg-white dark:bg-slate-800/80 border border-gray-100 dark:border-slate-700 p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <FaTruck className="text-emerald-500 text-lg flex-shrink-0" />
          <div>
            <p className="text-xs font-black text-gray-900 dark:text-white">Free Shipping</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">On orders over 1,000 ETB</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <FaCheckCircle className="text-blue-500 text-lg flex-shrink-0" />
          <div>
            <p className="text-xs font-black text-gray-900 dark:text-white">Verified Sellers</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">KYC-reviewed local shops</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <FaCreditCard className="text-purple-500 text-lg flex-shrink-0" />
          <div>
            <p className="text-xs font-black text-gray-900 dark:text-white">Flexible Checkout</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">Chapa &amp; Cash on Delivery</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <FaShieldAlt className="text-amber-500 text-lg flex-shrink-0" />
          <div>
            <p className="text-xs font-black text-gray-900 dark:text-white">Buyer Protection</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">Track every order status</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroShowcase;
