import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect, Suspense, lazy } from 'react'
import { Layout } from './components/layout/Layout'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import { TourListPage } from './lib/tourListPage'
const ProductDetail = lazy(() => import('./pages/ProductDetail').then(module => ({ default: module.ProductDetail })))
const DocumentItinerary = lazy(() => import('./pages/DocumentItinerary').then(module => ({ default: module.DocumentItinerary })))
const GuideTour = lazy(() => import('./pages/GuideTour').then(module => ({ default: module.GuideTour })))
const DocumentContract = lazy(() => import('./pages/DocumentContract').then(module => ({ default: module.DocumentContract })))
const CategoryPage = lazy(() => import('./pages/CategoryPage').then(module => ({ default: module.CategoryPage })))
const ThemePage = lazy(() => import('./pages/ThemePage').then(module => ({ default: module.ThemePage })))
const About = lazy(() => import('./pages/About').then(module => ({ default: module.About })))
import { AdminGuard } from './components/auth/AdminGuard'
import { AuthGuard } from './components/auth/AuthGuard'
import { SEO } from './components/seo/SEO'

import { NotificationProvider } from './contexts/NotificationContext'
import { FloatingConsultation } from './components/common/FloatingConsultation'

// Lazy Load Pages - Handling Named Exports
const Reservation = lazy(() => import('./pages/Reservation').then(module => ({ default: module.Reservation })))
const Payment = lazy(() => import('./pages/Payment').then(module => ({ default: module.Payment })))
const ReservationComplete = lazy(() => import('./pages/ReservationComplete').then(module => ({ default: module.ReservationComplete })))
const UserReviews = lazy(() => import('./pages/UserReviews').then(module => ({ default: module.UserReviews })))
const ReviewWrite = lazy(() => import('./pages/ReviewWrite').then(module => ({ default: module.ReviewWrite })))
const ReviewDetail = lazy(() => import('./pages/ReviewDetail').then(module => ({ default: module.ReviewDetail })))
const CustomEstimate = lazy(() => import('./pages/CustomEstimate').then(module => ({ default: module.CustomEstimate })))
const EstimateDetail = lazy(() => import('./pages/EstimateDetail').then(module => ({ default: module.EstimateDetail })))
const CustomEstimateRequest = lazy(() => import('./pages/CustomEstimateRequest').then(module => ({ default: module.CustomEstimateRequest })))
const EstimateComplete = lazy(() => import('./pages/EstimateComplete').then(module => ({ default: module.EstimateComplete })))

const TravelMates = lazy(() => import('./pages/TravelMates').then(module => ({ default: module.TravelMates })))
const TravelMateDetail = lazy(() => import('./pages/TravelMateDetail').then(module => ({ default: module.TravelMateDetail })))
const TravelMateWrite = lazy(() => import('./pages/TravelMateWrite').then(module => ({ default: module.TravelMateWrite })))
const ChatList = lazy(() => import('./pages/ChatList').then(module => ({ default: module.ChatList })))
const ChatRoom = lazy(() => import('./pages/ChatRoom').then(module => ({ default: module.ChatRoom })))
const ChatNew = lazy(() => import('./pages/ChatNew').then(module => ({ default: module.ChatNew })))
const TravelGuide = lazy(() => import('./pages/TravelGuide').then(module => ({ default: module.TravelGuide })))
const TravelGuideList = lazy(() => import('./pages/TravelGuide').then(module => ({ default: module.TravelGuideList })))
const TravelMagazine = lazy(() => import('./pages/TravelGuide').then(module => ({ default: module.TravelMagazine })))
const TravelGuideDetail = lazy(() => import('./pages/TravelGuideDetail').then(module => ({ default: module.TravelGuideDetail })))
const FAQPage = lazy(() => import('./pages/FAQ').then(module => ({ default: module.FAQPage })))
const TermsOfService = lazy(() => import('./pages/TermsOfService').then(module => ({ default: module.TermsOfService })))
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy').then(module => ({ default: module.PrivacyPolicy })))
const GuideApply = lazy(() => import('./pages/GuideApply').then(module => ({ default: module.GuideApply })))
const GuideRegister = lazy(() => import('./pages/GuideRegister').then(module => ({ default: module.GuideRegister })))
const BookingFlow = lazy(() => import('./pages/BookingFlow').then(module => ({ default: module.BookingFlow })))
const Promotions = lazy(() => import('./pages/Promotions').then(module => ({ default: module.Promotions })))
const PromotionDetail = lazy(() => import('./pages/PromotionDetail').then(module => ({ default: module.PromotionDetail })))
const Contact = lazy(() => import('./pages/Contact').then(module => ({ default: module.Contact })))

