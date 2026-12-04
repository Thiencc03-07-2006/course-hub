import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthGuard, PublicOnlyRoute } from '../AppRouter';
import { useAuth } from '../context/AuthContext';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

describe('AppRouter Route Guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated users to /login in AuthGuard', () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      loading: false,
      login: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
      loginWithGoogle: vi.fn(),
      loginWithMockOAuth: vi.fn(),
      logout: vi.fn(),
      updateProfile: vi.fn(),
      refreshProfile: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <AuthGuard allowedRoles={['ROLE_STUDENT']}>
                <div>Student Area</div>
              </AuthGuard>
            }
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('redirects to /403 when user lacks required role in AuthGuard', () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: 'u-1',
        email: 'student@test.com',
        fullName: 'Student',
        roles: ['ROLE_STUDENT'],
      },
      loading: false,
      login: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
      loginWithGoogle: vi.fn(),
      loginWithMockOAuth: vi.fn(),
      logout: vi.fn(),
      updateProfile: vi.fn(),
      refreshProfile: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/admin/courses']}>
        <Routes>
          <Route
            path="/admin/courses"
            element={
              <AuthGuard allowedRoles={['ROLE_ADMIN']}>
                <div>Admin Courses</div>
              </AuthGuard>
            }
          />
          <Route path="/403" element={<div>Forbidden 403</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Forbidden 403')).toBeInTheDocument();
  });

  it('renders protected content when role matches in AuthGuard', () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: 'u-2',
        email: 'admin@test.com',
        fullName: 'Admin',
        roles: ['ROLE_ADMIN'],
      },
      loading: false,
      login: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
      loginWithGoogle: vi.fn(),
      loginWithMockOAuth: vi.fn(),
      logout: vi.fn(),
      updateProfile: vi.fn(),
      refreshProfile: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/admin/courses']}>
        <Routes>
          <Route
            path="/admin/courses"
            element={
              <AuthGuard allowedRoles={['ROLE_ADMIN']}>
                <div>Admin Courses</div>
              </AuthGuard>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Admin Courses')).toBeInTheDocument();
  });

  it('redirects authenticated admin from PublicOnlyRoute to /admin/dashboard and student to /dashboard', () => {
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: 'u-2',
        email: 'admin@test.com',
        fullName: 'Admin',
        roles: ['ROLE_ADMIN'],
      },
      loading: false,
      login: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
      loginWithGoogle: vi.fn(),
      loginWithMockOAuth: vi.fn(),
      logout: vi.fn(),
      updateProfile: vi.fn(),
      refreshProfile: vi.fn(),
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <div>Login Form</div>
              </PublicOnlyRoute>
            }
          />
          <Route path="/admin/dashboard" element={<div>Admin Dashboard</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
    unmount();

    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: 'u-1',
        email: 'student@test.com',
        fullName: 'Student',
        roles: ['ROLE_STUDENT'],
      },
      loading: false,
      login: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
      loginWithGoogle: vi.fn(),
      loginWithMockOAuth: vi.fn(),
      logout: vi.fn(),
      updateProfile: vi.fn(),
      refreshProfile: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <div>Login Form</div>
              </PublicOnlyRoute>
            }
          />
          <Route path="/dashboard" element={<div>Student Dashboard</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Student Dashboard')).toBeInTheDocument();
  });
});

