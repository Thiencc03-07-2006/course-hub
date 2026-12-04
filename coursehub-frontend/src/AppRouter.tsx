import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Spin } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';

// Layouts & Error Pages (kept eager for immediate shell & error handling)
import StudentLayout from './pages/StudentLayout';
import AdminLayout from './pages/AdminLayout';
import { PageNotFound, AccessDenied, ServerError } from './pages/ErrorPages';

// Auth Pages
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const VerifyOtp = lazy(() => import('./pages/VerifyOtp'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

// Student / Public Pages
const HomePage = lazy(() => import('./pages/HomePage'));
const CourseCatalog = lazy(() => import('./pages/CourseCatalog'));
const CourseDetail = lazy(() => import('./pages/CourseDetail'));
const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const UserProfile = lazy(() => import('./pages/UserProfile'));
const WishlistPage = lazy(() => import('./pages/WishlistPage'));
const FavoritePage = lazy(() => import('./pages/FavoritePage'));
const OrderHistoryPage = lazy(() => import('./pages/OrderHistoryPage'));
const LearningPage = lazy(() => import('./pages/LearningPage'));
const QuizPage = lazy(() => import('./pages/QuizPage'));
const InstructorProfilePage = lazy(() => import('./pages/InstructorProfilePage'));

// Instructor Pages
const InstructorDashboardPage = lazy(() => import('./pages/InstructorDashboardPage'));
const InstructorCourseManagementPage = lazy(() => import('./pages/InstructorCourseManagementPage'));
const InstructorChapterManagementPage = lazy(() => import('./pages/InstructorChapterManagementPage'));
const InstructorLessonManagementPage = lazy(() => import('./pages/InstructorLessonManagementPage'));
const InstructorProfileSettingsPage = lazy(() => import('./pages/InstructorProfileSettingsPage'));
const InstructorReviews = lazy(() => import('./pages/InstructorReviews'));
const InstructorStudentsPage = lazy(() => import('./pages/InstructorStudentsPage'));

// Admin Pages
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));
const AdminCategories = lazy(() => import('./pages/AdminCategories'));
const AdminCourses = lazy(() => import('./pages/AdminCourses'));
const AdminReviews = lazy(() => import('./pages/AdminReviews'));
const AdminReportsPage = lazy(() => import('./pages/AdminReportsPage'));
const AdminStatisticsPage = lazy(() => import('./pages/AdminStatisticsPage'));

const RouteFallback: React.FC<{ description?: string }> = ({ description }) => {
  const antIcon = <LoadingOutlined style={{ fontSize: 32, color: 'var(--primary-color)' }} spin />;
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#FFFFFF' }}>
      <Spin indicator={antIcon} description={description} />
    </div>
  );
};

// Route Guard for logged-in users
export const AuthGuard: React.FC<{ children: React.ReactNode; allowedRoles?: string[] }> = ({
  children,
  allowedRoles,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <RouteFallback description="Đang tải CourseHub..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !user.roles.some((role) => allowedRoles.includes(role))) {
    return <Navigate to="/403" replace />;
  }

  return <>{children}</>;
};

// Route Guard for public-only auth pages (redirect to dashboard if logged in)
export const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <RouteFallback />;
  }

  if (user) {
    if (user.roles.includes('ROLE_ADMIN')) {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback description="Đang tải CourseHub..." />}>
        <Routes>
          {/* Public Catalog Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/courses" element={<CourseCatalog />} />
          <Route path="/courses/:slug" element={<CourseDetail />} />
          <Route path="/instructors/public/:instructorId" element={<InstructorProfilePage />} />

          {/* Guest-only Auth Routes */}
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <Login />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <Register />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/verify-otp"
            element={
              <PublicOnlyRoute>
                <VerifyOtp />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicOnlyRoute>
                <ForgotPassword />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/reset-password"
            element={
              <PublicOnlyRoute>
                <ResetPassword />
              </PublicOnlyRoute>
            }
          />

          {/* Student Protected Routes */}
          <Route
            path="/"
            element={
              <AuthGuard allowedRoles={['ROLE_STUDENT', 'ROLE_INSTRUCTOR']}>
                <StudentLayout />
              </AuthGuard>
            }
          >
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="my-courses" element={<StudentDashboard />} />
            <Route path="profile" element={<UserProfile />} />
            <Route path="wishlist" element={<WishlistPage />} />
            <Route path="favorites" element={<FavoritePage />} />
            <Route path="orders" element={<OrderHistoryPage />} />
            <Route path="become-instructor" element={<InstructorProfileSettingsPage />} />
          </Route>

          {/* Learning Player & Quiz are Full Screen/No layout pages */}
          <Route
            path="/learning/course/:courseId"
            element={
              <AuthGuard allowedRoles={['ROLE_STUDENT', 'ROLE_INSTRUCTOR']}>
                <LearningPage />
              </AuthGuard>
            }
          />
          <Route
            path="/quizzes/:quizId/take"
            element={
              <AuthGuard allowedRoles={['ROLE_STUDENT', 'ROLE_INSTRUCTOR']}>
                <QuizPage />
              </AuthGuard>
            }
          />

          {/* Instructor Protected Routes */}
          <Route
            path="/instructor"
            element={
              <AuthGuard allowedRoles={['ROLE_INSTRUCTOR']}>
                <StudentLayout />
              </AuthGuard>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<InstructorDashboardPage />} />
            <Route path="courses" element={<InstructorCourseManagementPage />} />
            <Route path="courses/:courseId/chapters" element={<InstructorChapterManagementPage />} />
            <Route path="courses/:courseId/chapters/:chapterId/lessons" element={<InstructorLessonManagementPage />} />
            <Route path="reviews" element={<InstructorReviews />} />
            <Route path="students" element={<InstructorStudentsPage />} />
            <Route path="profile" element={<InstructorProfileSettingsPage />} />
          </Route>

          {/* Admin Protected Routes */}
          <Route
            path="/admin"
            element={
              <AuthGuard allowedRoles={['ROLE_ADMIN']}>
                <AdminLayout />
              </AuthGuard>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="courses" element={<AdminCourses />} />
            <Route path="reviews" element={<AdminReviews />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="statistics" element={<AdminStatisticsPage />} />
          </Route>

          {/* Error Routes */}
          <Route path="/403" element={<AccessDenied />} />
          <Route path="/500" element={<ServerError />} />
          <Route path="/404" element={<PageNotFound />} />
          <Route path="*" element={<PageNotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default AppRouter;