// MyPage components
const MyPage = lazy(() => import('./pages/MyPage').then(module => ({ default: module.MyPage })))
const MyTravelMates = lazy(() => import('./pages/MyTravelMates').then(module => ({ default: module.MyTravelMates })))
const MyEstimates = lazy(() => import('./pages/MyEstimates').then(module => ({ default: module.MyEstimates })))

const MyReservations = lazy(() => import('./pages/MyReservations').then(module => ({ default: module.MyReservations })))
const MyReservationDetail = lazy(() => import('./pages/MyReservationDetail').then(module => ({ default: module.MyReservationDetail })))
const MyNotifications = lazy(() => import('./pages/MyNotifications').then(module => ({ default: module.MyNotifications })))
const MyReviews = lazy(() => import('./pages/MyReviews').then(module => ({ default: module.MyReviews })))
const RecentlyViewed = lazy(() => import('./pages/RecentlyViewed').then(module => ({ default: module.RecentlyViewed })))
const Wishlist = lazy(() => import('./pages/Wishlist').then(module => ({ default: module.Wishlist })))

// Admin Pages
const AdminLogin = lazy(() => import('./pages/AdminLogin').then(module => ({ default: module.AdminLogin })))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard').then(module => ({ default: module.AdminDashboard })))
const AdminQuoteManage = lazy(() => import('./pages/AdminQuoteManage').then(module => ({ default: module.AdminQuoteManage })))
const AdminReservationManage = lazy(() => import('./pages/AdminReservationManage').then(module => ({ default: module.AdminReservationManage })))
const AdminCalendar = lazy(() => import('./pages/AdminCalendar').then(module => ({ default: module.AdminCalendar })))
const AdminBannerManage = lazy(() => import('./pages/AdminBannerManage').then(module => ({ default: module.AdminBannerManage })))
const AdminProductManage = lazy(() => import('./pages/AdminProductManage').then(module => ({ default: module.AdminProductManage })))
const AdminCategoryManage = lazy(() => import('./pages/AdminCategoryManage').then(module => ({ default: module.AdminCategoryManage })))
const AdminGuideManage = lazy(() => import('./pages/AdminGuideManage').then(module => ({ default: module.AdminGuideManage })))
const AdminMagazineManage = lazy(() => import('./pages/AdminMagazineManage').then(module => ({ default: module.AdminMagazineManage })))
const AdminAccommodationManage = lazy(() => import('./pages/AdminAccommodationManage').then(module => ({ default: module.AdminAccommodationManage })))
const AdminHotelManage = lazy(() => import('./pages/AdminHotelManage').then(module => ({ default: module.AdminHotelManage })))
const AdminLedger = lazy(() => import('./pages/AdminLedger'))
const AdminGuideSend = lazy(() => import('./pages/AdminGuideSend'))
const AdminSettlements = lazy(() => import('./pages/AdminSettlements'))
const AdminSettleRates = lazy(() => import('./pages/AdminSettleRates'))
const AdminSettlementDetail = lazy(() => import('./pages/AdminSettlementDetail'))
const AdminAccommodationOps = lazy(() => import('./pages/AdminAccommodationOps').then(module => ({ default: module.AdminAccommodationOps })))
const AdminTouristSpotManage = lazy(() => import('./pages/AdminTouristSpotManage').then(module => ({ default: module.AdminTouristSpotManage })))
const AdminDesignSpotManage = lazy(() => import('./pages/AdminDesignSpotManage').then(module => ({ default: module.AdminDesignSpotManage })))
// 개발 서버 전용 — 견적서·확정일정표 새 디자인 미리보기 (운영 빌드에서는 제거됨)
const DevTripDocPreview = import.meta.env.DEV ? lazy(() => import('./pages/DevTripDocPreview').then(module => ({ default: module.DevTripDocPreview }))) : null
// 디자인 시스템 컴포넌트 확인 화면 — 미리보기 주소에서도 볼 수 있게 운영 빌드에도 둠(링크 없음 · noindex)
const NotFound = lazy(() => import('./pages/NotFound').then(module => ({ default: module.NotFound })))
const DesignSystemPreview = lazy(() => import('./pages/DesignSystemPreview').then(module => ({ default: module.DesignSystemPreview })))
const AdminTemplateManage = lazy(() => import('./pages/AdminTemplateManage').then(module => ({ default: module.AdminTemplateManage })))
const AdminReviewManage = lazy(() => import('./pages/AdminReviewManage').then(module => ({ default: module.AdminReviewManage })))
const AdminFAQManage = lazy(() => import('./pages/AdminFAQManage').then(module => ({ default: module.AdminFAQManage })))
const AdminGuideIntroManage = lazy(() => import('./pages/AdminGuideIntroManage').then(module => ({ default: module.AdminGuideIntroManage })))
const AdminDayScenesManage = lazy(() => import('./pages/AdminDayScenesManage').then(module => ({ default: module.AdminDayScenesManage })))
const AdminPromotionManage = lazy(() => import('./pages/AdminPromotionManage').then(module => ({ default: module.AdminPromotionManage })))
const AdminInquiryManage = lazy(() => import('./pages/AdminInquiryManage').then(module => ({ default: module.AdminInquiryManage })))
const AdminTourFAQManage = lazy(() => import('./pages/AdminTourFAQManage').then(module => ({ default: module.AdminTourFAQManage })))

