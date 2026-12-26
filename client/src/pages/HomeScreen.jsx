import React from 'react';
import { useGetProductsQuery } from '../store/slices/productsApiSlice';
import ProductCard from '../components/ProductCard';
import Loader from '../components/Loader';
import { useParams, Link } from 'react-router-dom';
import { FaArrowRight, FaStore } from 'react-icons/fa';

const HomeScreen = () => {
  const { keyword } = useParams();
  const { data: products, isLoading, error } = useGetProductsQuery({ keyword });

  return (
    <div className="space-y-12 pb-20">
      {/* Showcase Hero Section */}
      {!keyword && (
        <section className="container mx-auto px-4 pt-6">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-900 via-green-800 to-slate-900 text-white p-8 md:p-14 shadow-xl">
            <div className="absolute inset-0 bg-tibeb-pattern opacity-10 pointer-events-none" />
            <div className="relative z-10 max-w-2xl space-y-5">
              <span className="inline-block rounded-full bg-white/15 backdrop-blur-sm border border-white/20 px-4 py-1 text-xs font-black uppercase tracking-[0.25em] text-emerald-200">
                Ethiopia&apos;s Modern Marketplace
              </span>
              <h1 className="text-4xl md:text-5xl font-black tracking-tight leading-tight">
                Shop Local Quality, Delivered Fast.
              </h1>
              <p className="text-emerald-100/90 text-base md:text-lg leading-relaxed">
                Discover electronics, fashion, home essentials, books, and more from verified sellers across Gulit.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href="#latest-arrivals"
                  className="inline-flex items-center gap-2 rounded-xl bg-white text-emerald-900 px-6 py-3.5 font-black shadow-lg hover:bg-emerald-50 transition-colors"
                >
                  Explore Products <FaArrowRight size={14} />
                </a>
                <Link
                  to="/sell"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/20 border border-white/30 text-white px-6 py-3.5 font-bold hover:bg-emerald-500/30 transition-colors"
                >
                  <FaStore size={14} /> Sell on Gulit
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 📦 DYNAMIC PRODUCT GRID */}
      <div id="latest-arrivals" className="container mx-auto px-4">
        <div className="flex items-end justify-between mb-8">
          <div>
            <span className="text-green-500 font-black text-sm uppercase tracking-[0.3em]">Fresh Market</span>
            <h2 className="text-3xl md:text-4xl font-black text-gray-900 dark:text-white">
              {keyword ? `Results for "${keyword}"` : 'Latest Arrivals'}
            </h2>
          </div>
          {keyword && (
            <Link to="/" className="text-gray-500 dark:text-gray-300 font-bold hover:text-green-500 transition-colors">
              View All
            </Link>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20"><Loader /></div>
        ) : error ? (
          <div className="bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-300 p-6 rounded-2xl border border-red-100 dark:border-red-500/30 font-bold">
            {error?.data?.message || error.error}
          </div>
        ) : !products || products.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 text-gray-500 dark:text-gray-300 p-12 rounded-2xl border border-gray-100 dark:border-slate-700 text-center font-medium">
            No products found{keyword ? ` matching "${keyword}"` : ''}.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default HomeScreen;