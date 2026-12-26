const dotenv = require('dotenv');
const mongoose = require('mongoose');
const axios = require('axios');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const User = require('../models/userModel');
const Seller = require('../models/sellerModel');
const Product = require('../models/productModel');
const Order = require('../models/orderModel');
const SellerSettings = require('../models/sellerSettingsModel');
const SellerWalletTransaction = require('../models/sellerWalletTransactionModel');
const PlatformUpdate = require('../models/platformUpdateModel');

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'DemoPass123!';
const USD_TO_ETB_RATE = 120;

const roundETB = (usd) => {
  const raw = Math.max(Number(usd || 5), 2) * USD_TO_ETB_RATE;
  return Math.max(Math.round(raw / 50) * 50, 150);
};

const SELLERS_SEED = [
  {
    key: 'electronics',
    name: 'Dawit Bekele',
    email: 'bole.tech@gulit.demo',
    phoneNumber: '0911223344',
    nationalIdNumber: 'DEMO-ETH-ID-1001',
    shopName: 'Bole Tech Hub',
    shopDescription: 'Genuine smartphones, laptops, tablets, and everyday tech accessories with local warranty in Addis Ababa.',
    shopCategory: 'Electronics',
    address: { street: 'Bole Road, Edna Mall Area', city: 'Addis Ababa', postalCode: '1000', country: 'Ethiopia' },
    isApproved: true,
    isActive: true,
    dummyCategories: [
      { slug: 'smartphones', limit: 4 },
      { slug: 'laptops', limit: 3 },
      { slug: 'tablets', limit: 2 },
      { slug: 'mobile-accessories', limit: 3 },
    ],
  },
  {
    key: 'clothing',
    name: 'Selamawit Tadesse',
    email: 'piassa.style@gulit.demo',
    phoneNumber: '0912334455',
    nationalIdNumber: 'DEMO-ETH-ID-1002',
    shopName: 'Piassa Style House',
    shopDescription: 'Curated modern apparel, footwear, dresses, and everyday bags shipped nationwide across Ethiopia.',
    shopCategory: 'Clothing',
    address: { street: 'Churchill Avenue, Piassa', city: 'Addis Ababa', postalCode: '1000', country: 'Ethiopia' },
    isApproved: true,
    isActive: true,
    dummyCategories: [
      { slug: 'mens-shirts', limit: 3 },
      { slug: 'mens-shoes', limit: 3 },
      { slug: 'womens-dresses', limit: 3 },
      { slug: 'womens-bags', limit: 2 },
    ],
  },
  {
    key: 'home',
    name: 'Yonas Girma',
    email: 'merkato.home@gulit.demo',
    phoneNumber: '0913445566',
    nationalIdNumber: 'DEMO-ETH-ID-1003',
    shopName: 'Merkato Home Essentials',
    shopDescription: 'Quality kitchenware, furniture, and modern home decor designed for comfortable living.',
    shopCategory: 'Home & Kitchen',
    address: { street: 'Merkato, Anwar Mosque St', city: 'Addis Ababa', postalCode: '1000', country: 'Ethiopia' },
    isApproved: true,
    isActive: true,
    dummyCategories: [
      { slug: 'kitchen-accessories', limit: 4 },
      { slug: 'furniture', limit: 3 },
      { slug: 'home-decoration', limit: 3 },
    ],
  },
  {
    key: 'beauty',
    name: 'Meron Alemu',
    email: 'habesha.glow@gulit.demo',
    phoneNumber: '0914556677',
    nationalIdNumber: 'DEMO-ETH-ID-1004',
    shopName: 'Habesha Glow Studio',
    shopDescription: 'Authentic skincare, beauty essentials, and signature fragrances from trusted global brands.',
    shopCategory: 'Beauty',
    address: { street: 'Kazanchis, Menelik II Ave', city: 'Addis Ababa', postalCode: '1000', country: 'Ethiopia' },
    isApproved: true,
    isActive: true,
    dummyCategories: [
      { slug: 'beauty', limit: 4 },
      { slug: 'skin-care', limit: 3 },
      { slug: 'fragrances', limit: 3 },
    ],
  },
  {
    key: 'books',
    name: 'Biniam Tesfaye',
    email: 'addis.books@gulit.demo',
    phoneNumber: '0915667788',
    nationalIdNumber: 'DEMO-ETH-ID-1005',
    shopName: "Addis Reader's Corner",
    shopDescription: 'Bestselling business, software engineering, and non-fiction books delivered straight to your door.',
    shopCategory: 'Books',
    address: { street: 'Arat Kilo, University Rd', city: 'Addis Ababa', postalCode: '1000', country: 'Ethiopia' },
    isApproved: true,
    isActive: true,
    dummyCategories: [],
  },
  {
    key: 'other',
    name: 'Hana Mekonnen',
    email: 'entoto.market@gulit.demo',
    phoneNumber: '0916778899',
    nationalIdNumber: 'DEMO-ETH-ID-1006',
    shopName: 'Entoto Lifestyle Market',
    shopDescription: 'Watches, sunglasses, sports gear, and curated gift essentials for everyday adventures.',
    shopCategory: 'Other',
    address: { street: 'CMC Michael, Main Road', city: 'Addis Ababa', postalCode: '1000', country: 'Ethiopia' },
    isApproved: true,
    isActive: true,
    dummyCategories: [
      { slug: 'mens-watches', limit: 3 },
      { slug: 'sunglasses', limit: 3 },
      { slug: 'sports-accessories', limit: 3 },
    ],
  },
  {
    key: 'pending',
    name: 'Kaleb Solomon',
    email: 'bahirdar.crafts@gulit.demo',
    phoneNumber: '0917889900',
    nationalIdNumber: 'DEMO-ETH-ID-1007',
    shopName: 'Bahir Dar Artisan Collective',
    shopDescription: 'Handmade woven baskets, textiles, and traditional home accents crafted by local artisans.',
    shopCategory: 'Other',
    address: { street: 'Lake Tana Blvd', city: 'Bahir Dar', postalCode: '6000', country: 'Ethiopia' },
    isApproved: false,
    isActive: true,
    dummyCategories: [],
  },
];