// Loading Component
const PageLoader = () => (
  <div className="flex h-[50vh] w-full items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-[color:var(--seed-scale-color-gray-200)] border-t-[color:var(--seed-semantic-color-primary)]"></div>
  </div>
)

function App() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isGuidePrintRoute =
    location.pathname.startsWith('/documents/itinerary/') &&
    new URLSearchParams(location.search).get('guide') === '1';
  // 가이드 전용 링크(/guide/:token) · 가이드 등록(/guide-register) — 상담 버튼 없이 화면만
  const isGuideLinkRoute = location.pathname.startsWith('/guide/') || location.pathname.startsWith('/guide-register');
  const appWrapperClass = isAdminRoute
    ? 'admin-app-wrapper'
    : isGuidePrintRoute
      ? 'guide-document-wrapper'
      : 'mobile-app-wrapper';

  // Ensure body background matches the layout style for seamless experience
  useEffect(() => {
    if (isGuidePrintRoute) {
      document.body.style.backgroundColor = '#ffffff';
    } else if (isAdminRoute) {
      document.body.style.backgroundColor = document.documentElement.classList.contains('dark') ? '#0f172a' : '#f8fafc';
    } else {
      document.body.style.backgroundColor = document.documentElement.classList.contains('dark') ? '#111827' : '#f3f4f6';
    }
  }, [isAdminRoute, isGuidePrintRoute]);

  return (
    <div className={appWrapperClass}>
      <SEO />
      <NotificationProvider>
        {!isAdminRoute && !isGuidePrintRoute && !isGuideLinkRoute && <FloatingConsultation />}
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={
              <Layout>
                <Home />
              </Layout>
            } />
            <Route path="/category/:slug" element={<Layout><CategoryPage /></Layout>} />
            <Route path="/about" element={<Layout><About /></Layout>} />
            <Route path="/products" element={<TourListPage />} />
            <Route path="/products/:id" element={<ProductDetail />} />
            <Route path="/tours/:slug" element={<ProductDetail />} />
            <Route path="/theme/:slug" element={<Layout><ThemePage /></Layout>} />
            <Route path="/reservation/:id" element={<Reservation />} />
            <Route path="/payment" element={<Payment />} />
            <Route path="/reservation-complete" element={<ReservationComplete />} />
            {/* Old link: the real booking status lives in My Page (sign-in required). */}
            <Route path="/reservation-status" element={<Navigate to="/mypage/reservations" replace />} />
            <Route path="/reviews" element={<UserReviews />} />
            <Route path="/reviews/write" element={<AuthGuard><ReviewWrite /></AuthGuard>} />
            <Route path="/reviews/:id" element={<ReviewDetail />} />
            <Route path="/custom-estimate" element={<CustomEstimate />} />
            <Route path="/custom-estimate/request" element={<CustomEstimateRequest />} />
            <Route path="/estimate/:id" element={<EstimateDetail />} />
            <Route path="/estimate-complete" element={<EstimateComplete />} />

            <Route path="/travel-mates" element={<TravelMates />} />
            <Route path="/travel-mates/:id" element={<TravelMateDetail />} />
            <Route path="/travel-mates/write" element={<TravelMateWrite />} />
            <Route path="/chats" element={<ChatList />} />
            <Route path="/chats/new" element={<ChatNew />} />
            <Route path="/chats/:id" element={<ChatRoom />} />
            <Route path="/travel-guide" element={<TravelGuide />} />
            <Route path="/travel-guide/list" element={<TravelGuideList />} />
            <Route path="/travel-guide/magazine" element={<TravelMagazine />} />
            <Route path="/travel-guide/:id" element={<TravelGuideDetail />} />
            <Route path="/mypage" element={<MyPage />} />
            <Route path="/mypage/travel-mates" element={<AuthGuard><MyTravelMates /></AuthGuard>} />
            <Route path="/mypage/estimates" element={<AuthGuard><MyEstimates /></AuthGuard>} />

            <Route path="/mypage/reservations" element={<AuthGuard><MyReservations /></AuthGuard>} />
            <Route path="/mypage/reservations/:id" element={<AuthGuard><MyReservationDetail /></AuthGuard>} />
            <Route path="/my-booking/:id" element={<AuthGuard><MyReservationDetail /></AuthGuard>} />
            <Route path="/mypage/notifications" element={<AuthGuard><MyNotifications /></AuthGuard>} />
            <Route path="/mypage/reviews" element={<AuthGuard><MyReviews /></AuthGuard>} />
            <Route path="/mypage/recently-viewed" element={<AuthGuard><RecentlyViewed /></AuthGuard>} />
            <Route path="/mypage/wishlist" element={<AuthGuard><Wishlist /></AuthGuard>} />

            {/* Admin Routes */}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin" element={<AdminGuard><AdminDashboard /></AdminGuard>} />
            <Route path="/admin/quotes" element={<AdminGuard><AdminQuoteManage /></AdminGuard>} />
            <Route path="/admin/reservations" element={<AdminGuard><AdminReservationManage /></AdminGuard>} />
            <Route path="/admin/accommodation-ops" element={<AdminGuard><AdminAccommodationOps /></AdminGuard>} />
            {/* 수금 체크보드는 없앰(2026-12-29) — 예전 주소는 통합 예약 관리의 「잔금 미입금」으로 */}
            <Route path="/admin/payments" element={<Navigate to="/admin/reservations?pay=unpaid" replace />} />
            <Route path="/admin/guide-send" element={<AdminGuard><AdminGuideSend /></AdminGuard>} />
            <Route path="/admin/settlements" element={<AdminGuard><AdminLedger /></AdminGuard>} />
            <Route path="/admin/settlements/profit" element={<AdminGuard><AdminSettlements /></AdminGuard>} />
            <Route path="/admin/settlements/:rid" element={<AdminGuard><AdminLedger /></AdminGuard>} />
            <Route path="/admin/settlements/:rid/profit" element={<AdminGuard><AdminSettlementDetail /></AdminGuard>} />
            <Route path="/admin/settle-rates" element={<AdminGuard><AdminSettleRates /></AdminGuard>} />
            <Route path="/admin/calendar" element={<AdminGuard><AdminCalendar /></AdminGuard>} />
            <Route path="/admin/banners" element={<AdminGuard><AdminBannerManage /></AdminGuard>} />
            <Route path="/admin/products" element={<AdminGuard><AdminProductManage /></AdminGuard>} />
            <Route path="/admin/categories" element={<AdminGuard><AdminCategoryManage /></AdminGuard>} />
            <Route path="/admin/guides" element={<AdminGuard><AdminGuideManage /></AdminGuard>} />
            <Route path="/admin/magazines" element={<AdminGuard><AdminMagazineManage /></AdminGuard>} />
            <Route path="/admin/hotels" element={<AdminGuard><AdminHotelManage /></AdminGuard>} />
            <Route path="/admin/tourist-spots" element={<AdminGuard><AdminTouristSpotManage /></AdminGuard>} />
            <Route path="/admin/design-spots" element={<AdminGuard><AdminDesignSpotManage /></AdminGuard>} />
            {DevTripDocPreview && <Route path="/dev/trip-doc" element={<DevTripDocPreview />} />}
            <Route path="/dev/design-system" element={<DesignSystemPreview />} />
            <Route path="/admin/accommodations" element={<AdminGuard><AdminAccommodationManage /></AdminGuard>} />
            <Route path="/admin/templates" element={<AdminGuard><AdminTemplateManage /></AdminGuard>} />
            <Route path="/admin/reviews" element={<AdminGuard><AdminReviewManage /></AdminGuard>} />
            <Route path="/admin/faq" element={<AdminGuard><AdminFAQManage /></AdminGuard>} />
            <Route path="/admin/guide-intro" element={<AdminGuard><AdminGuideIntroManage /></AdminGuard>} />
            <Route path="/admin/day-scenes" element={<AdminGuard><AdminDayScenesManage /></AdminGuard>} />
            <Route path="/admin/promotions" element={<AdminGuard><AdminPromotionManage /></AdminGuard>} />
            <Route path="/admin/inquiries" element={<AdminGuard><AdminInquiryManage /></AdminGuard>} />
            <Route path="/admin/tour-faqs" element={<AdminGuard><AdminTourFAQManage /></AdminGuard>} />
            <Route path="/faq" element={<FAQPage />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/promotions" element={<Promotions />} />
            <Route path="/promotions/:id" element={<PromotionDetail />} />
            <Route path="/terms-of-service" element={<TermsOfService />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/guide-apply" element={<GuideApply />} />
            <Route path="/guide-register" element={<GuideRegister />} />
            <Route path="/booking-flow" element={<BookingFlow />} />
            <Route path="/documents/itinerary/:reservationId" element={<DocumentItinerary />} />
            <Route path="/documents/contract/:reservationId" element={<DocumentContract />} />
            <Route path="/guide/:token" element={<GuideTour />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </NotificationProvider>
    </div>
  )
}

export default App
// trigger vercel deployment test
