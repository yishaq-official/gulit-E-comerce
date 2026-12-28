import React, { useMemo } from 'react';
import { useGetProductsQuery } from '../store/slices/productsApiSlice';
import ProductCard from '../components/ProductCard';
import HeroShowcase from '../components/HeroShowcase';
import Loader from '../components/Loader';
import { useParams, Link } from 'react-router-dom';
import { FaFire } from 'react-icons/fa';

const HomeScreen = () => {
  const { keyword } = useParams();
  const { data: products, isLoading, error } = useGetProductsQuery({ keyword });

  const flashDeals = useMemo(() => {
    if (!Array.isArray(products)) return [];
    return products
      .filter((p) => p.originalPrice && p.originalPrice > p.price)
      .sort(
        (a, b) =>
          (b.originalPrice - b.price) / b.originalPrice -
          (a.originalPrice - a.price) / a.originalPrice
      )
      .slice(0, 4);
  }, [products]);

  return (
    <div className="space-y-12 pb-20">
      {/* Modern Bento Carousel Hero */}
      {!keyword && <HeroShowcase products={products || []} />}

      {/* Flash Deals Row (only when not searching and discounted items exist) */}
      {!keyword && !isLoading && !error && flashDeals.length > 0 && (
        <section className="container mx-auto px-4">
          <div className="flex items-end justify-between mb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 text-red-500 font-black text-xs uppercase tracking-[0.25em]">
                <FaFire /> Flash Deals
              </span>
              <h2 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white mt-1">
                Biggest Discounts Right Now
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {flashDeals.map((product) => (
              <ProductCard key={`deal-${product._id}`} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* 📦 DYNAMIC PRODUCT GRID */}
      <div id="latest-arrivals" className="container mx-auto px-4">
        <div className="flex items-end justify-between mb-8">
          <div>
            <span className="text-green-500 font-black text-xs uppercase tracking-[0.3em]">Fresh Market</span>
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white mt-1">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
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