const CURATED_BOOKS = [
  {
    name: 'Atomic Habits — James Clear',
    brand: 'Avery',
    category: 'Books',
    description: 'An easy and proven way to build good habits and break bad ones. Practical framework for compounding small daily improvements.',
    price: 1450,
    originalPrice: 1750,
    countInStock: 24,
    image: 'https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg',
    images: [],
    rating: 4.9,
    numReviews: 2,
  },
  {
    name: 'Clean Code — Robert C. Martin',
    brand: 'Prentice Hall',
    category: 'Books',
    description: 'A handbook of agile software craftsmanship covering naming, functions, refactoring, and writing maintainable production code.',
    price: 2400,
    originalPrice: 2800,
    countInStock: 14,
    image: 'https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg',
    images: [],
    rating: 4.8,
    numReviews: 2,
  },
  {
    name: 'Sapiens: A Brief History of Humankind',
    brand: 'Harper',
    category: 'Books',
    description: 'Yuval Noah Harari explores how Homo sapiens came to dominate the planet, from the Cognitive Revolution to the modern era.',
    price: 1850,
    originalPrice: 2200,
    countInStock: 18,
    image: 'https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg',
    images: [],
    rating: 4.7,
    numReviews: 1,
  },
];

const DEMO_BUYERS = [
  { name: 'Abebe Kebede', email: 'abebe.buyer@gulit.demo' },
  { name: 'Tigist Hailu', email: 'tigist.buyer@gulit.demo' },
];

const REVIEW_COMMENTS = [
  'Great quality and fast delivery across Addis! Exactly as pictured.',
  'Worth every birr. Packaging was neat and the seller was responsive.',
  'Solid product — matches the description and works reliably.',
];

const fetchDummyCategory = async (slug, limit) => {
  const { data } = await axios.get(`https://dummyjson.com/products/category/${encodeURIComponent(slug)}`, {
    timeout: 10000,
  });
  const list = Array.isArray(data?.products) ? data.products : [];
  return list.slice(0, limit);
};

const upsertSeller = async (cfg) => {
  let seller = await Seller.findOne({ email: cfg.email });
  if (!seller) {
    seller = await Seller.create({
      name: cfg.name,
      email: cfg.email,
      password: DEMO_PASSWORD,
      phoneNumber: cfg.phoneNumber,
      nationalIdNumber: cfg.nationalIdNumber,
      shopName: cfg.shopName,
      shopDescription: cfg.shopDescription,
      shopCategory: cfg.shopCategory,
      address: cfg.address,
      kycDocuments: {
        idCardImage: 'demo-id-placeholder.jpg',
        merchantLicenseImage: 'demo-license-placeholder.jpg',
        taxReceiptImage: 'demo-tax-placeholder.jpg',
      },
      isApproved: cfg.isApproved,
      isActive: cfg.isActive,
    });
    console.log(`  [+] Created seller: ${seller.shopName} (${seller.isApproved ? 'Approved' : 'Pending'})`);
  } else {
    console.log(`  [=] Existing seller: ${seller.shopName}`);
  }

  // Ensure basic SellerSettings exists for approved sellers
  if (cfg.isApproved) {
    const existingSettings = await SellerSettings.findOne({ seller: seller._id });
    if (!existingSettings) {
      await SellerSettings.create({
        seller: seller._id,
        basicShopInfo: {
          shopName: seller.shopName,
          shopSlug: seller.shopName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
          shopDescription: seller.shopDescription,
          businessCategory: seller.shopCategory,
          businessType: 'Company',
        },
        businessInfo: {
          country: seller.address.country,
          businessAddress: `${seller.address.street}, ${seller.address.city}`,
          contactEmail: seller.email,
          contactPhone: seller.phoneNumber,
        },
      });
    }
  }

  return seller;
};

