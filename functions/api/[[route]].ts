import { previewContext } from '../lib/khuvsgulLocalPreview';
import { Hono } from 'hono';
import { handle } from 'hono/cloudflare-pages';

const app = new Hono().basePath('/api');

// 처리하지 못한 오류도 JSON 으로 돌려준다 — 화면에 「Request failed」 대신 실제 원인이 보이게
app.onError((err, c) => {
    console.error('[API] unhandled error', c.req.method, c.req.path, err);
    return c.json({ error: `서버 오류: ${String(err?.message || err).slice(0, 300)}` }, 500);
});

app.get('/', (c) => {
    return c.json({ message: 'Milkyway Japan API' });
});

// Import route modules
import products from './products';
import reservations from './reservations';
import auth from './auth';
import emailNotifications from './notifications/email';
import notifications from './notifications/index';
import banners from './banners';
import settings from './settings';
import faqs from './faqs';
import faqCategories from './faq-categories';
import tourFaqs from './tour-faqs';
import reviews from './reviews';
import magazines from './magazines';
import accommodations from './accommodations';
import hotels from './hotels';
import touristSpots from './tourist-spots';
import categories from './categories';
import guides from './guides';
import quotes from './quotes';
import upload from './upload';
import images from './images/[...path]';
import quickLinks from './quick-links';
import eventBanners from './event-banners';
import migrateDb from './migrate-db';
import wishlist from './wishlist';
import recentlyViewed from './recently-viewed';
import travelMates from './travel-mates';
import chats from './chats';
import messages from './messages';
import paymentReminder from './cron/payment-reminder';
import dailyDigest from './cron/daily-digest';
import reviewRequest from './cron/review-request';
import paypalWebhook from './webhooks/paypal';
import testPaypal from './test-paypal';
import tourGuides from './tour-guides';
import guideLinks from './guide-links';
import guideView from './guide-view';
import balanceReceipts from './balance-receipts';
import itineraryTemplates from './itinerary-templates';
import documents from './documents';
import promotions from './promotions';
import inquiries from './inquiries';
import tourOps from './tour-ops';
import margins from './margins';
import settlements from './settlements';
import settleRates from './settle-rates';

// Register routes
app.route('/products', products);
app.route('/reservations', reservations);
app.route('/auth', auth);
app.route('/notifications/email', emailNotifications);
app.route('/notifications', notifications);
app.route('/banners', banners);
app.route('/settings', settings);
app.route('/faqs', faqs);
app.route('/faq-categories', faqCategories);
app.route('/tour-faqs', tourFaqs);
app.route('/reviews', reviews);
app.route('/magazines', magazines);
app.route('/accommodations', accommodations);
app.route('/hotels', hotels);
app.route('/tourist-spots', touristSpots);
app.route('/categories', categories);
app.route('/guides', guides);
app.route('/quotes', quotes);
app.route('/upload', upload);
app.route('/images', images);
app.route('/quick-links', quickLinks);
app.route('/event-banners', eventBanners);
app.route('/migrate-db', migrateDb);
app.route('/wishlist', wishlist);
app.route('/recently-viewed', recentlyViewed);
app.route('/travel-mates', travelMates);
app.route('/chats', chats);
app.route('/messages', messages);
app.route('/cron/payment-reminder', paymentReminder);
app.route('/cron/daily-digest', dailyDigest);
app.route('/cron/review-request', reviewRequest);
app.route('/webhooks/paypal', paypalWebhook);
app.route('/test-paypal', testPaypal);
app.route('/tour-guides', tourGuides);
app.route('/guide-links', guideLinks);
app.route('/guide-view', guideView);
app.route('/balance-receipts', balanceReceipts);
app.route('/itinerary-templates', itineraryTemplates);
app.route('/documents', documents);
app.route('/promotions', promotions);
app.route('/inquiries', inquiries);
app.route('/tour-ops', tourOps);
app.route('/margins', margins);
app.route('/settlements/rates', settleRates); // 단가표 — /settlements/:rid 보다 먼저
app.route('/settlements', settlements);

const handler = handle(app); // 미리보기 전용(병합 금지)
export const onRequest = (ctx: Parameters<typeof handler>[0]) => handler(previewContext(ctx));
