import React, { useEffect, useRef, useState } from 'react';
import { Form, Checkbox, message, Typography } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/common/UI/Card';
import { Button } from '../components/common/UI/Button';
import { Input } from '../components/common/UI/Input';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: { client_id: string; callback: (res: { credential?: string }) => void }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

const { Title, Paragraph } = Typography;

const Login: React.FC = () => {
  const { login, loginWithGoogle, loginWithMockOAuth } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const showMockOAuth = import.meta.env.VITE_ENABLE_MOCK_OAUTH2 === 'true' && !import.meta.env.PROD;

  const redirectAfterLogin = (roles: string[] = []) => {
    if (roles.includes('ROLE_ADMIN')) {
      navigate('/admin/dashboard');
    } else if (roles.includes('ROLE_INSTRUCTOR') && !roles.includes('ROLE_STUDENT')) {
      navigate('/instructor/dashboard');
    } else {
      navigate('/dashboard');
    }
  };

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      const loggedInUser = await login({
        email: values.email,
        password: values.password,
      });
      message.success('Đăng nhập hệ thống thành công!');
      redirectAfterLogin(loggedInUser?.roles || []);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Email hoặc mật khẩu không chính xác.');
    } finally {
      setLoading(false);
    }
  };

  const handleMockGoogleLogin = async () => {
    setLoading(true);
    try {
      const loggedInUser = await loginWithMockOAuth('student1@coursehub.com', 'Demo Student');
      message.success('Đăng nhập Google (Dev) thành công!');
      redirectAfterLogin(loggedInUser?.roles || []);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Không thể đăng nhập Google.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;

    const initGoogleButton = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (res: { credential?: string }) => {
          if (!res?.credential) {
            message.error('Không nhận được mã xác thực từ Google.');
            return;
          }
          setLoading(true);
          try {
            const loggedInUser = await loginWithGoogle(res.credential);
            message.success('Đăng nhập Google thành công!');
            redirectAfterLogin(loggedInUser?.roles || []);
          } catch (err: any) {
            message.error(err.response?.data?.message || 'Đăng nhập Google thất bại.');
          } finally {
            setLoading(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'signin_with',
      });
    };

    if (window.google?.accounts?.id) {
      initGoogleButton();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>('script[data-coursehub-gsi="true"]');
    if (existingScript) {
      existingScript.addEventListener('load', initGoogleButton);
      return () => existingScript.removeEventListener('load', initGoogleButton);
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.coursehubGsi = 'true';
    script.addEventListener('load', initGoogleButton);
    document.head.appendChild(script);
    return () => script.removeEventListener('load', initGoogleButton);
  }, [googleClientId]);

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#F0F4F8' }}>
      <Card style={{ width: 400, padding: '16px' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <Title level={2} style={{ color: 'var(--text-color)', margin: 0 }}>Đăng nhập</Title>
          <Paragraph style={{ color: 'var(--text-color)', opacity: 0.8, marginTop: 8 }}>
            Chào mừng bạn quay lại với CourseHub.
          </Paragraph>
        </div>

        <Form layout="vertical" onFinish={onFinish} requiredMark={false} noValidate>
          <Form.Item
            label={<span style={{ color: 'var(--text-color)', fontWeight: 500 }}>Địa chỉ email</span>}
            name="email"
            rules={[
              { required: true, message: 'Email không được để trống' },
              { type: 'email', message: 'Email không đúng định dạng' }
            ]}
          >
            <Input size="large" placeholder="ten@email.com" />
          </Form.Item>

          <Form.Item
            label={<span style={{ color: 'var(--text-color)', fontWeight: 500 }}>Mật khẩu</span>}
            name="password"
            rules={[{ required: true, message: 'Mật khẩu không được để trống' }]}
          >
            <Input.Password size="large" placeholder="••••••••" />
          </Form.Item>


          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24 }}>
            <Checkbox style={{ color: 'var(--text-color)' }}>Ghi nhớ</Checkbox>
            <Link to="/forgot-password" style={{ color: 'var(--primary-color)' }}>Quên mật khẩu?</Link>
          </div>

          <Form.Item>
            <Button type="primary" htmlType="submit" size="large" block loading={loading}>
              Đăng nhập
            </Button>
          </Form.Item>

          <div style={{ textAlign: 'center', marginTop: 16 }}>
            <span style={{ color: 'var(--text-color)', opacity: 0.8 }}>Chưa có tài khoản? </span>
            <Link to="/register" style={{ color: 'var(--primary-color)', fontWeight: 500 }}>Đăng ký ngay</Link>
          </div>

          <div style={{ textAlign: 'center', marginTop: 12 }}>
            <span style={{ color: 'var(--text-color)', opacity: 0.8 }}>Tài khoản chưa kích hoạt? </span>
            <Link to="/verify-otp" style={{ color: 'var(--primary-color)', fontWeight: 500 }}>Xác thực OTP</Link>
          </div>
        </Form>

        {googleClientId && (
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center' }}>
            <div ref={googleBtnRef} />
          </div>
        )}

        {showMockOAuth && (
          <div style={{ marginTop: 12 }}>
            <Button variant="outlined" block onClick={handleMockGoogleLogin} loading={loading}>
              Đăng nhập nhanh Google (Dev Mode)
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
};

export default Login;