const run = async () => {
  if (!process.env.DATABASE_URL) {
    console.error('Missing DATABASE_URL in server/.env or environment.');
    process.exit(1);
  }

  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.DATABASE_URL, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected:', mongoose.connection.host);

  // 1. Seed Demo Buyers
  console.log('\n1. Seeding demo buyers...');
  const buyers = [];
  for (const b of DEMO_BUYERS) {
    let user = await User.findOne({ email: b.email });
    if (!user) {
      user = await User.create({ name: b.name, email: b.email, password: DEMO_PASSWORD, role: 'buyer' });
      console.log(`  [+] Created buyer: ${user.email}`);
    } else {
      console.log(`  [=] Existing buyer: ${user.email}`);
    }
    buyers.push(user);
  }

  // 2. Seed Sellers & Shops
  console.log('\n2. Seeding sellers & shops...');
  const sellerByKey = {};
  for (const cfg of SELLERS_SEED) {
    sellerByKey[cfg.key] = await upsertSeller(cfg);
  }

  // 3. Seed Products with real public CDN URLs
  console.log('\n3. Seeding products (fetching real images from DummyJSON & OpenLibrary)...');
  let createdProductsCount = 0;
  let skippedProductsCount = 0;
  const allSeededProducts = [];

  for (const cfg of SELLERS_SEED) {
    if (!cfg.isApproved) continue;
    const seller = sellerByKey[cfg.key];

    // Special curated books for Addis Reader's Corner
    if (cfg.key === 'books') {
      for (const [idx, book] of CURATED_BOOKS.entries()) {
        const existing = await Product.findOne({ seller: seller._id, name: book.name });
        if (existing) {
          skippedProductsCount += 1;
          allSeededProducts.push(existing);
          continue;
        }
        const reviewer = buyers[idx % buyers.length];
        const product = await Product.create({
          seller: seller._id,
          ...book,
          reviews: [
            {
              name: reviewer.name,
              rating: 5,
              comment: REVIEW_COMMENTS[idx % REVIEW_COMMENTS.length],
              user: reviewer._id,
            },
          ],
          numReviews: 1,
          rating: 5,
        });
        createdProductsCount += 1;
        allSeededProducts.push(product);
      }
      continue;
    }

    for (const catSpec of cfg.dummyCategories) {
      let items = [];
      try {
        items = await fetchDummyCategory(catSpec.slug, catSpec.limit);
      } catch (err) {
        console.warn(`  [!] Could not fetch DummyJSON category "${catSpec.slug}": ${err.message}`);
        continue;
      }

      for (const [idx, item] of items.entries()) {
        const name = String(item.title || '').trim();
        const image = String(item.thumbnail || item.images?.[0] || '').trim();
        if (!name || !image) continue;

        const existing = await Product.findOne({ seller: seller._id, name });
        if (existing) {
          skippedProductsCount += 1;
          allSeededProducts.push(existing);
          continue;
        }

        const price = roundETB(item.price);
        const discountPct = Number(item.discountPercentage || 0);
        const originalPrice =
          discountPct >= 8
            ? Math.round((price / (1 - Math.min(discountPct, 40) / 100)) / 50) * 50
            : 0;

        const gallery = Array.isArray(item.images)
          ? item.images.filter((url) => typeof url === 'string' && url !== image).slice(0, 4)
          : [];

        const reviewer = buyers[idx % buyers.length];
        const rating = Math.min(Math.max(Number(item.rating || 4.5), 3.8), 5);

        const product = await Product.create({
          seller: seller._id,
          name,
          brand: String(item.brand || cfg.shopName).trim(),
          category: cfg.shopCategory,
          description: String(item.description || `${name} available at ${cfg.shopName}.`).trim(),
          price,
          originalPrice: originalPrice > price ? originalPrice : 0,
          countInStock: Math.max(Number(item.stock || 12), 3),
          image,
          images: gallery,
          reviews: [
            {
              name: reviewer.name,
              rating: Math.round(rating),
              comment: REVIEW_COMMENTS[idx % REVIEW_COMMENTS.length],
              user: reviewer._id,
            },
          ],
          numReviews: 1,
          rating: Math.round(rating),
        });
        createdProductsCount += 1;
        allSeededProducts.push(product);
      }
    }
  }
  console.log(`  [+] Created ${createdProductsCount} products (${skippedProductsCount} already existed).`);

  // 4. Seed sample paid orders so Seller & Admin dashboards look alive (only if zero demo orders exist)
  console.log('\n4. Seeding sample orders & wallet ledger...');
  const existingOrderCount = await Order.countDocuments({
    user: { $in: buyers.map((b) => b._id) },
  });

  if (existingOrderCount === 0 && allSeededProducts.length >= 4) {
    const sampleSets = [
      {
        buyer: buyers[0],
        items: [allSeededProducts[0], allSeededProducts[1]],
        isDelivered: true,
        daysAgo: 5,
      },
      {
        buyer: buyers[1],
        items: [allSeededProducts[2], allSeededProducts[3]],
        isDelivered: false,
        daysAgo: 1,
      },
    ];

    for (const sample of sampleSets) {
      const orderItems = sample.items.map((p) => {
        const lineTotal = p.price;
        const platformFee = Math.round(lineTotal * 0.1 * 100) / 100;
        const sellerRevenue = Math.round((lineTotal - platformFee) * 100) / 100;
        return {
          name: p.name,
          qty: 1,
          image: p.image,
          price: p.price,
          product: p._id,
          seller: p.seller,
          platformFee,
          sellerRevenue,
        };
      });

      const itemsPrice = orderItems.reduce((sum, i) => sum + i.price * i.qty, 0);
      const shippingPrice = itemsPrice > 1000 ? 0 : 50;
      const taxPrice = Math.round(itemsPrice * 0.15 * 100) / 100;
      const totalPrice = Math.round((itemsPrice + shippingPrice + taxPrice) * 100) / 100;
      const paidAt = new Date(Date.now() - sample.daysAgo * 24 * 60 * 60 * 1000);

      const order = await Order.create({
        user: sample.buyer._id,
        orderItems,
        shippingAddress: {
          address: 'Bole Subcity, Kebele 04',
          city: 'Addis Ababa',
          postalCode: '1000',
          country: 'Ethiopia',
          phoneNumber: '0911000001',
        },
        paymentMethod: 'Chapa',
        paymentResult: {
          id: `DEMO_TX_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          status: 'COMPLETED',
          update_time: paidAt.toISOString(),
          email_address: sample.buyer.email,
        },
        itemsPrice,
        shippingPrice,
        taxPrice,
        totalPrice,
        isPaid: true,
        paidAt,
        isDelivered: sample.isDelivered,
        deliveredAt: sample.isDelivered ? new Date(paidAt.getTime() + 2 * 24 * 60 * 60 * 1000) : undefined,
      });

      // Credit seller wallets idempotently
      const revMap = new Map();
      for (const item of order.orderItems) {
        const sid = item.seller.toString();
        revMap.set(sid, (revMap.get(sid) || 0) + item.sellerRevenue);
      }
      for (const [sid, amount] of revMap.entries()) {
        try {
          await SellerWalletTransaction.create({
            seller: sid,
            order: order._id,
            amount,
            type: 'CREDIT',
            note: `Demo order settled: ${order._id}`,
          });
          await Seller.findByIdAndUpdate(sid, { $inc: { walletBalance: amount } });
        } catch (err) {
          if (err?.code !== 11000) throw err;
        }
      }
      console.log(`  [+] Created sample order ${order._id} (${sample.isDelivered ? 'Delivered' : 'Paid/Pending'})`);
    }
  } else {
    console.log(`  [=] Skipping sample orders (${existingOrderCount} already exist).`);
  }

  // 5. Seed a welcome platform update banner if none exist
  console.log('\n5. Seeding welcome platform banner...');
  const adminOrBuyer = (await User.findOne({ role: 'admin' })) || buyers[0];
  const existingBanner = await PlatformUpdate.findOne({ title: 'Welcome to Gulit Modern Market' });
  if (!existingBanner && adminOrBuyer) {
    await PlatformUpdate.create({
      title: 'Welcome to Gulit Modern Market',
      message: 'Free shipping on orders over **1,000 ETB**. Browse electronics, fashion, home essentials, books, and beauty!',
      audience: 'buyer',
      priority: 'high',
      isActive: true,
      createdBy: adminOrBuyer._id,
    });
    console.log('  [+] Created buyer welcome banner.');
  } else {
    console.log('  [=] Welcome banner already exists.');
  }

  console.log('\n✅ Seed complete!');
  console.log('Demo Seller logins (password:', DEMO_PASSWORD, '):');
  for (const cfg of SELLERS_SEED) {
    console.log(`  - ${cfg.email} [${cfg.shopName} - ${cfg.isApproved ? 'Approved' : 'Pending'}]`);
  }
  console.log('Demo Buyer logins (password:', DEMO_PASSWORD, '):');
  for (const b of DEMO_BUYERS) {
    console.log(`  - ${b.email}`);
  }

  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
